"""Integration with the team's Custom PyTorch Bi-Encoder semantic search service."""
import os
from typing import Callable, List, Optional, Tuple

import httpx

_local_searcher: Optional[Callable[[str, int], Tuple[List[dict], float]]] = None


def register_local_searcher(fn: Callable[[str, int], Tuple[List[dict], float]]) -> None:
    """Register in-process CustomNeuralSearchEngine.search to avoid self-HTTP calls."""
    global _local_searcher
    _local_searcher = fn


def semantic_ids(query: str) -> List[str]:
    if not query.strip():
        return []
    # Fast path: in-process PyTorch Bi-Encoder when running inside unified ai-service
    if _local_searcher is not None:
        try:
            matches, _ = _local_searcher(query[:300], 4)
            return list(dict.fromkeys(m["product_id"] for m in matches if isinstance(m.get("product_id"), str)))[:4]
        except Exception:
            pass

    base = os.getenv("CHATBOT_SEMANTIC_URL", "").strip().rstrip("/")
    if not base:
        return []
    try:
        with httpx.Client(timeout=2.0) as client:
            response = client.post(
                base + "/search",
                json={"query": query[:300], "top_k": 4, "include_bundles": False},
            )
            response.raise_for_status()
            data = response.json()
        if data.get("mode") != "custom-neural-biencoder":
            return []
        ids = data.get("ids", [])
        if not isinstance(ids, list):
            return []
        return list(dict.fromkeys(x for x in ids if isinstance(x, str)))[:4]
    except (httpx.HTTPError, ValueError, AttributeError, TypeError):
        return []


def blend(lexical, neural_ids, catalog, limit):
    by_id = {p["product_id"]: p for p in catalog}
    neural = [
        by_id[x]
        for x in neural_ids
        if x in by_id and by_id[x].get("is_catalog_item", True) and by_id[x].get("product_type") != "bundle"
    ]
    if not neural:
        return lexical[:limit], False
    # Preserve the top lexical hit (including bundles) and augment with neural candidates.
    merged = {}
    for p in lexical[:1] + neural + lexical[1:]:
        merged.setdefault(p["product_id"], p)
    result = list(merged.values())[:limit]
    return result, any(p["product_id"] in neural_ids for p in result)
