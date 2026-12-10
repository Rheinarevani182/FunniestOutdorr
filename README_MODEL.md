# Model Rekomendasi Perlengkapan Pelengkap (*Gear Bundling*) — Funniest Outdoor

Dokumentasi eksperimen, evaluasi kuantitatif, analisis keterbatasan, dan panduan integrasi API untuk fitur **Rekomendasi Perlengkapan Pelengkap sebelum Checkout** (Tim **Nexa404 / A26-CS144**, Asah 2026).

---

## 1. Ringkasan Masalah & Pendekatan

- **Tujuan Fitur:** Saat pelanggan memasukkan perlengkapan ke keranjang sewa (sebelum checkout), sistem menyarankan **Top-K produk pelengkap (komplementer)** yang relevan dan **bukan produk substitusi** (contoh: jika user memilih *Tenda 4-5P*, sistem menyarankan *Matras, Sleeping Bag, Lampu Tenda, Flysheet*, bukan tenda lain).
- **Dataset:** `synthetic_order_details_v3.csv` — **4.000 transaksi** (19.146 baris item, 78 produk unik: 14 bundle, 53 rental individual, 11 produk jual).
  - **Train split:** 3.200 transaksi (80%)
  - **Test split (unseen):** 800 transaksi (20%)
- **Protokol Evaluasi:** *Pre-checkout Masked Basket* pada 800 transaksi `test` (menahan ~30% item dari setiap keranjang sebagai *ground-truth target* yang akan ditambahkan user sebelum checkout).

---

## 2. Feature Engineering & Pengaruhnya (Ablation Study)

Fitur yang direkayasa (`recommender/data.py`):
1. **Cart Context Features (20 dimensi):** `cart_size` (ternormalisasi), `duration_days` (log-normalized), flag keberadaan domain (`has_bundle`, `has_tent`, `has_carrier`, `has_kompor`, `has_electronics`, `has_sold`), serta *multi-hot* kategori produk yang sudah ada di keranjang.
2. **Item Metadata Features (17 dimensi):** *one-hot* kategori, *one-hot* tipe produk (`bundle`, `individual_rental`, `sold_product`), `log_price`, dan `log_popularity` (dihitung hanya dari `train` split agar tidak terjadi *data leakage*).
3. **Domain Rules (Anti-Substitusi & Eksklusi Komponen Bundle):** menyaring grup substitusi (*Tenda*, *Carrier*, *Kompor*, *Jaket*, *Bundle*) serta komponen individual yang sudah termasuk di dalam paket bundle yang dipilih.

---

## 3. Perbandingan Hasil Model pada Data Unseen (`test` split = 800 transaksi)

| No | Model | Recall@3 | Recall@5 | NDCG@5 | HitRate@5 | SubViolationRate | Avg Latency (ms) |
| :-: | :--- | :-: | :-: | :-: | :-: | :-: | :-: |
| 1 | Baseline — Popularity (Raw) | 0.2981 | 0.4263 | 0.3188 | 0.5725 | 3.02% | 0.015 |
| 2 | Baseline — Popularity + Rules | 0.3069 | 0.4363 | 0.3248 | 0.5837 | **0.00%** | 0.011 |
| 3 | Co-occurrence + PMI (Raw) | 0.3469 | 0.4562 | 0.3524 | 0.6025 | 2.00% | 0.036 |
| 4 | Co-occurrence + PMI + Rules | **0.3513** | 0.4662 | 0.3598 | 0.6138 | **0.00%** | 0.029 |
| 5 | Two-Tower Neural (Base — tanpa FE) | 0.3344 | 0.4713 | 0.3555 | **0.6188** | **0.00%** | 0.222 |
| 6 | Two-Tower Neural (Enhanced — dengan FE) | 0.3350 | 0.4719 | 0.3529 | 0.6138 | **0.00%** | 0.232 |
| 7 | **Hybrid (Two-Tower FE + PMI + Rules)** | 0.3469 | **0.4750** | **0.3618** | 0.6138 | **0.00%** | **0.272** |

### Kesimpulan Evaluasi
- **Hybrid (Two-Tower FE + Co-occurrence/PMI + Rules)** dipilih sebagai model produksi karena mencapai **Recall@5 tertinggi (0.4750, +11.4% vs baseline)** dan **NDCG@5 tertinggi (0.3618, +13.5% vs baseline)**.
- Penerapan **Domain Anti-Substitution Rules** berhasil menurunkan *Substitution Violation Rate* dari **3.02%** (baseline) dan **2.00%** (Co-occurrence raw) menjadi **0.00%**.
- **Latensi inferensi rata-rata 0.272 ms** (jauh di bawah target `<500 ms` pada Project Plan).

---

## 4. Keterbatasan Model (Transparansi)

1. **Ketergantungan pada Data Sintetis:** Model dilatih dan dievaluasi pada `synthetic_order_details_v3.csv` karena data transaksi historis riil UMKM belum memiliki detail item-per-order yang lengkap. Hasil evaluasi mencerminkan pola aturan sintetis dan **tidak boleh dipresentasikan sebagai akurasi perilaku pelanggan riil** sebelum divalidasi ulang pada transaksi riil pasca-peluncuran.
2. **Cold-Start Produk Baru:** Jika Funniest Outdoor menambah SKU baru di luar 78 produk katalog saat ini, model Two-Tower belum memiliki embedding untuk SKU tersebut sehingga perlu *retraining* berkala atau *fallback* berbasis metadata kategori.
3. **Konteks Gunung/Cuaca:** Model saat ini memanfaatkan isi keranjang dan durasi sewa; rekomendasi spesifik profil gunung (suhu ekstrem, jalur basah) ditangani terpisah oleh modul *Gear Safety Advisor* (RAG).

---

## 5. Integrasi FastAPI untuk Tim Full-Stack

### Menjalankan Server Lokal
```bash
uvicorn recommender.api:app --host 0.0.0.0 --port 8000 --reload
```
Dokumentasi interaktif Swagger tersedia di `http://localhost:8000/docs`.

### Endpoint Utama: `POST /api/v1/recommend`

**Request Body:**
```json
{
  "cart_items": ["P017"],
  "duration_days": 2,
  "top_k": 5,
  "available_product_ids": null
}
```
> **Tips Integrasi Schedule-Aware:** Backend Full-Stack dapat mengirimkan daftar `product_id` yang stoknya tersedia pada rentang tanggal pilihan user melalui field opsional `available_product_ids`, sehingga rekomendasi dijamin selalu *in-stock*.

**Response Example:**
```json
{
  "model_version": "hybrid-two-tower-fe-pmi-v1",
  "fallback_used": false,
  "latency_ms": 0.35,
  "cart_items": ["P017"],
  "recommendations": [
    {
      "product_id": "P042",
      "product_name": "Matras",
      "category": "Perlengkapan Pribadi",
      "product_type": "individual_rental",
      "base_price": 4000.0,
      "score": 0.9124,
      "reason": "Pelengkap komplementer yang sering disewa bersama isi keranjang Anda"
    }
  ]
}
```
