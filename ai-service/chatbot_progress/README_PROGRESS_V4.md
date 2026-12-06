# Funniest AI — Evaluation and Semantic Integration

Patch untuk V3. Salin lima file Python dan README ini ke `ai-service/chatbot_progress/` setelah membuat backup `rag.py`. Tidak mengubah main.py, UI, API key, database atau model tim.

## Test
Dari `ai-service`:
```
.\.venv-chatbot\Scripts\python.exe -m unittest chatbot_progress.test_local chatbot_progress.test_semantic_bridge chatbot_progress.test_benchmark -v
```
22 tests menggunakan fixture/mock. Ini bukan hasil live API atau akurasi model.

## Benchmark
Jalankan chatbot port 8001 seperti biasa di terminal pertama. Terminal kedua dari `ai-service`:
```
.\.venv-chatbot\Scripts\python.exe -m chatbot_progress.benchmark --group local
.\.venv-chatbot\Scripts\python.exe -m chatbot_progress.benchmark --group gemini
```
Setiap grup menulis CSV bertimestamp setelah setiap request. Periksa `answer_correct`, `hallucination`, dan `review_notes` secara manual. Structural check bukan akurasi; fallback bukan keberhasilan Gemini. Roundtrip mencakup HTTP lokal, server_latency_ms adalah pengukuran dalam chatbot.

## Semantic search optional
V4 tidak memasang PyTorch ke environment chatbot. Gunakan AI Service utama milik tim yang terpisah pada port 8000. Jika sudah aktif, cek `http://127.0.0.1:8000/health` dan `custom_encoder_loaded: true`. Tambah `CHATBOT_SEMANTIC_URL=http://127.0.0.1:8000` ke `ai-service/.env`, lalu restart chatbot. Pada `/retrieve` untuk query relevan, `retrieval: hybrid-neural-keyword` menunjukkan kandidat neural diterima; bila layanan tidak tersedia/hasil kosong, mode tetap weighted-keyword-fuzzy. Jalur catalog-direct dan faq-direct tidak berubah. Integrasi live harus diuji sendiri.

## Limitasi
Harga merupakan snapshot, tidak terhubung stok/transaksi. Hasil benchmark, hasil semantic retrieval live, dan akurasi Gemini belum diukur oleh pembuat patch. Jangan upload `.env` atau virtual environments. Periksa CSV sebelum commit karena pertanyaan atau jawaban aktual dapat berisi data sensitif.
