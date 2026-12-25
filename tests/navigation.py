import os,subprocess
from playwright.sync_api import sync_playwright
s=subprocess.Popen(['node','server.mjs'],env=dict(PATH=os.environ['PATH'],DB_PATH=':memory:',PORT='4798'))
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  t=b.new_page()
  t.set_default_timeout(4500)
  def account(r):
   data=r.fetch().json()
   data.update(guest=False,profile=dict(role='Client'))
   r.fulfill(json=data)
  t.route('**/api',account)
  for path in ['/marketplace','/cars-for-sale']:
   t.goto('http://localhost:4798'+path)
   nav=t.locator('header nav')
   if path=='/marketplace':nav.locator('[data-act=logout]').wait_for(state='attached')
   for w in [1440,1161,931,390,320]:
    t.set_viewport_size(dict(width=w,height=720))
    menu=t.locator('#menu')
    if menu.is_visible() and not nav.is_visible():menu.click()
    trigger=nav.get_by_text('Vehicles',exact=True)
    if menu.is_visible():trigger.click()
    else:trigger.hover()
    nav.get_by_text('Car hire',exact=True).wait_for()
    assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'),(path,w)
    assert nav.evaluate('n=>n.getBoundingClientRect().right<=innerWidth'),(path,w)
    if w==1440:t.screenshot(path='/tmp/nav'+path[1:]+'.jpg',clip=dict(x=0,y=0,width=1440,height=260))
    t.keyboard.press('Escape')
    assert trigger.get_attribute('aria-expanded')=='false'
    if menu.is_visible():menu.click()
   print(path,'passed',flush=True)
  b.close()
finally:s.terminate()
