import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { strict as assert } from 'node:assert';
const read=p=>readFileSync(p,'utf8');
const version=read('HANDOFF.md').match(/^# .*?\b(V\d+)\b/m)?.[1];
assert.ok(version,'Missing handoff version');
assert.equal(read('CHANGELOG.md').match(/^## (V\d+)/m)?.[1],version,'Latest update must match handoff');
assert.ok(read('README.md').includes(version),'README needs the current version');
for(const f of ['AGENTS.md','docs/DEVELOPMENT.md','docs/MOBILE.md','docs/RESEARCH.md'])assert.ok(read(f).length>200);
for(const f of ['README.md','HANDOFF.md','CHANGELOG.md','docs/RESEARCH.md','docs/DEVELOPMENT.md','docs/MOBILE.md']){
 for(const [,link] of read(f).matchAll(/\]\(([^)]+)\)/g)){
  if(/^(https?:|#)/.test(link))continue;
  const path=await import('node:path');
  read(path.resolve(path.dirname(f),link.split('#')[0]));
 }
}
const base=process.argv[2];
if(base && !/^0+$/.test(base)){
 assert.match(base,/^[a-f0-9]{40}$/);
 const files=execFileSync('git',['diff','--name-only',base,'HEAD'],{encoding:'utf8'}).trim().split('\n').filter(Boolean);
 const protocol=files.every(x=>/^research\/[^/]+\.md$/.test(x));
 if(files.length&&!protocol){
  for(const f of ['CHANGELOG.md','HANDOFF.md'])assert.ok(files.includes(f),'Update '+f+' for this change');
 }
}
console.log('PASS handoff, release notes and documentation links',version);
