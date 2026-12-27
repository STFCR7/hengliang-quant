"""Frozen B2, paired walk-forward. No network or order path."""
import json, hashlib, math
from pathlib import Path
from datetime import datetime, timezone, timedelta
import numpy as np
import sklearn
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
import blind as b

PROTOCOL='b50e5f366a66d381e81f69da06853246f3b67dfc'
DATES=b.dates
END=len(DATES)-1
def dump(v):
    return json.dumps(v,separators=(',',':'),allow_nan=False)
def design(raw):
    ds=[r[0] for r in raw['rows']]
    if ds!=sorted(set(ds)) or ds!=DATES[:len(ds)]:raise ValueError('dates')
    for day,i,amt,pay,reg in raw['events']:
        if not reg<day<=pay or day not in ds or ds[ds.index(day)-1]!=reg: raise ValueError('dividend date')
    prices=[b.series(raw,i) for i in range(2)]
    x=np.full((len(ds),2,8),np.nan)
    y=np.full((len(ds),2),np.nan)
    for t in sorted(set(range(60,len(ds),5))|{len(ds)-1}):
        pair=np.array([b.features(p[t-60:t+1]) for p in prices])
        x[t]=np.column_stack((pair,(pair-pair[::-1])[:,:2]))
        if t+5<len(ds):y[t]=[b.target(p,t) for p in prices]
    return x,y
def predict(data,t):
    x,y=data
    ids=list(range(60,t-9,5))
    b.guard(ids,t)
    train=x[ids].reshape(-1,8)
    scale=StandardScaler().fit(train)
    clf=LogisticRegression(C=.01,solver='lbfgs',max_iter=1000)
    clf.fit(scale.transform(train).clip(-3,3),y[ids].ravel())
    assert clf.n_iter_[0]<1000
    z=scale.transform(x[t])
    base=y[ids].mean(axis=0)
    fallback=np.abs(z).max(axis=1)>4
    prob=np.where(fallback,base,(base+clf.predict_proba(z.clip(-3,3))[:,1])/2)
    fit=dict(mean=scale.mean_.tolist(),std=scale.scale_.tolist(),coef=clf.coef_[0].tolist(),
             bias=clf.intercept_.item(),perFund=len(ids),through=DATES[ids[-1]+5])
    return [dict(p=b.d(prob[i]),base=b.d(base[i]),fallback=bool(fallback[i])) for i in range(2)],fit
def scores(rows):
    p,h,old,y=np.array([[v[k] for k in ('p','base','b1','y')] for v in rows]).T
    loss=lambda v:b.d(np.mean((v-y)**2))
    hit=lambda v:b.d(np.mean((v>=.5)==y))
    return dict(n=len(rows),model=loss(p),base=loss(h),old=loss(old),hit=hit(p),baseHit=hit(h),
                oldHit=hit(old),down=b.d(y.mean()),fallback=sum(v['fallback'] for v in rows))
def report(rows):
    diff=np.array([(v['base']-v['y'])**2-(v['p']-v['y'])**2 for v in rows])
    n=len(diff)
    idx=(np.random.default_rng(20261227).integers(n,size=(5000,(n+9)//10,1))+np.arange(10))%n
    band=list(map(b.d,np.quantile(diff[idx.reshape(5000,-1)[:,:n]].mean(axis=1),[.025,.975])))
    parts=[scores([v for v in rows if lo<=int(v['day'][:4])<=hi]) for lo,hi in [(2016,2019),(2020,2022),(2023,2026)]]
    s=scores(rows)
    tests=[s['model']<s['base'],s['model']<.25,s['model']<s['old'],band[0]>0,all(a['model']<a['base'] for a in parts)]
    return dict(total=s,parts=parts,band=band,tests=tests)
def run():
    data=design(b.raw)
    old=json.loads(Path('client/blind-study.js').read_text(encoding='utf8').split('=',1)[1].strip().rstrip(';'))['reports']
    ledger=[[],[]]
    for t in range(60,END-4,5):
        if DATES[t]<'2016':continue
        pred,fit=predict(data,t)
        for i in range(2):
            r=old[i]['rows'][len(ledger[i])]
            y=int(data[1][t,i])
            assert (r[0],r[1],r[2],r[-1])==(DATES[t],DATES[t+5],fit['through'],y)
            ledger[i].append(dict(day=r[0],end=r[1],through=r[2],**pred[i],b1=r[4],y=y))
    reports=list(map(report,ledger))
    for i,r in enumerate(reports):
        assert r['total']['old']==old[i]['all']['score'] and r['total']['n']==len(old[i]['rows'])
        print(i,r['total'],r['band'],r['tests'])
    initial,fit=predict(data,END)
    output=Path('research/b2-fit.json')
    now=datetime.now(timezone(timedelta(hours=8)))
    issued=json.loads(output.read_text())['issued'] if output.exists() else int(now.timestamp()*1000)
    assert DATES[END]=='2026-12-25' and 0<=issued<=int(now.timestamp()*1000)
    assert '2026-12-27'<=datetime.fromtimestamp(issued/1000,now.tzinfo).isoformat()<'2026-12-28T09:15'
    hashfile=lambda name:hashlib.sha256(Path(name).read_bytes().replace(b'\r\n',b'\n')).hexdigest()
    seed=dict(protocol=PROTOCOL,day=DATES[END],until='2027-01-04',issued=issued,initial=initial,
              fit=fit,sklearn=sklearn.__version__,data=hashfile('research/cn.json'),rule=hashfile('research/B2.md'))
    print(initial,fit['through'],issued)
    for file,text in [(output,dump(seed)),(Path('research/b2-log.json'),dump(ledger)),
                      (Path('client/b2-study.js'),'const b2Study='+dump(dict(seed=seed,reports=reports))+';')]:
        if file.exists():
            if file.read_text().strip()!=text:raise ValueError(f'locked artifact changed: {file}')
        else:file.write_text(text+'\n',encoding='utf8')
if __name__=='__main__':run()
