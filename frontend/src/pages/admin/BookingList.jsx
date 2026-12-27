import React, { useState } from "react";
import { Download, Plus, RefreshCw, Search, SlidersHorizontal } from "lucide-react";
import { BookTable } from "../../components/admin";
import { Button, Field, Link, Loading, Notice, Panel, Title } from "../../components/ui";
import { useResource } from "../../hooks";
import { csv } from "../../utils";
import { paymentState } from "../../utils/rentalFlow";
import { operationalState, wibDay } from "../../utils/adminView";

const statuses = [
  ["all", "Semua"],
  ["pending", "Belum di-keep"],
  ["confirmed", "Belum diambil"],
  ["rented", "Sedang disewa"],
  ["late", "Terlambat"],
  ["not_returned", "Tidak kembali"],
  ["lost", "Hilang"],
  ["returned", "Selesai"],
  ["cancelled", "Dibatalkan"],
];

export function BookingList({ mode }) {
  const { data, error, refresh } = useResource("/bookings", { pollMs: 5000 });
  const [source, setSource] = useState(() => {const s = new URLSearchParams(location.search).get('source');return ['web','pos'].includes(s) ? s : location.pathname === '/admin/reservasi' ? 'web' : 'all';});
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [dateBasis,setDateBasis]=useState("reserved");
  const [payment, setPayment] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const base = (data?.bookings || []).filter(b => source === "all" || b.source === source);
  const extraFilters = Number(payment !== "all") + Number(!!from) + Number(!!returnDate);
  const rows = base.filter(b =>
    (status === "all" || operationalState(b)[0] === status) &&
    (payment === "all" || paymentState(b).key === payment) &&
    (!from || wibDay(dateBasis === "reserved" ? b.created_at : dateBasis === "return" ? b.end_at : b.start_at) >= from) &&
    (!returnDate || wibDay(b.end_at) === returnDate) &&
    (b.code + " " + b.customer_name + " " + b.phone).toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <>
      <Title
        title={mode === "nota" ? "Nota Digital" : "Pesanan"}
        description="Reservasi dari website dan transaksi kasir terkumpul di sini."
      >
        <Button variant="outline" disabled={!rows.length} onClick={() => csv("pesanan-funniest.csv", [
          ["Kode", "Pelanggan", "Asal pesanan", "WhatsApp", "Mulai sewa", "Kembali", "Status sewa", "Pembayaran", "Total", "Dibayar"],
          ...rows.map(b => [b.code, b.customer_name, b.source === "pos" ? "Kasir" : "Reservasi", b.phone, b.start_at, b.end_at, operationalState(b)[1], paymentState(b).label, b.total, b.paid]),
        ])}>
          <Download size={17} /> Ekspor CSV
        </Button>
        {mode !== "nota" && <Link className="btn orange" to="/admin/pos"><Plus size={17} /> Transaksi Baru</Link>}
      </Title>
      <Panel>
        <div className="staff-order-origin"><Field label="Asal pesanan"><select aria-label="Asal pesanan" value={source} onChange={e=>setSource(e.target.value)}><option value="all">Semua pesanan</option><option value="web">Reservasi — dari website</option><option value="pos">Kasir — dari POS</option></select></Field><p className="muted">Reservasi = pelanggan memesan lewat website. Kasir = dicatat langsung melalui POS.</p></div>
        <div className="fo-compact-filters">
          <div className="fo-compact-primary">
            <Field label="Cari pesanan">
              <div className="input-search">
                <Search size={18} />
                <input aria-label="Cari pesanan" placeholder="Nama, kode, WhatsApp…" value={query} onChange={e => setQuery(e.target.value)} />
              </div>
            </Field>
            <Field label="Status sewa">
              <select aria-label="Status sewa" value={status} onChange={e => setStatus(e.target.value)}>
                {statuses.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </Field>
            <Field label="Tanggal kembali" type="date" value={returnDate} onChange={e => setReturnDate(e.target.value)} />
            <Button variant="outline" className="fo-compact-refresh" aria-label="Perbarui" title="Perbarui daftar pesanan" onClick={refresh}>
              <RefreshCw size={20} />
            </Button>
          </div>
          <div className="staff-extra-filters">
            <Button variant="outline" className="staff-filter-toggle" aria-expanded={showFilters} onClick={() => setShowFilters(v => !v)}>
              <SlidersHorizontal size={18} />
              {showFilters ? "Tutup filter pembayaran & tanggal" : "Filter pembayaran & tanggal"}
              {extraFilters > 0 && <span className="staff-filter-count">{extraFilters} aktif</span>}
            </Button>
            {showFilters && <div className="fo-compact-extra">
              <Field label="Pembayaran">
                <select aria-label="Pembayaran" value={payment} onChange={e => setPayment(e.target.value)}>
                  <option value="all">Semua</option>
                  <option value="unpaid">Menunggu DP</option>
                  <option value="partial">Belum Lunas</option>
                  <option value="paid">Lunas</option>
                  <option value="cancelled">Dibatalkan</option>
                </select>
              </Field>
              <Field label="Jenis tanggal"><select aria-label="Jenis tanggal" value={dateBasis} onChange={e=>setDateBasis(e.target.value)}><option value="reserved">Tanggal reservasi / transaksi</option><option value="rental">Tanggal mulai sewa</option><option value="return">Tanggal kembali</option></select></Field>
              <Field label={dateBasis === "reserved" ? "Mulai tanggal reservasi" : dateBasis === "return" ? "Mulai tanggal kembali" : "Mulai tanggal sewa"} type="date" value={from} onChange={e => setFrom(e.target.value)} />
              {extraFilters > 0 && <Button variant="outline" onClick={() => { setPayment("all"); setFrom(""); setReturnDate(""); setDateBasis("reserved"); }}>Reset filter tambahan</Button>}
            </div>}
          </div>
        </div>
        {error && <Notice>{error}</Notice>}
        {!data ? <Loading /> : <>
          <p className="staff-result-summary" role="status"><strong>{rows.length} {mode === "nota" ? "nota" : "pesanan"} ditemukan</strong><span>{source === "web" ? "Reservasi dari website" : source === "pos" ? "Transaksi kasir" : "Semua asal pesanan"} · {statuses.find(([key])=>key===status)?.[1] || 'Semua status'}</span></p>
          <BookTable key={[mode, source, query, status, from, returnDate, dateBasis, payment].join("|")} rows={rows} invoice={mode === "nota"} />
          <small className="muted">Pencarian mencakup maksimal 500 pesanan terbaru dari server.</small>
        </>}
      </Panel>
    </>
  );
}
