# Catatan: Untuk menyertakan model DS (folder recommender/ di root repo),
# gunakan Dockerfile.ai di root repo: `docker build -f Dockerfile.ai .`
# Jika deploy standalone ke Hugging Face Spaces, salin folder `../recommender` ke `ai-service/recommender` terlebih dahulu.
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY chatbot_progress ./chatbot_progress
COPY data ./data
COPY models ./models
COPY recommender* ./recommender/

ENV PYTHONPATH=/app
ENV PORT=7860
ENV GEMINI_MODEL=gemini-3.8-flash
ENV ENABLE_SIDE_QUEST_MULTILINGUAL=false

EXPOSE 7860

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
