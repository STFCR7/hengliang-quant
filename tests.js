assert.equal(base.length,83);assert.ok(base.every(validateRow));
for(let k=0;k<6;k++){
 const c=defaults;
 for(let m of [3,6,9])for(let t=12;t<=83;t++){
  const w=signal(base,t,{...c,months:m},k).w;
  assert.ok(w.every(x=>x>=0)&&sum(w)<=1.0000001);
  assert.deepEqual(w,signal(base.slice(0,t-1),t,{...c,months:m},k).w);
  const plan=roundLots(w,funds.map(x=>x.price),c);
  assert.ok(Math.abs(sum(plan.items.map(o=>o.amount+o.cost))+plan.cash-c.money)<1e-6);
 }
 let r=run(base,c,k);assert.ok(r.dd<=0);assert.ok(r.p>0);
 assert.deepEqual(r.rows.slice(0,28),run(base.slice(0,40),c,k).rows);
 console.log(methods[k][0],...[r.p,r.ret*100,r.dd*100,r.fees,r.n,run(base,{...c,min:10,bp:10},k).ret*100,run(base,c,k,48).ret*100,run(base,c,k,12,83,3).ret*100].map(x=>x.toFixed(2)));
}
assert.ok(Math.abs(run(base,defaults,1).p-9995*(1+change(base.slice(12).map(a=>a[0]))))<1e-7);
assert.equal(run(base,defaults,1).n,1);
assert.equal(run(base.map(row=>unit()),defaults,0).p,9975);
assert.ok(Math.abs(run(base.map(row=>unit()),defaults,4).p-10000)<1e-6);

assert.equal(audit().length,15);
assert.deepEqual(audit().filter(x=>x.flag).map(x=>[x.y,x.i]),[[2024,0],[2024,2]]);
const q=plan(initial(),0,0,base,refPrices);
assert.deepEqual(q.target,[300,100,2000,100,0]);
assert.equal(plan(initial(),1,0,base,refPrices).target[0],2300);
let rolls=windows(base,defaults,0);
assert.deepEqual([rolls.length,rolls.filter(a=>a.r<0).length,rolls.filter(a=>a.r>a.e).length],[60,14,31]);
assert.deepEqual(windows(base.slice(0,54),defaults,0),rolls.slice(0,31));
for(let k of [0,2,3,4])for(let i=0;i<5;i++)for(let t=12;t<83;t++){
 const w=without(base,t,defaults,k,i);assert.equal(w[i],0);assert.ok(sum(w)<=1+1e-8);
}
for(let k=0;k<6;k++){
 const r=run(base,defaults,k);
 assert.ok(run(base,{...defaults,slip:10},k).ret<=r.ret);
 assert.ok(run(base,{...defaults,min:10,bp:10},k).ret<=r.ret);
}
assert.throws(()=>checkLog([{month:'2026-12',r:unit(),source:'test',recorded:'2026-12-20'}],'2026-12-27'));
assert.throws(()=>checkLog([{month:'2027-01'}],'2027-04-01'));
assert.throws(()=>checkLog([{month:'2026-12',source:'x',r:unit()}],'2027-04-01'));
assert.equal(pricesOk([1,1,1,1,0]),false);
assert.equal(pricesOk([1,1,1,1,.1111]),false);
const fixture=Array.from({length:13},(_,i)=>({month:stamp(i+83),recorded:stamp(84+i)+'-02',source:'TEST ONLY',r:unit(),pre:unit(),post:unit(),open:refPrices.slice(),close:refPrices.slice(),ok:unit().map(()=>true)}));
checkLog(fixture,'2028-02-01');
let sim=ledger(fixture);
assert.equal(sim.books[0].rows[0].trades.length,4);assert.equal(sim.books[1].rows[0].trades.length,1);
assert.ok(sim.books[1].rows.slice(1).every(v=>v.trades.length===0));
for(let b of sim.books)for(let row of b.rows){
 assert.ok(row.cash>=0);assert.ok(row.qty.every(x=>x%100===0&&x>=0));
 assert.ok(Math.abs(row.equity+row.slip+row.fees-10000)<.01)
}
assert.deepEqual(sim.books[0].rows.slice(0,4),ledger(fixture.slice(0,5)).books[0].rows);
fixture[1].post[0]=.01;fixture[1].pre[0]=.9;fixture[1].ok[2]=false;
let a=ledger(fixture).books[0].rows[0];
assert.equal(a.qty[2],0);assert.equal(a.income,3);
fixture[1].open[0]=50;
assert.equal(ledger(fixture).books[1].rows[0].qty[0],100);
console.log('PASS rolling, exclusion, audit, budget, dates, orders, fees, timing and dividends');

assert.equal(a.trades.find(z=>z.i===2).reason,'交易受限');
assert.equal(ledger(fixture).books[1].rows[0].trades[0].reason,'现金不足');
assert.throws(()=>checkLog([{...fixture[0],recorded:'2027-02-29'}],'2028-01-01'));
assert.throws(()=>checkLog(fixture.slice(0,2),'2027-01-31'));
assert.throws(()=>checkLog([fixture[0],{...fixture[1],r:[0,0,0,0,NaN]}],'2027-03-01'));
assert.deepEqual(ledger(JSON.parse(JSON.stringify(fixture))),ledger(fixture));
assert.equal(cent(10000-dot(refPrices,q.target)-20),4568.60);
assert.ok(ledger([]).books.every(b=>!b.rows.length&&b.cash===10000));
console.log('PASS skipped orders, immutable period checks, invalid dates, empty ledger and replay');
