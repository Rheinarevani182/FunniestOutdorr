// Single source of truth for UI; payment is independent of physical rental state.
export function paymentState(b) {
  const paid = Number(b.paid || 0), total = Number(b.total || 0), dp = Math.ceil(Number(b.rental ?? total) / 2);
  if (b.status === 'cancelled') return { key:'cancelled', label:'Dibatalkan' };
  if (paid >= total && (total > 0 || b.status !== 'pending')) return { key:'paid', label:'Lunas' };
  if (paid > 0 && paid >= dp) return { key:'partial', label:'Belum Lunas' };
  return { key:'unpaid', label:'Menunggu DP' };
}
export function mergePackage(lines, recipe) {
  const m = new Map(lines.map(l => [l.variant_id, Number(l.quantity)]));
  const needed = new Map();
  for (const l of recipe) needed.set(l.variant_id, (needed.get(l.variant_id)||0) + Number(l.quantity));
  for (const [id,q] of needed) m.set(id, Math.max(m.get(id)||0,q));
  return Array.from(m, ([variant_id,quantity]) => ({variant_id,quantity}));
}
export function canSelect(lines, availability, items) {
  return lines.every(l => Number.isInteger(l.quantity) && l.quantity > 0 && l.quantity <= 100 &&
    items.some(p=>p.active && p.variants.some(v=>v.id===l.variant_id)) &&
    (availability.find(v=>v.id===l.variant_id)?.available ?? 0) >= l.quantity);
}
export const collateralText = 'Bawa KTP/SIM asli sebagai jaminan saat mengambil barang. Jaminan dikembalikan setelah alat kembali dan biaya diselesaikan';
