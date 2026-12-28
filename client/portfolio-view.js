'use strict';
let pGroup=0,pMode='base',pWindow=0,pLive=null,pBusy=false;
const pNames={blend:'趋势＋风险融合',equal:'月度等权',hold:'等权持有',low:'低仓等权',index:'宽基持有',cash:'现金',trend:'仅趋势',risk:'仅风险'};
const pModes={base:'常规费用',double:'双倍费用',late:'晚一天执行',noGold:'去掉黄金'};
const pKeys=Object.keys(pNames);
const pGate=['期末盈利','胜月度等权','胜等权持有','回撤不深于等权','滚动一年亏损次数不超等权','双倍费用胜等权','迟一天仍盈利','去黄金仍盈利','波动误差不高于简单估计'];
function pPlot(g){
 const rows=g.curve,series=[[1,'#79f4cc'],[2,'#ffce8c'],[3,'#b9c8ff']],values=rows.flatMap(r=>series.map(([i])=>r[i]));
 const lo=Math.floor(Math.min(10000,...values)/1000)*1000,hi=Math.ceil(Math.max(10000,...values)/1000)*1000;
 const x=i=>48+414*i/(rows.length-1),y=v=>14+145*(hi-v)/(hi-lo||1);
 return `<svg class="longPlot" viewBox="0 0 480 194" role="img" aria-label="历史账户净值，融合与等权对照">
 ${[lo,10000,hi].map(v=>`<path d="M48 ${y(v)}H462" stroke="#fff4" stroke-dasharray="4 5"/><text x="44" y="${y(v)+4}" text-anchor="end">${Math.round(v/100-100)}%</text>`).join('')}
 ${series.map(([i,color])=>`<polyline points="${rows.map((r,j)=>x(j).toFixed(1)+','+y(r[i]).toFixed(1)).join(' ')}" stroke="${color}" fill="none" stroke-width="2.4"/>`).join('')}
 ${[0,1,2,3,4].map((_,i)=>{const j=Math.round(i*(rows.length-1)/4);return `<text x="${x(j)}" y="183" text-anchor="${i===0?'start':i===4?'end':'middle'}">${rows[j][0].slice(0,7)}</text>`}).join('')}</svg>
 <div class="legend">${series.map(([i,color])=>`<span><i class="dot" style="background:${color}"></i>${pNames[pKeys[i-1]]} ${pc(rows.at(-1)[i]/10000-1)}</span>`).join('')}</div>`
}
function pSelect(group){pGroup=group;pWindow=0;render()}
function pWindowInfo(){const r=portfolioStudy[pGroup].windows[pWindow];return `<p class="sp"><b>${r[0]} 至 ${r[1]}</b>（连续账户区间涨跌）</p>${table(['方案','扣费后收益'],pKeys.map((k,i)=>[pNames[k],num(r[i+2])]))}`}
function pPick(i){pWindow=i;$('pWindow').innerHTML=pWindowInfo();$('pHeat').querySelectorAll?.('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===pWindow))}
function pLivePanel(){
 if(pGroup===1)return '<p class="info">B 组首份预测已冻结；尚无独立连续双源留档通道，不能评分。</p>';
 if(pBusy)return '<p class="muted">正在读取双源留档…</p>';
 if(!pLive)return '<p class="muted">尚未读取前瞻留档。</p>';
 if(pLive.state==='unavailable')return '<p class="warn">留档服务暂不可读；不输出新结果。</p>';
 const time=new Date(pLive.issued).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
 const desc={waiting:'等待后续连续双源收盘',anchor:'首日价格或资料不符',gap:'留档缺口，暂停',action:'疑似分红或拆并，暂停',invalid:'记录校验失败，暂停',settled:'首期已到期'};
 let out='<p class="info">首份预测签发（北京时间）'+escapeText(time)+' · '+escapeText(desc[pLive.state]||'核对失败')+' · '+pLive.count+'/20 个交易日。';
 if(pLive.state==='settled'){const a=pLive.outcome;out+=' 结算日 '+escapeText(a.day)+'，实际年化波动 '+fmt(a.actual*100,2)+'%，模型误差 '+fmt(a.modelError*100,2)+'、简单估计误差 '+fmt(a.baseError*100,2)+' 个百分点。仅一期。'}
 return out+'</p>'
}
async function pFetch(){
 if(pBusy||typeof fetch!=='function'||typeof location==='undefined')return;
 pBusy=true;if(page===10)$('pLive').innerHTML=pLivePanel();
 try{const res=await fetch('/api/portfolio',{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!res.ok)throw Error();const a=await res.json();
  if(a.version!=='P1-20261227'||a.asOf!=='2026-12-25'||!Number.isInteger(a.count)||a.count<0||a.count>20||!Number.isSafeInteger(a.issued)||!['waiting','anchor','gap','action','invalid','settled'].includes(a.state))throw Error();
  if(a.state==='settled'&&(!a.outcome||!['actual','modelError','baseError'].every(k=>Number.isFinite(a.outcome[k]))||a.count!==20))throw Error();
  pLive=a
 }catch{pLive={state:'unavailable'}}
 finally{pBusy=false;if(page===10)$('pLive').innerHTML=pLivePanel()}
}
function portfolioPage(){
 const g=portfolioStudy[pGroup],a=g.base.blend,e=g.base.equal,s=g[pMode],q=g.quality,all=portfolioStudy.every(r=>r.gate.every(Boolean));
 return `${p4Panel()}${p3Panel()}<h2>含黄金组合 · P1 与 P2</h2><div class="qSwitch">${['原基金组 A','跨基金组 B'].map((n,i)=>`<button class="choice ${i===pGroup?'active':''}" aria-pressed="${i===pGroup}" onclick="pSelect(${i})">${n}</button>`).join('')}</div>
 <p class="qScope muted">${qAssets[pGroup].map((n,i)=>n+' '+g.codes[i].slice(2)).join(' · ')}<br>历史区间 ${g.fromDay} 至 ${g.asOf}。每组独立 1 万元虚拟资金。两组历史都已看过，非盲测。</p>
 <div class="grid"><article class="hero"><small>P1 融合模型 · 历史期末资产</small><div class="big">${money(a.end)}</div><p>相对月度等权 ${a.end>=e.end?'多':'少'} ${money(Math.abs(a.end-e.end))}</p>${pPlot(g)}
 <div class="stats"><div><small>最大回撤</small><b>${pc(a.dd)}</b></div><div><small>佣金与滑点</small><b>${money(a.cost)}</b></div><div><small>平均仓位</small><b>${fmt(a.exposure*100,1)}%</b></div></div>
 <p class="muted">日收盘估值曲线，不是未来预测，也不代表真实可成交。现金不计息。</p></article>
 <article><div class="row"><h2>冻结验收</h2><span class="tag">${g.gate.filter(Boolean).length}/9</span></div>
 ${pGate.map((n,i)=>`<div class="qVerdict"><span>${n}</span><b class="${g.gate[i]?'okQ':'failQ'}">${g.gate[i]?'通过':'未过'}</b></div>`).join('')}
 <p class="warn">${all?'两组历史通过，仅可观察':'整体未通过验收，不升级主策略'}。不能事后选择最优模型。原前瞻规则保持不变。</p></article></div>
 ${p2Panel()}
 <article><h2>两组与基准总览</h2>${table(['基金组','融合收益','等权收益','融合回撤','去黄金收益','验收'],portfolioStudy.map((v,i)=>['组 '+['A','B'][i],num(v.base.blend.ret),num(v.base.equal.ret),pc(v.base.blend.dd),num(v.noGold.blend.ret),v.gate.filter(Boolean).length+'/9']))}
 <p class="muted">两组共享市场环境。黄金敞口可能解释主要收益，历史并不能证明股票预测能力。</p></article>
 <article><h2>压力与模块消融</h2><div class="qModes actions">${Object.entries(pModes).map(([k,n])=>`<button class="choice ${pMode===k?'active':''}" onclick="pMode='${k}';render()">${n}</button>`).join('')}</div>
 <p class="muted sp">同样的本金及时间，每笔最低 5 元、万五佣金及万一滑点；目标份额为整手。延迟不重新计算信号，去黄金留现金。表格可左右滑动。</p>
 ${table(['方案','累计收益','最大回撤','期末资产','总成本','平均仓位','亏损年窗'],pKeys.map(k=>[pNames[k],num(s[k].ret),pc(s[k].dd),money(s[k].end),money(s[k].cost),fmt(s[k].exposure*100,1)+'%',s[k].redYears+'/'+s[k].years]))}</article>
 <div class="two"><article><h2>各年重新投入 1 万元</h2>
 ${table(['年份','融合','等权','持有','仅风险'],g.annual.map(r=>[r[0].slice(0,4)+(r[0].startsWith('2026')?'（未满）':''),...[1,2,3,8].map(i=>num(r[i]/10000-1))]))}
 <p class="muted">2026 年截至 12 月 25 日，年初重新从空仓开始。完整月份亏损 ${a.redMonths}/${a.months}。每个年度区间不代表独立市场。</p></article>
 <article><h2>滚动一年有多少次亏损</h2><p>融合 ${a.redYears}/${a.years} 次，等权 ${e.redYears}/${e.years} 次。最差 ${a.worst[0]} 至 ${a.worst[1]} 为 ${num(a.worst[2])}。</p>
 <div class="heat" id="pHeat">${g.windows.map((r,i)=>`<button class="${r[2]<0?'loss':'gain'}" aria-pressed="${i===pWindow}" aria-label="${r[0]} 至 ${r[1]} ${pc(r[2])}" onclick="pPick(${i})"></button>`).join('')}</div>
 <div id="pWindow">${pWindowInfo()}</div><p class="muted">滚动区间重叠，不是未来亏损概率，也不是每月重新建仓。</p></article></div>
 <article><h2>预测的是风险，不是收益</h2>
 <p>用最近 20 日及 60 日价格变化预测未来 20 个交易日的年化波动；比较简单 60 日估计。波动高时减预算，涨跌趋势不一致时保留更多现金。</p>
 ${table(['历史已到期预测','P1 误差','简单估计误差'],portfolioStudy.map((v,i)=>['组 '+['A','B'][i]+'（'+v.quality.rows.length+' 期）',fmt(v.quality.mae[0]*100,2)+' 个百分点',fmt(v.quality.mae[1]*100,2)+' 个百分点']))}
 <p class="info">最新历史输入是 ${g.asOf}，离线风险快照预测年化波动 ${fmt(g.preview.pred*100,1)}%，独立前瞻结算见下方。不是当前实时买卖信号。P1 暂不生成新模拟订单。</p>
 <div id="pLive">${pLivePanel()}</div><div class="actions"><button class="soft" onclick="pFetch()">核对 P1 前瞻记录</button><button class="soft" onclick="go(4)">更新双源收盘</button><button class="soft" onclick="go(8)">去方向盲测</button></div>
 <details><summary>查看各月冻结规则的历史判断</summary>${table(['上一收盘','融合总目标仓位','风险缩仓比例','预计波动'],g.signal.map(s=>[s.day,fmt(s.weights.blend.reduce((x,y)=>x+y,0)*100,1)+'%',fmt(s.scale*100,1)+'%',fmt(s.pred*100,1)+'%']))}</details>
 </article>
 <article><h2>研究与复现</h2>
 <ul><li>${link('https://doi.org/10.1016/j.jfineco.2011.11.003','时间序列动量 · 2012')}</li><li>${link('https://www.nber.org/papers/w22208','波动管理 · 2017')}</li><li>${link('https://doi.org/10.1016/j.jfineco.2020.04.015','波动管理反证 · 2020')}</li><li>${link('https://doi.org/10.1093/rfs/hhm075','简单等权对照 · 2009')}</li><li>${link('https://escholarship.org/uc/item/4w1110bb','回测过拟合概率')}</li></ul>
 <p>第22版先冻结规则，第23版回放。使用原始腾讯日线与既有分红、拆并校验。证券 ETF 512880 的复权仍有来源限制。历史回放验证 77,248 条逐日余额、1,064 条订单、120 次信号与 20 个未来价格扰动点。缺少盘口及实际交易数据，不能保证成交。所有实盘接口禁用。</p>
 <div class="actions"><button onclick="pExport(0)">导出全部压力结果</button><button onclick="pExport(1)">导出判断与评分</button><button onclick="pExport(2)">导出滚动区间</button></div></article>`
}
function pExport(type){
 const g=portfolioStudy[pGroup],prefix='P1-组'+(pGroup?'B':'A');
 if(type===0)csv(prefix+'-压力',[['情景','方案','期末资产','收益','回撤','成本','仓位','亏损年窗','年窗数'],...Object.keys(pModes).flatMap(mode=>pKeys.map(k=>{const a=g[mode][k];return [pModes[mode],pNames[k],a.end,a.ret,a.dd,a.cost,a.exposure,a.redYears,a.years]}))]);
 if(type===1)csv(prefix+'-历史判断',[['判断日',...g.codes.map(c=>c+'目标权重'),'风险预测','简单预测','标签日','实际波动'],...g.signal.map(a=>{const q=g.quality.rows.find(r=>r[0]===a.day);return [a.day,...a.weights.blend,a.pred,a.naive,q?.[1]||'',q?.[4]??'']})]);
 if(type===2)csv(prefix+'-滚动年窗',[['开始','结束',...pKeys.map(k=>pNames[k])],...g.windows])
}

