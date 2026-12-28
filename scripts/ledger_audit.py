"""Shared P3/P4 independent decimal ledger checks. No model inference here."""
from decimal import Decimal as D, ROUND_HALF_UP
from collections import defaultdict
import math
from p3 import CASES
T=lambda x:D(str(x))
C=lambda x:x.quantize(D('.01'),rounding=ROUND_HALF_UP)
def close(x,y,eps=1e-8):
    assert abs(x-y)<eps,(x,y)
def fill(p,n,mult,buy):
    units=p*(10000+mult*(1 if buy else -1))/10
    px=T(math.ceil(units) if buy else math.floor(units))/1000
    return px,C(max(D(5),abs(n)*px*T('.0005'))*mult) if n else D(0)

def verify(a,L,kind,case,*,m,index,s,prices,splits,dividends,totals):
    totals[0]+=1
    cash=high=D(10000);dd=D(0);fees=D(0)
    holdings=[0]*m.n;due=defaultdict(int);orders=defaultdict(list)
    mult=CASES[case].get('mult',1)
    for order in L['orders']:orders[order[1]].append(order)
    dates=m.d[index[a['start']]:index[a['end']]+1]
    assert [r[0] for r in L['daily']]==dates
    plan_dates=[d for d in dates if d[:7]!=m.d[index[d]-1][:7]]
    assert [v[1] for v in L['plans']]==(plan_dates[:1] if kind in ('hold','cash') else plan_dates)
    plans={v[1]:v for v in L['plans']}
    assert all(date in dates for date in orders)
    assert L['plans'][0][2:4]==[10000,[0]*4]
    for d,nav,cash_book,pending,*q in L['daily']:
        totals[1]+=1
        if d in plans:
            prev,_,cap,pre,w,delta=plans[d]
            assert prev==m.d[index[d]-1] and pre[:m.n]==holdings and not any(delta[m.n:])
            assert w==s[index[d]]['weights'][kind]
            assert T(cap)==C(cash+sum(due.values())+sum(n*p for n,p in zip(holdings,prices[prev][1])))
        if d in splits:
            k,f=splits[d];holdings[k]=(math.floor if case=='floor' else math.ceil)(holdings[k]*T(f))
        if d in dividends:
            k,v,pay,reg=dividends[d];assert reg==m.d[index[d]-1]
            due[pay]+=C(holdings[k]*T(v))
        for sig,ed,k,planned,n,price,paid,balance,reason in orders[d]:
            totals[2]+=1
            assert 0<=k<m.n and index[d]-index[sig]==1+CASES[case].get('delay',0)
            assert plans[m.d[index[sig]+1]][-1][k]==planned
            assert n*planned>=0 and abs(n)<=abs(planned) and (not n%100 or n==-holdings[k])
            op=prices[d][0][k];px,fee=fill(op,n,mult,planned>0)
            assert T(price)==px and fee==T(paid)
            fees+=fee+C(abs(n*(px-op)))
            cash=C(cash-n*px-fee);holdings[k]+=n
            assert T(balance)==cash and cash>=0 and min(holdings)>=0
        cash+=due.pop(d,0);debt=sum(due.values())
        value=C(cash+debt+sum(n*p for n,p in zip(holdings,prices[d][1])))
        assert (T(nav),T(cash_book),T(pending),q)==(value,cash,debt,holdings+[0]*(4-m.n))
        high=max(high,value);dd=min(dd,value/high-1)
    exit_cost=D(0)
    for k,n in enumerate(holdings):
        end=prices[d][1][k];px,fee=fill(end,n,mult,False)
        exit_cost+=fee+C(n*(end-px))
    assert fees+exit_cost==T(a['cost']) and value-exit_cost==T(a['net']) and exit_cost==T(a['exit'])
    close(float(min(dd,(value-exit_cost)/high-1)),a['dd'])
