// B1: frozen before observing the next return. No spending authority, no execution output.
function blindForecast(h){
 const p=h.slice(-61),r=p.slice(-20).map((x,i)=>x/p[i+40]-1),m=r.reduce((s,v)=>s+v,0)/20;
 const x=[...[5,20,60].map(k=>p[60]/p[60-k]-1),Math.sqrt(r.reduce((s,v)=>s+(v-m)**2,0)*252/19),p[60]/Math.max(...p.slice(-60))-1,r.filter(u=>u < -1e-10).length/20];
 const f=blindFit.fit,z=x.map((v,i)=>(v-f.mean[i])/f.std[i]),peak=Math.max(...z.map(Math.abs)),fallback=peak>4;
 if(p.length!==61||!p.every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(peak))throw Error('features');
 const round=v=>Number(v.toFixed(10));
 const prob=fallback?f.base:round(1/(1+Math.exp(-z.reduce((s,v,i)=>s+v*f.coef[i],f.bias))));
 return [prob,f.base,Number(fallback),round(x[3]),round(peak)]
}
function blindStart(h,day,issued){
 const until=Array.from({length:5}).reduce(d=>d&&adjacent(d),day);
 if(!until||!Number.isSafeInteger(issued)||issued<Date.parse(day+'T15:10:00+08:00')||issued>=Date.parse(adjacent(day)+'T09:15:00+08:00'))throw Error('decision window');
 return {day,issued,until,values:h.map(blindForecast)}
}
function blindInitial(){
 const a=blindStart(cnFit.series,blindFit.cutoff,blindFit.issued);
 if(JSON.stringify(a.values)!==JSON.stringify(blindFit.initial))throw Error('mismatched seed');
 return {version:blindFit.id,active:a,done:[]}
}
function blindStep(state,h,row){
 const pending=state.active;
 if(!pending||row.day<pending.until)return null;
 if(row.day!==pending.until||row.savedAt<=pending.issued)throw Error('wrong settlement');
 const result=h.map((v,i)=>{
  const y=Number(v.at(-1)/v.at(-6)-1< -1e-10),[p,b]=pending.values[i];
  return [y,(p-y)**2,(b-y)**2]
 });
 const done={...pending,result,settled:row.savedAt};
 state.done.push(done);
 const next=Array.from({length:5}).reduce(day=>day&&adjacent(day),row.day);
 state.active=next?blindStart(h,row.day,row.savedAt):null;
 return done
}
function blindSeal(row,current,allowNew){
 if(allowNew&&row.seal===undefined){row.seal=current;return}
 if(JSON.stringify(row.seal)!==JSON.stringify(current))throw Error('forecast or balance changed')
}
