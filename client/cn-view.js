'use strict';
const cnNames=['风险模型','固定六成','买入持有','简单控仓','低目标 8%','高目标 12%'],cnKeys=['model','fixed','hold','naive','low','high'];
const cnFunds=['沪深 300 · 510300','上证 50 · 510050'];
let cnIndex=0,cnMode='base',cnMonth=-1;
function cnChart(rows){
 const tracks=[[2,'#f2b578'],[1,'#85f7d2']];
 const series=[[0,10000,10000],...rows];
 const x=i=>51+i*423/144, y=a=>155-(a-7000)*130/12000;
 return `<svg class="longPlot" viewBox="0 0 488 191" role="img" aria-label="风险模型与固定六成的逐月资产对比，单位元">
 ${[8000,10000,14000,18000].map(v=>`<text x="45" y="${y(v)+5}" text-anchor="end">${v}</text><path d="M51 ${y(v)}H474" stroke="#cafff5" opacity=".25" stroke-dasharray="3 4"/>`).join('')}
 ${[0,36,72,108,144].map((v,i)=>`<text y="184" text-anchor="${i===4?'end':'middle'}" x="${x(v)}">${i===4?'2026末':2015+v/12}</text>`).join('')}
 ${tracks.map(([k,col])=>`<polyline points="${series.map((r,j)=>x(j).toFixed(1)+','+y(r[k]).toFixed(1)).join(' ')}" stroke="${col}" fill="none" stroke-width="2.7" stroke-linejoin="round"/>`).join('')}</svg>
 <div class="legend">${tracks.reverse().map(([k,col])=>`<span><i class="dot" style="background:${col}"></i>${cnNames[k-1]} ${pc(series.at(-1)[k]/10000-1)}</span>`).join('')}</div>`
}
function cnWindow(){
 const r=cnStudy[cnIndex].roll[cnMonth];
 return `<div class="row"><strong>${r[0]} 至 ${r[1]}</strong><b>${num(r[2]/10000-1)}</b></div><p>1 万元变成 ${money(r[2])}，固定六成为 ${money(r[3])}，买入持有为 ${money(r[4])}。</p>`
}
function cnChoose(j){
 cnMonth=j;$('cnSlice').innerHTML=cnWindow();
 [...document.querySelectorAll('#cnHeat button')].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===j)))
}
function cnTable(){
 const t=cnStudy[cnIndex][cnMode];
 return `<div class="studyChoices qModes">${Object.entries({base:'常规费用',double:'费用加倍',late:'晚一天执行',sina:'换新浪价格'}).map(([k,n])=>`<button class="choice ${k===cnMode?'active':''}" aria-pressed="${k===cnMode}" onclick="cnMode='${k}';$('cnTables').innerHTML=cnTable()">${n}</button>`).join('')}</div>
 <p class="muted">${{base:'每笔佣金万五，最低 5 元，另计不利滑点万一。',double:'费率、最低收费和滑点同时加倍。',late:'同一计划推迟一个交易日开盘执行。',sina:'按新浪开收盘价从头训练和回测，分红表相同。'}[cnMode]} 左右滑动查看全表。</p>
 ${table(['方案','累计收益','最大回撤','期末资产','平均仓位','佣金和滑点','笔数'],[...cnKeys.map((key,i)=>{const s=t[key];return [cnNames[i],num(s.end/10000-1),pc(s.dd),money(s.end),fmt(s.exposure*100,1)+'%',money(s.fee+s.slip),s.orders]}),['现金','0%','0%',money(10000),'0%','0','0']],0)}`
}
function cnPage(){
 const g=cnStudy[cnIndex],a=g.base.model;
 const rows=g.roll,loss=rows.filter(r=>r[2]<10000).length,worst=rows.reduce((j,r,i)=>r[2]<rows[j][2]?i:j,0);
 if(cnMonth<0)cnMonth=worst;
 const tests=['常规费用下超过固定六成','成本加倍后超过固定六成','最大回撤不超过 15%','一年亏损比例不超过三分之一','期末超过简单控仓','波动估计误差低于简单控仓'];
 return `<div class="qSwitch cnSwitch">${cnFunds.map((v,i)=>`<button aria-pressed="${i===cnIndex}" class="choice ${i===cnIndex?'active':''}" onclick="cnIndex=${i};cnMonth=-1;cnMode='base';render()">${v}</button>`).join('')}</div>
 <p class="muted qScope">${cnIndex?'只在沪深 300 上训练，用上证 50 检验。两只基金成份重合。':'只用当时已到期的数据逐月训练，另用上证 50 检验。'}每组独立模拟 1 万元，只持有一只股票 ETF 和现金。</p>
 <div class="grid"><article class="hero"><div class="row"><small>常规费用 · 模拟期末资产</small><span class="studyTag">未通过验收</span></div>
 <div class="big">${money(a.end)}</div><p>近 12 年累计 ${pc(a.end/10000-1)}，折合年化约 ${pc(Math.pow(a.end/10000,365.25/((Date.parse('2026-12-25')-Date.parse('2015-01-05'))/86400000))-1)}。</p>
 ${cnChart(g.curve)}<div class="stats"><div><small>最大回撤</small><b>${pc(a.dd)}</b></div><div><small>平均仓位</small><b>${fmt(a.exposure*100,1)}%</b></div><div><small>佣金与滑点</small><b>${money(a.fee+a.slip)}</b></div></div>
 <p class="muted">图按月末取样，回撤按每日收盘计算。未扣期末清仓费。</p></article>
 <article><div class="row"><h2>能稳定赚钱吗？</h2><span class="tag">${g.passes.filter(Boolean).length} / 6 项</span></div>
 <p class="warn">证据不足。从 ${a.peak} 到 ${a.trough}，每 1 万元峰值资产一度缩水约 ${money(-10000*a.dd)}。</p>
 ${tests.map((s,i)=>`<div class="qVerdict"><span>${s}</span><b class="${g.passes[i]?'okQ':'failQ'}">${g.passes[i]?'通过':'未过'}</b></div>`).join('')}
 <p class="muted sp">两组须同时通过。目标年化波动率 10% 用于调节仓位，亏损仍可能超过 10%。</p></article></div>
 <section id="cnLive">${cnNow()}</section>
 <div class="two"><article><h2>只投一年，可能亏多少？</h2><p class="sp">按月换起点，${rows.length} 段里有 <strong>${loss} 段亏损</strong>。最差的 1 万元亏了 ${money(10000-rows[worst][2])}。</p>
 <p class="muted sp">点格子看明细。每行从 1 月排到 12 月，起始年为 2015 至 2025。橙色亏损，青色未亏。</p>
 <div class="heat" id="cnHeat">${rows.map((r,i)=>`<button aria-label="${r[0]} 起 ${pc(r[2]/10000-1)}" aria-pressed="${i===cnMonth}" class="${r[2]<10000?'loss':'gain'}" onclick="cnChoose(${i})"></button>`).join('')}</div>
 <div id="cnSlice">${cnWindow()}</div><button class="soft sp" onclick="cnChoose(${worst})">回到最差一年</button>
 <p class="muted sp">每段重新投入 1 万元。区间重叠，亏损次数无法用来推算未来概率。</p></article>
 <article><h2>每年从头开始</h2><p class="muted sp">当年首个交易日投入，2026 年算到 12 月 25 日。</p>
 ${table(['年份','风险模型','固定六成','买入持有'],g.years.map(r=>[r[0].slice(0,4),...r.slice(2,5).map(x=>num(x/10000-1))]))}</article></div>
 <article><h2>换个条件，还有优势吗？</h2><div id="cnTables">${cnTable()}</div>
 <p class="info">固定六成每月检查，偏离目标不足 10 个百分点不动。简单控仓按过去 20 天波动调仓。8% 和 12% 是预设的波动目标。切换条件只改变本表。</p></article>
 <article><h2>它学会了什么？</h2><p class="sp">用过去价格波动、回撤和涨跌估计未来 20 个交易日的波动幅度。波动越大，目标仓位越低，最高 80%。模型不预测涨跌。</p>
 <p class="sp">在 ${g.mature} 个到期月份，模型平均误差 ${fmt(g.errors[0]*100)} 个百分点，直接沿用过去 20 日波动的误差 ${fmt(g.errors[1]*100)} 个百分点。误差更小仍可能少赚。</p>
 <details><summary>数据、成交和训练限制</summary><p class="sp">2013 年起预热，按月扩展训练，标签与判断隔开至少五个交易日。样本重叠。腾讯和新浪各 6,790 笔开盘价一致，13 笔收盘价不同，最大差 0.005 元。分红按天天基金记录交叉检查，除息确认，到账日末转现金。</p>
 <p>月末收盘算出目标，下一交易日开盘模拟。100 份一手，买不起就减量，现金不计息。开盘涨幅达到 9.9% 暂不买，跌幅达到 9.9% 暂不卖。无法还原排队、停牌细节和真实成交。规则未替换任何原有模拟账户。</p></details>
 <div class="actions sp">${['训练明细','一年区间','模拟流水','逐日资产'].map((n,i)=>`<button onclick="cnExport(${i})">${n}</button>`).join('')}</div>
 <p class="muted sp">导出当前基金的常规费用结果。全部为历史研究。</p></article>`
}
async function cnExport(type){
 const i=cnIndex,r=cnStudy[i],name=i?'510050':'510300';
 if(type===0)return csv(name+'训练',[['判断日','标签截至','样本数','估计年化波动','过去20日年化波动','随后20日年化波动'],...r.signals]);
 if(type===1)return csv(name+'区间',[['起始','结束',...cnNames],...r.roll]);
 try{
  const resp=await fetch('/cn-log.json');if(!resp.ok)throw Error();
  const book=(await resp.json())[i];
  const row=type===2?['方案','信号','模拟日','目标比例','计划份额变化','模拟份额变化','估价元','佣金元','余款元','持仓份额']:['方案','日期','资产元','现金元','持仓份额','应收元'];
  csv(name+(type===2?'流水':'逐日'),[row,...cnKeys.flatMap((key,j)=>type===2?book[key].log.map(a=>[cnNames[j],...a.slice(0,5),a[5]/1000,a[6]/100,a[7]/100,a[8]]):book[key].daily.map(([d,v,c,q,b])=>[cnNames[j],d,v/100,c/100,q,b/100]))])
 }catch{notify('账本未载入，请重试')}
}

let cnState=null,cnLoading=false,cnAt=0;
function cnNow(){
 const r=cnState,t=r?.ledger?.timeline?.at(-1),v=t?.output[cnIndex];
 const stale=t&&marketTime().close!==t.day;
 let message=({verified:'12 月 25 日两只 ETF 开收盘已通过双源核对。新记录 0 条，每个账户持有 1 万元虚拟现金。',gap:'收盘记录有缺口，暂停推演。',action:'昨收出现变化，请先核查分红或拆分。已暂停推演。',dual:'两家报价未完成核对，未写入新记录。',error:'未能读取记录，暂停显示。'})[r?.state];
 const text=cnLoading?'核对中…':message||(!r?'等待核对':!t?'尚无新收盘记录，四组各有 1 万元虚拟现金。':stale?'未取得最新收盘，仅显示上次留档。':'已核对至 '+t.day+'，共 '+r.entries.length+' 个交易日。');
 return `<article><div class="row"><h2>新数据模拟 · ${cnIndex?'510050':'510300'}</h2><button class="soft" onclick="cnRead(true)" ${cnLoading?'disabled':''}>核对收盘</button></div>
 <p class="sp">${text}</p>
 ${v?table(['方案','收盘资产','现金','份额','累计佣金'],v.accounts.map((a,j)=>[cnNames[j],money(a.nav/100),money(a.cash/100),a.q,money(a.fees/100)]),0):''}
 ${v&&!cnLoading&&!message&&!stale&&v.forecast?`<p class="info">月末估计的年化波动率为 ${fmt(v.forecast[0]*100)}%。风险模型下一交易日模拟份额变化为 ${v.accounts[0].pending} 份，尚未成交。</p>`:''}
 <p class="muted sp">2026-12-25 后只用新收盘，参数冻结。月末生成计划，下一交易日收盘核对开盘模拟。需要逐个交易日留档。自动任务暂停期间，收盘后打开「今日」或「风控」可核对。缺日不补造。</p>
 ${t?'<button class="soft sp" onclick="file(\'CN1-前瞻备份.json\',JSON.stringify(cnState))">备份两组前瞻记录</button>':''}</article>`
}
async function cnRead(force=false){
 if(cnLoading||typeof fetch!=='function'||typeof location==='undefined'||document.hidden)return;
 const clock=marketTime(),post=!!clock.close&&clock.close>'2026-12-25'&&!clock.watching&&!(clock.date===clock.next&&clock.m>=555);
 if(!force&&cnAt&&Date.now()-cnAt<180000&&clock.close===cnState?.ledger?.last)return;
 cnLoading=true;bPaint();
 if(page===7)$('cnLive').innerHTML=cnNow();
 try{
  const res=await fetch('/api/cn',{method:post?'POST':'GET',headers:{'X-Research':'CN1'},cache:'no-store',signal:AbortSignal.timeout(16000)});
  if(!res.ok)throw Error();
  const r=await res.json();
  if(!Array.isArray(r.entries)||!Array.isArray(r.ledger.timeline)||r.entries.length<r.ledger.timeline.length)throw Error();
  cnState=r;cnAt=Date.now()
 }catch{cnState={state:'error'}}finally{cnLoading=false;bPaint()}
 if(page===7)$('cnLive').innerHTML=cnNow()
}
