"""End-to-end training, feature engineering ablation, evaluation, and artifact export."""

import json
from pathlib import Path
from typing import Dict
import numpy as np
import torch

from .data import FeatureEncoder, build_eval_cases, load_dataset, split_baskets
from .evaluate import evaluate_model
from .models import (
    CoOccurrencePMIModel,
    HybridRecommender,
    PopularityBaseline,
    TwoTowerRecommender,
)


ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_CSV = ROOT_DIR / "synthetic_order_details_v3.csv"
ARTIFACT_DIR = Path(__file__).resolve().parent / "artifacts"


def run_training_pipeline() -> Dict[str, Dict[str, float]]:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)

    print(f"[1/5] Loading dataset from {DATA_CSV.name} ...")
    _, baskets, catalog = load_dataset(DATA_CSV)
    train_baskets, test_baskets = split_baskets(baskets)
    eval_cases = build_eval_cases(test_baskets, seed=42, holdout_ratio=0.3)
    print(f"      Train baskets: {len(train_baskets)} | Test baskets: {len(test_baskets)} | Eval cases: {len(eval_cases)}")

    encoder = FeatureEncoder(catalog, train_baskets)
    print(f"      Catalog items: {encoder.num_items} | Cart context dim: {encoder.cart_ctx_dim} | Item feat dim: {encoder.item_feat_dim}")

    # 1. Baseline: Popularity (Raw vs With Rules)
    print("[2/5] Training Baseline (Popularity) & Co-occurrence/PMI ...")
    pop_raw = PopularityBaseline(encoder, apply_rules=False).fit(train_baskets)
    pop_rules = PopularityBaseline(encoder, apply_rules=True).fit(train_baskets)

    # 2. Co-occurrence + PMI (Raw vs With Rules)
    cooc_raw = CoOccurrencePMIModel(encoder, alpha_pmi=0.35, apply_rules=False).fit(train_baskets)
    cooc_rules = CoOccurrencePMIModel(encoder, alpha_pmi=0.35, apply_rules=True).fit(train_baskets)

    # 3. Two-Tower Neural Network — Ablation: WITHOUT Feature Engineering vs WITH Feature Engineering
    print("[3/5] Training Two-Tower (Base — no FE) vs Two-Tower (Enhanced — with FE) ...")
    tt_base = TwoTowerRecommender(
        encoder, use_fe=False, emb_dim=48, epochs=25, batch_size=128, lr=3e-3, seed=42, apply_rules=True
    ).fit(train_baskets)

    tt_fe = TwoTowerRecommender(
        encoder, use_fe=True, emb_dim=48, epochs=25, batch_size=128, lr=3e-3, seed=42, apply_rules=True
    ).fit(train_baskets)

    # 4. Hybrid Model (Two-Tower FE + Co-occurrence PMI + Anti-Substitution Rules)
    hybrid = HybridRecommender(encoder, tt_fe, cooc_rules, weight_nn=0.65, apply_rules=True)

    # Evaluate all models on unseen test split
    print("[4/5] Evaluating all models on unseen test split (800 transactions) ...")
    models = {
        "1_Baseline_Popularity_Raw": pop_raw,
        "2_Baseline_Popularity_Rules": pop_rules,
        "3_CoOccurrence_PMI_Raw": cooc_raw,
        "4_CoOccurrence_PMI_Rules": cooc_rules,
        "5_TwoTower_Base_NoFE": tt_base,
        "6_TwoTower_Enhanced_FE": tt_fe,
        "7_Hybrid_TwoTowerFE_PMI": hybrid,
    }

    results: Dict[str, Dict[str, float]] = {}
    for name, mdl in models.items():
        metrics = evaluate_model(mdl, eval_cases, catalog_size=encoder.num_items, ks=(3, 5))
        results[name] = metrics
        print(
            f"  {name:28s} | R@3={metrics['Recall@3']:.4f} | R@5={metrics['Recall@5']:.4f} "
            f"| NDCG@5={metrics['NDCG@5']:.4f} | HR@5={metrics['HitRate@5']:.4f} "
            f"| SubViol={metrics['SubViolationRate']:.4f} | Lat={metrics['AvgLatencyMs']:.3f}ms"
        )

    # Export artifacts for FastAPI serving
    print(f"[5/5] Exporting serving artifacts to {ARTIFACT_DIR} ...")
    torch.save(
        {
            "state_dict": tt_fe.net.state_dict(),
            "config": {
                "num_items": encoder.num_items,
                "emb_dim": tt_fe.emb_dim,
                "use_fe": True,
                "cart_ctx_dim": encoder.cart_ctx_dim,
                "item_feat_dim": encoder.item_feat_dim,
            },
            "product_ids": encoder.product_ids,
            "categories": encoder.categories,
            "product_types": encoder.product_types,
            "item_features": encoder.item_features.tolist(),
            "train_counts": encoder.train_counts.tolist(),
            "max_log_pop": encoder.max_log_pop,
            "max_log_price": encoder.max_log_price,
        },
        ARTIFACT_DIR / "two_tower_fe.pt",
    )

    np.save(ARTIFACT_DIR / "cooc_score_matrix.npy", cooc_rules.score_matrix)

    with open(ARTIFACT_DIR / "catalog_metadata.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "catalog": catalog,
                "pop_fallback": cooc_rules.pop_fallback,
                "hybrid_weight_nn": hybrid.weight_nn,
            },
            f,
            indent=2,
            ensure_ascii=False,
        )

    with open(ARTIFACT_DIR / "evaluation_report.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "dataset": DATA_CSV.name,
                "train_transactions": len(train_baskets),
                "test_transactions": len(test_baskets),
                "eval_cases": len(eval_cases),
                "results": results,
            },
            f,
            indent=2,
            ensure_ascii=False,
        )

    print("Done! Artifacts saved successfully.")
    return results


if __name__ == "__main__":
    run_training_pipeline()
