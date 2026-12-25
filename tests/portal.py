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
  assert not register(seller,'seller','Hirer')['profile']['admin']
  register(buyer,'buyer','Client')
  call(buyer,dict(action='contact',fullName='Sample Customer',mobile='0712345678'))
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
  uid=next(x['id'] for x in accounts if x['role']=='Hirer')
  act('verifyAccount',uid)
  act('verifyPhoto',index=19)
  assert not call(guest)['items']
  gallery=dict(action='admin',command='verifyGallery',id=lid,enable=True,index=20)
  call(seller,gallery,403)
  call(admin,dict(gallery,index=19),400,path='/admin/api')
  act('verifyGallery',index=20)
  assert guest.request.get(url+'/photo/'+lid+'/19').ok
  act('verifyGallery',enable=False,index=20)
  assert not call(guest)['items']
  act('verifyGallery',index=20)
  assert guest.request.get(url+'/photo/'+lid+'/19').ok
  assert guest.request.get(url+'/api/inventory').json()[0]['id']==lid
  assert call(buyer,dict(action='collect',id=lid,kind='saved'))['collection']
  assert not call(seller)['collection']
  public=call(guest)
  assert 'admin' not in public and public['items'][0]['verifiedPhotos']==(1<<20)-1 and public['items'][0]['accountVerified']
  detail=guest.new_page()
  detail.goto(url+'/marketplace#listing/'+lid)
  detail.wait_for_selector('.accountIdentity .verifiedSeal',timeout=5000)
  assert 'Hirer' in detail.inner_text('.accountIdentity')
  detail.click('[aria-label="Photo 2"]')
  assert detail.locator('article .verifiedSeal').count()==1
  assert detail.locator('.coverFrame .verifiedSeal,.photoStrip .verifiedSeal,h3 .verifiedSeal').count()==0
  detail.close()
  act('remove')
  assert guest.request.get(url+'/photo/'+lid).status==404
  act('remove',enable=False)
  terms=dict(action='hireTerms',id=lid,provider='Private provider',plate='TEST123',cover='Insured',deposit='500 within two days',usage='200 km',handover='Nairobi',cancel='24 hours',name='Toyota Prado',price=4500)
  call(buyer,terms,400)
  call(seller,terms)
  assert not call(guest)["items"]
  act("verifyPost")
  act("verifyGallery",index=20)
  assert 'plate' not in call(guest)['items'][0]['terms']
  ownerpage=seller.new_page()
  ownerpage.set_default_timeout(8000)
  ownerpage.goto(url+'/marketplace#agreements')
  ownerpage.get_by_text('Edit hire details',exact=True).first.click()
  ownerpage.fill('#inside input[name=price]','4700')
  ownerpage.get_by_text('Save hire details',exact=True).click()
  ownerpage.wait_for_selector('#modal',state='hidden')
  ownerpage.get_by_text('Listing agreement',exact=True).first.click()
  ownerpage.wait_for_selector('.agreement:has-text("TEST123")')
  ownerpage.pdf(path='/tmp/md-listing.pdf',format='A4')
  ownerpage.close()
  order=call(buyer,dict(action='order',id=lid,start='2090-01-04',end='2090-01-07',customer='Test',phone='0712345678',notes='Pickup'))['orders'][0]['id']
  call(seller,dict(action='accept',id=order))
  assert call(buyer)['orders'][0]['customer']=='Sample Customer'
  endpoint=url+'/api?id='+order+'&document='
  assert guest.request.get(endpoint+'invoice').status==403
  assert buyer.request.get(endpoint+'receipt').status==404
  assert admin.request.get(endpoint+'invoice').status==404
  assert seller.request.get(endpoint+'invoice').body().startswith(b'%PDF')
  call(seller,dict(action='payment',id=order,ref='EXAMPLE'),403)
  fee=dict(action='admin',command='commission',enable=True,id=order,amount=300,ref='Agreement 1')
  call(admin,fee,400,path='/admin/api')
  act('cash',order,ref='TESTCASH')
  call(admin,dict(fee,amount=999999),400,path='/admin/api')
  assert call(admin,fee,path='/admin/api')['admin']['commissions'][0]['amount']==300
  call(admin,fee,400,path='/admin/api')
  call(seller,dict(terms,price=5000))
  assert call(buyer)['orders'][0]['total']==14100
  verify=dict(action='admin',command='driverCheck',enable=True,id=order,suffix='AB12',expiry='2091-01-01')
  call(seller,verify,403)
  call(admin,dict(verify,expiry='2089-01-01'),400,'/admin/api')
  call(admin,verify,path='/admin/api')
  assert call(buyer)['orders'][0]['driver']['suffix']=='AB12'
  act('driverCheck',order,False)
  assert 'driver' not in call(buyer)['orders'][0]
  booking=legacy('MD-BK-TEST01')
  act('confirmBooking',booking)
  act('recordPayment',booking,ref='TEST')
  from collections import Counter
  assert Counter(m['action'] for m in call(admin,path='/admin/api')['admin']['mail'])==dict(account=1,order=2,accept=4,payment=4)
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
  assert call(seller)["profile"]["role"]=="Hirer"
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
  page.click('#sectionsToggle')
  page.click('a[href="#admin/Orders"]')
  page.get_by_text('Verify driver',exact=True).first.click()
  page.fill('input[name=suffix]','AB12')
  page.fill('input[name=expiry]','2091-01-01')
  page.get_by_text('Confirm driver verified',exact=True).click()
  page.wait_for_selector('#adminFeedback:text("Driver verified")')
  page.click('#sectionsToggle')
  page.click('a[href="#admin/Agreements"]')
  page.click('a[href="#doc/'+order+'/contract"]')
  page.wait_for_selector('.agreement:has-text("AB12")')
  page.click('a[href="#admin/Agreements"]')
  page.click('a[href="#doc/'+booking+'/contract"]')
  page.get_by_text('Complete hire details',exact=True).click()
  for key in ['plate','cover','deposit','usage','handover','cancel']:
   page.fill('#inside input[name='+key+']',terms[key])
  page.get_by_text('Save booking terms',exact=True).click()
  page.wait_for_selector('.agreement:has-text("TEST123")')
  call(admin,dict(terms,action='bookingTerms',id=booking),403,path='/admin/api')
  call(buyer,dict(terms,action='bookingTerms',id=order),403)
  page.click('a[href="#admin/Agreements"]')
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
  page.get_by_text('Revoke photo approval',exact=True).first.click()
  page.wait_for_selector('#decision:has-text("Withdraw approval for all 20 photos")')
  page.keyboard.press('Escape')
  page.wait_for_selector('#decision',state='hidden')
  go('Overview')
  assert page.evaluate("Math.max(...Array.from(document.querySelectorAll('.bars i'),x=>x.offsetHeight))<=66")
  for width in [320,375,390,768,980,1440]:
   page.set_viewport_size({'width':width,'height':850})
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  page=buyer.new_page()
  page.set_default_timeout(9000)
  with page.expect_download() as result:
   page.goto(url+'/marketplace#doc/'+order+'/paid?download=1')
  assert result.value.suggested_filename.endswith('.pdf')
  assert result.value.path().read_bytes().startswith(b'%PDF')
  for kind in ['receipt','agreement','invoice']:
   pdf=buyer.request.get(endpoint+kind)
   assert pdf.status==200 and pdf.body().startswith(b'%PDF')
   Path('/tmp/proof-'+kind+'.pdf').write_bytes(pdf.body())
  page.goto(url+'/marketplace#agreements')
  page.evaluate("window.print=()=>window.quickPrinted=true")
  page.click('[data-act=printHire][data-id="'+order+'"]')
  page.wait_for_function('window.quickPrinted===true')
  page.wait_for_selector('.agreement:has-text("AB12")')
  page.evaluate("window.print=()=>window.didPrint=true")
  page.click('button[data-act=print]')
  page.wait_for_function('window.didPrint===true')
  for ref in [order,booking]:
   for kind in ['','/contract','/paid']:
    page.goto(url+'/marketplace#doc/'+ref+kind)
    page.wait_for_function("label=>document.querySelector('.receipt h2')?.textContent.includes(label)",arg={'':'Invoice','/contract':'hire agreement','/paid':'receipt'}[kind])
    page.wait_for_function("()=>document.querySelector('.water')?.naturalWidth>0")
    if kind=='/contract' and ref==order:
     assert 'AB12' in page.inner_text('.agreement')
     page.pdf(path='/tmp/md-rental.pdf',format='A4')
    page.pdf(path='/tmp/md-'+ref[:5]+'-'+(kind[1:] or 'invoice')+'.pdf',format='A4')
  provider=browser.new_context(viewport={'width':360,'height':800})
  pp=provider.new_page()
  pp.set_default_timeout(6000)
  pp.goto(url+'/marketplace#provider')
  pp.wait_for_selector('select[name=role]')
  assert pp.input_value('select[name=role]')=='Service provider'
  register(provider,'garage','Service provider')
  business=dict(action='provider',business='Garage Ltd',specialty='Diagnostics',area='Nairobi',reference='PRIVATE-01234')
  call(buyer,business,403)
  assert not call(provider,dict(business,verified=True))['profile']['verified']
  account=next(x for x in call(admin,path='/admin/api')['admin']['users'] if x['email']=='garage@example.test')
  sid=account['id']
  service=call(provider,dict(action='list',g=8,price=0,name='Fleet care',info='Maintenance',city='Nairobi',contact='Garage'))['items'][0]
  public_service=lambda:next(x for x in call(guest)['items'] if x['id']==service['id'])
  act('verifyPost',service['id'])
  assert not public_service()['accountVerified']
  check=dict(action='admin',command='verifyAccount',id=sid,enable=True,revision=account['revision'])
  call(provider,check,403)
  call(admin,check,path='/admin/api')
  assert public_service()['accountVerified'] and public_service()['business']=='Garage Ltd'
  assert 'PRIVATE-01234' not in str(call(guest))
  pp.goto(url+'/marketplace#providers')
  pp.reload()
  pp.wait_for_selector('.accountIdentity .verifiedSeal')
  pp.goto(url+'/marketplace#8')
  pp.get_by_text('Request a fleet quote').click()
  pp.wait_for_selector('select[name=service]')
  call(provider,dict(business,business='Changed name'))
  call(admin,check,400,path='/admin/api')
  assert not public_service()['accountVerified']
  print('Provider onboarding, private references, verification and fleet requests passed')
  act('block',uid)
  assert call(seller)['guest']
  print('Admin rights, moderation, private documents, gallery, payment queue and mobile tabs passed')
finally:
 proc.terminate()
 proc.wait()
