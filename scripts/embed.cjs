const fs=require('node:fs'),read=p=>fs.readFileSync(p,'utf8');
const assets=Object.fromEntries(fs.readdirSync('client').filter(p=>/\.(js|css|html)$/.test(p)).map(p=>[p,read('client/'+p)]));
fs.writeFileSync('worker/index.js',assets['calendar.js']+'\nconst assets='+JSON.stringify(assets)+';\n'+read('worker/archive.js')+'\n'+read('worker/service.js'));
