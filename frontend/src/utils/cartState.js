// Revisi 4.2: manual quantities and automatic package top-ups have separate origins.
const mapOf = lines => {
  const result = new Map();
  for (const l of Array.isArray(lines) ? lines : []) {
    const n = Number(l?.quantity);
    if (typeof l?.variant_id === 'string' && l.variant_id && Number.isInteger(n) && n > 0)
      result.set(l.variant_id, Math.min(100, (result.get(l.variant_id)||0)+n));
  }
  return result;
};
const linesOf = m => [...m].filter(([,n])=>n>0).map(([variant_id,quantity])=>({variant_id,quantity}));
export const blankCart = () => ({manual:[],extra:[],recipe:[],bundle:'',legacy:false});
export function loadCart(saved, oldCart, oldBundle) {
  if (saved && saved.version===1 && Array.isArray(saved.manual) && Array.isArray(saved.extra) && Array.isArray(saved.recipe)) {
    const bundle=typeof saved.bundle==='string'?saved.bundle:'';
    return {manual:linesOf(mapOf(saved.manual)),extra:bundle?linesOf(mapOf(saved.extra)):[],recipe:bundle?linesOf(mapOf(saved.recipe)):[],bundle,legacy:!!(bundle&&saved.legacy)};
  }
  // Old releases did not save provenance; never guess which items can be deleted.
  return {...blankCart(),manual:linesOf(mapOf(oldCart)),bundle:typeof oldBundle==='string'?oldBundle:'',legacy:!!oldBundle};
}
export function combinedCart(s) {
  const m=mapOf(s.manual);
  for (const [id,n] of mapOf(s.extra)) m.set(id,Math.min(100,(m.get(id)||0)+n));
  return linesOf(m);
}
export function selectCartPackage(s, b) {
  if (!b?.id) return {...s,bundle:'',recipe:[],extra:[],legacy:false};
  if (s.bundle===b.id && !s.legacy) return s;
  const recipe=mapOf(b.recipe);
  if (!recipe.size) return s;
  const m=mapOf(s.manual), extra=new Map();
  for (const [id,n] of recipe) if(n>(m.get(id)||0)) extra.set(id,n-(m.get(id)||0));
  return {...s,bundle:b.id,recipe:linesOf(recipe),extra:linesOf(extra),legacy:false};
}
export function editCombinedCart(s, nextLines) {
  const before=mapOf(combinedCart(s)), next=mapOf(nextLines), manual=mapOf(s.manual), extra=mapOf(s.extra), recipe=mapOf(s.recipe);
  if (!next.size) return blankCart();
  // An explicit deletion that breaks a package cancels it, dropping other automatic items too.
  const broken=!!s.bundle && [...recipe].some(([id,n])=>(next.get(id)||0)<n);
  for (const id of new Set([...before.keys(),...next.keys()])) {
    const prev=before.get(id)||0, wanted=next.get(id)||0, diff=wanted-prev;
    if(diff>0) manual.set(id,(manual.get(id)||0)+diff);
    if(diff<0) {
      if(broken) manual.set(id,Math.min(manual.get(id)||0,wanted));
      else {
        // Keep explicit choices separate; remove manual surplus before package top-ups.
        const cut=Math.min(manual.get(id)||0,-diff);
        manual.set(id,(manual.get(id)||0)-cut);
        extra.set(id,Math.max(0,(extra.get(id)||0)-(-diff-cut)));
      }
    }
  }
  return {...s,manual:linesOf(manual),extra:broken?[]:linesOf(extra),recipe:broken?[]:s.recipe,bundle:broken?'':s.bundle,legacy:broken?false:s.legacy};
}
