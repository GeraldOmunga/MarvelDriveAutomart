"""Run after node build.mjs. Uses an isolated SQLite database and no outbound mail."""
import base64,os,subprocess,time
from pathlib import Path
from playwright.sync_api import sync_playwright
url='http://127.0.0.1:4769'
env=dict(os.environ,RENDER='',NODE_ENV='test',TEST_SMTP_PORT='',RESEND_API_KEY='',SMTP_PASS='',DB_PATH=':memory:',PORT='4769',MARVELDRIVE_ADMIN_EMAIL='owner@example.test')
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
  assert guest.request.get(url+'/photo/'+lid+'/19').ok
  def act(command,id=lid,enable=True,**fields):
   return call(admin,dict(action='admin',command=command,id=id,enable=enable,**fields),path='/admin/api')
  call(seller,dict(action='admin',command='verifyPost',id=lid,enable=True),403)
  accounts=act('verifyPost')['admin']['users']
  uid=next(x['id'] for x in accounts if x['role']=='Dealer')
  act('verifyAccount',uid)
  act('verifyPhoto',index=19)
  public=call(guest)
  assert 'admin' not in public and public['items'][0]['verifiedPhotos']==1<<19 and public['items'][0]['accountVerified']
  act('remove')
  assert guest.request.get(url+'/photo/'+lid).status==404
  act('remove',enable=False)
  terms=dict(action='hireTerms',id=lid,provider='Private provider',plate='TEST123',cover='Insured',deposit='500 within two days',usage='200 km',handover='Nairobi',cancel='24 hours',name='Toyota Prado',price=4500)
  call(buyer,terms,400)
  call(seller,terms)
  assert 'plate' not in call(guest)['items'][0]['terms']
  ownerpage=seller.new_page()
  ownerpage.set_default_timeout(8000)
  ownerpage.goto(url+'/marketplace#sell')
  ownerpage.get_by_text('Edit hire details',exact=True).first.click()
  ownerpage.fill('#inside input[name=price]','4700')
  ownerpage.get_by_text('Save hire details',exact=True).click()
  ownerpage.wait_for_selector('#modal',state='hidden')
  ownerpage.get_by_text('Listing agreement',exact=True).first.click()
  ownerpage.wait_for_selector('.agreement:has-text("TEST123")')
  ownerpage.pdf(path='/tmp/md-listing.pdf',format='A4')
  ownerpage.close()
  order=call(buyer,dict(action='order',id=lid,start='2090-01-04',end='2090-01-07',customer='Test',phone='test',notes='Pickup'))['orders'][0]['id']
  call(seller,dict(action='accept',id=order))
  call(seller,dict(action='payment',id=order,ref='EXAMPLE'))
  call(seller,dict(terms,price=5000))
  assert call(buyer)['orders'][0]['total']==14100
  verify=dict(action='admin',command='driverCheck',enable=True,id=order,suffix='AB12',expiry='2091-01-01')
  call(seller,verify,403)
  call(admin,dict(verify,expiry='2089-01-01'),400,'/admin/api')
  call(admin,verify,path='/admin/api')
  assert call(buyer)['orders'][0]['driver']['suffix']=='AB12'
  act('driverCheck',order,False)
  assert 'driver' not in call(buyer)['orders'][0]
  booking=call(guest,dict(name='Test',email='buyer@example.test',phone='0712345678',payment='mpesa',kind='hire',id='v8',start='2090-01-04',end='2090-01-07'),201,'/api/landing/bookings')['reference']
  act('confirmBooking',booking)
  act('recordPayment',booking,ref='TEST')
  assert len(call(admin,path='/admin/api')['admin']['mail'])==8
  assert not call(guest)['orders']
  denied=seller.new_page()
  denied.goto(url+'/admin')
  call(seller,dict(login,email='seller@example.test'),403,'/admin/api')
  assert call(seller)['profile']
  denied.get_by_text('Administrator sign-in').wait_for(timeout=9000)
  denied.screenshot(path='/workspace/admin-login.png')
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
  page.locator('.console').screenshot(path='/workspace/Admin-mobile.png')
  page.set_viewport_size({'width':1440,'height':1150})
  page.locator('.console').screenshot(path='/workspace/Admin-desktop.png')
  page.set_viewport_size({'width':390,'height':850})
  page.click('#sectionsToggle')
  page.click('a[href="#admin/Orders"]')
  page.get_by_text('Verify driver',exact=True).first.click()
  page.fill('input[name=suffix]','AB12')
  page.fill('input[name=expiry]','2091-01-01')
  page.get_by_text('Confirm driver verified',exact=True).click()
  page.wait_for_selector('#adminFeedback:text("Driver verified")')
  for tab in ['Accounts','Listings','Bookings','Email','Activity']:
   page.click('#sectionsToggle')
   page.click('a[href="#admin/'+tab+'"]')
   page.wait_for_selector('.reviewRow')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),tab
  second=call(guest,dict(name='Sample Customer',email='buyer@example.test',phone='0712345678',payment='mpesa',kind='hire',id='v8',start='2090-02-04',end='2090-02-07'),201,'/api/landing/bookings')['reference']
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
  page.get_by_text('Record payment',exact=True).first.click()
  page.fill('#decision input','TEST-ONLY')
  page.screenshot(path='/workspace/Admin-payment.png')
  page.locator('#decision button:last-child').click()
  page.wait_for_selector('#adminFeedback:text("Payment recorded")')
  for suffix,title in [('/paid','Payment receipt'),('','Invoice'),('/contract','Vehicle hire agreement')]:
   page.click('a[href="#doc/'+second+suffix+'"]')
   page.wait_for_selector('.receipt h2:text-is("'+title+'")')
   page.click('a[href="#admin/Billing"]')
  go('Listings')
  page.get_by_text('Verify photo',exact=True).first.click()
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
    if kind=='/contract' and ref==order:
     assert 'AB12' in page.inner_text('.agreement')
     page.pdf(path='/tmp/md-rental.pdf',format='A4')
    if kind=='/contract':page.pdf(path='/tmp/contract.pdf',format='A4')
  act('block',uid)
  assert call(seller)['guest']
  print('Admin rights, moderation, private documents, gallery, payment queue and mobile tabs passed')
finally:
 proc.terminate()
 proc.wait()
