// Read only. No B2 data enters CN1 records or B1 seals.
function b2Score(ledger,state,now=Date.now()){
 const {day,until,initial,issued}=b2Study.seed;
 const pause={state:'paused'};
 const b=ledger?.blind;
 if(!['verified','recorded','read'].includes(state)||ledger?.reason||b?.version!==blindFit.id||
    !Array.isArray(b.done)||issued>now||issued>=Date.parse(adjacent(day)+'T09:15:00+08:00')||
    day!==blindFit.cutoff||until!==blindInitial().active.until)return pause;
 const event=b.done[0]||b.active;
 if(!event||event.day!==day||event.until!==until||event.issued!==blindFit.issued||
    JSON.stringify(event.values)!==JSON.stringify(blindFit.initial))return pause;
 if(!b.done.length)return ledger.last<until&&marketTime(now).close<=ledger.last?{state:'waiting'}:pause;
 if(ledger.last<until||!Number.isSafeInteger(event.settled)||event.settled<=issued||event.settled>now||
    marketTime(event.settled).close!==until||ledger.timeline[4]?.day!==until||
    !Array.isArray(event.result)||event.result.length!==2)return pause;
 const scores=[];
 for(const [i,f] of initial.entries()){
  const y=event.result[i]?.[0];
  if(![0,1].includes(y)||event.result[i][1]!== (event.values[i][0]-y)**2)return pause;
  scores.push({y,model:(f.p-y)**2,base:(f.base-y)**2,b1:event.result[i][1]})
 }
 return {state:'settled',scores,settled:event.settled}
}
