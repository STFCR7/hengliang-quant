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
