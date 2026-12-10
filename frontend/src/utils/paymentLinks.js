// Override contact only in Vite development; never in the production build.
export function normalizeWhatsApp(raw){
 const n=String(raw||'').replace(/[^0-9]/g,'').replace(/^0/,'62');
 return /^628\d{8,12}$/.test(n)?n:'';
}
export function storePhone(settings){
 return normalizeWhatsApp((import.meta.env?.DEV&&import.meta.env?.VITE_TEST_WHATSAPP)||settings?.phone);
}
export function publicLink(path){
 const configured=String(import.meta.env?.VITE_PUBLIC_SITE_URL||'').trim();
 try {const u=new URL(configured);if(u.protocol==='https:'&&!['localhost','127.0.0.1'].includes(u.hostname))return new URL(path,u.origin).href;}catch{}
 return new URL(path,location.origin).href;
}
export function isLocalLink(link){try{const u=new URL(link);return u.protocol!=='https:'||['localhost','127.0.0.1','::1'].includes(u.hostname);}catch{return true;}}
