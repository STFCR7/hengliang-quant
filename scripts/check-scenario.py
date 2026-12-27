import copy, json
from pathlib import Path
from tail import ETF,inputs,fit,infer,dump
from scenario import scenarios
def load(k):
 return json.loads(Path('client/'+k+'-study.js').read_text().split('=',1)[1][:-2])
first=load('tail');second=load('scenario')
sources=inputs();a=ETF(sources[0])
n=0
for i,s in enumerate(sources):
 g=ETF(s)
 for k in [0,len(g.test)//2,len(g.test)-1]:
  t=g.test[k];u=a.byday[g.d[t]]
  for mode in ['shock','truncate']:
   def change(v,j):
    h=copy.deepcopy(v)
    if mode=='truncate':
     h['rows']=h['rows'][:j+2]
     h['events']=[event for event in h.get('events',[]) if event[0]<=h['rows'][-1][0] and event[3]<=h['rows'][-1][0]]
     if h.get('split') and h['split']>h['rows'][-1][0]:h['split']=None
    for l,r in enumerate(h['rows'][j+1:]):
     r[1]=r[2]=1.7 if l%2 else .87
    return ETF(h)
   x=change(sources[0],u);y=change(s,t)
   sig=infer(y,t,fit(x,u))
   assert sig==first[i]['signals'][k][:8]
   scenarios(x,y,{t:sig})
   assert sig==second[i]['signals'][k][:8]
   n+=1
def pack(i):
 b=json.load(open('research/tail-ledger.json'))[i];extra=json.load(open('research/scenario-ledger.json'))[i]
 return [[k,v['orders']] for k,v in [*b.items(),('scenario',extra['risk'])]]
dump('client/tail-orders.json',[pack(i) for i in range(4)])
print('PASS',n,'future price poison or truncate and poison checks x 2, orders bundled')
