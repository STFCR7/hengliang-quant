'use strict';
let p3Group='A',p3Case='base';
const p3Labels={p3:'趋势控仓',risk:'仅控波动',fixed:'固定四成',hold:'六成起持',cash:'现金'};
const p3Modes={base:'常规',double:'双倍成本',late:'晚一天',joint:'双倍且延迟',floor:'拆并向下取整'};
const p3Tests=['扣费后盈利且超过仅控波动及固定四成','回撤不深于仅控波动','新投入亏损次数不多于两项对照','最差一年不弱于仅控波动','新投入中位数盈利且优于仅控波动','双倍成本及延迟分别盈利','双倍且延迟、拆并向下取整分别盈利','月均收益差区间下界大于零'];
function p3Select(group,mode){
 if(!Object.hasOwn(p3Study,group)||!Object.hasOwn(p3Modes,mode))return;
 p3Group=group;p3Case=mode;$('p3Results').innerHTML=p3Results()
}
function p3CSV(kind){
 const g=p3Study[p3Group];
 const rows=kind==='windows'?[['入场','截止',...Object.values(p3Labels)],...g.windows]:
 kind==='months'?[['月份','趋势盈亏元','对照盈亏元','差额元','趋势平均仓位比例','对照平均仓位比例'],...p3Months[p3Group]]:
 [['信号日','计划日','120日平均收益','60日年化波动','趋势目标仓位','仅控波动目标仓位'],...g.decisions];
 csv('P3-'+p3Group+'-常规-'+kind,rows)
}
function p3Results(){
 const g=p3Study[p3Group],r=g.cases[p3Case],x=r.p3.full,y=r.risk.full;
 const rows=p3Months[p3Group],low=rows.reduce((a,b)=>a[3]<b[3]?a:b),pair=g.paired;
 const b=g.cases.base.p3.full,c=g.cases.base.risk.full;
 const groupNames={A:'A 组',B:'B 组',C:'C 组 · 早期'};
 const btn=(labels,group)=>Object.entries(labels).map(([key,label])=>{
 const yes=key===(group?p3Group:p3Case);
 return `<button class="choice ${yes?'active':''}" aria-pressed="${yes}" onclick="p3Select('${group?key:p3Group}','${group?p3Case:key}')">${label}</button>`
 }).join('');
 return `<div class="qSwitch">${btn(groupNames,true)}</div>
 <p class="muted sp">${x.start} 至 ${x.end}　·　${g.codes.map(v=>v.slice(2)).join(' / ')}　·　常规与压力合计通过 ${g.gate.filter(Boolean).length}/8 项</p>
 <div class="qModes actions">${btn(p3Modes,false)}</div>
 <p class="sp">${p3Modes[p3Case]}情景下，与仅控波动相比，趋势控仓期末${x.net>=y.net?'多':'少'} ${money(Math.abs(x.net-y.net))}，最大回撤${x.dd>=y.dd?'减小':'加深'} ${fmt(Math.abs(x.dd-y.dd)*100)} 个百分点。</p>
 ${table(['连续账户','退出净值','总成本','最大回撤','平均仓位','实际年化波动'],Object.entries(p3Labels).map(([k,n])=>{const v=r[k].full;return [n,money(v.net),money(v.cost),pc(v.dd),fmt(v.weight*100)+'%',fmt(v.vol*100)+'%']}),0)}
 <h3>每月重新投入 1 万元，持有一年</h3>
 ${table(['方案','亏损次数','收益中位数','最差收益','最差起点'],Object.entries(p3Labels).map(([k,n])=>{const v=r[k];return [n,v.loss+'/'+g.count,num(v.median/10000-1),num(v.worst/10000-1),k==='cash'?'—':v.when.slice(0,7)]}),0)}
 <p class="muted sp">相邻窗口共用 11 个月，不能视为独立样本。退出净值已扣佣金和滑点。回撤从账户高点计算，包含末日估算退出。平均仓位和实际波动按持有期间每日收盘计算。</p>
 <details><summary>常规情景 · 收益落后最多的月份</summary>
 <p>${low[0]}，趋势方案平均仓位 ${fmt(low[4]*100)}%，对照为 ${fmt(low[5]*100)}%。当月盈亏分别为 ${money(low[1])} 与 ${money(low[2])}，差额 ${money(low[3])}。这是事后复盘，月度盈亏未扣最终退出费。</p>
 <p>全期总成本相差 ${money(b.cost-c.cost)}，趋势方案净资产比对照少 ${money(c.net-b.net)}。仓位变化也会改变后续资金和成交，不能把差额全部归因于费用。</p>
 ${table(['月份','趋势盈亏','仅控波动盈亏','差额'],rows.map(v=>[v[0],money(v[1]),money(v[2]),money(v[3])]),rows.indexOf(low))}
 </details>
 <details><summary>预登记验收与不确定性</summary>
 <p class="sp">相较仅控波动，${pair.n} 个完整月的平均收益差为 ${fmt(pair.mean*100,3)} 个百分点。按连续 6 个月配对重抽 5,000 次，95% 区间为 ${fmt(pair.band[0]*100,3)} 至 ${fmt(pair.band[1]*100,3)} 个百分点，覆盖零。仅作历史描述。</p>
 ${p3Tests.map((v,i)=>`<div class="qVerdict"><span>${v}</span><b class="${g.gate[i]?'okQ':'failQ'}">${g.gate[i]?'通过':'未过'}</b></div>`).join('')}</details>
 <details><summary>常规情景 · 导出逐期记录</summary>
 <div class="actions"><button onclick="p3CSV('months')">月度盈亏</button><button onclick="p3CSV('windows')">新投入退出净值</button><button onclick="p3CSV('signals')">历史调仓目标</button></div></details>`
}
function p3Panel(){
 return `<article><div class="row"><h2>纯股票 ETF · 趋势减仓有效吗？</h2><span class="studyTag">P3 未通过</span></div>
 <p class="sp">去掉黄金和债券后，三组的趋势减仓都减轻了最大回撤，但都少赚或多亏，一年亏损次数也更多。保留原模拟规则。</p>
 <p class="info">两种方案都按过去 60 日波动控制仓位，目标年化波动 10%，股票最多六成。趋势方案在过去 120 日平均收益不为正时把上限降至两成。波动目标不保证亏损上限。</p>
 <section id="p3Results">${p3Results()}</section>
 <p class="muted sp">A、B 同期，C 使用较早的两只宽基 ETF。历史资料都曾用于研究。V30 先登记规则，V31 按月回放。未使用真实账户。</p></article>`
}
