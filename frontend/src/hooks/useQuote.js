import {useEffect,useState} from 'react';
import {api} from '../services/api';
import {datePayload} from '../utils';
export function useQuote(lines,bundle,dates,exclude){
 const key=JSON.stringify({items:lines,bundle_id:bundle||'',...datePayload(dates),exclude_id:exclude});
 const [state,setState]=useState({key:'',quote:null,error:'',loading:false});
 useEffect(()=>{let alive=true;if(!lines.length){setState({key,quote:null,error:'',loading:false});return;}
 setState({key,quote:null,error:'',loading:true});const t=setTimeout(()=>api('/quote',JSON.parse(key)).then(q=>{if(alive)setState({key,quote:q,error:'',loading:false});}).catch(e=>{if(alive)setState({key,quote:null,error:e.message,loading:false});}),150);
 return()=>{alive=false;clearTimeout(t);};},[key]);
 return state.key===key?state:{quote:null,error:'',loading:!!lines.length};
}
