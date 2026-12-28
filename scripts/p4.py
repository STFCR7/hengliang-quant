"""P4, frozen at 332412b. All reports are historical and local only."""
from itertools import product
from pathlib import Path
from statistics import median
import json, numpy as np
from sklearn.covariance import LedoitWolf
import p3
from p3 import account, equities, paired, CASES

GROUPS=(*p3.GROUPS,'D')
ARMS=('lw','equal','inverse','sample','hold','cash')
def load(group):
    if group=='D':return json.loads(Path('research/p4-data.json').read_text(encoding='utf8'))
    return p3.load(group)
def solve(c):
    # Enumerate lower, free, and upper weights; solve for the stationary point on each face.
    n=len(c);lo=.5/n;hi=1.5/n;best=None
    for status in product((-1,0,1),repeat=n):
        f=np.flatnonzero(np.array(status)==0)
        w=np.array([lo if i==-1 else hi if i==1 else 0. for i in status])
        if len(f):
            if w.sum()+lo*len(f)>1+1e-10 or w.sum()+hi*len(f)<1-1e-10:continue
            mat=c[np.ix_(f,f)]
            z=np.ones((len(f),1))
            kkt=np.block([[mat,z],[z.T,np.zeros((1,1))]])
            target=np.r_[-(c@w)[f],1-w.sum()]
            try:w[f]=np.linalg.solve(kkt,target)[:-1]
            except np.linalg.LinAlgError:continue
        if abs(w.sum()-1)>1e-9 or min(w)<lo-1e-9 or max(w)>hi+1e-9:continue
        if best is None or w@c@w<best@c@best:best=w
    if best is None:raise ValueError('no feasible weights')
    return .6*best
def signals(m):
    out={}
    for j in m.starts:
        assert j>=121
        p=m.tr[j-121:j,:m.n]
        r=p[1:]/p[:-1]-1
        c=np.cov(r,rowvar=False,ddof=0)
        model=LedoitWolf(store_precision=False).fit(r)
        lw=model.covariance_
        inv=1/np.sqrt(c.diagonal())
        eq=np.full(m.n,.6/m.n)
        w=dict(lw=solve(lw),equal=eq,inverse=.6*inv/inv.sum(),sample=solve(c),hold=eq,cash=eq*0)
        weight=w['lw']
        out[j]=dict(day=m.d[j-1],weights={k:list(map(float,v))+[0.]*(4-m.n) for k,v in w.items()},
            alpha=round(float(model.shrinkage_),9),
            forecast=[round(float(np.sqrt(252*weight@cov@weight)),9) for cov in (lw,c)])
    return out
def forecast_audit(m,s):
    rows=[]
    for i,j in enumerate(m.starts):
        if i+1==len(s) and not m.complete:break
        stop=m.starts[i+1] if i+1<len(s) else len(m.d)
        path=m.tr[j-1:stop,:m.n]
        realized=float(np.std((path[1:]/path[:-1]-1)@s[j]['weights']['lw'][:m.n],ddof=1)*np.sqrt(252))
        rows.append([s[j]['day'],m.d[stop-1],*s[j]['forecast'],round(realized,9)])
    return dict(rows=rows,mae=[round(sum(abs(r[i]-r[4]) for r in rows)/len(rows),9) for i in [2,3]])
def gate(cases,band,fc):
    a,b,h=[cases['base'][k] for k in ('lw','equal','hold')]
    x,y=a['full'],b['full']
    return [x['net']>max(10000,y['net'],h['full']['net']),x['vol']<y['vol'],x['dd']>=y['dd'],
            a['loss']<=b['loss'] and a['worst']>=b['worst'],a['median']>max(10000,b['median']),
            all(cases[k]['lw']['full']['net']>10000 for k in CASES if k!='base'),band[0]>0,fc[0]<=fc[1]]
def study(group):
    m=equities(group,load(group));s=signals(m);fc=forecast_audit(m,s)
    count=len(s)-12+int(m.complete)
    assert count==(73 if group=='C' else 48)
    cases={};log={};windows={}
    for mode in CASES:
        cases[mode]={};windows[mode]={}
        for k in ARMS:
            f,l=account(m,s,k,mode)
            if mode=='base':log[k]=l
            a=[account(m,s,k,mode,i)[0] for i in range(count)]
            windows[mode][k]=a
            v=[r['net'] for r in a]
            cases[mode][k]=dict(full=f,loss=sum(x<10000 for x in v),worst=min(v),median=round(median(v),3),
                                when=a[v.index(min(v))]['start'])
    pair=paired(m,log['lw'],log['equal'])
    tests=gate(cases,pair['band'],fc['mae'])
    report=dict(codes=m.codes,count=count,cases=cases,paired=pair,gate=tests,forecast=fc,
                decisions=[[a['day'],m.d[j],a['alpha'],*[round(x,9) for x in a['weights']['lw'][:m.n]]] for j,a in s.items()],
                windows=[[r['start'],r['end'],*[windows['base'][k][i]['net'] for k in ARMS]] for i,r in enumerate(windows['base']['lw'])])
    print(group,tests,pair,fc['mae'])
    for k in ARMS[:-1]:
        a=cases['base'][k];f=a['full'];print(k,*[f[key] for key in ('net','dd','vol','cost')],a['loss'],a['median'])
    return report,windows
if __name__=='__main__':
    report={};logs={}
    for g in GROUPS:report[g],logs[g]=study(g)
    for path,o in [('client/p4-study.js',report),('research/p4-log.json',logs)]:
        f=Path(path);txt=json.dumps(o,separators=(',',':'),allow_nan=False)
        if f.suffix=='.js':txt='const p4Study='+txt+';'
        if f.exists():
            if f.read_text().strip()!=txt:raise ValueError('frozen study differs '+path)
        else:f.write_text(txt+'\n',encoding='utf8')
