import React from 'react';
import { useApp } from '../../context/AppContext';
import { Photo } from '../product';
import { money } from '../../utils';
export function ItemBreakdown({lines,quote}) {
  const {items}=useApp();
  const rows=lines.map(l=>{
    const p=items.find(p=>p.variants.some(v=>v.id===l.variant_id));
    const q=quote?.items?.find(x=>x.variant_id===l.variant_id);
    return { ...l,p,name:q?.name||p?.name||l.name||'Perlengkapan',label:q?.label||p?.variants.find(v=>v.id===l.variant_id)?.label||l.label,rate:q?.unit_price??p?.price,amount:q?.amount };
  });
  return <div className="fo-items">{rows.map(l=><article key={l.variant_id} className="fo-item"><Photo product={l.p||l} className="tiny"/><div className="fo-item-main"><strong>{l.name}</strong><small>{l.label} · {l.quantity} unit</small><small>{l.rate!=null?money(l.rate)+' / hari / unit':''}{quote?.days?' · '+quote.days+' hari':''}</small></div><div className="fo-item-price"><small>Subtotal</small><strong>{l.amount!=null?money(l.amount):'—'}</strong></div></article>)}</div>;
}
