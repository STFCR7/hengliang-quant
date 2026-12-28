// Portable build, shared by GitHub CI, Windows and Sites.
import './embed.cjs';
import { mkdir,copyFile } from 'node:fs/promises';
for(const [src,dst] of [['worker/index.js','server/index.js'],['.openai/hosting.json','.openai/hosting.json']]){
 await mkdir('dist/'+dst.split('/')[0],{recursive:true});
 await copyFile(src,'dist/'+dst)
}
await import('./validate-artifact.mjs');
