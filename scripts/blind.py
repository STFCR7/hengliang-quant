"""B1. Price-only expanding validation. No optimization on scores."""
import numpy as np,json,math
from pathlib import Path
from datetime import datetime,timedelta,timezone
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn import __version__
raw=json.loads(Path('research/cn.json').read_text())
dates=[r[0] for r in raw['rows']]
d=lambda v:round(float(v),10)
def series(source,i):
 div={r[0]:r[2] for r in source['events'] if r[1]==i}
 p=np.array([r[2][i] for r in source['rows']])
 return np.cumprod([1]+[(p[k]+div.get(row[0],0))/p[k-1] for k,row in enumerate(source['rows']) if k])
def features(p):
 assert len(p)==61 and np.isfinite(p).all() and min(p)>0
 r=p[-20:]/p[-21:-1]-1
 return [p[-1]/p[-k-1]-1 for k in [5,20,60]]+[np.std(r,ddof=1)*math.sqrt(252),p[-1]/max(p[-60:])-1,np.mean(r< -1e-10)]
def target(p,t):
 assert t+5<len(p)
 return int(p[t+5]/p[t]-1< -1e-10)
def guard(ids,t):
 if not ids or max(ids)+5>t-5 or min(ids)<60:raise ValueError('label boundary')
def model(p,t):
 ids=list(range(60,t-9,5));guard(ids,t)
 x=[features(p[k-60:k+1]) for k in ids];y=[target(p,k) for k in ids]
 norm=StandardScaler().fit(x)
 clf=LogisticRegression(C=.1,solver='lbfgs',max_iter=1000).fit(norm.transform(x),y)
 assert clf.n_iter_[0]<1000
 return dict(n=len(ids),through=dates[ids[-1]+5],base=d(np.mean(y)),mean=norm.mean_.tolist(),std=norm.scale_.tolist(),coef=clf.coef_[0].tolist(),bias=float(clf.intercept_[0]))
def infer(p,t,fit):
 x=features(p[t-60:t+1]);z=(np.array(x)-fit['mean'])/fit['std'];peak=max(abs(z))
 if peak>4:prob=fit['base']
 else:prob=d(1/(1+math.exp(-fit['bias']-np.dot(z,fit['coef']))))
 return [prob,fit['base'],int(peak>4),d(x[3]),d(peak)]
def summary(a):
 if not a:return None
 out=np.array([[r[4],r[5],r[-1]] for r in a])
 probabilities,base,y=out.T
 scores=(probabilities-y)**2;bench=(base-y)**2
 return dict(n=len(a),score=d(scores.mean()),naive=d(bench.mean()),gain=d((bench-scores).mean()),rate=d(y.mean()),avg=d(probabilities.mean()),skipped=sum(v[6] for v in a))
def report(a):
 s=summary(a)
 diff=np.array([(r[5]-r[-1])**2-(r[4]-r[-1])**2 for r in a])
 n=len(diff)
 idx=(np.random.default_rng(20261227).integers(n,size=(5000,(n+9)//10,1))+np.arange(10))%n
 band=list(map(d,np.quantile(diff[idx.reshape(5000,-1)[:,:n]].mean(axis=1),[.025,.975])))
 parts=[summary([v for v in a if left<=v[0][:4]<=right]) for left,right in [('2016','2019'),('2020','2022'),('2023','2026')]]
 bins=[summary([v for v in a if l<=v[4]<h]) for l,h in [(0,.4),(.4,.5),(.5,.6),(.6,1.01)]]
 yearly=[summary([v for v in a if v[0].startswith(str(yr))]) for yr in range(2016,2027)]
 tests=[s['gain']>0,s['score']<.25,band[0]>0,all(x['gain']>0 for x in parts)]
 return dict(all=s,band=band,parts=parts,bins=bins,yearly=yearly,shock=summary([v for v in a if v[7]>.25]),tests=tests,rows=a)
def run():
 data=[series(raw,i) for i in range(2)]
 results=[[],[]]
 for t in range(60,len(dates)-5,5):
  if dates[t]<'2016':continue
  fit=model(data[0],t)
  for i,p in enumerate(data):
   pred=infer(p,t,fit)
   results[i].append([dates[t],dates[t+5],fit['through'],fit['n'],*pred,target(p,t)])
 res=list(map(report,results))
 t=len(dates)-1;fit=model(data[0],t)
 initial=[infer(p,t,fit) for p in data]
 for i,r in enumerate(res):
  print(i,r['all'],r['band'],r['tests'],[v['gain'] for v in r['parts']],r['shock'],initial[i])
 now=datetime.now(timezone(timedelta(hours=8)))
 stamp=int(now.timestamp()*1000)
 frozen=dict(id='B1-20261227',protocol='2a5f076',cutoff=dates[t],sklearn=__version__,fit=fit,initial=initial)
 path=Path('research/blind-fit.json')
 if path.exists():
  prev=json.loads(path.read_text());stamp=prev.pop('issued')
  if frozen!=prev:raise ValueError('frozen experiment changed, start new version')
 else:
  assert str(now.date())=='2026-12-27'
  path.write_text(json.dumps(dict(**frozen,issued=stamp),separators=(',',':'))+'\n')
 Path('client/blind-study.js').write_text('const blindStudy='+json.dumps(dict(reports=res,issued=stamp,initial=initial),separators=(',',':'))+';\n')
if __name__=='__main__':run()
