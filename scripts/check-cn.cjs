const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const raw=require('../research/cn.json'),books=require('../client/cn-log.json');
const study=vm.runInNewContext(fs.readFileSync('client/cn-study.js','utf8')+';cnStudy');
const names=['model','fixed','hold','naive','low','high'], dates=raw.rows.map(r=>r[0]);
const close=(a,b,tol=.00001)=>assert.ok(Math.abs(a-b)<tol,JSON.stringify([a,b]));
const cents=x=>Math.round(x*100+1e-7)/100;
let checked=0;
for(let i=0;i<2;i++){
 const r=study[i],events=raw.events.filter(a=>a[1]===i);
 const div=new Map(events.map(a=>[a[0],a]));
 const ret=raw.rows.map(([d,o,p],j)=>j?(p[i]+(div.get(d)?.[2]||0))/raw.rows[j-1][2][i]-1:0);
 function vol(a){let m=a.reduce((x,y)=>x+y)/a.length;return Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)*252/(a.length-1))}
 assert.equal(r.signals.length,144);assert.equal(r.roll.length,132);
 for(const [d,t,n,p,v,y] of r.signals){
  let j=dates.indexOf(d);
  assert.ok(j-dates.indexOf(t)>=5);assert.equal(dates.indexOf(t),140+5*(n-1));
  close(v,vol(ret.slice(j-19,j+1)),1e-8);
  if(j+20<dates.length)close(y,vol(ret.slice(j+1,j+21)),1e-8);else assert.equal(y,null);
  assert.ok(p>0);
 }
 for(const name of names){
  const {daily,log}=books[i][name],s=r.base[name];
  assert.equal(daily.length,dates.length-dates.indexOf('2015-01-05'));
  assert.equal(log.length,name==='hold'?1:144);
  let cash=10000,q=0,peak=cash,dd=0,fees=0,slip=0,orders=0,n=0,last=10000,due=0,pay='';
  for(const [d,bal,c,h,recv] of daily){
   let j=dates.indexOf(d),[day,op,p]=raw.rows[j],yday=dates[j-1],prev=raw.rows[j-1][2][i];
   if(div.has(d)){let ev=div.get(d);due=cents(ev[2]*q);pay=ev[3]}
   if(d.slice(0,7)!==yday.slice(0,7)&&(name!=='hold'||!n)){
    let [signal,at,w,plan,done,px,fee,balance,count]=log[n],u=r.signals[n++];
    assert.equal(signal,yday);assert.equal(at,d);assert.equal(u[0],signal);
    let weight=name==='hold'?1:name==='fixed'?.6:Math.min(.8,(name==='high'?.12:name==='low'?.08:.10)/u[name==='naive'?4:3]);
    close(w,weight);
    let amount=Math.abs(last*weight-q*prev)+1e-8<last*.1?0:100*Math.floor(last*weight/prev/100+1e-9)-q;
    assert.equal(amount,plan);
    let ref=prev-(div.get(d)?.[2]||0);
    if((op[i]/ref-1)*Math.sign(amount)>=.099-1e-10)amount=0;
    let price=(amount>0?Math.ceil(op[i]*1000.1-1e-8):Math.floor(op[i]*999.9+1e-8))/1000;
    const comm=v=>v?cents(Math.max(5,Math.abs(v*price)*.0005)):0;
    while(amount>0&&amount*price+comm(amount)>cash+.00001)amount-=100;
    assert.equal(amount,done);close(comm(amount),fee/100);close(amount?price:0,px/1000);
    fees+=comm(amount);slip+=Math.abs((price-op[i])*amount);orders+=Number(amount!==0);
    cash=cents(cash-price*amount-comm(amount));q+=amount;
    assert.ok(q>=0&&q%100===0&&cash>=0);close(cash,balance/100);assert.equal(count,q)
   }
   if(pay===d){cash=cents(cash+due);due=0}
   last=cents(cash+q*p[i]+due);peak=Math.max(peak,last);dd=Math.min(dd,last/peak-1);
   close(last,bal/100);close(cash,c/100);close(due,recv/100);assert.equal(h,q);checked++
  }
  assert.equal(n,log.length);close(last,s.end);close(dd,s.dd);close(fees,s.fee);close(slip,s.slip);assert.equal(orders,s.orders)
 }
}
console.log('PASS CN1 independent replay',checked,'daily balances, 288 signals, labels, plans, cash, fees, slippage, dividend settlement, holdings, drawdowns');
