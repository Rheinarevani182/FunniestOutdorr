# Funniest Outdoor — AI Service (Custom From-Scratch PyTorch Bi-Encoder + FastAPI)

Layanan Python terpisah (*decoupled*) untuk fitur AI platform web **Funniest Outdoor** (`A26-CS144` — Nexa 404, Capstone Asah 2026).

> **Kepatuhan Main Quest (100% From Scratch):** Model pencarian katalog utama (`POST /search`) dibangun dan dilatih **100% dari nol menggunakan PyTorch** (`nn.Embedding` dengan inisialisasi bobot acak, vocabulary kustom `vocab.json`, dan Contrastive / InfoNCE Loss) — **tanpa** model *pretrained* Hugging Face, SentenceTransformers, TF Hub, AutoML, maupun API LLM eksternal. Modul eksperimen multilingual lama diisolasi sebagai *Side Quest* opsional di belakang feature flag `ENABLE_SIDE_QUEST_MULTILINGUAL=false` (nonaktif secara default).

---

## 1. Masalah Bisnis & Pengguna Sasaran
* **Pengguna Sasaran:**
  1. **Calon Pelanggan Penyewa (Web Publik):** Sering mencari perlengkapan dengan bahasa sehari-hari pendaki (*"tenda tahan badai kapasitas 4 orang"*, *"keril 60 liter"*, *"senter kepala buat summit"*, *"tas kecil buat tektok"*), singkatan (*`sb`, `tp`, `4p`*), atau kesalahan ketik (*`tnda campng 4p`*, *`septu treking`*).
  2. **Staf Kasir Toko (In-Store POS):** Membutuhkan pencarian katalog yang cepat (`<500 ms`) untuk merespons pesanan banyak item (>10 barang) secara akurat, serta rekomendasi perlengkapan pelengkap non-substitusi.
* **Solusi Teknis:** Layanan **FastAPI** terpisah (*decoupled*) yang memuat model **Custom PyTorch Neural Bi-Encoder** hasil latih mandiri (`models/best_custom_encoder.pt`) dengan *precomputed catalog embeddings* saat startup dan mekanisme *automatic fallback* ke pencocokan kata kunci jika skor kemiripan di bawah threshold (`0.35`).

---

## 2. Sumber Data, Preprocessing Teks & Vocabulary Mandiri
* **Sumber Data Asli:** `Katalog Produk & Harga Sewa Perlengkapan Outdoor - Katalog Sewa.csv` (disalin ke `data/katalog_sewa.csv`), melewati 7 baris header awal, memanfaatkan kolom **`Kategori`**, **`Nama Produk / Paket`**, **`Rincian Isi Paket`**, dan **`Catatan Produk`** untuk **64 item katalog aktif (`P015–P078`)** yang selaras dengan tabel PostgreSQL `items`.
* **Pipeline Preprocessing Bahasa Indonesia (`app/text_preprocess.py`):**
  1. *Lowercase*, pembersihan tanda baca, dan normalisasi spasi.
  2. Normalisasi singkatan & slang alat gunung (`sb` → `sleeping bag`, `tp` → `trekking pole`, `hl` → `headlamp`, `2p` → `2 orang`, `4-5p` → `4 5 orang`, `keril` → `carrier`, `tektok` → `tektok day hike 1 hari ringan`, dll.).
  3. **Dual Tokenization (Word-level + Character 3-gram Subword):** Memecah teks menjadi token kata utuh sekaligus *subword* 3 karakter (`c3:^se`, `c3:sep`, `c3:epa`, ...) sehingga model mampu mengenali *typo* tak terlihat dan variasi morfologi tanpa tokenizer *pretrained*.
* **Custom Vocabulary (`models/vocab.json`):** Dibangun murni dari korpus katalog dan data latih (`1,754` token unik, `<PAD>=0`, `<UNK>=1`) tanpa menyentuh data uji.
* **Dataset Pasangan Latih & Uji (`scripts/prepare_dataset.py`):**
  * `data/train_pairs.csv`: **1,792 pasangan** (~80%) mencakup 64/64 produk.
  * `data/test_pairs.csv`: **466 pasangan** (~20%) berisi *held-out phrasing templates*, *unseen typos*, dan 18 kueri natural kurasi — **0% data leakage** (0 irisan kueri ternormalisasi antara train dan test).

---

## 3. Arsitektur Model (From Scratch) & Perbandingan Evaluasi Kuantitatif

Kedua arsitektur diinisialisasi secara acak (`pretrained=False`) dan dilatih menggunakan **Full-Catalog Multiple Negatives Ranking Loss (InfoNCE)** (`temperature=0.08`, `label_smoothing=0.05`, AdamW + CosineAnnealingLR, 25 epoch) pada `train_pairs.csv` dan dievaluasi pada `test_pairs.csv` yang sama:

| Model | Arsitektur (PyTorch From Scratch) | Jumlah Parameter | Hit@1 (%) | Hit@3 (%) | Hit@5 (%) | MRR | Avg Latency (ms) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Model A (Baseline Neural)** | Custom Embedding (96d) + Masked Mean Pooling + Dual Projection MLP (128d) + L2 Norm | 255,808 | **81.97%** | **92.92%** | **96.14%** | **0.8805** | **1.36** |
| **Model B (Main Candidate)** | Custom Embedding (96d) + Bidirectional GRU (2×96d) + Self-Attention & Max Pooling + Dual Projection MLP (128d) + L2 Norm | 496,769 | 67.60% | 81.33% | 84.12% | 0.7563 | 7.52 |

### Alasan Teknis Pemilihan Model Terbaik (**Model A — `MeanPoolBiEncoder`**)
1. **Unggul Konsisten di Seluruh Metrik Retrieval:** Model A mengungguli Model B secara signifikan pada data uji tak terlihat (`+14,37 pp` pada `Hit@1`, `+11,59 pp` pada `Hit@3`, `+12,02 pp` pada `Hit@5`, dan `+0,1242` pada `MRR`).
2. **Kesesuaian *Inductive Bias* dengan Token *Word + Char 3-Gram*:** Karena representasi input menggabungkan token kata dan *subword* 3 karakter, arsitektur *Masked Mean Pooling* bersifat *permutation-invariant* (tahan terhadap perubahan urutan kata seperti *"tenda 4 orang tahan badai"* vs *"tahan badai tenda 4p"*) dan lebih tahan *overfitting* pada dataset domain ringkas dibandingkan BiGRU sekuensial yang memiliki parameter lebih besar.
3. **Latensi Inferensi 5,5× Lebih Cepat:** Rata-rata inferensi hanya **1.36 ms** (P95 `1.91 ms`), jauh di bawah target `<500 ms` dan batas timeout gateway `1000 ms`, sehingga sangat ringan dijalankan di CPU server gratis (Render/Railway).

---

## 4. Struktur Folder & Cara Menjalankan

```text
ai-service/
├── app/
│   ├── main.py                    # FastAPI server (/health, /search, /recommend, /advise)
│   ├── schemas.py                 # Kontrak Pydantic v2 (kompatibel dengan backend aiGateway.js)
│   ├── text_preprocess.py         # Preprocessing Indonesia, singkatan, word + char 3-gram, CustomVocab
│   ├── neural_models.py           # Model A (MeanPoolBiEncoder) & Model B (BiGRUAttentionBiEncoder)
│   ├── neural_search.py           # Inference service (precompute 64 vektor katalog saat startup)
│   ├── catalog.py                 # Fallback lexical/fuzzy search & complementary recommender
│   └── side_quest_multilingual.py # Modul opsional terisolasi (ENABLE_SIDE_QUEST_MULTILINGUAL=false)
├── scripts/
│   ├── prepare_dataset.py         # Generator train_pairs.csv, test_pairs.csv (80:20), & vocab.json
│   └── train_and_eval.py          # Training & evaluasi komparatif Model A vs Model B
├── models/
│   ├── best_custom_encoder.pt     # Artefak model terbaik hasil training from scratch
│   ├── vocab.json                 # Vocabulary domain mandiri (1.754 token)
│   ├── eval_results.json          # Hasil evaluasi kuantitatif JSON
│   └── eval_report.md             # Laporan ringkas evaluasi
├── data/
│   ├── katalog_sewa.csv           # Data katalog asli Funniest Outdoor
│   ├── catalog_items_64.json      # 64 item katalog aktif (P015-P078)
│   ├── train_pairs.csv            # 1.792 pasangan latih
│   └── test_pairs.csv             # 466 pasangan uji (0% leakage)
├── experiments/
│   ├── 02_custom_biencoder_from_scratch.ipynb  # Notebook Colab reproduksi training from scratch
│   └── 01_embedding_exploration_w1.ipynb       # Arsip eksplorasi Side Quest Minggu 1
├── tests/
│   └── test_api.py                # Unit & contract test FastAPI (CI-ready)
├── API_CONTRACT.md
├── openapi.json
└── requirements.txt
```

### Menjalankan Lokal & Re-Training
```powershell
cd ai-service
pip install -r requirements.txt

# (Opsional) Bangun ulang dataset & latih ulang Model A vs Model B dari nol
python scripts/prepare_dataset.py
python scripts/train_and_eval.py

# Jalankan FastAPI server
uvicorn app.main:app --reload --port 8000

# Jalankan unit test
pytest -v
```
* Swagger UI: `http://127.0.0.1:8000/docs`
* OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`
