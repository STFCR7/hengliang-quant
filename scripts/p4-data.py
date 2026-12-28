"""Build the fixed historical D panel only from the cached inputs. Never fetch live prices here."""
import hashlib,json,re,sys
from pathlib import Path
from decimal import Decimal as D
root=Path(sys.argv[1])
sources=json.loads((root/'sources.json').read_text())
def read(key):
    data=(root/key).read_bytes()
    if hashlib.sha256(data).hexdigest()!=sources[key]['sha256']:raise ValueError(key)
    return data
codes=['sh512800','sh512660','sh512690']
calendar=[a[0] for a in json.loads(Path('research/cn.json').read_text())['rows'] if a[0]>='2021-01-01']
days=calendar[calendar.index('2022-01-04')-121:]
assert days[0]=='2021-07-07' and days[-1]=='2026-12-25'
panels=[];issues={}
for code in codes:
    bars={};adj={}
    for year in (2021,2023,2025):
        for suffix,out in [('',bars),('qfq',adj)]:
            data=json.loads(read(f'{code}-{year}{suffix}'))['data'][code]
            if suffix and 'qfqday' not in data:assert code=='sh512660'
            rows=data.get(suffix+'day',data.get('day'))
            assert rows and [a[0] for a in rows]==sorted(set(a[0] for a in rows))
            for d,op,cl,hi,lo,vol,*rest in rows:
                if d not in days:continue
                assert 0<D(lo)<=min(D(op),D(cl))<=max(D(op),D(cl))<=D(hi) and D(vol)>0
                pair=(D(op),D(cl))
                if d in out:assert out[d]==pair
                out[d]=pair
    sina={}
    for v in json.loads(read(code+'-sina')):
        d=v['day']
        if d not in days:continue
        assert d not in sina and D(v['volume'])>0
        sina[d]=(D(v['open']),D(v['close']))
    assert sorted(sina)==sorted(bars)==sorted(adj)==days and bars==sina,code
    for day,(op,cl) in bars.items():
        close=cl
        if code=='sh512800' and day<'2025-07-07':close=cl/2
        if code=='sh512690' and day<'2021-12-31':close=cl-D('.35')
        assert abs(adj[day][1]-close)<=D('.00051'),(day,code)
    html=read(code+'-div').decode()
    info=[re.sub(r'\s+',' ',re.sub('<[^>]+>',' ',line)).strip() for line in re.findall('<tr.*?>(.*?)</tr>',html,re.S)
          if '派现金' in line or '份额分拆' in line]
    issues[code]=info
    panels.append(bars)
assert issues=={'sh512800':['2025年 2025-07-04 份额分拆 1:2.0000'],'sh512660':[],
       'sh512690':['2021年 2021-12-30 2021-12-31 每10份派现金3.5000元 2022-01-06','2021年 2021-05-14 份额分拆 1:2.0000']},issues
# The bank ETF split changed the traded unit on the ex-date, not the registration date.
obj=dict(codes=codes,events=[['2021-12-31',2,.35,'2022-01-06','2021-12-30']],
         splits={'2025-07-07':[0,2]},rows=[[day,*[[float(x[day][k]) for x in panels] for k in [0,1]]] for day in days])
audit=dict(raw=sources,days=len(days),records=len(days)*3,required_start=days[0],last=days[-1],issues=issues,
    outside='512690 missing 2021-05-14 before 121 required closing observations. No fill.',
    bank='https://static.cninfo.com.cn/finalpage/2025-07-01/1224043454.PDF',
    splitResult='https://www.sse.com.cn/disclosure/fund/announcement/c/new/2025-07-07/512800_20250707_PJ9L.pdf',
    distribution='https://fundf10.eastmoney.com/fhsp_512690.html')
for path,o in [('research/p4-data.json',obj),('research/p4-sources.json',audit)]:
    f=Path(path);txt=json.dumps(o,ensure_ascii=False,separators=(',',':'))
    if f.exists():assert f.read_text(encoding='utf8').strip()==txt
    else:f.write_text(txt+'\n',encoding='utf8')
print('PASS dual open and close',len(days),len(days)*3,'prices and actions')
