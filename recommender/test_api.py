"""Automated tests for Funniest Outdoor Gear Bundling Recommender API."""

from fastapi.testclient import TestClient

from recommender.api import app
from recommender.rules import BUNDLE_COMPONENTS, SUBSTITUTION_GROUPS

client = TestClient(app)


def test_health():
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["catalog_size"] == 78


def test_recommend_tent_no_substitutes():
    """Project Plan test case: Adding Tenda 4P (P017) must recommend complementary gear, NOT other tents."""
    res = client.post("/api/v1/recommend", json={"cart_items": ["P017"], "duration_days": 2, "top_k": 5})
    assert res.status_code == 200
    body = res.json()
    assert body["fallback_used"] is False
    assert body["latency_ms"] < 500.0
    assert len(body["recommendations"]) == 5

    rec_ids = {r["product_id"] for r in body["recommendations"]}
    assert "P017" not in rec_ids
    assert rec_ids.isdisjoint(SUBSTITUTION_GROUPS["tenda"]), "Must not recommend another tent!"


def test_recommend_bundle_excludes_components():
    """Adding Paket 2 Orang (P004) must not recommend items already inside Paket 2 Orang or other bundles."""
    res = client.post("/api/v1/recommend", json={"cart_items": ["P004"], "duration_days": 2, "top_k": 5})
    assert res.status_code == 200
    body = res.json()
    rec_ids = {r["product_id"] for r in body["recommendations"]}
    assert rec_ids.isdisjoint(BUNDLE_COMPONENTS["P004"])
    assert rec_ids.isdisjoint(SUBSTITUTION_GROUPS["bundle"])
    assert rec_ids.isdisjoint(SUBSTITUTION_GROUPS["tenda"])


def test_empty_cart_fallback():
    """Empty cart should gracefully fall back to popular items."""
    res = client.post("/api/v1/recommend", json={"cart_items": [], "top_k": 5})
    assert res.status_code == 200
    body = res.json()
    assert body["fallback_used"] is True
    assert len(body["recommendations"]) == 5


def test_schedule_aware_availability_filter():
    """If available_product_ids is provided, only those items may be returned."""
    allowed = ["P042", "P063", "P057"]
    res = client.post(
        "/api/v1/recommend",
        json={"cart_items": ["P017"], "top_k": 5, "available_product_ids": allowed},
    )
    assert res.status_code == 200
    rec_ids = {r["product_id"] for r in res.json()["recommendations"]}
    assert rec_ids.issubset(set(allowed))
