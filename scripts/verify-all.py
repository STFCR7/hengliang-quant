"""Portable offline test runner. --exact checks machine-sensitive regeneration too."""
import os, sys, subprocess, argparse
from pathlib import Path
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--exact',action='store_true',help='also compare full frozen research snapshots')
args=parser.parse_args()
os.environ.update(OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1',MKL_NUM_THREADS='1',PYTHONUTF8='1',PYTHONIOENCODING='utf-8')
os.environ.pop('PYTHONOPTIMIZE',None)
def run(*cmd):
    print('Running',cmd[-1],flush=True)
    subprocess.run(cmd,cwd=root,check=True)
run('node','scripts/check-web.mjs')
for script in ['verify.py','scripts/check-long.py','scripts/check-blind.py','scripts/check-scenario.py',
               'scripts/check-portfolio.py','scripts/check-b2.py','scripts/check-p2.py',
               'scripts/check-p3.py','scripts/check-p4.py']:
    run(sys.executable,script)
if args.exact:
    for script in ('b2','p2','p3','p4'):
        run(sys.executable,'scripts/'+script+'.py')
print('PASS portable checks'+(' and exact regeneration' if args.exact else ''))
