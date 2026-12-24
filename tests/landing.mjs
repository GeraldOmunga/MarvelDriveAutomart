import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createServer} from 'node:http'
import {createLandingHandler,normalizeLandingRequest} from '../landing.mjs'
import {pagePaths,resolveLandingPage,vehicles} from '../src/landing/catalog.js'
const base={name:'Test Customer',email:'test@example.invalid',phone:'0712345678',start:'2090-01-04',payment:'mpesa'}
assert.equal(normalizeLandingRequest({...base,kind:'sale',id:'sclass',amount:1},true).amount,50000)
assert.equal(normalizeLandingRequest({...base,kind:'hire',id:'v8',end:'2090-01-07'},true).amount,36000)
assert.equal(normalizeLandingRequest({...base,kind:'service',id:'repairs'},true).amount,2500)
assert.throws(()=>normalizeLandingRequest({...base,kind:'hire',id:'v8',end:base.start},true))
assert.throws(()=>normalizeLandingRequest({...base,kind:'sale',id:'fake'},true))
const db=new DatabaseSync(':memory:')
let sent=[]
const handler=createLandingHandler({db,persistent:true,production:false,notify:async(ref,record)=>{sent.push({ref,record});return true}})
const server=createServer(async(req,res)=>{if(!await handler(req,res,new URL(req.url,'http://localhost').pathname))res.writeHead(200).end('existing marketplace')})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port
try{
 const html=await (await fetch(url)).text();assert.match(html,/MarvelDrive Automart/);assert.match(html,/\/landing\/app\.js/)
 const js=await (await fetch(url+'/landing/app.js')).text()
 assert.match(js,/marketplace#orders/);assert.match(js,/api\/landing\/bookings/)
 for(const [id,path] of Object.entries(pagePaths)){
  const response=await fetch(url+path)
  assert.equal(response.status,200,id)
  assert.match(await response.text(),new RegExp('MarvelDrive Automart [|] '+resolveLandingPage(path).title))
  const head=await fetch(url+path,{method:'HEAD'})
  assert.equal(head.status,200)
  assert.equal(await head.text(),'')
 }
 for(const vehicle of vehicles){
  const response=await fetch(url+'/cars-for-sale/'+vehicle.id)
  assert.equal(response.status,200)
  assert((await response.text()).includes(vehicle.name))
 }
 assert.equal((await fetch(url+'/cars-for-sale/missing')).status,404)
 assert.equal((await fetch(url+'/landing/missing.js')).status,404)
 assert.equal(await (await fetch(url+'/marketplace')).text(),'existing marketplace')
 assert.equal(await (await fetch(url+'/api')).text(),'existing marketplace')
 const post=(path,body,origin=url)=>fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)})
 const response=await post('/api/landing/bookings',{...base,kind:'sale',id:'sclass',identity:'PRIVATE-ID',amount:1,paymentStatus:'Paid'})
 assert.equal(response.status,201)
 const booking=await response.json();assert.equal(booking.amount,50000);assert.equal(booking.paymentStatus,'unpaid');assert.equal(booking.notified,true)
 const row=db.prepare('SELECT payload,notified FROM landing_requests WHERE reference=?').get(booking.reference)
 assert(!row.payload.includes('PRIVATE-ID'));assert.equal(row.notified,1);assert.equal(sent.length,1)
 assert.equal((await post('/api/landing/bookings',{...base,kind:'sale',id:'bad'})).status,400)
 assert.equal((await post('/api/landing/bookings',{...base,kind:'sale',id:'sclass'},'https://wrong.example')).status,403)
 assert.equal((await fetch(url+'/api/landing/bookings')).status,405)
 const inquiry=await post('/api/landing/inquiries',{firstName:'Demo',lastName:'Test',email:'test@example.invalid',phone:'0712345678',interest:'Cars For Sale',message:'Sample'})
 assert.equal(inquiry.status,201)
 assert.equal(db.prepare('SELECT count(*) n FROM landing_requests').get().n,2)
 console.log('Landing homepage, existing route delegation, booking amounts, payment safety, private storage, contact and origin validation passed.')
}finally{server.close();db.close()}

// Execute the client module with minimal DOM fixtures; no network or production
// requests are made. Verify every independent page renders only its own content.
let runId=0
async function render(path,hash='',search=''){
 let redirected=''
 const element=()=>({innerHTML:'',classList:{add(){},toggle(){}},addEventListener(){},querySelectorAll(){return []}})
 const header=element(),app=element(),footer=element(),modal=element()
 const contactForm=element()
 contactForm.elements={interest:{options:['Cars For Sale','Car Hire','Car Importation','Spare Parts','Vehicle Service','Other'].map(value=>({value})),value:''},message:{value:''}}
 globalThis.document={body:element(),title:'',querySelectorAll:()=>[],addEventListener(){},querySelector:s=>({'#header':header,'#app':app,'#footer':footer,'#modal':modal,'#contact-form':app.innerHTML.includes('id="contact-form"')?contactForm:null}[s]||null)}
 globalThis.location={pathname:path,hash,search,replace:v=>{redirected=v}}
 globalThis.window={scrollY:0,addEventListener(){}}
 await import('../src/landing/app.js?test='+ ++runId)
 return {header:header.innerHTML,main:app.innerHTML,footer:footer.innerHTML,redirected,contactForm}
}
for(const [id,path] of Object.entries(pagePaths)){
 const {header,main,footer}=await render(path)
 if(['home','vehicles','hire','parts','import','services','contact'].includes(id))assert(header.includes('href="'+path+'"'),id)
 assert(!/href="#(?:home|vehicles|hire|parts|import|services|contact|team|reviews|explore)"/.test(header+main+footer))
 if(id!=='home'){
  assert.equal((main.match(/<section\b/g)||[]).length,1,id)
  assert(main.includes('id="'+id+'"'),id)
 }
}
const details=await render('/cars-for-sale/sclass')
assert(details.main.includes('Mercedes-Benz S-Class')&&details.main.includes('data-book="sale:sclass"'))
const contact=await render('/contact','','?interest=Spare+Parts&subject=Engines')
assert.equal(contact.contactForm.elements.interest.value,'Spare Parts')
assert.equal(contact.contactForm.elements.message.value,'I am interested in Engines.')
assert.equal((await render('/','#import')).redirected,'/importation')
assert.equal((await render('/','#orders')).redirected,'/marketplace#orders')
console.log('Independent route response, client rendering, detail link, enquiry prefill and legacy bookmark checks passed.')
