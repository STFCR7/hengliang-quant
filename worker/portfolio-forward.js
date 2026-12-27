// P1 first forecast is committed before any target trading day. Read-only scorer.
function pScore(records,now=Date.now()){
 const seed=pFirst,group=seed.groups[0],reply={version:seed.version,asOf:seed.asOf,issued:seed.issued,period:seed.period,groups:seed.groups.map(({codes,pred,naive})=>({codes,pred,naive})),count:0,state:'waiting',outcome:null};
 if(!Array.isArray(records))return {...reply,state:'invalid'};
 if(!records.length)return reply;
 let previous=null,returns=[];
 try{
  for(const record of records){
   if(returns.length===seed.period)break;
   verifyRecord(record);
   if(record.savedAt>now+30000)return {...reply,state:'invalid'};
   const price=record.data.slice(0,4).map(x=>x.price);
   if(!previous){
    if(record.day!==seed.asOf||price.some((p,i)=>p!==group.last[i]))return {...reply,state:'anchor'};
   }else{
    if(record.day!==previous.next||record.savedAt<=previous.savedAt||record.savedAt<=seed.issued)return {...reply,count:returns.length,state:'gap'};
    if(record.data.slice(0,4).some((a,i)=>a.prev!==previous.data[i].price||Math.abs(a.bars.at(-2)[1]-previous.data[i].price)>.0011))return {...reply,count:returns.length,state:'action'};
    returns.push(price.reduce((a,p,i)=>a+.2*(p/previous.data[i].price-1),0));
   }
   previous=record;
  }
 }catch{return {...reply,count:returns.length,state:'invalid'}}
 reply.count=returns.length;
 if(returns.length!==seed.period)return reply;
 const mean=returns.reduce((a,b)=>a+b,0)/returns.length;
 const actual=Math.sqrt(252*returns.reduce((a,b)=>a+(b-mean)**2,0)/(returns.length-1));
 return {...reply,state:'settled',outcome:{day:previous.day,actual,modelError:Math.abs(actual-group.pred),baseError:Math.abs(actual-group.naive)}};
}

