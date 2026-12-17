"""Pemuat data dashboard. Sumber sementara: CSV di folder data/.

Nanti sumber ini bisa diganti ke PostgreSQL cukup dengan mengubah isi
fungsi `_load()`; bentuk DataFrame yang dihasilkan dan semua endpoint
di main.py tidak perlu berubah.
"""
import os
from dataclasses import dataclass
from datetime import date
from functools import lru_cache
from pathlib import Path
from typing import Optional

import pandas as pd

DATA_DIR = Path(os.getenv("DASHBOARD_DATA_DIR", Path(__file__).resolve().parent.parent / "data"))


@lru_cache(maxsize=1)
def _load() -> dict:
    bookings = pd.read_csv(DATA_DIR / "bookings.csv")
    bookings["start_date"] = pd.to_datetime(bookings["start_at"].str[:10])
    items = pd.read_csv(DATA_DIR / "items.csv")[["id", "name", "category"]]
    lines = pd.read_csv(DATA_DIR / "booking_items.csv")[["booking_id", "item_id", "quantity"]]
    lines = lines.merge(items.rename(columns={"id": "item_id", "name": "product_name"}), on="item_id")
    return {
        "bookings": bookings,
        "lines": lines,
        "payments": pd.read_csv(DATA_DIR / "payments.csv"),
        "bundles": pd.read_csv(DATA_DIR / "bundles.csv")[["id", "name", "description"]],
    }


def reload() -> None:
    """Kosongkan cache setelah file CSV diganti."""
    _load.cache_clear()


@dataclass
class Slice:
    bookings: pd.DataFrame  # semua order pada periode (termasuk batal)
    done: pd.DataFrame      # order yang tidak dibatalkan
    lines: pd.DataFrame     # item dari order yang tidak dibatalkan
    payments: pd.DataFrame
    bundles: pd.DataFrame


def get_slice(start: Optional[date] = None, end: Optional[date] = None) -> Slice:
    d = _load()
    b = d["bookings"]
    if start:
        b = b[b["start_date"] >= pd.Timestamp(start)]
    if end:
        b = b[b["start_date"] <= pd.Timestamp(end)]
    done = b[b["status"] != "cancelled"]
    lines = d["lines"][d["lines"]["booking_id"].isin(done["id"])]
    lines = lines.merge(done[["id", "days"]].rename(columns={"id": "booking_id"}), on="booking_id")
    payments = d["payments"][d["payments"]["booking_id"].isin(b["id"])]
    return Slice(b, done, lines, payments, d["bundles"])
