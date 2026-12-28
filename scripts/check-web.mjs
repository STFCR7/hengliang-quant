import {spawnSync} from 'node:child_process';
const checks=['scripts/build.mjs','scripts/check-handoff.mjs','check.cjs','daily-check.cjs','forward-check.cjs',
 'scripts/check-q2.cjs','scripts/check-cn.cjs','scripts/check-tail.cjs',
 'ui-check.cjs','service-check.mjs','scripts/cn-service.mjs','scripts/news-check.mjs',
 'scripts/portfolio-forward-check.mjs','scripts/intel-check.mjs'];
for(const check of checks){
 const r=spawnSync(process.execPath,[check],{stdio:'inherit'});
 if(r.error)throw r.error;
 if(r.status!==0)process.exit(r.status||1);
}
console.log('PASS build and '+(checks.length-1)+' offline Node checks');
