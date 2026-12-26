const quotesURL='https://qt.gtimg.cn/q='+codes.join(',');
const seriesURL=code=>'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param='+code+',day,,,100,qfq';
const sinaURL='https://hq.sinajs.cn/list='+codes.join(',');
function parseSina(s){
 return codes.map(code=>{
  const a=s.split('hq_str_'+code+'="')[1].split('"')[0].split(',');
  return {code,time:a[30]+'T'+a[31],open:+a[1],prev:+a[2],price:+a[3]}
 })
}
async function pull(url){
 const ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),7000);
 try{
  const r=await fetch(url,{headers:url===sinaURL?{Referer:'https://finance.sina.com.cn/'}:{},signal:ctrl.signal,redirect:'error'});
  if(!r.ok)throw Error('HTTP '+r.status);
  return await r.text()
 }finally{clearTimeout(tm)}
}
let latest=null;
async function feed(){
 if(latest&&Date.now()-latest.at<35000){
  try{verifyFeed(latest.data);return latest}catch{}
 }
 const [raw,sina,...lines]=await Promise.all([pull(quotesURL).catch(()=>''),pull(sinaURL).then(parseSina).catch(()=>null),...codes.map(c=>pull(seriesURL(c)))]);
 const blocks=lines.map((v,i)=>JSON.parse(v).data[codes[i]]);
 const clock=marketTime();
 const data=codes.map((code,i)=>{
  const fields=raw.includes('v_'+code+'=')?raw.split('v_'+code+'="')[1].split('"')[0].split('~'):blocks[i].qt[code];
  const stamp=fields[30];
  if(fields[2]!==code.slice(2)||!/^\d{14}$/.test(stamp))throw Error('schema');
  const time=stamp.replace(/^(....)(..)(..)(..)(..)(..)$/, '$1-$2-$3T$4:$5:$6');
  const block=blocks[i];
  const bars=block.qfqday;
  if(!Array.isArray(bars)||bars.at(-1)[0]>clock.date)throw Error('adjusted data unavailable');
  if(time.slice(0,10)!==clock.quote||!bars.some(a=>a[0]===clock.close))throw Error('date '+time.slice(0,10)+' '+bars.at(-1)[0]);
  return {code,time,open:+fields[5],price:+fields[3],prev:+fields[4],bars:bars.filter(a=>a[0]<=clock.close).slice(-61).map(a=>[a[0],+a[2]])}
 });
 let source='腾讯',cross=false;
 try{verifyFeed(data)}catch(e){
  if(!sina)throw e;
  data.forEach((x,i)=>Object.assign(x,sina[i]));
  verifyFeed(data);source='新浪'
 }
 if(source==='腾讯'&&sina&&!clock.watching){
  const valid=sina.every(x=>x.time.slice(0,10)===clock.close&&x.time.slice(11,16)>='15:00'&&Date.parse(x.time+'+08:00')<=Date.now()+30000);
  if(valid){
   if(!data.every((x,i)=>x.price===sina[i].price&&x.open===sina[i].open))throw Error('source conflict');
   cross=true
  }
 }
 latest={at:Date.now(),data,source,cross,second:cross?sina:null};
 return latest
}
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
  if(path==='/api/observe'&&['GET','POST'].includes(request.method)){
   if(request.method==='POST'&&request.headers.get('X-Research')!=='D1')return new Response(null,{status:403,headers});
   try{return Response.json(await journal(env?.BUCKET,request.method==='POST'),{headers})}
   catch{return Response.json({state:'unavailable'},{status:503,headers})}
  }
  if(!['HEAD','GET'].includes(request.method))return new Response(null,{status:405,headers});
  if(path==='/api/market'){
   try{return Response.json(await feed(),{headers})}
   catch(e){
    const cause=/^(HTTP |date |schema|adjusted data unavailable|数据缺失)/.test(e.message)?String(e.message).slice(0,70):'source unavailable';
    console.error('quotes',cause,marketTime().date);
    return Response.json({unavailable:true,cause,clock:marketTime().date},{status:503,headers})}
  }
  const file=path==='/'?'index.html':path.slice(1);
  if(!Object.hasOwn(assets,file))return new Response(null,{status:404,headers});
  const type=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html';
  return new Response(request.method==='HEAD'?null:assets[file],{headers:{...headers,'Content-Type':type+'; charset=utf-8'}})
 }
};
