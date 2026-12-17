from fastapi.testclient import TestClient

from app.main import app

c = TestClient(app)


def test_summary_matches_laporan_sewascale():
    r = c.get("/dashboard/summary").json()["data"]
    assert r["orders_total"] == 466 and r["orders_completed"] == 459
    assert r["revenue"] == 42_153_000


def test_all_endpoints_ok():
    for p in ["revenue-daily", "orders-by-weekday", "duration", "payments", "top-products", "bundles"]:
        assert c.get(f"/dashboard/{p}").status_code == 200


def test_date_filter_and_validation():
    r = c.get("/dashboard/summary?start=2026-09-01&end=2026-09-07").json()["data"]
    assert 0 < r["orders_total"] < 466
    assert c.get("/dashboard/top-products?metric=salah").status_code == 422
    assert c.get("/dashboard/summary?start=2030-01-01").json()["data"]["orders_total"] == 0
