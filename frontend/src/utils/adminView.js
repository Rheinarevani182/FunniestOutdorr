export const PAGE_SIZE = 5;
export function pageOf(rows, requested=1, size=PAGE_SIZE) {
  const pages=Math.max(1,Math.ceil(rows.length/size));
  const page=Math.min(pages,Math.max(1,Math.trunc(Number(requested)||1)));
  return {page,pages,total:rows.length,rows:rows.slice((page-1)*size,page*size)};
}
export function operationalState(b){
  const disposition=b.overdue_disposition;
  if(disposition==='lost'||b.status==='lost')return ['lost','Hilang'];
  if(['unreturned','not_returned'].includes(disposition)||b.status==='not_returned')return ['not_returned','Tidak kembali'];
  if(b.status==='rented'&&Number(b.late_days)>0)return ['late','Terlambat'];
  return {pending:['pending','Belum di-keep'],confirmed:['confirmed','Belum diambil'],rented:['rented','Sedang disewa'],returned:['returned','Selesai'],cancelled:['cancelled','Dibatalkan']}[b.status]||['all',b.status||'-'];
}
export function wibDay(value){
  const t=Date.parse(value);return Number.isFinite(t)?new Date(t+7*3600000).toISOString().slice(0,10):'';
}
