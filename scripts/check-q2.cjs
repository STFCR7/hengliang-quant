// Independent cash-flow reconciliation in integer fen, with a separate inference path.
const assert=require('node:assert/strict'),fs=require('node:fs');
const read=k=>fs.readFileSync(k,'utf8');
const Q=new Function(read('client/q2-study.js')+';return qStudy')();
const weights=require('../research/q2-weights.json'),books=require('../client/q2-log.json');
const {qScore,qTarget}=new Function('qFit',read('worker/qforward.js')+';return {qScore,qTarget}')(weights);
const cents=p=>Math.round(p*100+1e-6);
assert.deepEqual(qScore(weights.history).mix,Q[0].snapshot.mix);
for(const [j,group] of Q.entries()){
 const m=require('../research/'+(j?'transfer':'market')+'.json'),days=m.rows.map(r=>r[0]);
 for(const [day,v] of Object.entries(group.signals)){
  const t=days.indexOf(day),a=days.indexOf(v.trainEnd);
  assert.equal(v.signal,days[t-1]);assert.ok(a>=0&&a<=t-6)
 }
 for(const [key,book] of Object.entries(books[j])){
  const trades=book.orders.slice(),q=[0,0,0,0],due={};
  let cash=1000000,peak=cash,dd=0,fees=0,rows=0;
  for(const [d,o,c] of m.rows){
   if(d<book.daily[0][0])continue;
   if(m.splits[d]){const [i,v]=m.splits[d];if(i<4)q[i]=Math.ceil(q[i]*v)}
   for(const [ex,i,v,pay] of m.events)if(d===ex&&i<4)due[pay]=cents(v*q[i]);
   while(trades.length&&trades[0][1]===d){
    const [sig,,code,intended,n,p,f,balance]=trades.shift(),i=m.codes.indexOf(code);
    assert.equal(days[days.indexOf(d)-1],sig);assert.ok(i>=0&&i<4&&n%100===0);
    const ticks=Math.round(o[i]*1000);
    assert.equal(p,(ticks+Math.sign(intended)*Math.ceil(ticks/10000))/1000);
    assert.equal(cents(f),n===0?0:Math.max(500,cents(Math.abs(n*p)*.0005)));
    cash-=cents(n*p)+cents(f);fees+=cents(f);q[i]+=n;
    assert.equal(cash,cents(balance));assert.ok(q[i]>=0&&cash>=0)
   }
   cash+=due[d]||0;delete due[d];
   const nav=cash+Object.values(due).reduce((a,b)=>a+b,0)+cents(q.reduce((s,n,k)=>s+n*c[k],0));
   peak=Math.max(nav,peak);dd=Math.min(dd,nav/peak-1);
   assert.deepEqual([d,nav/100,cash/100,...q],book.daily[rows++])
  }
  assert.equal(trades.length,0);assert.equal(rows,book.daily.length);
  assert.equal(fees,cents(group.base[key].fees));assert.ok(Math.abs(dd-group.base[key].dd)<1e-7);
  for(const [date,w] of book.rebalance){
   const signal=Object.values(group.signals).find(x=>x.signal===date);
   if(key!=='index')assert.deepEqual(w,qTarget(signal[key]))
  }
 }
 console.log('PASS',group.codes,group.passes,'daily balances',books[j].mix.daily.length*6)
}
assert.deepEqual(Q.map(s=>s.passes),[[false,true,false,true,true],[true,true,true,true,true]]);
console.log('PASS frozen forest + ridge inference and all allocation choices')
