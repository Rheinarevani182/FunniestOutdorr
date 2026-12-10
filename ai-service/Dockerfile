FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY chatbot_progress ./chatbot_progress
COPY data ./data
COPY models ./models

ENV PORT=7860
ENV GEMINI_MODEL=gemini-3.8-flash
ENV ENABLE_SIDE_QUEST_MULTILINGUAL=false

EXPOSE 7860

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
