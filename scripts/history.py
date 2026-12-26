"""Rebuild research/market.json, never change V7 inputs. Usage: python3 scripts/history.py CACHE_DIR"""
from pathlib import Path
from decimal import Decimal
import sys, json, re, urllib.request
CODES=['sh510350','sh510500','sh515300','sz159934','sh511260']
CACHE=Path(sys.argv[1])
CACHE.mkdir(exist_ok=True,parents=True)
BASE='https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param='
cutoff='2026-12-25'
def load(filename,url):
 p=CACHE/filename
 if not p.is_file():
  data=urllib.request.urlopen(url, timeout=22).read()
  if not data:raise ValueError(url)
  p.write_bytes(data)
 return p.read_bytes()
def series(c):
 out={}
 for tag,adjusted,dates in [('old','olda','2019-12-01,2022-01-31'),('part','parta','2022-01-01,2024-05-31'),('raw','adj',',')]:
  pair=[]
  for suffix,mode in [(tag,''),(adjusted,'qfq')]:
   data=json.loads(load('market-'+c+suffix,BASE+c+',day,'+dates+',640,'+mode))['data'][c]
   pair.append(data[mode+'day'])
  assert len(pair[0])==len(pair[1])
  overlap=0
  for a,b in zip(*pair):
   d=a[0]
   if d>cutoff: continue
   assert a[0]==b[0] and float(a[5])>0
   assert 0<float(a[4])<=min(float(a[1]),float(a[2]))<=max(float(a[1]),float(a[2]))<=float(a[3])
   row=[float(a[1]),float(a[2]),float(b[2])]
   if d in out:
    assert out[d]==row,(c,d)
    overlap+=1
   out[d]=row
  assert overlap>0 or tag=='old'
 return out
data=[series(c) for c in CODES]
days=sorted(data[0])
assert len(days)==1715 and all(sorted(a)==days for a in data)
assert days[0]=='2019-12-02' and days[-1]==cutoff
rows=[[d,*[[s[d][j] for s in data] for j in range(3)]] for d in days]
frozen=json.loads(Path('client/history.js').read_text().strip().split('=',1)[1][:-1])
assert rows[-len(frozen):]==frozen
events=[]
for i,c in enumerate(CODES):
 raw=load('dist-'+c[2:],'https://fundf10.eastmoney.com/fhsp_'+c[2:]+'.html').decode('utf-8')
 for tr in re.findall(r'<tr.*?>(.*?)</tr>',raw,re.S):
  if '派现金' not in tr:continue
  reg,ex,pay=re.findall(r'\d{4}-\d\d-\d\d',tr)
  if ex<days[0] or ex>cutoff:continue
  amount=float(Decimal(re.search('每10份派现金([0-9.]+)元',tr)[1])/10)
  assert reg in days and pay in days and ex in days and reg<=ex<=pay
  assert i==4 or reg==days[days.index(ex)-1]
  events.append([ex,i,amount,pay,reg])
assert len(events)==20
events.sort()
splits={'2022-08-29':[1,1.14539],'2025-09-22':[3,0.948126035]}
for i,s in enumerate(data):
 for j,d in enumerate(days[1:],1):
  before=s[days[j-1]];after=s[d]
  if d in splits and splits[d][0]==i:continue
  factor=next((v for ex,(idx,v) in splits.items() if ex>d and idx==i),1)
  dividend=sum(v for ex,idx,v,pay,reg in events if idx==i and ex==d)
  gap=(after[2]-before[2])*factor-(after[1]-before[1]+dividend)
  assert abs(gap)<.0013,(i,d,gap)
Path('research').mkdir(exist_ok=True)
Path('research/market.json').write_text(json.dumps(dict(codes=CODES,events=events,splits=splits,rows=rows),separators=(',',':'))+'\n')
print(len(days),'aligned days',len(events),'distribution events, 2 share changes. 305 rows match V7.')

