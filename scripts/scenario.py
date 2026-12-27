"""Filtered historical stress comparison, protocol 7e5d1aa. No changes to primary model."""
import numpy as np,math,json
from sklearn.metrics import roc_auc_score
from pathlib import Path
from tail import ETF,inputs,fit,infer,run,rd,dump
def ewma(g):
 r=np.diff(np.log(g.p))
 out=np.zeros(len(g.p));out[60]=np.mean(r[:60]**2)
 for j in range(61,len(out)):out[j]=.94*out[j-1]+.06*r[j-1]**2
 return np.sqrt(out)
def scenarios(a,g,h):
 sa=ewma(a);sg=ewma(g)
 idx=[k for k in a.ends if k>=60 and k in a.nxt]
 samples=[(a.nxt[k],math.log(min(a.p[k+1:a.nxt[k]+1])/a.p[k]),sa[k]) for k in idx]
 for t,s in h.items():
  ids=[(x,scale) for end,x,scale in samples if end<=a.byday[g.d[t]]-5]
  assert len(ids)==s[2]
  assert rd(sum(x<=math.log(.95)+1e-10 for x,_ in ids)/len(ids))==s[4]
  s[5]=bool(not sg[t] or any(not scale for x,scale in ids))
  s[3]=s[4] if s[5] else rd((1+sum(x*sg[t]/scale<=math.log(.95)+1e-10 for x,scale in ids))/(len(ids)+2))
def auc(r):return rd(roc_auc_score([x[8] for x in r['signals']],[x[3] for x in r['signals']]))
if __name__=='__main__':
 old=json.loads(Path('client/tail-study.js').read_text().split('=',1)[1][:-2])
 new,books=run(scenarios)
 for i,(a,b) in enumerate(zip(old,new)):
  for mode in ['base','double','late']:
   for key in ['hold','trend','simple','fixed']:assert b[mode][key]==a[mode][key]
  assert all(x[:3]+x[6:]==y[:3]+y[6:] for x,y in zip(a['signals'],b['signals']))
  b.update(firstAUC=auc(a),secondAUC=auc(b))
  print(b['code'],b['firstAUC'],b['secondAUC'])
 dump('research/scenario-ledger.json',[dict(risk=v['risk']) for v in books])
 dump('client/scenario-study.js',new,'const scenarioStudy=',';')
