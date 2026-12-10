import React from 'react';
import {CalendarDays,Search} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {day,go} from '../../utils';
import {Button} from '../ui';
const plus=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+86400000*n).toISOString().slice(0,10);
export function Dates({dates,onChange,onSearch,compact=false}){
 const ctx=useApp();dates=dates||ctx.dates;onChange=onChange||ctx.setDates;
 const n=Math.max(1,Math.round((Date.parse(dates.end)-Date.parse(dates.start))/86400000)||1),time=dates.time||'10:00';
 const valid=!!dates.start&&!!dates.end&&dates.end>dates.start;
 return <div className={'date-bar fo-dates '+(compact?'compact':'')}><label><CalendarDays/><span><small>Tanggal ambil</small><input aria-label="Tanggal ambil" type="date" min={dates.start<day()?dates.start:day()} value={dates.start} onChange={e=>{if(e.target.value)onChange({...dates,start:e.target.value,end:plus(e.target.value,n),endTime:undefined});}}/></span></label><label><CalendarDays/><span><small>Jam ambil (WIB)</small><input aria-label="Jam ambil WIB" type="time" value={time} onChange={e=>{if(e.target.value)onChange({...dates,time:e.target.value,endTime:undefined});}}/></span></label><label><CalendarDays/><span><small>Tanggal kembali</small><input aria-label="Tanggal kembali" type="date" min={dates.start?plus(dates.start,1):day(1)} value={dates.end} onChange={e=>{if(e.target.value)onChange({...dates,end:e.target.value,endTime:undefined});}}/></span></label><label><CalendarDays/><span><small>Jam kembali (WIB)</small><input aria-label="Jam kembali WIB" type="time" readOnly value={dates.endTime||time}/></span></label><small className={valid?'':'error'}>{valid?n+' hari sewa · 1 hari = 24 jam':'Periksa tanggal sewa'}</small>{!compact&&<Button disabled={!valid} onClick={onSearch||(()=>go('/katalog'))}><Search size={18}/> Cek Ketersediaan</Button>}</div>;
}
