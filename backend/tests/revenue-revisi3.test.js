import {test} from 'node:test';import assert from 'node:assert/strict';
import {validateExtraFees,getRevenueReport} from '../src/services/revenue.js';
test('total biaya tambahan harus sama dengan rincian dan nonnegatif',()=>{
 assert.deepEqual(validateExtraFees(15000,{late:5000,damage:10000,other:0}),{late:5000,damage:10000,other:0});
 assert.throws(()=>validateExtraFees(15000,{late:5000,damage:0,other:0}));assert.throws(()=>validateExtraFees(0,{late:-1,damage:1,other:0}));
 assert.deepEqual(validateExtraFees(5000),{late:0,damage:0,other:5000,legacy:true});
});
test('laporan menjumlahkan sumber pembayaran tanpa menggandakan biaya tambahan',async()=>{
 const rows=[{id:'a',kind:'rental',source:'web',amount:'22500',day_key:'2026-12-10'},{id:'b',kind:'rental',source:'web',amount:'22500',day_key:'2026-12-10'},{id:'c',kind:'damage',source:'web',amount:'10000',day_key:'2026-12-10'},{id:'d',kind:'late',source:'pos',amount:'5000',day_key:'2026-12-10'},{id:'e',kind:'legacy',source:'pos',amount:'3000',day_key:'2026-12-10'}];
 const fake={query:async(sql,args)=>{assert.match(sql,/FROM payments/);assert.match(sql,/b.status='returned'/);assert.deepEqual(args,['2026-12-10T00:00:00+07:00','2026-12-10T00:00:00+07:00']);return {rows};}};
 const d=await getRevenueReport(fake,'2026-12-10','2026-12-10');assert.equal(d.revenue,63000);assert.deepEqual(d.revenueSources,{rental:45000,late:5000,damage:10000,other:0,legacy:3000});assert.equal(d.daily.at(-1).amount,63000);assert.deepEqual(d.revenueChannels,{web:55000,pos:8000});
});
