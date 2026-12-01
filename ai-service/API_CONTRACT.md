# Kontrak Antarmuka AI Service (OpenAPI / Swagger) — Funniest Outdoor

**Versi:** `1.0.0` (Minggu 1 — Disepakati lintas tim Full Stack, Data Science, & GenAI)  
**Base URL Lokal:** `http://127.0.0.1:8000`  
**Swagger UI:** `http://127.0.0.1:8000/docs`  
**OpenAPI JSON:** `http://127.0.0.1:8000/openapi.json`

Kontrak ini diselaraskan 100% dengan Core Backend Express (`backend/src/services/aiGateway.js`) dan skema PostgreSQL (`backend/src/scripts/import-csv.js`).

---

## 1. Standar ID Produk & Sinkronisasi Database
* **`P015` – `P078` (64 SKU):** Masuk tabel PostgreSQL `items` (`individual_rental` & `sold_product`). Secara default, endpoint `POST /search` dan `POST /recommend` mengembalikan ID dari rentang ini agar cocok langsung dengan `items.find((p) => p.id === id)` di frontend.
* **`P001` – `P014` (14 Paket):** Masuk tabel PostgreSQL `bundles`. Dapat disertakan jika `include_bundles: true`.
* **Dimensi Embedding (`pgvector`):** `backend/db/schema.sql` menyediakan `items.embedding vector(384)` dengan indeks HNSW `vector_cosine_ops`. Kandidat utama Minggu 1–2 adalah model **384 dimensi** (`paraphrase-multilingual-MiniLM-L12-v2` & `intfloat/multilingual-e5-small`).

---

## 2. Daftar Endpoint

### A. `GET /health`
Mengecek status server AI, mode aktif, dan jumlah katalog termuat.

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "funniest-outdoor-ai-service",
  "version": "1.0.0",
  "search_mode": "mock-lexical",
  "recommend_mode": "mock-complementary",
  "catalog_items_loaded": 64,
  "catalog_bundles_loaded": 14
}
```

---

### B. `POST /search` — Semantic Search Katalog (Side Quest GenAI)
Dipanggil oleh Core Backend (`aiGateway.js` → `callAiService("/search", { query })`) dengan batas timeout **`1000 ms`**.

**Request Body:**
```json
{
  "query": "tenda tahan badai kapasitas 4 orang",
  "top_k": 10,
  "include_bundles": false
}
```
| Field | Tipe | Wajib | Default | Keterangan |
| :--- | :--- | :---: | :---: | :--- |
| `query` | `string` | Ya | — | Teks pencarian bahasa natural pendaki (maks 300 karakter) |
| `top_k` | `int` | Tidak | `10` | Jumlah maksimal hasil (1–30) |
| `include_bundles` | `bool` | Tidak | `false` | Jika `false`, hanya mengembalikan ID tabel `items` (`P015–P078`) |

**Response (`200 OK`):**
```json
{
  "ids": ["P017", "P016", "P018"],
  "mode": "mock-lexical",
  "suggestions": [],
  "latency_ms": 1.42,
  "results": [
    {
      "product_id": "P017",
      "name": "Tenda 4-5P (4-5 Orang)",
      "category": "Tenda 2 Layer",
      "score": 0.912
    }
  ]
}
```
> **Kompatibilitas `aiGateway.js`:** Core Backend membaca field `ids`, `mode`, dan `suggestions`. Jika FastAPI tidak merespons dalam `1000 ms`, Core Backend otomatis fallback ke PostgreSQL `pg_trgm`/ILIKE (*decoupled serving*).

---

### C. `POST /recommend` — Rekomendasi Gear Bundling (Main Quest DS + Serving GenAI)
Dipanggil oleh Core Backend (`aiGateway.js` → `callAiService("/recommend", { item_ids, top_k })`).

**Request Body:**
```json
{
  "item_ids": ["P017"],
  "top_k": 4
}
```
| Field | Tipe | Wajib | Default | Keterangan |
| :--- | :--- | :---: | :---: | :--- |
| `item_ids` | `string[]` | Ya | `[]` | Daftar `item_id` yang sedang ada di keranjang (maks 50) |
| `top_k` (alias: `limit`) | `int` | Tidak | `4` | Jumlah rekomendasi komplementer (1–12) |

**Response (`200 OK`):**
```json
{
  "ids": ["P034", "P042", "P057", "P063"],
  "mode": "mock-complementary",
  "latency_ms": 0.85,
  "results": [
    {
      "product_id": "P034",
      "name": "Sleeping Bag",
      "category": "Perlengkapan Pribadi",
      "score": 0.95
    }
  ]
}
```
**Aturan Wajib Output `/recommend`:**
1. Tidak pernah mengembalikan item yang sudah ada di `item_ids`.
2. Tidak pernah mengembalikan produk substitusi (mis. keranjang berisi `P017` Tenda 4-5P tidak boleh direkomendasikan tenda lain `P015–P020`; Carrier Premium `P021–P027` tidak direkomendasikan `P032` Rain Cover).
3. Pada Minggu 1 menggunakan *mock complementary* berbasis relasi katalog; pada Minggu 2 diganti dengan model terlatih sendiri dari tim DS (`Co-occurrence / Two-Tower`, `mode = "ml-recommender"`).

---

### D. `POST /advise` — Gear Safety Advisor *(Draft Side Quest Opsional — Minggu 2)*
Validasi kelengkapan keranjang terhadap profil gunung tujuan dengan output JSON terstruktur.

**Request Body:**
```json
{
  "mountain": "Gunung Penanggungan",
  "cart_item_ids": ["P035", "P030"],
  "duration_days": 1
}
```

**Response (`200 OK`):**
```json
{
  "mountain": "Gunung Penanggungan",
  "trip_type": "tektok / 1 hari",
  "mode": "mock-advisor",
  "readiness_score": 60,
  "missing_critical": ["P054", "P077", "P039"],
  "warnings": ["Belum ada alat penerangan (Headlamp) dan baterai cadangan."],
  "tips": ["Bawa minimal 2 liter air karena jalur Penanggungan terjal dan minim sumber air."]
}
```
