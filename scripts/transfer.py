"""Fetch independent instruments, no fitting. Run from repo root with a cache directory."""
import sys,json,re,urllib.request
from decimal import Decimal
from pathlib import Path
cache=Path(sys.argv[1]);cache.mkdir(parents=True,exist_ok=True)
codes=['sh510050','sz159915','sh512880','sh518880']
days=[x[0] for x in json.load(open('research/market.json'))['rows'] if x[0]>='2021-02-09']
def read(key,url):
 p=cache/key
 if not p.exists():p.write_bytes(urllib.request.urlopen(url,timeout=25).read())
 return p.read_bytes()
series=[];events=[]
for i,c in enumerate(codes):
 data={}
 for key,span in [('A','2019-12-01,2022-01-31'),('B','2022-01-01,2024-05-31'),('C','2024-05-01,2026-12-25')]:
  pair=[]
  for suffix,mode in [('', ''),('a','qfq')]:
   url='https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param='+c+',day,'+span+',640,'+mode
   block=json.loads(read(c+key+suffix,url))['data'][c]
   if mode and 'qfqday' not in block: assert c=='sh512880'
   pair.append(block.get('qfqday') if mode and 'qfqday' in block else block['day'])
  assert len(pair[0])==len(pair[1])
  for r,s in zip(*pair):
   d=r[0]
   if d<days[0]:continue
   assert d==s[0] and float(r[5])>0
   a,b,p=float(r[1]),float(r[2]),float(s[2])
   assert 0<float(r[4])<=min(a,b)<=max(a,b)<=float(r[3])
   if d in data:assert data[d]==[a,b,p]
   data[d]=[a,b,p]
 assert sorted(data)==days
 html=read(c+'div','https://fundf10.eastmoney.com/fhsp_'+c[2:]+'.html').decode()
 assert c[2:] in html
 for row in re.findall('<tr.*?>(.*?)</tr>',html,re.S):
  if '派现金' not in row:continue
  reg,ex,pay=re.findall(r'\d{4}-\d\d-\d\d',row)
  if not days[0]<=ex<=days[-1]:continue
  amount=float(Decimal(re.search('每10份派现金([0-9.]+)元',row)[1])/10)
  assert days[days.index(ex)-1]==reg and pay in days
  events.append([ex,i,amount,pay,reg])
 for d in days:
  adjustment=sum(v for e,k,v,_,_ in events if d<e and k==i)
  assert abs(data[d][1]-adjustment-data[d][2])<.0011,(d,i)
 series.append(data)
assert len(events)==6
rows=[[d,*[[x[d][j] for x in series] for j in range(3)]] for d in days]
Path('research/transfer.json').write_text(json.dumps(dict(codes=codes,events=sorted(events),splits={},rows=rows),separators=(',',':'))+'\n')
print(len(days),'dates',len(events),'dividends')

