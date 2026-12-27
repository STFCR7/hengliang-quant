import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import site from './worker/index.js';
const seed=JSON.parse(fs.readFileSync('fixtures/close-20261225.json'));
const common=['data','engine','model','calendar','history','daily','learning','paper-core','forward','watch'].map(k=>fs.readFileSync('client/'+k+'.js','utf8')).join('\n');
const label=['2026-12-25','2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-04'];
let stamp,records=[],fixture,fault=null,rev=0;
const bucket={
 get:async()=>rev?{json:async()=>structuredClone(records),etag:String(rev)}:null,
 put:async(key,val,{onlyIf})=>{
  assert.ok(rev?onlyIf.etagMatches===String(rev):onlyIf.etagDoesNotMatch==='*');
  records=JSON.parse(val);rev++;return {}
 }
};
globalThis.fetch=async url=>{
 const {data}=fixture;
 if(url.includes('sinajs')){
  if(fault==='single')return new Response('',{status:503});
  return new Response(data.map(a=>{
   const f=['ETF',a.open,a.prev,a.price+(fault==='conflict'?.01:0)];
   f[30]=fixture.day;f[31]='15:00:00';
   return 'var hq_str_'+a.code+'="'+f.join(',')+'";'
  }).join('\n'))
 }
 if(url.includes('qt.gtimg')){
  return new Response(data.map(a=>{
   const f=['1','ETF',a.code.slice(2),a.price,a.prev,a.open];f[30]=(fault==='stale'?'20261224':fixture.day.replaceAll('-',''))+'150001';
   return 'v_'+a.code+'="'+f.join('~')+'";'
  }).join('\n'))
 }
 const code=url.split('param=')[1].split(',')[0],one=data.find(a=>a.code===code);
 return Response.json({data:{[code]:{qfqday:one.bars.map(([d,p])=>[d,p,p])}}})
};
const api=async(method='POST',head=true)=>site.fetch(new Request('https://local.test/api/observe',{method,headers:head?{'X-Research':'D1'}:{}}),{BUCKET:bucket});
fixture=structuredClone(seed);
Date.now=()=>stamp;
stamp=seed.savedAt;
assert.equal((await api('POST',false)).status,403);
for(const problem of ['conflict','single','stale']){
 stamp+=60000;fault=problem;
 const result=await api();if(problem==='conflict')assert.equal(result.status,503);else assert.equal((await result.json()).state,'single');
 assert.equal(rev,0)
}
fault=null;stamp+=60000;
assert.equal((await (await api()).json()).state,'recorded');
assert.equal((await (await api()).json()).state,'exists');
assert.equal(rev,1);
assert.deepEqual(records[0].decision.target,[0,0,1400,0,0]);
// V7 evidence remains readable without a decision. All further rounds are synthetic only.
records[0]=structuredClone(seed);
for(let j=1;j<label.length;j++){
 fixture.day=label[j];stamp=Date.parse(fixture.day+'T17:00:00+08:00');
 fixture.data=fixture.data.map(x=>({...x,prev:x.price,open:x.price,bars:[...x.bars.slice(1),[fixture.day,x.price]]}));
 assert.equal((await (await api()).json()).state,'recorded')
}
assert.equal(records[1].q2.accounts.mix.nav,10000);
assert.deepEqual(records[1].q2.accounts.mix.fills,[]);
assert.equal(records[4].q2.accounts.mix.pending.length,4);
assert.ok(records[5].q2.accounts.mix.fills.length>0);
assert.equal(records[5].q2.accounts.mix.pending,null);
assert.equal(records[5].q2.accounts.hold.started,true);
const final=await (await api('GET')).json();
assert.equal(final.count,6);
assert.equal(final.records[1].decision.cash,8074.2);
assert.equal(final.records.at(-1).decision.learned,4);
assert.equal(final.records.at(-1).decision.settled.length,4);
vm.runInNewContext(common+'\n'+String.raw`
 const a=forwardState(records);
 assert.equal(a.trades.length,1);
 archive=[seed];feedRows=seed.data;dual=true;recordState='read';
 assert.equal(gate(seed.savedAt).cash,8074.2);
 archive=records.slice(0,2);feedRows=archive.at(-1).data;
 assert.equal(gate(archive.at(-1).savedAt).changes.length,0);
 dual=false;assert.equal(gate(archive.at(-1).savedAt).ready,false);dual=true;
 const bad=JSON.parse(JSON.stringify(records));bad[1].decision.cash=10000;
 assert.throws(()=>forwardState(bad));
 assert.throws(()=>forwardState([{...seed,second:[]}]));
 assert.throws(()=>forwardState([{...seed,savedAt:Date.parse('2026-12-28T09:16:00+08:00')}]));
 assert.throws(()=>forwardState([seed,seed]));
`,{assert,records,seed});
console.log('PASS Worker archive, dual validation, stale and missing providers, replay integrity, V7 carryover, five-session settlement and duplicate prevention');
