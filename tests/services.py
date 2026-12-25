import subprocess, os
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
url='http://127.0.0.1:4794'
proc=subprocess.Popen(['node','server.mjs'],env=dict(PATH=os.environ['PATH'],PORT='4794',DB_PATH=':memory:'))
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  t=b.new_page(geolocation={'latitude':-1.28,'longitude':36.82},permissions=['geolocation'])
  t.set_default_timeout(5000)
  errors=[]
  t.on('pageerror',lambda e:errors.append(str(e)))
  t.goto(url+'/marketplace?services')
  grid=t.locator('.serviceGrid')
  grid.wait_for()
  assert grid.locator('article').count()==12
  for w in [1440,390,320]:
   t.set_viewport_size(dict(width=w,height=850))
   assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
   grid.evaluate('g=>Promise.all([...g.querySelectorAll("img")].map(i=>{i.loading="eager";return i.decode()}))')
   if w!=320:grid.screenshot(path='/tmp/grid'+str(w)+'.png')
  grid.locator('article').nth(1).click(position={'x':85,'y':60})
  t.locator('[name=service]').select_option(index=1)
  t.fill('[name=area]','Nairobi')
  assert t.locator('[name=appointment]').is_visible()
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
  t.goto(url+'/roadside')
  t.select_option('#road-choice',label='Thika Road')
  t.click('#use-pin')
  t.wait_for_selector('#share-road[href*="maps.google"]')
  assert 'Thika Road' in unquote(t.get_attribute('#share-road','href'))
  t.click('#use-pin')
  assert 'maps.google' not in t.get_attribute('#share-road','href')
  assert not errors,errors
  print('Service directory, mobile requests and roadside pin checks passed')
  b.close()
finally:
 proc.terminate()
 proc.wait()
