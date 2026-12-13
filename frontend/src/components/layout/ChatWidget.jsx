import React, { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Sparkles, X } from "lucide-react";
import { api } from "../../services/api";
import { useApp } from "../../context/AppContext";
import { go } from "../../utils";

const QUICK_PROMPTS = [
  "Rekomendasi alat tektok 1 hari",
  "Harga sewa tenda 4 orang",
  "Cara sewa & syarat DP 50%",
];

export function ChatWidget() {
  const { items = [] } = useApp();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Halo! Saya asisten AI Funniest Outdoor. Tanyakan rekomendasi alat pendakian, harga sewa, paket hemat, atau cara reservasi.",
      mode: "welcome",
      productIds: [],
    },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  const sendMessage = async (text) => {
    const clean = String(text ?? input).trim();
    if (!clean || busy) return;

    const history = messages
      .filter((m) => m.mode !== "welcome")
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, { role: "user", content: clean }]);
    setInput("");
    setBusy(true);

    try {
      const res = await api("/chat", { message: clean, history });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.answer || "Maaf, belum ada jawaban.",
          mode: res.mode || "rag-gemini",
          model: res.model || null,
          productIds: Array.isArray(res.retrieved_product_ids) ? res.retrieved_product_ids : [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err?.message || "Gagal terhubung ke layanan AI Chatbot.",
          mode: "error",
          productIds: [],
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const wrapStyle = {
    position: "fixed",
    right: 20,
    bottom: 84,
    zIndex: 90,
    fontFamily: "inherit",
  };

  if (!open) {
    return (
      <div style={wrapStyle}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Buka Asisten AI Funniest Outdoor"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "12px 18px",
            borderRadius: 999,
            border: "none",
            background: "#153e35",
            color: "#fff",
            fontWeight: 600,
            fontSize: 14,
            cursor: "pointer",
            boxShadow: "0 8px 24px rgba(21,62,53,0.32)",
          }}
        >
          <MessageCircle size={19} />
          Tanya AI
        </button>
      </div>
    );
  }

  return (
    <div style={wrapStyle}>
      <section
        aria-label="Asisten AI Funniest Outdoor"
        style={{
          width: "min(370px, calc(100vw - 32px))",
          height: "min(520px, calc(100vh - 120px))",
          background: "#fff",
          borderRadius: 16,
          boxShadow: "0 16px 40px rgba(0,0,0,0.18)",
          border: "1px solid #e2e8e4",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <header
          style={{
            background: "#153e35",
            color: "#fff",
            padding: "12px 14px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Sparkles size={18} />
            <div>
              <strong style={{ display: "block", fontSize: 14 }}>Funniest AI Assistant</strong>
              <small style={{ opacity: 0.85, fontSize: 11 }}>Hybrid RAG · Gemini & Katalog</small>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Tutup chat"
            style={{
              background: "transparent",
              border: "none",
              color: "#fff",
              cursor: "pointer",
              padding: 4,
            }}
          >
            <X size={18} />
          </button>
        </header>

        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: 12,
            display: "flex",
            flexDirection: "column",
            gap: 10,
            background: "#f7f8f6",
          }}
        >
          {messages.map((m, idx) => {
            const isUser = m.role === "user";
            const matchedProducts = (m.productIds || [])
              .map((pid) => items.find((it) => it.id === pid))
              .filter(Boolean)
              .slice(0, 4);

            return (
              <div
                key={idx}
                style={{
                  alignSelf: isUser ? "flex-end" : "flex-start",
                  maxWidth: "86%",
                  background: isUser ? "#153e35" : "#fff",
                  color: isUser ? "#fff" : "#1f2937",
                  padding: "9px 12px",
                  borderRadius: 12,
                  border: isUser ? "none" : "1px solid #e5e7eb",
                  fontSize: 13.5,
                  lineHeight: 1.45,
                  whiteSpace: "pre-wrap",
                }}
              >
                {m.content}
                {!isUser && matchedProducts.length > 0 ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                    {matchedProducts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          go("/produk/" + p.id);
                        }}
                        style={{
                          fontSize: 11.5,
                          padding: "4px 8px",
                          borderRadius: 999,
                          border: "1px solid #153e35",
                          background: "#eef5f2",
                          color: "#153e35",
                          cursor: "pointer",
                        }}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
          {busy ? (
            <div style={{ fontSize: 12.5, color: "#6b7280", alignSelf: "flex-start" }}>
              Sedang menyiapkan jawaban…
            </div>
          ) : null}
          <div ref={endRef} />
        </div>

        <div style={{ padding: "6px 10px", display: "flex", gap: 6, flexWrap: "wrap", background: "#fff", borderTop: "1px solid #eef0ed" }}>
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp}
              type="button"
              disabled={busy}
              onClick={() => sendMessage(qp)}
              style={{
                fontSize: 11,
                padding: "4px 8px",
                borderRadius: 999,
                border: "1px solid #d1d5db",
                background: "#f9fafb",
                color: "#374151",
                cursor: "pointer",
              }}
            >
              {qp}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          style={{
            display: "flex",
            gap: 8,
            padding: 10,
            background: "#fff",
            borderTop: "1px solid #e5e7eb",
          }}
        >
          <input
            aria-label="Tulis pertanyaan ke Funniest AI"
            placeholder="Tanya alat, harga, atau paket…"
            value={input}
            disabled={busy}
            onChange={(e) => setInput(e.target.value)}
            style={{
              flex: 1,
              padding: "8px 10px",
              borderRadius: 8,
              border: "1px solid #d1d5db",
              fontSize: 13.5,
            }}
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Kirim pesan"
            style={{
              padding: "8px 12px",
              borderRadius: 8,
              border: "none",
              background: "#153e35",
              color: "#fff",
              cursor: busy || !input.trim() ? "not-allowed" : "pointer",
              opacity: busy || !input.trim() ? 0.5 : 1,
            }}
          >
            <Send size={16} />
          </button>
        </form>
      </section>
    </div>
  );
}
