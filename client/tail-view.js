'use strict';
const tailFunds=['沪深300','上证50','主要消费','沪深300医药'];
const tailLabels=['T1 下行模型','T2 历史情景','固定六成','简单控仓','十月均线','买入持有','全现金'];
let tailIndex=0,tailMode='base',tailMonth=-1;
const tailScore=x=>fmt(x,5);
function tailSelect(i){
 tailIndex=i;tailMonth=-1;render()
}
function tailRows(mode){
 const a=tailStudy[tailIndex][mode],b=scenarioStudy[tailIndex][mode];
 return [a.risk,b.risk,a.fixed,a.simple,a.trend,a.hold,{end:10000,dd:0,orders:0,fee:0,slip:0,exposure:0}]
}
function tailTable(){
 const rows=tailRows(tailMode);
 return `<div class="studyChoices qModes">${Object.entries({base:'常规费用',double:'费用加倍',late:'晚一天成交'}).map(([key,label])=>`<button aria-pressed="${tailMode===key}" class="choice ${tailMode===key?'active':''}" onclick="tailMode='${key}';$('tailCompare').innerHTML=tailTable()">${label}</button>`).join('')}</div>
 <p class="muted">${{base:'佣金万五，最低每笔 5 元，单边滑点万一不利取整。',double:'费率、最低费用和滑点加倍。',late:'不使用追加行情修改原计划，延后一日执行。'}[tailMode]} 期末未扣清仓费用。</p>
 ${table(['方法','累计收益','最大回撤','期末资产','平均仓位','费用及滑点','笔数'],rows.map((s,i)=>[tailLabels[i],num(s.end/10000-1),pc(s.dd),money(s.end),fmt(s.exposure*100,1)+'%',money(s.fee+s.slip),s.orders]))}`
}
function tailWindow(){
 const a=scenarioStudy[tailIndex],t=tailStudy[tailIndex],r=a.roll[tailMonth],z=t.roll[tailMonth];
 return `<strong>${r[0]} 至 ${r[1]}</strong><p>T2 期末 ${money(r[2])}（${pc(r[2]/10000-1)}），T1 为 ${money(z[2])}，固定六成 ${money(r[3])}。</p>`
}
function tailWindowChoose(i){
 tailMonth=i;$('tailWindow').innerHTML=tailWindow();
 [...document.querySelectorAll('#tailHeat button')].forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)))
}
function tailPage(){
 const a=tailStudy[tailIndex],b=scenarioStudy[tailIndex],p=a.quality,q=b.quality,worst=b.roll.reduce((j,r,i)=>r[2]<b.roll[j][2]?i:j,0);
 if(tailMonth<0)tailMonth=worst;
 const checks=['误差低于历史事件率','改善区间下界高于零','净资产超过两种控仓基准','最大回撤不超过15%','双倍费用超过固定六成','一年亏损比例不超过三分之一'];
 return `<div class="tailFund">${tailFunds.map((name,i)=>`<button class="choice ${tailIndex===i?'active':''}" aria-pressed="${tailIndex===i}" onclick="tailSelect(${i})">${name}<small>${tailStudy[i].code.slice(2)}</small></button>`).join('')}</div>
 <p class="muted qScope">${b.phases[0][0]} 至 2026-11-30 · 每组各用 1 万元虚拟资金。只有沪深300参与拟合，其余用于跨基金检验。全部为已见历史研究，模型不参与原有账户调仓。</p>
 <div class="grid"><article class="hero"><div class="row"><small>T2 历史下行风险情景</small><span class="studyTag">未通过验收</span></div>
 <div class="big">${q.hit} / ${q.events}</div><p>次实际下跌事件提前发出警戒。原 T1 命中 ${p.hit} 次。事件指下一月任一日收盘较上月末含息跌幅达到5%。</p>
 <div class="tailBar" role="img" aria-label="实际下跌事件的命中和漏报"><i style="width:${q.hit/q.events*100}%"></i></div>
 <div class="stats"><div><small>漏报</small><b>${q.miss} 次</b></div><div><small>误报</small><b>${q.false} 次</b></div><div><small>期末资产</small><b>${money(b.base.risk.end)}</b></div></div>
 <p class="muted sp">警戒概率预先固定35%。警戒时目标仓位30%，否则60%。不能据此判断未来涨跌。</p></article>
 <article><h2>预测能力与验收</h2>
 ${table(['评价','T1','T2'],[['概率误差（越小越好）',tailScore(p.score),tailScore(q.score)],['历史比例基准',tailScore(p.naive),tailScore(q.naive)],['风险排序 AUC',fmt(b.firstAUC,3),fmt(b.secondAUC,3)],['警戒总数',p.alerts,q.alerts],['漏报',p.miss,q.miss],['误报',p.false,q.false]])}
 <p class="sp muted">AUC 接近 0.5 表示排序接近随机。概率误差为 Brier 分数。T2 相对基准改善的分块重抽区间 ${tailScore(q.band[0])} 至 ${tailScore(q.band[1])}，包含零。</p>
 ${checks.map((label,i)=>`<div class="qVerdict"><span>${label}</span><b class="${b.passes[i]?'okQ':'failQ'}">${b.passes[i]?'通过':'未过'}</b></div>`).join('')}
 <p class="warn">四组必须全部满足六项条件。当前 ${b.passes.filter(Boolean).length}/6，不能成为主策略。</p></article></div>
 <article><h2>四组结果总览</h2>
 ${table(['基金','下跌事件','T1 命中','T2 命中','T2 期末','T2 回撤'],scenarioStudy.map((r,i)=>[tailFunds[i],r.quality.events,tailStudy[i].quality.hit,r.quality.hit,money(r.base.risk.end),pc(r.base.risk.dd)]),tailIndex)}
 <p class="muted">消费 ETF 2013 年起有连续数据，医药因停牌及拆分只保留 2021-06-28 起连续区间，2022-04 才开始模拟，区间不同不能直接排名。</p></article>
 <article><h2>同样的资金和费用，谁表现更好？</h2><div id="tailCompare">${tailTable()}</div></article>
 <div class="two"><article><h2>分阶段重新投入</h2>
 ${table(['期间','T1','T2','固定六成','十月均线','持有'],b.phases.map((r,i)=>[r[0].slice(0,7)+' 至 '+r[1].slice(0,7),num(a.phases[i][2]/10000-1),num(r[2]/10000-1),num(r[3]/10000-1),num(r[5]/10000-1),num(r[6]/10000-1)]))}
 <p class="muted">每个阶段重新投入 1 万元，历史曾经领先的规则也可能失效。</p></article>
 <article><h2>从任意月份开始投一年</h2><p>${b.roll.length} 个完整滚动区间中，T2 有 <b>${b.roll.filter(r=>r[2]<10000).length} 次亏损</b>。</p>
 <div class="heat" id="tailHeat">${b.roll.map((r,i)=>`<button aria-label="${r[0]} 起 ${pc(r[2]/10000-1)}" class="${r[2]<10000?'loss':'gain'}" aria-pressed="${tailMonth===i}" onclick="tailWindowChoose(${i})"></button>`).join('')}</div>
 <div id="tailWindow">${tailWindow()}</div><button class="soft sp" onclick="tailWindowChoose(${worst})">查看最差区间</button>
 <p class="muted sp">滚动窗口互相重叠，次数并非未来亏损概率。橙色亏损，青色未亏。</p></article></div>
 <article><h2>论文与失败原因</h2><p class="sp">T1 借鉴涨跌波动分解，T2 借鉴按当前波动率调整历史情景。采用日线数据和月度目标，与原论文的市场、频率和条件有差异，属于改编检验。十月均线是固定公开方法的对照。</p>
 <ul><li>${link('https://public.econ.duke.edu/~ap172/Patton_Sheppard_REStat_2015.pdf','Patton 与 Sheppard · 涨跌波动分解')}</li><li>${link('https://www.risk.net/journal-of-risk/2161156/incorporating-volatility-updating-into-the-historical-simulation-method-for-value-at-risk','Hull 与 White · 波动率调整的历史模拟')}</li><li>${link('https://ssrn.com/abstract=962461','Faber · 十个月均线')}</li><li>${link('https://ideas.repec.org/a/eee/pacfin/v84y2024ics0927538x24000295.html','Chuang 等 · A 股技术规则与费用')}</li></ul>
 <details><summary>数据、成交及反作弊说明</summary><p class="sp">腾讯、新浪、天天基金与拆分公告。每月仅使用此前到期并隔开至少五个交易日的沪深300样本。双倍成本和延期保持同一原始判断。消费份额一拆四另计，医药仅使用复牌后历史。历史回放不等于实盘成交，未复原盘口、不计现金利息。规则预先保存于第19、20版。两次实验共独立核对54,462条每日账户记录和898个事件标签，另测试删改未来行情。重复使用历史意味着仍有样本选择偏差。</p></details>
 <div class="actions sp"><button onclick="tailExport(0)">全部判断</button><button onclick="tailExport(1)">一年区间</button><button onclick="tailExport(2)">交易流水</button></div>
 <p class="muted sp">导出当前基金的两种模型与对照，交易明细为常规费用情景。未来评分仍在原盲测页，独立留存。</p><button onclick="go(8)" class="soft">查看未来盲测</button></article>`
}
async function tailExport(type){
 const a=tailStudy[tailIndex],b=scenarioStudy[tailIndex],name=a.code.slice(2);
 if(type===0)return csv(name+'-下行预测',[['模型','判断日','训练标签截至','样本数','概率','基准','退回基准','20日波动率','十月均线差','实际事件','到期'],...a.signals.map(r=>['T1',...r]),...b.signals.map(r=>['T2',...r])]);
 if(type===1)return csv(name+'-一年滚动',[['开始','结束',...tailLabels.slice(0,6)],...b.roll.map((r,i)=>[r[0],r[1],a.roll[i][2],...r.slice(2)])]);
 try{
  const i=tailIndex;const resp=await fetch('/tail-orders.json');if(!resp.ok)throw Error();const d=(await resp.json())[i];
  const labels={risk:tailLabels[0],scenario:tailLabels[1],fixed:tailLabels[2],simple:tailLabels[3],trend:tailLabels[4],hold:tailLabels[5]};
  csv(name+'-下行流水',[['方法','判断日','模拟日','目标比例','计划份额变化','模拟份额变化','估价元','佣金元','现金元','持仓份额'],...d.flatMap(([k,rows])=>rows.map(row=>[labels[k],...row]))])
 }catch{notify('流水暂不可用，请重试')}
}
