const fs=require('node:fs'),vm=require('node:vm'),read=p=>fs.readFileSync(p,'utf8');
const assets=Object.fromEntries(fs.readdirSync('client').filter(p=>/\.(js|css|html|json)$/.test(p)).map(p=>[p,read('client/'+p)]));
const common=['data','engine','model'].map(k=>assets[k+'.js']).join('\n');
const training=vm.runInNewContext([common,assets['history.js'],assets['daily.js'],assets['learning.js'],'({samples:learning.samples,w:learning.w})'].join('\n'));
const paper=['function computePaper(records){',common,assets['daily.js'].split('const trials=')[0],
 assets['learning.js'].split('const learning=')[0],'const learning='+JSON.stringify(training)+';',assets['paper-core.js'],
 'return forwardState(records);}',''].join('\n');
const cnFit=JSON.parse(read('research/cn-fit.json')),cnRaw=JSON.parse(read('research/cn.json'));
cnFit.last=cnRaw.rows.at(-1)[2];cnFit.open=cnRaw.rows.at(-1)[1];
cnFit.series=cnFit.last.map((_,i)=>{
 const series=[1],rows=cnRaw.rows.slice(-121);
 for(let k=1;k<rows.length;k++){
  const div=cnRaw.events.find(e=>e[0]===rows[k][0]&&e[1]===i)?.[2]||0;
  series.push(series.at(-1)*(rows[k][2][i]+div)/rows[k-1][2][i])
 }
 return series
});
fs.writeFileSync('worker/index.js',[assets['calendar.js'],'const assets='+JSON.stringify(assets)+';',paper,'const qFit='+read('research/q2-weights.json').trim()+';',read('worker/qforward.js'),read('worker/archive.js'),'const pFirst='+read('research/portfolio-first.json').trim()+';',read('worker/portfolio-forward.js'),'const cnFit='+JSON.stringify(cnFit)+';','const blindFit='+read('research/blind-fit.json').trim()+';',read('worker/blind.js'),assets['b2-study.js'],read('worker/b2.js'),read('worker/cn-paper.js'),'const bulletinsSeed='+read('research/bulletins-20261227.json').trim()+';',read('worker/bulletins.js'),'const intelSeed='+read('research/intel-seed.json').trim()+';',read('worker/intel-core.js'),read('worker/intel.js'),read('worker/service.js')].join('\n'));
