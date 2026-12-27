// Independent cross-check of raw price paths and all base-case ledgers, decimal yuan.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const cn=require('../research/cn.json');
const etfs=[...cn.codes.map((code,i)=>({code,rows:cn.rows.map(([d,o,c])=>[d,o[i],c[i]]),events:cn.events.filter(v=>v[1]===i)})),...require('../research/sector.json')];
const reports=vm.runInNewContext(fs.readFileSync('client/tail-study.js','utf8')+';tailStudy');
const round=x=>Math.round(x*100+1e-7)/100;
const check=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,JSON.stringify([a,b]));
let balances=0,signals=0;
function audit(reps,logs,keys){
 for(const [i,etf] of etfs.entries()){
  const r=reps[i],rows=etf.rows,days=rows.map(v=>v[0]),div=new Map((etf.events||[]).map(x=>[x[0],x]));
  assert.equal(r.code,etf.code);
  let wealth=1,prices=rows.map(([d,o,p],j)=>j?wealth*=(p*(d===etf.split?4:1)+(div.get(d)?.[2]||0))/rows[j-1][2]:1);
  let events=0,hits=0,alerts=0,se=0;
  for(const s of r.signals){
   const j=days.indexOf(s[0]),end=days.indexOf(s[9]);
   assert.ok(cn.rows.findIndex(v=>v[0]===s[0])-cn.rows.findIndex(v=>v[0]===s[1])>=5);
   assert.ok(j>=60&&end>j&&days[j+1].slice(0,7)===days[end].slice(0,7)&&days[end+1].slice(0,7)!==days[end].slice(0,7));
   const ends=prices.slice(0,j+1).filter((_,k)=>days[k].slice(0,7)!==days[k+1].slice(0,7)).slice(-10);
   assert.equal(ends.length,10);check(10*prices[j]/ends.reduce((a,b)=>a+b)-1,s[7]);
   const y=Number(Math.min(...prices.slice(j+1,end+1))<=.9500000001*prices[j]);assert.equal(y,s[8]);
   events+=y;se+=(s[3]-y)**2;alerts+=Number(s[3]>=.35);hits+=Number(s[3]>=.35&&y);signals++
  }
  check(se/r.signals.length,r.quality.score);assert.equal(events,r.quality.events);assert.equal(hits,r.quality.hit);assert.equal(alerts,r.quality.alerts);
  for(const arm of keys){
   const log=logs[i][arm];let q=0,cash=10000,nav=cash,fee=0,slip=0,dd=0,peak=10000,due=0,pay='',ix=0,crossing=false,k=0;
   const start=days.indexOf(r.signals[0][0])+1;
   for(const [l,[d,bal,c,h,owed]] of log.daily.entries()){
    const j=start+l,[day,op,p]=rows[j];assert.equal(day,d);
    let plan=null;
    if(days[j-1].slice(0,7)!==d.slice(0,7)){
     let s=r.signals[k++],w=null;
     assert.equal(s[0],days[j-1]);
     if(arm==='hold'){if(j===start)w=1}
     else if(arm==='trend'){
      const above=s[7]===0?crossing:s[7]>0;
      if(above!==crossing)w=Number(above);crossing=above
     }else w=(arm==='risk'&&s[3]>=.35)||(arm==='simple'&&s[6]>=.25)?.3:.6;
     if(w!==null){
      const prev=rows[j-1][2];plan=Math.floor(nav*w/prev/100+1e-9)*100-q;
      if(!['hold','trend'].includes(arm)&&Math.abs(nav*w-prev*q)<nav*.1-1e-8)plan=0
     }
    }
    if(d===etf.split)q*=4;
    if(div.has(d)){due=round(div.get(d)[2]*q);pay=div.get(d)[3]}
    if(plan!==null){
     let [t,date,w,desired,n,x,f,rem,num]=log.orders[ix++];
     assert.equal(date,d);assert.equal(t,days[j-1]);assert.equal(desired,plan);
     let ref=rows[j-1][2]-(div.get(d)?.[2]||0);
     if((op/ref-1)*Math.sign(plan)>=.099-1e-9)plan=0;
     const exec=(plan>0?Math.ceil(op*1000.1-1e-7):Math.floor(op*999.9+1e-7))/1000;
     const charge=m=>m?round(Math.max(5,Math.abs(m*exec)*.0005)):0;
     while(plan>0&&exec*plan+charge(plan)>cash+1e-6)plan-=100;
     assert.equal(n,plan);assert.equal(n%100===0,true);check(f,charge(plan));check(x,plan?exec:0);
     cash=round(cash-plan*exec-charge(plan));q+=plan;fee+=charge(plan);slip+=Math.abs(plan*(exec-op));check(rem,cash);assert.equal(q,num)
    }
    if(d===pay){cash=round(cash+due);due=0}
    nav=round(cash+due+q*p);peak=Math.max(peak,nav);dd=Math.min(dd,nav/peak-1);
    assert.ok(cash>=0&&q>=0);check(bal/100,nav);check(c/100,cash);check(owed/100,due);assert.equal(q,h);balances++
   }
   const s=r.base[arm];check(s.end,nav);check(s.dd,dd);check(s.fee,fee);check(s.slip,slip);assert.equal(ix,log.orders.length);assert.equal(k,r.signals.length)
  }
 }
}
audit(reports,require('../research/tail-ledger.json'),['risk','fixed','simple','trend','hold']);
console.log('PASS T1',signals,'independent event checks',balances,'daily balances with holdings, split, dividends, timing and costs');
module.exports=audit;
const extra=vm.runInNewContext(fs.readFileSync('client/scenario-study.js','utf8')+';scenarioStudy');
audit(extra,require('../research/scenario-ledger.json'),['risk']);
console.log('PASS T1+T2 total',balances,'balances and',signals,'event labels');
