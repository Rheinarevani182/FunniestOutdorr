import {useCallback,useEffect,useRef,useState} from 'react';
import {api} from '../services/api';
export function useBootstrap(){
 const [data,setData]=useState(null),[error,setError]=useState('');const generation=useRef(0),running=useRef(false);
 const reload=useCallback(async()=>{const seq=++generation.current;running.current=true;try{const d=await api('/bootstrap');if(seq===generation.current){setData(d);setError('');}}catch(e){if(seq===generation.current)setError(e.message);}finally{if(seq===generation.current)running.current=false;}},[]);
 useEffect(()=>{reload();const wake=()=>{if(document.visibilityState==='visible'&&!running.current)reload();};const t=setInterval(wake,15000);window.addEventListener('focus',wake);document.addEventListener('visibilitychange',wake);return()=>{clearInterval(t);window.removeEventListener('focus',wake);document.removeEventListener('visibilitychange',wake);};},[reload]);
 return {data,error,reload};
}
