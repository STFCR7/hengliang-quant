
'use strict';
const refPrices=[4.197,6.365,1.371,7.738,134.652];
const refLinks=funds.map((f,i)=>f.url.replace('monthly-change',['net-values','announcement?type=fs','monthly-change','shares','announcement?type=other'][i]));
const rule=Object.freeze({money:10000,bp:5,min:5,months:6,step:3,slip:1});
const days=[['01-04','01-29'],['02-01','02-26'],['03-01','03-31'],['04-01','04-30'],['05-06','05-31'],['06-01','06-30'],['07-01','07-30'],['08-02','08-31'],['09-01','09-30'],['10-08','10-29'],['11-01','11-30'],['12-01','12-31']].map(a=>a.map(s=>'2027-'+s));
const ms=s=>(Number(s.slice(0,4))-2020)*12+Number(s.slice(5,7))-1;
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
const cent=n=>Math.round((n+1e-8)*100)/100;
const dot=(a,b)=>sum(a.map((x,i)=>x*b[i]));
function need(ok,text){if(!ok)throw Error(text)}
function pricesOk(arr){return Array.isArray(arr)&&arr.length===5&&arr.every(p=>Number.isFinite(p)&&p>=.001&&p<10000&&Math.abs(p*1000-Math.round(p*1000))<1e-7)}
function audit(){
 return funds.flatMap((f,i)=>navAnnual[i].map((reported,y)=>{
  const a=f.values.slice(36+y*12,48+y*12),raw=100*change(a);
  const bound=[-1,1].map(d=>100*change(a.map(x=>x+d*.005)));
  return {i,y:y+2023,raw,reported,diff:raw-reported,flag:reported<bound[0]-.005||reported>bound[1]+.005};
 }))
}
function windows(data,c,k,from=12,n=12){
 let arr=[];
 for(let p=from;p<=data.length-n;p++){
  const [a,b,e]=[k,1,2].map(z=>run(data,c,z,p,p+n));
  arr.push({t:p,r:a.ret,d:a.dd,b:b.ret,e:e.ret})
 }
 return arr
}
// Pure removal from the investible set, including reranking. Never reallocate a missing fixed holding.
function without(data,t,c,k,omit){
 const {momentum,vol}=signal(data,t,c,k),ids=unit().map((_,i)=>i).filter(i=>i!==omit);
 const eq=unit(),trend=unit(),low=unit();
 ids.forEach(i=>eq[i]=1/ids.length);
 ids.slice().sort((a,b)=>momentum[b]-momentum[a]||a-b).slice(0,2).forEach(i=>trend[i]=momentum[i]>0?.5:0);
 let l=0,h=Math.max(...vol,.5);
 for(let a=0;a<64;a++){
  const mid=(l+h)/2;
  if(sum(ids.map(i=>Math.min(.4,mid/Math.max(.5,vol[i]))))<1)l=mid;else h=mid
 }
 ids.forEach(i=>low[i]=Math.min(.4,l/Math.max(.5,vol[i])));
 return [eq.map((x,i)=>(x+low[i]+trend[i])/3),[1,0,0,0,0],eq,low,trend,[0,0,1,0,0]][k]
}
function initial(){return {cash:rule.money,q:unit(),peak:rule.money,dd:0,fees:0,slip:0,rows:[]}}
function plan(book,k,j,data,prior){
 const t=84+j;
 if(j%3!==0||(j>0&&(k===1||k===5)))return null;
 const cap=cent(book.cash+dot(book.q,prior)),w=signal(data,t,rule,k).w;
 const target=roundLots(w,prior,{...rule,money:cap}).items.map(x=>x.qty);
 return {w,cap,target}
}
// Orders are fixed from earlier prices, never enlarged with the opening print.
function advance(b,k,j,data,prior,line){
 const goal=plan(b,k,j,data,prior),trades=[],old=b.q.slice();
 if(goal)for(const side of [-1,1])for(let i=0;i<5;i++){
  const intended=goal.target[i]-b.q[i];if(side*intended<=0)continue;
  const quote=line.open[i],exec=side===1?Math.ceil(quote*1000*(1+rule.slip/10000))/1000:Math.floor(quote*1000*(1-rule.slip/10000))/1000;
  let qty=Math.abs(intended),gross=cent(qty*exec),cost=cent(fee(gross,rule));
  if(side===1&&cent(gross+cost)>b.cash){
   const available=roundLots([1], [exec],{...rule,money:b.cash}).items[0].qty;
   qty=Math.min(available,qty);gross=cent(qty*exec);cost=cent(fee(gross,rule))
  }
  if(!line.ok[i]||exec<=0||(side<0&&gross<=cost)){qty=0;gross=cost=0}
  const slip=cent(Math.abs(quote-exec)*qty);
  b.cash=cent(b.cash-side*gross-cost);b.q[i]+=side*qty;
  b.fees=cent(b.fees+cost);b.slip=cent(b.slip+slip);
  need(b.cash>=0&&b.q[i]>=0&&b.q[i]%100===0,'账户余额或持仓异常');
  const reason=!line.ok[i]?'交易受限':exec<=0?'价格无效':side<0&&qty===0?'卖出费用过高':qty<Math.abs(intended)?'现金不足':'按计划估算';
  trades.push({i,intended,qty:side*qty,exec,cost,slip,balance:b.cash,reason})
 }
 const income=cent(dot(old,line.pre)+dot(b.q,line.post));
 b.cash=cent(b.cash+income);
 const equity=cent(b.cash+dot(b.q,line.close));
 b.peak=Math.max(equity,b.peak);b.dd=Math.min(b.dd,equity/b.peak-1);
 b.rows.push({date:days[j][1],equity,cash:b.cash,income,qty:b.q.slice(),fees:b.fees,slip:b.slip,dd:b.dd,trades,goal});
}
function ledger(entries){
 const books=methods.map(()=>initial()),data=base.slice();
 let prior=refPrices;
 entries.forEach((line,p)=>{
  if(p>0){books.forEach((book,k)=>advance(book,k,p-1,data,prior,line));prior=line.close}
  data.push(line.r)
 });
 return {books,data,prior}
}
function checkLog(lines,clock=today()){
 need(Array.isArray(lines)&&lines.length<=13,'仅支持本期连续记录');
 lines.forEach((x,i)=>{
  need(x.month===stamp(83+i)&&ms(x.month)<ms(clock),'月份未结束或顺序错误');
  need(validateRow(x.r)&&typeof x.source==='string'&&x.source.trim().length>=3&&x.source.length<=600,'请补齐公开数据来源及五项月收益');
  need(typeof x.recorded==='string'&&/^\d{4}-\d\d-\d\d$/.test(x.recorded)&&Number.isFinite(Date.parse(x.recorded))&&new Date(x.recorded).toISOString().slice(0,10)===x.recorded&&x.recorded>=stamp(84+i)+'-01'&&x.recorded<=clock&&(!i||x.recorded>=lines[i-1].recorded),'记录日期异常');
  if(!i)return;
  need(pricesOk(x.open)&&pricesOk(x.close),'请输入正数价格，最多三位小数');
  for(let a of [x.pre,x.post])need(Array.isArray(a)&&a.length===5&&a.every(v=>Number.isFinite(v)&&v>=0&&v<=1000),'每份现金分红无效');
  need(Array.isArray(x.ok)&&x.ok.length===5&&x.ok.every(v=>typeof v==='boolean'),'请确认各标的可成交性');
 });
 return lines;
}

