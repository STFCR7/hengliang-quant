"""Q2. Run offline from repository root. No network, no input from paper accounts."""
import json, math, sys
from pathlib import Path
import numpy as np
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestRegressor
from sklearn import __version__
def write(name,a):
 Path(name).write_text(json.dumps(a,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n')
def pct(x):return round(float(x),8)
def cent(x):return math.floor(x*100+.5000001)/100
def tick(x):return math.floor(x*1000+.5000001)/1000
class Market:
 def __init__(self,name):
  m=json.load(open('research/'+name+'.json'))
  self.codes=m['codes'][:4]
  self.d=[a[0] for a in m['rows']]
  self.o,self.c=[np.array([a[k][:4] for a in m['rows']]) for k in (1,2)]
  assert self.d==sorted(set(self.d))
  self.div={d:(i,v,pay) for d,i,v,pay,reg in m['events'] if i<4}
  self.split=m['splits']
  self.scale=np.ones_like(self.c)
  self.dvd=np.zeros_like(self.c)
  for d,(i,v,pay) in self.div.items():self.dvd[self.d.index(d),i]=v
  for d,(i,v) in self.split.items():self.scale[self.d.index(d),i]=v
  self.ref=(np.roll(self.c,1,axis=0)-self.dvd)/self.scale
  gross=(self.c*self.scale+self.dvd)/np.roll(self.c,1,axis=0)
  gross[0,:]=1
  self.tr=np.cumprod(gross,axis=0)
  self.quarters=[i for i,d in enumerate(self.d) if d>='2022-01-01' and d[5:7] in ('01','04','07','10') and d[:7]!=self.d[i-1][:7]]
 def features(self,t):
  assert t>=120
  p=self.tr[t-120:t+1];r=p[1:]/p[:-1]-1
  return np.array([p[-1]/p[-1-k]-1 for k in (5,20,60,120)]+[np.std(r[-k:],axis=0,ddof=1) for k in (20,60)]+[p[-1]/p[-60:].max(axis=0)-1,p[-1]/p[-60:].mean(axis=0)-1]).T
 def y(self,t):
  gain=self.c[t+1]/self.o[t+1]*self.tr[t+60]/self.tr[t+1]-1
  return gain-gain.mean()
def estimate(a,t,markets):
 ids=[i for i in range(120,t-64) if a.d[i][:7]!=a.d[i+1][:7]]
 assert max(ids)+60<=t-5
 X=np.concatenate([a.features(i) for i in ids])
 y=np.concatenate([a.y(i) for i in ids])
 normal=StandardScaler().fit(X)
 ridge=Ridge(alpha=100).fit(normal.transform(X),y)
 forest=RandomForestRegressor(n_estimators=128,max_depth=3,min_samples_leaf=12,max_features=.5,random_state=20261227,n_jobs=1).fit(X,y)
 out=[]
 for m in markets:
  x=m.features(m.d.index(a.d[t]))
  left=ridge.predict(normal.transform(x));right=forest.predict(x)
  out.append(dict(signal=a.d[t],trainEnd=a.d[ids[-1]+60],n=len(y),mix=list(map(pct,(left+right)/2)),ridge=list(map(pct,left)),forest=list(map(pct,right))))
 return out,normal,ridge,forest
def weights(s,method):
 if method=='index':return [1,0,0,0]
 w=[.2]*4
 if method in ('hold','equal'):return w
 z=s[method];k=sorted(range(4),key=lambda i:(-z[i],i))
 for i,j in [(k[0],k[3]),(k[1],k[2])]:
  if z[i]-z[j]>.02:w[i]=.3;w[j]=.1
 return w
def execute(price,buy,mult):
 raw=round(price*1000)*(10000+(1 if buy else -1)*mult)
 return ((raw+9999)//10000 if buy else raw//10000)/1000
def charge(q,p,mult):
 return cent(max(5*mult,abs(q)*p*.0005*mult)) if q else 0
def replay(m,signals,method,first=0,mult=1,delay=0,noGold=False,until=None):
 start=m.quarters[first];q=[0]*4
 cash=peak=10000.;due={};dd=fee=slip=0.
 log=[];equity=[];held=[];checks=[];order=None
 for j in range(start,until or len(m.d)):
  day=m.d[j]
  if day in m.split:
   i,factor=m.split[day];q[i]=math.ceil(q[i]*factor)
  if day in m.div:
   i,v,pay=m.div[day];due[pay]=cent(due.get(pay,0)+cent(q[i]*v))
  if j in m.quarters and (j==start or method not in ('hold','index')):
   s=signals[day];w=weights(s,method)
   assert s['signal']==m.d[j-1] and s['trainEnd']<s['signal']
   if noGold:w[3]=0
   cap=cent(cash+sum(due.values())+sum(n*v for n,v in zip(q,m.ref[j])))
   delta=[]
   for i,v in enumerate(w):
    prior=tick(m.ref[j,i])
    target=math.floor(cap*v/(prior*100)+1e-9)*100
    diff=target-q[i]
    if abs(cap*v-q[i]*prior)<cap*.05-1e-8:diff=0
    if diff>0:diff=(diff//100)*100
    if diff<0 and target:diff=-((-diff)//100)*100
    delta.append(diff)
   order=(j+delay,s['signal'],delta)
   checks.append([s['signal'],w,cap,q.copy(),delta.copy()])
  if order and j==order[0]:
   _,signal,delta=order;order=None
   for i in sorted(range(4),key=lambda k:delta[k]):
    n=plan=delta[i]
    if not n:continue
    buy=n>0;p=m.o[j,i];x=execute(p,buy,mult)
    if delay and day in m.split and i==m.split[day][0]:n=0
    if (p/m.ref[j,i]-1)*(1 if buy else -1)>=.099:n=0
    while n>0 and cent(n*x+charge(n,x,mult))>cash:n-=100
    cost=charge(n,x,mult)
    slip=cent(slip+abs(n*(x-p)))
    cash=cent(cash-n*x-cost);q[i]+=n;fee=cent(fee+cost)
    assert min(q)>=0 and cash>=0 and signal<day and (n<=0 or n%100==0),(day,n,plan,q,cash)
    log.append([signal,day,m.codes[i],plan,n,x,cost,cash])
  cash=cent(cash+due.pop(day,0))
  value=sum(p*n for p,n in zip(m.c[j],q))
  nav=cent(cash+sum(due.values())+value)
  peak=max(peak,nav);dd=min(dd,nav/peak-1)
  equity.append([day,nav,cash,*q]);held.append(value/nav)
 result=dict(end=nav,ret=pct(nav/10000-1),dd=pct(dd),fees=fee,slip=slip,orders=sum(row[4]!=0 for row in log),reduced=sum(row[3]!=row[4] for row in log),exposure=pct(np.mean(held)))
 return result,dict(daily=equity,orders=log,rebalance=checks)
methods=['mix','equal','hold','index','ridge','forest']
def diagnostics(m,signals,hist):
 # Under each asset group the same dates are shared across funds; count by quarter.
 quality=[]
 for t in m.quarters:
  if t-1+60>=len(m.d):continue
  pred=signals[m.d[t]];y=m.y(t-1)
  scores=np.array(pred['mix'])
  quality.append([pred['signal'],m.d[t-1+60],int(np.argmax(scores)==np.argmax(y)),pct(np.mean(abs(scores-y))),pct(np.mean(abs(y)))])
 def returns(name):
  a=hist[name]['daily'];ends=[10000]+[a[j-m.quarters[0]-1][1] for j in m.quarters[1:]]+[a[-1][1]]
  return np.diff(ends)/np.array(ends[:-1])
 diff=returns('mix')-returns('equal')
 # Paired quarterly block resampling, fixed seed. Descriptive, not predictive.
 rng=np.random.default_rng(20261227)
 starts=rng.integers(0,len(diff),size=(5000,len(diff)//2))
 means=((diff[starts]+diff[(starts+1)%len(diff)])/2).mean(axis=1)
 return dict(quarters=len(diff),wins=int((diff>0).sum()),ties=int((diff==0).sum()),avg=pct(diff.mean()),
  band=[pct(n) for n in np.quantile(means,[.025,.975])],tests=len(quality),top=sum(x[2] for x in quality),
  mae=pct(np.mean([x[3] for x in quality])),null=pct(np.mean([x[4] for x in quality])),detail=quality)
def run():
 a,b=Market('market'),Market('transfer')
 assert [a.d[i] for i in a.quarters]==[b.d[i] for i in b.quarters] and len(a.quarters)==20
 signals=[{},{}]
 for j in a.quarters:
  predicted,*_=estimate(a,j-1,[a,b])
  for g in range(2):signals[g][a.d[j]]=predicted[g]
 future,scale,reg,model=estimate(a,len(a.d)-1,[a,b])
 trees=[]
 for estimator in model.estimators_:
  t=estimator.tree_
  trees.append([[int(t.feature[i]),float(t.threshold[i]),int(t.children_left[i]),int(t.children_right[i]),float(t.value[i,0,0])] for i in range(t.node_count)])
 # Freeze a deployable inference artifact, never pickle or import external code.
 write('research/q2-weights.json',dict(asOf=a.d[-1],history=a.tr[-121:].tolist(),last=a.c[-1].tolist(),sklearn=__version__,mean=scale.mean_.tolist(),std=scale.scale_.tolist(),coef=reg.coef_.tolist(),intercept=float(reg.intercept_),trees=trees))
 result=[];paths=[]
 for g,m in enumerate([a,b]):
  s=signals[g];r=dict(codes=m.codes,signals=s,snapshot=future[g]);hist={}
  for mode,kwargs in [('base',{}),('double',dict(mult=2)),('late',dict(delay=1)),('noGold',dict(noGold=True))]:
   r[mode]={}
   for name in methods:
    stats,path=replay(m,s,name,**kwargs)
    r[mode][name]=stats
    if mode=='base':
     hist[name]=path
     assert replay(m,s,name,until=m.quarters[8])[1]['daily']==path['daily'][:m.quarters[8]-m.quarters[0]]
  r['annual']=[[m.d[j],*[replay(m,s,name,k,until=m.quarters[k+4] if k+4<len(m.quarters) else None)[0]['end'] for name in methods]] for k,j in enumerate(m.quarters) if k%4==0]
  r['starts']=[[m.d[j],*[replay(m,s,name,k)[0]['end'] for name in methods]] for k,j in enumerate(m.quarters)]
  r['curve']=[[row[0],*[hist[name]['daily'][i][1] for name in methods]] for i,row in enumerate(hist['mix']['daily']) if i%5==0 or i==len(hist['mix']['daily'])-1]
  r['quality']=diagnostics(m,s,hist)
  r['cash']={'end':10000,'ret':0,'dd':0,'orders':0,'fees':0,'slip':0,'exposure':0}
  r['passes']=[r[mode]['mix']['end']>r[mode][benchmark]['end'] for mode in ('base','double') for benchmark in ('equal','hold')]+[r['base']['mix']['dd']>=r['base']['hold']['dd']]
  print(g,r['passes'],r['base']['mix'])
  for k in ['base','double','late','noGold']:print(k,[r[k][x]['end'] for x in methods])
  paths.append(hist);result.append(r)
 write('client/q2-log.json',paths)
 Path('client/q2-study.js').write_text('const qStudy='+json.dumps(result,allow_nan=False,separators=(',',':'))+';\n')
if __name__=='__main__':run()
