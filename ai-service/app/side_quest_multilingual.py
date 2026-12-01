"""
Isolated Optional Side Quest Module (Pretrained Multilingual Embedding).
DISABLED BY DEFAULT: ENABLE_SIDE_QUEST_MULTILINGUAL=false.
Main Quest strictly uses custom from-scratch PyTorch Bi-Encoder (models/best_custom_encoder.pt).
"""

import os
from typing import List, Optional, Tuple


def is_side_quest_enabled() -> bool:
    return os.getenv("ENABLE_SIDE_QUEST_MULTILINGUAL", "false").strip().lower() == "true"


class OptionalMultilingualSideQuest:
    """Lazy-loaded optional Side Quest retriever; never imported or executed unless flag=true."""

    def __init__(self, catalog_items: List[dict], model_name: Optional[str] = None) -> None:
        self.enabled = is_side_quest_enabled()
        self.catalog_items = catalog_items
        self.model_name = model_name or os.getenv("SIDE_QUEST_MODEL", "intfloat/multilingual-e5-small")
        self._model = None
        self._embs = None

    def search(self, query: str, top_k: int = 10) -> Tuple[List[dict], List[str]]:
        if not self.enabled:
            return [], []
        try:
            import numpy as np
            from sentence_transformers import SentenceTransformer
        except ImportError:
            return [], []

        if self._model is None:
            self._model = SentenceTransformer(self.model_name)
            passages = [f"passage: {p['search_text']}" for p in self.catalog_items]
            self._embs = self._model.encode(passages, normalize_embeddings=True, show_progress_bar=False)

        q_emb = self._model.encode([f"query: {query}"], normalize_embeddings=True, show_progress_bar=False)[0]
        sims = self._embs @ q_emb
        order = np.argsort(-sims)[:top_k]
        results = [
            {
                "product_id": self.catalog_items[idx]["product_id"],
                "name": self.catalog_items[idx]["name"],
                "category": self.catalog_items[idx]["category"],
                "score": round(float(sims[idx]), 4),
            }
            for idx in order
        ]
        return results, []
