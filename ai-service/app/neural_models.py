import torch
import torch.nn as nn
import torch.nn.functional as F

from app.text_preprocess import PAD_ID


class MeanPoolBiEncoder(nn.Module):
    """
    Model A (Baseline Neural — 100% From Scratch):
    Custom nn.Embedding (random init) -> Masked Mean Pooling -> Dual Projection MLP -> L2 Norm.
    """

    def __init__(
        self,
        vocab_size: int,
        embed_dim: int = 96,
        hidden_dim: int = 192,
        proj_dim: int = 128,
        dropout: float = 0.2,
    ) -> None:
        super().__init__()
        self.model_type = "mean_pool_biencoder"
        self.config = {
            "vocab_size": vocab_size,
            "embed_dim": embed_dim,
            "hidden_dim": hidden_dim,
            "proj_dim": proj_dim,
            "dropout": dropout,
        }

        self.embedding = nn.Embedding(vocab_size, embed_dim, padding_idx=PAD_ID)
        self.embed_drop = nn.Dropout(dropout)

        self.query_proj = nn.Sequential(
            nn.Linear(embed_dim, hidden_dim),
            nn.LayerNorm(hidden_dim),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(hidden_dim, proj_dim),
        )
        self.product_proj = nn.Sequential(
            nn.Linear(embed_dim, hidden_dim),
            nn.LayerNorm(hidden_dim),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(hidden_dim, proj_dim),
        )
        self._init_weights()

    def _init_weights(self) -> None:
        nn.init.normal_(self.embedding.weight, mean=0.0, std=0.05)
        with torch.no_grad():
            self.embedding.weight[PAD_ID].zero_()
        for mod in self.modules():
            if isinstance(mod, nn.Linear):
                nn.init.xavier_uniform_(mod.weight)
                if mod.bias is not None:
                    nn.init.zeros_(mod.bias)

    def _masked_mean_pool(self, token_ids: torch.Tensor) -> torch.Tensor:
        emb = self.embed_drop(self.embedding(token_ids))  # [B, L, E]
        mask = (token_ids != PAD_ID).unsqueeze(-1).float()  # [B, L, 1]
        summed = (emb * mask).sum(dim=1)
        denom = mask.sum(dim=1).clamp(min=1.0)
        return summed / denom

    def encode_query(self, token_ids: torch.Tensor) -> torch.Tensor:
        pooled = self._masked_mean_pool(token_ids)
        return F.normalize(self.query_proj(pooled), p=2, dim=-1)

    def encode_product(self, token_ids: torch.Tensor) -> torch.Tensor:
        pooled = self._masked_mean_pool(token_ids)
        return F.normalize(self.product_proj(pooled), p=2, dim=-1)


class BiGRUAttentionBiEncoder(nn.Module):
    """
    Model B (Main Candidate — 100% From Scratch):
    Custom nn.Embedding (random init) -> Bidirectional GRU -> Attention + Max Pooling Fusion
    -> Dual Projection MLP -> L2 Norm.
    """

    def __init__(
        self,
        vocab_size: int,
        embed_dim: int = 96,
        gru_hidden: int = 96,
        hidden_dim: int = 192,
        proj_dim: int = 128,
        dropout: float = 0.25,
    ) -> None:
        super().__init__()
        self.model_type = "bigru_attention_biencoder"
        self.config = {
            "vocab_size": vocab_size,
            "embed_dim": embed_dim,
            "gru_hidden": gru_hidden,
            "hidden_dim": hidden_dim,
            "proj_dim": proj_dim,
            "dropout": dropout,
        }

        self.embedding = nn.Embedding(vocab_size, embed_dim, padding_idx=PAD_ID)
        self.embed_drop = nn.Dropout(dropout)

        self.gru = nn.GRU(
            input_size=embed_dim,
            hidden_size=gru_hidden,
            num_layers=1,
            batch_first=True,
            bidirectional=True,
        )
        bi_dim = gru_hidden * 2

        # Additive self-attention scorer
        self.attn_fc = nn.Sequential(
            nn.Linear(bi_dim, gru_hidden),
            nn.Tanh(),
            nn.Linear(gru_hidden, 1),
        )

        # Concatenated [attention_pool, max_pool] -> 2 * bi_dim
        fused_dim = bi_dim * 2
        self.query_proj = nn.Sequential(
            nn.Linear(fused_dim, hidden_dim),
            nn.LayerNorm(hidden_dim),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(hidden_dim, proj_dim),
        )
        self.product_proj = nn.Sequential(
            nn.Linear(fused_dim, hidden_dim),
            nn.LayerNorm(hidden_dim),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(hidden_dim, proj_dim),
        )
        self._init_weights()

    def _init_weights(self) -> None:
        nn.init.normal_(self.embedding.weight, mean=0.0, std=0.05)
        with torch.no_grad():
            self.embedding.weight[PAD_ID].zero_()
        for name, param in self.gru.named_parameters():
            if "weight_ih" in name:
                nn.init.xavier_uniform_(param)
            elif "weight_hh" in name:
                nn.init.orthogonal_(param)
            elif "bias" in name:
                nn.init.zeros_(param)
        for mod in self.modules():
            if isinstance(mod, nn.Linear):
                nn.init.xavier_uniform_(mod.weight)
                if mod.bias is not None:
                    nn.init.zeros_(mod.bias)

    def _encode_sequence(self, token_ids: torch.Tensor) -> torch.Tensor:
        emb = self.embed_drop(self.embedding(token_ids))  # [B, L, E]
        mask = token_ids != PAD_ID  # [B, L]
        seq_out, _ = self.gru(emb)  # [B, L, 2*H]

        # 1. Masked Self-Attention Pooling
        attn_logits = self.attn_fc(seq_out).squeeze(-1)  # [B, L]
        attn_logits = attn_logits.masked_fill(~mask, -1e9)
        attn_weights = torch.softmax(attn_logits, dim=-1).unsqueeze(-1)  # [B, L, 1]
        attn_pool = (seq_out * attn_weights).sum(dim=1)  # [B, 2*H]

        # 2. Masked Max Pooling
        max_input = seq_out.masked_fill(~mask.unsqueeze(-1), -1e9)
        max_pool = max_input.max(dim=1).values  # [B, 2*H]

        return torch.cat([attn_pool, max_pool], dim=-1)  # [B, 4*H]

    def encode_query(self, token_ids: torch.Tensor) -> torch.Tensor:
        fused = self._encode_sequence(token_ids)
        return F.normalize(self.query_proj(fused), p=2, dim=-1)

    def encode_product(self, token_ids: torch.Tensor) -> torch.Tensor:
        fused = self._encode_sequence(token_ids)
        return F.normalize(self.product_proj(fused), p=2, dim=-1)


def build_model(model_type: str, config: dict) -> nn.Module:
    if model_type == "mean_pool_biencoder":
        return MeanPoolBiEncoder(**config)
    if model_type == "bigru_attention_biencoder":
        return BiGRUAttentionBiEncoder(**config)
    raise ValueError(f"Unknown model_type: {model_type}")
