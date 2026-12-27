import fs from 'node:fs';
import assert from 'node:assert/strict';
import site from '../worker/index.js';
const seed=JSON.parse(fs.readFileSync('research/intel-seed.json'));
const src=fs.readFileSync('worker/index.js','utf8').split('export default')[0];
const f=new Function(src+';return {iList,iParseProfit,iLpr,iMerge,iDecision,iReview,iAddProfit,cnFit,cnReplay,blindForecast,iLink}')();
const clone=structuredClone,hash='a'.repeat(64),first=seed.forecasts[0],time=(day,h='17:00')=>Date.parse(day+'T'+h+':00+08:00');
let now=first.issued+1000,stored={},rev={},fault='',writes=0;
Date.now=()=>now;
const bookKey='research/intel-I1-20261227.json',cnKey='research/cn1-20261227.json';
const bucket={get:async key=>stored[key]?{json:async()=>clone(stored[key]),etag:String(rev[key])}:null,put:async(key,val,opts)=>{
 assert.equal(rev[key]?opts.onlyIf.etagMatches:opts.onlyIf.etagDoesNotMatch,rev[key]?String(rev[key]):'*');
 rev[key]=(rev[key]||0)+1;stored[key]=JSON.parse(val);writes++;return {}
}};
const req=(path='intel',method='GET',auth='I1')=>site.fetch(new Request('https://test.local/api/'+path,{method,headers:{'X-Research':auth}}),{BUCKET:bucket});
const get=async(method='GET')=>{const r=await req('intel',method);assert.equal(r.status,200);return r.json()};
const rows=seed.books.nbs.history;
function list(k,modify=''){
 const a=seed.books[k].history;
 return a.map((r,i)=>{let date=r.date,title=r.title,url=r.url;if(i===0&&modify==='future')date='2028-01-01';if(i===0&&modify==='revision')title+='（修订）';
  return k==='nbs'?'<li><a href="'+url+'" title="'+title+'"></a><a href="'+url+'" title="'+title+'"></a><span>'+date+'</span></li>':'<dd><span>'+date+'</span><a href="'+url+'" title="'+title+'"></a></dd>'
 }).join('')
}
const macro=seed.profits.at(-1),macroRow=rows.find(x=>x.id===macro.id);
const detail=(rate=14.8)=>'<meta name="ArticleTitle" content="'+macroRow.title+'"><meta name="PubDate" content="2026/12/27 09:30"><p>全国规模以上工业企业实现利润总额74548.5亿元，同比增长'+rate+'%</p>';
const lpr={head:{rep_code:'200'},data:{baseCurveCfgList:['1Y','5Y']},records:seed.books.lpr.history.map(r=>({showDateCN:r.date,'1Y':r.rate[0].toFixed(2),'5Y':r.rate[1].toFixed(2)}))};
assert.equal(f.iList('nbs',list('nbs'),now,hash).length,rows.length);assert.equal(f.iList('sse',list('sse'),now,hash).length,seed.books.sse.history.length);
assert.throws(()=>f.iList('nbs',list('nbs','future'),now,hash));
assert.equal(f.iLink('nbs','https://www.stats.gov.cn.evil.test/sj/zxfb/202612/t20261227_1966160.html'),null);
assert.equal(f.iLink('nbs','https://www.stats.gov.cn/sj/zxfb/202612/t20261227_1966160.html?x=1'),null);
assert.equal(f.iParseProfit(macroRow,detail(),now,hash).rate,14.8);
assert.throws(()=>f.iParseProfit(macroRow,detail(99),now,hash));
assert.throws(()=>f.iParseProfit(macroRow,detail().replace('09:30','23:59'),now,hash));
assert.equal(f.iLpr(lpr,now,hash).length,12);
assert.throws(()=>f.iLpr({...lpr,records:[lpr.records[0],lpr.records[0]]},now,hash));
assert.throws(()=>f.iMerge(seed.books.nbs,[{...rows[0],seen:now,date:'2028-01-01'}],now));
assert.equal(f.iAddProfit(seed.profits,{...macro,seen:now,hash}).length,2);
const revision=f.iAddProfit(seed.profits,{...macro,seen:now,hash,rate:99});
assert.equal(revision.length,3);assert.equal(f.iDecision(revision,[],[],now),null);
assert.equal(f.iDecision(seed.profits,[],[first],now),null);
assert.equal(f.iDecision(seed.profits,[],[],time('2026-12-28','09:15')),null);
assert.equal(f.iDecision(seed.profits.map(x=>({...x,seen:now+100000})),[],[],now),null);
assert.equal(f.iDecision(seed.profits,[],[],first.issued).tilt,.05);
assert.deepEqual(f.iDecision(seed.profits,[],[],first.issued),first);
assert.deepEqual(f.iDecision(revision,[],[],first.issued),first); // later revision cannot rewrite the issued decision
assert.deepEqual(f.iReview(seed.profits,[first],[],now),[{period:first.period,state:'waiting'}]);
assert.throws(()=>f.iReview(seed.profits,[{...first,tilt:.5}],[],now));
assert.equal((await req('intel','POST','invalid')).status,403);
let state=await get();assert.equal(state.forecasts.length,1);assert.equal(state.outcomes[0].state,'waiting');assert.equal(writes,0);
let prior=f.cnFit.last.slice(),quoteDay='';
globalThis.fetch=async url=>{
 if(url.includes('qt.gtimg.cn')||url.includes('sinajs')){
  const sina=url.includes('sinajs'),lines=['sh510300','sh510050'].map((code,i)=>{
   const price=+(prior[i]+(i===0?-.01:.01)).toFixed(3),open=prior[i];
   if(sina){let a=['ETF',open,prior[i],price];a[30]=quoteDay;a[31]='15:00:01';return 'var hq_str_'+code+'="'+a.join(',')+'";'}
   let a=['1','ETF',code.slice(2),price,prior[i],open];a[30]=quoteDay.replaceAll('-','')+'150001';return 'v_'+code+'="'+a.join('~')+'";'
  });return new Response(lines.join('\n'))
 }
 if(fault==='offline')return new Response('',{status:503});
 if(url.includes('stats.gov.cn/sj/zxfb/')&&url.endsWith('.html'))return new Response(detail());
 if(url.includes('stats.gov.cn'))return new Response(list('nbs',fault));
 if(url.includes('sse.com.cn'))return new Response(list('sse',fault));
 if(url.includes('chinamoney.com.cn'))return Response.json(lpr);
 throw Error('unexpected source')
};
now+=620000;state=await get('POST');assert.equal(state.status.nbs,'checked');assert.equal(state.books.nbs.history.length,rows.length);assert.equal(state.profits.length,2);assert.equal(writes,1);
await get('POST');assert.equal(writes,1);
fault='revision';now+=620000;state=await get('POST');assert.equal(state.books.nbs.history.length,rows.length+1);assert.equal(state.books.nbs.history.at(-1).revised,true);
fault='offline';now+=620000;state=await get('POST');assert.equal(state.status.nbs,'offline');assert.equal(state.books.nbs.history.length,rows.length+1);assert.equal(state.forecasts.length,1);
fault='';now+=620000;state=await get('POST');assert.equal(state.books.nbs.history.length,rows.length+2); // reversion is a retained revision
const settleDays=['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-04'];
for(const [i,d] of settleDays.entries()){
 now=time(d);quoteDay=d;
 const res=await req('cn','POST','CN1');assert.equal(res.status,200);const a=await res.json();assert.equal(a.state,'recorded');
 prior=a.entries.at(-1).first.map(x=>x.price);
 state=await get();assert.equal(state.outcomes[0].state,i===4?'settled':'waiting');assert.equal(state.forecasts.length,1);
}
const result=state.outcomes[0].results;
assert.deepEqual(result.map(r=>r[0]),[1,0]);assert.equal(result[0][1],(first.values[0][0]-1)**2);assert.equal(result[1][2],first.values[1][1]**2);
const genuine=clone(stored[cnKey]),intact=clone(stored[bookKey]);
now=first.issued+1000;assert.equal((await get()).outcomes[0].state,'waiting'); // future records are ignored
now=time('2027-01-04');
stored[cnKey]=genuine.filter((_,i)=>i!==1);assert.equal((await get()).scoreState,'blocked');
stored[cnKey]=clone(genuine);stored[cnKey][1].second[0].price+=.01;assert.equal((await get()).scoreState,'blocked');
stored[cnKey]=clone(genuine);stored[bookKey].forecasts[0].values[0][0]=.99;assert.equal((await req()).status,503);stored[bookKey]=clone(intact);
console.log('PASS I1 official schema, duplicate, revision retention, unsafe URL, publication timestamp, source mismatch, missing data, no early scoring, 5-session score, future shock, immutable seed and no real writes (memory only)');

