'use strict';
let feedRows=null,loading=false,failed=false,checked=0;
const quoteSnapshot=funds.map((f,i)=>({code:codes[i],time:'2026-12-25T15:00:00',price:refPrices[i],prev:dailyHistory.at(-2)[2][i],bars:dailyHistory.slice(-61).map(r=>[r[0],r[3][i]])}));
function observations(rows){
 return rows.map(({bars,price,prev,time},i)=>{
  const a=trendD1(bars.map(b=>b[1])),size=d1Size(price),reasons=[];
  if(!size.q)reasons.push('一手约 '+money(price*100)+'，超过单项预算');
  if(a.p-a.fast<=1e-8)reasons.push('收盘未站上 20 日均线');
  if(a.fast-a.slow<=1e-8)reasons.push('20 日均线未高于 60 日均线');
  if(a.d20<=0||a.d60<=0)reasons.push('两段涨幅未同时为正');
  return {...a,...size,i,price,prev,time,ok:a.pass&&size.q>0,reason:reasons.join('，')||'均线向上排列，两段涨幅都为正'}
 })
}
function watchPanel(){
 const {f,m,fresh,reason,ready,changes,cash}=gate();
 const rows=fresh?feedRows:quoteSnapshot,day=rows[0].bars.at(-1)[0],stats=observations(rows);
 const stamp=rows.map(x=>x.time).sort()[0];
 const msg=reason?'暂停新判断':m.watching?'盘中只观察':changes.length?'下次模拟计划':f.q.some(q=>q)?'维持现有持仓':'本轮保持现金';
 const explanation=reason?reason+'。'+(fresh?'等待复核后再显示计划。':'下方仅展示历史快照。'):m.watching?'等待 15:10 后核对收盘。盘中涨跌不会触发临时买卖。':changes.length?'按已保存的持仓和收盘价估算，开盘价格变化可能减少份额。':'本轮没有新增模拟交易，等待下一次收盘。';
 return `<div class="grid"><article class="hero watchHead">
 <div class="row"><small>北京时间 · ${m.stage} · ${m.date}</small><button class="soft" onclick="refreshMarket()" ${loading?'disabled':''}>${loading?'核对中':'刷新行情'}</button></div>
 <div class="big">${msg}</div><p>${explanation}</p>
 ${ready?`<div class="stats"><div><small>观察时间</small><b>${m.next.slice(5)} 开盘</b></div><div><small>持仓变化</small><b>${changes.length} 项</b></div><div><small>预计剩余现金</small><b>${money(cash)}</b></div></div>`:''}
 ${changes.map(({i,change,size,impact})=>`<p class="candidate">${funds[i].name} · ${funds[i].code}　模拟${change>0?'买入':'卖出'} ${Math.abs(size)} 份<br><small>${change>0?'含佣金支出':'扣佣金收回'}约 ${money(Math.abs(impact))} · 尚未成交</small></p>`).join('')}
 <p class="muted sp">${fresh?(dual?'腾讯与新浪开收盘一致':originLabel+'报价 · 未双源确认')+' · '+stamp.replace('T',' ')+' · 可能延迟':'历史快照 · 2026-12-25'}<br>${fresh?'今日页可见时，交易时段约每分钟检查。':'旧行情不会写入模拟账户。'}</p></article>
 <article><h2>先看这条规则亏过多少</h2><p class="muted sp">2026-01-05 至 12-25 · 1 万元逐日回放</p>
 <div class="big green">${money(trials[0].rows.at(-1)[1])}</div><p>亏损 ${money(10000-trials[0].rows.at(-1)[1])}，从高点最多跌了 ${pc(-trials[0].dd).slice(1)}。</p>
 <p class="warn">${trials[0].orders.length} 笔模拟买卖花了 ${fmt(trials[0].fees,0)} 元佣金。震荡时容易反复买卖，费用加倍后累计 ${pc(trials[3].ret)}。</p>
 <p class="muted sp">仅做实验，不作为买卖指令。原来的季度模拟账户保持独立，不会跟着日线变化。</p><div class="actions"><button class="primary" onclick="go(9)">下行风险</button><button onclick="go(8)">预测盲测</button><button onclick="go(7)">风险检验</button><button onclick="go(6)">季度模型</button><button onclick="document.getElementById('d1tests').scrollIntoView()">看本年对照</button><button onclick="go(5)">多年对照</button></div></article></div>
 <article><div class="row"><h2>五只 ETF 逐只看</h2><span class="tag">${fresh?(m.watching?'盘中参考':'收盘参考'):'历史样本'}</span></div>
 <p class="muted sp">趋势截至 ${day} 收盘 · 均线和涨幅使用前复权价，预算使用报价。点开查看条件。</p>
 ${stats.map(a=>`<details class="watchRow"><summary><span>${dotIcon(a.i)}${funds[a.i].name}<small>${funds[a.i].code}</small></span><span>${fmt(a.price,3)}<small>${fresh?num(a.price/a.prev-1):'元 / 份'}</small></span><span class="${a.ok?'tag':''}">${!a.q?'预算不足':!ready?'仅参考':a.ok?'趋势通过':'未通过'}</span></summary>
 <p class="sp">${a.reason}。${fresh?'报价时间 '+a.time.replace('T',' '):''}</p>
 <p class="muted sp">20 日涨幅 ${num(a.d20)}　60 日涨幅 ${num(a.d60)}<br>前复权收盘 ${fmt(a.p,3)}　20 日均线 ${fmt(a.fast,4)}　60 日均线 ${fmt(a.slow,4)}</p>
 <p class="muted sp">${link('https://gu.qq.com/'+codes[a.i],'核对行情 ↗')}　${link(funds[a.i].url,'核对月度数据 ↗')}</p></details>`).join('')}
 <p class="info">只用已收盘的数据。收盘价高于 20 日均线，20 日均线高于 60 日均线，且近 20 和 60 个交易日都上涨，才进入观察。若已持有而条件失效，按下一交易日开盘模拟退出。每只首次预算 2,000 元，按 100 份取整，买不起就留现金。</p></article>`
}
function dailyPage(){
 return `<section id="watch">${watchPanel()}</section><section id="forward">${forwardPanel()}</section>${modelsPage()}<article id="d1tests"><h2>同样 1 万元，哪种方法亏得少？</h2><p class="muted sp">238 个交易日 · 全部用相同的开盘样本和整手限制</p>
 ${table(['历史模拟','扣费后','最大回撤','佣金','笔数'],trials.map((t,i)=>[['日线趋势 D1','五等份持有','持有沪深300','D1 成本加倍'][i],num(t.ret),pc(t.dd),money(t.fees),t.orders.length]))}
 <p class="warn">三种方法都亏损。趋势方案有时持有较多现金，少亏并不能证明择时有效。仅一段已看过的历史，不能预测收益。</p>
 <details><summary>计算口径与误差</summary><p class="sp">用腾讯公开日线，2025-09-22 起预热，前一日收盘定量，下一日按未复权开盘价加不利滑点估算，资金紧张时只减不增。单向万五、最低 5 元，滑点万一且向不利方向取整到 0.001 元。期末按收盘计价，不计清仓费。两组持有对照只在首日买入。</p>
 <p>中证500 与红利低波按除息前持仓确认应收，发放日收盘后增加现金。十年国债始终买不起。未模拟停牌、涨跌停排队和盘口，估算不保证成交。前复权数据可能修订，日线与旧月表 55 项对照最大相差约 1.05 个百分点，分开展示。</p>
 <p>${link('https://www.sse.com.cn/disclosure/fund/announcement/c/new/2026-12-09/515300_20261209_Q36Y.pdf','红利低波分红公告')}　${link('https://www.sse.com.cn/disclosure/announcement/general/c/c_20261223_10841920.shtml','2027 交易日历')}</p></details>
 <div class="actions"><button onclick="saveReplay()">导出模拟买卖</button><button onclick="saveDaily()">导出每日资产</button><button onclick="saveEvidence()">导出本次行情</button></div></article>`
}
function saveReplay(){csv('日线趋势-模拟买卖',[['信号日期','模拟日期','基金','份额变化','估算单价','佣金','剩余现金'],...trials[0].orders])}
function saveDaily(){csv('日线趋势-每日资产',[['日期','含应收总资产','现金',...codes],...trials[0].rows])}
function saveEvidence(){
 try{verifyFeed(feedRows);file('行情复核-D1.json',JSON.stringify({version:'D1',checked,quotes:feedRows},null,2))}
 catch{file('历史样本-20261225.json',JSON.stringify({version:'D1',snapshot:true,rows:dailyHistory},null,2))}
}
function repaint(){
 if(page!==4)return;
 const opened=[...document.querySelectorAll('#watch details')].map(e=>e.open);
 $('watch').innerHTML=watchPanel();
 document.querySelectorAll('#watch details').forEach((e,i)=>e.open=!!opened[i]);
 const active=[...document.querySelectorAll('#forward details')].map(e=>e.open);
 $('forward').innerHTML=forwardPanel();
 document.querySelectorAll('#forward details').forEach((e,i)=>e.open=!!active[i])
}
async function refreshMarket(){
 if(loading||typeof fetch!=='function'||typeof location==='undefined'||document.hidden)return;
 loading=true;repaint();cnRead();bFetch();
 const ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),12500);
 try{
  const res=await fetch('/api/market',{cache:'no-store',signal:ctrl.signal});
  if(!res.ok)throw Error();
  const x=await res.json();verifyFeed(x.data);feedRows=x.data;dual=x.cross===true&&dualConfirmed(x.data,x.second);originLabel=x.source==='新浪'?'新浪':'腾讯';failed=false
 }catch{feedRows=null;dual=false;failed=true}
 finally{checked=Date.now();clearTimeout(tm);loading=false;repaint();observe()}
}
function startWatch(){
 if(typeof location==='undefined')return;
 if(page===4)refreshMarket();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&page===4)refreshMarket();if(!document.hidden&&page===7)cnRead();if(!document.hidden&&page===8)bReload();if(page===11)iTick()});
 setInterval(()=>{
  if(page===11)iTick();if(page===7&&!document.hidden)cnRead();if(page===8&&!document.hidden){cnRead();bFetch()}
  if(page!==4||document.hidden)return;
  const m=marketTime();let valid=false;
  try{verifyFeed(feedRows);valid=true}catch{}
  if(!valid||m.active||(!dual&&!m.watching)||Date.now()-checked>=900000)refreshMarket();else {repaint();observe()}
 },60000)
}
