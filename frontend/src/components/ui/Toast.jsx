import React from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { go } from '../../utils';

export function Toast({ message, onClose }) {
  if (!message) return null;
  const cartAdded = /^(Perlengkapan ditambahkan ke keranjang\.|Isi paket diterapkan ke keranjang\.|Paket ditambahkan\.)/i.test(message);
  const Icon = cartAdded ? CheckCircle2 : Info;
  return (
    <div className={'toast fo43-toast' + (cartAdded ? ' fo43-toast-cart' : '')}>
      <Icon size={21} aria-hidden="true" />
      <div className="fo43-toast-copy">
        <span role="status">{message}</span>
        {cartAdded && <a className="fo43-toast-link" href="/keranjang" onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&e.button===0){e.preventDefault();onClose();go("/keranjang");}}}>Lihat keranjang</a>}
      </div>
      <button type="button" aria-label="Tutup notifikasi" onClick={onClose}><X size={17}/></button>
    </div>
  );
}
