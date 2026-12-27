"""Independent accounting and attribution from synthetic fills. Does not alter journal state."""
from decimal import Decimal as D, ROUND_HALF_UP
from collections import defaultdict
from pathlib import Path
import math,copy,json
from p2 import ARMS,CASES,Market,make_signals,simulate,schedule,gate
from quarter import charge,execute
T=lambda x:D(str(x))
C=lambda x:x.quantize(D('.01'),rounding=ROUND_HALF_UP)
read=lambda p:Path(p).read_text(encoding='utf8')
reports=json.loads(read('client/p2-study.js').split('=',1)[1].strip()[:-1])
history=json.loads(read('research/p2-log.json'))
p1=json.loads(read('client/portfolio-study.js').split('=',1)[1].strip()[:-1])
assert charge(1000,1,1)==5 and 1000*1.20-charge(1000,1.20,1)==1195
assert execute(1,True,1)==1.001 and execute(1.2,False,1)==1.199
counts=[0,0,0]
def fill(price,buy,qty,mult):
    raw=price*(10000+(mult if buy else -mult))/10
    px=T(math.ceil(raw) if buy else math.floor(raw))/1000
    fee=C(max(T(5),abs(qty)*px*T('.0005'))*mult) if qty else D(0)
    return px,fee

def audit(res,log,arm,mode):
    counts[0]+=1
    kw=CASES[mode];mult=kw.get('mult',1)
    cash=peak=D(10000);dd=D(0);due=defaultdict(int)
    pnl=[D(0)]*4;q=[0]*4
    costs=D(0);orders=defaultdict(list)
    for row in log['orders']:orders[row[1]].append(row)
    start=idx[res['start']]
    finish=idx[res['end']]
    expected=[m.d[j] for j in range(start,finish+1) if j==start or
              (arm not in ('hold','cash') and m.d[j][:7]!=m.d[j-1][:7] and
              (arm!='p2' or int(m.d[j][5:7])%3==1))]
    assert [p[1] for p in log['plans']]==expected
    plans={p[0]:p for p in log['plans']}
    assert [r[0] for r in log['daily']]==m.d[start:finish+1]
    assert all(a[0]==m.d[idx[a[1]]-1] for a in log['plans'])
    assert not any(log['plans'][0][3]) and log['plans'][0][2]==10000
    assert len(orders.keys()-set(m.d[start:finish+1]))==0
    for day,nav,left,receivable,*held in log['daily']:
        counts[1]+=1
        if day in raw['splits']:
            i,f=raw['splits'][day]
            q[i]=(math.floor if mode=='floor' else math.ceil)(T(f)*q[i])
        if day in divs:
            i,v,pay,reg=divs[day]
            assert m.d[idx[day]-1]==reg
            amount=C(q[i]*T(v));due[pay]+=amount;pnl[i]+=amount
        for signal,date,i,planned,n,x,paid,balance,why in orders[day]:
            counts[2]+=1
            assert idx[date]-idx[signal]==1+kw.get('delay',0)
            assert plans[signal][-1][i]==planned and abs(n)<=abs(planned) and n*planned>=0
            assert n%100==0 or (n<0 and n==-q[i])
            assert not (kw.get('no_gold') and i==3)
            op=prices[day][0][i]
            px,fee=fill(op,planned>0,n,mult)
            assert px==T(x) and fee==T(paid)
            costs+=fee+C(abs(n*(px-op)))
            delta=-n*px-fee
            cash=C(cash+delta);q[i]+=n;pnl[i]+=delta
            assert cash==T(balance) and cash>=0 and min(q)>=0
        cash+=due.pop(day,0)
        due_total=sum(due.values(),D(0))
        value=C(cash+due_total+sum(n*p for n,p in zip(q,prices[day][1])))
        assert q==held and value==T(nav) and due_total==T(receivable) and cash==T(left)
        peak=max(peak,value);dd=min(dd,value/peak-1)
    exits=D(0)
    for i,n in enumerate(q):
        p=prices[day][1][i];px,fee=fill(p,False,n,mult)
        exits+=fee+C(n*(p-px))
        pnl[i]+=n*p-fee-C(n*(p-px))
    net=value-exits
    assert net==T(res['net']) and value==T(res['mark']) and exits==T(res['exit'])
    assert costs+exits==T(res['cost']) and C(sum(pnl)+10000)==net
    assert abs(float(min(dd,net/peak-1))-res['dd'])<1e-8
    return [float(C(z)) for z in pnl]

attrib=[]
for g,name in enumerate(('market','transfer')):
    raw=json.loads(read('research/'+name+'.json'))
    m=Market(name);signals=make_signals(m);idx={d:i for i,d in enumerate(m.d)}
    divs={r[0]:r[1:] for r in raw['events'] if r[1]<4}
    assert len(divs)==sum(r[1]<4 for r in raw['events'])
    prices={r[0]:[list(map(T,row[:4])) for row in r[1:3]] for r in raw['rows']}
    cases=reports[g]['cases']
    assert gate(cases)==reports[g]['gate']
    att={}
    for case in CASES:
        for arm in ARMS:
            for i in [None,*range(48)]:
                res,log=simulate(m,signals,arm,case,i)
                pnl=audit(res,log,arm,case)
                if i is None:
                    assert res==cases[case][arm]['full']
                    if case=='base':att[arm]=pnl
                    if arm!='p2' and case in ('base','double','late','noGold'):
                        assert res['mark']==p1[g][case][ARMS[arm]]['end']
                else:
                    assert res==history[g][case][arm][i]
                    assert res['start'][:7]=='%04d-%02d'%(2022+i//12,i%12+1)
                    assert res['end'][:7]=='%04d-%02d'%(2022+(i+11)//12,(i+11)%12+1)
                    if case=='base':assert reports[g]['windows'][i][2+list(ARMS).index(arm)]==res['net']
    for j in list(signals)[::6]:
        shock=copy.deepcopy(m)
        for a in (shock.c,shock.tr,shock.o,shock.ref):a[j:]*=1.6
        changed=make_signals(shock)
        assert changed[j]==signals[j]
        for mode in ('base','late'):
            origin=simulate(m,signals,'p2',mode)[1]
            altered=simulate(shock,changed,'p2',mode)[1]
            for key,col in [('daily',0),('orders',1),('plans',0)]:
                prefix=lambda a:[r for r in a[key] if r[col]<m.d[j]]
                assert prefix(origin)==prefix(altered)
    print(name,att)
    attrib.append(att)
dst=Path('client/p2-attrib.js')
result='const p2Attrib='+json.dumps(attrib,separators=(',',':'))+';'
if dst.exists():assert read(dst).strip()==result
else:dst.write_text(result+'\n',encoding='utf8')
print('PASS P2 accounts, daily balances, orders:',counts,'20 shocks x 2 modes')
