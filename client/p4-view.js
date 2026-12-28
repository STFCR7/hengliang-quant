'use strict';
let p4Group='D',p4Case='base';
const p4Names={lw:'收缩最小波动',equal:'六成等权',inverse:'逆波动',sample:'样本最小波动',hold:'六成起持',cash:'现金'};
const p4Groups={A:'A · 宽基红利',B:'B · 宽基证券',C:'C · 早期宽基',D:'D · 新行业'};
const p4Rules=['盈利且超过等权与持有','实际波动低于等权','回撤不深于等权','一年亏损次数与最差结果不弱于等权','一年收益中位数为正且胜等权','四种压力均盈利','月收益差区间下界为正','波动预测误差不高于样本法'];
function p4Select(group,mode){
 if(!Object.hasOwn(p4Study,group)||!Object.hasOwn(p3Modes,mode))return;
 p4Group=group;p4Case=mode;$('p4Results').innerHTML=p4Results()
}
function p4Results(){
 const g=p4Study[p4Group],r=g.cases[p4Case],f=g.forecast,x=r.lw.full,y=r.equal.full;
 const switcher=(labels,group)=>Object.entries(labels).map(([key,label])=>{
 const active=(group?p4Group:p4Case)===key;
 return `<button class="choice ${active?'active':''}" aria-pressed="${active}" onclick="p4Select('${group?key:p4Group}','${group?p4Case:key}')">${label}</button>`
 }).join('');
 return `<div class="actions qModes">${switcher(p4Groups,true)}</div>
 <p class="muted sp">${x.start} 至 ${x.end}　·　${g.codes.map(v=>v.slice(2)).join(' / ')}　·　全情景验收 ${g.gate.filter(Boolean).length}/8 项</p>
 <div class="actions qModes">${switcher(p3Modes,false)}</div>
 <p class="sp">${p3Modes[p4Case]}下，初始 1 万元，收缩最小波动退出后为 <b>${money(x.net)}</b>，比等权${x.net>=y.net?'多':'少'} ${money(Math.abs(x.net-y.net))}。</p>
 ${table(['连续账户','累计收益','最大回撤','年化波动','平均仓位','总费用'],Object.entries(p4Names).map(([k,n])=>{const t=r[k].full;return [n,num(t.net/10000-1),pc(t.dd),fmt(100*t.vol)+'%',fmt(100*t.weight)+'%',money(t.cost)]}),0)}
 <p class="muted">净值已扣模拟佣金、滑点和估算退出成本。每月首个交易日按前收确定目标，整手与免调仓区会使实际持仓不同。表格可横向滚动。</p>
 <details><summary>不同月份入场，满一年后结果如何？</summary>
 ${table(['方案','亏损次数','中位收益','最差收益','最差起点'],Object.entries(p4Names).map(([k,n])=>{const t=r[k];return [n,t.loss+'/'+g.count,num(t.median/10000-1),num(t.worst/10000-1),k==='cash'?'—':t.when.slice(0,7)]}),0)}
 <p class="muted">每个起点从空仓开始。相邻一年窗口共享 11 个月，不能当作独立样本。</p></details>
 <details><summary>波动预测与收益优势分开检验</summary><p>按相同的目标权重，对比下一完整月的实际年化波动。${f.rows.length} 个月平均绝对误差为收缩法 ${fmt(f.mae[0]*100,3)}、样本法 ${fmt(f.mae[1]*100,3)} 个百分点。只检验波动幅度。</p>
 <p>常规情景下，较等权的月均收益差 ${fmt(100*g.paired.mean,3)} 个百分点。配对重抽 95% 区间为 ${fmt(100*g.paired.band[0],3)} 至 ${fmt(100*g.paired.band[1],3)} 个百分点。区间覆盖零，优势未获证实。</p>
 ${p4Rules.map((n,i)=>`<div class="qVerdict"><span>${n}</span><b class="${g.gate[i]?'okQ':'failQ'}">${g.gate[i]?'通过':'未过'}</b></div>`).join('')}</details>
 <details><summary>导出本组历史记录</summary><div class="actions">${['各情景对照','常规一年窗口','波动误差','历史计划仓位'].map((v,i)=>`<button class="soft" onclick="p4Export(${i})">${v}</button>`).join('')}</div></details>`
}
function p4Export(i){
 const g=p4Study[p4Group],rows=[
 [['情景','方案','退出净值元','回撤比例','波动比例','总成本元','一年亏损数','窗口数'],...Object.entries(g.cases).flatMap(([m,arms])=>Object.entries(arms).map(([k,a])=>[p3Modes[m],p4Names[k],a.full.net,a.full.dd,a.full.vol,a.full.cost,a.loss,g.count]))],
 [['开始','结束',...Object.values(p4Names)],...g.windows],
 [['信号日','期末','收缩预测','样本预测','实际年化'],...g.forecast.rows],
 [['信号日','计划日','收缩系数',...g.codes],...g.decisions]
 ];
 csv('P4-'+p4Group+'-'+['情景','一年窗口净值元','波动','仓位'][i],rows[i])
}
function p4Panel(){
 return `<article><div class="row"><h2>同样六成股票，分散风险有用吗？</h2><span class="studyTag">P4 · 未通过</span></div>
 <p class="sp">四组的年化波动均低于等权，扣费后收益只有两组领先。新增银行、军工和酒类 ETF 组合，常规情景累计赚 15.30 元，双倍成本下亏 98.20 元。保持原模拟策略。</p>
 <p class="info">过去 120 个交易日的涨跌关系用来分配六成股票预算。收缩法减弱短期样本中极端估计的影响，单只基金的权重也有限制。</p>
 <section id="p4Results">${p4Results()}</section>
 <details><summary>研究来源与适用范围</summary>
 <p>${link('https://www.msci.com/indexes/documents/methodology/2_MSCI_Minimum_Volatility_Indexes_Methodology_20250725.pdf','MSCI 最小波动指数')} 给出有约束的组合思路。${link('https://doi.org/10.1016/S0047-259X(03)00096-4','Ledoit 与 Wolf')} 研究如何让协方差估计更稳定。${link('https://doi.org/10.1093/rfs/hhm075','等权比较研究')} 提醒我们衡量复杂方法带来的增量。</p>
 <p>V32 冻结规则，V33 历史检验。A、B、D 同期，C 为较早时段。D 组 1,328 个交易日的开收盘由腾讯和新浪核对。新标的仍有存续偏差，不算未来盲测。未计税息与真实盘口。</p></details></article>`
}
