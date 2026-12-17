import { api } from "../../services/api";
import { useApp } from "../../context/AppContext";
import { PaymentBadge } from "../../components/ui/PaymentBadge";
import React, { useState } from "react";
import {
  Badge,
  Button,
  Empty,
  Field,
  Link,
  LiveStatus,
  Loading,
  Notice,
  Title,
} from "../../components/ui";
import { useResource } from "../../hooks";
import { Pager } from "../../components/admin/Pager";
import { pageOf } from "../../utils/adminView";
import { fmt, money } from "../../utils";

export function RentalList() {
  const [q,setQ]=useState("");
  const [page,setPage]=useState(1);
  const {user,notify}=useApp();const [busy,setBusy]=useState(false);
  const requested = new URLSearchParams(location.search).get("status");
  const [status, setStatus] = useState(
    ["confirmed", "rented", "late", "unreturned", "lost", "returned", "all"].includes(requested)
      ? requested
      : "rented",
  );
  const r = useResource("/bookings", { pollMs: 5000 });
  if (!r.data) return r.error ? <Notice>{r.error}</Notice> : <Loading />;
  const category=b=>b.status==="rented"&&b.late_days>0?(b.overdue_disposition||"late"):b.status;
  const tracked = r.data.bookings.filter((b) => ["confirmed", "rented", "returned"].includes(b.status));
  const rows = tracked.filter(
      (b) =>
        (status === "all" || status === category(b)) &&
        (
          b.customer_name +
          " " +
          b.phone +
          " " +
          b.code +
          " " +
          b.items.map((l) => l.name).join(" ")
        )
          .toLowerCase()
          .includes(q.toLowerCase()),
    );
  const p = pageOf(rows,page,10);
  const filters = [
    ["rented", "Dibawa, belum kembali"],
    ["confirmed", "Di-keep, belum diambil"],
    ["late", "Terlambat"],["unreturned","Tidak kembali"],["lost","Hilang"],
    ["returned", "Sudah dikembalikan"],
    ["all", "Semua status"],
  ];
  return (
    <>
      <Title
        title="Daftar Penyewaan"
        description="Barang di-keep masih di toko. Barang belum kembali hanya yang sudah diserahkan kepada pelanggan."
      >
        <Button variant="outline" onClick={r.refresh}>
          Perbarui
        </Button>
      </Title>
      <div className="fo-compact-filters fo-compact-rentals">
        <div className="fo-compact-primary">
          <Field label="Cari penyewa / barang">
            <input
              aria-label="Cari penyewa / barang"
              value={q}
              onChange={(e) => {setQ(e.target.value);setPage(1);}}
              placeholder="Nama, WhatsApp, kode atau barang…"
            />
          </Field>
          <Field label="Status penyewaan">
            <select aria-label="Status penyewaan" value={status} onChange={(e) => {setStatus(e.target.value);setPage(1);}}>
              {filters.map(([v, label]) => (
                <option key={v} value={v}>{label}</option>
              ))}
            </select>
          </Field>
        </div>
      </div>
      <p className="staff-result-summary" role="status"><strong>{rows.length} pesanan ditemukan</strong><span>{filters.find(([value])=>value===status)?.[1] || 'Semua status'}</span></p>
      <LiveStatus updatedAt={r.updatedAt} error={r.error} />
      {rows.length ? (
        <section className="rental-list" aria-label="Daftar penyewaan">
          {p.rows.map((b) => (
            <article key={b.id} className="rental-row">
              <div className="rental-main">
                <div className="rental-card-heading"><Link className="text-button" to={"/admin/pesanan/" + b.id}>
                  {b.code} · {b.customer_name}
                </Link><span className="rental-mobile-status"><Badge status={b.status}>{({late:"Terlambat",unreturned:"Tidak kembali",lost:"Hilang"})[category(b)]||undefined}</Badge></span></div>
                <p className="rental-items">
                  {b.items
                    .map((l) => `${l.name} (${l.label}) × ${l.quantity}`)
                    .join(" · ")}
                </p>
                <small>
                  {b.status === "confirmed" ? "Ambil" : "Sewa"}{" "}
                  {fmt(b.start_at)} · Kembali {fmt(b.end_at)}
                </small>
              </div>
              <div className="rental-state">
                <PaymentBadge booking={b} /> <Badge status={b.status}>{({late:"Terlambat",unreturned:"Tidak kembali",lost:"Hilang"})[category(b)]||undefined}</Badge>
                {b.late_days > 0 && (
                  <strong className="error">
                    Telat {b.late_days} hari · {money(b.late_fee)}
                  </strong>
                )}
                <small>
                  Dibayar {money(b.paid)} / {money(b.total)}
                </small>
              </div>
              <div className="rental-actions">{user?.role==='admin'&&b.status==='rented'&&b.late_days>0&&<div><select aria-label="Status barang terlambat" value={category(b)} disabled={busy} onChange={async e=>{const disposition=e.target.value,note=window.prompt('Alasan perubahan status (minimal 5 karakter):');if(!note||note.trim().length<5)return;if(!window.confirm('Klasifikasi seluruh barang dalam pesanan ini?'))return;setBusy(true);try{await api('/bookings/'+b.id+'/overdue',{disposition,note:note.trim()},'PATCH');r.refresh();notify('Status diperbarui.');}catch(e){notify(e.message);}finally{setBusy(false);}}}><option value="late">Terlambat</option><option value="unreturned">Tidak kembali</option><option value="lost">Hilang</option></select>{b.overdue_note&&<small>{b.overdue_note}</small>}</div>}
              <Link
                className="btn outline rental-detail"
                to={"/admin/pesanan/" + b.id}
              >
                Lihat Detail
              </Link></div>
            </article>
          ))}
        </section>
      ) : (
        <Empty
          title="Tidak ada penyewaan untuk status ini"
          description={
            status === "rented"
              ? "Belum ada barang yang sedang dibawa pelanggan. Reservasi ber-DP bisa dilihat pada status Di-keep, belum diambil."
              : "Coba status atau kata pencarian lain."
          }
        />
      )}
      {rows.length > 0 && <Pager page={p.page} pages={p.pages} total={p.total} size={10} onPage={setPage} label="penyewaan" />}
      <p className="muted small">
         Rincian pelanggan, nota, jaminan,
        serta tindakan serah terima tersedia di halaman detail.
      </p>
    </>
  );
}