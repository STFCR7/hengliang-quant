import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import site from '../worker/index.js';
const source=fs.readFileSync('worker/index.js','utf8').split('export default')[0];
const study=vm.runInNewContext(fs.readFileSync('client/cn-study.js','utf8')+';cnStudy');
const fit=vm.runInNewContext(source+';cnFit');
const infer=vm.runInNewContext(source+';cnForecast');
fit.series.forEach((h,i)=>assert.deepEqual([...infer(h)],study[i].snapshot.slice(3,5).slice().map(Number).reduce((a,v)=>[...a,v],[])));
let store=[],day,problem='',prior=[...fit.last],rev=0;
const bucket={
 get:async key=>{assert.equal(key,'research/cn1-20261227.json');return rev?{json:async()=>structuredClone(store),etag:String(rev)}:null},
 put:async(key,v,opts)=>{assert.equal(rev?opts.onlyIf.etagMatches:opts.onlyIf.etagDoesNotMatch,rev?String(rev):'*');rev++;store=JSON.parse(v);return {}}
};
const time=(d,h='16:50')=>{day=d;Date.now=()=>Date.parse(day+'T'+h+':00+08:00')};
globalThis.fetch=async url=>{
 const sina=url.includes('sinajs');
 if(sina&&problem==='single')return new Response('',{status:503});
 const lines=['sh510300','sh510050'].map((c,i)=>{
  const now=day===fit.date?fit.last[i]:+(prior[i]+.01).toFixed(3),open=day===fit.date?fit.open[i]:now,prev=prior[i]+(problem==='action'?.005:0);
  if(sina){
   let a=['ETF',open,prev,now+(problem==='diff'?.001:0)];
   a[30]=day;a[31]='15:15:02';return 'var hq_str_'+c+'="'+a.join(',')+'";'
  }
  let a=['1','ETF',c.slice(2),now,prev,open];
  a[30]=(problem==='old'?'20261225':day.replaceAll('-',''))+'150001';
  return 'v_'+c+'="'+a.join('~')+'";'
 });
 return new Response(lines.join('\n'))
};
const call=(method='POST',auth='CN1')=>site.fetch(new Request('https://example.test/api/cn',{method,headers:{'X-Research':auth}}),{BUCKET:bucket});
const send=async()=>{const r=await call();assert.equal(r.status,200);return r.json()};
time('2026-12-25');assert.equal((await (await call('GET')).json()).state,'verified');assert.equal(rev,0);assert.equal((await call('POST','D1')).status,403);assert.equal((await send()).entries.length,0);
time('2026-12-28','13:00');assert.equal((await send()).entries.length,0);
time('2026-12-29');assert.equal((await send()).state,'gap');assert.equal(rev,0);
time('2026-12-28');
for(problem of ['old','single','diff'])assert.equal((await send()).state,'dual');
assert.equal(rev,0);problem='';
for(const d of ['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-04']){
 time(d);
 const r=await send();assert.equal(r.state,'recorded');
 assert.equal(r.b2.state,d==='2027-01-04'?'settled':'waiting');
 if(r.b2.state==='settled'){
  assert.equal(r.b2.scores[0].y,0);
  assert.equal(r.b2.scores[0].model,.4530091241**2)
 }
 const t=r.ledger.timeline.at(-1);assert.equal(t.day,d);
 assert.equal((await send()).state,'read');assert.equal(rev,r.entries.length);
 for(const a of t.output)for(const b of a.accounts){
  if(d==='2026-12-31'){assert.ok(b.pending>0);assert.equal(b.q,0)}
  else if(d==='2027-01-04'){assert.ok(b.q>0&&b.q%100===0);assert.equal(b.fees,500);assert.equal(b.fill.n,b.q);assert.equal(b.pending,null);assert.ok(b.cash>=0)}
  else assert.equal(b.pending,null)
 }
 prior=r.entries.at(-1).first.map(a=>a.price)
}
const audited=(await send()).ledger.blind;
assert.equal(audited.done.length,1);assert.equal(audited.done[0].day,'2026-12-25');
assert.equal(audited.done[0].until,'2027-01-04');
assert.equal(audited.done[0].result[0][0],0);
assert.equal(audited.done[0].result[0][1],audited.done[0].values[0][0]**2);
assert.equal(audited.active.day,'2027-01-04');
const verifyB2=vm.runInNewContext(source+';b2Score',{Date});
const audit=(await send()).ledger;
assert.equal(verifyB2(audit,'read').state,'settled');
for(const reason of ['dual','gap','action','error'])assert.equal(verifyB2(audit,reason).state,'paused');
for(const change of [a=>a.settled=Date.now()+1e6,a=>a.day='2026-12-24',a=>a.until='2027-01-05',a=>a.values[0][0]=.9,a=>a.result[0][0]=1]){
 const altered=structuredClone(audit);change(altered.blind.done[0]);
 assert.equal(verifyB2(altered,'read').state,'paused')
}
assert.equal(verifyB2(audit,'read',Date.parse('2027-01-03T15:20:00+08:00')).state,'paused');
console.log('PASS B2 independent pause, settlement, time, date, label and probability checks');
const original=structuredClone(store);
for(const tamper of [s=>delete s[1].seal,s=>s[0].seal.active.values[0][0]=.99,s=>s[3].seal.output[0].accounts[0].pending=0,s=>s[4].seal.event.result[1][0]=1]){
 tamper(store);assert.equal((await call('GET')).status,503);store=structuredClone(original)
}
console.log('PASS B1 score after 5 sessions, no rescoring, corrupt forecast/decision/label rejected');
time('2027-01-05');problem='action';assert.equal((await send()).state,'action');assert.equal((await send()).ledger.timeline.length,5);
store[1].second[0].price+=.01;assert.equal((await call('GET')).status,503);
console.log('PASS CN1 frozen inference, isolated journal, 2x4 accounts, missing day, stale close, price conflict, intraday, duplicate, month end, next open, action and corrupted archive (synthetic only)');
