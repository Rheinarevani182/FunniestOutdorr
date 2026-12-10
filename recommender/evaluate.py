"""Evaluation metrics for Gear Bundling Recommender on unseen test baskets."""

import math
import time
from typing import Dict, List, Protocol, Tuple

from .data import EvalCase
from .rules import is_substitution_violation


class RecommenderProtocol(Protocol):
    def recommend(self, cart_items: List[str], top_k: int = 5, duration_days: float = 1.0) -> List[str]:
        ...


def recall_at_k(recommended: List[str], targets: List[str], k: int) -> float:
    if not targets:
        return 0.0
    hits = len(set(recommended[:k]) & set(targets))
    return hits / len(set(targets))


def hit_rate_at_k(recommended: List[str], targets: List[str], k: int) -> float:
    return 1.0 if (set(recommended[:k]) & set(targets)) else 0.0


def ndcg_at_k(recommended: List[str], targets: List[str], k: int) -> float:
    target_set = set(targets)
    if not target_set:
        return 0.0
    dcg = 0.0
    for rank, pid in enumerate(recommended[:k], start=1):
        if pid in target_set:
            dcg += 1.0 / math.log2(rank + 1)
    ideal_hits = min(len(target_set), k)
    idcg = sum(1.0 / math.log2(rank + 1) for rank in range(1, ideal_hits + 1))
    return dcg / idcg if idcg > 0 else 0.0


def evaluate_model(
    model: RecommenderProtocol,
    eval_cases: List[EvalCase],
    catalog_size: int,
    ks: Tuple[int, ...] = (3, 5),
) -> Dict[str, float]:
    """Evaluate a recommender model across unseen masked-basket test cases."""
    max_k = max(ks)
    totals: Dict[str, float] = {}
    for k in ks:
        totals[f"Recall@{k}"] = 0.0
        totals[f"NDCG@{k}"] = 0.0
        totals[f"HitRate@{k}"] = 0.0

    total_recs = 0
    total_violations = 0
    unique_recommended = set()

    t0 = time.perf_counter()
    for case in eval_cases:
        recs = model.recommend(case.cart_items, top_k=max_k, duration_days=case.duration_days)
        for k in ks:
            totals[f"Recall@{k}"] += recall_at_k(recs, case.target_items, k)
            totals[f"NDCG@{k}"] += ndcg_at_k(recs, case.target_items, k)
            totals[f"HitRate@{k}"] += hit_rate_at_k(recs, case.target_items, k)

        for r in recs[:max_k]:
            unique_recommended.add(r)
            total_recs += 1
            if is_substitution_violation(case.cart_items, r):
                total_violations += 1
    elapsed_ms = (time.perf_counter() - t0) * 1000.0

    n = max(len(eval_cases), 1)
    metrics = {name: round(val / n, 4) for name, val in totals.items()}
    metrics["CatalogCoverage@5"] = round(len(unique_recommended) / max(catalog_size, 1), 4)
    metrics["SubViolationRate"] = round(total_violations / max(total_recs, 1), 4)
    metrics["AvgLatencyMs"] = round(elapsed_ms / n, 3)
    return metrics
