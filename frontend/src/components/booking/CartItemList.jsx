import React from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Photo } from '../product';
import { money } from '../../utils';

export function CartItemList({ lines, setLines, quote }) {
  const { items } = useApp();
  const change = (id, n) =>
    setLines(lines.map((l) => (l.variant_id === id ? { ...l, quantity: n } : l)).filter((l) => l.quantity > 0));

  return (
    <div className="fo3-cart-items">
      {lines.map((l) => {
        const p = items.find((x) => x.variants.some((v) => v.id === l.variant_id));
        const v = p?.variants.find((v) => v.id === l.variant_id);
        const q = quote?.items?.find((x) => x.variant_id === l.variant_id);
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
              <button type="button" className="text-button danger" onClick={() => change(l.variant_id, 0)}>
                <Trash2 size={14} /> Hapus
              </button>
            </div>
            <div className="fo3-item-controls">
              <strong>{q ? money(q.amount) : '—'}</strong>
              <div className="quantity">
                <button type="button" aria-label="Kurangi jumlah" onClick={() => change(l.variant_id, l.quantity - 1)}>
                  <Minus size={16} />
                </button>
                <span aria-live="polite">{l.quantity}</span>
                <button type="button" aria-label="Tambah jumlah" disabled={l.quantity >= 100} onClick={() => change(l.variant_id, l.quantity + 1)}>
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
