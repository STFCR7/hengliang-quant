const iKey='research/intel-I1-20261227.json';
const iCopy=x=>JSON.parse(JSON.stringify(x));
const iStarts=(a,b)=>Array.isArray(a)&&a.length>=b.length&&b.every((x,i)=>JSON.stringify(x)===JSON.stringify(a[i]));
function iCheckStore(x){
 if(x?.version!==iVersion||!iStarts(x.profits,intelSeed.profits)||!iStarts(x.forecasts,intelSeed.forecasts)||
    JSON.stringify(x.rateDetails)!==JSON.stringify(intelSeed.rateDetails)||JSON.stringify(x.example)!==JSON.stringify(intelSeed.example)||
    !Number.isSafeInteger(x.attempt)||x.attempt<intelSeed.attempt)throw Error('store seed');
 for(const k of Object.keys(iUrls)){
  const b=x.books?.[k],s=intelSeed.books[k];
  if(!b||!iStarts(b.history,s.history)||b.history.length>5000||!Number.isSafeInteger(b.checked)||b.checked<s.checked||b.checked>x.attempt+60000||typeof b.gap!=='boolean')throw Error('archive');
 }
 if(x.profits.length>240||x.forecasts.length>240)throw Error('capacity');
}
async function iDigest(s){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('')
}
async function iFetchUrl(url){
 const raw=await pull(url);
 if(typeof raw!=='string'||!raw||raw.length>1500000)throw Error('source response');
 return {raw,seen:Date.now(),hash:await iDigest(raw)}
}
async function iRefresh(data){
 const x=iCopy(data);x.attempt=Date.now();
 const statuses={...data.status};
 const result=await Promise.all(Object.entries(iUrls).map(async([k,url])=>{
  try{
   const {raw,seen,hash}=await iFetchUrl(url),rows=k==='lpr'?iLpr(JSON.parse(raw),seen,hash):iList(k,raw,seen,hash);
   return {k,book:iMerge(x.books[k],rows,seen),rows}
  }catch{return {k,error:true}}
 }));
 for(const r of result){
  if(r.error)statuses[r.k]='offline';
  else{x.books[r.k]=r.book;statuses[r.k]='checked'}
 }
 // Only current official industrial-profit item, no arbitrary URL or user input.
 const n=result.find(r=>r.k==='nbs');
 if(n?.error)statuses.detail='offline';
 else{
  const row=n?.rows.find(r=>/^\d{4}年1[—－-]\d{1,2}月份全国规模以上工业企业利润(增长|下降)\d+(?:\.\d+)?%$/.test(r.title));
  if(!row)statuses.detail='not listed';
  else try{
   const {raw,seen,hash}=await iFetchUrl(row.url);
   x.profits=iAddProfit(x.profits,iParseProfit(row,raw,seen,hash));statuses.detail='checked'
  }catch{statuses.detail='offline'}
 }
 x.status=statuses;x.attempt=Date.now();
 return x
}
async function intelJournal(bucket,write){
 if(!bucket)throw Error('storage');
 const item=await bucket.get(iKey),stored=item?await item.json():iCopy(intelSeed);
 iCheckStore(stored);
 const cnItem=await bucket.get(cnKey),entries=cnItem?await cnItem.json():[];
 if(!Array.isArray(entries))throw Error('cn archive');
 let x=stored,now=Date.now(),outcomes=[],scoreState='ready';
 try{outcomes=iReview(stored.profits,stored.forecasts,entries,now)}
 catch{scoreState='blocked'}
 if(write&&now-stored.attempt>=600000){
  x=await iRefresh(stored);now=Date.now();
  // A new decision can only use evidence seen then and an existing verified close.
  if(scoreState==='ready'&&x.status.nbs==='checked'&&x.status.detail==='checked')try{
   const f=iDecision(x.profits,entries,x.forecasts,now);
   if(f){x.forecasts=x.forecasts.concat([f]);outcomes=iReview(x.profits,x.forecasts,entries,now)}
  }catch{scoreState='blocked';x.forecasts=stored.forecasts}
  iCheckStore(x);
  const ok=await bucket.put(iKey,JSON.stringify(x),{onlyIf:item?{etagMatches:item.etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});
  if(!ok)throw Error('retry')
 }
 return {...x,scoreState,outcomes:scoreState==='ready'?outcomes:[]}
}

