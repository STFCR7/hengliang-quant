
'use strict';
const $=id=>document.getElementById(id),fmt=(x,d=2)=>x.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const money=x=>'¥'+fmt(x),pc=(x,d=2)=>(x>1e-9?'+':'')+fmt(100*x,d)+'%',num=x=>`<b class="${x<0?'green':'red'}">${pc(x)}</b>`;
const escapeText=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors=['#148777','#4c79af','#a077cd','#d99329','#5e7483'],dotIcon=i=>`<i class="dot" style="background:${colors[i]}"></i>`;
const table=(h,rows,which=-1)=>`<div class="scroll"><table><thead><tr>${h.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.map((r,i)=>`<tr class="${which===i?'sel':''}">${r.map(x=>'<td>'+x+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`;
const tiles=items=>`<div class="tiles">${items.map(([n,v])=>`<div><small>${n}</small><b>${v}</b></div>`).join('')}</div>`;
const link=(url,txt)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${txt}</a>`;
const key='hengliang-paper-2027-v1';
let db={v:1,lines:[],notes:[]},page=4,c={...defaults,slip:0},start=12,k=0,drawdown=false,span=12,all,r,acct,timer,locked=false;
function validate(d){
 need(d&&d.v===1&&Array.isArray(d.notes)&&d.notes.every(n=>typeof n==='string'&&n.length<=3000),'备份不兼容');
 checkLog(d.lines);ledger(d.lines);return d
}
try{let s=localStorage.getItem(key);if(s)db=validate(JSON.parse(s))}catch(e){locked=true;$('alert').textContent='浏览器记录不能读取，已暂停写入，避免覆盖。可从备份恢复。'}
function commit(d,restore=false){
 validate(d);need(restore||!locked,'旧记录异常，已暂停写入');
 if(!restore||!locked)need((localStorage.getItem(key)||JSON.stringify({v:1,lines:[],notes:[]}))===JSON.stringify(db),'另一页面已更新记录，请刷新后再试');
 localStorage.setItem(key,JSON.stringify(d));db=d;locked=false;$('alert').textContent=''
}
function notify(s){clearTimeout(timer);$('toast').textContent=s;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,3500)}
function closeBox(){$('box').close()}
function form(title,body,action){
 $('caption').textContent=title;
 $('formbody').innerHTML=`<form id="edit">${body}<div class="error sp" id="err" role="alert"></div></form>`;
 $('edit').onsubmit=e=>{e.preventDefault();try{action();closeBox();render()}catch(ex){$('err').textContent=ex.message;$('err').scrollIntoView({block:'nearest'})}};
 $('box').showModal()
}
function file(name,txt,mime='application/json'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:mime}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function csv(name,rows){file(name+'.csv','\ufeff'+rows.map(a=>a.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8')}
function backup(){file('衡量-模拟备份-'+today()+'.json',JSON.stringify(db,null,2))}
async function restore(el){
 try{
  const f=el.files[0];if(!f)return;
  need(f.size<5000000,'备份过大');const d=validate(JSON.parse(await f.text()));
  need(db.lines.every((x,i)=>JSON.stringify(x)===JSON.stringify(d.lines[i])),'备份与本机已冻结月份冲突，拒绝覆盖');
  if(!confirm('导入 '+d.lines.length+' 个月份并合并本地笔记？'))return;
  commit({v:1,lines:d.lines,notes:[...new Set(db.notes.concat(d.notes))]},true);render();notify('恢复完成')
 }catch(ex){notify(ex.message)}finally{el.value=''}
}
function options(id,a,v,unit){return `<select id="${id}">${a.map(x=>`<option value="${x}" ${v===x?'selected':''}>${x}${unit}</option>`).join('')}</select>`}
function settings(){
 form('理论回测设置',`<p class="muted sp">只改变历史实验，不改动前瞻账户。费用为模拟假设。</p>
 <label>初始本金（元）<input type="number" id="cash" required min="5000" max="1000000" value="${c.money}"></label>
 <div class="pair"><label>观察期${options('months',[3,6,9],c.months,' 个月')}</label><label>调仓频率${options('step',[1,3,6],c.step,' 个月一次')}</label></div>
 <div class="pair">${[['bp','单边万分之'],['min','每笔最低费用 / 元'],['slip','单边滑点 / 基点']].map(([id,t])=>`<label>${t}<input type="number" id="${id}" required min="0" max="10" step="0.1" value="${c[id]}"></label>`).join('')}</div>
 <p class="muted sp">滑点是成交价偏离预期造成的损耗。1 基点相当于成交额的 0.01%。</p><div class="actions"><button class="primary">重新计算</button><button type="button" onclick="resetParams()">恢复默认</button></div>`,()=>{
 const x={money:+$('cash').value};for(let a of ['months','step','min','bp','slip'])x[a]=+$(a).value;
 for(let i=0;i<6;i++)run(base,{...x,min:x.min*2,bp:x.bp*2,slip:x.slip*2},i);
 c=x;if(page>1)page=0
 })
}
function resetParams(){c={...defaults,slip:0};start=12;closeBox();go(0)}
function selectK(i){k=i;render()}
function go(i){page=i;render();if(i===4)refreshMarket();if(i===6)qRead();if(i===7)cnRead(true);if(i===8)bReload();if(i===10)pFetch();if(i===11)iFetch(true);window.scrollTo(0,0)}
const nav=[...document.querySelectorAll('nav button')];nav.push(nav.shift());nav.push(...nav.splice(0,7).reverse());nav.forEach((b,i)=>b.onclick=()=>go(i));
$('method').innerHTML=methods.map(([m],i)=>`<option value="${i}">${m}</option>`).join('');
$('method').onchange=e=>selectK(+e.target.value);
function render(){
 acct=ledger(db.lines);all=methods.map((_,i)=>run(base,c,i,start));r=all[k];
 nav.forEach((e,i)=>e.classList.toggle('active',page===i));
 $('method').value=k;$('title').textContent=['策略表现','可靠性检查','模拟账户','方法与数据','今日观察','多年检验','季度模型检验','A 股风险检验','未来预测盲测','下行风险与论文检验','组合模型检验','情报与事件研究'][page];$('method').hidden=page>=4;
 $('period').textContent=page===11?'I1 · 官方情报、影响分析、真实前瞻验证':page===10?'P3 纯股票与 P1、P2 多资产检验 · 每组虚拟 1 万元':page===9?'四只 A 股 ETF · 完整月份 · 不改变前瞻账户':page===8?'五日方向 · 冻结后单独评分 · 不影响模拟持仓':page===7?'2015-01-05 至 2026-12-25 · 股票 ETF 与现金 · 仅历史模拟':page===6?'2022-01-04 至 2026-12-25 · 仅作模拟 · 未通过全部验收':page===5?'2020-04-01 至 2026-12-25 · 1,635 个交易日 · 固定模拟 1 万元':page===4?'日线实验 D1 · 仅模拟 10,000 元 · 不自动下单':page===2?'2027 年跟踪 · 规则已冻结 · 仅虚拟资金':page===3?'历史数据截至 2026-11 · 在本机保存':'理论回测  '+stamp(start)+' 至 2026-11  ·  '+fmt(c.money,0)+' 元';
 $('view').innerHTML=[home,stress,paper,notes,dailyPage,studyPage,qPage,cnPage,bPage,tailPage,portfolioPage,intelPage][page]();if(!page)draw()
}
function draw(){
 const el=$('plot');if(!el)return;
 const ids=[...new Set([k,1,2])],co=['#92efc4','#ffd083','#acbcff'],n=r.rows.length;
 const series=ids.map(i=>[0,...all[i].rows.map(x=>drawdown?x.d:x.p/c.money-1)]);
 const W=el.clientWidth||500,H=W<450?191:224,lo=Math.min(-.01,...series.flat()),hi=Math.max(.01,...series.flat());
 const xx=i=>43+(W-54)*i/n,yy=y=>14+(hi-y)/(hi-lo)*(H-49);
 const label=(x,y,s,a='start')=>`<text x="${x}" y="${y}" fill="#c2dada" font-size="12" text-anchor="${a}">${s}</text>`;
 let g=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="逐月${drawdown?'回撤':'收益'}曲线"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#65dbaa" stop-opacity=".2"/><stop offset="1" stop-color="#65dbaa" stop-opacity=".01"/></linearGradient></defs>`;
 for(let i=0;i<5;i++){let u=lo+(hi-lo)*i/4;g+=label(37,yy(u)+4,Math.round(u*100)+'%','end')+`<path d="M43 ${yy(u)}H${W-10}" stroke="#ffffff25" stroke-dasharray="3 4"/>`}
 for(let i=0;i<=3;i++){let t=Math.round(i*n/3);g+=label(xx(t),H-6,t?stamp(start+t-1):'起始',!i?'start':i===3?'end':'middle')}
 g+=`<path d="M43 ${yy(0)}H${W-10}" stroke="#ffffff60"/>`;
 for(let j=ids.length-1;j>=0;j--){
  let d=series[j].map((v,i)=>(i?'L':'M')+xx(i).toFixed(2)+' '+yy(v).toFixed(2)).join('');
  if(!j)g+=`<path d="${d}L${xx(n)} ${H-35}H43Z" fill="url(#area)"/>`;
  g+=`<path d="${d}" stroke="${co[j]}" stroke-width="${j?1.6:2.6}" stroke-linejoin="round" fill="none"/><circle cx="${xx(n)}" cy="${yy(series[j][n])}" r="3" fill="${co[j]}"/>`
 }
 el.innerHTML=g+'<path id="marker" stroke="#ffffff99" stroke-dasharray="2 4"/></svg>';
 $('legend').innerHTML=ids.map((v,j)=>`<span><i style="background:${co[j]}"></i>${methods[v][0]}</span>`).join('');
 function show(t){$('marker').setAttribute('d','M'+xx(t)+' 8V'+(H-34));$('readout').textContent=(t?stamp(start+t-1):'起始')+' · '+ids.map((id,j)=>methods[id][0]+' '+pc(series[j][t],1)).join('  ')}
 show(n);el.onpointermove=el.onpointerdown=e=>show(Math.max(0,Math.min(n,Math.round((e.clientX-el.getBoundingClientRect().left-43)*n/(W-54)))))
}
window.addEventListener('resize',draw);
function years(){return `<div class="actions">${[12,24,36,48,60].map(x=>`<button class="choice ${start===x?'active':''}" onclick="start=${x};render()">${stamp(x).slice(0,4)} 起</button>`).join('')}</div>`}
function home(){
 const alt=run(base,c,k,48),eq=run(base,c,2,48);
 const delta=x=>Math.abs(x)<.00005?'持平':(x>0?'领先':'落后')+' '+fmt(Math.abs(x)*100)+' 个百分点';
 return `<div class="grid"><article class="hero">
 <div class="row"><div><small>${methods[k][0]} · 期末资产</small><div class="big">${money(r.p)}</div></div><button class="soft" onclick="drawdown=!drawdown;render()">${drawdown?'看收益':'看回撤'}</button></div>
 <div class="legend" id="legend"></div><div id="plot"></div><small id="readout"></small>
 <div class="stats">${[['累计收益',r.ret],['年化收益',r.annual],['最大回撤',r.dd]].map(([t,x])=>`<div><small>${t}</small><b>${pc(x)}</b></div>`).join('')}</div></article>
 <article><div class="row"><h2>六种方案对比</h2><span class="tag">扣费后</span></div>
 ${table(['点击切换','累计收益','回撤','成本/元'],all.map((z,i)=>[`<button class="link" onclick="selectK(${i})">${methods[i][0]}</button>`,num(z.ret),pc(z.dd),fmt(z.fees,0)]),k)}
 <p class="muted sp">${methods[k][1]} 回测允许零碎份额，回撤按月末计算。</p></article></div>
 <div class="two"><article><h2>换个起点，结论变了吗？</h2>${years()}
 <div class="info">从 ${stamp(start)} 起，和五类等权相比，所选方案${delta(r.ret-all[2].ret)}。${start===48?'':('从 2024 年起重算，所选方案'+delta(alt.ret-eq.ret)+'。')}</div>
 <p class="sp">从 ${r.top===null?'初始本金':stamp(r.top)+' 高点'} 到 ${stamp(r.trough)}，资产下跌 ${fmt(-r.dd*100)}%。最差单月 ${pc(r.worst)}。</p><div class="actions"><button class="soft" onclick="go(1)">查看滚动一年表现</button></div></article>
 <article><h2>这笔钱能买齐吗？</h2><p class="sp">按 2026-12-25 的参考价，十年国债 ETF 一手需要 13,465.20 元。模拟账户固定本金 10,000 元，买不到的份额会留作现金。</p>
 <div class="warn">月表有两处年度差异待核对。整手、现金和成交限制也会改变结果，理论曲线不能当作账户成绩。</div>
 <div class="actions"><button class="primary" onclick="go(2)">查看整手试算</button><button onclick="go(3)">核对数据</button></div></article></div>
 <article><div class="row"><h2>逐月记录</h2><button class="soft" onclick="exportRun()">导出 CSV</button></div>
 <p class="sp muted">每 ${c.step} 个月调仓，观察 ${c.months} 个月，单边万分之 ${c.bp}，每笔最低 ${c.min} 元，滑点 ${c.slip} 基点。共 ${r.n} 笔估算变动，未在期末卖出。</p>
 <details><summary>查看 ${r.rows.length} 个月的估算金额</summary>${table(['月份','期末资产','月收益','回撤','成本'],r.rows.slice().reverse().map(x=>[stamp(x.t),money(x.p),num(x.ret),pc(x.d),fmt(x.cost)]))}</details></article>`
}
function exportRun(){csv('历史回测-'+methods[k][0],[['月份','策略','本金','观察月','间隔月','费率万分之','最低费','滑点基点','资产','收益%','回撤%','成本',...funds.map(f=>f.code+'权重%'),'现金%'],...r.rows.map(x=>[stamp(x.t),methods[k][0],c.money,c.months,c.step,c.bp,c.min,c.slip,...[x.p,x.ret*100,x.d*100,x.cost,...x.weights.map(w=>w*100),(1-sum(x.weights))*100].map(v=>v.toFixed(5))])])}
function stress(){
 const a=windows(base,c,k,start,span),w=a.reduce((x,y)=>x.r<y.r?x:y);
 const test=(label,opt={},omit=-1)=>{try{const x=run(base,{...c,...opt},k,start,83,omit);return [label,num(x.ret),pc(x.dd),fmt(x.fees,0)]}catch{return [label,'成本超限','—','—']}};
 const n=a.length;
 return `<article><div class="row"><h2>逐月换起点</h2><select aria-label="持有月数" onchange="span=+this.value;render()">${[6,12,18].map(t=>`<option value="${t}" ${span===t?'selected':''}>持有 ${t} 个月</option>`).join('')}</select></div>${years()}
 ${tiles([['亏损区间',a.filter(x=>x.r<0).length+' / '+n],['跑赢等权',a.filter(x=>x.r>x.e+1e-9).length+' / '+n],['最差区间',pc(w.r)]])}
 <div class="info">最差的时段是 ${stamp(w.t)} 至 ${stamp(w.t+span-1)}。所选方案 ${pc(w.r)}，五类等权 ${pc(w.e)}。每次从现金重新开始，之后按日历调仓。相邻区间有重叠，不能把次数当作未来概率。</div>
 <details><summary>展开全部 ${n} 个区间</summary>${table(['起始月','所选方案','等权','沪深300','回撤'],a.map(x=>[stamp(x.t),num(x.r),pc(x.e),pc(x.b),pc(x.d)]))}</details></article>
 <div class="two"><article><h2>交易成本的影响</h2>${table(['情景','累计收益','回撤','成本/元'],[test('当前',{}),test('无摩擦',{bp:0,min:0,slip:0}),test('费用翻倍',{min:c.min*2,bp:c.bp*2}),test('多 5 基点',{slip:c.slip+5})])}
 <p class="muted sp">滑点指实际价格相对预期的不利变动。高频、小金额交易对最低费用尤其敏感。</p></article>
 <article><h2>换参数后还能维持吗？</h2>${table(['观察期','月调仓','季调仓','半年调仓'],[3,6,9].map(m=>[m+' 个月',...[1,3,6].map(s=>test('',{months:m,step:s})[1])]))}
 <p class="muted sp">表内为同期累计收益。全部组合都已看过，不能从中挑一个最高值当作未来预期。</p></article></div>
 <div class="two"><article><h2>每次拿掉一只基金</h2>
 ${table(['移除','重算后收益','改持现金'],funds.map((f,i)=>[f.name,[1,5].includes(k)?'不适用':test('',{exclude:i})[1],test('',{},i)[1]]))}
 <p class="muted sp">左列重新排名和分配，右列保留信号，把对应仓位留作现金。单只持有策略不重新选股。</p></article>
 <article><h2>逐年收益</h2>${table(['年份','所选','沪深300','等权'],[...new Set(r.rows.map(x=>stamp(x.t).slice(0,4)))].map(y=>[y+(y==='2026'?' 至11月':''),...[r,all[1],all[2]].map(u=>num(change(u.rows.filter(x=>stamp(x.t).startsWith(y)).map(x=>100*x.ret))))]))}
 <p class="muted sp">按连续持有计算，跨年不重置。风险统计只观察月末，期间可能有更大跌幅。</p></article></div>`
}


function paper(){
 const j=Math.max(0,db.lines.length-1),b=acct.books[k],p=b.rows.at(-1),cap=p?.equity??10000;
 const goal=j<12?plan(b,k,j,acct.data,acct.prior):null;
 const mark=goal?dot(goal.target,acct.prior):0;
 const estimate=goal?sum(goal.target.map((v,i)=>fee(Math.abs(v-b.q[i])*acct.prior[i],rule))):0;
 const next=stamp(83+db.lines.length),ready=ms(next)<ms(today());
 return `<div class="grid"><article class="hero">
 <div class="row"><small>${methods[k][0]} · ${p?p.date:'初始资金'}</small><span class="tag">${p?'估算净值':'等待首期数据'}</span></div>
 <div class="big">${money(cap)}</div>
 <small>可用现金 ${money(b.cash)} · 估算费用 ${money(b.fees)} · 滑点损耗 ${money(b.slip)}</small>
 <div class="stats">${[['已记录',j+' / 12 月'],['累计收益',p?pc(cap/10000-1):'—'],['月末回撤',p?pc(b.dd):'—']].map(([t,v])=>`<div><small>${t}</small><b>${v}</b></div>`).join('')}</div>
 </article><article><h2>${j===12?'观察期已结束':'下一步 · '+next}</h2>
 <p class="sp">${j===12?'查看流水，对照等权和沪深300，导出完整备份。':!db.lines.length?'先补齐 2026 年 12 月整月涨跌幅，供之后的信号使用。首次模拟按 2027 年 1 月 4 日的开盘价估算，首月结束后再记账。':'仅在当月结束后录入。依次记录五只基金的涨跌幅、开收盘价格、分红和交易限制。'}</p>
 <div class="actions">${j<12?`<button class="primary" onclick="record()" ${ready?'':'disabled'}>${ready?'录入 '+next:'等待 '+next+' 结束'}</button>`:''}<button onclick="backup()">备份全部</button></div>
 <p class="muted sp">没有自动行情。未来月份留空，未登记成绩不会显示为零收益。</p></article></div>
 <article><div class="row"><h2>${goal?days[j][0]+' 的整手预案':j===12?'期末持仓':'本月维持原有份额'}</h2><span class="tag">规则 V1</span></div>
 <p class="muted sp">${goal?'目标用截至 '+stamp(82+j)+' 的六个月数据计算。按 '+(j?days[j-1][1]:'2026-12-25')+' 参考收盘价，先预留费用，再按 100 份取整。预案不是成交记录。':'持仓以已登记的模拟流水为准。'}</p>
 <div class="bar">${funds.map((f,i)=>`<i style="background:${colors[i]};width:${100*(goal?goal.target:b.q)[i]*acct.prior[i]/cap}%"></i>`).join('')}</div>
 <small>颜色对应各基金，灰色为现金和预留费用。</small>
 ${table(['基金','参考价','目标比重','已有份额','计划份额','参考金额'],funds.map((f,i)=>[dotIcon(i)+f.name+'<br><small>'+f.code+'</small>',fmt(acct.prior[i],3),goal?fmt(goal.w[i]*100,1)+'%':'—',b.q[i],goal?goal.target[i]:'—',fmt((goal?goal.target:b.q)[i]*acct.prior[i])]))}
 ${goal?`<div class="info">按参考价计算，计划持仓金额 ${money(mark)}，预计费用 ${money(estimate)}，${cap-mark-estimate<0?'存在资金缺口，模拟时会缩减买入量。':'剩余现金 '+money(cap-mark-estimate)+'。'} 真实模拟记账会再计开盘价变化和滑点。${goal.w[4]>0&&goal.target[4]===0?'十年国债的预算不足一手。':''}</div>`:''}
 <details><summary>为什么和历史曲线不一样？</summary><p class="sp">历史页按月收益估算，可用零碎份额。这里固定 1 万元、观察 6 个月、跳过最近一个月，每季首个交易日按开盘价试算。固定持有组仅在首次建仓。更改回测设置不会改动模拟账户。</p>
 <p>按上期末资金和价格预定份数，先卖后买，按表格顺序处理。现金不足时减少整手数量，未成交不追单，不融资。每笔万分之五，最低 5 元，单边滑点 1 基点并向不利方向取整至 0.001 元。费用为假设。月末按未复权收盘价估值，现金分红单独入账。没有逐笔成交、拆合份额和盘中回撤数据。</p></details></article>
 <article><div class="row"><h2>六组平行模拟</h2><button class="soft" onclick="exportLedger()" ${j?'':'disabled'}>导出流水</button></div>
 ${table(['方案','总资产','累计收益','月末回撤','累计费用'],acct.books.map((v,i)=>[`<button class="link" onclick="selectK(${i})">${methods[i][0]}</button>`,fmt(v.rows.at(-1)?.equity??10000),j?num(v.rows.at(-1).equity/10000-1):'—',j?pc(v.dd):'—',fmt(v.fees)]),k)}
 <p class="muted sp">每个账户各用同额虚拟本金，融合组合为事前指定的主方案。只记录已录入的完整月份。可迟录，记录时间随数据保留，不证明实时执行。</p>
 ${b.rows.slice().reverse().map((x,i)=>`<details><summary>${x.date} · ${money(x.equity)} · ${x.trades.length} 条尝试</summary>
 ${x.trades.length?table(['基金','计划变化','实际模拟变化','估价','费用','剩余现金','原因'],x.trades.map(z=>[funds[z.i].name,z.intended,z.qty,z.qty?fmt(z.exec,3):'—',fmt(z.cost),fmt(z.balance),z.reason])):''}
 <p class="muted sp">分红 ${money(x.income)} · 期末现金 ${money(x.cash)} · 系统登记日 ${db.lines[j-i].recorded}</p><p class="break">${escapeText(db.lines[j-i].source)}</p></details>`).join('')}</article>
 <article><h2>已保存的数据</h2>${db.lines.length?db.lines.map((x,i)=>`<details><summary>${x.month} · ${x.recorded} 录入</summary><p class="break">${escapeText(x.source)}</p>${table(['基金','月涨跌','首日开盘','末日收盘','原份分红','新份分红','可交易'],funds.map((f,z)=>[f.name,x.r[z]+'%',...(i?[x.open[z],x.close[z],x.pre[z],x.post[z],x.ok[z]?'是':'否']:['—','—','—','—','—'])]))}</details>`).join(''):'<p class="muted sp">暂无新增月份。可在研究笔记页恢复本机备份。</p>'}</article>`
}
function record(){
 const i=db.lines.length,t=83+i;
 if(i>12||ms(today())<=t)return notify('请等待当月结束');
 const field=(id,n,title,step,min,max,v='')=>`<label>${title}<input type="number" id="${id}${n}" required min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
 form('补充 '+stamp(t),`<p class="muted sp">涨跌幅按原月表口径填百分数，下跌 2% 填 -2。${i?'录入 '+days[i-1][0]+' 开盘价与 '+days[i-1][1]+' 收盘价，均不复权。分红按每份人民币填，按期初交易前后持有的份额区分，不能重复。若遇拆合或无法确认数据，请暂停录入。':'本月仅用于观察，不产生交易。'}</p>
 ${funds.map((f,j)=>`<div class="block"><h3>${f.name} · ${f.code}</h3><div class="inputrow">${field('r',j,'月涨跌（%）',.001,-99.999,300)}
 ${i?`<label>首日交易条件<select id="ok${j}" required><option value="">请选择</option><option value="yes">可交易</option><option value="no">受限，跳过</option></select></label>
 ${field('open',j,'首日开盘',.001,.001,9999)}${field('close',j,'末日收盘',.001,.001,9999)}${field('pre',j,'原份额分红',.000001,0,1000,0)}${field('post',j,'交易后份额分红',.000001,0,1000,0)}`:''}</div></div>`).join('')}
 <label>公开来源和核对说明<textarea required minlength="3" maxlength="600" id="source" rows="3" placeholder="公告、数据链接和价格口径"></textarea></label>
 <label><input type="checkbox" required>我已核对数据及交易日，知道保存后不能回改历史记录。</label>
 <button class="primary sp">锁定并更新六组模拟</button>`,()=>{
  let line={month:stamp(t),recorded:today(),source:$('source').value.trim()};
  for(const f of i?['r','open','close','pre','post']:['r'])line[f]=funds.map((_,j)=>+$(f+j).value);
  if(i)line.ok=funds.map((_,j)=>$('ok'+j).value==='yes');
  const lines=checkLog([...db.lines,line]);
  const preview=ledger(lines).books[0].rows.at(-1);
  const confirmText=preview?('主方案期末估值为 '+money(preview.equity)+'，现金 '+money(preview.cash)+'。'):'仅登记月涨跌幅，不产生交易。';
  if(!confirm(line.month+' · '+confirmText+'核对无误后确认锁定？'))throw Error('未保存，请继续核对。');
  commit({...db,lines});notify('月份已锁定')
 })
}
function exportLedger(){
 const rows=[['策略','日期','代码','计划变化','模拟变化','估计成交价','费用','滑点损耗','月末份额','月末资产','月末现金','本月总分红','交易条件','原因','录入日']];
 acct.books.forEach((book,z)=>book.rows.forEach((x,m)=>funds.forEach((f,i)=>{
  const tr=x.trades.find(t=>t.i===i);
  rows.push([methods[z][0],x.date,f.code,tr?.intended??0,tr?.qty??0,tr?.qty?tr.exec:'',tr?.cost??0,tr?.slip??0,x.qty[i],i?'':x.equity,i?'':x.cash,i?'':x.income,db.lines[m+1].ok[i]?'可交易':'受限',tr?.reason??'无需调整',db.lines[m+1].recorded])
 })));
 csv('2027模拟流水',rows)
}
function notes(){
 const a=audit().sort((x,y)=>Math.abs(y.diff)-Math.abs(x.diff));
 return `<article><div class="row"><h2>核对基金年报</h2><button class="soft" onclick="exportData()">导出月表</button></div>
 <div class="warn">15 组年度对照中，2 组差异超出两位小数的舍入范围。2024 年工银沪深300 相差约 0.50 个百分点，嘉实红利低波相差约 0.15 个百分点。保留原始结果，未调参贴合年报。</div>
 <p class="sp">月度涨跌幅连续相乘，再与各基金 2025 年报列出的净值增长率对照。月数据和年报各允许末位四舍五入。净值与交易价格不同，现金分红也可能改变比较结果。工银 2024 年每 10 份分红 3.356 元，差异具体来源仍待核查。</p>
 <details><summary>查看全部年度对照</summary>${table(['基金','年度','月表复合','净值增长','差值/百分点'],a.map(x=>[link(reports[x.i],funds[x.i].name),x.y,fmt(x.raw)+'%',fmt(x.reported)+'%',x.flag?'<b class="red">'+fmt(x.diff)+'</b>':fmt(x.diff)]))}</details>
 ${table(['基金','月度来源','12-25 参考价','2025 年报'],funds.map((f,i)=>[f.name,link(f.url,f.code),link(refLinks[i],fmt(refPrices[i],3)),link(reports[i],'核对原文')]))}
 <p class="muted sp">2026-12-27 整理。历史月表覆盖 2020-01 至 2026-11，2020 年用于预热。参考价为 2026-12-25 收盘快照，外部来源可能更新。未核验完整逐日成交。${link('https://www.sse.com.cn/disclosure/fund/announcement/c/new/2025-03-31/510350_20250331_2GHB.pdf','工银 2024 年报')} · ${link('https://www.sse.com.cn/disclosure/dealinstruc/closed/c/c_20261224_10842072.shtml','2027 休市安排')} · ${link('https://www.sse.com.cn/assortment/fund/etf/question/','交易规则')}</p></article>
 <div class="two"><article><h2>从零读懂回测</h2><p class="sp">ETF 就像在交易所买卖的一篮子资产。这五只 ETF 中，三只股票类基金可能同时持有相同股票。等额投入不等于风险相同。</p>
 ${methods.map(([n,s],i)=>`<details><summary>${n}</summary><p>${s}${i===0?' 分别为等权、低波加权和趋势轮动。':''}</p></details>`).join('')}
 <p class="info">先看扣费收益，再看最大回撤，即资产从此前高点到低点的最大跌幅。最后检查换起点或去掉某一只基金后，结论会不会反过来。</p>
 <p class="muted sp">理论部分按月观察，跳过最近一个月，波动率用样本标准差。首次建仓后按每年 1 月开始的日历调仓。以调仓前目标金额差估算成本，扣费后再分配。现金零息，不模拟停牌和整手，未补加分红。只用了现在仍存续的五只基金，可能受样本选择影响。</p></article>
 <article><h2>哪些假设容易失效？</h2>
 <p class="sp">${link('https://doi.org/10.1093/acprof:oso/9780199744282.003.0034','等权研究')}提醒我们，复杂模型的估计误差可能抵消分散收益。低波加权没有考虑相关性，遇到利率突变可能集中承担债券风险。</p>
 <p>${link('https://www.aqr.com/Insights/Research/Journal-Article/Time-Series-Momentum','趋势论文')}研究多类期货及远期合约。这里的 ETF 轮动只是一种假设，急剧反转时可能亏损。${link('https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2326253','过拟合研究')}说明不能把多次试验中最好的数字当作未来表现。</p>
 <p>${link('https://github.com/microsoft/qlib','Qlib')} 用来参考时间切分，${link('https://github.com/ricequant/rqalpha','RQAlpha')} 用来参考撮合与费用，${link('https://github.com/akfamily/akshare','AKShare')} 用来研究数据口径，${link('https://github.com/hsliuping/TradingAgents-CN','TradingAgents-CN')} 用来参考反方论证。本站不调用这些项目或任何外部模型。</p></article></div>
 <article><h2>把判断留给以后核对</h2><label>你想验证什么？哪些证据会让你改变想法？<textarea maxlength="1800" id="note" rows="3" placeholder="例如，交易更少会不会反而赚得更多？"></textarea></label>
 <div class="actions"><button class="primary" onclick="noteSave()">保存笔记</button><button onclick="question()">生成复盘提问</button><button onclick="backup()">备份全部</button><button onclick="$('restore').click()">导入备份</button><input hidden id="restore" type="file" accept=".json" onchange="restore(this)"></div>
 <p class="muted sp">只存在此设备的当前浏览器。导入只允许在相同前缀后追加月份并合并笔记。本地备份可编辑，不能充当真实交易证明。</p>
 ${db.notes.map(n=>`<div class="block break">${escapeText(n)}</div>`).join('')}</article>`
}
function exportData(){csv('月度涨跌幅',[['月份',...funds.map(f=>f.code+'涨跌幅%'),'类型'],...acct.data.map((a,i)=>[stamp(i),...a,i<83?'历史月表':'手动补充'])])}
function noteSave(){const x=$('note').value.trim();if(!x)return notify('请先填写笔记');try{commit({...db,notes:[today()+' · '+methods[k][0]+'\n'+x,...db.notes]});render();notify('笔记已保存')}catch(e){notify(e.message)}}
function question(){
 const line=`请用通俗语言审查以下历史模拟，找出能推翻结论的证据。${methods[k][0]}，${stamp(start)} 到 2026-11，观察 ${c.months} 个月，跳过最近一个月，每 ${c.step} 个月调仓。本金 ${c.money}，单边万分之 ${c.bp}，最低 ${c.min}，滑点 ${c.slip} 基点。理论累计 ${pc(r.ret)}，月末最大回撤 ${pc(r.dd)}，等权 ${pc(all[2].ret)}，沪深300 ETF ${pc(all[1].ret)}。假设可用零碎份额，月表与年报有差异。请解释现金、分红和起点选择的影响，提出一项可复核的测试，不提供实盘指令。`;
 form('复制后可向 AI 提问',`<textarea id="copy" readonly rows="10">${escapeText(line)}</textarea><p class="muted sp">仅生成文字，不会自动发送。</p><button type="button" class="primary sp" onclick="copyText()">复制提问</button>`,()=>{})
}
async function copyText(){const e=$('copy');e.select();try{await navigator.clipboard.writeText(e.value);closeBox();notify('已复制')}catch{$('err').textContent='文字已选中，可手动复制。'}}
if(typeof location!=='undefined'&&location.hash==='#study')page=5;
if(typeof location!=='undefined'&&location.hash==='#model')page=6;
if(typeof location!=='undefined'&&location.hash==='#risk')page=7;
if(typeof location!=='undefined'&&location.hash==='#blind')page=8;
if(typeof location!=='undefined'&&location.hash==='#tail')page=9;
if(typeof location!=='undefined'&&location.hash==='#portfolio')page=10;
if(typeof location!=='undefined'&&location.hash==='#intel')page=11;
render()
startWatch()
if(page===6)qRead()
if(page===7)cnRead(true)

if(page===8)bReload()

if(page===10)pFetch()

if(page===11)iFetch(true)
