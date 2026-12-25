# Run from repository root with Python Playwright, Chromium and aiosmtpd installed.
from playwright.sync_api import sync_playwright
from aiosmtpd.controller import Controller
import subprocess,os,time,re
class Inbox:
 async def handle_DATA(self,server,session,envelope):
  self.code=re.search(r'code: (\d{8})',envelope.content.decode()).group(1)
  return '250 OK'
box=Inbox()
server=Controller(box,hostname='127.0.0.1',port=12525)
server.start()
proc=subprocess.Popen(['node','server.mjs'],env=dict(os.environ,RENDER='',NODE_ENV='test',TEST_SMTP_PORT='12525',DB_PATH=':memory:',PORT='4766'))
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  p=browser.new_page(viewport={'width':390,'height':850})
  p.set_default_timeout(10000)
  p.on('pageerror',lambda e:print(e))
  url='http://127.0.0.1:4766'
  p.goto(url+'/marketplace#sell')
  email='driver@example.com'
  old='first-test-pass'
  new='second-test-pass'
  def fill(key,value):p.fill('.access [name='+key+']',value)
  def click(act):p.click('[data-act='+act+']')
  def submit():p.click('.access .btn')
  def wait(mode):p.wait_for_selector('.access[data-action='+mode+']')
  def password(value):
   fill('password',value);fill('confirm',value)
  wait('login')
  fill('email',email);click('signup');submit();wait('register')
  fill('fullName','Sample Owner');fill('mobile','0712345678');fill('code',box.code);password(old);submit()
  p.wait_for_selector('[data-action=list]')
  listing=p.locator('[data-action=list]')
  listing.get_by_text('Car for hire').click()
  for key,value in dict(make='Toyota',model='Prado',year='2023',contact=email,city='Nairobi',price='900000',info='Photo upload test').items():
   listing.locator('[name='+key+']').fill(value)
  for key,value in dict(condition='Locally used',gear='Automatic',fuel='Diesel',hire='Self-drive').items():
   listing.locator('[name='+key+']').select_option(label=value)
  p.click('#nextListing')
  photo=listing.locator('[name=photo]')
  photo.set_input_files(dict(name='broken.jpg',mimeType='image/jpeg',buffer=b'broken'))
  p.wait_for_selector('text=Unable to read this photo')
  photo.set_input_files(['src/showroom.png','src/prado.webp'])
  p.wait_for_selector('text=2 / 20 photos ready')
  listing.get_by_text('Set cover').click()
  listing.locator('[name=video]').fill('https://youtu.be/abcdefghijk')
  p.click('#nextListing')
  p.click('#nextListing')
  p.wait_for_selector('text=Submitted for review')
  p.wait_for_function("""()=>document.querySelector('img[src^="/photo/"]')?.naturalWidth>0""")
  guest=browser.new_page()
  guest.set_default_timeout(5000)
  guest.goto(p.locator('a[href^="#listing/"]').first.evaluate('a=>a.href'))
  guest.wait_for_selector('text=Listing unavailable')
  assert email not in guest.inner_text('main')
  assert p.locator('main article .listingLinks a[target="_blank"]').first.get_attribute('href')=='https://youtu.be/abcdefghijk'
  p.click('[aria-label="Photo 2"]')
  p.wait_for_function("()=>document.querySelector('.studio').src.endsWith('/1')&&document.querySelector('.studio').naturalWidth>0")
  guest.close()
  for title in ['Car for sale','Spare parts','Repairs','Upgrades','Accessories & products','Importation','List a service']:
   listing.get_by_text(title,exact=True).click()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   for control in listing.locator('select').all():
    control.select_option(index=1)
   for key,value in dict(stock='5',name='Test '+title,make='Toyota',model='Corolla',year='2022',contact=email,city='Nairobi',price='10000',info='Original equipment').items():
    field=listing.locator('[name='+key+']')
    if field.count():field.fill(value)
   p.click('#nextListing')
   if title in ['Spare parts','Car for sale']:
    photo.set_input_files(['src/showroom.png','src/prado.webp'])
    p.wait_for_selector('text=2 / 20 photos ready')
   p.click('#nextListing')
   p.click('#nextListing')
   listing.locator('.choices').wait_for(state='visible')
  assert p.locator('main article').count()==8
  session=p.context.cookies()[0]
  p.click('#menu');click('logout')
  p.wait_for_selector('text=Signed out')
  p.click('#account');wait('login')
  click('signup');fill('email',email);submit();wait('login')
  assert p.input_value('[name=email]')==email
  fill('password',old);submit();p.wait_for_selector('[data-act=logout]',state='attached')
  live=p.context.cookies()[0]
  p.context.clear_cookies();p.reload()
  wait('login');click('forgot');fill('email',email);submit();wait('reset')
  fill('code','00000000');password(new);submit();p.wait_for_selector('.authStatus.bad')
  fill('code',box.code);submit();wait('login')
  for cookie in [session,live]:
   assert p.request.get(url+'/api',headers={'Cookie':'md_session='+cookie['value']}).json()['guest']
  assert p.request.post(url+'/api',headers={'Origin':url},data=dict(action='reset',email=email,password=old,code=box.code)).status==400
  fill('password',old);submit();p.wait_for_selector('.authStatus.bad')
  fill('password',new);submit();p.wait_for_selector('[data-act=logout]',state='attached')
  print('All account flows passed')
finally:proc.terminate();server.stop()
