"""P1 frozen long-only allocation, offline. No broker or network."""
import hashlib,json,math
from pathlib import Path
import numpy as np
from quarter import Market,cent,execute,charge,pct,write

ARMS=['blend','equal','hold','low','index','cash','trend','risk']
MODES={'base':{},'double':{'mult':2},'late':{'delay':1},'noGold':{'no_gold':True}}
EQ=np.full(4,.2)
def signal(m,t):
 assert t>=120
 p=m.tr[t-120:t+1]
 r=p[1:]/p[:-1]-1
 ret=[p[-1]/p[-1-k]-1 for k in (60,120)]
 trend=.5+.25*((ret[0]>0).astype(int)+(ret[1]>0).astype(int))
 cov60=np.cov(r[-60:],rowvar=False,ddof=1)*252
 cov20=np.cov(r[-20:],rowvar=False,ddof=1)*252
 cov=(cov20+cov60)/2
 inv=1/np.maximum(.05,np.sqrt(np.diag(cov60)[:3]))
 w=np.r_[np.minimum(.3,.1+.3*inv/inv.sum()),.2]
 vol=lambda w,c: float(np.sqrt(max(0,w@c@w)))
 sigma=vol(w,cov)
 risk=w*min(1,.12/max(sigma,1e-12))
 weights=dict(blend=(risk*trend).tolist(),equal=EQ.tolist(),hold=EQ.tolist(),low=[.15]*4,index=[.8,0,0,0],cash=[0]*4,trend=(EQ*trend).tolist(),risk=risk.tolist())
 assert all(min(w)>=0 and sum(w)<=.80000001 for w in weights.values())
 return dict(day=m.d[t],weights=weights,r60=ret[0].tolist(),r120=ret[1].tolist(),trend=trend.tolist(),pred=vol(EQ,cov),naive=vol(EQ,cov60),riskVol=sigma,scale=min(1,.12/max(sigma,1e-12)))
def open_months(m):
 return [j for j,d in enumerate(m.d) if j>=121 and d>='2022-01-01' and d[:7]!=m.d[j-1][:7]]
def make_signals(m):
 return {j:signal(m,j-1) for j in open_months(m)}
def replay(m,signals,arm,first=0,mult=1,delay=0,no_gold=False,until=None,floor_split=False):
 starts=list(signals);start=starts[first];q=[0]*4
 cash=peak=10000.;due={};dd=fee=slip=0.
 order=None;orders=[];daily=[];plans=[];expo=[]
 for j in range(start,len(m.d) if until is None else until):
  day=m.d[j]
  # Plan at the previous close, independent of current open and corporate actions.
  if j in signals and (j==start or arm not in ('hold','index','cash')):
   s=signals[j];assert s['day']==m.d[j-1]
   w=s['weights'][arm].copy()
   if no_gold:w[3]=0
   cap=cent(cash+sum(due.values())+sum(q*m.c[j-1]))
   ds=[]
   for i,v in enumerate(w):
    prior=m.c[j-1,i]
    target=math.floor(cap*v/(prior*100)+1e-9)*100
    diff=target-q[i]
    if abs(cap*v-q[i]*prior)<cap*.05-1e-8:diff=0
    if diff>0:diff=diff//100*100
    if diff<0 and target:diff=-((-diff)//100)*100
    ds.append(diff)
   plans.append([s['day'],day,cap,q.copy(),w,ds.copy()])
   order=[j+delay,s['day'],ds,set()]
  # Corporate action precedes trading; pending orders in affected fund are invalid.
  if day in m.split:
   i,f=m.split[day];q[i]=(math.floor if floor_split else math.ceil)(q[i]*f)
   if order:order[3].add(i)
  if day in m.div:
   i,v,pay=m.div[day]
   due[pay]=cent(due.get(pay,0)+cent(q[i]*v))
   if order:order[3].add(i)
  if order and j==order[0]:
   _,sig,ds,blocked=order;order=None
   for i in sorted(range(4),key=lambda k:(ds[k],k)):
    n=planned=ds[i]
    if not n:continue
    p=m.o[j,i];buy=n>0;x=execute(p,buy,mult)
    reason='normal'
    if i in blocked: n=0;reason='corporate'
    elif (p/m.ref[j,i]-1)*(1 if buy else -1)>=.099:n=0;reason='limit'
    elif n<0 and -n>q[i]:n=0;reason='shares'
    else:
     while n>0 and cent(n*x+charge(n,x,mult))>cash:n-=100
     if n!=planned:reason='cash'
    cost=charge(n,x,mult)
    cash=cent(cash-n*x-cost);q[i]+=n
    fee=cent(fee+cost);slip=cent(slip+abs(n*(x-p)))
    assert sig<day and cash>=0 and min(q)>=0 and (n<=0 or n%100==0)
    orders.append([sig,day,i,planned,n,x,cost,cash,reason])
  cash=cent(cash+due.pop(day,0))
  value=sum(q*m.c[j])
  nav=cent(cash+sum(due.values())+value)
  peak=max(peak,nav);dd=min(dd,nav/peak-1);expo.append(value/nav)
  daily.append([day,nav,cash,cent(sum(due.values())),*q])
 out=dict(end=nav,ret=pct(nav/10000-1),dd=pct(dd),fee=fee,slip=slip,cost=cent(fee+slip),orders=sum(a[4]!=0 for a in orders),rejected=sum(a[3]!=a[4] for a in orders),exposure=pct(np.mean(expo)))
 return out,dict(daily=daily,orders=orders,plans=plans)

def complete_months(m,ledger):
 # Endpoints use next month observed. Last December 2026 is incomplete.
 a=ledger['daily'];ends=[i for i in range(len(a)-1) if a[i][0][:7]!=a[i+1][0][:7]]
 end=[10000]+[a[i][1] for i in ends]
 rows=[[a[j][0][:7],pct(end[i+1]/end[i]-1)] for i,j in enumerate(ends)]
 windows=[[rows[i][0],rows[i+11][0],pct(end[i+12]/end[i]-1)] for i in range(len(ends)-11)]
 return rows,windows

def quality(m,s):
 rows=[]
 for j,a in s.items():
  t=j-1
  if t+20>=len(m.d):continue
  p=m.tr[t:t+21];r=p[1:]/p[:-1]-1
  realized=float(np.std(r@EQ,ddof=1)*np.sqrt(252))
  rows.append([a['day'],m.d[t+20],pct(a['pred']),pct(a['naive']),pct(realized)])
 mae=[pct(np.mean([abs(r[k]-r[4]) for r in rows])) for k in (2,3)]
 return dict(rows=rows,mae=mae)

def run():
 result=[];ledgers=[]
 for g,name in enumerate(('market','transfer')):
  raw=Path('research/'+name+'.json').read_bytes()
  m=Market(name);s=make_signals(m)
  assert len(s)==60
  r=dict(codes=m.codes,asOf=m.d[-1],fromDay=m.d[min(s)],sha256=hashlib.sha256(raw).hexdigest(),signal=list(s.values()),quality=quality(m,s))
  logs={}
  for mode,kw in MODES.items():
   r[mode]={};logs[mode]={}
   for arm in ARMS:
    out,ledger=replay(m,s,arm,**kw)
    months,windows=complete_months(m,ledger)
    out.update(redMonths=sum(a[1]<0 for a in months),months=len(months),redYears=sum(a[2]<0 for a in windows),years=len(windows),worst=min(windows,key=lambda a:a[2]))
    r[mode][arm]=out;logs[mode][arm]=ledger
  r['months']=[[a[0],*[complete_months(m,logs['base'][k])[0][i][1] for k in ARMS]] for i,a in enumerate(complete_months(m,logs['base']['blend'])[0])]
  r['windows']=[[a[0],a[1],*[complete_months(m,logs['base'][k])[1][i][2] for k in ARMS]] for i,a in enumerate(complete_months(m,logs['base']['blend'])[1])]
  r['annual']=[[m.d[j][:7],*[replay(m,s,arm,first=i,until=list(s)[i+12] if i+12<len(s) else None)[0]['end'] for arm in ARMS]] for i,j in enumerate(s) if i%12==0]
  r['curve']=[[a[0],*[logs['base'][k]['daily'][i][1] for k in ARMS]] for i,a in enumerate(logs['base']['blend']['daily']) if i%10==0 or i==len(logs['base']['blend']['daily'])-1]
  a=r['base']['blend'];e=r['base']['equal'];h=r['base']['hold']
  r['gate']=[a['end']>10000,a['end']>e['end'],a['end']>h['end'],a['dd']>=e['dd'],a['redYears']<=e['redYears'],r['double']['blend']['end']>r['double']['equal']['end'],r['late']['blend']['end']>10000,r['noGold']['blend']['end']>10000,r['quality']['mae'][0]<=r['quality']['mae'][1]]
  # Snapshot forecast only, not a month-end trading signal, with no future label.
  r['preview']=signal(m,len(m.d)-1)
  result.append(r);ledgers.append(logs)
  print(name,r['gate'],r['base']['blend'],r['quality']['mae'])
  for mode in MODES:print(mode,[(k,r[mode][k]['end']) for k in ARMS])
 write('research/portfolio-ledger.json',ledgers)
 Path('client/portfolio-study.js').write_text('const portfolioStudy='+json.dumps(result,allow_nan=False,separators=(',',':'))+';\n')
if __name__=='__main__':run()

