const vm=require('node:vm'),fs=require('node:fs');
let src=['data','engine','model'].map(n=>fs.readFileSync('client/'+n+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n'+fs.readFileSync('tests.js','utf8'),{console,assert:require('node:assert/strict')});
