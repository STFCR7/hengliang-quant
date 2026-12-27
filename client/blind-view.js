'use strict';
let bFund=0,bNews=null,bReading=false,bLast=0,bFilter=false;
const bDate=ms=>new Date(ms+28800000).toISOString().slice(0,16).replace('T',' ');
const bPercent=x=>fmt(100*x,2)+'%';
function bKind(title){
 if(/分红|收益分配|除息|拆分|合并份额|份额折算/.test(title))return ['分配与份额','核对登记日、除息日和到账日。仅凭标题不改账。'];
 if(/暂停部分电子交易|直销|系统维护|电子交易平台/.test(title))return ['服务通知','可能只涉及销售渠道，不能据此判定 ETF 停牌。'];
 if(/估值/.test(title))return ['估值调整','先查正文涉及的持仓和估值方法，不能推断基金涨跌。'];
 if(/停牌|复牌|暂停|恢复申购|终止上市/.test(title))return ['交易状态','核实适用基金及业务类型，避免把申赎限制当作二级市场停牌。'];
 if(/合同|风险等级|招募说明书|规则/.test(title))return ['规则与风险','查阅调整条款和生效日。'];
 return ['其他公告','可能是基金公司层面信息，需要核对适用产品。']
}
function bCurrent(){
 const r=cnState,v=r?.ledger?.blind,done=v?.done||[],a=v?.active,p=a?.values[bFund],blocked=['error','gap','action','dual'].includes(r?.state);
 const reason=({error:'记录不可核验，暂停展示。',gap:'收盘记录缺失，暂停评分。',action:'昨收有变化，暂停并核查分红或拆分。',dual:'报价未达双源核验标准，等待复核。'})[r?.state];
 if(!v||blocked||cnLoading)return `<h2>新行情验收</h2><p class="sp">${cnLoading?'正在检查收盘留档…':reason||'等待核验记录。'}</p>`;
 const n=done.length,avg=i=>done.reduce((s,x)=>s+x.result[bFund][i],0)/n;
 return `<div class="row"><small>新行情验收 · ${v.version}</small><span class="studyTag">${n<52?'样本不足':'仅供复核'}</span></div>
 <div class="big">${n} <span style="font-size:1rem">期已到期</span></div>
 <p>${n?'模型误差 '+fmt(avg(1),5)+'，同期基准 '+fmt(avg(2),5)+'。':'还没有可评分的未来结果。'}至少积累 52 期再评估。</p>
 <div class="bTrack"><i style="width:${100*Math.min(n/52,1)}%"></i></div>
 ${a?`<p>待验证 · ${a.day} 收盘至 ${a.until} 收盘</p>
 <p class="muted sp">北京时间 ${bDate(a.issued)} 留档。第 5 个交易日收盘核对后再评分。</p>
 <details><summary>查看已锁定的研究判断</summary><p class="sp">模型估计五日含息下跌概率 ${bPercent(p[0])}，基准 ${bPercent(p[1])}。${p[2]?'输入异常，已回退到基准。':''}历史检验未过。不含费用，不作为买卖信号。</p></details>`:'<p>等待交易日历更新。</p>'}
 ${n?`<details><summary>查看过去的预测和结果</summary>${table(['签发时间','到期','下跌概率','结果'],done.slice().reverse().map(x=>[bDate(x.issued),x.until,bPercent(x.values[bFund][0]),x.result[bFund][0]?'跌':'未跌']))}</details>`:''}
 <button class="soft sp" onclick="file('B1-已锁定判断.json',JSON.stringify(cnState.ledger.blind,null,2))">备份判断</button>`
}
function bItems(){
 const book=bNews?.books?.[bFund],code=bFund?'510050':'510300';
 if(!book)return `<p class="muted sp">${bReading?'正在核对公告…':'公告暂时无法核验，不能据此认为没有事件。'}</p>`;
 const old=bNews.state[bFund]==='offline'||Date.now()-book.checked>86400000;
 let rows=book.history.filter(v=>!bFilter||['分配与份额','交易状态','估值调整'].includes(bKind(v.title)[0]));
 return `<p class="muted sp">${old?'只显示留档 · ':''}最后核对 ${bDate(book.checked)} · 北京时间 · ${book.history.length} 条记录（含修订）</p>
 ${book.gap?'<p class="warn">前后两批公告无重合，期间可能漏报。</p>':''}
 <div class="studyChoices qModes">${['全部记录','分配、交易与估值'].map((x,i)=>`<button aria-pressed="${+bFilter===i}" class="choice ${+bFilter===i?'active':''}" onclick="bFilter=${!!i};$('bItems').innerHTML=bItems()">${x}</button>`).join('')}</div>
 ${rows.slice(0,12).map(v=>{
  const [kind,why]=bKind(v.title);
  return `<details class="bNotice"><summary><small>${escapeText(v.date)}　${kind}${v.revised?' · 有变更':''}</small><br>${escapeText(v.title)}</summary>
  <p class="sp">${why}</p><p class="muted sp">此版本首次见于 ${bDate(v.seen)} · 公告编号 ${escapeText(v.id)}</p>
  ${link('https://fundf10.eastmoney.com/jjgg_'+code+'.html','核对基金公告列表 ↗')}</details>`
 }).join('')||'<p>当前记录没有匹配的标题，仍可能有遗漏。</p>'}
 <p class="muted sp">东方财富基金公告接口每次取最近 10 条。这里只显示最近 12 条匹配记录。公告日与首次获取时间分开保存。标题用于风险提示，未参与历史训练或账户调仓。</p>
 <button class="soft sp" onclick="file('ETF-公告记录.json',JSON.stringify(bNews.books,null,2))">导出两组公告</button>`
}
function bEvidence(){
 const book=bNews?.books?.[bFund],latest=book?.history?.find(v=>v.date>=(cnState?.ledger?.last||'2026-12-25')&&['分配与份额','交易状态','估值调整'].includes(bKind(v.title)[0]));
 const state=cnState?.state;
 const verified=cnState?.ledger?.last===marketTime().close&&['recorded','verified','read'].includes(state)&&(cnState.entries.length||state==='verified');
 return `<h2>三项证据一起看</h2>
 <div class="qVerdict"><span>收盘行情</span><b>${verified?'两家已核对':'待复核'}</b></div>
 <div class="qVerdict"><span>公告标题</span><b>${!book||book.gap||bNews.state[bFund]==='offline'||Date.now()-book.checked>86400000?'待复核':latest?'有待查事件':'已查最近一页'}</b></div>
 <div class="qVerdict"><span>五日方向模型</span><b class="failQ">历史未通过</b></div>
 <p class="warn">${latest?bKind(latest.title)[1]:'价格与公告都是判断依据，模型没有显示可靠的方向优势。'} 暂不据此调整模拟仓位。</p>
 <p class="muted sp">数据中断、报价冲突或出现未核实的除息拆分时暂停。特征明显偏离训练范围时退回基准，仍计入评分。</p>`
}
function bPage(){
 const g=blindStudy.reports[bFund],s=g.all;
 const row=(n,v)=>[n,v.n,fmt(v.score,5),fmt(v.naive,5),v.gain>0?'领先':'未领先'];
 return `<div class="qSwitch cnSwitch">${cnFunds.map((v,i)=>`<button class="choice ${bFund===i?'active':''}" aria-pressed="${bFund===i}" onclick="bFund=${i};render()">${v}</button>`).join('')}</div>
 <p class="muted qScope">只检验一个问题。用收盘时已知的数据，能否比直接参考历史下跌比例更准确地判断未来五个交易日的下跌风险？</p>
 <div class="grid"><article class="hero" id="bCurrent">${bCurrent()}</article><article id="bEvidence">${bEvidence()}</article></div>
 <article id="b2Panel">${b2Panel()}</article>
 <div class="two"><article><div class="row"><h2>B1 · 已看过的历史</h2><span class="tag">${g.tests.filter(Boolean).length} / 4 项</span></div>
 <p class="sp">2016 年起共 ${s.n} 段，实际下跌 ${bPercent(s.rate)}。每次只用当时已知的数据训练，每五个交易日判断一次。</p>
 <p class="info">下表为概率误差，越小越好。每次都报 50% 的误差为 0.25000。两只基金都没有跑赢这个基准。</p>
 ${table(['区间','次数','模型','历史比例','对比'],[row('全部',s),...g.parts.map((v,j)=>row(['2016–19','2020–22','2023–26'][j],v)),row('高波动',g.shock)],0)}
 <p class="muted sp">高波动指当时 20 日年化波动超过 25%。这部分有重叠，不能看完结果再只挑它交易。${s.skipped} 次异常已计入。</p>
 <details><summary>误差怎么算，结论有多稳？</summary><p class="sp">下跌记 1，未跌记 0，预测概率和实际结果之差的平方取平均，得到 Brier 分数。把连续 10 段作为一块重抽 5,000 次，基准减模型的中间 95% 区间为 ${fmt(g.band[0],5)} 至 ${fmt(g.band[1],5)}，包含零。</p>
 <p>需超过历史比例和 50% 两个基准、区间下界为正、三个分段全部领先。两个基金均须通过。</p></details>
 <details><summary>逐年误差与概率校准</summary>${table(['年份','次数','模型','历史比例','对比'],g.yearly.map((v,i)=>row(2016+i,v)))}${table(['估计下跌','段数','平均预测','实际下跌'],g.bins.map((x,i)=>x?[['低于40%','40–50%','50–60%','60%以上'][i],x.n,bPercent(x.avg),bPercent(x.rate)]:null).filter(Boolean))}</details>
 <button class="soft sp" onclick="bExport()">导出全部历史判断</button></article>
 <article><div class="row"><h2>基金公告核对</h2><button class="soft" onclick="bReload()">更新核对</button></div>
 <section id="bItems">${bItems()}</section></article></div>
 <article><h2>怎么避免事后改答案？</h2><p class="sp">B1 的原始行情、模型版本、时间、概率和模拟计划一起留档。重算与留档不一致就暂停。首期版本 0fc4048，规则先于训练保存在 2a5f076。记录可以导出自留。</p>
 <p class="muted sp">历史只用于研究。B2 共同拟合两只基金，B1 只用沪深 300 ETF 拟合。以下为 B1 规则。用六项价格特征做逻辑回归，最后训练标签至少早于判断五个交易日。冻结后只用新的交易日验证。每期等五个交易日，不补录没看到的行情。</p>
 <p class="sp">收盘后打开「今日」「风控」或「盲测」可核对数据。定时任务目前暂停。完整性核对不能防止有权限的人同时改写数据和程序。</p>
 <div class="actions sp"><button onclick="go(9)">下行风险检验</button><button onclick="go(7)">查看仓位风险</button><button onclick="go(6)">查看季度模型</button></div></article>`
}
function bExport(){
 csv((bFund?'510050':'510300')+'方向检验',[['判断日','到期日','训练标签截至','样本数','下跌概率','历史下跌比例','退回基准','20日年化波动','最大标准分绝对值','实际下跌'],...blindStudy.reports[bFund].rows])
}
function bPaint(){
 if(page===8){$('bCurrent').innerHTML=bCurrent();$('bEvidence').innerHTML=bEvidence();$('b2Panel').innerHTML=b2Panel()}
}
async function bFetch(force=false){
 if(typeof location==='undefined'||typeof fetch!=='function'||bReading||document.hidden||(!force&&Date.now()-bLast<600000))return;
 bReading=true;
 if(page===8&&!bNews)$('bItems').innerHTML=bItems();
 try{
  const r=await fetch('/api/bulletins',{method:'POST',headers:{'X-Research':'B1'},cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error();
  const a=await r.json();
  if(a.books?.[0]?.code!=='510300'||a.books?.[1]?.code!=='510050')throw Error();
  bNews=a
 }catch{if(bNews)bNews.state=['offline','offline']}
 finally{bReading=false;bLast=Date.now()}
 if(page===8){$('bItems').innerHTML=bItems();bPaint()}
}
function bReload(){cnRead(true);bFetch(true)}
