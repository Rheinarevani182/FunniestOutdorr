import React from "react";
import { money } from "../../utils";

const DONUT_COLORS = ["#153e35", "#2d7a64", "#d9822b", "#64a892", "#9ec4b6"];

export function WeekdayBarChart({ rows = [] }) {
  const maxOrders = Math.max(1, ...rows.map((r) => Number(r.orders) || 0));
  const niceMax = Math.ceil(maxOrders / 50) * 50 || maxOrders;
  const midVal = Math.round(niceMax / 2);

  return (
    <div className="hist-barchart" role="img" aria-label="Grafik order per hari">
      <div className="hist-barchart-plot">
        {/* Horizontal dashed gridlines */}
        <div className="hist-grid-line" style={{ bottom: "100%" }}>
          <span>{niceMax}</span>
        </div>
        <div className="hist-grid-line" style={{ bottom: "50%" }}>
          <span>{midVal}</span>
        </div>
        <div className="hist-grid-line base" style={{ bottom: "0%" }}>
          <span>0</span>
        </div>

        {/* Bars */}
        <div className="hist-bars-row">
          {rows.map((w) => {
            const orders = Number(w.orders) || 0;
            const pct = Math.max(3, Math.round((orders / niceMax) * 100));
            const isPeak = orders === maxOrders && orders > 0;
            return (
              <div
                className="hist-bar-col"
                key={w.weekday}
                title={`${w.name}: ${orders} order · ${money(w.revenue || 0)}`}
              >
                <div className="hist-bar-area">
                  <div
                    className={"hist-bar-rect" + (isPeak ? " peak" : "")}
                    style={{ height: `${pct}%` }}
                  >
                    <span className="hist-bar-tip">{orders}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* X-axis labels */}
      <div className="hist-x-axis">
        {rows.map((w) => (
          <div className="hist-x-item" key={w.weekday}>
            <strong>{String(w.name || "").slice(0, 3)}</strong>
            <small>
              {w.revenue >= 1000000
                ? `${(w.revenue / 1000000).toFixed(1)}jt`
                : w.revenue >= 1000
                  ? `${Math.round(w.revenue / 1000)}rb`
                  : "0"}
            </small>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PaymentDonutChart({ rows = [] }) {
  const totalAmount = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const totalCount = rows.reduce((s, r) => s + (Number(r.count) || 0), 0);
  const r = 42;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="hist-donut-wrap">
      <svg
        className="hist-donut-svg"
        viewBox="0 0 120 120"
        role="img"
        aria-label="Grafik proporsi metode pembayaran"
      >
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="#ece9df"
          strokeWidth="18"
        />
        {rows.map((p, idx) => {
          const val = Number(p.amount) || 0;
          const share = totalAmount > 0 ? val / totalAmount : 0;
          const dash = share * circ;
          const seg = (
            <circle
              key={p.method}
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
              strokeWidth="18"
              strokeDasharray={`${dash} ${circ - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 60 60)"
            >
              <title>{`${p.method}: ${p.count}x · ${money(val)} (${(share * 100).toFixed(1)}%)`}</title>
            </circle>
          );
          offset += dash;
          return seg;
        })}
        <text x="60" y="57" textAnchor="middle" className="hist-donut-center-val">
          {totalCount}x
        </text>
        <text x="60" y="72" textAnchor="middle" className="hist-donut-center-sub">
          transaksi
        </text>
      </svg>

      <div className="hist-donut-legend">
        {rows.map((p, idx) => {
          const val = Number(p.amount) || 0;
          const pct = totalAmount > 0 ? ((val / totalAmount) * 100).toFixed(1) : "0.0";
          return (
            <div className="hist-legend-row" key={p.method}>
              <span
                className="hist-legend-dot"
                style={{ background: DONUT_COLORS[idx % DONUT_COLORS.length] }}
              />
              <div className="hist-legend-text">
                <strong>{p.method}</strong>
                <small>
                  {p.count}x · {pct}%
                </small>
              </div>
              <strong className="hist-legend-amount">{money(val)}</strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TopProductsChart({ rows = [] }) {
  const maxQty = Math.max(1, ...rows.map((r) => Number(r.qty) || 0));
  return (
    <div className="hist-hbar-list" role="img" aria-label="Grafik produk teratas">
      {rows.map((p, idx) => {
        const qty = Number(p.qty) || 0;
        const pct = Math.max(8, Math.round((qty / maxQty) * 100));
        return (
          <div className="hist-hbar-row" key={p.item_id || p.name}>
            <div className="hist-hbar-head">
              <span>
                <em className="hist-rank">#{idx + 1}</em> {p.name}
              </span>
              <strong>
                {qty} unit <small>({p.unit_days} unit-hari)</small>
              </strong>
            </div>
            <div className="hist-hbar-track">
              <div className="hist-hbar-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function BundlePerformanceChart({ rows = [] }) {
  const top = rows.slice(0, 5);
  const maxRev = Math.max(1, ...top.map((b) => Number(b.revenue) || 0));
  return (
    <div className="hist-hbar-list" role="img" aria-label="Grafik performa paket">
      {top.map((b, idx) => {
        const rev = Number(b.revenue) || 0;
        const pct = Math.max(8, Math.round((rev / maxRev) * 100));
        return (
          <div className="hist-hbar-row" key={b.bundle_id || b.name}>
            <div className="hist-hbar-head">
              <span>
                <em className="hist-rank amber">#{idx + 1}</em>{" "}
                {b.name || b.bundle_id}
              </span>
              <strong>
                {money(rev)} <small>({b.orders} order)</small>
              </strong>
            </div>
            <div className="hist-hbar-track">
              <div
                className="hist-hbar-fill amber"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
