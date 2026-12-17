import React from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
export function Pager({page,pages,total,onPage,size=5,label='data'}){
 return <nav className="fo4-pager" aria-label={'Halaman '+label}><small>{total?`${(page-1)*size+1}–${Math.min(page*size,total)} dari ${total} ${label}`:`0 ${label}`}</small><div><button type="button" className="btn outline" disabled={page<=1} onClick={()=>onPage(page-1)} aria-label="Halaman sebelumnya"><ChevronLeft size={17}/><span>Sebelumnya</span></button><span className="staff-page-number" aria-live="polite">Halaman {page} dari {pages}</span><button type="button" className="btn outline" disabled={page>=pages} onClick={()=>onPage(page+1)} aria-label="Halaman berikutnya"><span>Berikutnya</span><ChevronRight size={17}/></button></div></nav>;
}
