"""Independent monthly portfolio reconstruction, using only Python standard library."""
import json, math, statistics as st, subprocess
from pathlib import Path
funds=json.loads(Path('client/data.js').read_text().split(';')[0].split('=',1)[1])
returns=[[x/100 for x in f['values']] for f in funds]
def weights(t,method,window=6):
    x=[a[t-window-1:t-1] for a in returns]
    gain=[math.prod(1+y for y in a)-1 for a in x]
    inverse=[1/max(st.stdev(a),.005) for a in x]
    a,b=0,1
    for j in range(65):
        m=(a+b)/2
        if sum(min(.4,m*i) for i in inverse)>1:b=m
        else:a=m
    low=[min(.4,a*i) for i in inverse]
    best=sorted(range(5),key=lambda i:-gain[i])[:2]
    trend=[.5 if i in best and gain[i]>0 else 0 for i in range(5)]
    return [[(.2+v+u)/3 for v,u in zip(low,trend)],[1,0,0,0,0],[.2]*5,low,trend,[0,0,1,0,0]][method]
def sim(method,start=12,step=3,window=6):
    qty=[0]*5
    price=[1]*5
    cash=peak=10000
    out=[]
    for t in range(start,len(returns[0])):
        charge=0
        if t==start or t%step==0:
            values=[q*p for q,p in zip(qty,price)]
            nav=sum(values)+cash
            w=weights(t,method,window)
            trades=[abs(nav*f-v) for f,v in zip(w,values)]
            charge=sum(max(5,.0005*v) for v in trades if v>1e-7)
            qty=[f*(nav-charge)/p for f,p in zip(w,price)]
            cash=(1-sum(w))*(nav-charge)
        price=[p*(1+r[t]) for p,r in zip(price,returns)]
        v=sum(q*p for q,p in zip(qty,price))+cash
        peak=max(peak,v)
        out.append([v,v/peak-1,charge])
    return out
js=Path('client/data.js').read_text()+Path('client/engine.js').read_text()+"""
for(let k=0;k<6;k++)for(let m of [3,6,9])for(let s of [1,3,6])for(let t of [12,48]){
 const rows=run(base,{...defaults,months:m,step:s},k,t).rows;
 console.log(JSON.stringify([k,m,s,t,rows.map(r=>[r.p,r.d,r.cost])]));
}"""
paths=months=0
for row in subprocess.check_output(['node'],input=js,text=True).splitlines():
    k,m,s,t,jsrows=json.loads(row)
    pyrows=sim(k,t,s,m)
    assert len(pyrows)==len(jsrows)
    for i,(a,b) in enumerate(zip(jsrows,pyrows)):
        assert max(abs(z-y) for z,y in zip(a,b))<1e-6,(k,m,s,t,i,a,b)
        months+=1
    paths+=1
print(f'{paths} paths, {months} monthly balance, drawdown and cost triples matched')
