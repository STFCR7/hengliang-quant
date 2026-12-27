"""Independent Decimal accounting and temporal causality checks for P1."""
import json,math,copy
from decimal import Decimal as D,ROUND_HALF_UP,ROUND_CEILING
from pathlib import Path
import numpy as np
from portfolio import ARMS,MODES,signal,make_signals,replay
from quarter import Market
C=lambda n:D(str(n)).quantize(D('.01'),rounding=ROUND_HALF_UP)
T=lambda x:D(str(x))
read=lambda f:json.loads(Path(f).read_text())
study=json.loads(Path('client/portfolio-study.js').read_text().split('=',1)[1].strip().removesuffix(';'))
logs=read('research/portfolio-ledger.json')
first=read('research/portfolio-first.json')
days=orders=plans=forecasts=0
for g,name in enumerate(('market','transfer')):
 raw=read('research/'+name+'.json')
 fixed=first['groups'][g]
 assert fixed['codes']==study[g]['codes'] and fixed['sha256']==study[g]['sha256']
 assert fixed['last']==raw['rows'][-1][2][:4]
 assert all(fixed[k]==study[g]['preview'][k] for k in ('pred','naive'))
 m=Market(name);s=make_signals(m);r=study[g]
 rows={x[0]:x[1:] for x in raw['rows']}
 div={x[0]:x[1:] for x in raw['events'] if x[1]<4}
 # Independently rebuild daily total returns with decimal actions and price, then
 # verify every signal and its covariance-based forecast with scalar sums.
 gross=[];v=np.ones(4);tr=[v.copy()]
 for prev,row in zip(raw['rows'],raw['rows'][1:]):
  date,o,c=row[:3];factor=[D(1)]*4;dis=[D(0)]*4
  if date in raw['splits']:
   i,k=raw['splits'][date];factor[i]=T(k)
  if date in div:
   i,amount,pay,reg=div[date];dis[i]=T(amount);assert reg==prev[0]
  ret=np.array([float((T(c[i])*factor[i]+dis[i])/T(prev[2][i])-1) for i in range(4)])
  gross.append(ret);v=v*(1+ret);tr.append(v.copy())
 for j,a in s.items():
  for k in [60,120]:
   ret=tr[j-1]/tr[j-1-k]-1
   np.testing.assert_allclose(ret,a['r'+str(k)],rtol=1e-10,atol=1e-12)
  z=np.array(gross[j-61:j-1])@np.full(4,.2)
  base=np.std(z,ddof=1)*np.sqrt(252)
  short=np.std(z[-20:],ddof=1)*np.sqrt(252)
  assert abs(a['pred']-math.sqrt((base**2+short**2)/2))<1e-12
  assert abs(a['naive']-base)<1e-12;forecasts+=1
  for arm,w in a['weights'].items():assert all(0<=x<=.8 for x in w) and sum(w)<=.80000001
 for row in r['quality']['rows']:
  a,b,_,_,actual=row;t=m.d.index(a);assert m.d[t+20]==b
  yy=np.array(gross[t:t+20])@np.full(4,.2)
  assert abs(actual-np.std(yy,ddof=1)*np.sqrt(252))<1e-8
 for mode,kw in MODES.items():
  mult=kw.get('mult',1);delay=kw.get('delay',0)
  for arm in ARMS:
   L=logs[g][mode][arm];cash=D(10000);qty=[0]*4;due={};peak=D(10000);dd=0;fees=slips=D(0)
   byday={};plan_byday={a[1]:a for a in L['plans']};seen=set()
   for a in L['orders']:byday.setdefault(a[1],[]).append(a)
   for row in L['daily']:
    d,nav,cash_saved,recv,*q=row;idx=m.d.index(d);o,c=rows[d][:2]
    if d in plan_byday:
     sd,pd,cap,q0,w,delta=plan_byday[d];assert sd==m.d[idx-1] and q0==qty
     prior=rows[sd][1];value=C(cash+sum(due.values())+sum(T(p)*n for p,n in zip(prior,qty)))
     assert value==T(cap)
     for i,target_w in enumerate(w):
      wt=T(target_w);price=T(prior[i]);target=int(value*wt/(price*100))*100
      n=target-qty[i]
      if abs(value*wt-qty[i]*price)<value*T(.05)-T(1e-8):n=0
      if n>0:n=n//100*100
      if n<0 and target:n=-((-n)//100)*100
      assert n==delta[i],(d,arm,i,n,delta[i]);plans+=1
    if d in raw['splits']:
     i,f=raw['splits'][d];qty[i]=int((T(qty[i])*T(f)).to_integral_value(rounding=ROUND_CEILING))
    if d in div:
     i,v,pay,reg=div[d];due[pay]=due.get(pay,D(0))+C(qty[i]*T(v))
    last=-10**10
    for sd,ed,i,plan,n,x,fee,left,reason in byday.get(d,[]):
     assert sd<ed and m.d.index(ed)-m.d.index(sd)==1+delay
     pd=m.d[m.d.index(sd)+1]
     assert plan_byday[pd][-1][i]==plan and plan>=last
     assert (sd,i) not in seen;seen.add((sd,i));last=plan
     assert (n==0 or n*plan>0) and abs(n)<=abs(plan)
     assert n<=0 or n%100==0
     assert n>=0 or n%100==0 or n==-qty[i]
     price=T(o[i]);slip=T(mult)*D('.0001')
     units=price*(1+slip if plan>0 else 1-slip)*1000
     exp=math.ceil(units)/D(1000) if plan>0 else math.floor(units)/D(1000)
     assert T(x)==exp
     cost=C(max(D(5)*mult,abs(n)*exp*D('.0005')*mult)) if n else D(0)
     assert T(fee)==cost
     cash=C(cash-n*exp-cost);qty[i]+=n
     assert cash>=0 and min(qty)>=0 and cash==T(left)
     fees+=cost;slips+=C(abs(n*(price-exp)));orders+=1
    cash=C(cash+due.pop(d,D(0)))
    value=C(cash+sum(due.values())+sum(T(c[i])*qty[i] for i in range(4)))
    assert value==T(nav) and cash==T(cash_saved) and qty==q and sum(due.values())==T(recv),(name,mode,arm,row,value,qty)
    peak=max(peak,value);dd=min(dd,float(value/peak-1));days+=1
   a=r[mode][arm]
   assert value==T(a['end']) and abs(dd-a['dd'])<1e-8 and fees==T(a['fee']) and slips==T(a['slip'])
   assert set((p[0],i) for p in L['plans'] for i,n in enumerate(p[-1]) if n)==seen
 # Prefix data perturbation and replay: future prices altered, past decisions untouched;
 # all arms tested across base and delayed orders.
 for j in list(s)[::6]:
  mutated=copy.copy(m)
  mutated.c=m.c.copy();mutated.o=m.o.copy();mutated.tr=m.tr.copy();mutated.ref=m.ref.copy()
  rng=np.random.default_rng(j);factor=rng.uniform(.15,5,(len(m.d)-j,4))
  for table in [mutated.c,mutated.o,mutated.tr,mutated.ref]:table[j:]*=factor
  changed=make_signals(mutated)
  assert changed[j]==s[j]
  for arm in ARMS:
   for mode in ('base','late'):
    a=replay(mutated,changed,arm,until=j,**MODES[mode])[1] if j>min(s) else None
    if a:
     orig=logs[g][mode][arm]
     assert a['daily']==[x for x in orig['daily'] if x[0]<m.d[j]]
     assert a['orders']==[x for x in orig['orders'] if x[1]<m.d[j]]
     # Local future perturbations must match exactly. Archived BLAS weights may differ by a few ulps.
     assert a['plans']==replay(m,s,arm,until=j,**MODES[mode])[1]['plans']
     expected=[x for x in orig['plans'] if x[1]<m.d[j]]
     assert len(expected)==len(a['plans'])
     for u,v in zip(a['plans'],expected):
      assert u[:4]==v[:4] and u[5:]==v[5:] and len(u[4])==len(v[4])==4
      assert all(math.isclose(l,r,abs_tol=1e-14,rel_tol=0) for l,r in zip(u[4],v[4]))
print('PASS P1:',days,'daily balances,',orders,'order entries,',plans,'target checks,',forecasts,'signals; 20 future shocks, all arms and base/delay replay')

