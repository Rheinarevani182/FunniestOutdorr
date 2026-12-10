import React,{useState} from 'react';
import {fmt,money} from '../../utils';
import {Empty,Link} from '../ui';
import {PaymentBadge} from '../ui/PaymentBadge';
import {operationalState,pageOf} from '../../utils/adminView';
import {Pager} from './Pager';
export function BookTable({rows,invoice=false,limit=5}){
 const [requested,setPage]=useState(1);const p=pageOf(rows,requested,limit);
 if(!rows.length)return <Empty title="Belum ada pesanan" description="Pesanan website dan kasir akan muncul di sini."/>;
 return <div className="fo4-book-list"><div className="fo4-book-header" aria-hidden="true"><span>Penyewa</span><span>Jadwal sewa</span><span>Pembayaran</span><span>Status sewa</span><span>Aksi</span></div>{p.rows.map(b=>{const [state,label]=operationalState(b);return <article className="fo4-book-row" key={b.id}><div className="fo4-book-person"><strong>{b.customer_name}</strong><small>{b.code}</small><small>{b.source==='pos'?'Kasir':'Website'}</small></div><div className="fo4-book-dates"><small>Ambil</small><strong>{fmt(b.start_at)}</strong><small>Kembali</small><strong>{fmt(b.end_at)}</strong></div><div className="fo4-book-money"><PaymentBadge booking={b}/><strong>{money(b.total)}</strong>{Number(b.paid)<Number(b.total)&&b.status!=='cancelled'&&<small>Sisa {money(Math.max(0,b.total-b.paid))}</small>}</div><div className="fo4-book-state"><span className={'fo4-state '+state}>{label}</span></div><Link className="btn outline fo4-book-action" to={invoice?'/nota/'+b.token:'/admin/pesanan/'+b.id}>{invoice?'Buka Nota':'Detail'}</Link></article>})}<Pager page={p.page} pages={p.pages} total={p.total} size={limit} onPage={setPage} label="pesanan"/></div>;
}
