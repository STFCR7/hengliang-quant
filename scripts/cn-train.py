"""CN1. Offline training and replay. Units in ledger: cents, shares, mills."""
import json, math
from pathlib import Path
import numpy as np
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import Ridge
from sklearn import __version__
raw=json.loads(Path('research/cn.json').read_text())
dates=[r[0] for r in raw['rows']]
months=[j for j,d in enumerate(dates) if d>='2015' and d[:7]!=dates[j-1][:7]]
arms=['model','fixed','hold','naive','low','high']
def dump(path,v,pre='',post=''):
 Path(path).write_text(pre+json.dumps(v,allow_nan=False,separators=(',',':'))+post+'\n')
def rd(x):return round(float(x),9)
def vol(r):return np.std(r,ddof=1)*np.sqrt(252)
def source(i,sina):
 p=[round(r[2][i]*1000) for r in raw['rows']]
 o=[round(r[1][i]*1000) for r in raw['rows']]
 if sina:
  for d,k,v,w in raw['sina']:
   if k==i:
    j=dates.index(d);assert p[j]==round(v*1000);p[j]=round(w*1000)
 div={dates.index(d):(round(v*1000),dates.index(pay)) for d,k,v,pay,_ in raw['events'] if k==i}
 ref=[p[j-1]-div.get(j,(0,0))[0] for j in range(len(p))]
 r=np.array([0.]+[(p[j]+div.get(j,(0,0))[0])/p[j-1]-1 for j in range(1,len(p))])
 tr=np.cumprod(1+r)
 def feat(t):
  return [math.log(vol(r[t-k+1:t+1])) for k in [5,20,60,120]]+[tr[t]/max(tr[t-59:t+1])-1,tr[t]/tr[t-20]-1]
 ids=set(range(120,len(r),5))|{j-1 for j in months}|{len(r)-1}
 X={t:feat(t) for t in ids}
 y={t:vol(r[t+1:t+21]) for t in ids if t+20<len(r)}
 return dict(p=p,o=o,div=div,ref=ref,X=X,y=y)
def train(m):
 hist=[{},{}]
 for j in months+[len(dates)]:
  t=j-1
  train=list(range(120,t-24,5))
  last=train[-1]+20
  assert t-last>=5 and len(train)>=60
  x=[m[0]['X'][k] for k in train];y=np.log([m[0]['y'][k] for k in train])
  scaler=StandardScaler().fit(x)
  model=Ridge(alpha=20).fit(scaler.transform(x),y)
  for i,g in enumerate(m):
   z=g['X'][t]
   pred=rd(math.exp(model.predict(scaler.transform([z]))[0]))
   hist[i][j]=[dates[t],dates[last],len(train),pred,rd(math.exp(z[1])),rd(g['y'][t]) if t in g['y'] else None]
 return hist,dict(date=dates[t],labelEnd=dates[last],sklearn=__version__,n=len(train),mean=scaler.mean_.tolist(),scale=scaler.scale_.tolist(),coef=model.coef_.tolist(),intercept=float(model.intercept_))
def target(arm,a):
 if arm=='fixed':return .6
 if arm=='hold':return 1.
 return min(.8,{'low':.08,'high':.12}.get(arm,.1)/a[4 if arm=='naive' else 3])
def replay(g,h,arm,start=months[0],end=len(dates),cost=1,late=0,full=False):
 cash=peak=nav=1000000;quantity=due=fees=slip=spent=orders=0
 log=[];daily=[];dd=exposure=0.;pending=None;pay=-1;lowDay=highDay=peakDay=dates[start]
 for j in range(start,end):
  if j in h and (arm!='hold' or j==start):
   w=target(arm,h[j]);prior=g['p'][j-1]
   n=math.floor(nav*w/(10*prior)+1e-9)*100-quantity
   if abs(nav*w-quantity*prior//10)<nav*.1-1e-7:n=0
   pending=(j+late,n,w,dates[j-1])
  if j in g['div']:
   assert due==0
   v,pay=g['div'][j];due=quantity*v//10
  if pending and j==pending[0]:
   _,n,w,signal=pending;plan=n;pending=None
   op=g['o'][j];prev=g['ref'][j];buy=n>0
   if (op-prev)*(1 if buy else -1)*1000>=prev*99:n=0
   px=op+((op*cost+9999)//10000)*(1 if buy else -1)
   while True:
    value=n*px//10
    fee=max(cost*500,(abs(value)*cost*5+5000)//10000) if n else 0
    if value+fee<=cash:break
    assert n>0
    n-=100
   cash-=value+fee;quantity+=n;fees+=fee;orders+=int(n!=0)
   slip+=abs((px-op)*n)//10
   assert cash>=0 and quantity>=0 and quantity%100==0
   if full:log.append([signal,dates[j],rd(w),plan,n,px if n else 0,fee,cash,quantity])
  if j==pay:cash+=due;due=0
  market=quantity*g['p'][j]//10;nav=cash+market+due
  if nav>peak:peak=nav;peakDay=dates[j]
  if nav/peak-1<dd:dd=nav/peak-1;highDay=peakDay;lowDay=dates[j]
  exposure+=market/nav
  if full:daily.append([dates[j],nav,cash,quantity,due])
 stat=dict(end=nav/100,dd=rd(dd),peak=highDay,trough=lowDay,fee=fees/100,slip=slip/100,orders=orders,exposure=rd(exposure/(end-start)))
 return stat,dict(log=log,daily=daily)
def run():
 reports=[];books=[]
 for alt in [False,True]:
  markets=[source(i,alt) for i in range(2)]
  history,fit=train(markets)
  if not alt:dump('research/cn-fit.json',fit)
  for i,(g,h) in enumerate(zip(markets,history)):
   if alt:
    reports[i]['sina']={a:replay(g,h,a)[0] for a in arms}
    continue
   book={};summ={}
   for arm in arms:
    summ[arm],book[arm]=replay(g,h,arm,full=True)
    assert replay(g,h,arm,end=months[54],full=True)[1]['daily']==book[arm]['daily'][:months[54]-months[0]]
   def row(j,end):return [dates[j],dates[end-1]]+[replay(g,h,a,j,end)[0]['end'] for a in arms]
   roll=[row(j,months[k+12]) for k,j in enumerate(months[:-12])]
   years=[row(j,months[k+12] if k+12<len(months) else len(dates)) for k,j in enumerate(months) if k%12==0]
   stress={key:{a:replay(g,h,a,**params)[0] for a in arms} for key,params in [('double',{'cost':2}),('late',{'late':1})]}
   signals=list(h.values())[:-1];mature=[s for s in signals if s[5]!=None]
   errors=[rd(np.mean([abs(s[k]-s[5]) for s in mature])) for k in (3,4)]
   passes=[r['model']['end']>r['fixed']['end'] for r in [summ,stress['double']]]+[summ['model']['dd']>=-.15,sum(r[2]<10000 for r in roll)*3<=len(roll),summ['model']['end']>summ['naive']['end'],errors[0]<errors[1]]
   curve=[[dates[j],*[book[a]['daily'][j-months[0]][1]/100 for a in arms]] for j in [k-1 for k in months[1:]]+[len(dates)-1]]
   reports.append(dict(base=summ,**stress,roll=roll,years=years,curve=curve,signals=signals,mature=len(mature),errors=errors,passes=passes,snapshot=h[len(dates)]))
   books.append(book)
 dump('client/cn-study.js',reports,'const cnStudy=',';')
 dump('client/cn-log.json',books)
 for r in reports:
  print(r['passes'],r['errors'],r['snapshot'])
  for j,a in enumerate(arms):
   s=r['base'][a];l=[x[j+2] for x in r['roll']]
   print(a,s['end'],s['dd'],s['exposure'],s['orders'],sum(x<10000 for x in l),len(l),min(l),[r[k][a]['end'] for k in ['double','late','sina']])
if __name__=='__main__':run()
