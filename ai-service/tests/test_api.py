from fastapi.testclient import TestClient

from app.catalog import CARRIERS_PREMIUM, TENTS
from app.main import app

client = TestClient(app)


def test_health_and_custom_encoder_loaded():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["custom_encoder_loaded"] is True
    assert body["search_mode"] == "custom-neural-biencoder"
    assert body["vocab_size"] > 500
    assert body["side_quest_multilingual_enabled"] is False
    assert body["catalog_items_loaded"] == 64
    assert body["catalog_bundles_loaded"] == 14

    spec = client.get("/openapi.json")
    assert spec.status_code == 200
    paths = spec.json()["paths"]
    assert "/search" in paths and "/recommend" in paths and "/health" in paths


def test_search_custom_neural_natural_language_and_typo():
    res = client.post("/search", json={"query": "tenda tahan badai kapasitas 4 orang"})
    assert res.status_code == 200
    body = res.json()
    assert body["mode"] == "custom-neural-biencoder"
    assert "P017" in body["ids"][:3] or "P016" in body["ids"][:3]

    typo_res = client.post("/search", json={"query": "tnda campng 4p"})
    assert typo_res.status_code == 200
    tbody = typo_res.json()
    assert len(tbody["ids"]) > 0
    assert "P017" in tbody["ids"][:5] or "P016" in tbody["ids"][:5]

    shoe_typo = client.post("/search", json={"query": "septu treking anti licin"})
    assert shoe_typo.status_code == 200
    assert "P035" in shoe_typo.json()["ids"][:3]


def test_search_synonym_and_tektok():
    hl = client.post("/search", json={"query": "senter kepala buat summit attack malam"})
    assert hl.status_code == 200
    assert "P054" in hl.json()["ids"][:3]

    sb = client.post("/search", json={"query": "kantung tidur polar hangat"})
    assert sb.status_code == 200
    assert "P034" in sb.json()["ids"][:3]

    tektok = client.post("/search", json={"query": "tas kecil ringan buat tektok 1 hari", "top_k": 5})
    assert tektok.status_code == 200
    top5 = set(tektok.json()["ids"][:5])
    assert top5 & {"P030", "P029", "P035", "P037", "P054", "P044"}
    assert "P049" not in top5
    assert "P050" not in top5

    tektok_short = client.post("/search", json={"query": "rekomendasi tektok", "top_k": 5})
    assert tektok_short.status_code == 200
    short_ids = tektok_short.json()["ids"]
    assert len(short_ids) >= 4
    assert not (set(short_ids) & TENTS)


def test_search_empty_and_off_topic_fallback():
    empty_res = client.post("/search", json={"query": "   "})
    assert empty_res.status_code == 200
    assert empty_res.json()["ids"] == []

    off_res = client.post("/search", json={"query": "sewa mobil avanza matic"})
    assert off_res.status_code == 200
    assert isinstance(off_res.json()["ids"], list)


def test_recommend_complementary_and_no_substitutes():
    res = client.post("/recommend", json={"item_ids": ["P017"], "top_k": 4})
    assert res.status_code == 200
    ids = res.json()["ids"]
    assert len(ids) == 4
    assert "P017" not in ids
    assert not (set(ids) & TENTS)


def test_recommend_headlamp_suggests_battery_and_accepts_limit_alias():
    res = client.post("/recommend", json={"item_ids": ["P054"], "limit": 4})
    assert res.status_code == 200
    assert "P077" in res.json()["ids"]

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
