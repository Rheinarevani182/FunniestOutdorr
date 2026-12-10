import json
import os
from datetime import date
from typing import Optional

import pandas as pd
from fastapi import Depends, FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

from .data import Slice, get_slice

app = FastAPI(title="Funniest Outdoor Dashboard API", version="0.1.0")

# Di produksi isi CORS_ORIGINS dengan alamat frontend, mis. "https://web-kelompok.onrender.com"
origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",")]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET"], allow_headers=["*"])

WEEKDAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
ESTIMATE_NOTE = (
    "Rincian produk per order disusun dari pencocokan total harga, bukan catatan item asli. "
    "Gunakan untuk melihat pola, bukan angka pasti per produk."
)


def current_slice(
    start: Optional[date] = Query(None, description="Tanggal mulai sewa paling awal (YYYY-MM-DD)"),
    end: Optional[date] = Query(None, description="Tanggal mulai sewa paling akhir (YYYY-MM-DD)"),
) -> Slice:
    return get_slice(start, end)


def ok(data, estimate: bool = False) -> dict:
    return {"is_estimate": estimate, "note": ESTIMATE_NOTE if estimate else None, "data": data}


def records(df: pd.DataFrame) -> list:
    return json.loads(df.to_json(orient="records"))


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/dashboard/summary")
def summary(s: Slice = Depends(current_slice)):
    b, d = s.bookings, s.done
    n = len(d)
    revenue = int(d["total"].sum())
    return ok({
        "period_start": b["start_date"].min().strftime("%Y-%m-%d") if len(b) else None,
        "period_end": b["start_date"].max().strftime("%Y-%m-%d") if len(b) else None,
        "orders_total": int(len(b)),
        "orders_completed": int(n),
        "orders_cancelled": int(len(b) - n),
        "cancel_rate": round((len(b) - n) / len(b), 4) if len(b) else 0,
        "revenue": revenue,
        "avg_order_value": round(revenue / n) if n else 0,
        "avg_duration_days": round(float(d["days"].mean()), 2) if n else 0,
        "payments_total": int(s.payments["amount"].sum()),
        "bundle_order_share": round(float(d["bundle_id"].notna().mean()), 4) if n else 0,
    })


@app.get("/dashboard/revenue-daily")
def revenue_daily(s: Slice = Depends(current_slice)):
    d = s.done
    if d.empty:
        return ok([])
    g = d.groupby("start_date").agg(orders=("id", "count"), revenue=("total", "sum"))
    g = g.reindex(pd.date_range(g.index.min(), g.index.max()), fill_value=0)
    return ok([{"date": i.strftime("%Y-%m-%d"), "orders": int(r["orders"]), "revenue": int(r["revenue"])}
               for i, r in g.iterrows()])


@app.get("/dashboard/orders-by-weekday")
def orders_by_weekday(s: Slice = Depends(current_slice)):
    d = s.done
    g = d.groupby(d["start_date"].dt.weekday).agg(orders=("id", "count"), revenue=("total", "sum"))
    g = g.reindex(range(7), fill_value=0)
    return ok([{"weekday": i, "name": WEEKDAYS[i], "orders": int(r["orders"]), "revenue": int(r["revenue"])}
               for i, r in g.iterrows()])


@app.get("/dashboard/duration")
def duration(s: Slice = Depends(current_slice)):
    g = s.done.groupby("days").size().rename("orders").reset_index()
    return ok(records(g))


@app.get("/dashboard/payments")
def payments(s: Slice = Depends(current_slice)):
    g = s.payments.groupby("method").agg(count=("id", "count"), amount=("amount", "sum")).reset_index()
    return ok(records(g))


@app.get("/dashboard/top-products")
def top_products(
    metric: str = Query("qty", pattern="^(qty|unit_days)$", description="qty = jumlah unit, unit_days = unit x hari sewa"),
    limit: int = Query(10, ge=1, le=64),
    s: Slice = Depends(current_slice),
):
    l = s.lines.assign(unit_days=lambda x: x["quantity"] * x["days"])
    g = (l.groupby(["item_id", "product_name", "category"])
          .agg(qty=("quantity", "sum"), unit_days=("unit_days", "sum"))
          .reset_index().rename(columns={"product_name": "name"})
          .sort_values(metric, ascending=False).head(limit))
    return ok(records(g), estimate=True)


@app.get("/dashboard/bundles")
def bundles(s: Slice = Depends(current_slice)):
    d = s.done[s.done["bundle_id"].notna()]
    g = d.groupby("bundle_id").agg(orders=("id", "count"), revenue=("total", "sum"), avg_days=("days", "mean")).reset_index()
    out = s.bundles.rename(columns={"id": "bundle_id"}).merge(g, on="bundle_id", how="left")
    out[["orders", "revenue"]] = out[["orders", "revenue"]].fillna(0).astype(int)
    out["avg_order_value"] = (out["revenue"] / out["orders"].where(out["orders"] > 0)).round()
    out["avg_days"] = out["avg_days"].round(2)
    return ok(records(out.sort_values("orders", ascending=False)), estimate=True)
