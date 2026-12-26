const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const source=['data','engine','model','calendar','history','daily','watch'].map(x=>fs.readFileSync('client/'+x+'.js','utf8')).join('\n');
vm.runInNewContext(source+'\n'+String.raw`
const at=iso=>Date.parse(iso+'+08:00');
assert.equal(marketTime(at('2026-12-27T11:00')).next,'2026-12-28');
assert.equal(adjacent('2026-12-31'),'2027-01-04');
assert.equal(adjacent('2027-02-04'),'2027-02-15');
assert.equal(marketTime(at('2028-01-10T10:01')).close,null);
const t=at('2026-12-27T10:01');
assert.equal(verifyFeed(quoteSnapshot,t).stage,'休市');
for (const bad of [x=>x.pop(),x=>x[0].bars.pop(),x=>x[0].bars[2][1]=0,x=>x[2].time='2026-12-25T14:59:00',x=>x[3].price+=.01,x=>x[4].code='sh510350']){
 const f=JSON.parse(JSON.stringify(quoteSnapshot));bad(f);assert.throws(()=>verifyFeed(f,t))
}
const live=quoteSnapshot.map(v=>({...v,time:'2026-12-28T09:59:00',prev:v.price,price:v.price*1.01}));
assert.equal(verifyFeed(live,at('2026-12-28T10:00')).close,'2026-12-25');
assert.throws(()=>verifyFeed(live,at('2026-12-28T10:03')));
assert.throws(()=>verifyFeed(live,at('2026-12-28T15:11')));
for(let i=1;i<dailyHistory.length;i++){
 const [d,o,c,a]=dailyHistory[i];
 assert.ok(pricesOk(o)&&pricesOk(c)&&pricesOk(a));
 assert.equal(d,adjacent(dailyHistory[i-1][0]))
}
assert.equal(dailyHistory.length,305);
const obs=observations(quoteSnapshot);
assert.deepEqual(obs.filter(x=>x.ok).map(x=>x.i),[2]);assert.equal(obs[2].total,1925.8);
assert.equal(obs[4].q,0);assert.ok(obs[2].d20>0&&refPrices[2]/dailyHistory.at(-21)[2][2]<1);
assert.deepEqual(trials.map(x=>x.rows.at(-1)[1]),[9398.88,9291.55,8725,8952.78]);
assert.equal(trials[0].fees,345);
for (const trial of trials){
 assert.equal(trial.rows.length,238);for(const [s,d,,q,,,cash] of trial.orders)assert.ok(adjacent(s)===d&&q%100===0&&cash>=0)
}
for(const n of [100,175,250]){
 const truncated=replayD1('trend',rule,dailyHistory.slice(0,n));
 assert.deepEqual(truncated.rows,trials[0].rows.slice(0,n-67));
}
const eq=trials[1].rows;
const cash=d=>eq.find(x=>x[0]===d)[2];
assert.equal(cent(cash('2026-01-21')-cash('2026-01-20')),12.4);
assert.equal(cent(cash('2026-12-17')-cash('2026-12-16')),91.05);
console.log('PASS D1 calendar, feed validation, intraday isolation, dividend timing, 305 sessions, 4 accounts, 3 prefix checks');
`,{assert,console,money:String});
