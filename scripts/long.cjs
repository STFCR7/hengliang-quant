// Fixed, reproducible offline comparison using only the frozen research snapshot.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {codes,rows:h,splits,events}=require('../research/market.json');
const source=['data','engine','model','history','daily','learning'].map(n=>fs.readFileSync('client/'+n+'.js','utf8')).join('\n');
const {cent,rule,fee,d1Price,d1Size,trendD1,featuresL1,fitL1,scoreL1}=new Function(source+'\nreturn {cent,rule,fee,d1Price,d1Size,trendD1,featuresL1,fitL1,scoreL1}')();
assert.equal(h.length,1715);
const start=h.findIndex(a=>a[0]>='2020-04-01'),ids=[0,1,2,3,4];
const ev=Object.fromEntries(events.map(([d,i,v,p])=>[d,{i,v,p}]));
assert.equal(Object.keys(ev).length,events.length);
const adjust=(d,i,p)=>splits[d]?.[0]===i?p/splits[d][1]:ev[d]?.i===i?p-ev[d].v:p;
const convert=(d,i,q)=>splits[d]?.[0]===i?Math.ceil(q*splits[d][1]):q;
const prior=(j,i)=>Math.round(adjust(h[j][0],i,h[j-1][2][i])*1000)/1000;
const strong=(j,i,buy)=>(h[j][1][i]/prior(j,i)-1)*(buy?1:-1)>=.099;
function factors(rows){
 const history=ids.map(()=>[]),signals=[];
 for(const [d,,close] of rows){
  signals.push(ids.map(i=>{
   const p=history[i];
   if(splits[d]||ev[d])for(let k=0;k<p.length;k++)p[k]=adjust(d,i,p[k]);
   p.push(close[i]);if(p.length>61)p.shift();
   if(p.length<61)return null;
   const bars=p.map(v=>[null,null,null,[v]]);
   return {pass:trendD1(p).pass,x:featuresL1(bars,60,0)}
  }))
 }
 return signals
}
const signals=factors(h);
assert.deepEqual(signals.slice(0,810),factors(h.slice(0,810)));
const params=[['daily',rule],['monthly',rule],['equal',rule],['hs',rule],['daily',{...rule,min:10,slip:2,bp:10}]];
function replay(mode,cfg,first=start,end=h.length,skip=-1){
 let cash=10000,peak=cash,dd=0,fees=0,count=0,rejected=0,div=0,slip=0,exposure=0;
 const q=ids.map(()=>0),due={},values=[],trades=[];
 for(let j=first;j<end;j++){
  const [d,o,c]=h[j],pd=h[j-1][0],budget=mode==='hs'?10000:2000;
  if(splits[d]){const [i]=splits[d];q[i]=convert(d,i,q[i])}
  if(ev[d]){
   const {i,v,p}=ev[d],amount=cent(v*q[i]);
   due[p]=cent((due[p]||0)+amount);div=cent(div+amount)
  }
  if(j===first||mode==='daily'||(mode==='monthly'&&pd.slice(0,7)!==d.slice(0,7))){
   for(const buy of [false,true])for(const i of ids){
    const eligible=mode==='hs'?i===0:mode==='equal'||signals[j-1][i].pass;
    if(skip===i||buy!==eligible||Boolean(q[i])===buy)continue;
    const proposed=buy?d1Size(prior(j,i),budget,cfg).q:-q[i];
    if(!proposed)continue;
    if(strong(j,i,buy)){rejected++;continue}
    const n=buy?Math.min(proposed,d1Size(o[i],Math.min(budget,cash),cfg).q):proposed;
    if(!n){rejected++;continue}
    const price=d1Price(o[i],buy,cfg),charge=cent(fee(Math.abs(n*price),cfg));
    cash=cent(cash-n*price-charge);q[i]+=n;count++;fees=cent(fees+charge);
    slip=cent(slip+Math.abs(n*(o[i]-price)));
    trades.push([pd,d,codes[i],n,price,charge,cash]);
    assert.ok(cash>=0&&q[i]>=0&&(!buy||n%100===0)&&!q[4]&&pd<d)
   }
  }
  cash=cent(cash+(due[d]||0));delete due[d];
  const held=q.reduce((a,n,i)=>a+n*c[i],0),value=cent(cash+held+Object.values(due).reduce((a,b)=>a+b,0));
  assert.ok(value>0);
  exposure+=held/value;peak=Math.max(peak,value);dd=Math.min(dd,value/peak-1);
  values.push(value)
 }
 return {end:values.at(-1),dd,fees,count,rejected,div,slip,exposure:exposure/values.length,values,trades}
}
const summary=({trades,values,...s})=>s;
const sets=params.map(x=>replay(...x)),metric=sets.map(summary);
for(let i=0;i<5;i++)assert.deepEqual(sets[i].values.slice(0,730),replay(...params[i],start,start+730).values);
const months=h.map(([d],i)=>i>=start&&d.slice(0,7)!==h[i-1][0].slice(0,7)?i:null).filter(i=>i!==null);
const rolling=months.slice(0,-12).map((j,i)=>[h[j][0],h[months[i+12]-1][0],...params.map(x=>replay(...x,j,months[i+12]).end)]);
const byYear=months.filter(j=>j===start||h[j][0].slice(5,7)==='01').map(j=>{
 let e=h.findIndex(([d])=>d.slice(0,4)>h[j][0].slice(0,4));if(e<0)e=h.length;
 return [h[j][0],h[e-1][0],...params.map(x=>summary(replay(...x,j,e)))]
});
const removal=ids.map(i=>replay(...params[0],start,h.length,i).end);
function learn(){
 const samples=[],output=[];
 for(let t=start-1;t+5<h.length;t+=5){
  const w=samples.length>=96?fitL1(samples):null;
  const batch=[];
  for(let i=0;i<4;i++){
   const x=signals[t][i].x,s=w?scoreL1(w,x):0;
   const j=t+1,o=h[j][1][i],fill=d1Size(o),n=Math.min(fill.q,d1Size(prior(j,i)).q);
   if(!n||strong(j,i,true))continue;
   let qty=n,div=0;
   for(let k=j+1;k<=t+5;k++){
    const d=h[k][0];qty=convert(d,i,qty);if(ev[d]?.i===i)div+=cent(qty*ev[d].v)
   }
   const px=d1Price(h[t+5][2][i],false,rule);
   const gain=cent(div+qty*px-n*fill.x-cent(fee(qty*px,rule))-cent(fee(n*fill.x,rule)));
   if(w){
    const votes=+(s>=.5)+ +(x[2]>0&&x[3]>0&&x[4]>0&&x[5]>0)+ +(x[1]<0&&x[3]>0);
    assert.ok(samples.at(-1).end<=h[t][0]);
    output.push([h[t][0],h[t+5][0],codes[i],s,+(votes>=2),gain])
   }
   batch.push({x,y:gain,end:h[t+5][0]})
  }
  samples.push(...batch)
 }
 return {out:output,first:output[0][0],last:output.at(-1)[1],summary:[a=>a[3]>=.5,a=>a[4],()=>true].map(fn=>{
  const x=output.filter(fn);return [x.length,x.filter(r=>r[5]>0).length,cent(x.reduce((v,r)=>v+r[5],0))]
 })}
}
const {out,...l1}=learn();
const dates=h.slice(start).map(a=>a[0]),daily=dates.map((d,i)=>[d,...sets.map(s=>s.values[i])]);
const study={metric,byYear,rolling,removal,l1,dates:[dates[0],dates.at(-1)],days:dates.length,plot:daily.filter((_,i)=>i%5===0||i===daily.length-1)};
const write=(name,obj)=>fs.writeFileSync('client/'+name,JSON.stringify(obj)+'\n');
write('paths.json',{daily,trades:sets.map(r=>r.trades),out});
fs.writeFileSync('client/study.js','const study='+JSON.stringify(study)+';\n');
console.table(metric);console.log(l1,removal,rolling.length,params.map((_,i)=>rolling.filter(r=>r[i+2]<10000).length));

