'use strict';
// L1 predicts whether a fixed five-session round trip would clear both fees.
// Features depend on order and differences of adjusted closes, invariant to constant revisions.
function featuresL1(h,t,i){
 const p=h.slice(t-60,t+1).map(r=>r[3][i]),last=p[60],mean=n=>sum(p.slice(-n))/n;
 const sign=x=>Math.sign(Math.round(x*100000));
 return [1,...[5,20,60].map(n=>sign(last-p[60-n])),sign(mean(20)-mean(60)),sign(last-mean(20)),
  sum(p.slice(-20).map((v,j)=>sign(v-p[40+j])))/20,sign(last-Math.max(...p.slice(40,60)))]
}
function outcomeL1(h,t,i){
 const [next,open]=h[t+1],exit=h[t+5];
 const size=d1Size(h[t][2][i]),fill=d1Size(open[i]),q=Math.min(size.q,fill.q);
 if(!q)return null;
 const sell=d1Price(exit[2][i],false,rule);
 let dividend=0;
 for(const [d,[idx,v]] of Object.entries(eventsD1))if(idx===i&&d>next&&d<=exit[0])dividend+=v;
 const gross=cent(q*(sell-fill.x+dividend));
 return cent(gross-cent(fee(q*fill.x,rule))-cent(fee(q*sell,rule)))
}
function fitL1(samples){
 const w=Array(8).fill(0);
 const prob=x=>1/(1+Math.exp(-sum(x.map((a,i)=>a*w[i]))));
 for(let j=0;j<60;j++){
  const g=w.map(()=>0);
  for(const {x,y} of samples){
   const delta=prob(x)-Number(y>0);
   for(let k=0;k<w.length;k++)g[k]+=delta*x[k]
  }
  for(let k=0;k<w.length;k++)w[k]-=.4*(g[k]/samples.length+(k?.04*w[k]:0))
 }
 return w
}
function scoreL1(w,x){return 1/(1+Math.exp(-sum(x.map((v,k)=>v*w[k]))))}
function trainL1(h){
 const samples=[],groups=[],out=[];
 // Each group is spaced five sessions apart. First 24 completed groups are warm-up.
 for(let t=66;t+5<h.length;t+=5){
  const batch=[0,1,2,3].map(i=>({i,x:featuresL1(h,t,i),y:outcomeL1(h,t,i),end:h[t+5][0]})).filter(a=>a.y!==null);
  if(groups.length>=24){
   const w=fitL1(samples);
   for(const a of batch){
    const s=scoreL1(w,a.x),[b,f,m,l,cross,above]=a.x;
    const votes=Number(s>=.5)+Number(m>0&&l>0&&cross>0&&above>0)+Number(f<0&&l>0);
    out.push({date:h[t][0],until:samples.at(-1).end,end:a.end,i:a.i,s,y:a.y,combine:votes>=2})
   }
  }
  samples.push(...batch);groups.push(t)
 }
 const summary=[x=>x.s>=.5,x=>x.combine,()=>true].map(fn=>{
  const a=out.filter(fn);return [a.length,a.filter(v=>v.y>0).length,cent(sum(a.map(v=>v.y)))]
 });
 return {samples,w:fitL1(samples),last:samples.at(-1).end,n:samples.length,out,summary}
}
const learning=trainL1(dailyHistory);
function modelsPage(){
 const l=learning;
 return `<article><h2>模型实验室 · L1</h2><p class="sp">先学过去，再看之后的表现。模型学习一个问题，假如下一交易日开盘模拟买入，持有 5 个交易日，到第 5 天收盘退出，扣掉双边费用后还剩利润吗？</p>
 ${tiles([['训练样本',l.n+' 组'],['分段验证',l.out.length+' 组'],['样本截止',l.last.slice(5)]])}
 <p class="muted">训练样本含后续已到期的验证组。每组是某一只 ETF 的一个区间，四只基金同日表现可能相关。</p>
 ${table(['独立试算','参与','盈利','合计盈亏'],l.summary.map(([n,w,p],i)=>[['逻辑回归','三票取二','每次都参与'][i],n,w,money(p)]))}
 <p class="warn">这些是各笔固定预算的独立试算，不能当作账户收益。即使猜对次数较多，单次大亏也可能抵消多次盈利。模型只作对照，不控制模拟账户。</p>
 <details><summary>如何训练和融合？</summary><p class="sp">首批 24 个五日区间用来训练。每隔五天，用当时已经结束的样本重新拟合带惩罚项的逻辑回归，再测下一个区间。输入有涨跌方向、均线关系、上涨天数和突破情况。模型打分达到 0.5、日线趋势满足、长期上涨但短期回调，各算一票，至少两票才通过。国债预算不足，不训练。</p>
 <p>验证期 ${l.out[0].date} 至 ${l.out.at(-1).end}。样本少、市场环境单一。价格使用复权序列做比较、未复权开收盘算现金，加入已核实分红。本表仅显示历史。前瞻账户每满 5 个连续交易日，用新增的双源记录单独更新模型，不回写旧成绩。</p>
 <p>${link('https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html','时间序列切分')}　${link('https://github.com/vnpy/vnpy_paperaccount','模拟账户参考')}　${link('https://www.quantconnect.com/docs/v2/writing-algorithms/optimization/walk-forward-optimization','滚动检验')}</p></details>
 <div class="actions"><button onclick="exportL1()">导出逐笔验证</button></div></article>`
}
function exportL1(){csv('L1分段检验',[['训练截至','判断日','退出日','代码','研究评分','融合通过','净盈亏'],...learning.out.map(a=>[a.until,a.date,a.end,codes[a.i],a.s.toFixed(5),+a.combine,a.y])])}
