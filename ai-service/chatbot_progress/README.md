# Funniest AI - prototipe mandiri
Salin folder chatbot_progress ke ai-service/ pada salinan repository FunniestOutdorr. Jangan timpa file lain. Gunakan dataset yang sudah ada: ai-service/data/catalog_78.json. FAQ diadaptasi dari frontend/src/components/common/RentalGuide.jsx dan batasan prototipe.

PowerShell (mulai dari ai-service):
```powershell
python -m venv .venv-chatbot
.\.venv-chatbot\Scripts\python.exe -m pip install -r chatbot_progress/requirements.txt
.\.venv-chatbot\Scripts\python.exe -m unittest chatbot_progress.test_local -v
.\.venv-chatbot\Scripts\python.exe -m uvicorn chatbot_progress.main:app --host 127.0.0.1 --port 8001
```
Sebelum server: buat/pertahankan ai-service/.env dengan GEMINI_API_KEY dan GEMINI_MODEL=gemini-3.8-flash (sesuaikan akses akun). Tambahkan .venv-chatbot/ ke ai-service/.gitignore. Jangan commit .env atau key.
Buka http://127.0.0.1:8001/ untuk UI; /health untuk validasi dataset dan keberadaan key; /docs untuk /retrieve dan /chat. Retrieval berjalan tanpa key. /chat membutuhkan key dan akses internet.

Uji 6 unit test menggunakan fixture katalog kecil dan generator mock, bukan Gemini sungguhan. Isi evaluation.csv dari respons aktual. Tidak ada klaim akurasi sebelum dinilai. Harga katalog bukan harga real-time. Integrasi model PyTorch dan website utama belum dilakukan. Jangan gunakan prototipe untuk menerima reservasi atau pembayaran produksi.
