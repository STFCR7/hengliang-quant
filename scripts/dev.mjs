import http from 'node:http';
import app from '../worker/index.js';
const arg=key=>process.argv[process.argv.indexOf(key)+1];
http.createServer(async(req,res)=>{
 try{
  const result=await app.fetch(new Request('http://localhost'+req.url,{method:req.method}));
  res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))
 }catch{res.writeHead(500);res.end()}
}).listen(Number(process.env.PORT||(process.argv.includes('--port')?arg('--port'):5173)),'127.0.0.1',function(){console.log('http://127.0.0.1:'+this.address().port+'/#portfolio')});
