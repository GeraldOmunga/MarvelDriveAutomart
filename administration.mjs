import {notifyMarketplaceOrder,recipientsFor} from './codes.mjs'
export const roles=['Client','Dealer','Hirer','Service provider']
export function administration(db,adminEmail){
 const owner=adminEmail?.trim().toLowerCase()
 const run=(s,...a)=>db.prepare(s).run(...a)
 const all=(s,...a)=>db.prepare(s).all(...a)
 const one=(s,...a)=>db.prepare(s).get(...a)
 db.exec(`
 CREATE TABLE IF NOT EXISTS contacts(uid TEXT PRIMARY KEY,fullName TEXT,phone TEXT);
 CREATE TABLE IF NOT EXISTS providers(uid TEXT PRIMARY KEY,business TEXT,area TEXT,specialty TEXT,reference TEXT,revision TEXT);
 CREATE TRIGGER IF NOT EXISTS provider_review AFTER UPDATE ON providers BEGIN
 UPDATE profiles SET verified=0 WHERE uid=NEW.uid;
 END;
 CREATE TABLE IF NOT EXISTS commissions(order_id TEXT PRIMARY KEY,amount INTEGER,agreement TEXT,actor TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS driver_checks(ref TEXT PRIMARY KEY,suffix TEXT,expiry TEXT,checked TEXT);
 CREATE TABLE IF NOT EXISTS profiles(uid TEXT PRIMARY KEY,role TEXT,verified INTEGER DEFAULT 0,blocked INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS moderation(id TEXT PRIMARY KEY,verified INTEGER DEFAULT 0,photos INTEGER DEFAULT 0,removed INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS audit(actor TEXT,action TEXT,target TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS deliveries(key TEXT PRIMARY KEY,event TEXT,attempts INTEGER DEFAULT 0,next INTEGER DEFAULT 0,sent INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS listings(id TEXT PRIMARY KEY,owner TEXT,data TEXT,active INTEGER);
 CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,buyer TEXT,seller TEXT,item TEXT,state TEXT,start TEXT,end TEXT,total INTEGER,data TEXT,paid TEXT,ref TEXT);
 INSERT OR IGNORE INTO profiles(uid,role) SELECT id,'Client' FROM users;`)
 function account(uid){
  const u=uid&&one('SELECT id,email,role,verified,blocked FROM users JOIN profiles ON id=uid WHERE id=?',uid)
  return u&&{...u,admin:!!owner&&u.email===owner&&!u.blocked}
 }
 function queue(event){
  if(event.buyer===event.seller)return
  for(const recipient of new Set(recipientsFor(event))){
   const key=event.id+':'+event.action+':'+recipient
   run('INSERT OR IGNORE INTO deliveries(key,event) VALUES(?,?)',key,JSON.stringify({...event,recipient}))
  }
  setImmediate(flush)
 }
 let busy=false
 async function flush(){
  if(busy)return
  busy=true
  try{
   for(const row of all('SELECT * FROM deliveries WHERE sent=0 AND attempts<6 AND next<=? ORDER BY rowid LIMIT 20',Date.now())){
    const event=JSON.parse(row.event)
    const ok=await notifyMarketplaceOrder(db,event)
    run('UPDATE deliveries SET attempts=attempts+1,sent=?,next=? WHERE key=?',Number(ok),Date.now()+60000*3**row.attempts,row.key)
   }
  }catch{console.warn('Notification queue unavailable')}
  finally{busy=false}
 }
 setInterval(flush,30000).unref()
 function agreementReady(id){
  if(!one('SELECT 1 FROM driver_checks WHERE ref=?',id))return
  const o=one("SELECT * FROM orders WHERE id=? AND state IN ('Confirmed','Paid')",id)
  if(o){
   const {item}=JSON.parse(o.data)
   if(item.g===1&&item.terms)queue({id,action:'agreement',state:o.state,buyer:o.buyer,seller:o.seller,item:item.name,hire:true,total:o.total})
  }else{
   const r=one("SELECT payload FROM landing_requests WHERE reference=? AND kind='booking'",id)
   const v=r&&JSON.parse(r.payload)
   const admin=one('SELECT id FROM users WHERE email=?',owner||'')
   if(v?.hireTerms&&admin)queue({id,action:'agreement',state:v.status,buyer:'guest',seller:admin.id,guestEmail:v.email,item:v.item,hire:true,total:v.amount})
  }
 }
 function act(user,b){
  if(!user?.admin||typeof b.id!=='string'||typeof b.enable!=='boolean')return false
  const id=b.id,on=Number(b.enable)
  db.exec('BEGIN IMMEDIATE')
  try{
   if(b.command==='commission'){
    const order=one("SELECT total FROM orders WHERE id=? AND buyer<>seller AND state='Paid'",id)
    if(!order||!Number.isSafeInteger(b.amount)||b.amount<1||b.amount>order.total||typeof b.ref!=='string'||!b.ref.trim()||b.ref.length>80)throw Error()
    run('INSERT INTO commissions(order_id,amount,agreement,actor) VALUES(?,?,?,?)',id,b.amount,b.ref.trim(),user.email)
   }else if(b.command==='driverCheck'){
    const hire=one("SELECT end FROM orders WHERE id=? AND buyer<>seller AND state IN ('Confirmed','Paid') AND json_extract(data,'$.item.g')=1",id)
     ||one("SELECT json_extract(payload,'$.end') AS end FROM landing_requests WHERE reference=? AND kind='booking' AND json_extract(payload,'$.kind')='hire' AND json_extract(payload,'$.status') IN ('confirmed','paid')",id)
    if(!hire)throw Error()
    if(on){
     if(typeof b.suffix!=='string'||!/^([A-Za-z0-9]{4})$/.test(b.suffix)||typeof b.expiry!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(b.expiry)||new Date(b.expiry).toISOString().slice(0,10)!==b.expiry||b.expiry<hire.end||b.expiry<new Date().toISOString().slice(0,10))throw Error()
     run('INSERT OR REPLACE INTO driver_checks VALUES(?,?,?,?)',id,b.suffix,b.expiry,new Date().toISOString())
     agreementReady(id)
    }else{
     run('DELETE FROM driver_checks WHERE ref=?',id)
     run("DELETE FROM deliveries WHERE sent=0 AND json_extract(event,'$.action')='agreement' AND json_extract(event,'$.id')=?",id)
    }
   }else if(['verifyAccount','block'].includes(b.command)){
    const target=account(id)
    if(b.command==='verifyAccount'&&on&&target?.role==='Service provider'){
     const profile=one('SELECT revision FROM providers WHERE uid=?',id)
     if(target.blocked||!profile||profile.revision!==b.revision)throw Error()
    }
    if(!target||target.admin&&b.command==='block')throw Error()
    run('UPDATE profiles SET '+(b.command==='block'?'blocked':'verified')+'=? WHERE uid=?',on,id)
    if(b.command==='verifyAccount'&&on!==target.verified){
     queue({id:'PROFILE-'+one('SELECT hex(randomblob(6)) AS code').code,action:'account',buyer:id,seller:user.id,state:on?'Verified':'Review required',item:target.role})
    }
    if(on&&b.command==='block')run('DELETE FROM sessions WHERE uid=?',id)
   }else if(['verifyPost','verifyPhoto','verifyGallery','remove'].includes(b.command)){
    const row=one("SELECT active,coalesce(json_extract(data,'$.photoCount'),json_extract(data,'$.hasPhoto'),0) n FROM listings WHERE id=?",id)
    if(!row)throw Error()
    run('INSERT OR IGNORE INTO moderation(id) VALUES(?)',id)
    if(b.command==='remove'){
     const m=one('SELECT removed FROM moderation WHERE id=?',id)
     if(!row.active&&!m.removed)throw Error()
     run('UPDATE moderation SET removed=? WHERE id=?',on,id)
     run('UPDATE listings SET active=? WHERE id=?',1-on,id)
    }else if(b.command==='verifyPost')run('UPDATE moderation SET verified=? WHERE id=?',on,id)
    else if(b.command==='verifyGallery'){
     if(!row.active||!Number.isInteger(row.n)||row.n<1||row.n>20||b.index!==row.n)throw Error()
     run('UPDATE moderation SET photos=? WHERE id=?',on?((1<<row.n)-1):0,id)
    }else{
     if(!Number.isInteger(b.index)||b.index<0||b.index>=row.n)throw Error()
     const bit=1<<b.index
     run('UPDATE moderation SET photos=(photos & ?) | ? WHERE id=?',~bit,on*bit,id)
    }
   }else if(b.command==='retry'){
    run('UPDATE deliveries SET attempts=0,next=0 WHERE key=? AND sent=0 AND attempts>=6',id)
    setImmediate(flush)
   }else if(b.command==='resolve'){
    run("UPDATE landing_requests SET payload=json_set(payload,'$.status',?) WHERE reference=? AND kind='inquiry'",on?'resolved':'new',id)
   }else if(b.command==='cash'){
    if(typeof b.ref!=='string'||!/^[a-zA-Z0-9_-]{4,80}$/.test(b.ref))throw Error()
    const o=one(`UPDATE orders SET state='Paid',ref=?,paid=? WHERE id=? AND buyer<>seller AND state='Confirmed' AND total>0 AND NOT EXISTS(SELECT 1 FROM stk WHERE invoice=orders.id AND state IN ('Starting','Pending','Review','Paid')) RETURNING *`,b.ref.toUpperCase(),new Date().toISOString(),id)
    if(!o)throw Error()
    const item=JSON.parse(o.data).item
    queue({id,action:'payment',state:'Paid',buyer:o.buyer,seller:o.seller,item:item.name,total:o.total,hire:item.g===1})
   }else if(['confirmBooking','recordPayment','declineBooking'].includes(b.command)){
    const row=one("SELECT * FROM landing_requests WHERE kind='booking' AND reference=?",id)
    const v=JSON.parse(row.payload)
    const pay=b.command==='recordPayment',decline=b.command==='declineBooking'
    if(v.status!==(pay?'confirmed':'pending_review'))throw Error()
    if(pay){
     if(v.payment!=='cash'||!(v.amount>0))throw Error()
     if(typeof b.ref!=='string'||!b.ref.trim()||b.ref.length>80)throw Error()
     v.ref=b.ref.trim();v.paid=new Date().toISOString();v.paymentStatus='paid'
    }
    if(!decline&&!pay&&v.kind==='hire'&&one(`SELECT 1 FROM landing_requests WHERE kind='booking' AND json_extract(payload,'$.id')=? AND json_extract(payload,'$.kind')='hire' AND json_extract(payload,'$.status') IN ('confirmed','paid') AND json_extract(payload,'$.start')<? AND json_extract(payload,'$.end')>?`,v.id,v.end,v.start))throw Error()
    v.status=pay?'paid':decline?'declined':'confirmed'
    run('UPDATE landing_requests SET payload=? WHERE reference=?',JSON.stringify(v),id)
    if(decline)queue({id,action:'cancel',state:'Declined',buyer:'guest',seller:user.id,guestEmail:v.email,item:v.item})
    else queue({id,action:pay?'payment':'accept',state:pay?'Paid':'Confirmed',buyer:'guest',seller:user.id,guestEmail:v.email,item:v.item,total:v.amount,hire:v.kind==='hire',deposit:v.kind==='sale'})
   }else throw Error()
   run('INSERT INTO audit(actor,action,target) VALUES(?,?,?)',user.email,b.command+(on?'':' off'),id+(b.command==='verifyPhoto'?' #'+(b.index+1):''))
   db.exec('COMMIT')
   return true
  }catch{db.exec('ROLLBACK');return false}
 }
 function enrich(data,user){
  const businesses=new Map(all("SELECT uid,business FROM providers JOIN profiles USING(uid) WHERE role='Service provider' AND verified=1 AND blocked=0").map(r=>[r.uid,r.business]))
  const owners=new Map(all('SELECT l.id,l.owner,p.role,p.verified,p.blocked,m.verified post,m.photos FROM listings l LEFT JOIN profiles p ON p.uid=l.owner LEFT JOIN moderation m ON m.id=l.id WHERE l.active=1').map(x=>[x.id,x]))
  data.items=data.items.filter(x=>!owners.get(x.id)?.blocked).map(x=>{
   const o=owners.get(x.id)
   return o?{...x,business:businesses.get(o.owner),verified:!!o.post,verifiedPhotos:o.photos||0,accountVerified:!!o.verified,role:o.role}:x
  })
  data.adminConfigured=!!owner
  if(!user)return
  data.profile={...one('SELECT fullName,phone FROM contacts WHERE uid=?',user.id),provider:user.role==='Service provider'?one('SELECT business,area,specialty,reference FROM providers WHERE uid=?',user.id):undefined,role:user.role,verified:!!user.verified,admin:user.admin}
  const requests=all("SELECT * FROM landing_requests WHERE ? OR (kind='booking' AND lower(json_extract(payload,'$.email'))=?) ORDER BY rowid DESC",Number(user.admin),user.email).map(r=>({...JSON.parse(r.payload),reference:r.reference,created:r.created}))
  for(const r of requests.filter(r=>['confirmed','paid'].includes(r.status))){
   data.orders.push({id:r.reference,company:true,state:r.paid?'Paid':'Confirmed',paid:r.paid,ref:r.ref,created:r.created,customer:r.name,clientEmail:r.email,phone:r.phone,notes:r.notes,start:r.start,end:r.end,qty:r.duration||1,total:r.amount,item:{name:r.item+(r.kind==='sale'?' · Reservation deposit':''),contact:'MarvelDrive Automart · info@marveldriveautomart.com',terms:r.hireTerms,g:r.kind==='hire'?1:r.kind==='sale'?0:7}})
  }
  // Use the original booking snapshot, even if the vehicle has since been edited.
  if(user.admin){
   const seen=new Set(data.orders.map(o=>o.id))
   for(const {id,state,start,end,total,data:payload} of all("SELECT id,state,start,end,total,data FROM orders WHERE buyer<>seller AND state IN ('Confirmed','Paid') AND json_extract(data,'$.item.g')=1")){
    if(!seen.has(id))data.orders.push({id,state,start,end,total,...JSON.parse(payload),staffView:true})
   }
  }
  const check=id=>one('SELECT suffix,expiry,checked FROM driver_checks WHERE ref=?',id)
  for(const o of data.orders)if(o.item.g===1&&['Paid','Confirmed'].includes(o.state))o.driver=check(o.id)
  if(user.admin)data.admin={self:user.id,
   commissions:all('SELECT * FROM commissions ORDER BY rowid DESC'),
   users:all("SELECT id,email,role,verified,blocked,business,area,specialty,reference,revision FROM users JOIN profiles ON id=profiles.uid LEFT JOIN providers ON providers.uid=id AND role='Service provider' ORDER BY users.rowid DESC"),
   listings:all("SELECT l.id,l.active,u.email,json_remove(l.data,'$.photo') detail,m.verified,m.photos,m.removed FROM listings l JOIN users u ON u.id=l.owner LEFT JOIN moderation m ON m.id=l.id ORDER BY l.rowid DESC").map(({detail,...rest})=>({...JSON.parse(detail),...rest})),
   orders:all("SELECT id,state,total,json_extract(data,'$.item.name') name,json_extract(data,'$.item.g') g,json_extract(data,'$.customer') customer,json_extract(data,'$.phone') phone,end FROM orders WHERE buyer<>seller ORDER BY rowid DESC").map(o=>({...o,driver:o.g===1?check(o.id):undefined})),
   requests,audit:all('SELECT * FROM audit ORDER BY rowid DESC LIMIT 100'),
   mail:all("SELECT key,attempts,sent,json_extract(event,'$.id') id,json_extract(event,'$.action') action FROM deliveries ORDER BY sent, rowid DESC LIMIT 100")
  }
 }
 return {account,act,enrich,notify:queue,agreementReady}
}
