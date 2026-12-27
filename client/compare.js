'use strict';
const studyNames=['每日趋势','每月趋势','五等份持有','持有沪深300','每日双倍成本'];
let activeStudy=0,studyYear=-1;
const outcomePct=v=>v/10000-1;
function comparePlot(pick){
 const ref=pick===2?0:2,pts=study.plot,ids=[pick,ref],numbers=pts.flatMap(a=>ids.map(i=>a[i+1]));
 const lo=Math.floor(Math.min(...numbers,9900)/1000)*1000,hi=Math.ceil(Math.max(...numbers,10100)/1000)*1000;
 const x=i=>48+438*i/(pts.length-1),y=k=>12+154*(hi-k)/(hi-lo);
 const path=id=>pts.map((v,i)=>x(i).toFixed(1)+','+y(v[id+1]).toFixed(1)).join(' ');
 let g='';
 for(const n of [lo,10000,hi])g+=`<path d="M48 ${y(n)}H488" stroke="#a3c7c7" opacity="${n===10000?.45:.16}" stroke-dasharray="4 4"/><text x="41" y="${y(n)+5}" text-anchor="end">${Math.round(n/100)-100}%</text>`;
 for(const yr of [2020,2022,2024,2026]){
  const i=pts.findIndex(p=>p[0].startsWith(String(yr)));
  g+=`<text x="${x(i)}" y="190">${yr}</text>`
 }
 for(const [id,color] of [[ref,'#ffd195'],[pick,'#83f5cc']]){
  g+=`<polyline points="${path(id)}" stroke="${color}" fill="none" stroke-width="2.2" stroke-linejoin="round"/><circle cx="486" cy="${y(pts.at(-1)[id+1])}" r="4" fill="${color}"/>`
 }
 return `<svg class="longPlot" viewBox="0 0 500 198" role="img" aria-label="${studyNames[pick]}和${studyNames[ref]}的累计涨跌曲线">${g}</svg>
 <div class="legend"><span><i class="dot" style="background:#83f5cc"></i>${studyNames[pick]} ${pc(outcomePct(study.metric[pick].end))}</span><span><i class="dot" style="background:#ffd195"></i>${studyNames[ref]} ${pc(outcomePct(study.metric[ref].end))}</span></div>`
}
function compareCard(){
 const m=study.metric[activeStudy],roll=study.rolling,col=activeStudy+2;
 const worst=roll.reduce((a,b)=>a[col]<b[col]?a:b),lost=roll.filter(a=>a[col]<10000).length;
 return `<div class="grid"><article class="hero">
 <div class="row"><small>${studyNames[activeStudy]} · 扣费后期末资产</small><span class="studyTag">历史模拟</span></div>
 <div class="big">${money(m.end)}</div>${comparePlot(activeStudy)}
 <div class="stats"><div><small>最大回撤</small><b>${pc(m.dd)}</b></div><div><small>佣金</small><b>${money(m.fees)}</b></div><div><small>平均仓位</small><b>${fmt(m.exposure*100,1)}%</b></div></div></article>
 <article><h2>换个月开始，会亏几次？</h2><p class="muted sp">每月拿新的 1 万元模拟一年，统计亏损次数。</p>
 <div class="lossText"><strong>${lost}</strong> / ${roll.length} 次亏损</div>
 <div class="heat" aria-label="按开始月份排列的盈亏">${roll.map((r,i)=>`<button class="${r[col]<10000?'loss':'gain'}" aria-label="${r[0]} 开始 ${pc(outcomePct(r[col]))}" onclick="readWindow(${i})" title="${r[0]} · ${pc(outcomePct(r[col]))}"></button>`).join('')}</div>
 <p class="muted sp">橙色亏损，青色持平或盈利。点格子看该期。</p>
 <p class="info" id="windowResult">最差一期 · ${worst[0].slice(0,7)} 至 ${worst[1].slice(0,7)}<br>期末 ${money(worst[col])}，累计 ${pc(outcomePct(worst[col]))}</p>
 <p class="muted sp">相邻区间有 11 个月重叠，次数不能换算成未来亏损概率。</p></article></div>`
}
function readWindow(i){
 const row=study.rolling[i],value=row[activeStudy+2];
 $('windowResult').innerHTML=`${row[0]} 至 ${row[1]}<br>期末 ${money(value)}，累计 ${pc(outcomePct(value))}`
}
function compareTable(){
 const segment=study.byYear[studyYear],metrics=segment?segment.slice(2):study.metric;
 return `<div class="row"><h2>同一起点对照</h2><select aria-label="切换年度" onchange="studyYear=+this.value;$('compareTable').innerHTML=compareTable()"><option value="-1">全时段</option>${study.byYear.map(([d],i)=>`<option value="${i}" ${studyYear===i?'selected':''}>${d.slice(0,4)} 年</option>`).join('')}</select></div>
 <p class="muted sp">${segment?segment.slice(0,2).join(' 至 '):study.dates.join(' 至 ')} · 从空仓重新开始 · 可横向滑动</p>
 ${table(['模拟方案','累计收益','最大回撤','佣金','滑点成本','成交笔数','平均仓位'],metrics.map((s,i)=>[studyNames[i],num(outcomePct(s.end)),pc(s.dd),money(s.fees),money(s.slip),s.count,fmt(s.exposure*100,1)+'%']),activeStudy)}`
}
function studyPage(){
 const m=study.metric,l=study.l1;
 return `<div class="studyChoices">${studyNames.map((name,i)=>`<button class="choice ${activeStudy===i?'active':''}" aria-pressed="${activeStudy===i}" onclick="activeStudy=${i};render()">${name}</button>`).join('')}</div>
 ${compareCard()}
 <article><div id="compareTable">${compareTable()}</div>
 <p class="warn">全时段内，每日趋势交易 ${m[0].count} 笔，比每月趋势多花 ${money(m[0].fees-m[1].fees)} 佣金。每月趋势平均只投入约 ${Math.round(100*m[1].exposure)}% 的资产，现金多也能让回撤变小。五等份持有的收益更高，期间也有明显亏损。</p>
 <details><summary>去掉一只基金，结果如何？</summary><p class="muted sp">每日趋势全时段重算，空出的预算保留为现金。</p>${table(['去掉的基金','期末余额','累计收益'],study.removal.map((v,i)=>[funds[i].name,money(v),num(outcomePct(v))]))}</details></article>
 <article><h2>模型能挑出赚钱的交易吗？</h2><p class="muted sp">${l.first} 至 ${l.last} · 每笔预算 2,000 元 · 持有五个交易日</p>
 ${table(['模型试算','参与','盈利','净盈亏'],l.summary.map(([n,w,y],i)=>[['逻辑回归','三票取二','每次参与'][i],n,w,money(y)]))}
 <p class="warn">两种筛选办法合计都亏钱。这里把每笔试算相加，不能直接当成 1 万元账户的收益。模型继续做对照，不接管模拟账户。</p>
 <details><summary>训练与回测怎么算？</summary>
 <p class="sp">腾讯日线从 2019-12-02 开始，预留 80 个交易日计算趋势。信号只用截至当天已发生的分红和拆并校正价格，下一交易日按未复权开盘试算。买入按 100 份取整，拆并产生的零头退出时一次卖完。按登记持仓计应收分红，发放日收盘后转入现金。持有对照只在首日建仓，十年国债全程买不起一手。</p>
 <p>每日与每月趋势都要求收盘高于 20 日均线、20 日均线高于 60 日均线，且两个区间都上涨。每月方案只在月初第一个交易日执行。固定每只预算 2,000 元，持有沪深300 对照单独用 1 万元。双边各万五、每笔最低 5 元，滑点万一并向不利方向取整。双倍成本指这些费率参数翻倍。开盘涨幅达到 9.9% 暂不买，跌幅达到 9.9% 暂不卖，这是模拟假设。期末按收盘计价，不扣清仓费。</p>
 <p>模型先用 96 个已结束样本训练，之后每五个交易日重新拟合，再检验下一段。预测目标是下一期开盘到第五天收盘扣费后是否盈利。投票结合逻辑回归、趋势、短跌长涨。长期试验与首页的 2026 年短期试验分开计算。图中每五个交易日取一点，回撤用全部日收盘。只观察五只存续基金，未复原交易排队和盘中跌幅。过往数据不能预测未来。</p>
 <p>${link('https://www.sse.com.cn/disclosure/fund/announcement/c/new/2022-08-23/510500_20220823_1_aMMa3ZNB.pdf','中证500拆分公告')}　${link('https://static.cninfo.com.cn/finalpage/2025-09-22/1224672814.PDF','黄金份额合并')}　${link('https://fundf10.eastmoney.com/fhsp_515300.html','红利低波分红')}</p></details>
 <div class="actions"><button onclick="studyExport('daily')">逐日资产</button><button onclick="studyExport('trades')">模拟买卖</button><button onclick="studyExport('out')">模型检验</button><button onclick="csv('滚动一年',[['开始','结束',...studyNames],...study.rolling])">滚动一年</button></div></article>`
}
async function studyExport(key){
 try{
  const r=await fetch('/paths.json');if(!r.ok)throw Error();
  const paths=await r.json();
  if(key==='daily')csv('长期资产',[['交易日',...studyNames],...paths.daily]);
  if(key==='trades')csv('长期模拟流水',[['方案','判断日','估算日','代码','份额变化','价格','佣金','余额'],...paths.trades.flatMap((orders,i)=>orders.map(t=>[studyNames[i],...t]))]);
  if(key==='out')csv('长期模型检验',[['判断日','退出日','代码','评分','投票通过','净盈亏'],...paths.out])
 }catch{notify('读取导出数据失败，请重新打开页面再试')}
}
