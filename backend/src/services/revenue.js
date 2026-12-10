// Cash receipts, not projected order values. Existing return fees remain readable.
export function validateExtraFees(fee, breakdown) {
 if (!breakdown) return { late:0, damage:0, other:Number(fee), legacy:true };
 const result={late:Number(breakdown.late||0),damage:Number(breakdown.damage||0),other:Number(breakdown.other||0)};
 if (!Object.values(result).every(v=>Number.isSafeInteger(v)&&v>=0)||Object.values(result).reduce((a,b)=>a+b,0)!==Number(fee)) throw new Error('Rincian biaya tidak sesuai total biaya tambahan.');
 return result;
}
export function receiptPage(rows,options={}) {
 const allowed=['all','rental','extra','late','damage','other','legacy','web','pos'];
 const kind=allowed.includes(options.kind)?options.kind:'all';
 const filtered=rows.filter(r=>kind==='all'||(kind==='extra'&&r.kind!=='rental')||r.kind===kind||(['web','pos'].includes(kind)&&r.source===kind));
 const count=filtered.length,pages=Math.max(1,Math.ceil(count/5));
 const n=Number(options.page),page=Math.min(pages,Math.max(1,Number.isFinite(n)?Math.trunc(n):1));
 const data=options.export==='1'?filtered.slice(0,500):filtered.slice((page-1)*5,page*5);
 return {receiptKind:kind,receiptPage:page,receiptPages:pages,receiptCount:count,receiptTotal:filtered.reduce((s,r)=>s+Number(r.amount),0),revenueRows:data.map(r=>({...r,amount:Number(r.amount)}))};
}
export async function getRevenueReport(pool,from,to,options={}){
 const args=[];const filter=[];
 if(from){args.push(from+'T00:00:00+07:00');filter.push('event_at >= $'+args.length+'::timestamptz');}
 if(to){args.push(to+'T00:00:00+07:00');filter.push("event_at < ($"+args.length+"::timestamptz + INTERVAL '24 hours')");}
 const where=filter.length?' WHERE '+filter.join(' AND '):'';
 const {rows}=await pool.query(`WITH received AS (
 SELECT p.id, b.id AS booking_id,b.code,b.customer_name,b.source,p.created_at AS event_at,
        p.amount::bigint AS amount, 'rental'::text AS kind,p.method AS method
 FROM payments p JOIN bookings b ON b.id=p.booking_id WHERE b.status<>'cancelled'
 UNION ALL
 SELECT b.id||'-'||f.kind,b.id,b.code,b.customer_name,b.source,b.returned_at,
        f.amount,f.kind,'return'::text
 FROM bookings b CROSS JOIN LATERAL (VALUES
 ('late', CASE WHEN b.return_details->'fee_breakdown' IS NOT NULL THEN COALESCE((b.return_details->'fee_breakdown'->>'late')::bigint,0) ELSE 0 END),
 ('damage', CASE WHEN b.return_details->'fee_breakdown' IS NOT NULL THEN COALESCE((b.return_details->'fee_breakdown'->>'damage')::bigint,0) ELSE 0 END),
 ('other', CASE WHEN b.return_details->'fee_breakdown' IS NOT NULL THEN COALESCE((b.return_details->'fee_breakdown'->>'other')::bigint,0) ELSE 0 END),
 ('legacy', CASE WHEN b.return_details->'fee_breakdown' IS NULL THEN COALESCE((b.return_details->>'fee')::bigint,0) ELSE 0 END)
 ) AS f(kind,amount) WHERE b.status='returned' AND b.returned_at IS NOT NULL AND COALESCE((b.return_details->>'extra_due')::bigint,0)=0 AND f.amount>0
 ) SELECT *, TO_CHAR(event_at AT TIME ZONE 'Asia/Jakarta','YYYY-MM-DD') AS day_key FROM received${where} ORDER BY event_at DESC,id`,args);
 const sources={rental:0,late:0,damage:0,other:0,legacy:0},channels={web:0,pos:0},dailyMap=new Map();
 for(const r of rows){const amount=Number(r.amount);sources[r.kind]+=amount;channels[r.source]=(channels[r.source]||0)+amount;dailyMap.set(r.day_key,(dailyMap.get(r.day_key)||0)+amount);}
 const revenue=Object.values(sources).reduce((a,b)=>a+b,0),anchor=to?Date.parse(to+'T12:00:00+07:00'):Date.now(),daily=[];
 for(let i=6;i>=0;i--){const date=new Date(anchor-i*86400000+7*3600000).toISOString().slice(0,10);daily.push({date,amount:dailyMap.get(date)||0});}
 return {revenue,revenueSources:sources,revenueChannels:channels,revenueCount:rows.length,...receiptPage(rows,options),daily};
}
