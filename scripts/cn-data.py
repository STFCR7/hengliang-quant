"""2026-12-27. Public ETF history only. Run from repo root. No credentials."""
from pathlib import Path
import sys,json,urllib.request,re,concurrent.futures,time
from decimal import Decimal
root=Path(sys.argv[1]);root.mkdir(parents=True,exist_ok=True)
codes=['sh510300','sh510050']
spans=[(str(y)+'-01-01',str(y+2)+'-01-31' if y<2025 else '2026-12-25') for y in range(2013,2026,2)]
def get(pair):
 name,url=pair
 p=root/name
 if p.exists():return
 for attempt in range(3):
  try:
   b=urllib.request.urlopen(url,timeout=28).read()
   if 'div' not in name:assert json.loads(b) if name.startswith('sina') else json.loads(b)['data'][name[:8]]
   else:assert name[2:8] in b.decode()
   p.write_bytes(b);return
  except Exception as e:
   if attempt==2:print(name,str(e),flush=True);return
   time.sleep(2)
jobs=[]
for c in codes:
 for a,b in spans:
  for mode in ['','qfq']:
   jobs.append((c+a+mode,'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param='+c+',day,'+a+','+b+',640,'+mode))
 jobs.append((c+'div','https://fundf10.eastmoney.com/fhsp_'+c[2:]+'.html'))
with concurrent.futures.ThreadPoolExecutor(5) as pool:list(pool.map(get,jobs))
print(len(jobs),'requested',len(list(root.glob('sh*'))),'cached')

data=[];events=[];audit={};alt=[]
for i,c in enumerate(codes):
 bars={}
 for start,end in spans:
  raw,adj=[json.loads((root/(c+start+key)).read_bytes())['data'][c][key+'day'] for key in ['','qfq']]
  assert len(raw)==len(adj)
  if bars:assert raw[0][0] in bars
  for a,b in zip(raw,adj):
   assert a[0]==b[0] and float(a[5])>0 and 0<float(a[4])<=min(float(a[1]),float(a[2]))<=max(float(a[1]),float(a[2]))<=float(a[3])
   row=[float(a[1]),float(a[2]),float(b[2])]
   if a[0] in bars:assert bars[a[0]]==row
   bars[a[0]]=row
 html=(root/(c+'div')).read_text()
 for tr in re.findall('<tr.*?>(.*?)</tr>',html,re.S):
  if '派现金' not in tr:continue
  reg,ex,pay=re.findall(r'\d{4}-\d\d-\d\d',tr)
  if not '2013-01-01'<=ex<='2026-12-25':continue
  amount=float(Decimal(re.search('每10份派现金([0-9.]+)元',tr)[1])/10)
  events.append([ex,i,amount,pay,reg])
 key='sina'+c[-3:]
 get((key,'https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData?symbol='+c+'&scale=240&ma=no&datalen=4000'))
 sina={a['day']:[float(a['open']),float(a['close'])] for a in json.loads((root/key).read_bytes()) if '2013-01-01'<=a['day']<='2026-12-25'}
 diffs=[(d,bars[d][:2],sina[d]) for d in bars if d in sina and bars[d][:2]!=sina[d]]
 missing=sorted(set(sina)^set(bars))
 bad=[(d,round(v[1]-v[2]-sum(amt for ex,k,amt,pay,reg in events if k==i and d<ex),5)) for d,v in bars.items() if abs(v[1]-v[2]-sum(amt for ex,k,amt,pay,reg in events if k==i and d<ex))>.0011]
 print(c,len(bars),len(sina),sum(e[1]==i for e in events),'diff',len(diffs),diffs[:3],'dates',missing[:6],'adj',len(bad),bad[:2],bad[-2:])
 audit[c]=[len(diffs),len(missing),len(bad)]
 assert all(x[0]==y[0] and abs(x[1]-y[1])<.00501 and d<"2019" for d,x,y in diffs)
 alt.extend([[d,i,x[1],y[1]] for d,x,y in diffs])
 data.append(bars)
assert list(audit.values())==[[5,0,0],[8,0,0]],audit
days=sorted(data[0])
assert days==sorted(data[1]) and days[0]=='2013-01-04' and days[-1]=='2026-12-25'
assert all(days[days.index(ex)-1]==reg and pay in days and reg<ex<=pay for ex,i,v,pay,reg in events)
rows=[[d,*[[x[d][k] for x in data] for k in range(3)]] for d in days]
Path('research/cn.json').write_text(json.dumps(dict(sina=alt,codes=codes,events=sorted(events),splits={},rows=rows),separators=(',',':'))+'\n')
