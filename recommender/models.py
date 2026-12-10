"""Recommender models for Funniest Outdoor Gear Bundling.

Models included:
1. PopularityBaseline (Baseline)
2. CoOccurrencePMIModel (Statistical Co-occurrence + Positive PMI)
3. TwoTowerRecommender (PyTorch Two-Tower Neural Network — Base & Feature-Engineered)
4. HybridRecommender (Weighted fusion of Two-Tower FE + Co-occurrence PMI + Anti-Substitution)
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Dict, List, Optional, Tuple
import numpy as np
import torch
import torch.nn as nn

from .rules import filter_recommendations

if TYPE_CHECKING:
    from .data import BasketRecord, FeatureEncoder


class PopularityBaseline:
    """Baseline model: recommends globally most frequent items from training set."""

    def __init__(self, encoder: FeatureEncoder, apply_rules: bool = False):
        self.encoder = encoder
        self.apply_rules = apply_rules
        self.ranked_pids: List[str] = []

    def fit(self, train_baskets: List[BasketRecord]) -> "PopularityBaseline":
        counts: Dict[str, int] = {pid: 0 for pid in self.encoder.product_ids}
        for b in train_baskets:
            for pid in b.items:
                if pid in counts:
                    counts[pid] += 1
        self.ranked_pids = [pid for pid, _ in sorted(counts.items(), key=lambda x: (-x[1], x[0]))]
        return self

    def recommend(self, cart_items: List[str], top_k: int = 5, duration_days: float = 1.0) -> List[str]:
        if self.apply_rules:
            return filter_recommendations(cart_items, self.ranked_pids, top_k=top_k)
        cart_set = set(cart_items)
        return [pid for pid in self.ranked_pids if pid not in cart_set][:top_k]


class CoOccurrencePMIModel:
    """Item-item Co-occurrence + Positive PMI + Conditional Probability model."""

    def __init__(
        self,
        encoder: FeatureEncoder,
        alpha_pmi: float = 0.35,
        smoothing: float = 1.0,
        apply_rules: bool = True,
    ):
        self.encoder = encoder
        self.alpha_pmi = alpha_pmi
        self.smoothing = smoothing
        self.apply_rules = apply_rules
        self.score_matrix: Optional[np.ndarray] = None
        self.pop_fallback: List[str] = []

    def fit(self, train_baskets: List[BasketRecord]) -> "CoOccurrencePMIModel":
        n = self.encoder.num_items
        cooc = np.zeros((n, n), dtype=np.float64)
        item_counts = np.zeros(n, dtype=np.float64)
        total_baskets = float(len(train_baskets))

        for b in train_baskets:
            idxs = [self.encoder.pid_to_idx[p] for p in b.items if p in self.encoder.pid_to_idx]
            for i in idxs:
                item_counts[i] += 1.0
            for i in idxs:
                for j in idxs:
                    if i != j:
                        cooc[i, j] += 1.0

        # Conditional probability P(j | i) with Laplace smoothing
        cond_prob = cooc / (item_counts[:, None] + self.smoothing)

        # Positive PMI: max(0, log(P(i,j) / (P(i)*P(j))))
        p_ij = (cooc + 1e-6) / total_baskets
        p_i = (item_counts + 1e-6) / total_baskets
        pmi = np.log(p_ij / (p_i[:, None] * p_i[None, :]))
        ppmi = np.maximum(0.0, pmi)
        if ppmi.max() > 0:
            ppmi = ppmi / ppmi.max()

        # Combined statistical affinity matrix
        self.score_matrix = (1.0 - self.alpha_pmi) * cond_prob + self.alpha_pmi * ppmi
        np.fill_diagonal(self.score_matrix, 0.0)

        order = np.argsort(-item_counts)
        self.pop_fallback = [self.encoder.idx_to_pid[int(i)] for i in order]
        return self

    def score_all(self, cart_items: List[str]) -> np.ndarray:
        assert self.score_matrix is not None
        idxs = [self.encoder.pid_to_idx[p] for p in cart_items if p in self.encoder.pid_to_idx]
        if not idxs:
            return np.zeros(self.encoder.num_items, dtype=np.float32)
        # Sum affinity from all items in cart
        scores = self.score_matrix[idxs].sum(axis=0)
        return scores.astype(np.float32)

    def recommend(self, cart_items: List[str], top_k: int = 5, duration_days: float = 1.0) -> List[str]:
        idxs = [self.encoder.pid_to_idx[p] for p in cart_items if p in self.encoder.pid_to_idx]
        if not idxs:
            ranked = self.pop_fallback
        else:
            scores = self.score_all(cart_items)
            order = np.argsort(-scores)
            ranked = [self.encoder.idx_to_pid[int(i)] for i in order]

        if self.apply_rules:
            return filter_recommendations(cart_items, ranked, top_k=top_k)
        cart_set = set(cart_items)
        return [pid for pid in ranked if pid not in cart_set][:top_k]


class _TwoTowerNet(nn.Module):
    """PyTorch Two-Tower Architecture: Cart Tower + Item Tower."""

    def __init__(
        self,
        num_items: int,
        emb_dim: int = 48,
        use_fe: bool = True,
        cart_ctx_dim: int = 0,
        item_feat_dim: int = 0,
        dropout: float = 0.15,
    ):
        super().__init__()
        self.use_fe = use_fe
        self.item_emb = nn.Embedding(num_items, emb_dim)
        nn.init.normal_(self.item_emb.weight, std=0.05)

        cart_in = emb_dim + (cart_ctx_dim if use_fe else 0)
        item_in = emb_dim + (item_feat_dim if use_fe else 0)

        self.cart_tower = nn.Sequential(
            nn.Linear(cart_in, 64),
            nn.ReLU(),
            nn.Dropout(dropout),
            nn.Linear(64, emb_dim),
        )
        self.item_tower = nn.Sequential(
            nn.Linear(item_in, 64),
            nn.ReLU(),
            nn.Dropout(dropout),
            nn.Linear(64, emb_dim),
        )
        self.item_bias = nn.Parameter(torch.zeros(num_items))

    def encode_all_items(self, item_feats: Optional[torch.Tensor] = None) -> torch.Tensor:
        base = self.item_emb.weight
        if self.use_fe and item_feats is not None:
            x = torch.cat([base, item_feats], dim=-1)
        else:
            x = base
        return self.item_tower(x)

    def encode_cart(self, cart_multi_hot: torch.Tensor, cart_ctx: Optional[torch.Tensor] = None) -> torch.Tensor:
        # Mean-pool item embeddings of items currently in the cart
        denom = cart_multi_hot.sum(dim=1, keepdim=True).clamp(min=1.0)
        pooled = (cart_multi_hot @ self.item_emb.weight) / denom
        if self.use_fe and cart_ctx is not None:
            x = torch.cat([pooled, cart_ctx], dim=-1)
        else:
            x = pooled
        return self.cart_tower(x)

    def forward(
        self,
        cart_multi_hot: torch.Tensor,
        cart_ctx: Optional[torch.Tensor] = None,
        item_feats: Optional[torch.Tensor] = None,
    ) -> torch.Tensor:
        c_vec = self.encode_cart(cart_multi_hot, cart_ctx)
        i_vec = self.encode_all_items(item_feats)
        logits = c_vec @ i_vec.T + self.item_bias
        return logits


class TwoTowerRecommender:
    """Wrapper for training and inference of the PyTorch Two-Tower model."""

    def __init__(
        self,
        encoder: FeatureEncoder,
        use_fe: bool = True,
        emb_dim: int = 48,
        epochs: int = 25,
        batch_size: int = 128,
        lr: float = 3e-3,
        seed: int = 42,
        apply_rules: bool = True,
    ):
        self.encoder = encoder
        self.use_fe = use_fe
        self.emb_dim = emb_dim
        self.epochs = epochs
        self.batch_size = batch_size
        self.lr = lr
        self.seed = seed
        self.apply_rules = apply_rules

        torch.manual_seed(seed)
        np.random.seed(seed)
        self.net = _TwoTowerNet(
            num_items=encoder.num_items,
            emb_dim=emb_dim,
            use_fe=use_fe,
            cart_ctx_dim=encoder.cart_ctx_dim,
            item_feat_dim=encoder.item_feat_dim,
        )
        self.item_feats_t = torch.tensor(encoder.item_features, dtype=torch.float32)
        self.train_losses: List[float] = []

    def _build_training_samples(
        self, train_baskets: List[BasketRecord], samples_per_basket: int = 3
    ) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Generate masked-basket training pairs (cart_mh, cart_ctx, target_mh)."""
        rng = np.random.default_rng(self.seed)
        n = self.encoder.num_items
        carts_mh, carts_ctx, targets_mh = [], [], []

        for b in train_baskets:
            valid_pids = [p for p in b.items if p in self.encoder.pid_to_idx]
            if len(valid_pids) < 2:
                continue
            for _ in range(samples_per_basket):
                n_hold = int(rng.integers(1, max(2, len(valid_pids) // 2 + 1)))
                perm = rng.permutation(len(valid_pids))
                target_set = set(perm[:n_hold].tolist())
                cart_pids = [valid_pids[i] for i in range(len(valid_pids)) if i not in target_set]
                target_pids = [valid_pids[i] for i in range(len(valid_pids)) if i in target_set]

                cmh = np.zeros(n, dtype=np.float32)
                for p in cart_pids:
                    cmh[self.encoder.pid_to_idx[p]] = 1.0
                tmh = np.zeros(n, dtype=np.float32)
                for p in target_pids:
                    tmh[self.encoder.pid_to_idx[p]] = 1.0

                cctx = self.encoder.encode_cart_context(cart_pids, duration_days=b.duration_days)
                carts_mh.append(cmh)
                carts_ctx.append(cctx)
                targets_mh.append(tmh)

        return (
            np.stack(carts_mh, axis=0),
            np.stack(carts_ctx, axis=0),
            np.stack(targets_mh, axis=0),
        )

    def fit(self, train_baskets: List[BasketRecord]) -> "TwoTowerRecommender":
        X_mh, X_ctx, Y_mh = self._build_training_samples(train_baskets)
        X_mh_t = torch.tensor(X_mh, dtype=torch.float32)
        X_ctx_t = torch.tensor(X_ctx, dtype=torch.float32)
        Y_mh_t = torch.tensor(Y_mh, dtype=torch.float32)

        # Positive class weight to handle sparse multi-label targets
        pos_weight = torch.full((self.encoder.num_items,), 6.0)
        criterion = nn.BCEWithLogitsLoss(pos_weight=pos_weight)
        optimizer = torch.optim.AdamW(self.net.parameters(), lr=self.lr, weight_decay=1e-4)

        self.net.train()
        num_samples = X_mh_t.shape[0]
        for _ in range(self.epochs):
            perm = torch.randperm(num_samples)
            epoch_loss = 0.0
            steps = 0
            for start in range(0, num_samples, self.batch_size):
                idx = perm[start : start + self.batch_size]
                optimizer.zero_grad()
                logits = self.net(X_mh_t[idx], X_ctx_t[idx], self.item_feats_t)
                loss = criterion(logits, Y_mh_t[idx])
                loss.backward()
                optimizer.step()
                epoch_loss += float(loss.item())
                steps += 1
            self.train_losses.append(epoch_loss / max(steps, 1))

        self.net.eval()
        return self

    def score_all(self, cart_items: List[str], duration_days: float = 1.0) -> np.ndarray:
        cmh = np.zeros((1, self.encoder.num_items), dtype=np.float32)
        for p in cart_items:
            if p in self.encoder.pid_to_idx:
                cmh[0, self.encoder.pid_to_idx[p]] = 1.0
        cctx = self.encoder.encode_cart_context(cart_items, duration_days=duration_days)[None, :]

        self.net.eval()
        with torch.no_grad():
            logits = self.net(
                torch.tensor(cmh, dtype=torch.float32),
                torch.tensor(cctx, dtype=torch.float32),
                self.item_feats_t,
            )
            probs = torch.sigmoid(logits).squeeze(0).numpy()
        return probs.astype(np.float32)

    def recommend(self, cart_items: List[str], top_k: int = 5, duration_days: float = 1.0) -> List[str]:
        scores = self.score_all(cart_items, duration_days=duration_days)
        order = np.argsort(-scores)
        ranked = [self.encoder.idx_to_pid[int(i)] for i in order]
        if self.apply_rules:
            return filter_recommendations(cart_items, ranked, top_k=top_k)
        cart_set = set(cart_items)
        return [pid for pid in ranked if pid not in cart_set][:top_k]


class HybridRecommender:
    """Combines Two-Tower (FE) neural probabilities with Co-occurrence/PMI scores + domain rules."""

    def __init__(
        self,
        encoder: FeatureEncoder,
        two_tower: TwoTowerRecommender,
        cooc: CoOccurrencePMIModel,
        weight_nn: float = 0.65,
        apply_rules: bool = True,
    ):
        self.encoder = encoder
        self.two_tower = two_tower
        self.cooc = cooc
        self.weight_nn = weight_nn
        self.apply_rules = apply_rules

    def score_all(self, cart_items: List[str], duration_days: float = 1.0) -> np.ndarray:
        nn_s = self.two_tower.score_all(cart_items, duration_days=duration_days)
        co_s = self.cooc.score_all(cart_items)
        if co_s.max() > 0:
            co_s = co_s / co_s.max()
        if nn_s.max() > 0:
            nn_s = nn_s / nn_s.max()
        return self.weight_nn * nn_s + (1.0 - self.weight_nn) * co_s

    def recommend(self, cart_items: List[str], top_k: int = 5, duration_days: float = 1.0) -> List[str]:
        if not any(p in self.encoder.pid_to_idx for p in cart_items):
            ranked = self.cooc.pop_fallback
        else:
            scores = self.score_all(cart_items, duration_days=duration_days)
            order = np.argsort(-scores)
            ranked = [self.encoder.idx_to_pid[int(i)] for i in order]

        if self.apply_rules:
            return filter_recommendations(cart_items, ranked, top_k=top_k)
        cart_set = set(cart_items)
        return [pid for pid in ranked if pid not in cart_set][:top_k]
