import assert from 'node:assert/strict'
import test from 'node:test'
import {DatabaseSync} from 'node:sqlite'

// Never use production credentials or make network requests during these tests.
delete process.env.RENDER
delete process.env.TEST_SMTP_PORT
process.env.RESEND_API_KEY='test-only-key'
process.env.SMTP_PASS='unused-test-password'
process.env.EMAIL_FROM='MarvelDrive Automart <notifications@marveldriveautomart.com>'
process.env.DB_PATH=':memory:'

const emails=[]
let accepted=true
const originalFetch=globalThis.fetch
globalThis.fetch=async (url,options)=>{
 assert.equal(url,'https://api.resend.com/emails')
 assert.equal(options.method,'POST')
 assert.equal(options.headers.Authorization,'Bearer test-only-key')
 const data=JSON.parse(options.body)
 emails.push(data)
 return new Response(JSON.stringify(accepted?{id:'mock-email-id'}:{message:'rejected'}),{status:accepted?200:403,headers:{'content-type':'application/json'}})
}
const {challenges,mailReady,notifyLandingRequest,notifyMarketplaceOrder}=await import('./codes.mjs')
const {db,DB}=await import('./db.mjs')
globalThis.assets={}
const {default:worker}=await import('./src/worker.js')
const address='client@example.test'
const sender=process.env.EMAIL_FROM
const codeFromLast=()=>emails.at(-1).text.match(/\b\d{8}\b/)[0]

test('verification and reset use the configured sender; codes expire and cannot be replayed',async()=>{
 const local=new DatabaseSync(':memory:')
 const codes=challenges(local)
 assert.equal(mailReady,true)
 await codes.issue(address,'register')
 assert.equal(emails.at(-1).from,sender)
 assert.equal(emails.at(-1).reply_to,'info@marveldriveautomart.com')
 assert.deepEqual(emails.at(-1).to,[address])
 assert.match(emails.at(-1).subject,/Verify your email/)
 const code=codeFromLast()
 assert.equal(codes.consume(address,'reset',code),false)
 assert.equal(codes.consume(address,'register','invalid'),false)
 assert.equal(codes.consume(address,'register',code),true)
 assert.equal(codes.consume(address,'register',code),false)
 await codes.issue(address,'reset')
 assert.match(emails.at(-1).subject,/Reset your password/)
 const reset=codeFromLast()
 local.prepare('UPDATE challenges SET expires=0').run()
 assert.equal(codes.consume(address,'reset',reset),false)
 await codes.issue(address,'reset')
 assert.equal(codes.consume(address,'reset',codeFromLast()),true)
 local.close()
})

test('provider rejection clears the challenge; configured Resend does not fall back to SMTP',async()=>{
 const local=new DatabaseSync(':memory:')
 const codes=challenges(local)
 accepted=false
 try{
  await assert.rejects(codes.issue(address,'register'),/Email delivery failed/)
  assert.equal(local.prepare('SELECT count(*) AS n FROM challenges').get().n,0)
  assert.equal(await notifyLandingRequest('MD-IN-TEST',{email:address}),false)
 }finally{
  accepted=true
  local.close()
 }
})

test('default sender uses verified root domain and foreign senders are rejected without making an API call',async()=>{
 delete process.env.EMAIL_FROM
 const defaultMail=await import('./codes.mjs?default-sender')
 assert.equal(await defaultMail.notifyLandingRequest('MD-IN-TEST',{email:address}),true)
 assert.equal(emails.at(-1).from,'MarvelDrive Automart <noreply@marveldriveautomart.com>')
 process.env.EMAIL_FROM='Other company <noreply@estanovah.com>'
 const invalid=await import('./codes.mjs?invalid-sender')
 const before=emails.length
 assert.equal(await invalid.notifyLandingRequest('MD-IN-TEST',{email:address}),false)
 assert.equal(emails.length,before)
 process.env.EMAIL_FROM=sender
})

test('booking requests and public enquiries go to the company inbox with no payment or booking confirmation',async()=>{
 assert.equal(await notifyLandingRequest('MD-IN-TEST',{email:address,interest:'Cars For Sale'}),true)
 assert.equal(emails.at(-1).from,sender)
 assert.deepEqual(emails.at(-1).to,['info@marveldriveautomart.com'])
 assert.match(emails.at(-1).subject,/Website enquiry/)
 assert.equal(await notifyLandingRequest('MD-BK-TEST',{kind:'hire',email:address,amount:5000,paymentStatus:'unpaid'}),true)
 assert.match(emails.at(-1).subject,/Booking request/)
 assert.match(emails.at(-1).text,/No funds were collected and no booking has been confirmed/)
})

test('real marketplace orders notify the correct accounts only after successful transitions',async()=>{
 db.exec('CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT UNIQUE,salt TEXT,hash BLOB)')
 db.prepare('INSERT INTO users(id,email) VALUES(?,?)').run('seller','seller@example.test')
 db.prepare('INSERT INTO users(id,email) VALUES(?,?)').run('buyer','buyer@example.test')
 const events=[]
 const notifyOrder=async event=>{
  const row=db.prepare('SELECT state FROM orders WHERE id=?').get(event.id)
  assert.equal(row.state,event.state)
  events.push(event)
  return notifyMarketplaceOrder(db,event)
 }
 async function call(uid,body,expected=200){
  const res=await worker.fetch(new Request('https://test/api',{method:'POST',headers:{'content-type':'application/json',origin:'https://test','oai-authenticated-user-id':uid},body:JSON.stringify(body)}),{DB,notifyOrder})
  const value=await res.json()
  assert.equal(res.status,expected,value.error)
  return value
 }
 const listing={action:'list',g:1,price:1200,contact:'seller contact',name:'Test hire',city:'Nairobi',info:'test vehicle'}
 const item=(await call('seller',listing)).items[0]
 let before=emails.length
 const {id,state}=(await call('buyer',{action:'order',id:item.id,start:'2090-01-04',end:'2090-01-07',notes:'test',phone:'test',customer:'Buyer'})).orders[0]
 assert.equal(state,'Requested')
 assert.equal(emails.length,before+2)
 assert.deepEqual(emails.slice(-2).map(e=>e.to[0]).sort(),['buyer@example.test','seller@example.test'])
 assert.deepEqual(emails.at(-1).to,['seller@example.test'])
 before=emails.length
 await call('other',{action:'accept',id},400)
 assert.equal(emails.length,before)
 await call('seller',{action:'accept',id})
 assert.equal(emails.length,before+2)
 assert.deepEqual(emails.slice(-2).map(e=>e.to[0]).sort(),['buyer@example.test','seller@example.test'])
 assert(emails.slice(-2).every(e=>e.subject.includes('confirmed')))
 before=emails.length
 await call('seller',{action:'accept',id},400)
 await call('buyer',{action:'payment',id,ref:'test'},400)
 assert.equal(emails.length,before)
 await call('seller',{action:'payment',id,ref:'test'})
 assert.equal(emails.length,before+2)
 assert(emails.slice(-2).every(m=>m.text.includes('/contract')&&m.text.includes('/paid')&&m.text.includes('Invoice:')))
 assert.match(emails.at(-1).text,/Check your receipt/);assert(emails.slice(-2).every(m=>m.html.includes('Download receipt')&&m.html.includes('Download hire agreement')&&m.html.includes('Download invoice')))
 assert.deepEqual(events.map(e=>e.action),['order','accept','payment'])

 // Public illustrative inventory is not a real third-party order.
 before=emails.length
 await call('buyer',{action:'order',id:'demo0',notes:'test',phone:'test',customer:'Buyer'},400)
 assert.equal(emails.length,before)

 // Quote and cancellation notifications are sent to the affected account.
 const quoteItem=(await call('seller',{...listing,g:2,name:'Import service',price:0})).items[0]
 const request=(await call('buyer',{action:'order',id:quoteItem.id,notes:'test',phone:'test',customer:'Buyer'})).orders[0]
 assert.equal(request.state,'Quote requested')
 await call('seller',{action:'quote',id:request.id,total:4500})
 assert.deepEqual(emails.at(-1).to,['buyer@example.test'])
 assert.match(emails.at(-1).subject,/quote is ready/)
 await call('buyer',{action:'cancel',id:request.id})
 assert.deepEqual(emails.at(-1).to,['seller@example.test'])
 assert.match(emails.at(-1).subject,/cancelled/)

 const secondRequest=(await call('buyer',{action:'order',id:quoteItem.id,notes:'test',phone:'test',customer:'Buyer'})).orders[0]
 await call('seller',{action:'quote',id:secondRequest.id,total:4500})
 before=emails.length
 await call('buyer',{action:'agree',id:secondRequest.id})
 assert.equal(emails.length,before+2)
 assert(emails.slice(-2).every(e=>e.subject.includes('confirmed')))

 const notice={id:'fixture',buyer:'buyer',seller:'seller',state:'Confirmed',item:'<b>Car</b>',hire:true,action:'agreement'}
 assert(await notifyMarketplaceOrder(db,notice))
 assert(emails.slice(-2).every(m=>m.html.includes('/contract?download=1')&&m.html.includes('&#60;b&#62;')&&!m.html.includes('/paid?')))
 assert(await notifyMarketplaceOrder(db,{...notice,action:'account',state:'Verified',hire:false}))
 assert.deepEqual(emails.at(-1).to,['buyer@example.test'])
 assert(emails.at(-1).html.includes('View account'))
 // Notification failure cannot make the persisted order appear unsuccessful.
 accepted=false
 try{
  const second=(await call('seller',{...listing,name:'Second hire'})).items[0]
  const value=await call('buyer',{action:'order',id:second.id,start:'2090-01-04',end:'2090-01-07',notes:'test',phone:'test',customer:'Buyer'})
  assert.equal(value.orders[0].state,'Requested')
  assert.equal(db.prepare('SELECT count(*) AS n FROM orders WHERE id=?').get(value.orders[0].id).n,1)
 }finally{accepted=true}
})

test.after(()=>{globalThis.fetch=originalFetch;db.close();delete globalThis.assets})
