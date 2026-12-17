import React, { useState } from "react";
import { fmt, money } from "../../utils";
import { Empty, Link } from "../ui";
import { PaymentBadge } from "../ui/PaymentBadge";
import { operationalState, pageOf } from "../../utils/adminView";
import { Pager } from "./Pager";

function ScheduleTime({ value }) {
  return <time className="staff-schedule-value" dateTime={value}>{fmt(value)}</time>;
}
function Schedule({ booking }) {
  return <div className="staff-book-schedule"><div><small>Sewa</small><ScheduleTime value={booking.start_at}/></div><div><small>Kembali</small><ScheduleTime value={booking.end_at}/></div></div>;
}
function Payment({ booking }) {
  return <div className="staff-book-payment">
    <PaymentBadge booking={booking} />
    <strong>{money(booking.total)}</strong>
    {Number(booking.paid) < Number(booking.total) && booking.status !== "cancelled" && <small>Sisa {money(Math.max(0, booking.total - booking.paid))}</small>}
  </div>;
}
export function BookTable({ rows, invoice = false, limit = 5 }) {
  const [requested, setPage] = useState(1);
  const p = pageOf(rows, requested, limit);
  if (!rows.length) return <Empty title="Belum ada pesanan" description="Pesanan website dan kasir akan muncul di sini." />;
  const action = b => <Link className="btn outline staff-book-action" to={invoice ? "/nota/" + b.token : "/admin/pesanan/" + b.id}>{invoice ? "Buka Nota" : "Detail"}</Link>;
  return <div className="staff-book-list">
    <div className="staff-book-desktop">
      <table className="staff-book-table" aria-label={invoice ? "Daftar nota digital" : "Daftar pesanan sewa"}>
        <colgroup><col className="staff-col-person" /><col className="staff-col-dates" /><col className="staff-col-payment" /><col className="staff-col-state" /><col className="staff-col-action" /></colgroup>
        <thead><tr><th scope="col">Penyewa</th><th scope="col">Jadwal sewa</th><th scope="col">Pembayaran</th><th scope="col">Status sewa</th><th scope="col">Aksi</th></tr></thead>
        <tbody>{p.rows.map(b => {
          const [state, label] = operationalState(b);
          return <tr key={b.id}>
            <td><div className="staff-book-person"><strong>{b.customer_name}</strong><small>{b.code}</small><small>{b.source === "pos" ? "Kasir" : "Reservasi"}</small></div></td>
            <td><Schedule booking={b} /></td>
            <td><Payment booking={b} /></td>
            <td><span className={"fo4-state " + state}>{label}</span></td>
            <td>{action(b)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <div className="staff-book-mobile">
      {p.rows.map(b => {
        const [state, label] = operationalState(b);
        return <article className="staff-book-card" key={b.id}>
          <div className="staff-book-card-top"><div className="staff-book-person"><strong>{b.customer_name}</strong><small>{b.code}</small><small>{b.source === "pos" ? "Kasir" : "Reservasi"}</small></div><Payment booking={b} /></div>
          <Schedule booking={b} />
          <div className="staff-book-card-bottom"><span className={"fo4-state " + state}>{label}</span>{action(b)}</div>
        </article>;
      })}
    </div>
    <Pager page={p.page} pages={p.pages} total={p.total} size={limit} onPage={setPage} label="pesanan" />
  </div>;
}
