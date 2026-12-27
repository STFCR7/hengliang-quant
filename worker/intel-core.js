// I1: official evidence, publication separate from first observation. Never a trade instruction.
const iVersion='I1-20261227';
const iUrls={
 nbs:'https://www.stats.gov.cn/sj/zxfb/',
 sse:'https://www.sse.com.cn/disclosure/announcement/general/index.shtml',
 lpr:'https://www.chinamoney.com.cn/ags/ms/cm-u-bk-currency/LprHis?lang=CN'
};
const iDate=t=>new Date(t+28800000).toISOString().slice(0,10);
const iDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
function iText(s){
 return s.replace(/<script\b[\s\S]*?<\/script>/gi,'').replace(/<style\b[\s\S]*?<\/style>/gi,'').replace(/<[^>]*>/g,'').replace(/&#(\d+);/g,(_,a)=>+a<=0x10ffff?String.fromCodePoint(+a):'').replace(/&(?:nbsp|ensp|emsp);/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/\s+/g,' ').trim()
}
const iAttr=(tag,k)=>{const m=tag.match(new RegExp('\\b'+k+'\\s*=\\s*(["\'])(.*?)\\1','i'));return m?iText(m[2]):''};
function iLink(source,href){
 let url;
 try{url=new URL(href,iUrls[source])}catch{return null}
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)return null;
 if(source==='nbs'&&url.hostname==='www.stats.gov.cn'&&/^\/sj\/zxfb\/\d{6}\/t\d{8}_\d+\.html$/.test(url.pathname))return url.href;
 if(source==='sse'&&url.hostname==='www.sse.com.cn'&&/^\/disclosure\/announcement\/general\/[a-z0-9/]+\/c_\d{8}_\d+\.shtml$/.test(url.pathname))return url.href;
 return null
}
function iList(source,html,seen,hash){
 if(!['nbs','sse'].includes(source)||typeof html!=='string'||html.length>1500000||!Number.isSafeInteger(seen)||!/^([0-9a-f]{64})$/.test(hash))throw Error('input');
 const re=source==='nbs'?/<li\b[^>]*>([\s\S]*?)<\/li>/gi:/<dd\b[^>]*>([\s\S]*?)<\/dd>/gi;
 const found=new Map();
 for(const m of html.matchAll(re)){
  const span=m[1].match(/<span\b[^>]*>\s*(\d{4}-\d\d-\d\d)\s*<\/span>/i);
  if(!span)continue;
  for(const a of m[1].matchAll(/<a\b[^>]*>/gi)){
   const href=iLink(source,iAttr(a[0],'href')),title=iAttr(a[0],'title');
   if(!href)continue;
   const date=span[1];
   if(!iDay(date)||date>iDate(seen)||!title||title.length>300)throw Error('bad item');
   const id=href,old=found.get(id);
   if(old&&(old.title!==title||old.date!==date))throw Error('conflicting item');
   if(!old)found.set(id,{id,url:href,title,date,seen,hash});
  }
 }
 const rows=[...found.values()];
 if(rows.length<2||rows.length>60)throw Error('unrecognized list');
 return rows
}
function iParseProfit(row,html,seen,hash){
 if(!iLink('nbs',row.url)||html.length>1500000||row.seen>seen||!/^([0-9a-f]{64})$/.test(hash))throw Error('profit source');
 const metas=[...html.matchAll(/<meta\b[^>]*>/gi)].map(x=>x[0]);
 const meta=k=>iAttr(metas.find(x=>iAttr(x,'name')===k)||'','content');
 const title=meta('ArticleTitle'),pub=meta('PubDate').match(/^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2})$/);
 const m=title.match(/^(\d{4})年1[—－-](\d{1,2})月份全国规模以上工业企业利润(增长|下降)(\d+(?:\.\d+)?)%$/);
 if(!m||!pub||title!==row.title)throw Error('unsupported title');
 const date=pub.slice(1,4).join('-'),published=Date.parse(date+'T'+pub[4]+':'+pub[5]+':00+08:00');
 if(!iDay(date)||!Number.isFinite(published)||date!==row.date||published>seen||+m[2]<2||+m[2]>12)throw Error('publication');
 const body=iText(html).replaceAll(' ','').match(/全国规模以上工业企业实现利润总额(\d+(?:\.\d+)?)亿元，同比增长(\d+(?:\.\d+)?)%|全国规模以上工业企业实现利润总额(\d+(?:\.\d+)?)亿元，同比下降(\d+(?:\.\d+)?)%/);
 if(!body)throw Error('profit body');
 const rate=(m[3]==='下降'?-1:1)*Number(m[4]),bodyRate=body[2]!==undefined?+body[2]:-body[4],total=+(body[1]||body[3]);
 if(rate!==bodyRate||!Number.isFinite(total)||total<=0||Math.abs(rate)>1000)throw Error('profit mismatch');
 return {id:row.id,year:+m[1],month:+m[2],period:m[1]+'-'+m[2].padStart(2,'0'),date,published,seen,url:row.url,hash,rate,total}
}
function iLpr(raw,seen,hash){
 if(typeof raw!=='object'||raw.head?.rep_code!=='200'||JSON.stringify(raw.data?.baseCurveCfgList)!=='["1Y","5Y"]'||!Array.isArray(raw.records)||raw.records.length<2||raw.records.length>36)throw Error('lpr');
 let previous='9999';
 return raw.records.map(r=>{
  const date=r.showDateCN,rate=[r['1Y'],r['5Y']].map(Number);
  if(!iDay(date)||date>iDate(seen)||date>=previous||![r['1Y'],r['5Y']].every(x=>typeof x==='string'&&/^\d+(\.\d+)?$/.test(x))||rate.some(v=>!Number.isFinite(v)||v<=0||v>20))throw Error('lpr row');
  previous=date;
  return {id:'lpr:'+date,date,url:'https://www.chinamoney.com.cn/chinese/bklpr/',title:'LPR',rate,seen,hash}
 })
}
function iContent(row){
 // Only factual fields decide whether a revision is new. Hash captures response not content change.
 const {seen,hash,revised,...fact}=row;return JSON.stringify(fact)
}
function iMerge(book,rows,checked){
 if(!Number.isSafeInteger(checked)||checked<book.checked||!rows.length||rows.some(r=>r.seen!==checked||r.date>iDate(checked)))throw Error('merge time');
 const history=book.history.slice(),ids=new Set();
 for(const r of rows){
  if(ids.has(r.id))throw Error('duplicate');ids.add(r.id);
  const prior=history.findLast(v=>v.id===r.id);
  if(!prior||iContent(prior)!==iContent(r))history.push({...r,revised:!!prior})
 }
 if(history.length>5000)throw Error('capacity');
 return {checked,gap:!!book.gap||!!book.history.length&&!book.history.some(r=>ids.has(r.id)),history}
}
function iAddProfit(profits,f){
 const prior=profits.findLast(v=>v.id===f.id);
 if(prior&&iContent(prior)===iContent(f))return profits;
 if(profits.length>=240)throw Error('profit capacity');
 return profits.concat([{...f,revised:!!prior}])
}
function iFitFromEntries(entries,issued){
 const eligible=entries.filter(r=>r.savedAt<=issued);
 const replay=cnReplay(eligible);
 if(replay.reason||eligible.length&&eligible.at(-1).day!==replay.last)throw Error('continuity');
 const h=cnFit.series.map(x=>x.slice());
 for(const row of eligible)row.first.forEach((v,i)=>h[i].push(h[i].at(-1)*v.price/v.prev));
 return {last:replay.last,h}
}
function iDecision(profits,entries,previous,issued){
 const m=marketTime(issued);
 if(!m.close||!m.next||m.watching||issued<Date.parse(m.close+'T15:10:00+08:00')||issued>=Date.parse(m.next+'T09:15:00+08:00'))return null;
 const rows=profits.filter(a=>a.seen<=issued&&a.published<=issued).sort((a,b)=>b.period.localeCompare(a.period)||b.seen-a.seen);
 if(rows.length<2)return null;
 const current=rows[0],prior=rows.find(r=>r.year===current.year&&r.month===current.month-1);
 // Multiple revisions or URLs for the same period are ambiguous. Never count a second news copy.
 if(!prior||rows.filter(r=>r.period===current.period).length!==1||rows.filter(r=>r.period===prior.period).length!==1||issued-current.published>36*3600000||
    current.published<Date.parse(m.close+'T15:00:00+08:00')-24*3600000||previous.some(x=>x.period===current.period||x.until>=m.close))return null;
 const {last,h}=iFitFromEntries(entries,issued);
 if(last!==m.close)return null;
 const until=Array.from({length:5}).reduce(d=>d&&adjacent(d),last);
 if(!until)return null;
 const delta=Number((current.rate-prior.rate).toFixed(6)),tilt=delta<=-1?.05:delta>=1?-.05:0;
 const values=h.map(x=>{const [base,freq,fallback]=blindForecast(x);return [Number((fallback?base:Math.max(.05,Math.min(.95,base+tilt))).toFixed(10)),base,freq,!!fallback]});
 return {version:iVersion,period:current.period,issued,day:last,until,current:current.id,prior:prior.id,currentRate:current.rate,priorRate:prior.rate,delta,tilt,values}
}
function iReview(profits,forecasts,entries,now){
 const outcomes=[],prior=[];
 // Validate each frozen decision using only timestamps and entries then available.
 for(const f of forecasts){
  if(f.issued>now||JSON.stringify(iDecision(profits,entries,prior,f.issued))!==JSON.stringify(f))throw Error('changed forecast');
  prior.push(f);
  const eligible=entries.filter(r=>r.savedAt<=now);
  const through=eligible.filter(r=>r.day<=f.until);
  if(!through.some(r=>r.day===f.until)){outcomes.push({period:f.period,state:'waiting'});continue}
  const {last,h}=iFitFromEntries(through,now);
  if(last!==f.until){outcomes.push({period:f.period,state:'gap'});continue}
  const results=h.map((a,i)=>{
   const y=Number(a.at(-1)/a.at(-6)-1< -1e-10);
   return [y,...f.values[i].slice(0,3).map(p=>(p-y)**2),(.5-y)**2]
  });
  outcomes.push({period:f.period,state:'settled',until:f.until,results})
 }
 return outcomes
}

