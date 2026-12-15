import React, { useState } from "react";
import { CalendarDays, ChartNoAxesCombined, ReceiptText, Wallet } from "lucide-react";
import { Badge, Button, Empty, Field, Loading, Notice, Panel, Title } from "../../components/ui";
import { useDashboard } from "../../hooks/useDashboard";
import { fmt, money } from "../../utils";

const pct = (v) => ((v || 0) * 100).toFixed(1).replace(".", ",") + "%";

function Bars({ rows, label, value, format = (v) => v, sub }) {
  const max = Math.max(1, ...rows.map((r) => Number(r[value]) || 0));
  return rows.map((r, i) => (
    <div className="popular-row" key={i}>
      <div>
        <strong>{label(r)}</strong>
        <div className="meter">
          <span style={{ width: ((Number(r[value]) || 0) / max) * 100 + "%" }} />
        </div>
        {sub && <small>{sub(r)}</small>}
      </div>
      <small>{format(r[value])}</small>
    </div>
  ));
}

function DailyChart({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.revenue));
  return (
    <div className="chart">
      {rows.map((r) => (
        <div className="chart-bar" key={r.date}>
          <small />
          <div className="bar-track">
            <span
              title={fmt(r.date) + ": " + money(r.revenue) + " (" + r.orders + " order)"}
              style={{ height: Math.max(2, (r.revenue / max) * 100) + "%" }}
            />
          </div>
          <small>{Number(r.date.slice(8, 10))}</small>
        </div>
      ))}
    </div>
  );
}

export function SalesInsight() {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [metric, setMetric] = useState("qty");
  const invalid = !!(start && end && start > end);
  const { data: d, error, refresh } = useDashboard({
    start: invalid ? "" : start,
    end: invalid ? "" : end,
    metric,
  });
  const s = d?.summary?.data;
  const estimate = d?.products?.is_estimate || d?.bundles?.is_estimate;
  const note = d?.products?.note || d?.bundles?.note;

  return (
    <>
      <Title
        title="Insight Penjualan"
        description="Pola order, omzet, durasi sewa, metode bayar, dan produk dari laporan Sewa Scale."
      />
      <div className="fo4-filter fo4-period">
        <Field label="Dari tanggal" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        <Field label="Sampai tanggal" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        <Button variant="outline" onClick={() => { setStart(""); setEnd(""); }}>Semua periode</Button>
        <Button variant="outline" onClick={refresh}>Perbarui</Button>
      </div>
      {invalid && <Notice>Tanggal mulai harus sebelum atau sama dengan tanggal akhir.</Notice>}
      {error && <Notice>{error}</Notice>}
      {!d && !error && <Loading />}
      {d && s && (
        <>
          <div className="metrics">
            {[
              ["Omzet (selesai)", money(s.revenue), "Order tidak dibatalkan", ChartNoAxesCombined],
              ["Order", s.orders_completed, s.orders_cancelled + " batal (" + pct(s.cancel_rate) + ")", ReceiptText],
              ["Rata-rata order", money(s.avg_order_value), "Durasi rata-rata " + s.avg_duration_days + " hari", CalendarDays],
              ["Uang masuk", money(s.payments_total), "Paket dipakai di " + pct(s.bundle_order_share) + " order", Wallet],
            ].map(([label, value, desc, Icon]) => (
              <div className="metric" key={label}>
                <div><span>{label}</span><Icon size={20} /></div>
                <strong>{value}</strong>
                <small>{desc}</small>
              </div>
            ))}
          </div>

          <div className="dashboard-grid">
            <Panel title="Omzet harian" action={<Badge status="available">per tanggal mulai sewa</Badge>}>
              {d.daily.data.length ? <DailyChart rows={d.daily.data} /> : <Empty title="Belum ada data" />}
            </Panel>
            <Panel title="Order per hari">
              <Bars
                rows={d.weekday.data}
                label={(r) => r.name}
                value="orders"
                format={(v) => v + " order"}
                sub={(r) => money(r.revenue)}
              />
            </Panel>
          </div>

          <div className="dashboard-grid" style={{ marginTop: 24 }}>
            <Panel title="Lama sewa">
              <Bars rows={d.duration.data} label={(r) => r.days + " hari"} value="orders" format={(v) => v + " order"} />
            </Panel>
            <Panel title="Metode pembayaran">
              {d.payments.data.length ? (
                <Bars
                  rows={d.payments.data}
                  label={(r) => r.method}
                  value="amount"
                  format={money}
                  sub={(r) => r.count + " transaksi"}
                />
              ) : (
                <Empty title="Belum ada pembayaran" />
              )}
            </Panel>
          </div>

          {estimate && <div style={{ marginTop: 24 }}><Notice>{note}</Notice></div>}

          <div className="dashboard-grid" style={{ marginTop: 24 }}>
            <Panel
              title="Produk teratas"
              action={
                <div className="fo4-receipt-filters" role="group" aria-label="Urutkan produk">
                  {[["qty", "Unit"], ["unit_days", "Unit × hari"]].map(([k, l]) => (
                    <button type="button" key={k} aria-pressed={metric === k}
                      className={"fo4-state " + (metric === k ? "confirmed selected" : "all")}
                      onClick={() => setMetric(k)}>{l}</button>
                  ))}
                </div>
              }
            >
              {d.products.data.length ? (
                <Bars
                  rows={d.products.data}
                  label={(r) => r.name}
                  value={metric}
                  format={(v) => v + (metric === "qty" ? " unit" : " unit-hari")}
                  sub={(r) => r.category}
                />
              ) : (
                <Empty title="Belum ada data" />
              )}
            </Panel>
            <Panel title="Performa paket">
              {d.bundles.data.length ? (
                <Bars
                  rows={d.bundles.data}
                  label={(r) => r.name}
                  value="orders"
                  format={(v) => v + " order"}
                  sub={(r) => money(r.revenue) + (r.avg_order_value ? " · rata-rata " + money(r.avg_order_value) : "")}
                />
              ) : (
                <Empty title="Belum ada data" />
              )}
            </Panel>
          </div>
        </>
      )}
    </>
  );
}