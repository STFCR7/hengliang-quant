"""Independent price, schedule and decimal ledger audit. Only local history."""
from p3 import GROUPS,ARMS,CASES,load,equities,signals,account
from decimal import Decimal as D,ROUND_HALF_UP
from collections import defaultdict
from pathlib import Path
import statistics,math,copy,json
T=lambda x:D(str(x))
C=lambda x:x.quantize(D('.01'),rounding=ROUND_HALF_UP)
reports=json.loads(Path('client/p3-study.js').read_text().split('=',1)[1].strip()[:-1])
history=json.loads(Path('research/p3-log.json').read_text())
totals=[0,0,0,0]
def close(x,y,eps=1e-8):
    assert abs(x-y)<eps,(x,y)
def fill(p,n,mult,buy):
    units=p*(10000+mult*(1 if buy else -1))/10
    px=T(math.ceil(units) if buy else math.floor(units))/1000
    return px,C(max(D(5),abs(n)*px*T('.0005'))*mult) if n else D(0)

def verify(a,L,kind,case):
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

detail={}
for group in GROUPS:
    raw=load(group);m=equities(group,raw);index={d:i for i,d in enumerate(m.d)};s=signals(m)
    rep=reports[group]
    assert len(s)==len(rep['decisions'])
    prices={r[0]:[list(map(T,v[:m.n])) for v in r[1:3]] for r in raw['rows'] if r[0] in index}
    splits={d:v for d,v in raw['splits'].items() if v[0]<m.n}
    dividends={v[0]:v[1:] for v in raw['events'] if v[1]<m.n}
    daily=[]
    for prev,d in zip(m.d,m.d[1:]):
        split,f=splits.get(d,(-1,1));ex,v,*_=dividends.get(d,(-1,0))
        daily.append([float((prices[d][1][i]*(T(f) if i==split else 1)+(T(v) if i==ex else 0))/prices[prev][1][i]-1) for i in range(m.n)])
    for j in m.starts:
        hist=daily[j-121:j-1]
        trend=statistics.mean(math.prod(1+r[k] for r in hist)-1 for k in range(m.n))
        vol=statistics.stdev([statistics.mean(v) for v in hist[-60:]])*math.sqrt(252)
        close(trend,s[j]['avg']);close(vol,s[j]['vol'])
        close(min(.6 if trend>0 else .2,.1/vol),sum(s[j]['weights']['p3']))
        close(min(.6,.1/vol),sum(s[j]['weights']['risk']))
    bad=copy.deepcopy(raw)
    for row in bad['rows']:
        for p in row[1:3]:p[m.n:]=[float('nan')]*(len(p)-m.n)
    bad['events']=[v for v in bad['events'] if v[1]<m.n]
    bad['splits']={k:v for k,v in bad['splits'].items() if v[0]<m.n}
    clean=equities(group,bad)
    assert signals(clean)==s
    bad['rows'].insert(1,bad['rows'][1])
    try:equities(group,bad)
    except ValueError:pass
    else:raise AssertionError('duplicate price accepted')
    base={}
    for case in CASES:
        for arm in ARMS:
            for i in [None,*range(rep['count'])]:
                a,L=account(m,s,arm,case,i)
                verify(a,L,arm,case)
                if i is None:
                    assert a==rep['cases'][case][arm]['full']
                    assert (a,L)==account(clean,s,arm,case)
                    if case=='base':base[arm]=L
                else:
                    assert a==history[group][case][arm][i]
                    assert len({v[0][:7] for v in L['daily']})==12
                    assert a['start']==m.d[m.starts[i]]
                    if case=='base':assert rep['windows'][i][2+ARMS.index(arm)]==a['net']
    for j in m.starts[::6]:
        shocked=copy.deepcopy(raw)
        for row in shocked['rows'][j:]:
            for p in row[1:3]:p[:m.n]=[1.8*k for k in p[:m.n]]
        alt=equities(group,shocked);changed=signals(alt)
        assert changed[j]==s[j];totals[3]+=1
        for arm in ('p3','risk'):
            alt_log=account(alt,changed,arm,'base')[1]
            for key,col in [('daily',0),('orders',1),('plans',0)]:
                early=lambda log:[v for v in log[key] if v[col]<m.d[j]]
                assert early(alt_log)==early(base[arm])
    def segments(log):
        end={};weights=defaultdict(list)
        for d,value,cash,due,*q in log['daily']:
            end[d[:7]]=value;weights[d[:7]].append(1-(cash+due)/value)
        prev=10000;out=[]
        for month,v in end.items():
            out.append([month,round(v-prev,2),round(statistics.mean(weights[month]),8),v/prev-1]);prev=v
        return out
    left,right=segments(base['p3']),segments(base['risk'])
    detail[group]=[[x[0],x[1],y[1],round(x[1]-y[1],2),x[2],y[2]] for x,y in zip(left,right)]
    assert all(x[0]==y[0] for x,y in zip(left,right))
    close(statistics.mean(x[3]-y[3] for x,y in list(zip(left,right))[:rep['paired']['n']]),rep['paired']['mean'])
    r=rep['cases']['base'];u,v=r['p3']['full'],r['risk']['full']
    close(sum(x[3] for x in detail[group])-u['exit']+v['exit'],u['net']-v['net'])
    print(group,min(detail[group],key=lambda row:row[3]))
f=Path('client/p3-months.js');val='const p3Months='+json.dumps(detail,separators=(',',':'))+';'
if f.exists():assert f.read_text().strip()==val
else:f.write_text(val+'\n',encoding='utf8')
print('PASS P3: accounts, balances, orders, shocks',totals)
