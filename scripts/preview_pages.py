"""Preview the exact GitHub Pages export under its repository path."""
import argparse
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit
p=argparse.ArgumentParser();p.add_argument('--port',type=int,default=8766);args=p.parse_args()
root=Path(__file__).resolve().parents[1]/'frontend'/'pages-dist'
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(root),**kwargs)
 def translate_path(self,path):
  path=path.removeprefix('/refract')
  return super().translate_path(path)
 def do_GET(self):
  if not urlsplit(self.path).path.startswith('/refract/'):
   self.send_error(404);return
  super().do_GET()
ThreadingHTTPServer(('127.0.0.1',args.port),Handler).serve_forever()
