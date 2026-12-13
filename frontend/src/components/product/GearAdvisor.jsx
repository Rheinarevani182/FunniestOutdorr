import React, { useState } from "react";
import { Plus, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { api } from "../../services/api";
import { Badge, Button, Field, Panel } from "../ui";

const MOUNTAINS = [
  "Gunung Penanggungan",
  "Gunung Arjuno",
  "Gunung Semeru",
  "Gunung Prau",
  "Camping Santai",
];

export function GearAdvisor({ lines, days = 1 }) {
  const { items, add, choose } = useApp();
  const [mountain, setMountain] = useState(MOUNTAINS[0]);
  const [advice, setAdvice] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const cartItemIds = [
    ...new Set(
      lines
        .map(
          (l) =>
            items.find((p) => p.variants.some((v) => v.id === l.variant_id))?.id,
        )
        .filter(Boolean),
    ),
  ];

  const checkReadiness = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api("/advise", {
        mountain,
        cart_item_ids: cartItemIds,
        duration_days: Math.max(1, Number(days) || 1),
      });
      setAdvice(res);
    } catch (err) {
      setError(err.message || "Gagal memeriksa kesiapan perlengkapan.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Panel
      title="AI Gear Safety Advisor"
      action={
        advice ? (
          <Badge tone={advice.readiness_score >= 75 ? "ok" : "warn"}>
            Skor {advice.readiness_score}/100
          </Badge>
        ) : null
      }
    >
      <p className="muted">
        Cek kelengkapan dan keamanan perlengkapan di keranjang sesuai tujuan
        pendakianmu.
      </p>
      <div className="row" style={{ gap: 12, alignItems: "end", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <Field label="Tujuan pendakian / camping">
            <select
              value={mountain}
              onChange={(e) => setMountain(e.target.value)}
            >
              {MOUNTAINS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Button onClick={checkReadiness} disabled={loading}>
          <Sparkles size={16} />
          {loading ? "Memeriksa…" : "Cek Kesiapan Alat"}
        </Button>
      </div>

      {error ? <p className="error">{error}</p> : null}

      {advice ? (
        <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              {advice.readiness_score >= 75 ? (
                <ShieldCheck size={18} />
              ) : (
                <ShieldAlert size={18} />
              )}
              {advice.mountain} · {advice.trip_type}
            </strong>
            <small className="muted">
              {advice.mode?.includes("fallback") ? "Mode Fallback" : "AI Service"}
            </small>
          </div>

          {advice.missing_critical?.length ? (
            <div>
              <strong>Perlengkapan penting yang belum ada:</strong>
              <ul style={{ margin: "6px 0 0 0", padding: 0, listStyle: "none", display: "grid", gap: 6 }}>
                {advice.missing_critical.map((m) => {
                  const prod = items.find((p) => p.id === m);
                  return (
                    <li
                      key={m}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        padding: "6px 10px",
                        borderRadius: 8,
                        background: "#f4f6f4",
                      }}
                    >
                      <span>{prod ? prod.name : m}</span>
                      {prod && prod.variants?.length ? (
                        <Button
                          variant="outline"
                          onClick={() =>
                            prod.variants.length > 1
                              ? choose(prod)
                              : add(prod.variants[0].id)
                          }
                        >
                          <Plus size={14} /> Tambah
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {advice.warnings?.length ? (
            <div className="notice warn">
              {advice.warnings.map((w) => (
                <p key={w} style={{ margin: 0 }}>
                  {w}
                </p>
              ))}
            </div>
          ) : null}

          {advice.tips?.length ? (
            <div>
              <strong>Saran perjalanan:</strong>
              <ul style={{ margin: "4px 0 0 18px" }}>
                {advice.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </Panel>
  );
}

