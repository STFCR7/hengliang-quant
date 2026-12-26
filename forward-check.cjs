const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const src=['data','engine','model','calendar','history','daily','learning','paper-core','forward','watch'].map(x=>fs.readFileSync('client/'+x+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n'+String.raw`
assert.equal(learning.n,188);
assert.equal(learning.out.length,92);
assert.deepEqual(learning.summary,[[15,2,-513.7],[4,3,-19.2],[92,33,-1516.62]]);
assert.ok(learning.out.every(a=>a.until<=a.date&&a.end>a.date));
const subset=trainL1(dailyHistory.slice(0,248));
assert.deepEqual(learning.out.slice(0,subset.out.length),subset.out);
const records=[];
for(let t=0;t<7;t++){
 const day=t===0?'2026-12-25':records.at(-1).next;
 const data=t===0?quoteSnapshot.map(a=>({...a,open:a.price})):records.at(-1).data.map(a=>({...a,prev:a.price,time:day+'T15:01:00',bars:[...a.bars.slice(1),[day,a.price]]}));
 records.push({version:'D1-L1-v1',day,next:adjacent(day),data,second:data,savedAt:Date.parse(day+'T17:00:00+08:00')})
}
const first=forwardState(records.slice(0,1)),b=forwardState(records);
assert.equal(first.cash,10000);assert.equal(first.trades.length,0);
assert.equal(b.trades.length,1);assert.equal(b.cash,8074.2);
assert.equal(b.q[2],1400);assert.equal(b.extra.length,4);assert.equal(b.predictions.length,2);
assert.deepEqual(first.predictions[0],b.predictions[0]);
assert.ok(forwardState([records[0],records[2]]).paused);
records[1].data[2].prev+=.05;
assert.ok(forwardState(records).paused);
console.log('PASS L1 walk-forward isolation, frozen forecast, five-session update, one fill only, halt on gaps or corporate actions (test fixtures)');
`,{assert,console,money:String});
