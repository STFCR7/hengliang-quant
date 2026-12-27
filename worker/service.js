const quotesURL='https://qt.gtimg.cn/q='+codes.join(',');
const seriesURL=code=>'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param='+code+',day,,,100,qfq';
const sinaURL='https://hq.sinajs.cn/list='+codes.join(',');
function parseSina(s,list=codes){
 return list.map(code=>{
  const a=s.split('hq_str_'+code+'="')[1].split('"')[0].split(',');
  return {code,time:a[30]+'T'+a[31],open:+a[1],prev:+a[2],price:+a[3]}
 })
}
async function pull(url){
 const ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),7000);
 try{
  const r=await fetch(url,{headers:url.startsWith('https://api.fund.eastmoney.com/')?{Referer:'https://fund.eastmoney.com/'}:url.startsWith('https://www.chinamoney.com.cn/ags/ms/')?{Referer:'https://www.chinamoney.com.cn/chinese/bklpr/'}:url.startsWith('https://hq.sinajs.cn/list=')?{Referer:'https://finance.sina.com.cn/'}:{},signal:ctrl.signal,redirect:'error'});
  if(!r.ok)throw Error('HTTP '+r.status);
  return await r.text()
 }finally{clearTimeout(tm)}
}
function getTencentFields(raw,block,code){
 const marker='v_'+code+'="';
 const fields=raw.includes(marker)?raw.split(marker)[1].split('"')[0].split('~'):block.qt?.[code];
 if(!fields||fields[2]!==code.slice(2)||!/^\d{14}$/.test(fields[30]))return null;
 return {code,time:fields[30].replace(/^(....)(..)(..)(..)(..)(..)$/, '$1-$2-$3T$4:$5:$6'),
   open:+fields[5],price:+fields[3],prev:+fields[4]}
}
let latest=null;
async function feed(){
 if(latest&&Date.now()-latest.at<35000){
  try{verifyFeed(latest.data);return latest}catch{}
 }
 const [raw,sina,...lines]=await Promise.all([pull(quotesURL).catch(()=>''),pull(sinaURL).then(parseSina).catch(()=>null),...codes.map(c=>pull(seriesURL(c)))]);
 const blocks=lines.map((v,i)=>JSON.parse(v).data[codes[i]]),clock=marketTime();
 const bars=blocks.map(b=>{
  const prices=b.qfqday;
  if(!Array.isArray(prices)||!prices.length||prices.at(-1)[0]>clock.date)throw Error('adjusted data unavailable');
  return prices.filter(a=>a[0]<=clock.close).slice(-61).map(a=>[a[0],+a[2]])
 });
 const join=quotes=>quotes.map((x,i)=>({...x,bars:bars[i]}));
 let data=join(codes.map((code,i)=>getTencentFields(raw,blocks[i],code))),source='腾讯',cross=false;
 try{verifyFeed(data)}catch(e){
  if(!sina)throw e;
  data=join(sina);verifyFeed(data);source='新浪'
 }
 if(source==='腾讯'&&sina&&!clock.watching){
  cross=dualConfirmed(data,sina);
  if(!cross&&sina.every(x=>x.time.startsWith(clock.close+'T')&&x.time.slice(11,16)>='15:00'))throw Error('source conflict')
 }
 latest={at:Date.now(),data,source,cross,second:cross?sina:null};
 return latest
}
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
  if(path==='/api/intel'&&['GET','POST'].includes(request.method)){
   if(request.method==='POST'&&request.headers.get('X-Research')!=='I1')return new Response(null,{status:403,headers});
   try{return Response.json(await intelJournal(env.BUCKET,request.method==='POST'),{headers})}
   catch{return Response.json({state:'unavailable'},{status:503,headers})}
  }
  if(path==='/api/bulletins'&&['GET','POST'].includes(request.method)){
   if(request.method==='POST'&&request.headers.get('X-Research')!=='B1')return new Response(null,{status:403,headers});
   try{return Response.json(await bulletins(env.BUCKET,request.method==='POST'),{headers})}
   catch{return Response.json({state:'unavailable'},{status:503,headers})}
  }
  if(path==='/api/cn'&&['GET','POST'].includes(request.method)){
   if(request.method==='POST'&&request.headers.get('X-Research')!=='CN1')return new Response(null,{status:403,headers});
   try{
    const r=await cnJournal(env.BUCKET,request.method==='POST');
    try{r.b2=b2Score(r.ledger,r.state)}catch{r.b2={state:'paused'}}
    return Response.json(r,{headers})
   }
   catch{return Response.json({state:'unavailable'},{status:503,headers})}
  }
  if(path==='/api/portfolio'&&request.method==='GET'){
   try{return Response.json(pScore((await journal(env?.BUCKET,false)).records),{headers})}
   catch{return Response.json({state:'unavailable'},{status:503,headers})}
  }
  if(path==='/api/observe'&&['GET','POST'].includes(request.method)){
   if(request.method==='POST'&&request.headers.get('X-Research')!=='D1')return new Response(null,{status:403,headers});
   try{return Response.json(await journal(env?.BUCKET,request.method==='POST'),{headers})}
   catch{return Response.json({state:'unavailable'},{status:503,headers})}
  }
  if(!['HEAD','GET'].includes(request.method))return new Response(null,{status:405,headers});
  if(path==='/api/market'){
   try{return Response.json(await feed(),{headers})}
   catch(e){
    const cause=/^(HTTP |source conflict|date |schema|adjusted data unavailable|数据缺失)/.test(e.message)?String(e.message).slice(0,70):'source unavailable';
    console.error('quotes',cause,marketTime().date);
    return Response.json({unavailable:true,cause,clock:marketTime().date},{status:503,headers})}
  }
  const file=path==='/'?'index.html':path.slice(1);
  if(!Object.hasOwn(assets,file))return new Response(null,{status:404,headers});
  const type=file.endsWith('.json')?'application/json':file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html';
  return new Response(request.method==='HEAD'?null:assets[file],{headers:{...headers,'Content-Type':type+'; charset=utf-8'}})
 }
};
