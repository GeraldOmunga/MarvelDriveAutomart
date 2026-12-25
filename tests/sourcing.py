import subprocess,os
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright
origin='http://127.0.0.1:4791'
proc=subprocess.Popen(['node','server.mjs'],env=dict(PATH=os.environ['PATH'],PORT='4791',DB_PATH=':memory:'))
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  t=b.new_page()
  t.set_default_timeout(7000)
  errors=[]
  t.on('pageerror',lambda e:errors.append(str(e)))
  for page,interest in [('cars-for-sale','Cars For Sale'),('car-hire','Car Hire'),('spare-parts','Spare Parts')]:
   t.goto(origin+'/'+page)
   cards=t.locator('.sourcing')
   cards.first.wait_for()
   assert cards.count()=={'cars-for-sale':10,'car-hire':6,'spare-parts':21}[page]
   for card in cards.all():
    assert card.locator('a[href="tel:+254728983010"]').count()==1
    if page!='spare-parts':
     assert card.locator('[data-view]').count()==8
     for view in card.locator('[data-view]').all():
      view.evaluate('v=>v.click()')
      assert card.locator('img').get_attribute('src')==view.get_attribute('data-view')
      card.locator('img').evaluate('i=>{i.loading="eager";return i.decode()}')
    card.locator('img').evaluate('i=>{i.loading="eager";return i.decode()}')
    name=card.locator('h3').inner_text()
    wa=card.locator('a[href^="https://wa.me/254717446017"]').get_attribute('href')
    assert 'more photos' in parse_qs(urlparse(wa).query)['text'][0]
    assert card.get_by_text('Request more photos').count()==1
    assert name in parse_qs(urlparse(wa).query)['text'][0]
    assert card.locator('a[href="tel:+254717446017"]').count()==1
    assert interest==parse_qs(urlparse(card.get_by_text('Get a quote').get_attribute('href')).query)['interest'][0]
   for w in [320,390,768,1440]:
    t.set_viewport_size(dict(width=w,height=900))
    assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'),(page,w)
   cards.first.get_by_text('Get a quote').click()
   assert t.locator('select[name="interest"]').input_value()==interest
   assert interest in t.locator('textarea[name="message"]').input_value()
   print(page,'passed',flush=True)
  t.goto(origin+'/marketplace#search')
  t.locator('.sourceItem').first.wait_for()
  t.locator('#more').click()
  assert t.locator('.sourceItem').count()==37
  assert not t.locator('.sourceItem [data-act="order"]').count()
  t.locator('.sourceItem h3 a').first.click()
  t.locator('.singleListing .sourceItem').wait_for()
  detail=t.locator('.singleListing')
  detail.locator('[data-step="1"]').click()
  assert detail.locator('.mdCount').inner_text()=='2 / 8'
  detail.locator('[data-step="1"]').press('ArrowLeft')
  assert detail.locator('.mdCount').inner_text()=='1 / 8'
  detail.locator('[data-step="-1"]').click()
  assert detail.locator('.mdCount').inner_text()=='8 / 8'
  assert not errors,errors
  print('Search and sourcing detail passed')
  b.close()
finally:
 proc.terminate()
 proc.wait()
