"""Independent cash and equity reconciliation, not a second strategy selector."""
import json, math
from collections import defaultdict
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP, ROUND_CEILING, ROUND_FLOOR
read=lambda p:json.loads(Path(p).read_text(),parse_float=D)
h=read('research/market.json')
output=read('client/paths.json')
book=output['daily']
assert len(book)==1635 and len(output['out'])==1212
def cents(v):return D(v).quantize(D('.01'),rounding=ROUND_HALF_UP)
for plan,trades in enumerate(output['trades']):
    bydate=defaultdict(list)
    for x in trades:bydate[x[1]].append(x)
    q=[0]*5
    cash=D(10000)
    due=defaultdict(int)
    idx=0
    for j,(d,o,c,_) in enumerate(h['rows']):
        if d<book[0][0]:continue
        if d in h['splits']:
            i,f=h['splits'][d];q[i]=math.ceil(q[i]*f)
        for ex,i,x,pay,reg in h['events']:
            if d==ex:due[pay]+=cents(q[i]*x)
        for prev,day,code,n,px,fee,balance in bydate[d]:
            k=h['codes'].index(code)
            assert h['rows'][j-1][0]==prev and n!=0
            if plan==1:assert d[:7]!=prev[:7]
            if n>0: assert n%100==0 and q[k]==0
            else: assert n==-q[k]
            mult=2 if plan==4 else 1
            rate=mult*D('.0001')
            assumed=(o[k]*(1+(rate if n>0 else -rate))).quantize(D('.001'),rounding=ROUND_CEILING if n>0 else ROUND_FLOOR)
            assert assumed==px
            assert cents(max(5*mult,abs(n)*px*rate*5))==fee
            cash=cents(cash-n*px-fee)
            assert cash==balance and cash>=0
            q[k]+=n
        cash+=due.pop(d,0)
        value=cents(cash+sum(a*b for a,b in zip(q,c))+sum(due.values()))
        assert book[idx][0]==d and value==book[idx][plan+1],(d,plan,value)
        idx+=1
    assert idx==len(book)
print('PASS independent Decimal reconciliation of 8175 daily balances, split quantities, fees and slippage')

