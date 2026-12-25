import os,subprocess
from playwright.sync_api import sync_playwright
server=subprocess.Popen(['node','server.mjs'],env=dict(PATH=os.environ['PATH'],PORT='4842',DB_PATH=':memory:'))
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  t=b.new_page(viewport=dict(width=390,height=844),has_touch=True)
  t.set_default_timeout(6000)
  client=t.context.new_cdp_session(t)
  def pinch(event,points):
   client.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=[dict(x=x,y=380,id=i) for i,x in enumerate(points)]))
  for route in ['car-hire','marketplace#listing/source-vezel','cars-for-sale','spare-parts','roadside','services','marketplace?services']:
   t.goto('http://localhost:4842/'+route)
   g=t.locator('.serviceGrid .mdStage' if route.endswith('?services') else '.mdStage').first
   g.locator('.expandPhoto').click()
   t.locator('#photoViewer img').evaluate('i=>i.decode()')
   pinch('touchStart',[145,245])
   pinch('touchMove',[95,295])
   pinch('touchEnd',[])
   assert t.locator('#photoViewer [aria-label="Reset zoom"]').inner_text()=='200%'
   t.keyboard.press('ArrowRight')
   assert t.locator('#photoViewer [aria-label="Reset zoom"]').inner_text()=='100%'
   t.keyboard.press('Escape')
   t.wait_for_selector('#photoViewer',state='detached')
   if g.locator('.mdCount').count():assert g.locator('.mdCount').inner_text().startswith('2 /')
  b.close()
  print('Pinch zoom, slide change, reset and close passed')
finally:server.terminate()
