"""Independent checks of labels, first forecast and strict temporal isolation."""
import copy,json,math
from pathlib import Path
import b2 as model
b=model.b
raw=b.raw
log=json.loads(Path('research/b2-log.json').read_text())
seed=json.loads(Path('research/b2-fit.json').read_text())
data=model.design(raw)
for i,rows in enumerate(log):
    div={d:a for d,k,a,*rest in raw['events'] if k==i}
    assert len(rows)==532
    labels=[]
    for v in rows:
        t=b.dates.index(v['day'])
        assert b.dates[t+5]==v['end'] and b.dates.index(v['through'])<=t-5
        def label(k):
            growth=math.prod((raw['rows'][j][2][i]+div.get(b.dates[j],0))/raw['rows'][j-1][2][i] for j in range(k+1,k+6))
            return int(growth<1-1e-10)
        assert v['y']==label(t)
        if not labels:labels=[label(j) for j in range(60,t-9,5)]
        assert abs(sum(labels)/len(labels)-v['base'])<1e-9
        labels.append(label(t-5))
        if v['fallback']:assert v['p']==v['base']
    assert all(u['end']==v['day'] for u,v in zip(rows,rows[1:]))
    fit=seed['fit']
    z=[(x-m)/s for x,m,s in zip(data[0][-1,i],fit['mean'],fit['std'])]
    y=fit['bias']+sum(w*max(-3,min(3,v)) for w,v in zip(fit['coef'],z))
    f=seed['initial'][i]
    pred=f['base'] if max(map(abs,z))>4 else (f['base']+1/(1+math.exp(-y)))/2
    assert abs(pred-f['p'])<1e-9
for r in log[0][::50]:
    t=b.dates.index(r['day'])
    before=model.predict(data,t)
    section=copy.deepcopy(raw)
    section['rows']=section['rows'][:t+1]
    section['events']=[e for e in section['events'] if e[0]<=r['day']]
    assert model.predict(model.design(section),t)==before
    changed=copy.deepcopy(raw)
    for j,row in enumerate(changed['rows'][t+1:]):
        row[2]=[p*(.5 if (j+i)%2 else 2) for i,p in enumerate(row[2])]
    assert model.predict(model.design(changed),t)==before
    poisoned=tuple(x.copy() for x in data)
    poisoned[1][t-9:]=float('nan')
    assert model.predict(poisoned,t)==before
bad=copy.deepcopy(raw)
bad['rows'].insert(10,bad['rows'][10])
try:model.design(bad)
except ValueError:pass
else:raise AssertionError('duplicate accepted')
print('PASS B2 1064 labels, baselines, non-overlap, duplicate rejection, first pair and 11 truncation/shock/embargo checks')
