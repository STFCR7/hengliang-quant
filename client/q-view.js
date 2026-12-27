'use strict';
const qNames={mix:'融合模型',equal:'季度等权',hold:'买入持有',index:'单只宽基',ridge:'岭回归',forest:'随机森林',cash:'现金'};
const qTitles={base:'常规费用',double:'费用加倍',late:'晚一天执行',noGold:'不买黄金'};
const qAssets=[['沪深300','中证500','红利低波','黄金'],['上证50','创业板','证券公司','黄金']];
let qGroup=0,qMode='base',qArm='mix',qFeed=null,qBusy=false;
const qDifference=x=>(Math.abs(x)<.005?'':x<0?'−':'+')+money(Math.abs(x));
const qChoice=(value,labels,field)=>Object.entries(labels).map(([key,label])=>`<button class="choice ${String(value)===key?'active':''}" aria-pressed="${String(value)===key}" onclick="${field}='${key}';updateQ()">${label}</button>`).join('');
function qPlot(g){
 const p=g.curve,i=Object.keys(qNames).indexOf(qArm)+1,k=i===2?3:2,other=Object.keys(qNames)[k-1];
 const all=p.flatMap(a=>[a[i],a[k]]),lo=Math.floor(Math.min(9800,...all)/1000)*1000,hi=Math.ceil(Math.max(10200,...all)/1000)*1000;
 const x=j=>54+424*j/(p.length-1),y=v=>14+148*(hi-v)/(hi-lo);
 const line=j=>p.map((a,t)=>x(t).toFixed(1)+','+y(a[j]).toFixed(1)).join(' ');
 const series=[[k,'#ffce8c'],[i,'#79f4cc']];
 return `<svg class="longPlot" viewBox="0 0 490 198" role="img" aria-label="${qNames[qArm]}和${qNames[other]}的累计涨跌对比">
 ${[lo,10000,hi].map(v=>`<path d="M55 ${y(v)}H480" stroke="#abd4ca" opacity=".28" stroke-dasharray="4 5"/><text x="45" y="${y(v)+5}" text-anchor="end">${v/100-100}%</text>`).join('')}
 ${[2022,2023,2024,2025,2026].map(yr=>`<text y="190" x="${x(p.findIndex(row=>row[0].startsWith(yr)))}">${yr}</text>`).join('')}
 ${series.map(([j,col])=>`<polyline fill="none" stroke="${col}" stroke-width="2.6" points="${line(j)}"/><circle fill="${col}" cx="478" cy="${y(p.at(-1)[j])}" r="4"/>`).join('')}</svg>
 <div class="legend">${series.reverse().map(([j,col])=>`<span><i class="dot" style="background:${col}"></i>${qNames[Object.keys(qNames)[j-1]]} ${pc(p.at(-1)[j]/10000-1)}</span>`).join('')}</div>`
}
function qResults(){
 const g=qStudy[qGroup],a=g.base[qArm],b=g.base.equal,q=g.quality,t=g[qMode],d=a.end-b.end;
 const names=Object.keys(qNames),ix=names.indexOf(qArm);
 const tests=['常规费用下超过季度等权','常规费用下超过买入持有','费用加倍后超过季度等权','费用加倍后超过买入持有','最大回撤不超过买入持有'];
 const options=['mix','forest','ridge'].map(k=>`<option value="${k}" ${qArm===k?'selected':''}>${qNames[k]}</option>`).join('');
 return `<div class="qSwitch">${qChoice(qGroup,['原基金组','跨基金验证组'],'qGroup')}</div>
 <p class="muted qScope">${qAssets[qGroup].map((n,i)=>n+' '+g.codes[i].slice(2)).join(' · ')}<br>${+qGroup?'这四只基金不参与训练，和原组处在同一市场时期。':'每季度重新训练，判断时只用已到期的历史样本。'}</p>
 <div class="grid"><article class="hero">
 <div class="row"><small>历史期末资产 · 初始 1 万元</small><select aria-label="切换训练模型" class="qSelect" onchange="qArm=this.value;updateQ()">${options}</select></div>
 <div class="big">${money(a.end)}</div><p>比季度等权${d<0?'少赚':'多赚'} ${money(Math.abs(d))}</p>
 ${qPlot(g)}
 <div class="stats"><div><small>最大回撤</small><b>${pc(a.dd)}</b></div><div><small>交易笔数</small><b>${a.orders} 笔</b></div><div><small>佣金与滑点</small><b>${money(a.fees+a.slip)}</b></div></div></article>
 <article><div class="row"><h2>融合模型验收</h2><span class="tag">${g.passes.filter(Boolean).length} / 5 项</span></div>
 <p class="muted sp">只按训练前写下的标准验收。两组都须通过。</p>
 ${tests.map((title,i)=>`<div class="qVerdict"><span>${title}</span><b class="${g.passes[i]?'okQ':'failQ'}">${g.passes[i]?'通过':'未过'}</b></div>`).join('')}
 <p class="warn">${+qGroup?'本组通过，但原组未过。去掉黄金预算并留现金后，融合模型累计 '+pc(g.noGold.mix.ret)+'。':'原组未通过。常规和双倍费用下都落后季度等权。随机森林仅作对照，不能事后按成绩换主模型。'}</p></article></div>
 <article><h2>交易成本和执行时间会改变结果吗？</h2>
 <div class="studyChoices qModes">${qChoice(qMode,qTitles,'qMode')}</div>
 <p class="muted">${{base:'每笔万五，最低 5 元，滑点万一。',double:'佣金费率、最低佣金、滑点参数同时翻倍。',late:'仍用原信号与计划份额，推迟一个交易日开盘执行。',noGold:'将黄金仓位留成现金，模型打分仍包含黄金，单只宽基不受影响。'}[qMode]} 表格可横向滑动。</p>
 ${table(['方案','累计收益','最大回撤','期末资产','佣金','平均仓位','笔数'],names.map(k=>{
  const v=t[k]||g.cash;
  return [qNames[k],num(v.ret),pc(v.dd),money(v.end),money(v.fees),fmt(v.exposure*100,1)+'%',v.orders]
 }),ix)}
 <p class="info">季度等权每只目标 20%，季度初检查。买入持有只在第一天建仓。两者都预留约 20% 现金。单只宽基将 1 万元预算用于${qAssets[qGroup][0]}。</p></article>
 <div class="two"><article><h2>如果每年重新投入 1 万元</h2>
 <p class="muted sp">每年首个交易日从空仓开始，2026 年截至 12 月 25 日。</p>
 ${table(['年份',qNames[qArm],'季度等权','买入持有'],g.annual.map(r=>[r[0].slice(0,4),...([ix+1,2,3].map(i=>num(r[i]/10000-1)))]))}
 <details><summary>换 20 个季度起点，${qNames[qArm]}跑赢等权 ${g.starts.filter(r=>r[ix+1]>r[2]).length} 次</summary>
 <p class="muted sp">每次从起点一直持有至 2026-12-25，区间重叠且长短不同。</p>
 ${table(['起点',qNames[qArm],'季度等权'],g.starts.map(r=>[r[0],money(r[ix+1]),money(r[2])]))}</details></article>
 <article><h2>融合模型真的有优势吗？</h2>
 <p class="sp">连续持有的 ${q.quarters} 个季度里，相对季度等权有 ${q.wins} 次领先、${q.ties} 次持平、${q.quarters-q.wins-q.ties} 次落后。</p>
 <div class="qBar" role="img" aria-label="季度相对表现"><i style="width:${5*q.wins}%"></i><i style="width:${5*q.ties}%"></i><i style="width:${5*(20-q.wins-q.ties)}%"></i></div>
 <p>平均每季度相差 ${fmt(q.avg*100,2)} 个百分点。将相邻两个季度成组重抽 5,000 次，平均差距中间 95% 的范围为 ${fmt(q.band[0]*100,2)} 至 ${fmt(q.band[1]*100,2)} 个百分点。</p>
 <p class="muted">样本仅 20 季，重抽不会增加真实样本，也无法预测未来结果。</p>
 <details><summary>打分验算与误差</summary><p class="sp">已有 ${q.tests} 期满 60 个交易日，模型排第一的基金有 ${q.top} 次实际第一。相对同组平均收益的绝对误差均值为 ${fmt(q.mae*100,2)} 个百分点，全猜持平的误差为 ${fmt(q.null*100,2)} 个百分点。</p></details>
 </article></div>
 <article><h2>训练依据与复盘</h2><p class="muted sp">训练组从 2019-12 预热。每次拟合前至少隔开 5 个交易日，避免误用未结束的结果。</p>
 <details><summary>逐次查看判断日与最后标签日期</summary>
 ${table(['判断日','已知结果截至','训练样本数','模型首位'],Object.values(g.signals).map(r=>[r.signal,r.trainEnd,r.n,qAssets[qGroup][r.mix.indexOf(Math.max(...r.mix))]]))}</details>
 <details><summary>为什么选择低频模型？</summary><p class="sp">原五日模型在多年检验里筛出的 67 笔合计亏了 913.20 元。新实验改为季度检查，使用岭回归和 128 棵树的随机森林，各占一半。输入为不同周期的涨跌、波动、回撤和均线偏离。学习目标是下一交易日开盘到第 60 日收盘，相对四只基金平均表现的差距。</p>
 <p>每只从 20% 起步，排名首尾、第二第三分别配对，分差超过 2 个百分点时，配对双方改为 30% 和 10%。偏离目标不足账户的 5% 时不交易。预留的现金不计利息。整手取整和价格变化会导致实际仓位偏离目标。</p>
 <p>腾讯日线、天天基金分红表，2026-12-27 整理。验证组 159915 缺一日，统一从 2021-02-09 起预热，512880 无独立复权字段。两组有相似市场风险，均非未来数据。按开盘估算并限制极端跳空，未复原盘口、停牌、排队或清仓费。曲线每五个交易日取点，最大回撤按每日收盘计算。</p>
 <p>${link('https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html','时间切分方法')}　${link('https://www.aqr.com/Insights/Research/Working-Paper/Trading-Costs-of-Asset-Pricing-Anomalies','交易成本研究')}</p></details>
 <div class="actions"><button onclick="qDownload('daily')">逐日账本</button><button onclick="qDownload('orders')">买卖记录</button><button onclick="qDownload('training')">训练记录</button></div>
 <p class="muted sp">导出当前组的常规费用结果，含全部六个非现金方案。</p></article>`
}
function qForwardPanel(){
 const r=qFeed?.records?.at(-1),status=r?.q2;
 let html='';
 if(!r)html=qFeed?.error?'暂时无法读取留档，已暂停显示。':'正在读取私有站点的收盘记录…';
 else if(status?.hold||r.hold||r.day!==marketTime().close)html='记录待核对，暂停推演。最近留档 '+r.day+'。';
 else if(!status||!status.accounts.mix.started)html='已核对到 '+r.day+'。模型从空仓开始，等待季末收盘。暂无模拟成交。';
 else html='截至 '+r.day+'，季末记录模拟计划，下一交易日收盘后才核对开盘。';
 return `<article><div class="row"><h2>新数据跟踪 · 独立模拟</h2><button class="soft" onclick="qRead()">读取记录</button></div><p class="sp">${html}</p>
 ${status?.accounts&&!status.hold&&r.day===marketTime().close?table(['原组','资产','现金','回撤'],Object.entries(status.accounts).map(([method,v])=>[qNames[method],money(v.nav),money(v.cash),pc(v.dd)])):''}
 <p class="muted sp">训练结束后冻结参数。跟踪从 2026-12-25 收盘样本起算，首个季度判断日为 12 月 31 日。每组虚拟本金 1 万元。仅使用连续、双源确认的收盘记录；缺日或疑似除权时暂停，不会补造交易。</p>
 <div class="actions"><button onclick="go(4)" class="primary">今日行情与留档</button>${r?'<button onclick="qBackup()">导出前瞻核对</button>':''}</div></article>`
}
function qBackup(){if(qFeed?.records)file('季度模型-核对记录.json',JSON.stringify(qFeed.records.map(({day,next,savedAt,q2})=>({day,next,savedAt,q2})),null,2))}
async function qRead(){
 if(qBusy||typeof location==='undefined')return;
 qBusy=true;
 try{
  const resp=await fetch('/api/observe',{cache:'no-store',signal:AbortSignal.timeout(18000)});
  if(!resp.ok)throw Error();
  const obj=await resp.json();
  if(obj.count!==obj.records.length)throw Error();
  for(const r of obj.records)verifyRecord(r);
  qFeed=obj
 }catch{qFeed={error:true}}finally{qBusy=false}
 if(page===6)$('qLive').innerHTML=qForwardPanel()
}
function qPage(){
 return `<section id="qBody">${qResults()}</section><section id="qLive">${qForwardPanel()}</section>`
}
function updateQ(){$('qBody').innerHTML=qResults()}
async function qDownload(key){
 const g=+qGroup,title=g?'跨基金组':'原基金组';
 try{
  if(key==='training')return csv(title+'训练',[['判断日','标签截至','样本数','代码','岭回归分数','随机森林分数','融合分数'],...Object.values(qStudy[g].signals).flatMap(a=>a.mix.map((x,i)=>[a.signal,a.trainEnd,a.n,qStudy[g].codes[i],a.ridge[i],a.forest[i],x]))]);
  const resp=await fetch('/q2-log.json');if(!resp.ok)throw Error();
  const log=(await resp.json())[g];
  const header=key==='daily'?['方案','日期','收盘资产','现金',...qStudy[g].codes]:['方案','判断日','模拟日','代码','计划变化','估算变化','估算单价','佣金','余款'];
  csv(title+(key==='daily'?'逐日账本':'买卖记录'),[header,...Object.entries(log).flatMap(([name,v])=>v[key].map(r=>[qNames[name],...r]))])
 }catch{notify('导出失败，请稍后再试')}
}
