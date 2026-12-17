import React from "react";
import { Minus, Plus, RotateCcw, Type } from "lucide-react";
import { Button, Panel } from "../ui";
import { useAdminAppearance } from "../../hooks/useAdminAppearance";

export function AppearanceSettings() {
  const { appearance, change, persisted } = useAdminAppearance();
  const choose = size => change({ mode: "custom", size });
  return <Panel title="Ukuran tulisan">
    <p className="staff-setting-intro">Pilih ukuran yang paling nyaman. Perubahan langsung terlihat dan tersimpan otomatis di perangkat ini.</p>
    <fieldset className="staff-font-options">
      <legend className="staff-sr-only">Pilihan ukuran tulisan</legend>
      {[['auto','Otomatis','Menyesuaikan HP atau komputer'],[14,'Kecil','Lebih ringkas'],[16,'Normal','Nyaman untuk sehari-hari'],[18,'Besar','Lebih mudah dibaca'],[20,'Sangat besar','Tulisan lebih jelas']].map(([size,label,help]) => {
        const checked = size === 'auto' ? appearance.mode === 'auto' : appearance.mode === 'custom' && appearance.size === size;
        return <label key={size} className={'staff-font-option'+(checked?' selected':'')}>
          <input type="radio" name="staff-font-choice" value={size} checked={checked} onChange={() => size === 'auto' ? change({mode:'auto',size:16}) : choose(size)} />
          <span><strong>{label}</strong><small>{help}</small></span>
        </label>;
      })}
    </fieldset>
    <div className="staff-font-adjust">
      <label htmlFor="staff-font-range"><Type size={19} aria-hidden="true" /> Sesuaikan ukuran <output htmlFor="staff-font-range">{appearance.mode === 'auto' ? 'Otomatis' : appearance.size+' px'}</output></label>
      <div className="staff-font-range-row">
        <Button variant="outline" aria-label="Perkecil tulisan" onClick={() => choose(appearance.size-1)} disabled={appearance.mode==='custom'&&appearance.size<=14}><Minus size={20}/></Button>
        <input id="staff-font-range" aria-label="Ukuran tulisan" type="range" min="14" max="22" step="1" value={appearance.size} onChange={e=>choose(Number(e.target.value))}/>
        <Button variant="outline" aria-label="Perbesar tulisan" onClick={() => choose(appearance.size+1)} disabled={appearance.mode==='custom'&&appearance.size>=22}><Plus size={20}/></Button>
      </div>
    </div>
    <div className="staff-font-preview" aria-label="Contoh tampilan tulisan"><strong>Contoh tampilan pesanan</strong><p>Sepatu Hiking · 1 pasang</p><span>Pengambilan: 20 Desember, pukul 10.00 WIB</span><small>Ini hanya contoh, bukan pesanan pelanggan.</small></div>
    <div className="staff-font-save-state" role="status">{persisted?'Pilihan tampilan tersimpan otomatis.':'Pilihan berlaku sementara. Browser tidak mengizinkan penyimpanan perangkat.'}</div>
    <p className="muted small">Pengaturan HP dan laptop bisa berbeda. Ukuran ini berlaku pada panel admin/kasir dan halaman masuk staf.</p>
    <Button variant="outline" onClick={() => change({mode:'auto',size:16})}><RotateCcw size={17}/> Kembalikan ke otomatis</Button>
  </Panel>;
}
