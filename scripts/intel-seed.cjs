// Run only for the first I1 snapshot with the actual retrieved temporary source files.
// Never overwrite a frozen seed. Actual capture times come from the files written immediately after HTTP read.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=process.argv[2]||'/tmp',file=n=>root+'/intel-'+n;
const read=p=>fs.readFileSync(p,'utf8'),load=p=>JSON.parse(read(p));
const cn=load('research/cn-fit.json'),raw=load('research/cn.json');
cn.last=raw.rows.at(-1)[2];cn.open=raw.rows.at(-1)[1];cn.series=cn.last.map((_,i)=>{
 const h=[1],rows=raw.rows.slice(-121);for(let k=1;k<rows.length;k++){
  const div=raw.events.find(e=>e[0]===rows[k][0]&&e[1]===i)?.[2]||0;
  h.push(h.at(-1)*(rows[k][2][i]+div)/rows[k-1][2][i])
 }return h
});
const ctx=new Function([read('client/calendar.js'),'const cnFit='+JSON.stringify(cn)+';','const blindFit='+read('research/blind-fit.json')+';',read('worker/blind.js'),read('worker/cn-paper.js'),read('worker/intel-core.js'),'return {iList,iLpr,iParseProfit,iText,iDecision,iReview,iAddProfit};'].join('\n'))();
const snap=n=>{const p=file(n),b=fs.readFileSync(p);return [b.toString('utf8'),Math.floor(fs.statSync(p).mtimeMs),crypto.createHash('sha256').update(b).digest('hex')]};
const a=snap('nbs.html'),b=snap('sse.html'),l=snap('lpr-api.json'),old=snap('nbs-oldlist.html');
const nbs=ctx.iList('nbs',...a),sse=ctx.iList('sse',...b),lpr=ctx.iLpr(JSON.parse(l[0]),l[1],l[2]);
const c=nbs.find(x=>x.title.includes('全国规模以上工业企业利润')),d=ctx.iList('nbs',...old).find(x=>x.title.includes('全国规模以上工业企业利润'));
assert.ok(c&&d);
const profits=[ctx.iParseProfit(d,...snap('prior-canonical.html')),ctx.iParseProfit(c,...snap('nbs-detail.html'))];
assert.equal(profits[0].rate,16);assert.equal(profits[1].rate,14.8);
const verifyLpr=(n,row)=>{
 const [html,seen,hash]=snap(n+'.html'),plain=ctx.iText(html).replaceAll(' ','');
 const m=plain.match(/1年期LPR为(\d+(?:\.\d+)?)%，5年期以上LPR为(\d+(?:\.\d+)?)%/);
 assert.ok(m&&plain.includes(row.date.replace(/-(\d\d)-(\d\d)/,(_,a,b)=>'年'+(+a)+'月'+(+b)+'日')));assert.deepEqual(m.slice(1).map(Number),row.rate);
 return {date:row.date,seen,hash,rate:row.rate,url:n==='lpr-detail'?'https://www.chinamoney.com.cn/chinese/rdgz/20261221/3469364.html':'https://www.chinamoney.com.cn/chinese/rdgz/20261120/3453464.html'}
};
const rateDetails=[verifyLpr('lpr-detail',lpr[0]),verifyLpr('lpr-old',lpr[1])];
const [html,seen,hash]=snap('sse-detail.html');
const txt=ctx.iText(html).replaceAll(' ','');
assert.ok(txt.includes('基金代码：512490')&&txt.includes('自2026年12月28日起')&&txt.includes('主做市服务'));
const example={code:'512490',date:'2026-12-25',effective:'2026-12-28',type:'主做市服务',seen,hash,url:'https://www.sse.com.cn/disclosure/announcement/general/jjzssgg/c/c_20261225_10842403.shtml'};
const now=Date.now(),forecast=ctx.iDecision(profits,[],[],now);assert.ok(forecast&&forecast.delta===-1.2);
assert.equal(ctx.iReview(profits,[forecast],[],now)[0].state,'waiting');
const book=(history,s)=>({history,checked:s[1],gap:false});
const seed={version:'I1-20261227',books:{nbs:book(nbs,a),sse:book(sse,b),lpr:book(lpr,l)},profits,rateDetails,example,forecasts:[forecast],attempt:now,status:{nbs:'checked',sse:'checked',lpr:'checked',detail:'checked'},capture:'direct HTTPS from research executor'};
assert.ok(!fs.existsSync('research/intel-seed.json'));
fs.writeFileSync('research/intel-seed.json',JSON.stringify(seed)+'\n');
console.log('NBS',nbs.length,'SSE',sse.length,'LPR',lpr.length,'profit',profits.map(x=>[x.period,x.rate]),'forecast',forecast);

