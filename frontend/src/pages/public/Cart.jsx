import React from 'react';
import { Dates, Summary } from '../../components/booking';
import { Recommendations } from '../../components/product';
import { Button, Empty, Field, Link, Panel, Title } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useQuote } from '../../hooks';
import { go } from '../../utils';
import { CartItemList } from '../../components/booking/CartItemList';
import { canSelect } from '../../utils/rentalFlow';
import { GearAdvisor } from "../../components/product";
export function Cart() {
 const {cart,setCart,dates,bundle,bundles,items,availability,notify,selectPackage,legacyPackage}=useApp();
 const {quote,error,loading}=useQuote(cart,bundle,dates);
 const choosePackage=id=>{
   if(!id){selectPackage(null);return;}
   const b=bundles.find(x=>x.id===id);
   if(!b?.recipe?.length){notify('Paket tidak tersedia.');return;}
   selectPackage(b);
 };
 const changeLines=next=>{
   // Allow removals/decreases even if an item has become unavailable.
   const previous=new Map(cart.map(l=>[l.variant_id,l.quantity]));
   const increased=next.filter(l=>l.quantity>(previous.get(l.variant_id)||0));
   if(!canSelect(increased,availability,items)){notify('Jumlah yang dipilih tidak tersedia untuk jadwal ini.');return;}
   setCart(next);
   const b=bundles.find(x=>x.id===bundle);
   if(b&&!legacyPackage&&!b.recipe.every(r=>next.some(l=>l.variant_id===r.variant_id&&l.quantity>=r.quantity)))notify('Paket dilepas karena isi paket diubah. Barang pilihan sendiri tetap ada.');
 };
 return <div className="container page fo-checkout"><div className="steps"><strong>1 Keranjang</strong><span>2 Data Reservasi</span><span>3 Konfirmasi</span></div><Title title="Keranjang sewa" description="Atur jadwal, pilih paket, dan periksa setiap perlengkapan."/><div className="checkout-grid"><div><Dates compact/><Panel title="Perlengkapan dipilih" action={<Link className="text-button" to="/katalog">Tambah alat</Link>}>{cart.length?<CartItemList lines={cart} setLines={changeLines} quote={quote}/>:<Empty title="Keranjang masih kosong" description="Pilih paket di bawah atau buka katalog."/>}</Panel><Panel title="Paket hemat"><Field label="Tambahkan paket"><select value={bundle} onChange={e=>choosePackage(e.target.value)}><option value="">Tanpa paket</option>{bundles.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></Field><p className="muted small">Pilih paket untuk melengkapi barang dan mendapatkan harga paket. Tanpa paket menghapus tambahan otomatis dan diskon paket; barang pilihan sendiri tetap ada.</p>{legacyPackage&&<p className="muted small" role="status">Keranjang dari versi lama belum menyimpan asal barang. Barang lama dipertahankan. Untuk mencoba fitur baru, lepas paket lalu hapus barang lama yang tidak diinginkan atau kosongkan keranjang dan pilih ulang.</p>}</Panel></div><Summary quote={quote} loading={loading}>{error&&<p className="error" role="alert">{error}</p>}<Button className="full" disabled={!quote||loading||!!error||!cart.length} onClick={()=>go('/reservasi')}>Lanjut Reservasi · DP 50%</Button><Button variant="outline full" disabled={!cart.length} onClick={()=>go('/tanya-admin')}>Tanya Admin via WhatsApp</Button><p className="muted">Barang di-keep setelah DP terverifikasi.</p></Summary></div>{cart.length>0&&<div style={{marginTop:20}}><GearAdvisor lines={cart} days={quote?.days||1}/></div>}{cart.length>0&&<Recommendations lines={cart}/>}</div>;
}
