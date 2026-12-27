import React from 'react';
import { useApp } from '../../context/AppContext';
import { Photo } from '../product';
import { money } from '../../utils';

export function ItemBreakdown({ lines, quote }) {
  const { items, bundle, bundles = [] } = useApp();
  const activeBundleId = quote?.bundle_id || bundle;
  const activeBundle = activeBundleId ? bundles.find((b) => b.id === activeBundleId) : null;
  const bundleComplete =
    Boolean(activeBundle?.recipe?.length) &&
    activeBundle.recipe.every((r) => (lines.find((l) => l.variant_id === r.variant_id)?.quantity || 0) >= r.quantity);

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

  const rows = displayLines.map((l) => {
    const p = items.find((p) => p.variants.some((v) => v.id === l.variant_id));
    const q = quote?.items?.find((x) => x.variant_id === l.variant_id);
    const amount =
      q && l.totalQty && l.totalQty !== l.quantity
        ? Math.round((q.amount / l.totalQty) * l.quantity)
        : q?.amount;
    return {
      ...l,
      p,
      name: q?.name || p?.name || l.name || 'Perlengkapan',
      label: q?.label || p?.variants.find((v) => v.id === l.variant_id)?.label || l.label,
      rate: q?.unit_price ?? p?.price,
      amount,
    };
  });

  return (
    <div className="fo-items">
      {bundleComplete && (
        <article key={'bundle-' + activeBundle.id} className="fo-item">
          <Photo product={activeBundle} className="tiny" />
          <div className="fo-item-main">
            <strong>{activeBundle.name}</strong>
            <small>Paket Hemat · 1 paket</small>
            <small>{quote?.days ? quote.days + ' hari sewa' : ''}</small>
          </div>
          <div className="fo-item-price">
            <small>Subtotal</small>
            <strong>{bundleAmount != null ? money(bundleAmount) : '—'}</strong>
          </div>
        </article>
      )}
      {rows.map((l) => (
        <article key={l.variant_id} className="fo-item">
          <Photo product={l.p || l} className="tiny" />
          <div className="fo-item-main">
            <strong>{l.name}</strong>
            <small>
              {l.label} · {l.quantity} unit
            </small>
            <small>
              {l.rate != null ? money(l.rate) + ' / hari / unit' : ''}
              {quote?.days ? ' · ' + quote.days + ' hari' : ''}
            </small>
          </div>
          <div className="fo-item-price">
            <small>Subtotal</small>
            <strong>{l.amount != null ? money(l.amount) : '—'}</strong>
          </div>
        </article>
      ))}
    </div>
  );
}
