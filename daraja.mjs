import {randomUUID} from 'node:crypto'
export function daraja(db,notify,env=process.env,request=fetch){
 const {MPESA_CONSUMER_KEY:key,MPESA_CONSUMER_SECRET:secret,MPESA_SHORTCODE:code,
 MPESA_PASSKEY:pass,MPESA_CALLBACK_URL:callback,MPESA_ENVIRONMENT:mode}=env
 const live=mode==='production'
 const enabled=Boolean(key&&secret&&pass&&/^\d{5,10}$/.test(code||'')&&
 /^https:\/\/[^/]+\/api\/daraja$/.test(callback||'')&&
 (mode==='sandbox'&&!env.RENDER||live&&env.MPESA_LIVE_APPROVED==='yes'))
 const host=live?'https://api.safaricom.co.ke':'https://sandbox.safaricom.co.ke'
 db.exec(`CREATE TABLE IF NOT EXISTS stk(id TEXT PRIMARY KEY,invoice TEXT,amount INTEGER,phone TEXT,mode TEXT,shortcode TEXT,state TEXT,checkout TEXT UNIQUE,merchant TEXT,receipt TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE UNIQUE INDEX IF NOT EXISTS stk_lock ON stk(invoice) WHERE state NOT IN ('Failed','Cancelled','Timeout');`)
 const get=id=>db.prepare('SELECT * FROM stk WHERE id=?').get(id)
 async function post(path,fields){
  const token=await request(host+'/oauth/v1/generate?grant_type=client_credentials',{headers:{Authorization:'Basic '+Buffer.from(key+':'+secret).toString('base64')},signal:AbortSignal.timeout(8000)})
  const access=(await token.json()).access_token
  if(!token.ok||!access)throw Error('Authorization failed')
  const Timestamp=new Date(Date.now()+10800000).toISOString().replace(/\D/g,'').slice(0,14)
  const Password=Buffer.from(code+pass+Timestamp).toString('base64')
  const res=await request(host+'/mpesa/stkpush'+path,{method:'POST',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify({BusinessShortCode:code,Password,Timestamp,...fields})})
  if(!res.ok)throw Error('Provider unavailable')
  return res.json()
 }
 async function start(invoice,buyer){
  const order=db.prepare("SELECT * FROM orders WHERE id=? AND buyer=? AND buyer<>seller AND state='Confirmed'").get(invoice,buyer)
  if(!enabled||!order||!Number.isSafeInteger(order.total)||order.total<=0)throw Error()
  const phone=JSON.parse(order.data).phone.replace(/^\+/,'').replace(/^0/,'254')
  if(!/^254[17]\d{8}$/.test(phone))throw Error()
  const id=randomUUID()
  db.prepare("INSERT INTO stk(id,invoice,amount,phone,mode,shortcode,state) VALUES(?,?,?,?,?,?,'Starting')").run(id,invoice,order.total,phone,mode,code)
  try{
   const r=await post('/v1/processrequest',{TransactionType:'CustomerPayBillOnline',Amount:order.total,PartyA:phone,PartyB:code,PhoneNumber:phone,CallBackURL:callback+'/'+id,AccountReference:id.replaceAll('-','').slice(0,12),TransactionDesc:'MarvelDrive'})
   if(String(r.ResponseCode)!=='0'||!r.CheckoutRequestID||!r.MerchantRequestID)throw Error()
   db.prepare("UPDATE stk SET state='Pending',checkout=?,merchant=? WHERE id=?").run(r.CheckoutRequestID,r.MerchantRequestID,id)
  }catch{
   db.prepare("UPDATE stk SET state='Review' WHERE id=?").run(id)
   throw Error()
  }
 }
 async function check(id,event){
  const t=get(id)
  if(!enabled||!t||t.mode!==mode||t.shortcode!==code||!t.checkout)throw Error()
  if(t.state!=='Pending')return
  if(event){
   if(event.CheckoutRequestID!==t.checkout||event.MerchantRequestID!==t.merchant)throw Error()
   if(String(event.ResultCode)==='0'){
    const m=Object.fromEntries(event.CallbackMetadata.Item.map(x=>[x.Name,x.Value]))
    if(Number(m.Amount)!==t.amount||String(m.PhoneNumber)!==t.phone||!/^[A-Z0-9]{8,20}$/.test(m.MpesaReceiptNumber||''))throw Error()
    db.prepare("UPDATE stk SET receipt=? WHERE id=? AND state='Pending' AND receipt IS NULL").run(m.MpesaReceiptNumber,id)
   }
  }
  const r=await post('query/v1/query',{CheckoutRequestID:t.checkout})
  if(r.CheckoutRequestID!==t.checkout||r.MerchantRequestID!==t.merchant||String(r.ResponseCode)!=='0')throw Error()
  const state=new Map([['0','Paid'],['1032','Cancelled'],['1037','Timeout'],['1','Failed']]).get(String(r.ResultCode))
  const current=get(id)
  if(!state||current.state!=='Pending'||state==='Paid'&&!current.receipt)return
  db.exec('BEGIN IMMEDIATE')
  try{
   db.prepare('UPDATE stk SET state=? WHERE id=?').run(state,id)
   if(state==='Paid'){
    const o=db.prepare("UPDATE orders SET state='Paid',ref=?,paid=? WHERE id=? AND total=? AND state='Confirmed' RETURNING *").get(current.receipt,new Date().toISOString(),t.invoice,t.amount)
    if(!o)throw Error()
    const item=JSON.parse(o.data).item
    notify({id:o.id,action:'payment',state,buyer:o.buyer,seller:o.seller,item:item.name,total:o.total,hire:item.g===1})
   }
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 return {enabled,start,check}
}
