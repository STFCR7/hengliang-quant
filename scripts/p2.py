"""P2 fresh starts and estimated exits. Offline, separate from all forward journals."""
from pathlib import Path
import json,statistics
from quarter import Market,cent,execute,charge,pct
from portfolio import make_signals,replay,MODES

ARMS={'p2':'blend','p1':'blend','equal':'equal','hold':'hold','cash':'cash'}
CASES={**MODES,'joint':dict(mult=2,delay=1,no_gold=True),'floor':dict(floor_split=True)}

def schedule(m,signals,arm,start):
    return {j:s for j,s in signals.items() if j>=start and
            (arm!='p2' or j==start or m.d[j][5:7] in ('01','04','07','10'))}

def simulate(m,signals,arm,case,i=None):
    starts=list(signals)
    start=starts[i if i is not None else 0]
    until=starts[i+12] if i is not None else len(m.d)
    dates=schedule(m,signals,arm,start)
    params=CASES[case]
    out,log=replay(m,dates,ARMS[arm],until=until,**params)
    mult=params.get('mult',1)
    end=log['daily'][-1]
    exit_cost=0
    for k,n in enumerate(end[4:]):
        if n:
            close=m.c[until-1,k]
            sale=execute(close,False,mult)
            exit_cost+=cent((close-sale)*n)+charge(n,sale,mult)
    net=cent(out['end']-exit_cost)
    peak=max(10000,max(r[1] for r in log['daily']))
    result=dict(start=m.d[start],end=m.d[until-1],mark=out['end'],exit=cent(exit_cost),
                net=net,cost=cent(out['cost']+exit_cost),fills=out['orders'],
                dd=min(out['dd'],pct(net/peak-1)))
    return result,log

def summarize(rows):
    values=[r['net'] for r in rows]
    worst=min(rows,key=lambda v:v['net'])
    return dict(loss=sum(v<10000 for v in values),median=statistics.median(values),worst=worst['net'],
                when=worst['start'],dd=min(v['dd'] for v in rows))

def gate(cases):
    base=cases['base']
    a,p,e,h=[base[k]['full'] for k in ('p2','p1','equal','hold')]
    x,y,z=[base[k]['fresh'] for k in ('p2','p1','equal')]
    return [a['net']>max(10000,p['net'],e['net'],h['net']),
            a['cost']<p['cost'],a['dd']>=p['dd'],x['loss']<=min(y['loss'],z['loss']),
            x['worst']>=y['worst'],x['median']>max(10000,y['median'],z['median']),
            all(cases[k]['p2']['full']['net']>max(10000,cases[k]['p1']['full']['net']) for k in ('double','late')),
            all(cases[k]['p2']['full']['net']>10000 for k in ('noGold','joint','floor'))]

def run():
    compact=[];history=[]
    for name in ('market','transfer'):
        m=Market(name)
        signals=make_signals(m)
        assert len(signals)==60 and m.d[-1]=='2026-12-25'
        cases={};all_rows={}
        for mode in CASES:
            cases[mode]={};all_rows[mode]={}
            for arm in ARMS:
                full,_=simulate(m,signals,arm,mode)
                rows=[simulate(m,signals,arm,mode,i)[0] for i in range(48)]
                all_rows[mode][arm]=rows
                cases[mode][arm]=dict(full=full,fresh=summarize(rows))
        print(name,gate(cases))
        for arm,t in cases['base'].items():print(arm,t['full']['net'],t['full']['cost'],t['full']['dd'],t['fresh'])
        print([(k,r['p2']['full']['net'],r['p1']['full']['net']) for k,r in cases.items()])
        compact.append(dict(cases=cases,gate=gate(cases),windows=[
            [r['start'],r['end'],*[all_rows['base'][a][i]['net'] for a in ARMS]]
            for i,r in enumerate(all_rows['base']['p2'])]))
        history.append(all_rows)
    for path,obj,js in [('research/p2-log.json',history,False),('client/p2-study.js',compact,True)]:
        v=json.dumps(obj,allow_nan=False,separators=(',',':'))
        if js:v='const p2Study='+v+';'
        f=Path(path)
        if f.exists():
            if f.read_text(encoding='utf8').strip()!=v:raise ValueError('snapshot mismatch '+path)
        else:f.write_text(v+'\n',encoding='utf8')
if __name__=='__main__':run()
