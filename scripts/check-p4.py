"""Validate P4 with direct prices, scalar risk formulas and independent decimal cash flows."""
from pathlib import Path
from p4 import GROUPS,CASES,ARMS,load,equities,signals,account,gate,solve
from ledger_audit import verify,close,T
import numpy as np
import json,math,copy,statistics
def read(path):
    return json.loads(Path(path).read_text(encoding='utf8').removeprefix('const p4Study=').strip().removesuffix(';'))
reps=read('client/p4-study.js')
hist=read('research/p4-log.json')
counts=[0,0,0,0]
def optimal(c,w):
    # Moving mass from i to j cannot reduce risk for a convex optimum.
    n=len(w);x=w/.6
    close(sum(x),1)
    assert min(x)>=.5/n-1e-9 and max(x)<=1.5/n+1e-9
    g=c@x
    for i in range(n):
        for j in range(n):
            if x[i]>.5/n+1e-9 and x[j]<1.5/n-1e-9:assert g[j]>=g[i]-1e-11
for group in GROUPS:
    raw=load(group);m=equities(group,raw);s=signals(m);r=reps[group]
    index={d:i for i,d in enumerate(m.d)}
    prices={v[0]:[list(map(T,p[:m.n])) for p in v[1:3]] for v in raw['rows'] if v[0] in index}
    splits={d:v for d,v in raw['splits'].items() if v[0]<m.n}
    dividends={v[0]:v[1:] for v in raw['events'] if v[1]<m.n}
    ret=[]
    for prev,d in zip(m.d,m.d[1:]):
        split,f=splits.get(d,(-1,1));ex,v,*_=dividends.get(d,(-1,0))
        ret.append([float((prices[d][1][i]*(T(f) if i==split else 1)+(T(v) if i==ex else 0))/prices[prev][1][i]-1) for i in range(m.n)])
    ret=np.array(ret)
    if group=='D':
        assert len(ret)==1327 and abs(ret[index['2025-07-07']-1,0])<.01
        assert abs(ret[index['2021-12-31']-1,2])<.01
        assert max(abs(ret.ravel()))<.105
    assert len(s)==len(r['decisions']) and len(r['forecast']['rows'])==r['paired']['n']
    for pos,j in enumerate(s):
        x=ret[j-121:j-1];x=x-x.mean(axis=0)
        c=x.T@x/120
        target=np.eye(m.n)*np.trace(c)/m.n
        beta=sum(np.square(np.outer(v,v)-c).sum() for v in x)/120**2
        alpha=min(1,beta/np.square(c-target).sum())
        shrunk=c*(1-alpha)+target*alpha
        close(alpha,s[j]['alpha'])
        assert s[j]['day']==m.d[j-1] and r['decisions'][pos][:2]==[m.d[j-1],m.d[j]]
        w=np.array(s[j]['weights']['lw'][:m.n])
        optimal(shrunk,w);optimal(c,np.array(s[j]['weights']['sample'][:m.n]))
        np.testing.assert_allclose(w,r['decisions'][pos][3:],rtol=0,atol=1e-9)
        if pos<len(r['forecast']['rows']):
            prev,last,p,b,y=r['forecast']['rows'][pos]
            end=m.starts[pos+1] if pos+1<len(s) else len(m.d)
            assert (prev,last)==(m.d[j-1],m.d[end-1])
            close(math.sqrt(252*w@shrunk@w),p);close(math.sqrt(252*w@c@w),b)
            close(statistics.stdev(ret[j-1:end-1]@w)*math.sqrt(252),y)
    for k in [0,1]:
        close(statistics.mean(abs(row[2+k]-row[-1]) for row in r['forecast']['rows']),r['forecast']['mae'][k])
    assert gate(r['cases'],r['paired']['band'],r['forecast']['mae'])==r['gate']
    for case in CASES:
        for arm in ARMS:
            values=[]
            for i in [None,*range(r['count'])]:
                a,L=account(m,s,arm,case,i)
                verify(a,L,arm,case,m=m,index=index,s=s,prices=prices,splits=splits,dividends=dividends,totals=counts)
                res=r['cases'][case][arm]
                if i is None:assert a==res['full']
                else:
                    assert a==hist[group][case][arm][i] and a['start']==m.d[m.starts[i]]
                    assert len({v[0][:7] for v in L['daily']})==12
                    if case=='base':assert a['net']==r['windows'][i][2+ARMS.index(arm)]
                    values.append(a['net'])
            assert res['loss']==sum(v<10000 for v in values) and min(values)==res['worst']
            close(statistics.median(values),res['median'])
    base=account(m,s,'lw','base')[1]
    for j in m.starts[::12]:
        shock=copy.deepcopy(m);shock.tr[j:]*=1.7;shock.o[j:]*=1.7;shock.c[j:]*=1.7;shock.ref[j:]*=1.7
        alt=signals(shock)
        assert alt[j]==s[j]
        log=account(shock,alt,'lw','base')[1]
        for field,col in [('daily',0),('orders',1),('plans',0)]:
            before=lambda li:[v for v in li[field] if v[col]<m.d[j]]
            assert before(base)==before(log)
        counts[3]+=1
    print('PASS',group,'weights, forecasts, cash, fees and timing')
print('PASS accounts/days/orders/shocks',counts)
