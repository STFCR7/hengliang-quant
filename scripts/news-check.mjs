import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import site from '../worker/index.js';
let stamp=Date.parse('2026-12-27T15:00:00+08:00'),stored=null,rev=0,mode='normal';
Date.now=()=>stamp;
const bucket={
 get:async key=>{assert.equal(key,'research/etf-notices-20261227.json');return stored?{json:async()=>structuredClone(stored),etag:String(rev)}:null},
 put:async(k,s,opts)=>{assert.equal(rev?opts.onlyIf.etagMatches:opts.onlyIf.etagDoesNotMatch,rev?String(rev):'*');stored=JSON.parse(s);rev++;return {}}
};
const api=(method='POST',head='B1')=>site.fetch(new Request('https://example.test/api/bulletins',{method,headers:{'X-Research':head}}),{BUCKET:bucket});
const seed=JSON.parse(fs.readFileSync('research/bulletins-20261227.json'));
globalThis.fetch=async url=>{
 const code=new URL(url).searchParams.get('fundcode');
 const Data=seed[code].rows.map(([d,id,title])=>({FUNDCODE:code,ID:id,PUBLISHDATEDesc:d,TITLE:title}));
 if(mode==='revision')Data[0].TITLE+=' 修订';
 if(mode==='future')Data[0].PUBLISHDATEDesc='2028-01-02';
 if(mode==='wrong')Data[0].FUNDCODE='000000';
 if(mode==='duplicate')Data[1]=Data[0];
 if(mode==='empty')Data.length=0;
 if(mode==='gap')Data.forEach((v,k)=>v.ID='AN20261227000000000'+k);
 return Response.json({ErrCode:0,Data})
};
assert.equal((await api('POST','other')).status,403);
const call=async()=>{stamp+=610000;return (await api()).json()};
let r=await call();assert.equal(r.books[0].history.length,10);
mode='revision';r=await call();assert.equal(r.books[1].history.length,11);
assert.equal(r.books[0].history[0].seen,stamp);assert.ok(r.books[0].history[0].revised);
assert.equal(r.books[0].history[1].seen,seed['510300'].seen);
r=await call();assert.equal(r.books[0].history.length,11);
for(mode of ['future','empty','wrong','duplicate']){
 const before=rev;assert.deepEqual((await call()).state,['offline','offline']);assert.equal(rev,before)
}
mode='gap';assert.equal((await call()).books[0].gap,true);
const src=fs.readFileSync('worker/index.js','utf8').split('export default')[0];
const test=vm.runInNewContext(src+';({blindForecast,blindStart,cnFit,blindFit})');
let paths=test.cnFit.series.map(a=>a.slice());
assert.throws(()=>test.blindStart(paths,'2026-12-25',Date.parse('2026-12-28T09:15:00+08:00')));
assert.equal(test.blindForecast([...Array(60).fill(1),.6])[2],1);
assert.throws(()=>test.blindForecast([1,NaN]));
console.log('PASS announcements existing/same ID revision, first seen, duplicate, future, wrong fund, empty, gap, forecast deadline and 40% synthetic shock');
