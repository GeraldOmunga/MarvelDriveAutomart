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
  p.set_default_timeout(4000)
  p.on('pageerror',lambda e:print(e))
  url='http://127.0.0.1:4766'
  p.goto(url+'/#sell')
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
  fill('code',box.code);password(old);submit()
  p.wait_for_selector('[data-action=list]')
  listing=p.locator('[data-action=list]')
  for key,value in dict(name='Test vehicle',contact=email,city='Nairobi',price='900000',info='Photo upload test').items():
   listing.locator('[name='+key+']').fill(value)
  photo=listing.locator('[name=photo]')
  photo.set_input_files(dict(name='broken.jpg',mimeType='image/jpeg',buffer=b'broken'))
  p.wait_for_selector('text=Unable to read this photo')
  photo.set_input_files('src/showroom.png')
  p.wait_for_selector('text=Photo ready to publish')
  listing.locator('button').click()
  p.wait_for_selector('text=Listing published')
  p.wait_for_function("""()=>document.querySelector('img[src^="/photo/"]')?.naturalWidth>0""")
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
