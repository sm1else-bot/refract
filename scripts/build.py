"""Native local / Railway build. Runs only repository-owned build commands."""
import os
from pathlib import Path
import shutil
import subprocess

ROOT=Path(__file__).resolve().parents[1]
npm=shutil.which('npm.cmd' if os.name=='nt' else 'npm')
if not npm:
    raise SystemExit('Node.js / npm is required to compile the frontend.')
for args in [('ci',),('run','check'),('run','build')]:
    subprocess.run([npm,*args],cwd=ROOT/'frontend',check=True)
