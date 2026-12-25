"""Run from the project root after npm test. No external requests."""
import os,subprocess
from playwright.sync_api import sync_playwright
origin='http://127.0.0.1:4771'
proc=subprocess.Popen(['node','server.mjs'],env=dict(PATH=os.environ['PATH'],DB_PATH=':memory:',PORT='4771'))
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  t=b.new_page()
  errors=[]
  t.on('pageerror',lambda e:errors.append(str(e)))
  t.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
  for path in ['/','/cars-for-sale','/car-hire','/contact','/services','/roadside','/marveldriveautomart','/privacy','/spare-parts','/importation','/marketplace#0','/marketplace#orders','/admin','/marketplace']:
   t.goto(origin+path)
   t.wait_for_load_state('networkidle')
   t.evaluate("Array.from(document.images).forEach(i=>i.loading='eager')")
   t.evaluate("Promise.all(Array.from(document.images).map(i=>i.decode()))")
   assert t.evaluate("Array.from(document.images).every(i=>i.complete && i.naturalWidth>0)"),path
   for w in [320,375,390,414,768,1024,1440]:
    t.set_viewport_size(dict(width=w,height=850))
    t.wait_for_timeout(60)
    x=t.evaluate('document.documentElement.scrollWidth')
    assert x<=w,(path,w,x)
   assert not errors,(path,errors)
   print(path,'passed',flush=True)
  b.close()
finally:
 proc.terminate()
 proc.wait()
