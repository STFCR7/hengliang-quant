'use strict';
const codes=['sh510350','sh510500','sh515300','sz159934','sh511260'];
const closures=[[20251001,20251008],[20260101,20260103],[20260215,20260223],[20260404,20260406],[20260501,20260505],[20260619,20260621],[20260925,20260927],[20261001,20261007],[20270101,20270103],[20270205,20270214],[20270403,20270405],[20270501,20270505],[20270609,20270609],[20270915,20270915],[20271001,20271007]];
function trading(d){
 const n=+d.replaceAll('-',''),w=new Date(d+'T00:00:00Z').getUTCDay();
 return n>=20250922&&n<=20271231&&w>0&&w<6&&!closures.some(([l,h])=>n>=l&&n<=h)
}
function adjacent(d,dir=1){
 for(let i=1;i<=16;i++){
  let x=new Date(Date.parse(d+'T00:00:00Z')+86400000*i*dir).toISOString().slice(0,10);
  if(trading(x))return x
 }
 return null
}
function marketTime(t=Date.now()){
 const iso=new Date(t+28800000).toISOString(),date=iso.slice(0,10),m=+iso.slice(11,13)*60 + +iso.slice(14,16);
 const valid=date>='2026-12-25'&&date<='2027-12-31',work=trading(date);
 const watching=work&&m>=570&&m<910,active=watching&&(m<=690||m>=780);
 const close=!valid?null:work&&m>=910?date:adjacent(date,-1);
 const stage=!valid?'交易日历待核对':!work?'休市':m<570?'盘前':m>690&&m<780?'午休':m>=910?'已收盘':m>=900?'核对收盘中':'交易时段';
 return {date,m,stage,active,watching,close,next:close&&adjacent(close),quote:watching?date:close}
}
function verifyFeed(data,t=Date.now()){
 const clock=marketTime(t),fail=()=>{throw Error('数据缺失、过期或不一致')};
 if(!clock.close||!clock.next||!Array.isArray(data)||data.length!==5)fail();
 data.forEach(({code,time,price,prev,bars},i)=>{
  const p=x=>Number.isFinite(x)&&x>0&&x<10000;
  if(typeof time!=="string"||code!==codes[i]||!p(price)||!p(prev)||!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)||time.slice(0,10)!==clock.quote)fail();
  const stamp=Date.parse(time+'+08:00'),h=time.slice(11,16);
  if(!Number.isFinite(stamp)||stamp>t+30000||(!clock.watching&&h<'15:00'))fail();
  if(clock.watching&&(h<'09:30'||(clock.m>=900?h<'14:57':clock.active?t-stamp>180000:h<'11:27')))fail();
  if(!Array.isArray(bars)||bars.length!==61)fail();
  let expected=clock.close;
  for(let j=60;j>=0;j--){
   const [day,v]=bars[j];
   if(day!==expected||!p(v))fail();
   expected=adjacent(day,-1)
  }
  if(Math.abs(bars[60][1]-(clock.watching?prev:price))>.00001)fail()
 });
 return clock
}

function dualConfirmed(data,second,t=Date.now()){
 const clock=verifyFeed(data,t);
 if(clock.watching||!Array.isArray(second)||second.length!==codes.length)return false;
 const ticks=x=>Number.isFinite(x)&&x>0&&x<10000&&Math.abs(x*1000-Math.round(x*1000))<1e-6;
 return codes.every((code,i)=>{
  const a=second[i],b=data[i];
  return a&&a.code===code&&ticks(a.open)&&ticks(a.price)&&ticks(a.prev)&&
   a.open===b.open&&a.price===b.price&&a.prev===b.prev&&
   typeof a.time==='string'&&a.time.slice(0,10)===clock.close&&
   /^T(1[5-9]|2[0-3]):[0-5]\d:[0-5]\d$/.test(a.time.slice(10))&&Date.parse(a.time+'+08:00')<=t+30000
 })
}
function verifyRecord(r){
 if(!Number.isSafeInteger(r.savedAt))throw Error('缺少留档时间');
 const clock=verifyFeed(r.data,r.savedAt);
 if(clock.watching||clock.date===clock.next&&clock.m>=555||r.day!==clock.close||r.next!==clock.next||
   r.version!=='D1-L1-v1'||!dualConfirmed(r.data,r.second,r.savedAt))throw Error('双源记录核对失败')
}

