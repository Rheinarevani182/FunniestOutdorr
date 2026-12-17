# Dashboard API – Funniest Outdoor

API JSON untuk dasbor admin. Dibangun dengan FastAPI + pandas, sumber data sementara berupa CSV di `data/` (laporan Sewa Scale September 2026).

## Menjalankan

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8100
```

Buka http://localhost:8100/docs untuk mencoba semua endpoint. Tes otomatis: `pytest`.

## Endpoint

Semua endpoint menerima filter opsional `start` dan `end` (YYYY-MM-DD, berdasarkan tanggal mulai sewa).

| Endpoint | Isi | Estimasi? |
|---|---|---|
| `GET /dashboard/summary` | KPI: order, omzet, rata-rata, durasi, uang masuk, rasio batal | tidak |
| `GET /dashboard/revenue-daily` | Omzet dan jumlah order per tanggal | tidak |
| `GET /dashboard/orders-by-weekday` | Order dan omzet per hari dalam seminggu | tidak |
| `GET /dashboard/duration` | Jumlah order per lama sewa (hari) | tidak |
| `GET /dashboard/payments` | Jumlah dan nilai per metode bayar | tidak |
| `GET /dashboard/top-products?metric=qty\|unit_days&limit=10` | Produk teratas | ya |
| `GET /dashboard/bundles` | Performa tiap paket | ya |
| `GET /health` | Cek layanan hidup | – |

Semua respons berbentuk sama:

```json
{ "is_estimate": false, "note": null, "data": ... }
```

Kalau `is_estimate` bernilai `true`, frontend sebaiknya menampilkan `note` sebagai peringatan, karena rincian produk per order hasil rekonstruksi dari pencocokan harga, bukan catatan asli.

Contoh `GET /dashboard/summary`:

```json
{"is_estimate":false,"note":null,"data":{"period_start":"2026-09-01","period_end":"2026-09-30",
 "orders_total":466,"orders_completed":459,"orders_cancelled":7,"cancel_rate":0.015,
 "revenue":42153000,"avg_order_value":91837,"avg_duration_days":1.41,
 "payments_total":42409000,"bundle_order_share":0.3094}}
```

## Konfigurasi

| Variabel | Fungsi | Bawaan |
|---|---|---|
| `CORS_ORIGINS` | Alamat frontend yang boleh memanggil API, dipisah koma | `*` (ganti di produksi) |
| `DASHBOARD_DATA_DIR` | Folder berisi CSV | `./data` |

## Catatan data

- Total omzet September (Rp42.153.000) cocok dengan laporan Sewa Scale asli.
- Stok di `item_variants.csv` masih placeholder (50 untuk semua produk), jadi belum dipakai.
- Menambah bulan baru: gabungkan baris bulan baru ke `bookings.csv`, `booking_items.csv`, dan `payments.csv`, lalu restart server.
- Pindah ke PostgreSQL: ganti isi fungsi `_load()` di `app/data.py` dengan query ke tabel yang sama. Endpoint di `main.py` tidak perlu diubah.

## Deploy di Render

Tambahkan service web Python baru di `render.yaml` dengan root folder ini, build command `pip install -r requirements.txt`, start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, dan isi `CORS_ORIGINS` dengan alamat frontend.
