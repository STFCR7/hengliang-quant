'use strict';
let p2Mode='base';
const p2Names={p2:'P2 季度',p1:'P1 月度',equal:'月度等权',hold:'等权持有',cash:'现金'};
const p2Modes={base:'常规',double:'双倍成本',late:'延迟一天',noGold:'去黄金',joint:'三项叠加',floor:'拆并向下取整'};
const p2Rules=['连续账户盈利并胜过三个非现金对照','总成本低于 P1','回撤不深于 P1','一年亏损次数不多于 P1 和等权','最差一年不弱于 P1','一年中位数盈利并胜 P1 和等权','双倍成本和延迟下都盈利且胜 P1','去黄金、三项叠加与拆并向下取整均盈利'];
function p2Comparison(){
 const g=p2Study[pGroup],current=g.cases[p2Mode],a=current.p2,b=current.p1;
 const gap=v=>(v>0?'+':'')+fmt(v,2);
 return `<div class="actions qModes">${Object.entries(p2Modes).map(([key,label])=>`<button class="choice ${p2Mode===key?'active':''}" aria-pressed="${p2Mode===key}" onclick="p2Choose('${key}')">${label}</button>`).join('')}</div>
 <p class="sp">${p2Modes[p2Mode]}情景下，季度相对月度的期末净资产差额为 <b>${gap(a.full.net-b.full.net)} 元</b>，成本差额为 ${gap(a.full.cost-b.full.cost)} 元。</p>
 ${table(['连续账户','退出后估值','总成本','最大回撤','成交笔数'],Object.entries(p2Names).map(([k,n])=>{const t=current[k].full;return [n,money(t.net),money(t.cost),pc(t.dd),t.fills]}),0)}
 <h3>换一个月入场，持有一年</h3>
 ${table(['每次新投 1 万元','亏损次数','收益中位数','最差收益','最差入场月'],Object.entries(p2Names).map(([k,n])=>{const t=current[k].fresh;return [n,t.loss+'/48',num(t.median/10000-1),num(t.worst/10000-1),k==='cash'?'—':t.when.slice(0,7)]}),0)}
 <p class="muted sp">2022 年 1 月至 2025 年 12 月逐月空仓开始，持有 12 个完整自然月。相邻窗口重叠 11 个月，亏损次数不能直接当作未来亏损概率。三项叠加指双倍成本、延迟一个交易日和去黄金同时发生。</p>`
}
function p2Choose(key){
 if(!Object.hasOwn(p2Modes,key))return;
 p2Mode=key;$('p2Results').innerHTML=p2Comparison()
}
function p2Panel(){
 const g=p2Study[pGroup],v=p2Attrib[pGroup],codes=portfolioStudy[pGroup].codes;
 return `<article><div class="row"><h2>P2 · 减少调仓能留下更多收益吗？</h2><span class="tag">${g.gate.filter(Boolean).length}/8 项</span></div>
 <p class="sp">首次建仓后，P2 只在每个自然季度初检查调仓，其他规则与 P1 相同。两组都节省了成本，常规情景下都没跑赢月度等权。保持原模拟策略。</p>
 <p class="info">下表统一扣除末日估算卖出费用和滑点。上方 P1 按持仓市值计算。两处期末金额口径不同。成交笔数不含假设退出。</p>
 <section id="p2Results">${p2Comparison()}</section>
 <details><summary>常规情景 · 哪些持仓造成差异</summary>
 ${table(['基金','季度盈亏','月度盈亏','差额（元）'],codes.map((code,i)=>[qAssets[pGroup][i]+' '+code.slice(2),money(v.p2[i]),money(v.p1[i]),fmt(v.p2[i]-v.p1[i],2)]))}
 <p class="muted sp">按各基金累计买卖现金流、分红及期末退出估值计算，已扣佣金和滑点，分项取整可能产生分差。去黄金情景另行重算，结果会受再平衡影响。</p></details>
 <details><summary>常规情景 · 48 个起点的净收益</summary>
 ${table(['开始','结束','P2 季度','P1 月度','等权','持有'],g.windows.map(row=>[row[0],row[1],...row.slice(2,6).map(v=>num(v/10000-1))]))}</details>
 <details><summary>查看 V28 预先确定的验收条件</summary>${p2Rules.map((n,i)=>`<div class="qVerdict"><span>${n}</span><b class="${g.gate[i]?'okQ':'failQ'}">${g.gate[i]?'通过':'未过'}</b></div>`).join('')}
 <p class="muted">只改调仓频率。两组都要全部通过才考虑另做未来验证。末日按收盘价扣估算退出费，未计税息或盘口冲击。拆并份额向下取整只作敏感性检验。</p></details>
 <div class="actions"><button class="soft" onclick="p2Export()">导出常规情景的 48 个起点</button></div></article>`
}
function p2Export(){
 csv('P2-'+(pGroup?'B':'A')+'-常规退出后资产元',[['开始','结束',...Object.values(p2Names)],...p2Study[pGroup].windows])
}
