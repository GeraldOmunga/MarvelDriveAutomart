"""Run after node build.mjs. Uses an isolated SQLite database and no outbound mail."""
import base64,os,subprocess,time
from pathlib import Path
from playwright.sync_api import sync_playwright
url='http://127.0.0.1:4769'
import sqlite3,tempfile,json
tmp=tempfile.TemporaryDirectory()
def legacy(ref):
 with sqlite3.connect(tmp.name+'/test.sqlite') as db:
  payload=dict(name='Test',email='buyer@example.test',phone='0712345678',payment='cash',kind='hire',id=ref,item='Legacy rental',start='2090-01-04',end='2090-01-07',duration=3,amount=9000,status='pending_review')
  db.execute("INSERT INTO landing_requests VALUES(?,datetime('now'),'booking',?,0)",(ref,json.dumps(payload)))
 return ref
env=dict(os.environ,RENDER='',NODE_ENV='test',TEST_SMTP_PORT='',RESEND_API_KEY='',SMTP_PASS='',DB_PATH=tmp.name+'/test.sqlite',PORT='4769',MARVELDRIVE_ADMIN_EMAIL='owner@example.test')
proc=subprocess.Popen(['node','server.mjs'],env=env)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  admin,seller,buyer,guest=[browser.new_context(viewport={'width':390,'height':850}) for i in range(4)]
  def call(c,data=None,status=200,path='/api'):
   r=c.request.post(url+path,data=data,headers={'Origin':url,'X-Listing-Media':'gallery'}) if data else c.request.get(url+path)
   assert r.status==status,(r.status,r.text()[:200])
   return r.json()
  def register(c,name,role):
   return call(c,dict(action='signup',email=name+'@example.test',password='Example-test-123',role=role))
  assert not register(admin,'owner','Client')['profile']['admin']
  assert 'admin' not in call(admin)
  call(admin,dict(action='admin'),403)
  assert call(admin,path='/admin/api')['guest']
  login=dict(action='login',email='owner@example.test',password='Example-test-123')
  assert call(admin,login,path='/admin/api')['admin']
  call(admin,dict(action='logout'),path='/admin/api')
  assert call(admin)['profile'] and call(admin,path='/admin/api')['guest']
  assert call(admin,login,path='/admin/api')['admin']
  assert not register(seller,'seller','Dealer')['profile']['admin']
  register(buyer,'buyer','Hirer')
  img=base64.b64encode(Path('src/prado.webp').read_bytes()).decode()
  listing=dict(action='list',g=1,photo=[img]*20,price=4500,city='Nairobi',name='Toyota Prado',info='Self drive',contact='Test dealer',verified=True)
  item=call(seller,listing)['items'][0]
  assert not item['verified'] and not item['verifiedPhotos'] and item['photoCount']==20
  lid=item['id']
  assert guest.request.get(url+"/photo/"+lid+"/19").status==404
  def act(command,id=lid,enable=True,**fields):
   return call(admin,dict(action='admin',command=command,id=id,enable=enable,**fields),path='/admin/api')
  call(seller,dict(action='admin',command='verifyPost',id=lid,enable=True),403)
  accounts=act('verifyPost')['admin']['users']
  uid=next(x['id'] for x in accounts if x['role']=='Dealer')
  act('verifyAccount',uid)
  act('verifyPhoto',index=19)
  assert not call(guest)['items']
  for i in range(19):act('verifyPhoto',index=i)
  assert guest.request.get(url+'/photo/'+lid+'/19').ok
  assert guest.request.get(url+'/api/inventory').json()[0]['id']==lid
  assert call(buyer,dict(action='collect',id=lid,kind='saved'))['collection']
  assert not call(seller)['collection']
  public=call(guest)
  assert 'admin' not in public and public['items'][0]['verifiedPhotos']==(1<<20)-1 and public['items'][0]['accountVerified']
  act('remove')
  assert guest.request.get(url+'/photo/'+lid).status==404
  act('remove',enable=False)
  order=call(buyer,dict(action='order',id=lid,start='2090-01-04',end='2090-01-07',customer='Test',phone='0712345678',notes='Pickup'))['orders'][0]['id']
  call(seller,dict(action='accept',id=order))
  call(seller,dict(action='payment',id=order,ref='EXAMPLE'),403)
  act('cash',order,ref='TESTCASH')
  booking=legacy('MD-BK-TEST01')
  act('confirmBooking',booking)
  act('recordPayment',booking,ref='TEST')
  assert len(call(admin,path='/admin/api')['admin']['mail'])==8
  assert not call(guest)['orders']
  denied=seller.new_page()
  denied.goto(url+'/admin')
  call(seller,dict(login,email='seller@example.test'),403,'/admin/api')
  assert call(seller)['profile']
  denied.get_by_text('Administrator sign-in').wait_for(timeout=9000)
  denied.screenshot(path='/tmp/admin-login.png')
  denied.fill("input[name=email]",login["email"])
  denied.fill("input[name=password]",login["password"])
  denied.click("form.access button.btn")
  denied.wait_for_selector(".console",timeout=5000)
  denied.click("#nav [data-act=logout]")
  denied.wait_for_selector("form.access",timeout=5000)
  assert call(seller)["profile"]["role"]=="Dealer"
  denied.close()
  page=admin.new_page()
  page.set_default_timeout(9000)
  page.goto(url+'/marketplace#admin')
  page.wait_for_selector('.console')
  page.evaluate('document.fonts.ready')
  page.locator('.console').screenshot(path='/tmp/Admin-mobile.png')
  page.set_viewport_size({'width':1440,'height':1150})
  page.locator('.console').screenshot(path='/tmp/Admin-desktop.png')
  page.set_viewport_size({'width':390,'height':850})
  for tab in ['Accounts','Listings','Bookings','Email','Activity']:
   page.click('#sectionsToggle')
   page.click('a[href="#admin/'+tab+'"]')
   page.wait_for_selector('.reviewRow')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),tab
  second=legacy('MD-BK-TEST02')
  def go(tab):
   page.click('#sectionsToggle')
   page.click('#sections a[href="#admin/'+tab+'"]')
   page.wait_for_selector('.desk h2:text-is("'+tab+'")')
  go('Bookings')
  page.click('.reload')
  page.get_by_text('Confirm & invoice',exact=True).first.click()
  page.locator('#decision button:last-child').click()
  page.wait_for_selector('#adminFeedback:text("Booking confirmed")')
  go('Billing')
  page.get_by_text('Record cash',exact=True).first.click()
  page.fill('#decision input','TEST-ONLY')
  page.screenshot(path='/tmp/Admin-payment.png')
  page.locator('#decision button:last-child').click()
  page.wait_for_selector('#adminFeedback:text("Payment recorded")')
  for suffix,title in [('/paid','Payment receipt'),('','Invoice'),('/contract','Vehicle hire agreement')]:
   page.click('a[href="#doc/'+second+suffix+'"]')
   page.wait_for_selector('.receipt h2:text-is("'+title+'")')
   page.click('a[href="#admin/Billing"]')
  go('Listings')
  page.get_by_text('Revoke',exact=True).first.click()
  page.wait_for_selector('#decision img')
  page.keyboard.press('Escape')
  page.wait_for_selector('#decision',state='hidden')
  go('Overview')
  assert page.evaluate("Math.max(...Array.from(document.querySelectorAll('.bars i'),x=>x.offsetHeight))<=66")
  for width in [320,375,390,768,980,1440]:
   page.set_viewport_size({'width':width,'height':850})
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  page=buyer.new_page()
  page.set_default_timeout(9000)
  for ref in [order,booking]:
   for kind in ['','/contract','/paid']:
    page.goto(url+'/marketplace#doc/'+ref+kind)
    page.wait_for_function("label=>document.querySelector('.receipt h2')?.textContent.includes(label)",arg={'':'Invoice','/contract':'hire agreement','/paid':'receipt'}[kind])
    page.wait_for_function("()=>document.querySelector('.water')?.naturalWidth>0")
    if kind=='/contract':page.pdf(path='/tmp/contract.pdf',format='A4')
  act('block',uid)
  assert call(seller)['guest']
  print('Admin rights, moderation, private documents, gallery, payment queue and mobile tabs passed')
finally:
 proc.terminate()
 proc.wait()
