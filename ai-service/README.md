# Funniest Outdoor — AI Service (FastAPI)

Layanan Python terpisah (*decoupled*) untuk fitur AI Funniest Outdoor (`A26-CS144` Nexa 404):
1. **`POST /search` (GenAI Side Quest):** Pencarian semantik katalog berbasis bahasa alami pendaki (*Minggu 1: mock lexical + fuzzy; Minggu 2: Embedding + pgvector*).
2. **`POST /recommend` (DS Main Quest Serving):** Rekomendasi perlengkapan pelengkap non-substitusi (*Minggu 1: mock complementary; Minggu 2: serving model terlatih DS*).
3. **`POST /advise` (Opsional / Side Quest):** *Gear Safety Advisor* berformat JSON terstruktur.

## Struktur Folder
```text
ai-service/
├── app/
│   ├── main.py            # FastAPI server + OpenAPI (/docs, /openapi.json)
│   ├── schemas.py         # Kontrak Pydantic v2 (selaras dengan backend aiGateway.js)
│   └── catalog.py         # Loader katalog 78 SKU & engine mock Minggu 1
├── data/
│   ├── catalog_78.json        # Katalog ternormalisasi 78 produk Funniest Outdoor (tanpa PII)
│   └── sample_queries_w1.json # 20 kueri uji pendaki Indonesia (Minggu 1)
├── experiments/
│   └── 01_embedding_exploration_w1.ipynb  # Notebook eksplorasi & komparasi model embedding
├── tests/
│   └── test_api.py        # Unit & contract test (otomatis jalan di GitHub Actions CI)
├── API_CONTRACT.md        # Dokumentasi kontrak lintas tim (Full Stack, DS, GenAI)
├── requirements.txt       # Dependensi ringan FastAPI + pytest (untuk CI)
└── requirements-ml.txt    # Dependensi ML/embedding/pgvector (untuk Colab & Minggu 2)
```

## Cara Menjalankan Lokal
```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
* Swagger UI: `http://127.0.0.1:8000/docs`
* OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`
* Hubungkan ke Core Backend Express dengan mengisi `AI_SERVICE_URL=http://127.0.0.1:8000` di `backend/.env`.

## Menjalankan Unit Test
```powershell
cd ai-service
pytest -v
```
