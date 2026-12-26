"""Rebuild the research snapshot from Tencent historical responses. Never fetch live account data."""
import json, sys, urllib.request, pathlib
codes = ['sh510350','sh510500','sh515300','sz159934','sh511260']
def series(code,adj):
    url='https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param='+code+',day,,,640,'+('qfq' if adj else '')
    path=pathlib.Path(sys.argv[1])/('market-'+code+('adj' if adj else 'raw'))
    if not path.exists():path.write_bytes(urllib.request.urlopen(url,timeout=14).read())
    f=json.loads(path.read_bytes())['data'][code]
    return [x for x in f['qfqday' if adj and 'qfqday' in f else 'day'] if '2025-09-22'<=x[0]<='2026-12-25']
raw=[series(k,False) for k in codes]
adj=[series(k,True) for k in codes]
dates=[x[0] for x in raw[0]]
assert len(dates)==305 and all([x[0] for x in s]==dates for s in raw+adj)
rows=[[d,*[[float(s[i][j]) for s in m] for m,j in [(raw,1),(raw,2),(adj,2)]]] for i,d in enumerate(dates)]
assert rows[-1][2]==rows[-1][3]==[4.197,6.365,1.371,7.738,134.652]
pathlib.Path('client/history.js').write_text('const dailyHistory='+json.dumps(rows,separators=(',',':'))+';\n')

