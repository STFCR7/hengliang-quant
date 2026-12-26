"use strict";
const base=funds[0].values.map((_,i)=>funds.map(f=>f.values[i]));
const methods=[
 ['融合组合','三种规则各占三分之一，先合并目标权重，再计算交易成本。'],
 ['沪深300','单独持有工银沪深300ETF，作为股票市场对照。'],
 ['五类等权','每次调仓都给五只基金各分配 20%，用来判断复杂规则是否值得。'],
 ['低波加权','过去窗口内月度波动越小，分配越多。波动下限 0.5%，单只上限 40%。'],
 ['趋势轮动','按过去窗口累计涨幅排序，前两名各占一半。涨幅不为正的席位保留现金。'],
 ['红利低波','持有嘉实沪深300红利低波动ETF，观察红利风格的表现。']
];
const defaults={money:10000,months:6,step:3,bp:5,min:5};
const sum=a=>a.reduce((x,y)=>x+y,0),unit=()=>funds.map(()=>0);
const stamp=i=>(2020+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0');
const change=a=>a.reduce((x,y)=>x*(1+y/100),1)-1;
function sigma(a){let avg=sum(a)/a.length;return Math.sqrt(sum(a.map(x=>(x-avg)**2))/(a.length-1))}
function signal(data,t,c,k){
 // Only observations through t-2. Month t-1 is deliberately left untouched.
 if(t<c.months+1||t>data.length+1)throw Error('历史月份不足');
 const hist=data.slice(t-c.months-1,t-1),r=funds.map((f,i)=>hist.map(row=>row[i]));
 const momentum=r.map(change),vol=r.map(sigma),trend=unit();
 momentum.map((x,i)=>({x,i})).sort((a,b)=>b.x-a.x||a.i-b.i).slice(0,2).forEach(({x,i})=>{if(x>0)trend[i]=.5});
 let v=vol.map(z=>1/Math.max(z,.5)),low=unit();
 let left=1;
 while(left>1e-10){
  let z=sum(v),j=v.findIndex(a=>a*left/z>.4+1e-12);
  if(j<0){v.forEach((a,i)=>low[i]+=left*a/z);break}
  low[j]=.4;v[j]=0;left-=.4;
 }
 const eq=unit().map(()=>.2),blend=eq.map((a,i)=>(a+low[i]+trend[i])/3);
 return {w:[blend,[1,0,0,0,0],eq,low,trend,[0,0,1,0,0]][k],trend,low,vol,momentum};
}
function fee(x,c){return x<1e-7?0:Math.max(c.min,x*c.bp/10000)}
function run(data,c,k,start=12,end=data.length,omit=-1){
 let a=unit(),cash=c.money,p=c.money,peak=p,dd=0,fees=0,n=0,traded=0,trough=null,top=null,high=null,rows=[],orders=[];
 for(let t=start;t<end;t++){
  let cost=0,turn=0,old=p;
  if(t===start||t%c.step===0){
   const s=signal(data,t,c,k),w=s.w.slice();if(omit>=0)w[omit]=0;
   const trades=w.map((v,i)=>Math.abs(p*v-a[i]));
   turn=sum(trades);cost=sum(trades.map(v=>fee(v,c)));
   if(cost>=p)throw Error('费用超出可用资产，请调整参数');
   if(turn>1e-7){
    orders.push({t,cost,turn,w});traded+=turn;fees+=cost;n+=trades.filter(v=>v>=1e-7).length;
    a=w.map(v=>v*(p-cost));cash=Math.max(0,p-cost-sum(a));
   }
  }
  a=a.map((v,i)=>v*(1+data[t][i]/100));p=sum(a)+cash;
  if(p>peak){peak=p;high=t}
  const d=p/peak-1;
  if(d<dd){dd=d;trough=t;top=high}
  rows.push({t,p,d,ret:p/old-1,cost,turn,weights:a.map(v=>v/p)});
 }
 const returns=rows.map(r=>r.ret),months=end-start;
 return {k,p,dd,top,trough,fees,n,traded,rows,orders,ret:p/c.money-1,annual:Math.pow(p/c.money,12/months)-1,vol:sigma(returns)*Math.sqrt(12),win:returns.filter(x=>x>0).length/months,worst:Math.min(...returns),best:Math.max(...returns)};
}
function roundLots(w,prices,c){
 let items=w.map((v,i)=>{
  let budget=v*c.money,x=prices[i],lots=Math.floor(budget/(100*x*(1+c.bp/10000))+1e-10);
  lots=Math.max(0,Math.min(lots,Math.floor((budget-c.min)/(100*x)+1e-10)));
  let qty=lots*100,amount=qty*x,cost=fee(amount,c);return {qty,amount,cost,budget};
 });
 return {items,cash:Math.max(0,c.money-sum(items.map(o=>o.amount+o.cost))),cost:sum(items.map(o=>o.cost))};
}
function validateRow(row){
 return Array.isArray(row)&&row.length===5&&row.every(x=>typeof x==='number'&&isFinite(x)&&x>-100&&x<=300);
}
function account(rec){
 let cash=rec.plan.cash,spent=rec.plan.items.map(o=>o.amount),values=spent.slice(),peak=rec.c.money,dd=0,bench=rec.c.money-fee(rec.c.money,rec.c),track=[];
 rec.logs.forEach(log=>{
  values=values.map((v,i)=>v*(1+log.r[i]/100));bench*=1+log.r[0]/100;
  const p=sum(values)+cash;peak=Math.max(peak,p);dd=Math.min(dd,p/peak-1);track.push({p,bench,t:log.t});
 });
 return {cash,values,bench,dd,p:sum(values)+cash,track};
}
