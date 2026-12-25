import subprocess,os
from playwright.sync_api import sync_playwright
origin='http://127.0.0.1:4821'
s=subprocess.Popen(['node','server.mjs'],env=dict(PATH=os.environ['PATH'],PORT='4821',DB_PATH=':memory:'))
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  t=b.new_page(color_scheme='light')
  t.set_default_timeout(5000)
  errors=[]
  def fixture(r):
   data=r.fetch().json()
   data['items'].insert(0,dict(id='case',g=11,info='Accessories · New',name='Car key case',city='Nairobi',price=2500,stock=10))
   r.fulfill(json=data)
  t.route('**/api',fixture)
  t.on('pageerror',lambda e:errors.append(str(e)))
  for i,path in enumerate(['/','/marketplace','/cars-for-sale','/marketplace#listing/source-vezel','/contact','/admin','/services','/marketplace#orders']):
   t.goto(origin+path)
   toggle=t.locator('#appearance')
   toggle.wait_for()
   if path=='/marketplace':
    shelf=t.locator('.categoryShelf').filter(has_text='Car key case')
    assert shelf.locator('h2').inner_text()=='Spare Parts'
    assert 'Accessories' in shelf.inner_text()
   if i==0:
    assert t.locator('html').get_attribute('data-theme')=='light'
    t.emulate_media(color_scheme='dark')
    assert toggle.get_attribute('title')=='Switch to light mode' or t.wait_for_selector('[data-theme=dark]')
    toggle.click()
   for mode in ['light','dark']:
    assert t.locator('html').get_attribute('data-theme')==mode
    for w in [320,390,931,1161,1440]:
     t.set_viewport_size(dict(width=w,height=850))
     dims=t.evaluate('[document.documentElement.scrollWidth,document.querySelector("header").scrollWidth]')
     assert max(dims)<=w,(path,w,dims)
    if mode=='light':t.screenshot(path='/tmp/th'+str(i)+'.jpg')
    toggle.click()
   print(path,flush=True)
  assert not errors,errors
  b.close()
finally:s.terminate()
