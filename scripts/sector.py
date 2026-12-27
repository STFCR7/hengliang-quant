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

