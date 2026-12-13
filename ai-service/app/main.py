import os
import sys
import time
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from app.catalog import CatalogEngine
from app.neural_search import CustomNeuralSearchEngine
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
from app.side_quest_multilingual import OptionalMultilingualSideQuest, is_side_quest_enabled
from chatbot_progress.main import ChatRequest as RagChatRequest, chat as rag_chat_handler
from chatbot_progress.semantic_bridge import register_local_searcher

RECOMMEND_MODE = os.getenv("AI_RECOMMEND_MODE", "mock-complementary")
SIMILARITY_THRESHOLD = float(os.getenv("AI_SIMILARITY_THRESHOLD", "0.35"))
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:5174").split(",")
    if o.strip()
]

app = FastAPI(
    title="Funniest Outdoor AI Service",
    version="2.0.0",
    description=(
        "Decoupled FastAPI service untuk Pencarian Katalog Semantik berbasis Custom PyTorch Bi-Encoder "
        "(100% dilatih dari nol tanpa pretrained model), Gear Bundling Recommender, dan Gear Safety Advisor."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 1. Load catalog & lexical fallback engine
engine = CatalogEngine()

# 2. Load Main Quest Custom PyTorch Bi-Encoder (best_custom_encoder.pt + vocab.json) & precompute 64 catalog vectors
neural_engine = CustomNeuralSearchEngine(similarity_threshold=SIMILARITY_THRESHOLD)
if neural_engine.loaded:
    register_local_searcher(neural_engine.search)

# 3. Isolated optional Side Quest (disabled by default: ENABLE_SIDE_QUEST_MULTILINGUAL=false)
side_quest_engine = OptionalMultilingualSideQuest(catalog_items=engine.items_only)

# 4. Load Data Science Hybrid Two-Tower + PMI Gear Bundling Recommender (recommender/artifacts/)
try:
    from recommender.api import RecommenderService as _DSRecommenderService
    ds_recommender = _DSRecommenderService()
    RECOMMEND_MODE = "hybrid-two-tower-fe-pmi-v1"
except Exception as _rec_err:
    print(f"[ai-service] DS Recommender tidak dimuat (fallback ke mock): {_rec_err}", flush=True)
    ds_recommender = None


@app.get("/", tags=["System"])
def root_info() -> dict:
    return {
        "status": "ok",
        "service": "funniest-outdoor-ai-service",
        "version": app.version,
        "docs": "/docs",
        "health": "/health",
        "endpoints": ["POST /search", "POST /recommend", "POST /advise"],
    }


@app.get("/health", response_model=HealthResponse, tags=["System"])
def health_check() -> HealthResponse:
    active_search_mode = "custom-neural-biencoder" if neural_engine.loaded else "keyword-fallback"
    return HealthResponse(
        status="ok",
        service="funniest-outdoor-ai-service",
        version=app.version,
        search_mode=active_search_mode,
        recommend_mode=RECOMMEND_MODE,
        custom_encoder_loaded=neural_engine.loaded,
        custom_encoder_name=neural_engine.model_name,
        vocab_size=len(neural_engine.vocab) if neural_engine.vocab is not None else 0,
        side_quest_multilingual_enabled=is_side_quest_enabled(),
        catalog_items_loaded=len(engine.items_only),
        catalog_bundles_loaded=len(engine.bundles_only),
    )


@app.post("/search", response_model=SearchResponse, tags=["Semantic Search (From-Scratch PyTorch)"])
def search_catalog(payload: SearchRequest) -> SearchResponse:
    t0 = time.perf_counter()
    raw_query = (payload.query or "").strip()
    if not raw_query:
        return SearchResponse(ids=[], mode="custom-neural-biencoder" if neural_engine.loaded else "keyword-fallback", suggestions=[], latency_ms=0.0, results=[])

    # Optional Side Quest path (ONLY when explicitly enabled via feature flag; default False)
    if side_quest_engine.enabled and not payload.include_bundles:
        sq_matches, sq_sugg = side_quest_engine.search(raw_query, top_k=payload.top_k)
        if sq_matches:
            lat_ms = round((time.perf_counter() - t0) * 1000, 2)
            return SearchResponse(
                ids=[m["product_id"] for m in sq_matches],
                mode="side-quest-multilingual",
                suggestions=sq_sugg,
                latency_ms=lat_ms,
                results=[ScoredProduct(**m) for m in sq_matches],
            )

    # Main Quest path: 100% From-Scratch Custom PyTorch Bi-Encoder (for catalog items P015-P078)
    if neural_engine.loaded and not payload.include_bundles:
        neural_matches, top_score = neural_engine.search(raw_query, top_k=payload.top_k)
        if neural_matches and top_score >= neural_engine.similarity_threshold:
            lat_ms = round((time.perf_counter() - t0) * 1000, 2)
            suggestions = [m["name"] for m in neural_matches[:3]] if top_score < 0.50 else []
            return SearchResponse(
                ids=[m["product_id"] for m in neural_matches],
                mode="custom-neural-biencoder",
                suggestions=suggestions,
                latency_ms=lat_ms,
                results=[ScoredProduct(**m) for m in neural_matches],
            )

    # Automatic fallback to keyword/fuzzy matching when similarity < threshold or include_bundles=True
    matches, suggestions = engine.search_mock(
        raw_query=raw_query,
        top_k=payload.top_k,
        include_bundles=payload.include_bundles,
    )
    latency_ms = round((time.perf_counter() - t0) * 1000, 2)
    return SearchResponse(
        ids=[m["product_id"] for m in matches],
        mode="keyword-fallback",
        suggestions=suggestions,
        latency_ms=latency_ms,
        results=[ScoredProduct(**m) for m in matches],
    )


@app.post("/recommend", response_model=RecommendResponse, tags=["Gear Recommender"])
def recommend_gear(payload: RecommendRequest) -> RecommendResponse:
    t0 = time.perf_counter()
    if ds_recommender is not None:
        ds_resp = ds_recommender.recommend(
            cart_items=payload.item_ids,
            top_k=payload.top_k,
            available_product_ids=[it["product_id"] for it in engine.items_only],
        )
        results = [
            ScoredProduct(
                product_id=r.product_id,
                name=r.product_name,
                category=r.category,
                score=r.score,
            )
            for r in ds_resp.recommendations
        ]
        return RecommendResponse(
            ids=[r.product_id for r in results],
            mode="hybrid-two-tower-fallback" if ds_resp.fallback_used else ds_resp.model_version,
            latency_ms=ds_resp.latency_ms,
            results=results,
        )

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


@app.post("/chat", tags=["Hybrid RAG Chatbot (Gemini)"])
def chat_rag(payload: RagChatRequest):
    return rag_chat_handler(payload)
