"""P3. Offline equity-only comparison. Run from site root."""
import json,math,statistics
from pathlib import Path
from types import SimpleNamespace
import numpy as np
from portfolio import replay
from quarter import cent,execute,charge,pct

GROUPS={'A':('market',3,'2022-01','2026-12-25',48),
        'B':('transfer',3,'2022-01','2026-12-25',48),
        'C':('cn',2,'2015-01','2021-12-31',73)}
ARMS=('p3','risk','fixed','hold','cash')
CASES={'base':{},'double':dict(mult=2),'late':dict(delay=1),
       'joint':dict(mult=2,delay=1),'floor':dict(floor_split=True)}
def load(g):
    return json.loads(Path('research/'+GROUPS[g][0]+'.json').read_text(encoding='utf8'))

def equities(g,raw):
    _,n,first,end,_=GROUPS[g] if g!='D' else ('p4-data',3,'2022-01','2026-12-25',48)
    rows=[r for r in raw['rows'] if r[0]<=end]
    days=[r[0] for r in rows]
    if days!=sorted(set(days)) or days[-1]!=end:raise ValueError('dates')
    # Only the whitelisted assets reach the calculation. Four slots for P1 execution.
    codes=raw['codes'][:n]
    if [s[2:] for s in codes]!={'A':['510350','510500','515300'],
        'B':['510050','159915','512880'],'C':['510300','510050'],'D':['512800','512660','512690']}[g]:raise ValueError('codes')
    op,close=[np.array([r[k][:n]+[1.]*(4-n) for r in rows],float) for k in (1,2)]
    if not all(np.isfinite(a).all() and a.min()>0 for a in (op,close)):raise ValueError('prices')
    v=np.zeros_like(close);sf=np.ones_like(close);div={};split={}
    index={d:i for i,d in enumerate(days)}
    for d,i,amount,pay,reg in raw['events']:
        if i>=n or d>end:continue
        if i<0 or d in div or index.get(d,0)<1 or days[index[d]-1]!=reg or pay<d:raise ValueError('event')
        div[d]=(i,amount,pay);v[index[d],i]=amount
    for d,(i,f) in raw['splits'].items():
        if i>=n or d>end:continue
        if i<0 or f<=0:raise ValueError('split')
        split[d]=(i,f);sf[index[d],i]=f
    prev=np.roll(close,1,axis=0);prev[0]=close[0]
    tr=np.cumprod((close*sf+v)/prev,axis=0)
    starts=[i for i,d in enumerate(days) if d[:7]>=first and d[:7]!=days[i-1][:7]]
    return SimpleNamespace(n=n,codes=codes,d=days,o=op,c=close,tr=tr,
          ref=(prev-v)/sf,split=split,div=div,starts=starts,complete=g=='C')

def signals(m):
    result={}
    for j in m.starts:
        if j<121:raise ValueError('insufficient history')
        p=m.tr[j-121:j,:m.n]
        avg=float((p[-1]/p[0]-1).mean())
        sd=float(np.std((p[-60:]/p[-61:-1]-1).mean(axis=1),ddof=1)*math.sqrt(252))
        limit=.1/sd if sd>0 else .6
        w={'p3':min(.6 if avg>0 else .2,limit),'risk':min(.6,limit),'fixed':.4,'hold':.6,'cash':0.}
        weights={k:[value/m.n]*m.n+[0.]*(4-m.n) for k,value in w.items()}
        result[j]=dict(day=m.d[j-1],avg=avg,vol=sd,weights=weights)
    return result

def account(m,s,arm,case,i=None):
    params=CASES[case];multiple=params.get('mult',1)
    until=m.starts[i+12] if i is not None and i+12<len(m.starts) else len(m.d)
    out,L=replay(m,s,arm,first=i or 0,until=until,**params)
    last=L['daily'][-1]
    fee=0
    for k,n in enumerate(last[4:m.n+4]):
        if n:
            p=m.c[until-1,k]
            x=execute(p,False,multiple)
            fee+=cent(n*(p-x))+charge(n,x,multiple)
    value=cent(out['end']-fee)
    nav=np.array([10000]+[r[1] for r in L['daily']])
    risk=float(np.std(nav[1:]/nav[:-1]-1,ddof=1)*math.sqrt(252))
    info=dict(start=L['daily'][0][0],end=last[0],net=value,exit=cent(fee),cost=cent(out['cost']+fee),
              dd=min(out['dd'],pct(value/nav.max()-1)),fills=out['orders'],vol=pct(risk),weight=out['exposure'])
    return info,L

def paired(m,a,b):
    def monthly(log):
        rows=log['daily']
        ends=[10000]+[r[1] for i,r in enumerate(rows) if
            (i+1<len(rows) and r[0][:7]!=rows[i+1][0][:7]) or (m.complete and i+1==len(rows))]
        return np.array(ends[1:])/ends[:-1]-1
    diff=monthly(a)-monthly(b);n=len(diff)
    pick=(np.random.default_rng(20261227).integers(n,size=(5000,(n+5)//6,1))+np.arange(6))%n
    means=diff[pick.reshape(5000,-1)[:,:n]].mean(axis=1)
    return dict(n=n,mean=pct(diff.mean()),band=list(map(pct,np.quantile(means,[.025,.975]))))

def gate(cases,stats):
    a,b,c=[cases['base'][k] for k in ARMS[:3]]
    better=lambda mode:cases[mode]['p3']['full']['net']>10000
    return [a['full']['net']>max(10000,b['full']['net'],c['full']['net']),
            a['full']['dd']>=b['full']['dd'],a['loss']<=min(b['loss'],c['loss']),
            a['worst']>=b['worst'],a['median']>max(10000,b['median']),
            better('double') and better('late'),better('joint') and better('floor'),stats['band'][0]>0]

def study(g):
    m=equities(g,load(g));s=signals(m);count=len(s)-12+int(m.complete)
    assert count==GROUPS[g][-1]
    cases={};logs={};rows={}
    for mode in CASES:
        cases[mode]={};rows[mode]={}
        for arm in ARMS:
            full,log=account(m,s,arm,mode)
            if mode=='base':logs[arm]=log
            fresh=[account(m,s,arm,mode,i)[0] for i in range(count)]
            rows[mode][arm]=fresh
            values=[a['net'] for a in fresh]
            cases[mode][arm]=dict(full=full,loss=sum(v<10000 for v in values),
                  worst=min(values),median=round(statistics.median(values),3),
                  when=fresh[values.index(min(values))]['start'])
    paired_result=paired(m,logs['p3'],logs['risk'])
    results=dict(cases=cases,paired=paired_result,gate=gate(cases,paired_result),
          codes=m.codes,count=count,weak=sum(v['avg']<=0 for v in s.values()),
          decisions=[[v['day'],m.d[j],pct(v['avg']),pct(v['vol']),pct(sum(v['weights']['p3'])),pct(sum(v['weights']['risk']))] for j,v in s.items()],
          windows=[[r['start'],r['end'],*[rows['base'][k][i]['net'] for k in ARMS]] for i,r in enumerate(rows['base']['p3'])])
    print(g,results['gate'],paired_result)
    for k in ARMS[:3]:
        a=cases['base'][k];print(k,a['full']['net'],a['full']['dd'],a['full']['cost'],a['loss'],a['median'],a['worst'])
    print('joint',cases['joint']['p3']['full']['net'])
    return results,rows

if __name__=='__main__':
    reports={};windows={}
    for group in GROUPS:reports[group],windows[group]=study(group)
    for path,obj,prefix in [('client/p3-study.js',reports,'const p3Study='),('research/p3-log.json',windows,'')]:
        f=Path(path);text=prefix+json.dumps(obj,separators=(',',':'),allow_nan=False)+(';' if prefix else '')
        if f.exists():
            if f.read_text(encoding='utf8').strip()!=text:raise ValueError('frozen data mismatch: '+path)
        else:f.write_text(text+'\n',encoding='utf8')
