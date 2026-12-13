import os
import sys
from pathlib import Path

import gradio as gr
import uvicorn

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "ai-service"))
sys.path.insert(0, str(ROOT))

from app.main import app as fastapi_app

with gr.Blocks(title="Funniest Outdoor AI Service") as demo:
    gr.Markdown(
        """
# Funniest Outdoor — AI Service (2 Models + 1 RAG Chatbot)
Layanan FastAPI aktif untuk:
- **Semantic Search** (`POST /search`) — Custom From-Scratch PyTorch Bi-Encoder
- **Gear Bundling Recommender** (`POST /recommend`) — Hybrid Two-Tower + PMI Co-occurrence
- **FUNO RAG Chatbot** (`POST /chat`) — Hybrid RAG + Gemini
- **Gear Safety Advisor** (`POST /advise`) & **Health Check** (`GET /health`)
        """
    )

app = gr.mount_gradio_app(fastapi_app, demo, path="/")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "7860")))
