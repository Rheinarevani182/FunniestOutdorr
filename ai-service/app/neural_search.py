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
        top_vals, top_idxs = torch.topk(sims, k=min(top_k, len(self.catalog_items)))

        top_score = float(top_vals[0].item()) if len(top_vals) > 0 else 0.0
        results: List[dict] = []
        for score_t, idx_t in zip(top_vals.tolist(), top_idxs.tolist()):
            if score_t >= self.similarity_threshold:
                item = self.catalog_items[idx_t]
                results.append(
                    {
                        "product_id": item["product_id"],
                        "name": item["name"],
                        "category": item["category"],
                        "score": round(float(score_t), 4),
                    }
                )
        return results, top_score
