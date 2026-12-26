'use strict';
// Daily D1 is a separate research experiment. Never mutate the frozen monthly ledger.
function trendD1(values){
 const p=values.at(-1),avg=n=>sum(values.slice(-n))/n,fast=avg(20),slow=avg(60);
 const d20=p/values.at(-21)-1,d60=p/values.at(-61)-1;
 // Strict comparisons, stable when an adjustment shifts all closes by the same amount.
 const pass=p-fast>1e-8&&fast-slow>1e-8&&p>values.at(-21)&&p>values.at(-61);
 return {p,fast,slow,d20,d60,pass}
}
function d1Price(p,buy,cfg){
 const n=Math.round(p*1000)*(10000+(buy?1:-1)*cfg.slip)/10000;
 return (buy?Math.ceil(n):Math.floor(n))/1000
}
function d1Size(p,budget=2000,cfg=rule){
 const x=d1Price(p,true,cfg),q=roundLots([1],[x],{...cfg,money:budget}).items[0].qty;
 return {q,x,total:cent(q*x+cent(fee(q*x,cfg)))}
}
// Entitlements use previous close holdings. Cash becomes spendable after payment-day close.
// The bond ETF costs more than the maximum budget throughout. Stop if ever held.
const eventsD1={'2026-01-16':[1,.062,'2026-01-21'],'2026-07-15':[1,.149,'2026-07-20'],'2026-12-14':[2,.0607,'2026-12-17']};
function replayD1(mode='trend',cfg=rule,history=dailyHistory,from='2026-01-01'){
 const start=history.findIndex(r=>r[0]>=from),b=initial(),orders=[],due={};
 need(start>=61,'预热不足');
 for(let j=start;j<history.length;j++){
  const [day,open,close]=history[j],prior=history[j-1][2];
  need(!b.q[4],'缺少国债分配数据');
  if(eventsD1[day]){
   const [i,v,pay]=eventsD1[day];due[pay]=cent(b.q[i]*v)
  }
  const eligible=funds.map((_,i)=>mode==='trend'?trendD1(history.slice(j-61,j).map(r=>r[3][i])).pass:mode==='equal'||i===0);
  const budget=mode==='hs'?10000:2000;
  for(const buy of [false,true])for(let i=0;i<5;i++){
   if(buy!==eligible[i]||buy===Boolean(b.q[i])||(mode!=='trend'&&j!==start))continue;
   const x=d1Price(open[i],buy,cfg);
   const q=buy?Math.min(d1Size(prior[i],budget,cfg).q,d1Size(open[i],Math.min(budget,b.cash),cfg).q):-b.q[i];
   if(!q)continue;
   const charge=cent(fee(Math.abs(q*x),cfg));
   b.cash=cent(b.cash-q*x-charge);b.fees=cent(b.fees+charge);b.q[i]+=q;
   need(b.cash>=0&&b.q[i]>=0&&q%100===0&&!b.q[4],'现金或份额异常');
   orders.push([history[j-1][0],day,funds[i].code,q,x,charge,b.cash])
  }
  b.cash=cent(b.cash+(due[day]||0));delete due[day];
  const value=cent(b.cash+dot(b.q,close)+sum(Object.values(due)));
  b.peak=Math.max(b.peak,value);b.dd=Math.min(b.dd,value/b.peak-1);
  b.rows.push([day,value,b.cash,...b.q])
 }
 return {ret:b.rows.at(-1)[1]/10000-1,dd:b.dd,fees:b.fees,orders,rows:b.rows}
}
const trials=[replayD1(),replayD1('equal'),replayD1('hs'),replayD1('trend',{...rule,min:10,bp:10,slip:2})];
