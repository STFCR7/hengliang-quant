// Q2 frozen 2026-12-27. No access to user accounts. Only confirmed snapshots advance the simulation.
function qScore(h){
 const score={mix:[],ridge:[],forest:[]};
 const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
 const variance=a=>{const m=mean(a);return mean(a.map(v=>(v-m)**2))*a.length/(a.length-1)};
 const round=x=>Number(x.toFixed(8));
 for(let i=0;i<4;i++){
  const p=h.slice(-121).map(v=>v[i]),last=p.at(-1),r=p.slice(1).map((v,j)=>v/p[j]-1);
  const x=[...[5,20,60,120].map(k=>last/p.at(-1-k)-1),...[20,60].map(k=>Math.sqrt(variance(r.slice(-k)))),
   last/Math.max(...p.slice(-60))-1,last/mean(p.slice(-60))-1];
  const linear=qFit.intercept+x.reduce((a,v,k)=>a+qFit.coef[k]*(v-qFit.mean[k])/qFit.std[k],0);
  const forest=mean(qFit.trees.map(tree=>{
   let node=tree[0];
   while(node[0]>=0)node=tree[Math.fround(x[node[0]])<=node[1]?node[2]:node[3]];
   return node[4]
  }));
  score.mix.push(round((linear+forest)/2));score.ridge.push(round(linear));score.forest.push(round(forest))
 }
 return score
}
function qTarget(score){
 const w=[.2,.2,.2,.2];
 if(score){
  const k=[0,1,2,3].sort((a,b)=>score[b]-score[a]||a-b);
  for(const [i,j] of [[k[0],k[3]],[k[1],k[2]]])if(score[i]-score[j]>.02){w[i]=.3;w[j]=.1}
 }
 return w
}
function qRecord(records){
 const now=records.at(-1),last=records.at(-2),prior=last?.q2;
 const fail=reason=>({hold:reason});
 if(now.hold||prior?.hold||!last||last.next!==now.day||(!prior&&last.day!==qFit.asOf))return fail('continuity');
 if(now.data.slice(0,4).some((a,i)=>Math.abs(a.prev-last.data[i].price)>.00001||Math.abs(a.bars.at(-2)[1]-last.data[i].price)>.0011))return fail('action');
 const cents=v=>Math.round((v+1e-8)*100)/100;
 const price=now.data.slice(0,4).map(v=>v.price),value=q=>q.reduce((s,n,i)=>s+n*price[i],0);
 const check=now.day.slice(0,7)!==now.next.slice(0,7)&&['01','04','07','10'].includes(now.next.slice(5,7));
 const res={version:'Q2-20261227',scores:null,accounts:{}};
 if(check){
  const h=qFit.history.slice(),recent=records.filter(row=>row.day>qFit.asOf);
  for(const row of recent)h.push(row.data.slice(0,4).map((a,i)=>h.at(-1)[i]*a.price/a.prev));
  res.scores=qScore(h)
 }
 for(const method of ['mix','forest','equal','hold']){
  const old=prior?.accounts[method],q=old?old.qty.slice():[0,0,0,0],fills=[];
  let cash=old?old.cash:10000,totalFees=old?old.fees:0;
  const delta=old?.pending;
  if(delta){
   for(const i of [0,1,2,3].sort((a,b)=>delta[a]-delta[b]||a-b)){
    if(!delta[i])continue;
    let n=delta[i];const a=now.data[i],buy=n>0,base=Math.round(a.open*1000);
    const x=(buy?Math.ceil(base*10001/10000):Math.floor(base*9999/10000))/1000;
    if((a.open/a.prev-1)*(buy?1:-1)>=.099)n=0;
    const fee=k=>k?cents(Math.max(5,Math.abs(k*x)*.0005)):0;
    while(n>0&&cents(x*n+fee(n))>cash)n-=100;
    const charge=fee(n);cash=cents(cash-n*x-charge);totalFees=cents(totalFees+charge);q[i]+=n;
    if(q[i]<0||cash<0||n%100!==0||x<=0)throw Error('invalid Q2 state');
    fills.push([codes[i],delta[i],n,x,charge,cash])
   }
  }
  const nav=cents(cash+value(q)),peak=Math.max(old?.peak||10000,nav),dd=Math.min(old?.dd||0,nav/peak-1);
  let pending=null;
  if(check&&(method!=='hold'||!old?.started)){
   pending=qTarget(res.scores[method]).map((w,i)=>Math.abs(nav*w-q[i]*price[i])<nav*.05-1e-8?0:Math.floor(nav*w/(100*price[i])+1e-9)*100-q[i])
  }
  res.accounts[method]={qty:q,nav,cash,fees:totalFees,pending,started:!!(old?.started||pending),fills,peak,dd}
 }
 return res
}
