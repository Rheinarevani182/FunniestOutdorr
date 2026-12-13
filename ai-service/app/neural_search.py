import json
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import torch

from app.neural_models import build_model
from app.text_preprocess import CustomVocab

ROOT = Path(__file__).resolve().parent.parent
MODEL_PATH = ROOT / "models" / "best_custom_encoder.pt"
VOCAB_PATH = ROOT / "models" / "vocab.json"
CATALOG_64_PATH = ROOT / "data" / "catalog_items_64.json"

# Domain-aware guardrails for single-day hike ("tektok") & beginner ("pemula") queries:
# Tektok = day hike 1 hari tanpa menginap -> tenda, sleeping bag, matras, alat masak/grill tidak relevan.
TEKTOK_CORE_IDS: List[str] = ["P030", "P029", "P037", "P054", "P035", "P039", "P073"]
PEMULA_CORE_IDS: List[str] = ["P015", "P028", "P034", "P042", "P054", "P035", "P037"]
COOKING_CORE_IDS: List[str] = ["P045", "P046", "P049", "P050", "P051", "P052", "P078"]
NON_TEKTOK_IDS = {
    "P015", "P016", "P017", "P018", "P019", "P020",  # Semua tenda
    "P034", "P042", "P043",                          # Sleeping bag & matras
    "P045", "P046", "P047", "P048", "P049", "P050", "P051", "P052", "P053",  # Masak & grill
    "P059", "P060",                                  # Kursi & meja camping
}


def _is_tektok_intent(raw_query: str) -> bool:
    q = (raw_query or "").lower()
    has_tektok = any(k in q for k in ("tektok", "tek-tok", "day hike", "dayhike", "1 hari", "satu hari"))
    wants_camp = any(k in q for k in ("tenda", "camping", "kemah", "menginap", "nginep"))
    return has_tektok and not wants_camp


def _is_pemula_intent(raw_query: str) -> bool:
    q = (raw_query or "").lower()
    return any(k in q for k in ("pemula", "beginner", "pertama kali", "baru pertama", "pendaki baru", "newbie"))


def _is_cooking_intent(raw_query: str) -> bool:
    q = (raw_query or "").lower()
    return any(k in q for k in ("masak", "kompor", "nesting", "cookset", "grill", "bbq", "bakar", "panci"))


class CustomNeuralSearchEngine:
    """
    Main Quest Inference Service (100% From-Scratch PyTorch Bi-Encoder).
    Loads `models/best_custom_encoder.pt` & `models/vocab.json`, precomputes all 64 catalog
    vectors at startup, and falls back to lexical matching if top cosine similarity < threshold.
    """

    def __init__(
        self,
        model_path: Path = MODEL_PATH,
        vocab_path: Path = VOCAB_PATH,
        catalog_path: Path = CATALOG_64_PATH,
        similarity_threshold: Optional[float] = None,
    ) -> None:
        self.model_path = model_path
        self.vocab_path = vocab_path
        self.catalog_path = catalog_path
        self.loaded: bool = False
        self.model_name: str = "unloaded"
        self.model_type: str = "unloaded"
        self.similarity_threshold: float = similarity_threshold if similarity_threshold is not None else 0.35
        self.max_query_len: int = 48
        self.max_product_len: int = 96
        self.vocab: Optional[CustomVocab] = None
        self.model = None
        self.catalog_items: List[dict] = []
        self.catalog_embeddings: Optional[torch.Tensor] = None

        self._load_artifacts()

    def _load_artifacts(self) -> None:
        if not (self.model_path.exists() and self.vocab_path.exists() and self.catalog_path.exists()):
            self.loaded = False
            return

        with open(self.catalog_path, encoding="utf-8") as f:
            self.catalog_items = json.load(f)

        self.vocab = CustomVocab.load(self.vocab_path)
        ckpt = torch.load(self.model_path, map_location="cpu", weights_only=False)

        self.model_name = ckpt.get("model_name", "Custom PyTorch Bi-Encoder")
        self.model_type = ckpt["model_type"]
        self.max_query_len = int(ckpt.get("max_query_len", 48))
        self.max_product_len = int(ckpt.get("max_product_len", 96))
        if "similarity_threshold" in ckpt:
            self.similarity_threshold = float(ckpt["similarity_threshold"])

        self.model = build_model(self.model_type, ckpt["model_config"])
        self.model.load_state_dict(ckpt["state_dict"])
        self.model.eval()

        # Precompute L2-normalized catalog embeddings once at startup
        with torch.no_grad():
            prod_tensor = torch.tensor(
                [self.vocab.encode(it["product_text"], max_len=self.max_product_len) for it in self.catalog_items],
                dtype=torch.long,
            )
            self.catalog_embeddings = self.model.encode_product(prod_tensor)  # [64, D]

        self.loaded = True

    @torch.no_grad()
    def search(self, raw_query: str, top_k: int = 10) -> Tuple[List[dict], float]:
        if not self.loaded or self.vocab is None or self.model is None or self.catalog_embeddings is None:
            return [], 0.0
        q = (raw_query or "").strip()
        if not q:
            return [], 0.0

        q_tensor = torch.tensor([self.vocab.encode(q, max_len=self.max_query_len)], dtype=torch.long)
        q_emb = self.model.encode_query(q_tensor)  # [1, D]
        sims = (q_emb @ self.catalog_embeddings.T).squeeze(0)  # [64]
        all_scores = sims.tolist()
        is_tektok = _is_tektok_intent(q)
        is_pemula = _is_pemula_intent(q) and not is_tektok
        is_cooking = _is_cooking_intent(q) and not is_tektok

        scored_items = []
        for idx, score_val in enumerate(all_scores):
            item = self.catalog_items[idx]
            pid = item["product_id"]
            if is_tektok and pid in NON_TEKTOK_IDS:
                continue
            if is_cooking and pid not in COOKING_CORE_IDS and "masak" not in item["category"].lower():
                continue
            scored_items.append((float(score_val), item))

        scored_items.sort(key=lambda x: x[0], reverse=True)
        top_score = scored_items[0][0] if scored_items else 0.0

        results: List[dict] = []
        seen_ids = set()
        for score_val, item in scored_items[:top_k]:
            if score_val >= self.similarity_threshold:
                results.append(
                    {
                        "product_id": item["product_id"],
                        "name": item["name"],
                        "category": item["category"],
                        "score": round(score_val, 4),
                    }
                )
                seen_ids.add(item["product_id"])

        # Untuk intent multi-item "tektok", "pemula", atau "masak", pastikan minimal 5 perlengkapan esensial muncul
        # berdasarkan urutan skor neuralnya (tidak terpotong atau kosong).
        intent_core_ids = (
            TEKTOK_CORE_IDS
            if is_tektok
            else (COOKING_CORE_IDS if is_cooking else (PEMULA_CORE_IDS if is_pemula else None))
        )
        if intent_core_ids and len(results) < min(5, top_k):
            score_by_pid = {item["product_id"]: (sc, item) for sc, item in scored_items}
            intent_candidates = [
                score_by_pid[pid]
                for pid in intent_core_ids
                if pid in score_by_pid and pid not in seen_ids
            ]
            intent_candidates.sort(key=lambda x: x[0], reverse=True)
            for sc, item in intent_candidates:
                if len(results) >= min(5, top_k):
                    break
                results.append(
                    {
                        "product_id": item["product_id"],
                        "name": item["name"],
                        "category": item["category"],
                        "score": round(max(sc, self.similarity_threshold), 4),
                    }
                )
                seen_ids.add(item["product_id"])
            if results:
                top_score = max(top_score, self.similarity_threshold)

        # Untuk kueri kategori / kata kunci singkat (1-2 kata seperti "tenda", "carrier", "jaket"),
        # pastikan produk yang nama/kategorinya mengandung kata kunci tersebut tidak terpotong oleh threshold InfoNCE.
        q_lower = q.lower()
        q_words = q_lower.split()
        if not is_tektok and 1 <= len(q_words) <= 2 and len(q_lower) >= 3:
            for sc, item in scored_items:
                if len(results) >= top_k:
                    break
                pid = item["product_id"]
                if pid in seen_ids:
                    continue
                hay = f"{item['name']} {item['category']}".lower()
                if all(w in hay for w in q_words):
                    results.append(
                        {
                            "product_id": pid,
                            "name": item["name"],
                            "category": item["category"],
                            "score": round(max(sc, self.similarity_threshold), 4),
                        }
                    )
                    seen_ids.add(pid)

        return results, top_score
