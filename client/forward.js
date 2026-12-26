'use strict';
let archive=[],recordState='checking',dual=false,originLabel='腾讯';
let verifiedAccount=null,verifiedRecords=null;
function accountView(){
 if(verifiedRecords!==archive){verifiedAccount=forwardState(archive);verifiedRecords=archive}
 return verifiedAccount
}
function gate(t=Date.now()){
 const f=accountView(),m=marketTime(t),last=f.previous;
 let fresh=false;
 try{verifyFeed(feedRows,t);fresh=true}catch{}
 let reason='';
 if(!m.close||!m.next)reason='交易日历需要更新';
 else if(f.paused)reason=f.paused;
 else if(recordState==='error')reason='未能读取完整留档';
 else if(!fresh)reason=loading?'正在核对行情时间与日线':'行情缺失、延迟或来源不一致';
 else if(!last||last.day!==m.close)reason='等待最近一期双源收盘留档';
 else if(!m.watching&&!dual)reason='缺少第二家报价';
 else if(!m.watching&&last.data.some((x,i)=>x.price!==feedRows[i].price||x.open!==feedRows[i].open||JSON.stringify(x.bars)!==JSON.stringify(feedRows[i].bars)))reason='行情与已保存的判断依据不同，等待核查';
 else if(m.watching&&last.data.some((x,i)=>x.price!==feedRows[i].prev))reason='昨收变化，等待核查分红或拆分';
 const ready=!reason&&!m.watching,changes=[];
 let cash=f.cash;
 if(ready)for(const side of [-1,1])for(let i=0;i<5;i++){
  const change=f.pending[i]-f.q[i];if(side*change<=0)continue;
  const x=d1Price(last.data[i].price,change>0,rule),size=change>0?Math.min(change,d1Size(last.data[i].price,Math.min(cash,2000)).q):change;
  const impact=cent(size*x+cent(fee(Math.abs(size*x),rule)));
  cash=cent(cash-impact);changes.push({i,change,size,impact})
 }
 return {f,m,fresh,reason,ready,changes,cash}
}
function forwardPanel(){
 const {f,m,reason,ready}=gate(),last=f.previous,signal=f.predictions.at(-1);
 const info={checking:'核对留档中',error:'留档服务暂不可用',single:'等待第二来源确认',wait:'等待收盘确认',exists:'本期已锁定',recorded:'已保存收盘依据',read:'已读取留档'};
 const fills=f.trades.filter(t=>t[3]!==0),fees=cent(sum(fills.map(t=>t[5])));
 const now=last&&!reason&&m.watching?cent(f.cash+dot(f.q,feedRows.map(a=>a.price))):null;
 const step=Math.max(f.points.length-1,0)%5;
 return `<article><div class="row"><h2>模拟账户 · 日线趋势</h2><small>${info[recordState]||'核对中'}</small></div>
 <p class="muted sp">初始 1 万元 · ${last?'已核对至 '+last.day:'等待首期'} · ${archive.length} 期留档</p>
 ${tiles([[now===null?'收盘资产':'原持仓估值',money(now??f.equity)],['现金余额',money(f.cash)],['已模拟成交',fills.length+' 笔']])}
 ${reason?`<p class="warn">${reason}。隐藏新计划，保留已核实的账户余额。</p>`:`<p class="info">${ready?last.next+' 开盘计划已记录。实际模拟份额受开盘价格和余额限制。':'开盘已过，按昨收持仓估值，收盘后再核对本期模拟成交。'}不连接券商。</p>`}
 ${last?table(['基金','上期持仓',ready?'下期变化':'计划状态'],funds.map((a,i)=>[a.name,f.q[i]+' 份',reason?'暂停':!ready?'待核对':f.pending[i]===f.q[i]?'不动':(f.pending[i]>f.q[i]?'模拟买入 ':'模拟卖出 ')+Math.abs(f.pending[i]-f.q[i])+' 份'])):''}
 <details><summary>模拟流水 · 佣金 ${money(fees)}</summary>${f.trades.length?table(['估算日','代码','份额变化','单价','佣金','余款','说明'],f.trades.slice(-30).reverse().map(a=>[a[1],a[2],a[3],fmt(a[4],3),money(a[5]),money(a[6]),a[7]])):'<p class="muted sp">暂无模拟交易。观察计划不会提前计入成交。</p>'}<p class="muted sp">最近 30 条记录。缺日或疑似除息会暂停推演。未还原停牌、排队或开盘流动性。</p></details>
 ${signal?`<details><summary>模型跟踪 · 本轮已过 ${step} / 5 个交易日</summary>
 <p class="sp">${signal.day} 收盘判断。每过五个交易日核算上轮盈亏，已有 ${f.extra.length} 组新增样本。分值越高越倾向参与，不能当成赚钱概率。</p>
 ${table(['研究对象','模型分值','策略投票'],signal.scores.map((s,i)=>{
 const x=fourInputs(archive.find(a=>a.day===signal.day).data,i);
 const votes=+(s>=.5)+ +(x[2]>0&&x[3]>0&&x[4]>0&&x[5]>0)+ +(x[1]<0&&x[3]>0);
 return [funds[i].name,s.toFixed(3),votes+' / 3']
 }))}
 ${f.outcomes.length?table(['信号日','结算日','代码','原打分','净盈亏'],f.outcomes.slice(-12).reverse().map(a=>[a[0],a[1],a[2],fmt(a[3],3),money(a[4])])):'<p class="muted sp">还没有到期的前瞻结果。</p>'}</details>`:''}
 <div class="actions"><button onclick="exportJournal()">备份前瞻记录</button><button onclick="go(2)" class="soft">季度账户</button></div></article>`
}
function exportJournal(){
 if(!archive.length)return notify('暂无可导出的前瞻记录');
 file('日线前瞻-D1-L1.json',JSON.stringify({archive,derived:forwardState(archive),learningWeights:learning.w},null,2))
}
let lastRead=0,reading=false;
async function observe(){
 const m=marketTime(),post=dual&&!m.watching&&m.close&&archive.at(-1)?.day!==m.close;
 if(reading||(!post&&lastRead&&Date.now()-lastRead<300000))return;
 reading=true;
 const ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),18000);
 try{
  const r=await fetch('/api/observe',{method:post?'POST':'GET',headers:{'X-Research':'D1'},cache:'no-store',signal:ctrl.signal});
  if(!r.ok)throw Error();
  const result=await r.json(),next=result.records;
  if(!Array.isArray(next)||next.length!==result.count||next.at(-1)?.day!==result.last||
   !archive.every((row,i)=>JSON.stringify(row)===JSON.stringify(next[i])))throw Error();
  const computed=forwardState(next);
  verifiedAccount=computed;archive=verifiedRecords=next;lastRead=Date.now();recordState=result.state
 }catch{recordState='error'}
 finally{reading=false;clearTimeout(tm);repaint()}
}
