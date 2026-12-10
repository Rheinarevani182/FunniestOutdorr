"""Data loading, feature extraction, and evaluation split utilities."""

from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Tuple
import numpy as np
import pandas as pd

from .rules import SUBSTITUTION_GROUPS


@dataclass
class BasketRecord:
    transaction_id: str
    split: str
    scenario_type: str
    duration_days: float
    items: List[str]


@dataclass
class EvalCase:
    transaction_id: str
    cart_items: List[str]
    target_items: List[str]
    duration_days: float
    scenario_type: str


def load_dataset(csv_path: str | Path) -> Tuple[pd.DataFrame, List[BasketRecord], Dict[str, dict]]:
    """Load synthetic_order_details_v3.csv and return (df, baskets, catalog_metadata)."""
    df = pd.read_csv(csv_path)

    # Build catalog metadata per product_id
    catalog: Dict[str, dict] = {}
    grouped_prod = df.groupby("product_id")
    for pid, grp in grouped_prod:
        # Use median unit_price for 1-day rental (or overall median for sold products)
        d1 = grp[grp["duration_days"] == 1.0]["unit_price"]
        base_price = float(d1.median()) if len(d1) > 0 else float(grp["unit_price"].median())
        catalog[str(pid)] = {
            "product_id": str(pid),
            "product_name": str(grp["product_name"].iloc[0]),
            "category": str(grp["category"].iloc[0]),
            "product_type": str(grp["product_type"].iloc[0]),
            "base_price": base_price,
        }

    # Group rows into BasketRecord objects
    baskets: List[BasketRecord] = []
    for tid, grp in df.groupby("transaction_id", sort=False):
        items = list(dict.fromkeys(grp["product_id"].astype(str).tolist()))
        dur_vals = grp["duration_days"].dropna()
        duration = float(dur_vals.iloc[0]) if len(dur_vals) > 0 else 1.0
        baskets.append(
            BasketRecord(
                transaction_id=str(tid),
                split=str(grp["split"].iloc[0]),
                scenario_type=str(grp["scenario_type"].iloc[0]),
                duration_days=duration,
                items=items,
            )
        )

    return df, baskets, catalog


def split_baskets(baskets: List[BasketRecord]) -> Tuple[List[BasketRecord], List[BasketRecord]]:
    """Split baskets using the pre-assigned 'train' and 'test' labels."""
    train = [b for b in baskets if b.split == "train"]
    test = [b for b in baskets if b.split == "test"]
    return train, test


def build_eval_cases(
    test_baskets: List[BasketRecord],
    seed: int = 42,
    holdout_ratio: float = 0.3,
) -> List[EvalCase]:
    """Create deterministic pre-checkout masked-basket evaluation cases from unseen test baskets.

    For each test basket with >= 2 items, we hold out ~30% of items (at least 1 item)
    as ground-truth targets that the user would add before checkout, and keep the rest
    as the observed cart.
    """
    rng = np.random.default_rng(seed)
    cases: List[EvalCase] = []
    for b in test_baskets:
        if len(b.items) < 2:
            continue
        items = list(b.items)
        n_holdout = max(1, int(round(len(items) * holdout_ratio)))
        n_holdout = min(n_holdout, len(items) - 1)
        idx = rng.permutation(len(items))
        target_idx = set(idx[:n_holdout].tolist())
        cart = [items[i] for i in range(len(items)) if i not in target_idx]
        targets = [items[i] for i in range(len(items)) if i in target_idx]
        cases.append(
            EvalCase(
                transaction_id=b.transaction_id,
                cart_items=cart,
                target_items=targets,
                duration_days=b.duration_days,
                scenario_type=b.scenario_type,
            )
        )
    return cases


class FeatureEncoder:
    """Builds engineered feature vectors for Cart Context and Candidate Items."""

    def __init__(self, catalog: Dict[str, dict], train_baskets: List[BasketRecord]):
        self.product_ids = sorted(catalog.keys())
        self.pid_to_idx = {pid: i for i, pid in enumerate(self.product_ids)}
        self.idx_to_pid = {i: pid for i, pid in enumerate(self.product_ids)}
        self.num_items = len(self.product_ids)

        self.categories = sorted({v["category"] for v in catalog.values()})
        self.cat_to_idx = {c: i for i, c in enumerate(self.categories)}
        self.product_types = sorted({v["product_type"] for v in catalog.values()})
        self.ptype_to_idx = {t: i for i, t in enumerate(self.product_types)}

        # Compute training popularity counts for item features
        counts = np.zeros(self.num_items, dtype=np.float32)
        for b in train_baskets:
            for pid in b.items:
                if pid in self.pid_to_idx:
                    counts[self.pid_to_idx[pid]] += 1.0
        self.train_counts = counts
        self.max_log_pop = float(np.log1p(counts.max())) if counts.max() > 0 else 1.0

        prices = np.array([catalog[pid]["base_price"] for pid in self.product_ids], dtype=np.float32)
        self.max_log_price = float(np.log1p(prices.max())) if prices.max() > 0 else 1.0

        self.catalog = catalog
        self.item_features = self._build_item_feature_matrix()

    def _build_item_feature_matrix(self) -> np.ndarray:
        """Shape: (num_items, num_categories + num_product_types + 2)."""
        feats = []
        for i, pid in enumerate(self.product_ids):
            meta = self.catalog[pid]
            cat_oh = np.zeros(len(self.categories), dtype=np.float32)
            cat_oh[self.cat_to_idx[meta["category"]]] = 1.0

            ptype_oh = np.zeros(len(self.product_types), dtype=np.float32)
            ptype_oh[self.ptype_to_idx[meta["product_type"]]] = 1.0

            norm_price = np.float32(np.log1p(meta["base_price"]) / self.max_log_price)
            norm_pop = np.float32(np.log1p(self.train_counts[i]) / self.max_log_pop)

            feats.append(np.concatenate([cat_oh, ptype_oh, [norm_price, norm_pop]]))
        return np.stack(feats, axis=0)

    def encode_cart_context(self, cart_items: List[str], duration_days: float = 1.0) -> np.ndarray:
        """Build engineered cart context vector.

        Features:
        - normalized cart_size (cart_size / 8.0)
        - normalized duration_days (log1p(duration) / log1p(8))
        - domain presence flags: has_bundle, has_tent, has_carrier, has_kompor, has_electronics, has_sold
        - category multi-hot vector (which categories are already in the cart)
        """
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
            meta = self.catalog.get(pid)
            if not meta:
                continue
            cat_mh[self.cat_to_idx[meta["category"]]] = 1.0
            if meta["category"] == "Elektronik":
                has_elec = np.float32(1.0)
            if meta["product_type"] == "sold_product":
                has_sold = np.float32(1.0)

        return np.concatenate([
            np.array([norm_size, norm_dur, has_bundle, has_tent, has_carrier, has_kompor, has_elec, has_sold], dtype=np.float32),
            cat_mh,
        ])

    @property
    def item_feat_dim(self) -> int:
        return int(self.item_features.shape[1])

    @property
    def cart_ctx_dim(self) -> int:
        return 8 + len(self.categories)
