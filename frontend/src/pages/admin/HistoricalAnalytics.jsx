import React, { useState } from "react";
import { Backpack, CalendarDays, ChartNoAxesCombined, ReceiptText } from "lucide-react";
import { Metric } from "../../components/admin";
import { Button, Empty, Field, Loading, Notice, Panel } from "../../components/ui";
import { useResource } from "../../hooks";
import { money } from "../../utils";

export function HistoricalAnalytics() {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const invalidRange = !!(start && end && start > end);
  const qs = new URLSearchParams();
  if (start) qs.set("start", start);
  if (end) qs.set("end", end);
  const q = qs.toString() ? `?${qs.toString()}` : "";

  const dashSummary = useResource(invalidRange ? null : `/dashboard/summary${q}`),
    dashWeekday = useResource(invalidRange ? null : `/dashboard/orders-by-weekday${q}`),
    dashPayments = useResource(invalidRange ? null : `/dashboard/payments${q}`),
    dashTop = useResource(invalidRange ? null : `/dashboard/top-products${q ? `${q}&` : "?"}metric=qty&limit=5`),
    dashBundles = useResource(invalidRange ? null : `/dashboard/bundles${q}`);
  return (
      <Panel
        title="Analitik Historis (Dashboard API)"
        action={
          <div style={{ display: "flex", gap: "8px", alignItems: "end", flexWrap: "wrap" }}>
            <Field label="Dari" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
            <Field label="Sampai" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
            {(start || end) && (
              <Button variant="outline" onClick={() => { setStart(""); setEnd(""); }}>
                Reset
              </Button>
            )}
          </div>
        }
      >
        {invalidRange ? (
          <Notice>Tanggal mulai harus sebelum atau sama dengan tanggal akhir.</Notice>
        ) : !dashSummary.data ? (
          dashSummary.error ? <Notice>{dashSummary.error}</Notice> : <Loading />
        ) : dashSummary.data.connected === false ? (
          <Notice>{dashSummary.data.note || "Dashboard API belum terhubung."}</Notice>
        ) : (
          <>
            <div className="metrics">
              <Metric
                label="Omzet (Dashboard API)"
                value={money(dashSummary.data.data?.revenue || 0)}
                description={`Periode ${dashSummary.data.data?.period_start || "-"} s/d ${dashSummary.data.data?.period_end || "-"}`}
                icon={ChartNoAxesCombined}
              />
              <Metric
                label="Total order selesai"
                value={dashSummary.data.data?.orders_completed ?? 0}
                description={`Dari ${dashSummary.data.data?.orders_total ?? 0} order (batal ${((dashSummary.data.data?.cancel_rate || 0) * 100).toFixed(1)}%)`}
                icon={ReceiptText}
              />
              <Metric
                label="Rata-rata nilai order"
                value={money(dashSummary.data.data?.avg_order_value || 0)}
                description={`Rata-rata durasi ${dashSummary.data.data?.avg_duration_days ?? 0} hari`}
                icon={CalendarDays}
              />
              <Metric
                label="Porsi order paket"
                value={`${((dashSummary.data.data?.bundle_order_share || 0) * 100).toFixed(1)}%`}
                description={`Uang masuk ${money(dashSummary.data.data?.payments_total || 0)}`}
                icon={Backpack}
              />
            </div>

            <div className="dashboard-grid" style={{ marginTop: "1rem" }}>
              <Panel title="Order per Hari">
                {dashWeekday.data?.data?.length ? (
                  dashWeekday.data.data.map((w) => (
                    <div className="pair" key={w.weekday}>
                      <span>{w.name}</span>
                      <strong>{w.orders} order · {money(w.revenue)}</strong>
                    </div>
                  ))
                ) : (
                  <Empty title="Belum ada data hari" />
                )}
              </Panel>

              <Panel title="Metode Pembayaran">
                {dashPayments.data?.data?.length ? (
                  dashPayments.data.data.map((p) => (
                    <div className="pair" key={p.method}>
                      <span>{p.method} ({p.count}x)</span>
                      <strong>{money(p.amount)}</strong>
                    </div>
                  ))
                ) : (
                  <Empty title="Belum ada data pembayaran" />
                )}
              </Panel>
            </div>

            <div className="dashboard-grid" style={{ marginTop: "1rem" }}>
              <Panel title="Produk Teratas (Dashboard API)">
                {dashTop.data?.is_estimate && dashTop.data?.note && (
                  <Notice>{dashTop.data.note}</Notice>
                )}
                {dashTop.data?.data?.length ? (
                  dashTop.data.data.map((p) => (
                    <div className="pair" key={p.item_id}>
                      <span>{p.name}</span>
                      <strong>{p.qty} unit ({p.unit_days} unit-hari)</strong>
                    </div>
                  ))
                ) : (
                  <Empty title="Belum ada data produk" />
                )}
              </Panel>

              <Panel title="Performa Paket (Dashboard API)">
                {dashBundles.data?.is_estimate && dashBundles.data?.note && (
                  <Notice>{dashBundles.data.note}</Notice>
                )}
                {dashBundles.data?.data?.length ? (
                  dashBundles.data.data.slice(0, 5).map((bundle) => (
                    <div className="pair" key={bundle.bundle_id}>
                      <span>{bundle.name || bundle.bundle_id}</span>
                      <strong>{bundle.orders} order · {money(bundle.revenue)}</strong>
                    </div>
                  ))
                ) : (
                  <Empty title="Belum ada data paket" />
                )}
              </Panel>
            </div>
          </>
        )}
      </Panel>
  );
}
