import { useEffect, useMemo, useState } from 'react';
import { defaultDates, go, stored } from '../utils';
import { loadCart, combinedCart, selectCartPackage, editCombinedCart } from '../utils/cartState';

export function useCart(notify) {
  const [state,setState] = useState(()=>loadCart(stored('fo-cart-origin-v1',null),stored('fo-cart-v2',[]),stored('fo-bundle-v2','')));
  const [dates,setDates] = useState(()=>{
    const saved=stored('fo-dates-v2',defaultDates);
    return saved?.start && saved?.end && saved.start >= defaultDates.start ? saved : defaultDates;
  });
  const cart=useMemo(()=>combinedCart(state),[state]);
  useEffect(()=>{
    try {
      localStorage.setItem('fo-cart-origin-v1',JSON.stringify({...state,version:1}));
      localStorage.setItem('fo-cart-v2',JSON.stringify(cart));
      localStorage.setItem('fo-bundle-v2',JSON.stringify(state.bundle));
      localStorage.setItem('fo-dates-v2',JSON.stringify(dates));
    } catch {}
  },[state,cart,dates]);
  const setCart=next=>setState(s=>editCombinedCart(s,typeof next==='function'?next(combinedCart(s)):next));
  const setBundle=id=>{if(!id)setState(s=>selectCartPackage(s,null));};
  const add=(variant_id,quantity=1)=>{
    setCart(prev=>prev.some(x=>x.variant_id===variant_id)?prev.map(x=>x.variant_id===variant_id?{...x,quantity:Math.min(100,x.quantity+Number(quantity))}:x):[...prev,{variant_id,quantity:Number(quantity)}]);
    notify('Perlengkapan ditambahkan ke keranjang.');
  };
  const selectPackage=b=>setState(s=>selectCartPackage(s,b));
  const previewPackage=b=>combinedCart(selectCartPackage(state,b));
  const addBundle=b=>{selectPackage(b);go('/keranjang');};
  return {cart,setCart,dates,setDates,bundle:state.bundle,setBundle,add,addBundle,selectPackage,previewPackage,legacyPackage:state.legacy};
}
