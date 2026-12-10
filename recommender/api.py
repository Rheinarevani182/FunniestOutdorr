"""FastAPI Serving Service for Funniest Outdoor Gear Bundling Recommender.

Run locally:
    uvicorn recommender.api:app --host 0.0.0.0 --port 8000 --reload
"""

import json
import time
from pathlib import Path
from typing import Dict, List, Optional

import numpy as np
import torch
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .models import _TwoTowerNet
from .rules import SUBSTITUTION_GROUPS, get_excluded_items

ARTIFACT_DIR = Path(__file__).resolve().parent / "artifacts"


class RecommendRequest(BaseModel):
    cart_items: List[str] = Field(
        default_factory=list,
        description="Daftar product_id yang saat ini ada di keranjang user (misal: ['P017', 'P034']).",
        examples=[["P017"]],
    )
    duration_days: float = Field(
        default=1.0,
        ge=1.0,
        le=30.0,
        description="Durasi sewa yang dipilih user (dalam hari).",
    )
    top_k: int = Field(
        default=5,
        ge=1,
        le=20,
        description="Jumlah produk pelengkap yang direkomendasikan.",
    )
    available_product_ids: Optional[List[str]] = Field(
        default=None,
        description="Opsional: daftar product_id yang tersedia pada rentang tanggal sewa (schedule-aware filter).",
    )


class RecommendedItem(BaseModel):
    product_id: str
    product_name: str
    category: str
    product_type: str
    base_price: float
    score: float
    reason: str


class RecommendResponse(BaseModel):
    model_version: str
    fallback_used: bool
    latency_ms: float
    cart_items: List[str]
    recommendations: List[RecommendedItem]


class RecommenderService:
    """Loads exported artifacts and serves sub-millisecond hybrid recommendations."""

    def __init__(self, artifact_dir: Path = ARTIFACT_DIR):
        ckpt = torch.load(artifact_dir / "two_tower_fe.pt", map_location="cpu", weights_only=False)
        cfg = ckpt["config"]
        self.net = _TwoTowerNet(**cfg)
        self.net.load_state_dict(ckpt["state_dict"])
        self.net.eval()

        self.product_ids: List[str] = ckpt["product_ids"]
        self.pid_to_idx: Dict[str, int] = {p: i for i, p in enumerate(self.product_ids)}
        self.idx_to_pid: Dict[int, str] = {i: p for i, p in enumerate(self.product_ids)}
        self.categories: List[str] = ckpt["categories"]
        self.cat_to_idx: Dict[str, int] = {c: i for i, c in enumerate(self.categories)}
        self.item_feats_t = torch.tensor(ckpt["item_features"], dtype=torch.float32)

        # Precompute item tower embeddings once at startup for ultra-low latency
        with torch.no_grad():
            self.item_vecs_t = self.net.encode_all_items(self.item_feats_t)

        self.cooc_matrix: np.ndarray = np.load(artifact_dir / "cooc_score_matrix.npy")

        with open(artifact_dir / "catalog_metadata.json", "r", encoding="utf-8") as f:
            meta = json.load(f)
        self.catalog: Dict[str, dict] = meta["catalog"]
        self.pop_fallback: List[str] = meta["pop_fallback"]
        self.weight_nn: float = float(meta.get("hybrid_weight_nn", 0.65))

    def _encode_cart_context(self, cart_items: List[str], duration_days: float) -> np.ndarray:
        cart_set = set(cart_items)
        norm_size = np.float32(min(len(cart_set), 8) / 8.0)
        norm_dur = np.float32(np.log1p(max(duration_days, 1.0)) / np.log1p(8.0))
        has_bundle = np.float32(1.0 if cart_set & SUBSTITUTION_GROUPS["bundle"] else 0.0)
        has_tent = np.float32(1.0 if cart_set & SUBSTITUTION_GROUPS["tenda"] else 0.0)
        has_carrier = np.float32(1.0 if cart_set & SUBSTITUTION_GROUPS["carrier"] else 0.0)
        has_kompor = np.float32(1.0 if cart_set & SUBSTITUTION_GROUPS["kompor"] else 0.0)

        cat_mh = np.zeros(len(self.categories), dtype=np.float32)
        has_elec = np.float32(0.0)
        has_sold = np.float32(0.0)
        for pid in cart_set:
            info = self.catalog.get(pid)
            if not info:
                continue
            cat_mh[self.cat_to_idx[info["category"]]] = 1.0
            if info["category"] == "Elektronik":
                has_elec = np.float32(1.0)
            if info["product_type"] == "sold_product":
                has_sold = np.float32(1.0)

        return np.concatenate([
            np.array(
                [norm_size, norm_dur, has_bundle, has_tent, has_carrier, has_kompor, has_elec, has_sold],
                dtype=np.float32,
            ),
            cat_mh,
        ])

    def recommend(
        self,
        cart_items: List[str],
        duration_days: float = 1.0,
        top_k: int = 5,
        available_product_ids: Optional[List[str]] = None,
    ) -> RecommendResponse:
        t0 = time.perf_counter()
        valid_cart = [p for p in cart_items if p in self.pid_to_idx]
        excluded = get_excluded_items(valid_cart)
        avail_set = set(available_product_ids) if available_product_ids is not None else None

        fallback_used = len(valid_cart) == 0
        if fallback_used:
            ranked_pids = self.pop_fallback
            score_map = {pid: round(1.0 - (i / max(len(ranked_pids), 1)), 4) for i, pid in enumerate(ranked_pids)}
            reason = "Produk pelengkap paling populer di Funniest Outdoor"
        else:
            # 1. Two-Tower (FE) score
            cmh = np.zeros((1, len(self.product_ids)), dtype=np.float32)
            idxs = [self.pid_to_idx[p] for p in valid_cart]
            for i in idxs:
                cmh[0, i] = 1.0
            cctx = self._encode_cart_context(valid_cart, duration_days)[None, :]

            with torch.no_grad():
                c_vec = self.net.encode_cart(
                    torch.tensor(cmh, dtype=torch.float32),
                    torch.tensor(cctx, dtype=torch.float32),
                )
                logits = c_vec @ self.item_vecs_t.T + self.net.item_bias
                nn_scores = torch.sigmoid(logits).squeeze(0).numpy()

            # 2. Co-occurrence / PMI score
            co_scores = self.cooc_matrix[idxs].sum(axis=0).astype(np.float32)
            if nn_scores.max() > 0:
                nn_scores = nn_scores / nn_scores.max()
            if co_scores.max() > 0:
                co_scores = co_scores / co_scores.max()

            final_scores = self.weight_nn * nn_scores + (1.0 - self.weight_nn) * co_scores
            order = np.argsort(-final_scores)
            ranked_pids = [self.idx_to_pid[int(i)] for i in order]
            score_map = {self.idx_to_pid[int(i)]: round(float(final_scores[i]), 4) for i in order}
            reason = "Pelengkap komplementer yang sering disewa bersama isi keranjang Anda"

        recs: List[RecommendedItem] = []
        for pid in ranked_pids:
            if pid in excluded:
                continue
            if avail_set is not None and pid not in avail_set:
                continue
            info = self.catalog[pid]
            recs.append(
                RecommendedItem(
                    product_id=pid,
                    product_name=info["product_name"],
                    category=info["category"],
                    product_type=info["product_type"],
                    base_price=info["base_price"],
                    score=score_map.get(pid, 0.0),
                    reason=reason,
                )
            )
            if len(recs) >= top_k:
                break

        latency_ms = round((time.perf_counter() - t0) * 1000.0, 3)
        return RecommendResponse(
            model_version="hybrid-two-tower-fe-pmi-v1",
            fallback_used=fallback_used,
            latency_ms=latency_ms,
            cart_items=cart_items,
            recommendations=recs,
        )


service = RecommenderService()

app = FastAPI(
    title="Funniest Outdoor Gear Bundling Recommender API",
    version="1.0.0",
    description="API Rekomendasi Perlengkapan Pelengkap (Complementary Gear Bundling) sebelum checkout.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/v1/health")
def health():
    return {
        "status": "ok",
        "model_version": "hybrid-two-tower-fe-pmi-v1",
        "catalog_size": len(service.product_ids),
    }


@app.get("/api/v1/catalog")
def get_catalog():
    return {"count": len(service.catalog), "items": list(service.catalog.values())}


@app.post("/api/v1/recommend", response_model=RecommendResponse)
def recommend(req: RecommendRequest):
    return service.recommend(
        cart_items=req.cart_items,
        duration_days=req.duration_days,
        top_k=req.top_k,
        available_product_ids=req.available_product_ids,
    )
