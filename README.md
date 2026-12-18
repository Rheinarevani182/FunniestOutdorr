<div align="center">
  <img src="./frontend/public/favicon.svg" alt="Funniest Outdoor Logo" width="96" height="96" />

  <h1>Funniest Outdoor</h1>

  <p>
    <strong>Platform web reservasi <em>schedule-aware</em>, POS kasir cepat, dan rekomendasi perlengkapan outdoor cerdas untuk UMKM Funniest Outdoor (Surabaya Utara).</strong>
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-153e35?style=flat-square&logo=react&logoColor=8ad4b8" alt="React 19" />
    <img src="https://img.shields.io/badge/Express-v5-153e35?style=flat-square&logo=express&logoColor=white" alt="Express v5" />
    <img src="https://img.shields.io/badge/PostgreSQL-Supabase-153e35?style=flat-square&logo=postgresql&logoColor=8ad4b8" alt="PostgreSQL" />
    <img src="https://img.shields.io/badge/PyTorch-From%20Scratch-d9822b?style=flat-square&logo=pytorch&logoColor=white" alt="PyTorch" />
    <img src="https://img.shields.io/badge/FastAPI-HF%20Spaces-153e35?style=flat-square&logo=fastapi&logoColor=8ad4b8" alt="FastAPI" />
    <img src="https://img.shields.io/badge/RAG-Gemini%20API-1f574b?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini RAG" />
  </p>

  <p>
    <a href="https://funniest-outdoor.vercel.app">Live Website</a>
    &nbsp;·&nbsp;
    <a href="#fitur-utama">Fitur Utama</a>
    &nbsp;·&nbsp;
    <a href="#arsitektur--tech-stack">Arsitektur</a>
    &nbsp;·&nbsp;
    <a href="#evaluasi-model-ai-main-quest--100-from-scratch-pytorch">Evaluasi AI &amp; DS</a>
    &nbsp;·&nbsp;
    <a href="#cara-menjalankan-secara-lokal">Cara Menjalankan</a>
    &nbsp;·&nbsp;
    <a href="#tim-pengembang-a26-cs144--nexa-404">Tim A26-CS144</a>
  </p>
</div>

> [!NOTE]
> **Asah 2026 Capstone Project** — **Tim `A26-CS144` (Nexa 404)** untuk mitra UMKM **Funniest Outdoor** (Surabaya Utara). Seluruh layanan sudah aktif di produksi: [Website (Vercel)](https://funniest-outdoor.vercel.app) · [Core API (Render)](https://funniest-outdoor-backend.onrender.com/api/health) · [AI Service (HF Spaces)](https://ejool-funniest-outdoor-ai.hf.space/health).

---

## Fitur Utama

### 1. Portal Pelanggan (Web Publik)
* **Pemilih Rentang Tanggal Dinamis (*Schedule-Aware*):** Mengecek ketersediaan unit berdasarkan irisan jadwal tanpa mengunci stok di tanggal lain.
* **Katalog, Paket Hemat & Kalkulator Tarif Bertingkat:** Perhitungan otomatis berdasarkan durasi sewa dan kelengkapan isi paket.
* **Pencarian Cerdas (*Semantic Search*):** Mendukung pencarian bahasa natural (terintegrasi dengan AI Service + *fallback* `pg_trgm`/keyword anti-*typo*).
* **Rekomendasi Perlengkapan Pelengkap (*Gear Bundling*):** Menyarankan alat komplementer pada keranjang sewa.
* **Reservasi & Nota Digital:** Pelanggan dapat melacak status DP/sewa dan membuka struk digital ringkas via tautan web.

### 2. Panel Staf & Kasir (*In-Store POS*)
* **Dynamic Order Editor:** Menambah/mengubah item (10+ barang) dan mengubah durasi sewa secara instan tanpa hapus-ulang transaksi.
* **Alur Operasional Lengkap:** Pencatatan DP/pelunasan manual (transfer/tunai), konfirmasi *keep* stok, serah terima + jaminan KTP/SIM, pengembalian alat & perhitungan biaya keterlambatan otomatis, hingga kirim nota via WhatsApp.

### 3. Dasbor Pemilik Usaha (Admin)
* **Analisis Bisnis *Real-Time*:** Ringkasan pendapatan sewa, pesanan aktif, penyewa belum kembali, tren 7 hari terakhir, produk terlaris, dan ekspor CSV.
* **Manajemen Inventaris & Pengaturan Toko:** Kelola produk, varian stok, tarif bertingkat, rekening DP, dan akun staf kasir.

---

## Arsitektur & Tech Stack

```text
[Frontend: React 19 + Vite 6]
             │  HTTP /api/*
             ▼
[Core Backend: Node.js + Express v5 + Zod]  ◄── Auth, POS, Schedule-Aware Booking, Nota, Analytics
      │                       │
      │ SQL (pg)              │ HTTP (timeout 1s + fallback otomatis)
      ▼                       ▼
[PostgreSQL + pgvector] ◄── [AI & Analytics Service: Python + FastAPI (HF Spaces)]
                              • POST /search      (Semantic Search — Custom PyTorch Bi-Encoder)
                              • POST /recommend   (Gear Bundling — Hybrid Two-Tower FE + PMI)
                              • POST /chat        (FUNO Hybrid RAG Chatbot — Gemini API)
                              • POST /advise      (Gear Safety Advisor per Gunung)
                              • GET  /dashboard/* (Analitik Historis Data Primer UMKM)
```

| Layer | Teknologi |
| :--- | :--- |
| **Frontend** | React 19, Vite 6, Lucide React, Custom CSS |
| **Core Backend** | Node.js (ESM), Express v5, Zod, `bcryptjs`, `jsonwebtoken`, `helmet` |
| **Database** | PostgreSQL 14+ (`pg`), `pgvector` (opsional/cloud), `pg_trgm` |
| **AI Service** | Python, FastAPI, Custom From-Scratch PyTorch Bi-Encoder (`best_custom_encoder.pt` + `vocab.json`), Recommender Model |

---

## Struktur Repositori

```text
FunniestOutdoor/
├── frontend/               # Aplikasi SPA pelanggan & panel POS/Admin (React + Vite)
│   ├── public/assets/      # Aset gambar & font lokal
│   ├── src/                # Komponen UI (main.jsx, core.jsx, public.jsx, admin.jsx, style.css)
│   └── vite.config.js      # Dev server port 5174 + proxy /api -> 127.0.0.1:5173
├── backend/                # Core Backend API, Hybrid Analytics & AI Gateway (Express v5 + PostgreSQL)
│   ├── db/schema.sql       # Skema relasional PostgreSQL (+ pgvector & pg_trgm ready)
│   ├── src/
│   │   ├── config/         # Validasi env & PostgreSQL pool
│   │   ├── middleware/     # Auth JWT cookie, Zod validator, error handler
│   │   ├── routes/         # auth, catalog, bookings, ai, admin, dashboard, health/openapi
│   │   ├── services/       # availability (sweep-line), pricing, bookings, aiGateway, dashboardGateway
│   │   └── scripts/        # migrate.js & seed.js
│   └── tests/              # Unit test core logic (node --test)
├── ai-service/             # Semantic Search (PyTorch Bi-Encoder), FUNO Hybrid RAG & Gear Advisor
├── dashboard-api/          # Analitik Historis Data Primer UMKM (FastAPI + Pandas)
├── recommender/            # Model Rekomendasi Gear Bundling & FastAPI Serving
│   ├── artifacts/          # Artefak terlatih (two_tower_fe.pt, cooc_score_matrix.npy, catalog_metadata.json)
│   ├── api.py              # FastAPI serving endpoint (POST /api/v1/recommend)
│   ├── data.py             # Loader dataset, split train/test, dan Feature Engineering
│   ├── models.py           # Popularity, Co-occurrence/PMI, PyTorch Two-Tower (Base & FE), Hybrid
│   ├── rules.py            # Aturan bisnis anti-substitusi & eksklusi komponen bundle
│   ├── evaluate.py         # Metrik evaluasi (Recall@K, NDCG@K, HitRate@K, SubViolationRate)
│   ├── train.py            # Pipeline training, evaluasi, dan ekspor artefak
│   └── test_api.py         # Automated tests API (pytest)
├── Model_Recommender_Experiment.ipynb  # Notebook eksperimen & perbandingan model rekomendasi
└── README.md
```

---

## Cara Menjalankan Secara Lokal

### Prasyarat
* **Node.js** `>= 20.x` (disarankan v22/v24)
* **PostgreSQL** `>= 14` (lokal atau *managed* seperti Supabase / Neon)

### 1. Setup Database & Backend
```powershell
cd backend
npm install
copy .env.example .env
```
Edit `backend/.env` dan sesuaikan `DATABASE_URL` dengan kredensial PostgreSQL Anda (pastikan database `funniest_outdoor` sudah dibuat):
```powershell
psql -U postgres -c "CREATE DATABASE funniest_outdoor;"
```
Jalankan migrasi skema dan seed data awal:
```powershell
npm run db:setup
npm run dev
```
Backend akan berjalan di `http://127.0.0.1:5173`.
* Health check: `http://127.0.0.1:5173/api/health`
* OpenAPI spec: `http://127.0.0.1:5173/api/openapi.json`

### 2. Jalankan Frontend
Buka terminal baru:
```powershell
cd frontend
npm install
npm run dev
```
Buka aplikasi di `http://localhost:5174`.

### Akun Uji Bawaan (Hasil `db:seed`)
| Peran | Email | Kata Sandi |
| :--- | :--- | :--- |
| **Admin (Owner)** |
| **Kasir (POS)** |

### Menjalankan Unit Test Backend
```powershell
cd backend
npm test
```

---

## Kontrak Integrasi AI Service (FastAPI)

Untuk menghubungkan layanan AI Python, isi `AI_SERVICE_URL` di `backend/.env` (contoh: `http://127.0.0.1:8000`). Jika kosong atau tidak merespons dalam `1000 ms`, Core Backend otomatis beralih ke *fallback* PostgreSQL.

* **`POST /search`**
  * Request: `{ "query": "tenda tahan badai kapasitas 4 orang" }`
  * Response: `{ "ids": ["tenda-dome-4p"], "mode": "semantic", "suggestions": [] }`
* **`POST /recommend`**
  * Request: `{ "item_ids": ["tenda-dome-4p"], "top_k": 4 }`
  * Response: `{ "ids": ["matras-foil", "flysheet-3x4", "sleeping-bag"], "mode": "ml-recommender" }`

---

## CI/CD Pipeline & Deployment

Repositori ini menggunakan **GitHub Actions** untuk otomasi pengujian dan deployment:

* **CI ([.github/workflows/ci.yml](./.github/workflows/ci.yml))** — Berjalan otomatis pada setiap `push` & `pull_request` ke `main` / `develop`:
  * **Backend:** Menjalankan `npm test`, migrasi + seed ke container live `pgvector/pgvector:pg17`, serta *API integration smoke test* (`/api/health`, `/api/bootstrap`, *typo-tolerant* `/api/search`, `/api/recommend`).
  * **Frontend:** Memverifikasi `vite build` dan output `frontend/dist/client/index.html`.
  * **AI Service:** Otomatis aktif ketika `ai-service/requirements.txt` ditambahkan.
* **CD ([.github/workflows/cd.yml](./.github/workflows/cd.yml))** — Berjalan pada `push` ke `main` (atau manual via *Actions → Run workflow*) setelah CI lulus:
  * **Backend (Render / Railway):** Mendukung Render Blueprint ([render.yaml](./render.yaml)), Railway CLI, dan [backend/Dockerfile](./backend/Dockerfile).
  * **Frontend (Vercel):** Menggunakan [frontend/vercel.json](./frontend/vercel.json) (`Root Directory: frontend`).

### GitHub Repository Secrets (Opsional untuk Auto-Deploy)

Tambahkan di **GitHub → Settings → Secrets and variables → Actions**:

| Target | Secret yang Diperlukan | Keterangan |
| :--- | :--- | :--- |
| **Backend (Render)** | `RENDER_DEPLOY_HOOK_URL` | URL Deploy Hook dari dashboard Render |
| **Backend (Railway)** | `RAILWAY_TOKEN`, `RAILWAY_SERVICE` | Alternatif jika hosting backend di Railway |
| **Health Check** | `BACKEND_PUBLIC_URL` | Contoh: `https://funniest-outdoor-backend.onrender.com` |
| **Frontend (Vercel)** | `VERCEL_DEPLOY_HOOK_URL` | Paling mudah — atau gunakan `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` |

> **Penting setelah Backend Production aktif:** Tambahkan rule rewrite `/api/:path*` di baris paling atas `rewrites` pada [frontend/vercel.json](./frontend/vercel.json) menuju `https://<domain-backend>/api/:path*` agar cookie autentikasi (`HttpOnly`) berjalan *same-origin* di Vercel.

---

## Evaluasi Model AI (Main Quest — 100% From Scratch PyTorch)

### 1. Pencarian Katalog Semantik (`ai-service/` — Custom PyTorch Bi-Encoder)
* **Masalah Bisnis & Pengguna:** Membantu calon penyewa (web publik) dan staf kasir (POS) menemukan alat pendakian dari kueri bahasa natural, singkatan (*`sb`, `tp`, `4p`, `keril`, `tektok`*), dan *typo* (*`tnda campng 4p`*, *`septu treking`*) dengan latensi `<500 ms` tanpa model *pretrained* eksternal.
* **Data & Preprocessing:** Katalog asli Funniest Outdoor (`Katalog Produk & Harga Sewa Perlengkapan Outdoor - Katalog Sewa.csv`, 64 item `P015–P078`), normalisasi bahasa Indonesia + singkatan gunung, tokenisasi *word + char 3-gram*, `models/vocab.json` mandiri (`1,754` token), serta split 80:20 bebas *leakage* (`1,792` latih / `466` uji, 0% irisan kueri).

| Model (From Scratch, InfoNCE Loss) | Arsitektur | Params | Hit@1 | Hit@3 | Hit@5 | MRR | Avg Latency |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Model A (Baseline Neural — Terpilih)** | Custom Embedding + Masked Mean Pool + Dual Projection MLP | 255,808 | **81.97%** | **92.92%** | **96.14%** | **0.8805** | **1.36 ms** |
| **Model B (Main Candidate)** | Custom Embedding + BiGRU + Attention/Max Pool + Dual Projection MLP | 496,769 | 67.60% | 81.33% | 84.12% | 0.7563 | 7.52 ms |

* **Alasan Pemilihan:** **Model A (`MeanPoolBiEncoder`)** dipilih sebagai `models/best_custom_encoder.pt` karena unggul di seluruh metrik (`+14,37 pp` Hit@1, `+0,1242` MRR), bersifat *permutation-invariant* terhadap urutan kata/subword 3-gram pada kueri singkat pendaki, tidak mudah *overfit* pada dataset domain ringkas, serta **5,5× lebih cepat** (`1.36 ms`). Detail lengkap tersedia di [`ai-service/README.md`](./ai-service/README.md).

### 2. Sistem Rekomendasi (*Gear Bundling* — `recommender/` — Tim Data Science)
* **Masalah Bisnis & Pengguna:** Saat pelanggan memasukkan perlengkapan ke keranjang sewa (sebelum checkout), sistem menyarankan **Top-K produk pelengkap (komplementer)** dan **bukan produk substitusi** (contoh: jika user memilih *Tenda 4-5P*, sistem menyarankan pelengkap seperti *Matras, Sleeping Bag, Lampu Tenda, Flysheet*, bukan tenda lain).
* **Dataset & Protokol Evaluasi:** [`synthetic_order_details_v3.csv`](./synthetic_order_details_v3.csv) (**4.000 transaksi**, 19.146 baris item, 78 SKU unik; split 80/20: **3.200 train / 800 test unseen**). Evaluasi menggunakan *pre-checkout masked basket* pada 800 transaksi `test` (~30% item ditahan sebagai *ground-truth target*).
* **Feature Engineering:**
  * *Cart Context Features (20 dim):* `cart_size`, `duration_days` (log-normalized), flag domain (`has_bundle`, `has_tent`, `has_carrier`, `has_kompor`, `has_electronics`, `has_sold`), serta *multi-hot* kategori keranjang.
  * *Item Metadata Features (17 dim):* *one-hot* kategori & tipe produk, `log_price`, dan `log_popularity` (dihitung hanya dari `train` untuk mencegah *data leakage*).
  * *Domain Rules:* filter anti-substitusi (*Tenda, Carrier, Kompor, Jaket, Bundle*) dan eksklusi komponen yang sudah termasuk di dalam paket bundle yang dipilih.

| Model | Recall@3 | Recall@5 | NDCG@5 | HitRate@5 | SubViolationRate | Avg Latency |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: |
| Baseline — Popularity (Raw) | 0.2981 | 0.4263 | 0.3188 | 0.5725 | 3.02% | 0.015 ms |
| Baseline — Popularity + Rules | 0.3069 | 0.4363 | 0.3248 | 0.5837 | **0.00%** | 0.011 ms |
| Co-occurrence + PMI (Raw) | 0.3469 | 0.4562 | 0.3524 | 0.6025 | 2.00% | 0.036 ms |
| Co-occurrence + PMI + Rules | **0.3513** | 0.4662 | 0.3598 | 0.6138 | **0.00%** | 0.029 ms |
| Two-Tower Neural (Base — tanpa FE) | 0.3344 | 0.4713 | 0.3555 | **0.6188** | **0.00%** | 0.222 ms |
| Two-Tower Neural (Enhanced — dengan FE) | 0.3350 | 0.4719 | 0.3529 | 0.6138 | **0.00%** | 0.232 ms |
| **Hybrid (Two-Tower FE + PMI + Rules — Terpilih)** | 0.3469 | **0.4750** | **0.3618** | 0.6138 | **0.00%** | **0.272 ms** |

* **Alasan Pemilihan:** **Hybrid (Two-Tower FE + Co-occurrence/PMI + Rules)** dipilih sebagai model produksi karena mencapai **Recall@5 tertinggi (0.4750, +11,4% vs baseline)** dan **NDCG@5 tertinggi (0.3618, +13,5% vs baseline)**, **0% pelanggaran substitusi**, serta latensi **0.272 ms** (jauh di bawah target `<500 ms`).
* **Keterbatasan Model:** (1) Dilatih dan dievaluasi pada data sintetis (`synthetic_order_details_v3.csv`) sehingga perlu validasi ulang dengan transaksi riil UMKM pasca-peluncuran; (2) SKU baru di luar 78 katalog saat ini mengalami *cold-start* hingga *retraining* berkala; (3) Rekomendasi berbasis profil gunung/cuaca ditangani terpisah oleh modul *Gear Safety Advisor*.
* **Menjalankan Serving API Recommender (Lokal):**
  ```powershell
  uvicorn recommender.api:app --host 0.0.0.0 --port 8000 --reload
  # Endpoint: POST /api/v1/recommend | Swagger UI: http://localhost:8000/docs
  # Unit test: pytest recommender/test_api.py -v
  ```

### 3. Asisten Generatif AI — FUNO Hybrid RAG Chatbot (`ai-service/chatbot_progress/`)
* **Masalah Bisnis & Pengguna:** Membantu pelanggan menanyakan rekomendasi paket/perlengkapan, tarif sewa, serta prosedur reservasi & DP 50% secara interaktif 24/7 langsung dari website utama.
* **Arsitektur & API Proprietary:** Memanfaatkan **Google Gemini API** (`gemini-3.8-flash` dengan *graceful fallback* otomatis ke `gemini-3.7-flash` → `gemini-3.5-flash` → `gemini-3.5-flash-lite`) yang dipadukan dengan *Hybrid Retrieval* (*in-process* PyTorch Bi-Encoder + weighted keyword/fuzzy) atas 78 item katalog (`ai-service/data/catalog_78.json`) dan FAQ kebijakan toko (`ai-service/chatbot_progress/faq.json`).
* **Sumber Data & Library Utama:** Katalog resmi UMKM Funniest Outdoor, dataset sintetis tim DS (`synthetic_order_details_v3.csv`), PyTorch, FastAPI, Google Gemini API, PostgreSQL (`pgvector` / `pg_trgm`), Express.js v5, React 19, dan Vite 6.

### URL Produksi Aktif
* **Website (Vercel):** `https://funniest-outdoor.vercel.app`
* **Core Backend (Render):** `https://funniest-outdoor-backend.onrender.com/api/health`
* **AI Service (Hugging Face Spaces):** `https://ejool-funniest-outdoor-ai.hf.space/health`

---

## Tim Pengembang (`A26-CS144` — Nexa 404)

| ID Peserta | Nama | Learning Path |
| :--- | :--- | :--- |
| `FS284B6X1556` | Rheina Revani | AI Full Stack Developer |
| `FS284B6Y1056` | Muhamad Affan Malakaini | AI Full Stack Developer |
| `DS284B6Y0982` | Michal Rivaldo Fresca Kurniawan | Data Science Specialist |
| `DS284B6Y1532` | Reihan Alvarizy | Data Science Specialist |
| `AE284B6Y0776` | Ihza Budi Cendhika | Next-Gen AI Engineer |
| `AE284B6Y1073` | Muhammad Safa al-Kahfi | Next-Gen AI Engineer |
