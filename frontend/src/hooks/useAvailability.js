import {useEffect,useState} from 'react';
import {api} from '../services/api';
import {datePayload} from '../utils';
export function useAvailability(dates,data){
 const p=datePayload(dates),key=p.start_at+'|'+p.end_at,ready=!!data;
 const [state,setState]=useState({key:'',variants:[]});
 useEffect(()=>{if(!ready)return;let alive=true,pending=false;
 const refresh=async()=>{if(pending||document.visibilityState==='hidden')return;pending=true;try{const r=await api('/availability?start='+encodeURIComponent(p.start_at)+'&end='+encodeURIComponent(p.end_at));if(alive)setState(previous=>{const variants=r.variants||[];return previous.key===key&&JSON.stringify(previous.variants)===JSON.stringify(variants)?previous:{key,variants};});}catch{if(alive)setState({key,variants:[]});}finally{pending=false;}};
 refresh();const timer=setInterval(refresh,5000);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
 return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};
 },[key,ready]);
 return ready&&state.key===key?state.variants:[];
}
