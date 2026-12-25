import {documentFor,makePDF} from './documents.mjs'
import {sourcing} from "./src/landing/catalog.js"
import {administration,roles} from './administration.mjs'
import {challenges,mailReady,notifyLandingRequest} from './codes.mjs'
import {createLandingHandler} from './landing.mjs'
import {safeguards} from './safeguards.mjs'
import {daraja} from './daraja.mjs'
import sharp from 'sharp'
import http from 'node:http'
import {randomBytes, scrypt, timingSafeEqual, createHash} from 'node:crypto'
import {promisify} from 'node:util'
import {existsSync} from 'node:fs'
import worker from './dist/server/index.js'
const production=!!process.env.RENDER
const persistent=!production||existsSync('/var/data')
process.env.DB_PATH=production?(persistent?'/var/data/market.sqlite':':memory:'):(process.env.DB_PATH||'market.sqlite')
// Keep a verified, private pre-migration copy on the persistent disk once per release.
if(production&&persistent&&existsSync(process.env.DB_PATH)){
 const {execFileSync}=await import('node:child_process')
 const {writeFileSync}=await import('node:fs')
 const marker='/var/data/.inventory-v1-snapshot'
 if(!existsSync(marker)){
  execFileSync(process.execPath,['backup.mjs','/var/data/backups'],{stdio:'inherit'})
  writeFileSync(marker,'snapshot complete',{mode:0o600})
  console.log('Pre-migration snapshot verified')
 }
}
const {db,DB}=await import('./db.mjs')
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE,salt TEXT,hash BLOB);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT,expires INTEGER);
CREATE INDEX IF NOT EXISTS expiry ON sessions(expires);`)
const codes=challenges(db)
const digest=t=>createHash('sha256').update(t).digest('hex')
const random=()=>randomBytes(32).toString('hex')
const derive=promisify(scrypt)
const attempts=new Map()
let hashing=0
setInterval(()=>attempts.clear(),600000).unref()
function limited(key,max){
 const count=(attempts.get(key)||0)+1
 attempts.set(key,count)
 return count>max
}
function contact(b){
 const name=typeof b.fullName==='string'?b.fullName.trim():''
 const phone=String(b.mobile||'').replace(/[ ()-]/g,'').replace(/^0/,'+254')
 return name.length>=2&&name.length<=80&&!/[\x00-\x1f]/.test(name)&&/^\+254[17]\d{8}$/.test(phone)?[name,phone]:null
}
const landing=createLandingHandler({db,persistent,production,notify:notifyLandingRequest,limited})
const staff=administration(db,process.env.MARVELDRIVE_ADMIN_EMAIL)
safeguards(db)
const payments=daraja(db,staff.notify)
http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Referrer-Policy','strict-origin-when-cross-origin')
 res.setHeader('Cache-Control','private, no-store')
 if(production)res.setHeader('Strict-Transport-Security','max-age=31536000')
 const error=(status,error)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify({error}))
 try{
 const host=req.headers.host?.split(':')[0].toLowerCase()
 if((host==='marveldrive-automart.com'||host==='www.marveldrive-automart.com')&&req.url.startsWith('/')){
  const status=req.method==='GET'||req.method==='HEAD'?301:308
  return res.writeHead(status,{Location:'https://marveldriveautomart.com'+req.url}).end()
 }
 const pathname=new URL(req.url,'http://localhost').pathname
 const path=host==='admin.marveldriveautomart.com'&&pathname==='/'?'/admin':pathname
 if(path==='/admin/')return res.writeHead(302,{Location:'/admin'}).end()
 const adminPortal=path==='/admin/api'||path.startsWith('/admin/photo/')
 const api=path==='/api'||path==='/admin/api'
 const cookieName=adminPortal?'md_admin':'md_session'
 // Bind session tokens to their issuing portal even if a cookie is renamed.
 const sessionKey=value=>digest(adminPortal?'admin:'+value:value)
 if(path==='/admin'||adminPortal){
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('X-Robots-Tag','noindex')
 }
 if(path==='/health')return res.writeHead(200).end('ok')
 if(path.startsWith('/api/daraja/')){
  if(!payments.enabled||req.method!=='POST')return error(404,'Unavailable')
  const chunks=[]
  let size=0
  for await(const chunk of req){
   if((size+=chunk.length)>16384)return error(413,'Too large')
   chunks.push(chunk)
  }
  try{
   const event=JSON.parse(Buffer.concat(chunks)).Body.stkCallback
   if(!event)return error(400,'Missing callback')
   await payments.check(path.slice(12),event)
   return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ResultCode:0,ResultDesc:'Accepted'}))
  }catch{return error(400,'Unable to reconcile')}
 }
 if(await landing(req,res,path))return
 const match=(adminPortal?path.slice(6):path).match(/^\/photo\/([a-f0-9-]{36})(?:\/([0-9]|1[0-9]))?$/)
 const cookie=req.headers.cookie?.split(/; */).find(v=>v.startsWith(cookieName+'='))
 const token=sessionKey(cookie?.slice(cookieName.length+1)||'')
 let uid=(api||match)?db.prepare('SELECT uid FROM sessions WHERE token=? AND expires>?').get(token,Date.now())?.uid:undefined
 if(adminPortal&&!staff.account(uid)?.admin)uid=null
 if(match){
 res.setHeader('Cache-Control','private, no-store')

 const photo=db.prepare("SELECT CASE WHEN json_type(data,'$.photo')='array' THEN json_extract(data,?) WHEN ?=0 THEN json_extract(data,'$.photo') END AS image FROM listings WHERE id=? AND ((owner=? OR id IN (SELECT id FROM approved_inventory)) OR ?)").get('$.photo['+(match[2]||0)+']',Number(match[2]||0),match[1],uid||'',Number(adminPortal&&!!uid))
 if(!photo?.image)return error(404,'Missing image')
 return res.writeHead(200,{'Content-Type':'image/webp','X-Content-Type-Options':'nosniff'}).end(Buffer.from(photo.image,'base64'))
 }
 const post=req.method==='POST'
 if(!['HEAD','GET'].includes(req.method)&&!(api&&post))return error(405,'Method not allowed')
 const origin=(production?'https://':'http://')+req.headers.host
 const headers={}
 let body
 res.setHeader('X-Content-Type-Options','nosniff')
 if(api){
 const params=new URL(req.url,origin).searchParams
 if(params.has('document')&&(!uid||req.method!=='GET'))return error(403,'Sign in to access documents.')
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Email-Verification',mailReady?'yes':'no')
 if(staff.account(uid)?.blocked)return error(403,'Account suspended. Contact support.')
 if(post){
 if(!persistent)return error(503,'Account storage is awaiting activation.')
 if(req.headers.origin!==origin||req.headers['content-type']!=='application/json')return error(403,'Invalid request')
 const chunks=[]
 let size=0
 for await(const chunk of req){
 if((size+=chunk.length)>(uid&&req.headers['x-listing-media']==='gallery'?11500000:600000))return error(413,'File too large')
 chunks.push(chunk)
 }
 let b
 try{b=JSON.parse(Buffer.concat(chunks))}catch{return error(400,'Invalid input')}
 if(!b||typeof b.action!=='string')return error(400,'Choose an action')
 if(['signup','login','logout','forgot','reset','register'].includes(b.action)){
 let session=''
 if(b.action!=='logout'){
 const email=String(b.email||'').trim().toLowerCase()
 if(email.length>254||!/^[-a-z0-9.!#$%&'*+/=?^_`{|}~]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email))return error(400,'Enter a valid email address.')
 const ip=production?req.headers['x-forwarded-for']?.split(',').at(-1).trim():req.socket.remoteAddress
 if(limited('ip:'+ip,50))return error(429,'Too many attempts. Try again in 10 minutes.')
 const user=db.prepare('SELECT * FROM users WHERE email=?').get(email)
 if(adminPortal&&email!==process.env.MARVELDRIVE_ADMIN_EMAIL?.trim().toLowerCase())return error(403,'Use the assigned administrator account.')
 const signup=b.action==='signup'||b.action==='register'
 if(signup&&production&&!mailReady)return error(503,'Email verification is temporarily unavailable. Please try again later.')
 if(signup&&user)return error(409,'This email is already registered. Sign in or reset your password.')
 if(b.action==='forgot'||(b.action==='signup'&&mailReady)){
 if(!mailReady)return error(503,'Reset emails are temporarily unavailable. Contact info@marveldriveautomart.com for help.')
 if(limited('mail:'+ip,12)||limited('send:'+email,3))return error(429,'Please wait 10 minutes before requesting another code.')
 // Send the same response for all recovery requests, including unknown addresses.
 try{await codes.issue(email,signup?'register':'reset')}
 catch{return error(503,'Could not send your code. Please try again later.')}
 return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({next:signup?'register':'reset'}))
 }
 const reset=b.action==='reset'
 if(typeof b.password!=='string'||b.password.trim().length===0||b.password.length<10||b.password.length>128)return error(400,'Use a password of 10–128 characters.')
 if(limited('attempt:'+b.action+email,10))return error(429,'Too many attempts. Try again in 10 minutes.')
 if(hashing>=3)return error(429,'Please retry in a few seconds.')
 if(signup&&(production||b.fullName!==undefined)&&!contact(b))return error(400,'Enter your full name and Kenyan mobile number.')
 if((reset||b.action==='register')&&(!codes.consume(email,b.action,b.code)||reset&&!user))return error(400,'Invalid or expired code. Check the email address or request a new code.')

 const salt=b.action==='login'&&user?user.salt:random()
 hashing++
 const hash=await derive(b.password,salt,64,{N:32768,maxmem:67108864}).finally(()=>hashing--)
 if(signup){
 uid=random()
 if(!db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?)').run(uid,email,salt,hash).changes)return error(409,'This email is already registered. Sign in or reset your password.')
 if(contact(b))db.prepare('INSERT INTO contacts VALUES(?,?,?)').run(uid,...contact(b))
 db.prepare('INSERT INTO profiles(uid,role) VALUES(?,?)').run(uid,roles.includes(b.role)?b.role:'Client')
 db.prepare('DELETE FROM challenges WHERE email=?').run(email)
 }else if(reset){
 db.exec('BEGIN IMMEDIATE')
 try{
 db.prepare('UPDATE users SET salt=?,hash=? WHERE id=?').run(salt,hash,user.id)
 db.prepare('DELETE FROM sessions WHERE uid=?').run(user.id)
 db.prepare('DELETE FROM challenges WHERE email=?').run(email)
 db.exec('COMMIT')
 }catch(err){db.exec('ROLLBACK');throw err}
 attempts.delete('attempt:login'+email)
 uid=null
 }else{
 if(!user||!timingSafeEqual(hash,user.hash)||!db.prepare('SELECT 1 FROM users WHERE id=? AND salt=?').get(user.id,salt))return error(401,'Incorrect email or password. Try again or reset your password.')
 if(staff.account(user.id)?.blocked)return error(403,'Account suspended. Contact support.')
 uid=user.id
 attempts.delete('attempt:login'+email)
 }
 if(uid){
 session=random()
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sessionKey(session),uid,Date.now()+604800000)
 }
 }else uid=null
 db.prepare('DELETE FROM sessions WHERE token=? OR expires<=?').run(token,Date.now())
 res.setHeader('Set-Cookie',cookieName+'='+session+'; HttpOnly; SameSite=Lax; Path='+(adminPortal?'/admin':'/')+'; Max-Age='+(session?604800:0)+(production?'; Secure':''))
 }else if(b.action==='admin'){
 const user=staff.account(uid)
 if(!adminPortal||!user?.admin)return error(403,'Administrator access required.')
 if(!staff.act(user,b))return error(400,'Action unavailable. Check status, dates or payment reference.')
 }else if(b.action==='payment'){
 return error(403,'Only authorised staff can record cash receipts.')
 }else if(['stk','reconcile'].includes(b.action)){
 if(!uid||!payments.enabled||limited('stk:'+uid,10))return error(403,'Payment unavailable. Contact support.')
 try{
 if(b.action==='stk')await payments.start(b.id,uid)
 else{
 const t=db.prepare("SELECT s.id FROM stk s JOIN orders o ON o.id=s.invoice WHERE o.id=? AND (buyer=? OR ?) AND s.state='Pending'").get(b.id,uid,Number(adminPortal))
 if(!t)return error(400,'No pending checkout')
 await payments.check(t.id)
 }
 }catch{return error(409,'Unable to verify payment. Refresh orders and contact support before retrying.')}
 }else if(b.action==='collect'){
 if(!uid||typeof b.id!=='string'||!['saved','recent','compare'].includes(b.kind))return error(400,'Invalid selection')
 if(b.remove)db.prepare('DELETE FROM collection WHERE uid=? AND listing=? AND kind=?').run(uid,b.id,b.kind)
 else{
 if(!sourcing.some(x=>x.id===b.id)&&!db.prepare('SELECT 1 FROM approved_inventory WHERE id=?').get(b.id))return error(400,'Listing unavailable')
 if(b.kind==='compare'&&db.prepare("SELECT count(*) n FROM collection WHERE uid=? AND kind='compare'").get(uid).n>=4)return error(400,'Compare up to four listings.')
 db.prepare('INSERT OR REPLACE INTO collection(uid,listing,kind) VALUES(?,?,?)').run(uid,b.id,b.kind)
 db.prepare("DELETE FROM collection WHERE rowid IN (SELECT rowid FROM collection WHERE uid=? AND kind='recent' ORDER BY rowid DESC LIMIT -1 OFFSET 12)").run(uid)
 }
 }else if(b.action==='bookingTerms'){
 if(!uid||typeof b.id!=='string')return error(403,'Sign in to manage this booking.')
 const terms={}
 for(const key of ['provider','plate','cover','deposit','usage','handover','cancel']){
  if(typeof b[key]!=='string'||!b[key].trim()||b[key].length>120)return error(400,'Complete the hire details.')
  terms[key]=b[key].trim()
 }
 // Fill missing terms once. Never replace an agreed price, vehicle or saved terms.
 const changes=adminPortal&&staff.account(uid)?.admin&&b.id.startsWith('MD-BK-')
  ?db.prepare(`UPDATE landing_requests SET payload=json_set(payload,'$.hireTerms',json(?))
    WHERE reference=? AND kind='booking' AND json_extract(payload,'$.kind')='hire'
    AND json_extract(payload,'$.status') IN ('confirmed','paid') AND json_extract(payload,'$.hireTerms') IS NULL`).run(JSON.stringify(terms),b.id).changes
  :db.prepare(`UPDATE orders SET data=json_set(data,'$.item.terms',json(?))
    WHERE id=? AND seller=? AND state IN ('Confirmed','Paid') AND json_extract(data,'$.item.g')=1
    AND json_extract(data,'$.item.terms') IS NULL`).run(JSON.stringify(terms),b.id,uid).changes
 if(!changes)return error(403,'Only the provider can complete missing terms. Refresh to check the booking.')
 staff.agreementReady(b.id)
 }else if(b.action==='hireTerms'){
 const owner=staff.account(uid)
 if(!owner||owner.blocked)return error(403,'Sign in to manage your vehicle.')
 const row=db.prepare("SELECT data FROM listings WHERE id=? AND owner=? AND active=1").get(String(b.id),uid)
 const item=row&&JSON.parse(row.data)
 if(item?.g!==1)return error(400,'Choose your active hire listing.')
 const terms={}
 for(const key of ['provider','plate','cover','deposit','usage','handover','cancel']){
  if(typeof b[key]!=='string'||!b[key].trim()||b[key].length>120)return error(400,'Complete the hire details.')
  terms[key]=b[key].trim()
 }
 if(typeof b.name!=='string'||!b.name.trim()||b.name.length>65||!Number.isSafeInteger(b.price)||b.price<1||b.price>1e9)return error(400,'Check model and daily rate.')
 const changed=item.name!==b.name.trim()||item.terms?.plate!==terms.plate
 Object.assign(item,{name:b.name.trim(),price:b.price,terms,version:randomBytes(12).toString("hex")})
 db.exec('BEGIN IMMEDIATE')
 try{
  db.prepare('UPDATE listings SET data=? WHERE id=? AND owner=?').run(JSON.stringify(item),b.id,uid)
  if(changed)db.prepare('UPDATE moderation SET verified=0,photos=0 WHERE id=?').run(b.id)
  db.exec('COMMIT')
 }catch(err){db.exec('ROLLBACK');throw err}
 }else if(b.action==='provider'){
 if(!uid||staff.account(uid)?.role!=='Service provider')return error(403,'Choose the service provider account type first.')
 const fields=['business','area','specialty','reference'].map(k=>typeof b[k]==='string'?b[k].trim():'')
 if(fields.some(v=>v.length<2||v.length>120))return error(400,'Complete each business field using 2 to 120 characters.')
 db.prepare(`INSERT INTO providers VALUES(?,?,?,?,?,?)
 ON CONFLICT(uid) DO UPDATE SET business=excluded.business,area=excluded.area,specialty=excluded.specialty,reference=excluded.reference,revision=excluded.revision`).run(uid,...fields,random())
 db.prepare('UPDATE profiles SET verified=0 WHERE uid=?').run(uid)
 }else if(b.action==='contact'){
 if(!uid||!contact(b))return error(400,'Enter your full name and Kenyan mobile number.')
 db.prepare('INSERT OR REPLACE INTO contacts VALUES(?,?,?)').run(uid,...contact(b))
 }else if(b.action==='profile'){
 if(!uid||!roles.includes(b.role))return error(400,'Choose an account type.')
 db.prepare('UPDATE profiles SET role=?,verified=0 WHERE uid=? AND role<>?').run(b.role,uid,b.role)
 }else{
 if(b.action==='order'&&typeof b.id==='string'&&db.prepare('SELECT 1 FROM listings JOIN profiles ON owner=uid WHERE id=? AND blocked=1').get(b.id))return error(400,'Unavailable listing.')
 headers.origin=origin
 headers['content-type']='application/json'
 if(uid&&b.action==='order'&&limited('order:'+uid,5))return error(429,'Please wait before submitting another order.')
 if(uid&&b.action==='list'&&limited('list:'+uid,20))return error(429,'Please wait before posting again.')
 if(uid&&b.action==='list'&&[3,11].includes(b.g)&&!b.stock)return error(400,'Include stock quantity.')
 if(uid&&b.action==='list'&&[0,1].includes(b.g)&&!b.photo)return error(400,'Add a vehicle photo for review.')
 if(uid&&b.action==='order'){
 const saved=db.prepare('SELECT * FROM contacts WHERE uid=?').get(uid)
 if(saved){b.customer=saved.fullName;b.phone=saved.phone}
 b.clientEmail=staff.account(uid).email
 const phone=String(b.phone||'').replace(/[ ()-]/g,'').replace(/^0/,'+254')
 if(!/^\+254[17]\d{8}$/.test(phone))return error(400,'Enter a Kenyan mobile number beginning with 07, 01 or +254.')
 b.phone=phone
 }
 if(uid&&b.action==='list')b.providerName=db.prepare('SELECT fullName FROM contacts WHERE uid=?').get(uid)?.fullName
 if(uid&&b.action==='list'&&b.photo){
 const files=Array.isArray(b.photo)?b.photo:[b.photo]
 if(!files.length||files.length>20||files.some(x=>typeof x!=='string'||x.length>580000))return error(400,'Choose up to 20 valid photos.')
 const photos=[]
 try{
 for(const file of files){
 const image=sharp(Buffer.from(file,'base64'),{limitInputPixels:2000000})
 if(!['jpeg','png','webp'].includes((await image.metadata()).format))return error(400,'Unsupported photo format.')
 photos.push((await image.rotate().resize({width:1000,height:1000,fit:'inside',withoutEnlargement:true}).webp().toBuffer()).toString('base64'))
 }
 b.photo=photos
 }catch{return error(400,'Could not process one of the photos.')}
 }
 body=JSON.stringify(b)
 }
 }
 if(uid&&staff.account(uid)?.blocked)return error(403,'Account suspended.')
 if(uid)headers['oai-authenticated-user-id']=uid
 }
 const result=await worker.fetch(new Request(origin+(api?'/api':path),{method:body?'POST':'GET',headers,body}),{DB,notifyOrder:staff.notify})
 if(api&&result.ok){
 const data=await result.json()
 const account=staff.account(uid)
 if(account?.admin)data.companyOwner=true
 const visible=new Set(db.prepare('SELECT id FROM approved_inventory').all().map(r=>r.id))
 data.items=data.items.filter(x=>x.mine||visible.has(x.id)).map(x=>({...x,pending:!visible.has(x.id)}))
 staff.enrich(data,account&&{...account,admin:adminPortal&&account.admin})
 const quantities=new Map(db.prepare('SELECT * FROM remaining').all().map(r=>[r.id,r.units]))
 for(const item of data.items)if(quantities.has(item.id))item.stock=quantities.get(item.id)
 data.collection=uid?db.prepare('SELECT listing,kind FROM collection WHERE uid=? ORDER BY rowid DESC').all(uid):[]
 if(data.admin)data.admin.catalogue=sourcing.map(item=>({...item,owner:account.id}))
 if(data.admin)data.admin.integrations={email:mailReady,storage:persistent,payments:payments.enabled?process.env.MPESA_ENVIRONMENT:'Disabled'}
 data.mpesa=payments.enabled
 const latest=db.prepare('SELECT state FROM stk WHERE invoice=? ORDER BY rowid DESC LIMIT 1')
 for(const o of [...data.orders,...(data.admin?.orders||[])])o.checkout=latest.get(o.id)?.state
 const query=new URL(req.url,origin).searchParams
 if(query.has('document')){
  const doc=documentFor(data,query.get('id')||'',query.get('document'))
  if(!doc)return error(404,'Document unavailable.')
  if(limited('pdf:'+uid,80))return error(429,'Please wait before downloading more documents.')
  if(doc.o?.paid){
   const mobile=db.prepare("SELECT 1 FROM stk WHERE invoice=? AND state='Paid' AND receipt=?").get(doc.id,doc.o.ref)
   const cash=db.prepare("SELECT 1 FROM audit WHERE target=? AND action IN ('cash','recordPayment')").get(doc.id)
   doc.o.paymentMethod=mobile?'M-Pesa':cash?'Cash':'Recorded payment'
  }
  const bytes=await makePDF(doc)
  const mode=query.has('inline')?'inline':'attachment'
  return res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':mode+'; filename="MarvelDrive-'+doc.kind+'-'+doc.id+'.pdf"'}).end(bytes)
 }
 return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'private, no-store'}).end(JSON.stringify(data))
 }
 res.writeHead(result.status,Object.fromEntries(result.headers))
 res.end(Buffer.from(await result.arrayBuffer()))
 }catch(err){console.error(err.name);error(500,'Unable to complete request. Please try again.')}
}).listen(Number(process.env.PORT||4173),'0.0.0.0')

