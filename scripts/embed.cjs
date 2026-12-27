const fs=require('node:fs'),vm=require('node:vm'),read=p=>fs.readFileSync(p,'utf8');
const assets=Object.fromEntries(fs.readdirSync('client').filter(p=>/\.(js|css|html|json)$/.test(p)).map(p=>[p,read('client/'+p)]));
const common=['data','engine','model'].map(k=>assets[k+'.js']).join('\n');
const training=vm.runInNewContext([common,assets['history.js'],assets['daily.js'],assets['learning.js'],'({samples:learning.samples,w:learning.w})'].join('\n'));
const paper=['function computePaper(records){',common,assets['daily.js'].split('const trials=')[0],
 assets['learning.js'].split('const learning=')[0],'const learning='+JSON.stringify(training)+';',assets['paper-core.js'],
 'return forwardState(records);}',''].join('\n');
fs.writeFileSync('worker/index.js',[assets['calendar.js'],'const assets='+JSON.stringify(assets)+';',paper,'const qFit='+read('research/q2-weights.json').trim()+';',read('worker/qforward.js'),read('worker/archive.js'),read('worker/service.js')].join('\n'));
