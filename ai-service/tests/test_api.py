from fastapi.testclient import TestClient

from app.catalog import CARRIERS_PREMIUM, TENTS
from app.main import app

client = TestClient(app)


def test_health_and_openapi():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["catalog_items_loaded"] == 64
    assert body["catalog_bundles_loaded"] == 14

    spec = client.get("/openapi.json")
    assert spec.status_code == 200
    paths = spec.json()["paths"]
    assert "/search" in paths and "/recommend" in paths and "/health" in paths


def test_search_natural_language_and_typo():
    res = client.post("/search", json={"query": "tenda tahan badai kapasitas 4 orang"})
    assert res.status_code == 200
    body = res.json()
    assert "ids" in body and "mode" in body and "suggestions" in body
    assert "P017" in body["ids"] or "P016" in body["ids"]

    typo_res = client.post("/search", json={"query": "tnda campng 4p"})
    assert typo_res.status_code == 200
    assert len(typo_res.json()["ids"]) > 0


def test_search_empty_and_off_topic():
    empty_res = client.post("/search", json={"query": "   "})
    assert empty_res.status_code == 200
    assert empty_res.json()["ids"] == []

    off_res = client.post("/search", json={"query": "sewa mobil avanza matic"})
    assert off_res.status_code == 200
    assert isinstance(off_res.json()["ids"], list)


def test_recommend_complementary_and_no_substitutes():
    res = client.post("/recommend", json={"item_ids": ["P017"], "top_k": 4})
    assert res.status_code == 200
    body = res.json()
    ids = body["ids"]
    assert len(ids) == 4
    assert "P017" not in ids
    # Must NOT recommend another tent (substitute)
    assert not (set(ids) & TENTS)


def test_recommend_headlamp_suggests_battery_and_accepts_limit_alias():
    res = client.post("/recommend", json={"item_ids": ["P054"], "limit": 4})
    assert res.status_code == 200
    ids = res.json()["ids"]
    assert "P077" in ids

    # Premium carrier already includes raincover -> must not suggest P032
    prem_res = client.post("/recommend", json={"item_ids": ["P021"], "top_k": 6})
    assert prem_res.status_code == 200
    assert "P032" not in prem_res.json()["ids"]
    assert not (set(prem_res.json()["ids"]) & CARRIERS_PREMIUM)


def test_advise_draft_structured_json():
    res = client.post(
        "/advise",
        json={"mountain": "Gunung Penanggungan", "cart_item_ids": ["P035", "P030"], "duration_days": 1},
    )
    assert res.status_code == 200
    body = res.json()
    assert 0 <= body["readiness_score"] <= 100
    assert "P054" in body["missing_critical"]
    assert isinstance(body["warnings"], list) and len(body["warnings"]) > 0
