'use strict';
function fourInputs(data,i){
 const h=data[i].bars.map(row=>[row[0],null,null,[row[1]]]);
 return featuresL1(h,60,0)
}
function forwardState(records){
 let cash=10000,q=unit(),pending=unit(),previous,paused='',trades=[],equity=10000;
 const points=[],extra=[],predictions=[],outcomes=[];
 for(const [j,r] of records.entries()){
  verifyRecord(r);
  if(previous&&r.day<=previous.day)throw Error('留档逆序或重复');
  if(previous&&r.day!==previous.next)paused='缺少连续收盘记录';
  if(previous&&r.data.some((a,i)=>Math.abs(a.prev-previous.data[i].price)>.00001))paused='昨收口径改变，需核实分红或拆分';
  if(paused)break;
  if(previous)for(const buy of [false,true])for(let i=0;i<5;i++){
   const delta=pending[i]-q[i];if(!delta||buy!==(delta>0))continue;
   const o=r.data[i].open,p=d1Price(o,buy,rule);
   const n=buy?Math.min(delta,d1Size(o,Math.min(2000,cash)).q):delta;
   const cost=cent(fee(Math.abs(n*p),rule));
   cash=cent(cash-n*p-cost);q[i]+=n;
   need(cash>=0&&q[i]>=0&&q[i]%100===0,'持仓异常');
   trades.push([previous.day,r.day,codes[i],n,p,cost,cash,n===delta?'估算':'开盘超预算'])
  }
  equity=cent(cash+dot(q,r.data.map(a=>a.price)));
  pending=r.data.map((a,i)=>trendD1(a.bars.map(b=>b[1])).pass?(q[i]||d1Size(a.price).q):0);
  if(j%5===0){
   if(j>=5){
    const first=records[j-5],entry=records[j-4],prediction=predictions.at(-1);
    for(let i=0;i<4;i++){
     const buy=d1Size(entry.data[i].open),n=Math.min(d1Size(first.data[i].price).q,buy.q);
     if(!n)continue;
     const sell=d1Price(r.data[i].price,false,rule);
     const y=cent(n*(sell-buy.x)-cent(fee(n*buy.x,rule))-cent(fee(n*sell,rule)));
     extra.push({x:fourInputs(first.data,i),y,end:r.day});
     outcomes.push([first.day,r.day,codes[i],prediction.scores[i],y])
    }
   }
   const weights=extra.length?fitL1(learning.samples.concat(extra)):learning.w;
   predictions.push({day:r.day,scores:[0,1,2,3].map(i=>scoreL1(weights,fourInputs(r.data,i)))})
  }
  const signal=predictions.at(-1);
  const point={day:r.day,cash,equity,qty:q.slice(),target:pending.slice(),signal:signal.day,
   scores:signal.scores.map(v=>Number(v.toFixed(8))),learned:extra.length,
   orders:trades.filter(tr=>tr[1]===r.day),settled:outcomes.filter(a=>a[1]===r.day).map(a=>[a[0],a[2],a[4]])};
  if(r.decision&&JSON.stringify(point)!==JSON.stringify(r.decision))throw Error('历史决策与复算不一致');
  points.push(point);
  previous=r
 }
 return {points,cash,q,pending,paused,equity,previous,trades,predictions,outcomes,extra}
}
