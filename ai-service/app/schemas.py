from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class HealthResponse(BaseModel):
    status: str = "ok"
    service: str = "funniest-outdoor-ai-service"
    version: str = "2.0.0"
    search_mode: str
    recommend_mode: str
    custom_encoder_loaded: bool = False
    custom_encoder_name: str = "unloaded"
    vocab_size: int = 0
    side_quest_multilingual_enabled: bool = False
    catalog_items_loaded: int
    catalog_bundles_loaded: int


class SearchRequest(BaseModel):
    query: str = Field(
        default="",
        max_length=300,
        description="Kueri bahasa natural pendaki (contoh: 'tenda tahan badai kapasitas 4 orang')",
        examples=["tenda tahan badai kapasitas 4 orang"],
    )
    top_k: int = Field(default=10, ge=1, le=30, description="Jumlah maksimal hasil pencarian")
    include_bundles: bool = Field(
        default=False,
        description="Sertakan ID paket bundle (P001-P014). Default False agar cocok dengan tabel items (P015-P078).",
    )


class ScoredProduct(BaseModel):
    product_id: str
    name: str
    category: str
    score: float


class SearchResponse(BaseModel):
    ids: List[str] = Field(default_factory=list, description="Daftar ID produk terurut berdasarkan relevansi")
    mode: str = Field(description="Mode mesin pencari aktif (custom-neural-biencoder | keyword-fallback | side-quest-multilingual)")
    suggestions: List[str] = Field(default_factory=list, description="Saran nama produk terdekat jika skor rendah")
    latency_ms: float = Field(default=0.0, description="Waktu inferensi dalam milidetik")
    results: List[ScoredProduct] = Field(default_factory=list, description="Detail skor opsional untuk debugging/evaluasi")


class RecommendRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    item_ids: List[str] = Field(
        default_factory=list,
        max_length=50,
        description="Daftar product_id yang sedang ada di keranjang",
        examples=[["P017", "P034"]],
    )
    top_k: int = Field(
        default=4,
        ge=1,
        le=12,
        alias="limit",
        description="Jumlah rekomendasi produk komplementer (menerima top_k maupun limit)",
    )


class RecommendResponse(BaseModel):
    ids: List[str] = Field(default_factory=list, description="Daftar ID produk komplementer non-substitusi")
    mode: str = Field(description="Mode recommender aktif (mock-complementary | ml-recommender)")
    latency_ms: float = Field(default=0.0)
    results: List[ScoredProduct] = Field(default_factory=list)


class AdviseRequest(BaseModel):
    mountain: str = Field(default="Gunung Penanggungan", max_length=120, examples=["Gunung Penanggungan"])
    cart_item_ids: List[str] = Field(default_factory=list, max_length=50, examples=[["P035", "P030"]])
    duration_days: int = Field(default=1, ge=1, le=14)


class AdviseResponse(BaseModel):
    mountain: str
    trip_type: str
    mode: str
    readiness_score: int = Field(ge=0, le=100)
    missing_critical: List[str] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
    tips: List[str] = Field(default_factory=list)
    note: Optional[str] = None
