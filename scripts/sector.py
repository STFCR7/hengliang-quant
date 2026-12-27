"""2026-12-27. Public ETF history only. Run from repo root. No credentials."""
from pathlib import Path
import sys,json,urllib.request,re,concurrent.futures,time
from decimal import Decimal
root=Path(sys.argv[1]);root.mkdir(parents=True,exist_ok=True)
codes=['sz159928','sh512010']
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
 jobs.append(('sina'+c,'https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData?symbol='+c+'&scale=240&ma=no&datalen=4000'))
 for a,b in spans:
  for mode in ['','qfq']:
   jobs.append((c+a+mode,'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param='+c+',day,'+a+','+b+',640,'+mode))
 jobs.append((c+'div','https://fundf10.eastmoney.com/fhsp_'+c[2:]+'.html'))
with concurrent.futures.ThreadPoolExecutor(5) as pool:list(pool.map(get,jobs))
print(len(jobs),'requested',len(list(root.iterdir())),'cached')


calendar=[x[0] for x in json.loads(Path('research/cn.json').read_text())['rows']]
out=[]
for c in codes:
 bars={}
 for start,end in spans:
  a,b=[json.loads((root/(c+start+key)).read_bytes())['data'][c][key+'day'] for key in ['','qfq']]
  assert len(a)==len(b)
  if bars:assert a[0][0] in bars
  for r,w in zip(a,b):
   d=r[0];lo,hi=float(r[4]),float(r[3]);op,cl=float(r[1]),float(r[2])
   assert d==w[0] and 0<lo<=min(op,cl)<=max(op,cl)<=hi and float(r[5])>0,(c,d)
   assert abs(cl/(4 if d<='2021-06-24' else 1)-float(w[2]))<=.00051,(c,d,cl,w[2])
   if d in bars:assert bars[d]==[op,cl]
   bars[d]=[op,cl]
 html=(root/(c+'div')).read_text()
 assert '派现金' not in html and '1:4.0000' in html
 sina={r['day']:[float(r['open']),float(r['close'])] for r in json.loads((root/('sina'+c)).read_bytes()) if r['day']<='2026-12-25'}
 assert all(k in calendar for k in bars)
 first=1+max([-1]+[j for j,d in enumerate(calendar) if d not in bars or d not in sina or bars[d]!=sina[d]])
 dates=calendar[first:]
 assert dates[0]==('2013-09-16' if c=='sz159928' else '2021-06-28')
 out.append(dict(code=c,split='2021-06-25' if c=='sz159928' else None,rows=[[d,*bars[d]] for d in dates]))
 print(c,dates[0],dates[-1],len(dates),'matched')
Path('research/sector.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
