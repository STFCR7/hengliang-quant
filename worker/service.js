const quotesURL='https://qt.gtimg.cn/q='+codes.join(',');
const seriesURL=code=>'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param='+code+',day,,,100,qfq';
async function pull(url){
 const ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),7000);
 try{
  const r=await fetch(url,{signal:ctrl.signal,redirect:'error'});
  if(!r.ok)throw Error('source');
  return await r.text()
 }finally{clearTimeout(tm)}
}
let latest=null;
async function feed(){
 if(latest&&Date.now()-latest.at<35000){
  try{verifyFeed(latest.data);return latest}catch{}
 }
 const [raw,...lines]=await Promise.all([pull(quotesURL),...codes.map(c=>pull(seriesURL(c)))]);
 const clock=marketTime();
 const data=codes.map((code,i)=>{
  const fields=raw.split('v_'+code+'="')[1].split('"')[0].split('~');
  const stamp=fields[30];
  if(fields[2]!==code.slice(2)||!/^\d{14}$/.test(stamp))throw Error('schema');
  const time=stamp.replace(/^(....)(..)(..)(..)(..)(..)$/, '$1-$2-$3T$4:$5:$6');
  const block=JSON.parse(lines[i]).data[code];
  const bars=block.qfqday;
  if(!Array.isArray(bars)||bars.at(-1)[0]>clock.date)throw Error('adjusted data unavailable');
  return {code,time,price:+fields[3],prev:+fields[4],bars:bars.filter(a=>a[0]<=clock.close).slice(-61).map(a=>[a[0],+a[2]])}
 });
 verifyFeed(data);
 latest={at:Date.now(),data};
 return latest
}
export default {
 async fetch(request){
  const path=new URL(request.url).pathname;
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
  if(!['HEAD','GET'].includes(request.method))return new Response(null,{status:405,headers});
  if(path==='/api/market'){
   try{return Response.json(await feed(),{headers})}
   catch{return Response.json({unavailable:true},{status:503,headers})}
  }
  const file=path==='/'?'index.html':path.slice(1);
  if(!Object.hasOwn(assets,file))return new Response(null,{status:404,headers});
  const type=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html';
  return new Response(request.method==='HEAD'?null:assets[file],{headers:{...headers,'Content-Type':type+'; charset=utf-8'}})
 }
};
