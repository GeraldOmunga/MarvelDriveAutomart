import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {administration} from '../administration.mjs'
import {daraja} from '../daraja.mjs'
import {safeguards} from '../safeguards.mjs'
import {createLandingHandler} from '../landing.mjs'
const db=new DatabaseSync(':memory:')
db.exec("CREATE TABLE users(id TEXT,email TEXT); INSERT INTO users VALUES('s','seller@example.invalid')")
createLandingHandler({db})
const staff=administration(db)
safeguards(db)
safeguards(db)
const item={g:1,price:1500,hasPhoto:true,photoCount:1}
db.prepare("INSERT INTO listings VALUES('car','s',?,1)").run(JSON.stringify(item))
const order=(id,start='2090-05-01',end='2090-05-03')=>db.prepare("INSERT INTO orders VALUES(?,?,'s','car','Requested',?,?,3000,?,NULL,NULL)").run(id,id,start,end,JSON.stringify({item,phone:'+254712345678'}))
assert.throws(()=>order('a'),/unavailable/)
db.exec("INSERT INTO moderation VALUES('car',1,0,0)")
assert.throws(()=>order('a'),/unavailable/)
db.exec("UPDATE moderation SET photos=1")
order('a')
db.exec("UPDATE orders SET state='Confirmed'")
assert.throws(()=>order('b'),/unavailable/)
order('b','2090-05-03','2090-05-05')
db.exec("UPDATE orders SET state='Confirmed' WHERE id='b'")
const env={MPESA_CONSUMER_KEY:'fixture',MPESA_CONSUMER_SECRET:'fixture',MPESA_SHORTCODE:'123456',MPESA_PASSKEY:'fixture',MPESA_CALLBACK_URL:'https://test.invalid/api/daraja',MPESA_ENVIRONMENT:'sandbox'}
let sends=0,notifications=0
const ids={MerchantRequestID:'merchant',CheckoutRequestID:'checkout'}
const gateway=daraja(db,()=>notifications++,env,async(url,options)=>{
 if(url.includes('oauth'))return Response.json({access_token:'fixture'})
 if(url.includes('processrequest')){
  sends++
  assert.equal(JSON.parse(options.body).Amount,3000)
 }
 return Response.json({...ids,ResponseCode:'0',ResultCode:0})
})
await assert.rejects(gateway.start('a','b'))
await gateway.start('a','a')
await assert.rejects(gateway.start('a','a'))
assert.equal(sends,1)
const id=db.prepare('SELECT id FROM stk').get().id
const event={...ids,ResultCode:0,CallbackMetadata:{Item:[{Name:'Amount',Value:1},{Name:'PhoneNumber',Value:254712345678},{Name:'MpesaReceiptNumber',Value:'TESTREF123'}]}}
await assert.rejects(gateway.check(id,event))
await gateway.check(id)
assert.equal(db.prepare("SELECT state FROM orders WHERE id='a'").get().state,'Confirmed')
event.CallbackMetadata.Item[0].Value=3000
await gateway.check(id,event)
await gateway.check(id,event)
assert.equal(notifications,1)
assert.equal(db.prepare("SELECT state FROM orders WHERE id='a'").get().state,'Paid')
assert.throws(()=>db.exec("UPDATE orders SET state='Paid',ref='testref123' WHERE id='b'"),/UNIQUE/)
assert(!staff.act({admin:false},{command:'cash',id:'b',enable:true,ref:'NEWREF'}))
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
console.log('Review gate, rental boundaries, payment ownership, matching and replay checks passed (mock HTTP)')
db.prepare("INSERT INTO listings VALUES('part','s',?,1)").run(JSON.stringify({g:3,stock:2}))
db.exec("INSERT INTO moderation VALUES('part',1,0,0)")
for(const buyer of ['one','two']){
 db.prepare("INSERT INTO orders VALUES(?,?,'s','part','Requested','','',500,?,NULL,NULL)").run(buyer,buyer,JSON.stringify({item:{g:3},qty:2}))
}
db.exec("UPDATE orders SET state='Confirmed' WHERE id='one'")
assert.throws(()=>db.exec("UPDATE orders SET state='Confirmed' WHERE id='two'"),/stock/)
assert.equal(db.prepare("SELECT units FROM remaining WHERE id='part'").get().units,0)
console.log('Competing stock confirmations passed')
