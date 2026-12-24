import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {vehicles,hireCars,services,resolveLandingPage} from './src/landing/catalog.js'

const fileNames=['index.html','app.js','catalog.js','icons.js','styles.css']
const files=new Map(fileNames.map(name=>['/landing/'+name,readFileSync(new URL('./src/landing/'+name,import.meta.url))]))
// Self-host the hero artwork instead of depending on the old remote image.
files.set('/landing/hero-bugatti.webp',Buffer.from(readFileSync(new URL('./src/landing/hero-bugatti.webp.b64',import.meta.url),'utf8').trim(),'base64'))
for(const name of ['gerald','cynthia','nemson','shirlene']){
 const file='team-'+name+'.webp'
 files.set('/landing/'+file,Buffer.from(readFileSync(new URL('./src/landing/'+file+'.b64',import.meta.url),'utf8').trim(),'base64'))
}
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',webp:'image/webp'}
const json=(res,status,value)=>res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(JSON.stringify(value))
const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):''
const validEmail=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
const validPhone=v=>/^\+?[\d\s()-]{7,30}$/.test(v)&&v.replace(/\D/g,'').length>=7
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const fail=message=>{throw Object.assign(Error(message),{status:400})}

export function normalizeLandingRequest(body,booking){
 if(!body||typeof body!=='object'||Array.isArray(body))fail('Invalid request.')
 const email=clean(body.email,160),phone=clean(body.phone,40)
 if(!validEmail(email)||!validPhone(phone))fail('Enter a valid email address and phone number.')
 if(!booking){
  const firstName=clean(body.firstName,80),lastName=clean(body.lastName,80),message=clean(body.message,2000),interest=clean(body.interest,60)
  if(!firstName||!lastName||!message||!['Cars For Sale','Car Hire','Car Importation','Spare Parts','Vehicle Service','Other'].includes(interest))fail('Complete the required enquiry fields.')
  return {firstName,lastName,email,phone,message,interest,status:'new'}
 }
 const {kind,id,payment}=body
 const item=(kind==='sale'?vehicles:kind==='hire'?hireCars:kind==='service'?services:[]).find(v=>v.id===id)
 const name=clean(body.name,100),start=body.start,end=kind==='hire'?body.end:null
 if(!item||!name||!['mpesa','cash'].includes(payment))fail('Choose a valid vehicle or service and contact details.')
 if(!validDate(start)||start<today())fail('Choose a date from today onwards.')
 let duration=null,amount=kind==='sale'?50000:item.price
 if(kind==='hire'){
  if(!validDate(end)||end<=start)fail('Return date must be after pickup.')
  duration=(Date.parse(end)-Date.parse(start))/86400000
  if(duration>365)fail('Contact us for longer hire periods.')
  amount*=duration
 }
 // Do not transmit or persist national IDs, licences, or arbitrary payment status.
 return {kind,id,item:item.name,name,email,phone,start,end,duration,notes:clean(body.notes,1000),payment,amount,currency:'KES',paymentStatus:'unpaid',status:'pending_review'}
}

export function createLandingHandler({db,persistent,production,notify=async()=>false,limited=()=>false}){
 db.exec('CREATE TABLE IF NOT EXISTS landing_requests(reference TEXT PRIMARY KEY, created TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, notified INTEGER NOT NULL DEFAULT 0)')
 return async function handleLanding(req,res,path){
  const page=resolveLandingPage(path)
  if(page||path.startsWith('/landing/')||path.startsWith('/cars-for-sale/')){
   if(!['GET','HEAD'].includes(req.method)){json(res,405,{error:'Method not allowed'});return true}
   const key=page?'/landing/index.html':path
   const data=files.get(key)
   if(!data){json(res,404,{error:'Not found'});return true}
   const extension=key.split('.').pop()
   res.writeHead(200,{'Content-Type':types[extension],'Cache-Control':extension==='webp'?'public, max-age=86400':'no-cache','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'self'; img-src 'self' https://media.base44.com data:; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"})
   const preload=page?.id==='home'?'<link rel="preload" as="image" href="/landing/hero-bugatti.webp" fetchpriority="high">':''
   const body=page?data.toString('utf8').replace('<title>',preload+'<title>').replace(/<title>[^<]*<\/title>/,'<title>MarvelDrive Automart | '+page.title+'</title>'):data
   res.end(req.method==='HEAD'?undefined:body);return true
  }
  if(!['/api/landing/bookings','/api/landing/inquiries'].includes(path))return false
  if(req.method!=='POST'){json(res,405,{error:'Method not allowed'});return true}
  if(!persistent){json(res,503,{error:'Contact +254 717 446 017; enquiry storage unavailable.'});return true}
  const origin=(production?'https://':'http://')+req.headers.host
  if(req.headers.origin!==origin||req.headers['content-type']!=='application/json'){json(res,403,{error:'Invalid request'});return true}
  const ip=production?req.headers['x-forwarded-for']?.split(',').at(-1)?.trim():req.socket.remoteAddress
  if(limited('landing:'+ip,8)){json(res,429,{error:'Too many enquiries. Please try again later.'});return true}
  const chunks=[]
  let size=0
  for await(const chunk of req){if((size+=chunk.length)>16384){json(res,413,{error:'Request too large'});return true}chunks.push(chunk)}
  try{
   const booking=path.endsWith('bookings')
   let body
   try{body=JSON.parse(Buffer.concat(chunks))}catch{fail('Invalid request.')}
   const record=normalizeLandingRequest(body,booking),reference='MD-'+(booking?'BK-':'IN-')+randomUUID().slice(0,12).toUpperCase()
   db.prepare('INSERT INTO landing_requests(reference,created,kind,payload) VALUES(?,?,?,?)').run(reference,new Date().toISOString(),booking?'booking':'inquiry',JSON.stringify(record))
   let notified=false
   try{notified=await notify(reference,record);if(notified)db.prepare('UPDATE landing_requests SET notified=1 WHERE reference=?').run(reference)}catch{console.warn('Landing request notification failed')}
   json(res,201,{reference,notified:!!notified,status:record.status,...(booking?{amount:record.amount,currency:'KES',paymentStatus:'unpaid'}:{})})
  }catch(err){if(!err.status)console.warn('Landing request storage failed');json(res,err.status||500,{error:err.status?err.message:'Unable to record your enquiry. Contact +254 717 446 017.'})}
  return true
 }
}
