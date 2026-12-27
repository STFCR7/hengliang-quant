import fs from 'node:fs';
import assert from 'node:assert/strict';
import site from '../worker/index.js';
const first=JSON.parse(fs.readFileSync('research/portfolio-first.json'));
const seed=JSON.parse(fs.readFileSync('fixtures/close-20261225.json'));
const adj=new Function(fs.readFileSync('client/calendar.js','utf8')+';return adjacent')();
const r=[seed],ret=[];
let day=seed.day;
for(let j=1;j<=20;j++){
 day=adj(day);const prior=r.at(-1);
 const data=prior.data.map((a,i)=>{
  const price=Math.round(a.price*1000+(j%2?3+i:-3-i))/1000;
  return {...a,time:day+'T15:00:01',open:a.price,prev:a.price,price,bars:[...a.bars.slice(1),[day,price]]}
 });
 const second=data.map(({code,time,open,price,prev})=>({code,time,open,price,prev}));
 r.push({day,next:adj(day),savedAt:Date.parse(day+'T17:00:00+08:00'),data,second,version:'D1-L1-v1'});
 ret.push(data.slice(0,4).reduce((a,b,i)=>a+.2*(b.price/prior.data[i].price-1),0))
}
let rows=[];
const bucket={get:async()=>({json:async()=>structuredClone(rows)}),put:async()=>{throw Error('P1 scorer must never write')}};
const api=async()=>{const res=await site.fetch(new Request('https://test.local/api/portfolio'),{BUCKET:bucket});assert.equal(res.status,200);return res.json()};
Date.now=()=>r.at(-1).savedAt+1000;
for(let n=0;n<=20;n++){
 rows=r.slice(0,n);const s=await api();assert.equal(s.state,'waiting');assert.equal(s.count,Math.max(0,n-1));assert.equal(s.outcome,null);assert.equal(s.issued,first.issued)
}
rows=r;let s=await api();assert.equal(s.state,'settled');assert.equal(s.count,20);assert.equal(s.outcome.day,r.at(-1).day);
const mean=ret.reduce((a,b)=>a+b,0)/20,actual=Math.sqrt(ret.reduce((a,b)=>a+(b-mean)**2,0)/19*252);
assert.ok(Math.abs(s.outcome.actual-actual)<1e-12);
assert.equal(s.outcome.modelError,Math.abs(actual-first.groups[0].pred));
rows=[...r.slice(0,3),...r.slice(4)];assert.equal((await api()).state,'gap');
rows=structuredClone(r);rows[1].second[0].price+=1;assert.equal((await api()).state,'invalid');
rows=structuredClone(r);rows[1].data[0].prev+=.001;rows[1].second[0].prev+=.001;assert.equal((await api()).state,'action');
rows=structuredClone(r);rows[1].savedAt=seed.savedAt;assert.equal((await api()).state,'invalid');
rows=r.slice(1);assert.equal((await api()).state,'anchor');
rows=structuredClone(r);rows[1].savedAt=Date.parse(rows[1].day+'T17:00:00+08:00');Date.now=()=>first.issued;assert.equal((await api()).state,'invalid');
console.log('PASS P1 frozen future forecast: no premature scoring, one 20-session outcome, no writes, gap/action/anchor/clock and source mismatch guards; synthetic only')

