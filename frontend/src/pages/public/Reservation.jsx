import React,{useMemo,useState} from 'react';
import { Dates, Summary } from '../../components/booking';
import { ItemBreakdown } from '../../components/booking/ItemBreakdown';
import { Button, Empty, Field, Link, Notice, Panel, Title } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import { useQuote } from '../../hooks';
import { api } from '../../services/api';
import { datePayload,fmt,go,waLink } from '../../utils';
import { storePhone } from '../../utils/paymentLinks';
import { collateralText } from '../../utils/rentalFlow';
export function Reservation({inquiry=false}) {
 const {cart,setCart,setBundle,dates,bundle,notify,items,settings}=useApp();
 const params=new URLSearchParams(location.search),vid=params.get('variant'),qty=Math.max(1,Math.min(100,Math.trunc(Number(params.get('qty'))||1)));
 const lines=useMemo(()=>inquiry&&vid?[{variant_id:vid,quantity:qty}]:cart,[inquiry,vid,qty,cart]);
 const appliedBundle=inquiry&&vid?'':bundle;
 const [form,setForm]=useState({customer_name:'',phone:'',identity_type:'KTP',note:''});
 const [payMode,setPayMode]=useState('dp');
 const [consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const {quote,error,loading}=useQuote(lines,appliedBundle,dates);
 const change=(k,v)=>setForm(p=>({...p,[k]:v}));
 const payload=datePayload(dates);
 const validDate=Date.parse(payload.end_at)>Date.parse(payload.start_at);
 if(!lines.length)return <div className="container page"><Empty title="Pilih perlengkapan terlebih dahulu"><Link className="btn" to="/katalog">Buka Katalog</Link></Empty></div>;
 const submit=async e=>{
   e.preventDefault();if(busy||!consent)return;setErr('');
   if(form.customer_name.trim().length<2){setErr('Masukkan nama lengkap penyewa.');return;}
   if(!/^(08\d{8,12}|628\d{8,12})$/.test(form.phone.replace(/[\s()+-]/g,''))){setErr('Masukkan nomor WhatsApp Indonesia yang valid.');return;}
   if(!validDate){setErr('Periksa jadwal sewa.');return;}
   if(inquiry){
     const phone=storePhone(settings);if(!phone){setErr('Nomor WhatsApp usaha belum valid. Atur di Pengaturan Usaha atau konfigurasi uji lokal.');return;}
     const list=lines.map(l=>{const p=items.find(p=>p.variants.some(v=>v.id===l.variant_id));return `${p?.name||'Perlengkapan'} (${p?.variants.find(v=>v.id===l.variant_id)?.label||'Standar'}) × ${l.quantity}`;}).join('\n');
     const text=`Halo Funniest Outdoor, saya ingin bertanya tentang sewa.\nNama: ${form.customer_name.trim()}\nWhatsApp: ${form.phone}\nBarang:\n${list}\nAmbil: ${fmt(payload.start_at)}\nKembali: ${fmt(payload.end_at)}\nJaminan: ${form.identity_type}\nCatatan: ${form.note||'-'}\nChat belum menahan stok.`;
     window.location.assign(waLink(phone,text));return;
   }
   if(!quote||error||loading)return;
   setBusy(true);try{
     const b=await api('/bookings',{...form,customer_name:form.customer_name.trim(),address:'',...payload,items:lines,bundle_id:appliedBundle,source:'web'});
     try{localStorage.setItem('fo-last-booking',b.token);localStorage.setItem('fo-paymode-'+b.token,payMode);const pin=String(form.phone||'').replace(/\D/g,'').slice(-4);if(pin)localStorage.setItem('fo-pin-'+b.token,pin);}catch{}
     setCart([]);setBundle('');go('/booking/'+encodeURIComponent(b.token));notify('Reservasi dibuat. Simpan tautan dan lanjutkan pembayaran DP.');
   }catch(e){setErr(e.message);}finally{setBusy(false);}
 };
 return <div className="container page fo-checkout"><div className="steps"><span>1 Keranjang</span><strong>2 Data Reservasi</strong><span>3 Konfirmasi</span></div><Title title={inquiry?'Tanya admin via WhatsApp':'Checkout reservasi'} description="Periksa jadwal dan rincian setiap barang. Tidak perlu membuat akun."/><form className="checkout-grid" autoComplete="off" onSubmit={submit}><div><Panel title="Jadwal pengambilan & pengembalian"><Dates compact/></Panel><Panel title="Rincian barang yang disewa" action={!inquiry&&<Link className="text-button" to="/keranjang">Edit keranjang</Link>}><ItemBreakdown lines={lines} quote={quote}/></Panel><Panel title="Data penyewa"><div className="two-col"><Field label="Nama lengkap penyewa *" required minLength={2} maxLength={100} autoComplete="off" placeholder="Masukkan nama lengkap" value={form.customer_name} onChange={e=>change('customer_name',e.target.value)}/><Field label="Nomor WhatsApp *" required type="tel" minLength={10} pattern="^(08[0-9]{8,12}|628[0-9]{8,12})$" title="Masukkan nomor WhatsApp Indonesia yang valid (contoh: 081234567890)" autoComplete="off" placeholder="Contoh: 081234567890" value={form.phone} onChange={e=>change('phone',e.target.value)}/></div><Field label="Jaminan saat pengambilan"><select value={form.identity_type} onChange={e=>change('identity_type',e.target.value)}><option>KTP</option><option>SIM</option></select></Field><Field label="Catatan (opsional)"><textarea maxLength={1000} placeholder="Tulis catatan jika ada" value={form.note} onChange={e=>change('note',e.target.value)}/></Field></Panel><Notice>{collateralText}</Notice><label className="check-row"><input type="checkbox" checked={consent} required onChange={e=>setConsent(e.target.checked)}/> Saya menyetujui ketentuan sewa dan penggunaan data untuk mengurus reservasi.</label></div><Summary quote={quote} loading={loading}>{!inquiry&&<Field label="Opsi pembayaran"><select value={payMode} onChange={e=>setPayMode(e.target.value)}><option value="dp">DP 50% (Bayar sisa saat ambil)</option><option value="full">Bayar Penuh 100% (Lunas)</option></select></Field>}{(err||error)&&<p className="error" role="alert">{err||error}</p>}<Button className="full" type="submit" busy={busy} disabled={!consent||!validDate||(!inquiry&&(!quote||loading||!!error))}>{inquiry?'Buka WhatsApp Admin':payMode==='full'?'Buat Reservasi dan Bayar 100%':'Buat Reservasi dan Bayar DP 50%'}</Button><p className="muted">{payMode==='full'?'Barang di-keep setelah pembayaran lunas terverifikasi.':'Barang di-keep setelah DP 50% terverifikasi.'}</p></Summary></form></div>;
}
