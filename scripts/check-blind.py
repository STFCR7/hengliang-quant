"""Time boundary audit, no network. Mutates only in-memory copies."""
import copy,json,importlib.util,math
from pathlib import Path
import numpy as np
import blind as b
spec=importlib.util.spec_from_file_location('cn','scripts/cn-train.py')
cn=importlib.util.module_from_spec(spec);spec.loader.exec_module(cn)
raw=b.raw;dates=b.dates
reports=json.loads(Path('client/blind-study.js').read_text().split('=',1)[1][:-2])['reports']
def run_cn(obj,j):
 cn.raw=obj;cn.dates=dates[:len(obj['rows'])];cn.months=[j]
 markets=[cn.source(i,False) for i in range(2)]
 if j==len(cn.dates):cn.months=[]
 h,_=cn.train(markets)
 return [[m['X'][j-1],out[j][:5]] for m,out in zip(markets,h)]
def run_b(obj,t):
 pair=[b.series(obj,i) for i in range(2)];fit=b.model(pair[0],t)
 return [[b.features(p[t-60:t+1]),b.infer(p,t,fit)] for p in pair]
def variants(j):
 last=dates[j-1]
 section=copy.deepcopy(raw);section['rows']=section['rows'][:j]
 section['events']=[e for e in section['events'] if e[0]<=last]
 assert all(e[3]<=last for e in section['events'])
 shock=copy.deepcopy(raw)
 for k,r in enumerate(shock['rows'][j:]):
  for x in [1,2,3]:r[x]=[v*(2.1 if k%2 else .57) for v in r[x]]
 return [raw,section,shock]
for j in cn.months[12::24]:
 a,c,d=[run_cn(obj,j) for obj in variants(j)]
 assert a==c==d,dates[j]
for k in [0,95,231,350,455,520]:
 t=dates.index(reports[0]['rows'][k][0])
 a,c,d=[run_b(obj,t) for obj in variants(t+1)]
 assert a==c==d and all(a[i][1]==reports[i]['rows'][k][4:9] for i in [0,1])
try:b.guard([60,95],100)
except ValueError:pass
else:raise AssertionError('late label admitted')
fit=json.load(open('research/blind-fit.json'))['fit']
crash=np.ones(61);crash[-1]=.6
assert b.infer(crash,60,fit)[:3]==[fit['base'],fit['base'],1]
for i,r in enumerate(reports):
 rows=r['rows'];err=[];naive=[];last=None
 div={d:v for d,k,v,*other in raw['events'] if k==i}
 for day,end,through,n,p,h,skip,vol,z,label in rows:
  t=dates.index(day)
  assert dates[t+5]==end and dates.index(through)<=t-5
  assert not last or last==day
  last=end
  gain=math.prod((raw['rows'][k][2][i]+div.get(dates[k],0))/raw['rows'][k-1][2][i] for k in range(t+1,t+6))
  assert label==int(gain<1-1e-10)
  assert bool(skip)==(z>4) and (not skip or h==p)
  err.append((p-label)**2);naive.append((h-label)**2)
 assert abs(sum(err)/len(err)-r['all']['score'])<1e-9 and abs(sum(naive)/len(naive)-r['all']['naive'])<1e-9
print('PASS B1 & CN1 12 truncation and 12 future-shock tests x 2 ETFs, 1064 labels and scores, leaked label refused, unseen crash reverted')
