// Pure render and state unit tests with small stubs. No browser or network is used.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('client/index.html','utf8');
const files=[...html.matchAll(/<script src="(.+?)"/g)].map(m=>m[1]);
const src=files.map(n=>fs.readFileSync('client/'+n,'utf8')).join('\n');
const els=new Map(),storage=new Map();
function stub(id){
 if(!els.has(id))els.set(id,{id,clientWidth:314,value:'',textContent:'',innerHTML:'',classList:{toggle(){}},setAttribute(){},showModal(){},close(){},scrollIntoView(){}});
 return els.get(id)
}
const deps={console,assert,window:{addEventListener(){},scrollTo(){}},document:{getElementById:stub,querySelectorAll:()=>[0,1,2,3,4,5,6,7,8,9,10,11].map(stub)},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},clearTimeout(){},setTimeout(){}};
const test=String.raw`
assert.equal(nav[7].id,5);assert.equal(nav[4].id,0);assert.equal(nav[6].id,6);assert.equal(nav[8].id,4);assert.equal(nav[9].id,3);
assert.equal(nav[10].id,2);
assert.equal(nav[11].id,1);
for(iSource of ['nbs','sse','lpr']){
 go(11);assert.doesNotMatch($('view').innerHTML,/NaN|undefined|Infinity/);
 assert.ok($('view').innerHTML.includes('14.80%'));assert.ok($('view').innerHTML.includes('51.14%'));
 assert.ok($('view').innerHTML.includes('512490'));assert.ok($('view').innerHTML.includes('仅留档'))
}
assert.equal(iSafe('javascript:alert(1)','危险'),'危险');
go(4);console.log('PASS I1 source tabs, initial risk hypothesis, offline view, link safety');
for(pGroup of [0,1])for(pMode of Object.keys(pModes)){
 pWindow=0;go(10);const h=$('view').innerHTML;
 assert.doesNotMatch(h,/NaN|undefined|Infinity/);
 assert.ok(h.includes('未通过验收'));assert.ok(h.includes(money(portfolioStudy[pGroup].base.blend.end)));
 for(const i of [0,47]){pWindow=i;assert.ok(pWindowInfo().includes(portfolioStudy[pGroup].windows[i][0]))}
}
for(pGroup of [0,1]){
 go(10);
 assert.ok($('view').innerHTML.includes('P2 · 减少调仓'));
 assert.equal(p2Study[pGroup].windows.length,48);
 for(const mode of Object.keys(p2Modes)){
  p2Choose(mode);
  const text=$('p2Results').innerHTML;
  assert.doesNotMatch(text,/NaN|Infinity|undefined/);
  assert.ok(text.includes(money(p2Study[pGroup].cases[mode].p2.full.net)));
  assert.ok(text.includes(p2Study[pGroup].cases[mode].p2.fresh.loss+'/48'));
 }
}
for (const group of Object.keys(p3Study)) for(const mode of Object.keys(p3Modes)){
 p3Select(group,mode);const h=$('p3Results').innerHTML;
 assert.doesNotMatch(h,/NaN|undefined|Infinity/);
 assert.ok(h.includes(money(p3Study[group].cases[mode].p3.full.net)));
 assert.ok(h.includes(p3Study[group].cases[mode].p3.loss+'/'+p3Study[group].count));
 assert.ok(h.includes(group==='C'?'2017-06':'2024-09'));
}
for(const group of Object.keys(p4Study))for(const mode of Object.keys(p3Modes)){
 p4Select(group,mode);
 const h=$('p4Results').innerHTML;
 assert.doesNotMatch(h,/NaN|undefined|Infinity/);
 assert.ok(h.includes(money(p4Study[group].cases[mode].lw.full.net)));
 assert.ok(h.includes(p4Study[group].cases[mode].lw.loss+'/'+p4Study[group].count));
}
p4Select('D','base');console.log('PASS P4 all 20 combinations');
p3Select('A','base');console.log('PASS P3 all 15 combinations and historical diagnostics');
p2Mode='base';console.log('PASS P2 both groups and 6 stress cases');
pGroup=0;pMode='base';pWindow=0;go(4);console.log('PASS P1 eight cases, 48 windows, navigation');
for(tailIndex of [0,1,2,3])for(tailMode of ['base','double','late']){
 tailMonth=-1;go(9);const h=$('view').innerHTML;
 assert.doesNotMatch(h,/NaN|undefined|Infinity/);assert.ok(h.includes(money(scenarioStudy[tailIndex].base.risk.end)));
 assert.ok(h.includes('未通过验收'));assert.ok(h.includes('十月均线'));
 for(const j of [0,scenarioStudy[tailIndex].roll.length-1]){tailWindowChoose(j);assert.ok($('tailWindow').innerHTML.includes(scenarioStudy[tailIndex].roll[j][0]))}
}
tailIndex=0;tailMode='base';tailMonth=-1;go(4);console.log('PASS T1/T2 12 rendered cases and rolling windows');
for(bFund of [0,1]){
 cnState={state:'verified',entries:[],ledger:{last:'2026-12-25',blind:{version:'B1-20261227',active:{day:'2026-12-25',issued:blindStudy.issued,until:'2027-01-04',values:blindStudy.initial},done:[]}}};
 bNews={books:[0,1].map(()=>({checked:Date.now(),history:[{date:'2026-12-25',seen:Date.now(),id:'AN1234',title:'<script>分红'}]})),state:['saved','saved']};
 go(8);const html=$('view').innerHTML;assert.doesNotMatch(html,/NaN|undefined|Infinity|<script>/);assert.ok(html.includes('&lt;script&gt;分红'));assert.ok(html.includes(bFund?'0.25250':'0.25142'));
 assert.ok(html.includes(bFund?'0.25026':'0.25043'));assert.ok(html.includes(bFund?'47.24%':'45.30%'));
 assert.ok(html.includes('暂停评分'));assert.ok(html.includes('2027-01-04'));
 for(const state of ['gap','action','error','dual']){cnState.state=state;assert.doesNotMatch(bCurrent(),/下跌概率/)}
}
bFund=0;cnState=null;bNews=null;go(4);console.log('PASS blind forecast, disclosure safety, two reports and routing');
for(cnIndex of [0,1])for(cnMode of ['base','sina','double','late']){
 cnMonth=-1;go(7);let view=$('view').innerHTML;
 assert.doesNotMatch(view,/undefined|NaN|Infinity/);assert.match(view,/2021-11-01 至 2022-10-31/);
 assert.ok(view.includes(cnIndex?'14,736.30':'16,076.20'));
 for(const k of [0,131]){cnChoose(k);assert.ok($('cnSlice').innerHTML.includes(cnStudy[cnIndex].roll[k][0]))}
}
cnIndex=0;cnMonth=-1;cnMode='base';go(4);
console.log('PASS CN1 eight views, worst year, heatmap boundaries, routing');
assert.match($('view').innerHTML,/9,398.88/);assert.match($('view').innerHTML,/暂停新判断/);go(0);
assert.ok($('view').innerHTML.includes('13,411.40'));
assert.ok($('plot').innerHTML.includes('<svg'));
for(let j=0;j<6;j++){
 selectK(j);
 for(let x=0;x<4;x++){
  go(x);assert.doesNotMatch($('view').innerHTML,/undefined|NaN|Infinity/);
  assert.ok($('view').innerHTML.length>650);
 }
}
k=0;go(1);assert.ok($('view').innerHTML.includes('14 / 60'));
go(2);assert.ok($('view').innerHTML.includes('4,568.60'));
go(3);$('note').value='<html>test&';noteSave();
assert.ok($('view').innerHTML.includes('&lt;html&gt;test&amp;'));
assert.deepEqual(validate(JSON.parse(localStorage.getItem(key))),db);
assert.throws(()=>validate({...db,lines:[{month:'2027-01'}]}));
settings();assert.ok($('formbody').innerHTML.includes('重新计算'));
assert.ok($('view').innerHTML.includes('17.48%'));
for(const v of [3,6,9]){
 c={...defaults,months:v,slip:10,min:10,money:5000,step:1};
 for(const startAt of [12,24,36,48,60]){
  start=startAt;go(1);assert.doesNotMatch($('view').innerHTML,/undefined|NaN|Infinity/);
 }
}
resetParams();
nav[6].onclick();assert.equal(page,6);
for(qGroup of [0,1])for(qMode of Object.keys(qTitles))for(qArm of ['mix','ridge','forest']){
 updateQ();assert.doesNotMatch($('qBody').innerHTML,/undefined|Infinity|NaN/);assert.match($('qBody').innerHTML,/验收/)
}
console.log('PASS 24 group, cost and learner combinations');
nav[5].onclick();assert.equal(page,5);
for(let z=0;z<5;z++){
 activeStudy=z;render();readWindow(0);readWindow(68);
 assert.match($('view').innerHTML,/longPlot/);
 assert.doesNotMatch($('view').innerHTML,/NaN|undefined|Infinity/);
 for(let y=-1;y<7;y++){studyYear=y;assert.doesNotMatch(compareTable(),/undefined|NaN|Infinity/)}
}
assert.equal(study.rolling.length,69);
console.log('PASS 5 long-run charts, all 40 period tables, 69 rolling windows');
console.log('PASS 24 page/strategy combinations, settings, start years, note round-trip, HTML escaping, chart markup and paper budget');
`;
vm.runInNewContext(src+'\n'+test,deps);

vm.runInNewContext(`
const testRows=Array.from({length:13},(_,i)=>({month:stamp(i+83),recorded:stamp(84+i)+'-02',source:'TEST ONLY',r:unit(),pre:unit(),post:unit(),open:refPrices.slice(),close:refPrices.slice(),ok:unit().map(()=>true)}));
for(let t=1;t<=13;t++){
 db.lines=testRows.slice(0,t);go(2);
 assert.doesNotMatch($('view').innerHTML,/NaN|undefined|Infinity/);
 assert.equal(acct.books[0].rows.length,t-1);
}
assert.ok($('view').innerHTML.includes('观察期已结束'));
console.log('PASS view transitions from initial update to final observation (synthetic fixtures only)');
`,deps);
