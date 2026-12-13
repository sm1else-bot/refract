"""Unified app server. No Docker, no Node.js runtime, no frontend proxy."""
import os
import sys
from pathlib import Path
import uvicorn

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'backend'))
os.chdir(ROOT)

if __name__=='__main__':
    host=os.getenv('HOST','0.0.0.0' if os.getenv('ENVIRONMENT')=='production' else '127.0.0.1')
    uvicorn.run('app.main:app',host=host,port=int(os.getenv('PORT','8000')),workers=1,proxy_headers=False)
