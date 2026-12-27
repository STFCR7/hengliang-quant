"""Capture a public title list; no retroactive availability claims."""
from datetime import datetime,timezone,timedelta
from pathlib import Path
from urllib.request import Request,urlopen
import json,re
out={}
for c in ('510300','510050'):
 url='https://api.fund.eastmoney.com/f10/JJGG?fundcode='+c+'&pageIndex=1&pageSize=10&type=0'
 data=json.loads(urlopen(Request(url,headers={'Referer':'https://fund.eastmoney.com/'}),timeout=24).read())
 now=datetime.now(timezone(timedelta(hours=8)))
 rows=[]
 for a in data['Data']:
  d=a['PUBLISHDATEDesc']
  if d>str(now.date()):continue
  assert a['FUNDCODE']==c and re.fullmatch('AN[0-9]{12,24}',a['ID']) and 0<len(a['TITLE'])<300
  rows.append([d,a['ID'],a['TITLE']])
 assert len(rows)>0 and len(set(r[1] for r in rows))==len(rows)
 print(now,c,len(rows),rows[0],rows[-1][:2])
 out[c]={'seen':int(now.timestamp()*1000),'rows':rows}
p=Path('research/bulletins-20261227.json')
assert not p.exists() and str(now.date())=='2026-12-27'
p.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
