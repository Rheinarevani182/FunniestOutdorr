import os
import time
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.catalog import CatalogEngine
from app.schemas import (
    AdviseRequest,
    AdviseResponse,
    HealthResponse,
    RecommendRequest,
    RecommendResponse,
    ScoredProduct,
    SearchRequest,
    SearchResponse,
)

SEARCH_MODE = os.getenv("AI_SEARCH_MODE", "mock-lexical")
RECOMMEND_MODE = os.getenv("AI_RECOMMEND_MODE", "mock-complementary")
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:5174").split(",") if o.strip()]

app = FastAPI(
    title="Funniest Outdoor AI Service",
    version="1.0.0",
    description=(
        "Decoupled FastAPI service untuk Semantic Search Katalog (GenAI Side Quest), "
        "Gear Bundling Recommender Serving (DS Main Quest), dan Gear Safety Advisor (RAG Opsional)."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

engine = CatalogEngine()


@app.get("/health", response_model=HealthResponse, tags=["System"])
def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        service="funniest-outdoor-ai-service",
        version=app.version,
        search_mode=SEARCH_MODE,
        recommend_mode=RECOMMEND_MODE,
        catalog_items_loaded=len(engine.items_only),
        catalog_bundles_loaded=len(engine.bundles_only),
    )


@app.post("/search", response_model=SearchResponse, tags=["Semantic Search"])
def search_catalog(payload: SearchRequest) -> SearchResponse:
    t0 = time.perf_counter()
    matches, suggestions = engine.search_mock(
        raw_query=payload.query,
        top_k=payload.top_k,
        include_bundles=payload.include_bundles,
    )
    latency_ms = round((time.perf_counter() - t0) * 1000, 2)
    return SearchResponse(
        ids=[m["product_id"] for m in matches],
        mode=SEARCH_MODE,
        suggestions=suggestions,
        latency_ms=latency_ms,
        results=[ScoredProduct(**m) for m in matches],
    )


@app.post("/recommend", response_model=RecommendResponse, tags=["Gear Recommender"])
def recommend_gear(payload: RecommendRequest) -> RecommendResponse:
    t0 = time.perf_counter()
    matches = engine.recommend_mock(item_ids=payload.item_ids, top_k=payload.top_k)
    latency_ms = round((time.perf_counter() - t0) * 1000, 2)
    return RecommendResponse(
        ids=[m["product_id"] for m in matches],
        mode=RECOMMEND_MODE,
        latency_ms=latency_ms,
        results=[ScoredProduct(**m) for m in matches],
    )


@app.post("/advise", response_model=AdviseResponse, tags=["Gear Safety Advisor (Draft)"])
def advise_gear(payload: AdviseRequest) -> AdviseResponse:
    data = engine.advise_mock(
        mountain=payload.mountain,
        cart_item_ids=payload.cart_item_ids,
        duration_days=payload.duration_days,
    )
    return AdviseResponse(**data)
