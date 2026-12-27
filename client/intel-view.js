'use strict';
let iState={...intelSeedClient,outcomes:[],scoreState:'waiting'},iOffline=true,iBusy=false,iSource='nbs',iLastCheck=0;
const iLabels={nbs:'国家统计局',sse:'上海证券交易所',lpr:'全国银行间同业拆借中心'};
const iSourceLinks={nbs:'https://www.stats.gov.cn/sj/zxfb/',sse:'https://www.sse.com.cn/disclosure/announcement/general/index.shtml',lpr:'https://www.chinamoney.com.cn/chinese/bklpr/'};
function iSafe(url,title){
 try{
  const u=new URL(url);if(u.protocol==='https:'&&['www.stats.gov.cn','www.sse.com.cn','www.chinamoney.com.cn','fundf10.eastmoney.com'].includes(u.hostname)&&!u.username&&!u.password)return link(escapeText(u.href),escapeText(title))
 }catch{}return escapeText(title)
}
const iTime=t=>new Date(t+28800000).toISOString().slice(0,16).replace('T',' ');
function iStatus(k){
 const b=iState.books[k],s=iState.status[k];
 return iOffline?'仅留档':s==='offline'?'更新失败，保留上次':Date.now()-b.checked>86400000?'已超过24小时':'已获取快照'
}
function iLatest(rows){return [...new Map(rows.map(r=>[r.id,r])).values()].sort((a,b)=>b.date.localeCompare(a.date)||b.seen-a.seen)}
function iSourceView(){
 const book=iState.books[iSource],rows=iLatest(book.history);
 return `<div class="qModes actions">${Object.entries(iLabels).map(([k,n])=>`<button class="choice ${iSource===k?'active':''}" onclick="iSource='${k}';$('iSource').innerHTML=iSourceView()" aria-pressed="${iSource===k}">${k==='lpr'?'利率':n}</button>`).join('')}</div>
 <p class="muted sp">${iStatus(iSource)} · 最近核对 ${iTime(book.checked)} · 北京时间。${iSafe(iSourceLinks[iSource],'原站')}<br>日期是源站标注日期，首见时间单独记录。${book.gap?'前后列表无重合，可能有漏报。':''}</p>
 ${iSource==='lpr'?table(['日期','1年期','5年以上','首次见到'],rows.slice(0,12).map(r=>[escapeText(r.date),fmt(r.rate[0],2)+'%',fmt(r.rate[1],2)+'%',iTime(r.seen)])):rows.slice(0,15).map(r=>`<details class="bNotice"><summary><small>${escapeText(r.date)} · 候选标题${r.revised?' · 修订':''}</small><br>${escapeText(r.title)}</summary><p class="muted sp">首次见到该版本 ${iTime(r.seen)}。标题不代表已核实正文或影响；同一来源和转发不重复加权。</p>${iSafe(r.url,'查看原始公告')}</details>`).join('')}
 <button class="soft sp" onclick="iExport()">备份全部来源及修订</button>`
}
function iForecastView(){
 const data=iState,forecast=data.forecasts.at(-1),done=data.outcomes.filter(r=>r.state==='settled'),q=data.scoreState,latest=data.outcomes.find(r=>r.period===forecast.period);
 const status=q==='blocked'?'前瞻记录异常，暂停评分':iOffline?'当前仅显示冻结快照':latest?.state==='settled'?'首期已结算':'等待真实未来行情';
 const scores=done.length?table(['基金','融合概率误差','价格基准误差','历史比例误差','50%误差'],['沪深300','上证50'].map((n,i)=>[n,...[1,2,3,4].map(k=>fmt(done.reduce((s,r)=>s+r.results[i][k],0)/done.length,5))])):'<p>没有已到期的前瞻样本，不能判断信息能否提高预测能力。</p>';
 return `<article class="hero"><small>信息增量模型 I1 · 前瞻验证</small><div class="big">${done.length}<span style="font-size:1rem"> / 24 可研究训练期</span></div>
 <p>${status}。签发 ${iTime(forecast.issued)}（北京时间），锚点 ${forecast.day} 收盘，第 5 个交易日 ${forecast.until} 收盘结算。</p>
 ${table(['研究对象','价格基准','融合假设'],forecast.values.map((a,i)=>[['沪深300','上证50'][i],fmt(a[1]*100,2)+'%',fmt(a[0]*100,2)+'%']))}
 <p>表中是下跌概率的试验数值，未校准。信息扰动固定 ${fmt(forecast.tilt*100,2)} 个百分点（历史价格模型异常则不增加）。不生成买卖指令，不影响模拟账户。</p>
 <button class="soft" onclick="go(8)">查看价格模型盲测</button></article>
 <article><h2>评分与训练门槛</h2>${scores}<p class="muted sp">最低 24 期真实、互不重叠事件后才研究拟合，再另外保留至少 28 个新事件验证。两只 ETF 同期相关；不把它们当作独立市场。当前未训练信息权重，0.05 是预登记实验假设。</p>
 ${data.forecasts.length>1?`<details><summary>历次冻结预测</summary>${table(['报告期','签发','到期','状态'],data.forecasts.map(x=>[escapeText(x.period),iTime(x.issued),escapeText(x.until),data.outcomes.find(y=>y.period===x.period)?.state==='settled'?'已结算':'待核对']))}</details>`:''}
 <button class="soft sp" onclick="go(4)">核对当日收盘</button></article>`
}
function intelPage(){
 const p=iState.profits.slice().sort((a,b)=>b.period.localeCompare(a.period)||b.seen-a.seen),latest=p[0],prev=p.find(r=>r.year===latest.year&&r.month===latest.month-1);
 const rates=iLatest(iState.books.lpr.history),r=rates[0],old=rates[1],ex=iState.example,delta=prev?latest.rate-prev.rate:null,rateChange=r.rate.map((v,k)=>v-old.rate[k]);
 const conflict=p.filter(x=>x.period===latest.period).length>1;
 return `<div class="row"><p class="muted">原始资料、可验证事实、影响假设、前瞻评分分开。仅研究，不自动交易。</p><button class="primary" onclick="iFetch(true)" ${iBusy?'disabled':''}>${iBusy?'核对中…':'更新情报'}</button></div>
 ${iOffline?'<p class="warn">目前仅显示已留档证据。未验证新消息，请勿理解为实时情报。</p>':iState.status.detail==='offline'?'<p class="warn">统计正文更新失败，保留最后可核验数据。</p>':''}
 <div class="tiles">${Object.entries(iLabels).map(([k,n])=>`<div><small>${n}</small><b style="font-size:1rem">${iStatus(k)}</b><small>${iTime(iState.books[k].checked)}</small></div>`).join('')}</div>
 <article><h2>当前已核实的事实与可能影响</h2>
 <div class="two"><section><h3>企业盈利 · 统计局</h3>
 <p><strong>${escapeText(latest.period)} 累计同比 ${pc(latest.rate/100)}</strong>${delta===null?'':'，较前期 '+fmt(delta,1)+' 个百分点'}。</p>
 <p class="muted">官方正文与标题数值匹配；${conflict?'同一期存在修订冲突，不参与新预测。':'未发现该期重复版本。'}${prev?iSafe(prev.url,'上期原文'):''}　${iSafe(latest.url,'本期原文')}</p>
 <p><b>传导假设</b> 企业利润改善可能支持估值，增速放缓可能形成压力。行业分化明显，宽基ETF并不等于规模以上工业企业；市场可能早有预期。缺少发布前的预期值，不称作超预期。</p></section>
 <section><h3>融资条件 · 官方 LPR</h3><p><strong>${fmt(r.rate[0],2)}% / ${fmt(r.rate[1],2)}%</strong> · ${escapeText(r.date)}。较前次变化 ${fmt(rateChange[0],2)} / ${fmt(rateChange[1],2)} 个百分点。</p>
 <p class="muted">初始两期与官网公告正文逐项一致。后续读取公开表格，未获取正文时间不用于 I1。${iSafe(iState.rateDetails[0].url,'首期公告')}</p>
 <p><b>传导假设</b> 利率影响融资成本与估值，也会影响银行息差。没有变化，不等于股市一定平稳；不生成方向得分。</p></section></div>
 <h3>交易制度 · 具体标的核实</h3><p>上交所公告核实代码 <b>${escapeText(ex.code)}</b>，主做市服务自 ${escapeText(ex.effective)} 生效。${iSafe(ex.url,'公告正文')}</p>
 <p class="muted">该基金不在当前研究账户中。做市可能影响交易流动性，并非基本面利好，也不等于停牌或个股涨跌。相似名称不能当成同一证券。</p>
 <p class="info">ETF 申赎、除息与估值风险仍需核对基金公告原文。<button class="soft" onclick="go(8)">查看已有基金公告</button></p></article>
 <div class="grid">${iForecastView()}</div>
 <article><h2>多来源证据收集</h2><div id="iSource">${iSourceView()}</div>
 <p class="muted">统计局与交易所取首页候选标题，LPR 取官网公开数据。列表只覆盖有限条目，不代表全部消息。打开页面时及页面可见期间每十分钟核对一次，也可手动更新；关闭页面不运行，原有定时任务暂停。原始响应摘要与首次见到时间留档。</p></article>
 <article><h2>来源辨别与反作弊</h2><p>官方原文用于事实；二手消息仅提示复核。标题不作情绪交易，识别转发和修订。事实与推断分离，先冻结规则再等待未来，不补录历史新闻训练结果。仅有一个已冻结的当前事件，未证明新增信息提高收益。</p>
 <ul><li>${iSafe('https://www.stats.gov.cn/sj/zxfb/','官方统计数据')}</li><li>${link('https://doi.org/10.1111/j.1540-6261.2007.01232.x','Tetlock · 媒体情绪')}</li><li>${link('https://doi.org/10.1111/j.1540-6261.2010.01625.x','金融文本词义研究')}</li><li>${link('https://qlib.readthedocs.io/en/stable/advanced/PIT.html','Qlib · 可见时点数据')}</li></ul>
 <button onclick="iExport()">导出情报、预测与评分 JSON</button></article>`
}
function iExport(){file('I1-情报与前瞻记录.json',JSON.stringify({offline:iOffline,data:iState},null,2))}
async function iFetch(write=false){
 if(iBusy||typeof fetch!=='function'||typeof location==='undefined')return;
 iBusy=true;if(page===11)render();
 try{
  const r=await fetch('/api/intel',{method:write?'POST':'GET',headers:{'X-Research':'I1'},cache:'no-store',signal:AbortSignal.timeout(26000)});
  if(!r.ok)throw Error();const a=await r.json();
  if(a.version!=='I1-20261227'||!a.books||!Object.keys(iLabels).every(k=>Array.isArray(a.books[k]?.history)&&Number.isSafeInteger(a.books[k].checked))||!Array.isArray(a.profits)||a.profits.length<2||!Array.isArray(a.forecasts)||!a.forecasts.length||!Array.isArray(a.outcomes))throw Error();
  if(JSON.stringify(a.forecasts[0])!==JSON.stringify(intelSeedClient.forecasts[0]))throw Error();
  iState=a;iOffline=false
 }catch{iOffline=true}
 finally{iBusy=false;iLastCheck=Date.now();if(page===11)render()}
}


function iTick(){if(page===11&&typeof document!=='undefined'&&!document.hidden&&Date.now()-iLastCheck>=600000)iFetch(true)}
