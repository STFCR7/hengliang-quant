"""T1. Read-only market inputs, deterministic expanding training and account comparisons."""
import math, json, numpy as np
from pathlib import Path
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn import __version__
read=lambda k:json.loads(Path('research/'+k+'.json').read_text())
def dump(file,obj,pre='',post=''):
 Path(file).write_text(pre+json.dumps(obj,separators=(',',':'),allow_nan=False)+post+'\n')
def rd(x):return round(float(x),10)
arms=['risk','fixed','simple','trend','hold']
def inputs():
 cn=read('cn')
 return [dict(code=c,rows=[[r[0],r[1][i],r[2][i]] for r in cn['rows']],events=[r for r in cn['events'] if r[1]==i]) for i,c in enumerate(cn['codes'])]+read('sector')
class ETF:
 def __init__(self,src):
  self.code=src['code'];self.d=[r[0] for r in src['rows']]
  self.o=[round(r[1]*1000) for r in src['rows']]
  self.c=[round(r[2]*1000) for r in src['rows']]
  self.ex={self.d.index(d):(round(v*1000),self.d.index(pay)) for d,k,v,pay,reg in src.get('events',[])}
  self.split=self.d.index(src['split']) if src.get('split') else -1
  self.p=np.cumprod([1.]+[(self.c[k]*(4 if k==self.split else 1)+self.ex.get(k,(0,))[0])/self.c[k-1] for k in range(1,len(self.d))])
  self.ends=[t for t,d in enumerate(self.d[:-1]) if d[:7]!=self.d[t+1][:7]]
  self.test=[t for i,t in enumerate(self.ends[:-1]) if i>=9 and self.d[t+1]>='2016' and self.d[t+1]<'2026-12']
  self.nxt=dict(zip(self.ends,self.ends[1:]))
  self.byday={d:k for k,d in enumerate(self.d)}
 def x(self,t):
  assert t>=60
  p=self.p[t-60:t+1];r=p[1:]/p[:-1]-1
  return [math.sqrt(np.mean(v**2)*252) for v in (np.maximum(r[-20:],0),np.minimum(r[-20:],0))]+[np.std(r,ddof=1)*math.sqrt(252),p[-1]/max(p[-60:])-1],np.std(r[-20:],ddof=1)*math.sqrt(252)
 def event(self,t):
  return int(min(self.p[t+1:self.nxt[t]+1])/self.p[t]<=.95+1e-10)
def fit(a,t):
 ids=[k for k in a.ends if k>=60 and k in a.nxt and a.nxt[k]<=t-5]
 assert len(ids)>=24 and max(a.nxt[k] for k in ids)<=t-5
 x=[a.x(k)[0] for k in ids];y=[a.event(k) for k in ids]
 s=StandardScaler().fit(x);m=LogisticRegression(C=.1,solver='lbfgs').fit(s.transform(x),y)
 assert m.n_iter_[0]<100
 return dict(last=a.d[a.nxt[ids[-1]]],n=len(ids),base=rd(np.mean(y)),m=s.mean_.tolist(),sd=s.scale_.tolist(),w=m.coef_[0].tolist(),bias=float(m.intercept_[0]))
def infer(g,t,f):
 x,vol=g.x(t);z=(np.array(x)-f['m'])/f['sd'];bad=bool(max(abs(z))>4)
 prob=f['base'] if bad else rd(1/(1+math.exp(-f['bias']-np.dot(z,f['w']))))
 k=g.ends.index(t);gap=rd(g.p[t]/np.mean(g.p[g.ends[k-9:k+1]])-1)
 return [g.d[t],f['last'],f['n'],prob,f['base'],bad,rd(vol),gap]
def replay(g,h,arm,k=0,stop=None,cost=1,lag=0,log=False):
 cash=peak=nav=1000000;q=orders=fees=slip=due=0
 crossing=False;pending=None;dd=exposure=0.;pay=-1;daily=[];ledger=[]
 start=g.test[k]+1;end=g.nxt[g.test[-1]] if stop is None else stop
 for j in range(start,end+1):
  t=j-1
  if t in h:
   sig=h[t];v=None
   if arm=='trend':
    above=True if sig[7]>0 else False if sig[7]<0 else crossing
    if above!=crossing:v=float(above)
    crossing=above
   elif arm=='hold':
    if j==start:v=1.
   else:
    danger=(arm=='risk' and sig[3]>=.35) or (arm=='simple' and sig[6]>=.25)
    v=.3 if danger else .6
   if v!=None:
    plan=math.floor(nav*v/(10*g.c[t])+1e-9)*100-q
    if arm in ['risk','fixed','simple'] and abs(nav*v-q*g.c[t]//10)<.1*nav-1e-7:plan=0
    pending=(j+lag,g.d[t],plan,v)
  if j==g.split:
   assert not pending
   q*=4
  if j in g.ex:
   v,pay=g.ex[j];assert due==0;due=q*v//10
  if pending and pending[0]==j:
   _,day,plan,w=pending;pending=None
   n=plan;op=g.o[j];ref=g.c[j-1]-g.ex.get(j,(0,))[0]
   if (op-ref)*(1 if n>0 else -1)*1000>=ref*99:n=0
   price=op+(1 if n>0 else -1)*((op*cost+9999)//10000)
   while True:
    value=price*n//10
    charge=max(500*cost,(abs(value)*5*cost+5000)//10000) if n else 0
    if value+charge<=cash:break
    assert n>0;n-=100
   q+=n;cash-=value+charge;orders+=int(n!=0);fees+=charge;slip+=abs(price-op)*abs(n)//10
   assert cash>=0 and q>=0 and q%100==0
   if log:ledger.append([day,g.d[j],w,plan,n,price/1000 if n else 0,charge/100,cash/100,q])
  if j==pay:cash+=due;due=0
  market=q*g.c[j]//10;nav=cash+market+due
  peak=max(peak,nav);dd=min(dd,nav/peak-1);exposure+=market/nav
  if log:daily.append([g.d[j],nav,cash,q,due])
 return dict(end=nav/100,dd=rd(dd),orders=orders,fee=fees/100,slip=slip/100,exposure=rd(exposure/(end-start+1))),dict(daily=daily,orders=ledger)
def quality(signals):
 x=np.array([[p[3],p[4],p[8]] for p in signals]);p,b,y=x.T
 err=(p-y)**2;ref=(b-y)**2;diff=ref-err;n=len(y)
 indices=(np.random.default_rng(20261227).integers(n,size=(5000,(n+9)//10,1))+np.arange(10))%n
 band=np.quantile(diff[indices.reshape(5000,-1)[:,:n]].mean(axis=1),[.025,.975])
 return dict(n=n,score=rd(err.mean()),naive=rd(ref.mean()),band=list(map(rd,band)),fallback=sum(s[5] for s in signals),events=int(sum(y)),alerts=int(sum(p>=.35)),hit=int(sum((p>=.35)&(y==1))),miss=int(sum((p<.35)&(y==1))),false=int(sum((p>=.35)&(y==0))))
def run(alternate=None):
 a,*others=map(ETF,inputs());fits={a.d[t]:fit(a,t) for t in a.test}
 out=[];audit=[]
 for g in [a]+others:
  h={t:infer(g,t,fits[g.d[t]]) for t in g.test}
  if alternate:alternate(a,g,h)
  signals=[h[t]+[g.event(t),g.d[g.nxt[t]]] for t in g.test]
  quality1=quality(signals)
  table={};book={}
  for mode,opts in [('base',{}),('double',dict(cost=2)),('late',dict(lag=1))]:
   table[mode]={}
   for arm in arms:
    s,detail=replay(g,h,arm,log=mode=='base',**opts)
    table[mode][arm]=s
    if mode=='base':book[arm]=detail
  roll=[[g.d[t+1],g.d[g.nxt[g.test[k+11]]],*[replay(g,h,arm,k,stop=g.nxt[g.test[k+11]])[0]['end'] for arm in arms]] for k,t in enumerate(g.test[:-11])]
  phases=[]
  for lo,hi in [(2016,2019),(2020,2022),(2023,2026)]:
   keep=[k for k,t in enumerate(g.test) if lo<=int(g.d[t+1][:4])<=hi]
   if keep:
    end=g.nxt[g.test[keep[-1]]]
    phases.append([g.d[g.test[keep[0]]+1],g.d[end],*[replay(g,h,arm,keep[0],stop=end)[0]['end'] for arm in arms]])
  s=table['base'];primary=s['risk']
  passes=[quality1['score']<quality1['naive'],quality1['band'][0]>0,primary['end']>max(s['fixed']['end'],s['simple']['end']),primary['dd']>=-.15,table['double']['risk']['end']>table['double']['fixed']['end'],sum(r[2]<10000 for r in roll)*3<=len(roll)]
  print(g.code,quality1,passes,phases[0][0],len(roll),sum(r[2]<10000 for r in roll))
  print([(arm,s[arm]['end'],s[arm]['dd'],table['double'][arm]['end']) for arm in arms])
  out.append(dict(code=g.code,signals=signals,quality=quality1,**table,roll=roll,phases=phases,passes=passes));audit.append(book)
 if alternate:return out,audit
 dump('research/tail-ledger.json',audit)
 dump('research/tail-fit.json',dict(fit=fit(a,len(a.d)-1),sklearn=__version__,source='b0622f5',asof=a.d[-1]))
 dump('client/tail-study.js',out,'const tailStudy=',';')
if __name__=='__main__':run()
