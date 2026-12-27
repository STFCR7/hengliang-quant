const newsKey='research/etf-notices-20261227.json';
const newsCodes=['510300','510050'];
const newsSeed=()=>newsCodes.map(code=>({
 code,checked:bulletinsSeed[code].seen,history:bulletinsSeed[code].rows.map(([date,id,title])=>({date,id,title,seen:bulletinsSeed[code].seen}))
}));
function noticeMerge(book,raw,now){
 const date=new Date(now+28800000).toISOString().slice(0,10);
 if(now<book.checked||+raw.ErrCode!==0||!Array.isArray(raw.Data)||!raw.Data.length||raw.Data.length>10)throw Error('invalid list');
 const seen=new Set(),added=[];
 for(const a of raw.Data){
  const d=a.PUBLISHDATEDesc;
  if(a.FUNDCODE!==book.code||!/^AN[0-9]{12,24}$/.test(a.ID)||seen.has(a.ID)||typeof a.TITLE!=='string'||!a.TITLE.trim()||a.TITLE.length>300||
     !/^\d{4}-\d\d-\d\d$/.test(d)||new Date(d+'T00:00:00Z').toISOString().slice(0,10)!==d||d>date)throw Error('invalid notice');
  seen.add(a.ID);
  const old=book.history.find(v=>v.id===a.ID);
  if(!old||old.date!==d||old.title!==a.TITLE)added.push({date:d,id:a.ID,title:a.TITLE,seen:now,revised:!!old})
 }
 const gap=!!book.gap||!book.history.some(v=>seen.has(v.id));
 return {code:book.code,checked:now,gap,history:added.concat(book.history)}
}
async function bulletins(bucket,write){
 const item=await bucket.get(newsKey);
 let books=item?await item.json():newsSeed();
 const state=['saved','saved'];
 if(write){
  books=await Promise.all(books.map(async(book,i)=>{
   if(Date.now()-book.checked<600000&&item)return book;
   try{
    const url='https://api.fund.eastmoney.com/f10/JJGG?fundcode='+book.code+'&pageIndex=1&pageSize=10&type=0';
    const raw=JSON.parse(await pull(url)),next=noticeMerge(book,raw,Date.now());state[i]='checked';return next
   }catch{state[i]='offline';return book}
  }));
  if(state.includes('checked')){
   const ok=await bucket.put(newsKey,JSON.stringify(books),{onlyIf:item?{etagMatches:item.etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});
   if(!ok)throw Error('concurrent write')
  }
 }
 return {books,state}
}
