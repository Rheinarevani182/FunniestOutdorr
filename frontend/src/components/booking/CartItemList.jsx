import React from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Photo } from '../product';
import { money } from '../../utils';

export function CartItemList({ lines, setLines, quote }) {
  const { items, bundle, bundles = [], selectPackage } = useApp();
  const change = (id, n) =>
    setLines(lines.map((l) => (l.variant_id === id ? { ...l, quantity: n } : l)).filter((l) => l.quantity > 0));

  const activeBundle = bundle ? bundles.find((b) => b.id === bundle) : null;
  const bundleComplete =
    Boolean(activeBundle?.recipe?.length) &&
    activeBundle.recipe.every((r) => (lines.find((l) => l.variant_id === r.variant_id)?.quantity || 0) >= r.quantity);

  // Hitung sisa item di luar isi paket agar paket tampil sebagai 1 baris utuh tanpa breakdown
  let displayLines = lines;
  let bundleAmount = null;
  if (bundleComplete) {
    const recipeMap = new Map(activeBundle.recipe.map((r) => [r.variant_id, r.quantity]));
    displayLines = lines
      .map((l) => {
        const used = recipeMap.get(l.variant_id) || 0;
        const extraQty = l.quantity - used;
        return extraQty > 0 ? { ...l, quantity: extraQty, totalQty: l.quantity } : null;
      })
      .filter(Boolean);

    if (quote?.items?.length) {
      let recipeSubtotal = 0;
      for (const r of activeBundle.recipe) {
        const qItem = quote.items.find((x) => x.variant_id === r.variant_id);
        if (qItem && qItem.quantity > 0) {
          recipeSubtotal += Math.round((qItem.amount / qItem.quantity) * r.quantity);
        }
      }
      bundleAmount = Math.max(0, recipeSubtotal - Number(quote.discount || 0));
    }
  }

  return (
    <div className="fo3-cart-items">
      {bundleComplete && (
        <article className="fo3-cart-item" key={'bundle-' + activeBundle.id}>
          <Photo product={activeBundle} className="tiny" />
          <div className="fo3-item-info">
            <strong>{activeBundle.name}</strong>
            <small>Paket Hemat · 1 paket{quote?.days ? ' × ' + quote.days + ' hari' : ''}</small>
            <button type="button" className="text-button danger" onClick={() => selectPackage(null)}>
              <Trash2 size={14} /> Hapus paket
            </button>
          </div>
          <div className="fo3-item-controls">
            <strong>{bundleAmount != null ? money(bundleAmount) : '—'}</strong>
          </div>
        </article>
      )}
      {displayLines.map((l) => {
        const p = items.find((x) => x.variants.some((v) => v.id === l.variant_id));
        const v = p?.variants.find((v) => v.id === l.variant_id);
        const q = quote?.items?.find((x) => x.variant_id === l.variant_id);
        const shownAmount =
          q && l.totalQty && l.totalQty !== l.quantity
            ? Math.round((q.amount / l.totalQty) * l.quantity)
            : q?.amount;
        const actualQty = l.totalQty || l.quantity;
        return (
          <article className="fo3-cart-item" key={l.variant_id}>
            <Photo product={p || q} className="tiny" />
            <div className="fo3-item-info">
              <strong>{p?.name || q?.name || 'Perlengkapan'}</strong>
              <small>
                {v?.label || q?.label} · {money(q?.unit_price ?? p?.price)}/hari/unit
              </small>
              <small>
                {l.quantity} unit{quote?.days ? ' × ' + quote.days + ' hari' : ''}
              </small>
              <button type="button" className="text-button danger" onClick={() => change(l.variant_id, actualQty - l.quantity)}>
                <Trash2 size={14} /> Hapus
              </button>
            </div>
            <div className="fo3-item-controls">
              <strong>{shownAmount != null ? money(shownAmount) : '—'}</strong>
              <div className="quantity">
                <button type="button" aria-label="Kurangi jumlah" onClick={() => change(l.variant_id, actualQty - 1)}>
                  <Minus size={16} />
                </button>
                <span aria-live="polite">{l.quantity}</span>
                <button type="button" aria-label="Tambah jumlah" disabled={actualQty >= 100} onClick={() => change(l.variant_id, actualQty + 1)}>
                  <Plus size={16} />
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
