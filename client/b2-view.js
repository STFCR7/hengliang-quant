'use strict';
function b2Panel(){
 const {seed,reports}=b2Study,g=reports[bFund],s=g.total,f=seed.initial[bFund];
 const status=cnLoading?null:cnState?.b2;
 const a=status?.state==='settled'?status.scores[bFund]:null;
 const row=(name,r)=>[name,r.n,fmt(r.model,5),fmt(r.old,5),fmt(r.base,5)];
 const outcome=a?'首期已核对 · '+(a.y?'下跌':'未跌')+'，B2 误差 '+fmt(a.model,5)+'，B1 误差 '+fmt(a.b1,5)+'。单期不能验证优势。':
 cnLoading?'正在核对收盘记录…':status?.state==='waiting'?'未到期，等待五个交易日的双源收盘记录。':'收盘记录待核验，暂停评分。';
 return `<div class="row"><h2>B2 · 两只基金一起训练</h2><span class="studyTag">历史未通过</span></div>
 <p class="sp">加入两只基金的相对强弱，并将预测往各自的历史下跌比例收回一半。概率误差低于 B1，仍高于每次报 50% 的 0.25000。维持原模拟仓位。</p>
 ${table(['区间','期数','B2','B1','历史比例'],[row('全部',s),...g.parts.map((r,i)=>row(['2016–19','2020–22','2023–26'][i],r))])}
 <p class="muted sp">概率误差越小越好。按 50% 划分涨跌，B2 方向命中 ${bPercent(s.hit)}，历史比例命中 ${bPercent(s.baseHit)}。未计算交易收益。</p>
 <details><summary>查看首期预测与评分</summary>
 <p class="sp">${seed.day} 收盘至 ${seed.until} 收盘，估计含息下跌概率 ${bPercent(f.p)}，本基金历史比例 ${bPercent(f.base)}。北京时间 ${bDate(seed.issued)} 锁定，仅供检验。</p><p>${outcome}</p></details>
 <details><summary>查看检验标准和不确定性</summary><p class="sp">每次训练的最后一个标签至少隔开五个交易日。两只基金共享同期行情，分别计算。旧数据已做过其他研究。</p>
 <p>历史比例误差减去 B2 误差，按连续十期重抽 5,000 次，95% 区间为 ${fmt(g.band[0],5)} 至 ${fmt(g.band[1],5)}，包含零。两只基金均须胜过三个对照、区间下界为正、三段都领先历史比例。本基金满足 ${g.tests.filter(Boolean).length} / 5 项。</p>
 <button class="soft sp" onclick="file('B2-首期与检验.json',JSON.stringify({...b2Study,verification:cnState?.b2||null},null,2))">导出检验与首期记录</button></details>`
}
