import sys
import time
from pathlib import Path

import gradio as gr
try:
    import spaces
except ImportError:
    class _DummySpaces:
        @staticmethod
        def GPU(fn=None, **_kwargs):
            return fn if fn is not None else (lambda f: f)
    spaces = _DummySpaces()

ROOT = Path(__file__).resolve().parent
AI_SERVICE_DIR = ROOT / "ai-service"
sys.path = [str(AI_SERVICE_DIR), str(ROOT)] + [
    p for p in sys.path if p not in (str(ROOT), str(AI_SERVICE_DIR))
]
sys.modules.pop("app", None)

from app.main import app as fastapi_app

# Mount historical analytics Dashboard API (/dashboard/*) without shadowing /health
DASHBOARD_API_DIR = ROOT / "dashboard-api"
dashboard_routes = []
if (DASHBOARD_API_DIR / "app" / "main.py").exists():
    sys.path = [str(DASHBOARD_API_DIR)] + [
        p for p in sys.path if p != str(DASHBOARD_API_DIR)
    ]
    for _mod in list(sys.modules):
        if _mod == "app" or _mod.startswith("app."):
            sys.modules.pop(_mod, None)
    try:
        from app.main import app as dashboard_app
        dashboard_routes = [
            r for r in dashboard_app.router.routes
            if getattr(r, "path", "").startswith("/dashboard")
        ]
    except Exception as _exc:
        print(f"[app.py] Warning: dashboard-api not mounted: {_exc}")
    finally:
        sys.path = [str(AI_SERVICE_DIR), str(ROOT)] + [
            p for p in sys.path if p not in (str(ROOT), str(AI_SERVICE_DIR), str(DASHBOARD_API_DIR))
        ]


@spaces.GPU
def _zerogpu_ping(text: str = "ok") -> str:
    return f"Funniest Outdoor AI Service active: {text}"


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
    btn = gr.Button("Check Service")
    out = gr.Textbox(label="Status")
    btn.click(_zerogpu_ping, inputs=[], outputs=[out])

if __name__ == "__main__":
    demo.launch(ssr_mode=False, prevent_thread_lock=True)
    demo.app.include_router(fastapi_app.router)
    for _r in dashboard_routes:
        demo.app.router.routes.append(_r)
    while True:
        time.sleep(3600)
