// One server-generated public evidence file. No imported records and no client-selected dates.
const journalKey='research/d1-20261227.json';
async function journal(bucket,write){
 if(!bucket)throw Error('storage');
 const old=await bucket.get(journalKey),records=old?await old.json():[];
 let state='read';
 if(write){
  const {data,cross,second}=await feed(),m=verifyFeed(data),last=records.at(-1);
  if(m.watching||(m.date===m.next&&m.m>=555))state='wait';
  else if(last&&last.day===m.close)state='exists';
  else if(!cross)state='single';
  else{
   if(last&&last.day>m.close)throw Error('clock');
   if(!data.every(x=>Number.isFinite(x.open)&&x.open>0&&x.open<10000))throw Error('open');
   const savedAt=Date.now();
   if(verifyFeed(data,savedAt).close!==m.close)throw Error('clock');
   const record={day:m.close,next:m.next,savedAt,data,second,version:'D1-L1-v1'};
   verifyRecord(record);
   records.push(record);
   const paper=computePaper(records);
   if(paper.paused)record.hold=paper.paused;
   else record.decision=paper.points.at(-1);
   try{record.q2=qRecord(records)}catch{record.q2={hold:'evaluation'}}
   const ok=await bucket.put(journalKey,JSON.stringify(records),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});
   if(!ok)throw Error('retry');
   state='recorded'
  }
 }
 return {state,count:records.length,last:records.at(-1)?.day,hold:records.at(-1)?.hold||null,records}
}
