// CN1 has a separate journal. Only provider observations are accepted, no browser quotes or dates.
const cnList=['sh510300','sh510050'],cnKey='research/cn1-20261227.json';
const cnRound=x=>Number(x.toFixed(9));
function cnForecast(history){
 const p=history.slice(-121),r=p.slice(1).map((v,i)=>v/p[i]-1);
 const vols=[5,20,60,120].map(n=>{
  const a=r.slice(-n),mean=a.reduce((x,y)=>x+y,0)/n;
  return Math.sqrt(a.reduce((s,v)=>s+(v-mean)**2,0)*252/(n-1))
 });
 const x=[...vols.map(v=>Math.log(v)),p.at(-1)/Math.max(...p.slice(-60))-1,p.at(-1)/p.at(-21)-1];
 const out=cnRound(Math.exp(x.reduce((s,v,i)=>s+(v-cnFit.mean[i])/cnFit.scale[i]*cnFit.coef[i],cnFit.intercept)));
 if(!Number.isFinite(out)||out<=0)throw Error('features');
 return [out,cnRound(vols[1])]
}
function cnVerify(row,preview=false){
 const m=marketTime(row.savedAt);
 if(!Number.isSafeInteger(row.savedAt)||m.watching||m.date===m.next&&m.m>=555||!m.next||m.close!==row.day||(!preview&&row.day<=cnFit.date))throw Error('date');
 for(const [i,c] of cnList.entries()){
  const a=row.first[i],b=row.second[i];
  for(const v of [a,b]){
   if(v.code!==c||v.time.slice(0,10)!==row.day||!/^T(1[5-9]|2[0-3]):[0-5]\d:[0-5]\d$/.test(v.time.slice(10))||Date.parse(v.time+'+08:00')>row.savedAt+30000)throw Error('quote');
   for(const k of ['prev','price','open'])if(!Number.isFinite(v[k])||v[k]<=0||v[k]>=10000||Math.abs(v[k]*1000-Math.round(v[k]*1000))>.00001||a[k]!==b[k])throw Error('dual')
  }
 }
}
function cnReplay(entries,newest=null){
 const blind=blindInitial();
 let prior=cnFit.date,prices=cnFit.last,history=cnFit.series.map(a=>a.slice()),timeline=[];
 const legs=cnList.map(()=>['model','fixed','hold','naive'].map(method=>({method,cash:1000000,q:0,nav:1000000,fees:0,pending:null,started:false})));
 let reason=null;
 for(const row of entries){
  cnVerify(row);
  if(row.day!==adjacent(prior)){reason='gap';break}
  if(row.first.some((a,i)=>a.prev!==prices[i])){reason='action';break}
  const next=adjacent(row.day),monthEnd=row.day.slice(0,7)!==next.slice(0,7);
  let output=[];
  for(let i=0;i<2;i++){
   const a=row.first[i],price=Math.round(a.price*1000),op=Math.round(a.open*1000),prev=Math.round(a.prev*1000);
   history[i].push(history[i].at(-1)*a.price/a.prev);
   const forecast=monthEnd?cnForecast(history[i]):null;
   const accounts=legs[i].map(b=>{
    const plan=b.pending;let fill=null;b.pending=null;
    if(plan!==null){
     let n=plan;
     if((op-prev)*Math.sign(n)*1000>=prev*99)n=0;
     const px=op+Math.sign(n)*Math.ceil(op/10000),fee=q=>q?Math.max(500,Math.round(Math.abs(q*px/10)*.0005)):0;
     while(n>0&&n*px/10+fee(n)>b.cash)n-=100;
     b.cash-=n*px/10+fee(n);b.fees+=fee(n);b.q+=n;
     fill={plan,n,px:n?px:0,fee:fee(n)}
    }
    b.nav=b.cash+b.q*price/10;
    if(b.q<0||b.q%100||!Number.isSafeInteger(b.cash)||b.cash<0)throw Error('balance');
    if(monthEnd&&(b.method!=='hold'||!b.started)){
     const w=b.method==='hold'?1:b.method==='fixed'?.6:Math.min(.8,.1/forecast[b.method==='naive'?1:0]);
     b.pending=Math.abs(b.nav*w-b.q*price/10)<b.nav*.1-1e-7?0:100*Math.floor(b.nav*w/(10*price)+1e-9)-b.q;
     b.started=true
    }
    return {...b,fill}
   });
   output.push({forecast,accounts})
  }
  const event=blindStep(blind,history,row);
  blindSeal(row,{version:blind.version,day:row.day,savedAt:row.savedAt,output,event,active:blind.active},row===newest);
  timeline.push({day:row.day,next,output});prices=row.first.map(v=>v.price);prior=row.day
 }
 return {reason,timeline,last:prior,blind}
}
async function cnClose(day){
 const [t,s]=await Promise.all([pull('https://qt.gtimg.cn/q='+cnList.join(',')),pull('https://hq.sinajs.cn/list='+cnList.join(','))]);
 return {day,savedAt:Date.now(),first:cnList.map(c=>getTencentFields(t,{},c)),second:parseSina(s,cnList)}
}
async function cnJournal(bucket,write){
 const item=await bucket.get(cnKey),entries=item?await item.json():[];
 let ledger=cnReplay(entries),state='read',m=marketTime();
 if(!write&&m.close===cnFit.date&&!m.watching&&entries.length===0){
  try{
   const seed=await cnClose(m.close);cnVerify(seed,true);
   if(seed.first.every((v,i)=>v.price===cnFit.last[i]&&v.open===cnFit.open[i]))return {state:'verified',ledger,entries,seed};
  }catch{}
  return {state:'dual',ledger,entries}
 }
 if(ledger.reason)state=ledger.reason;
 else if(write&&m.close>ledger.last&&m.next&&!m.watching&&!(m.date===m.next&&m.m>=555)){
  if(m.close!==adjacent(ledger.last))state='gap';
  else{
   let row;
   try{
    row=await cnClose(m.close);
    cnVerify(row)
   }catch{return {state:'dual',ledger,entries}}
   entries.push(row);ledger=cnReplay(entries,row);
   const ok=await bucket.put(cnKey,JSON.stringify(entries),{onlyIf:item?{etagMatches:item.etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});
   if(!ok)throw Error('retry');
   state=ledger.reason||'recorded'
  }
 }
 return {state,ledger,entries}
}
