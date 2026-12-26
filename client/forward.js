'use strict';
let archive=[],recordState='checking',dual=false,originLabel='腾讯';
function fourInputs(data,i){
 const h=data[i].bars.map(row=>[row[0],null,null,[row[1]]]);
 return featuresL1(h,60,0)
}
function forwardState(records){
 let cash=10000,q=unit(),pending=unit(),previous,paused='',trades=[],equity=10000;
 const extra=[],predictions=[],outcomes=[];
 for(const [j,r] of records.entries()){
  const clock=verifyFeed(r.data,r.savedAt);
  need(!clock.watching&&r.day===clock.close&&r.next===clock.next&&r.version==='D1-L1-v1'&&r.second.every((a,i)=>a.price===r.data[i].price&&a.open===r.data[i].open),'留档异常');
  if(previous&&r.day!==previous.next)paused='缺少连续收盘记录';
  if(previous&&r.data.some((a,i)=>Math.abs(a.prev-previous.data[i].price)>.0011))paused='昨收口径改变，需核实分红或拆分';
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
  previous=r
 }
 return {cash,q,pending,paused,equity,previous,trades,predictions,outcomes,extra}
}
function forwardPanel(){
 const f=forwardState(archive),last=f.previous,signal=f.predictions.at(-1);
 const info={checking:'核对留档中',error:'留档服务暂不可用',single:'等待第二来源确认',wait:'未到收盘确认时间',exists:'本期已锁定',recorded:'已保存收盘依据',read:'已读取留档'};
 const stale=last&&marketTime().close!==last.day;
 const alerts=f.paused||(!last?'尚无已核对的收盘记录':stale?'记录尚未更新到最近收盘，暂停计划':'');
 const mark=last&&feedRows&&!alerts&&marketTime().watching;
 let now;
 if(mark)try{verifyFeed(feedRows);now=cent(f.cash+dot(f.q,feedRows.map(a=>a.price)))}catch{}
 return `<article><div class="row"><h2>前瞻模拟 · D1</h2><small>${info[recordState]||'核对中'}</small></div>
 <p class="muted sp">独立虚拟账户 · 初始 1 万元 · ${last?'已核对至 '+last.day:'等待首期'} · ${archive.length} 期留档</p>
 ${tiles([[now?'盘中估值':'收盘资产',money(now||f.equity)],['可用现金',money(f.cash)],['模拟笔数',f.trades.length]])}
 ${alerts?`<p class="warn">${alerts}。不补造交易或训练样本。</p>`:`<p class="info">${last.next} 开盘模拟计划。${marketTime().watching?'开盘已过，等待收盘对账。':'下一期双源核对后才按开盘价估算。'}不连接券商。</p>`}
 ${last?table(['基金','已持有','计划变化'],funds.map((a,i)=>[a.name,f.q[i]+' 份',alerts?'暂停':f.pending[i]===f.q[i]?'不动':(f.pending[i]>f.q[i]?'模拟买入 ':'模拟卖出 ')+Math.abs(f.pending[i]-f.q[i])+' 份'])):''}
 <p class="muted sp">只留存双源一致的公开行情。每个交易日收盘后核对上期计划，缺日或疑似除息时停止推演。账户包括估算费用，未验证停牌、排队、开盘流动性或真实成交。</p>
 ${signal?`<details><summary>${signal.day} 模型对照 · 新增 ${f.extra.length} 个已到期样本</summary>
 <p class="sp">模型每 5 个交易日结算上轮，再加入新样本训练。分值只用于比较，未经校准，不能当成赚钱概率。</p>
 ${table(['研究对象','模型分值','策略投票'],signal.scores.map((s,i)=>{
 const x=fourInputs(archive.find(a=>a.day===signal.day).data,i);
 const votes=+(s>=.5)+ +(x[2]>0&&x[3]>0&&x[4]>0&&x[5]>0)+ +(x[1]<0&&x[3]>0);
 return [funds[i].name,s.toFixed(3),votes+' / 3']
 }))}</details>`:''}
 <div class="actions"><button onclick="exportJournal()">备份前瞻记录</button><button onclick="go(2)" class="soft">季度账户</button></div></article>`
}
function exportJournal(){
 if(!archive.length)return notify('暂无可导出的前瞻记录');
 file('日线前瞻-D1-L1.json',JSON.stringify({archive,derived:forwardState(archive),learningWeights:learning.w},null,2))
}
let lastRead=0;
async function observe(){
 const m=marketTime(),post=dual&&!m.watching&&m.close&&archive.at(-1)?.day!==m.close;
 if(!post&&lastRead&&Date.now()-lastRead<300000)return;
 try{
  const r=await fetch('/api/observe',{method:post?'POST':'GET',headers:{'X-Research':'D1'},cache:'no-store',signal:AbortSignal.timeout(18000)});
  if(!r.ok)throw Error();
  const result=await r.json();
  forwardState(result.records);
  if(result.records.length>=archive.length)archive=result.records;
  lastRead=Date.now();recordState=result.state
 }catch{recordState='error'}
 if(page===4)$('forward').innerHTML=forwardPanel()
}
