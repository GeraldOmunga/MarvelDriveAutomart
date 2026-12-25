const groups=['Cars for Sale','Car Hire','Importation','Spare Parts','Mechanics','Mobile Services','Roadside','Workshop','Fleet Management','Vehicle Tracking','Service Records','Other products','Upgrades','Repairs']
const fail=m=>{throw new Error(m)}
const clean=(v,n=160)=>typeof v==='string'&&v.trim()&&v.length<=n?v.trim():fail('Check all required fields and lengths.')
const num=(v,max=1000000000)=>Number.isSafeInteger(v)&&v>=1&&v<=max?v:fail('Invalid amount or quantity.')
const date=v=>{if(!/^\d{4}-\d\d-\d\d$/.test(v)||new Date(v).toISOString().slice(0,10)!==v||v<new Date(Date.now()+10800000).toISOString().slice(0,10))fail('Choose a valid date from today onwards.');return v}
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}})
export default {async fetch(req,{DB,notifyOrder=async()=>{}}){
const path=new URL(req.url).pathname
if(Object.hasOwn(assets,path))return new Response(Uint8Array.from(atob(assets[path]),c=>c.charCodeAt(0)),{headers:{'Content-Type':path.endsWith('.mp4')?'video/mp4':path.endsWith('.png')?'image/png':path.endsWith('woff2')?'font/woff2':'image/webp','Cache-Control':'public,max-age=86400'}})
if(path==='/logo.png')return new Response(Uint8Array.from(atob(logo),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/png','Cache-Control':'no-cache'}})
if(path==='/art')return new Response(Uint8Array.from(atob(art),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/png','Cache-Control':'public,max-age=86400'}})
if(path!=='/api')return new Response(html,{headers:{'Content-Type':'text/html;charset=utf-8'}})
const uid=req.headers.get('oai-authenticated-user-id')
if(!uid&&req.method!=="GET")return json({error:'Sign in to access the marketplace.'},401)
try{
const sql=(s,...args)=>args.length?DB.prepare(s).bind(...args):DB.prepare(s)
await DB.batch([
sql('CREATE TABLE IF NOT EXISTS fleet(id TEXT PRIMARY KEY,owner TEXT,plate TEXT,name TEXT, UNIQUE(owner,plate))'),
sql('CREATE TABLE IF NOT EXISTS maintenance(id TEXT PRIMARY KEY,vehicle TEXT,serviced TEXT,km INTEGER,cost INTEGER,work TEXT,due TEXT)'),
sql('CREATE TABLE IF NOT EXISTS feedback(id TEXT PRIMARY KEY,item TEXT,stars INTEGER,review TEXT)'),sql('CREATE TABLE IF NOT EXISTS listings(id TEXT PRIMARY KEY,owner TEXT,data TEXT,active INTEGER)'),sql('CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,buyer TEXT,seller TEXT,item TEXT,state TEXT,start TEXT,end TEXT,total INTEGER,data TEXT,paid TEXT,ref TEXT)')])
const id=crypto.randomUUID()
if(req.method==='POST'){
if(req.headers.get('content-type')!=='application/json'||req.headers.get('origin')!==new URL(req.url).origin)fail('Invalid request.')
const b=await req.json()
let result,mailEvent
if(b.action==='vehicle'){
 const plate=clean(b.plate,20).toUpperCase().replace(/\s+/g,'')
 if(!/^[A-Z0-9-]{3,20}$/.test(plate))fail('Enter a valid registration.')
 const name=clean(b.vehicle,70)
 result=await sql('INSERT OR IGNORE INTO fleet(id,owner,plate,name) VALUES(?,?,?,?)',id,uid,plate,name).run()
 if(!result.meta.changes)fail('You already have a vehicle with this registration.')
}else if(b.action==='service'){
 const valid=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&new Date(v).toISOString().slice(0,10)===v
 if(!valid(b.when)||b.when>new Date(Date.now()+10800000).toISOString().slice(0,10))fail('Enter a valid past or current service date.')
 if(b.next&&(!valid(b.next)||b.next<=b.when))fail('Next service must be after this service.')
 const km=b.km===0?0:num(b.km,10000000),cost=b.cost===0?0:num(b.cost)
 result=await sql('INSERT INTO maintenance SELECT ?,id,?,?,?,?,? FROM fleet WHERE id=? AND owner=?',id,b.when,km,cost,clean(b.work,400),b.next||'',b.id,uid).run()
 if(!result.meta.changes)fail('Vehicle unavailable.')
}else if(b.action==='removeService'){
 result=await sql('DELETE FROM maintenance WHERE id=? AND vehicle IN (SELECT id FROM fleet WHERE owner=?)',b.id,uid).run()
 if(!result.meta.changes)fail('Record unavailable.')
}else if(b.action==='list'){

const g=groups[b.g]&&Number.isInteger(b.g)?b.g:fail('Select a category.')
if(b.video&&!/^[A-Za-z0-9_-]{11}$/.test(String(b.video)))fail('Invalid YouTube video.')
const data={id,g,providerName:b.providerName,video:b.video?String(b.video):'',photoCount:Array.isArray(b.photo)?b.photo.length:b.photo?1:0,photo:b.photo,hasPhoto:!!b.photo,contact:clean(b.contact,80),name:clean(b.name,65),info:clean(b.info,650),city:clean(b.city,60),price:g>1&&g!==3&&g!==11&&b.price===0?0:num(b.price)}
if([3,11].includes(g)&&b.stock!==undefined)data.stock=num(b.stock,1000000)
if(g<2){
 for(const k of ['make','model','fuel','gear','condition','category','hire'])if(b[k])data[k]=clean(b[k],60)
 if(b.year)data.year=num(b.year,new Date().getFullYear()+1)
 if(b.km!=null)data.km=b.km===0?0:num(b.km,9999999)
}
result=await sql('INSERT INTO listings VALUES(?,?,?,1)',id,uid,JSON.stringify(data)).run()
}else if(b.action==='hide'){
result=await sql('UPDATE listings SET active=0 WHERE owner=? AND id=?',uid,b.id).run()
}else if(b.action==='order'){
const row=await sql('SELECT * FROM listings WHERE active=1 AND id=?',b.id).first()
const item=row?JSON.parse(row.data):null
if(!item||row?.owner===uid)fail('Choose an available listing from another seller.')
if(item.g===1&&b.version!==undefined&&b.version!==(item.version||''))fail('Hire terms changed. Refresh and review before booking.')
delete item.photo
const start=item.g===1||item.g>=4&&item.g!==11?date(b.start):'',end=item.g===1?date(b.end):''
const qty=end?num((Date.parse(end)-Date.parse(start))/86400000,365):[3,11].includes(item.g)?num(b.qty,100):1
const data={item,qty,clientEmail:b.clientEmail,customer:clean(b.customer,80),phone:clean(b.phone,30),notes:clean(b.notes,400),created:new Date().toISOString()}
result=await sql('INSERT INTO orders(id,buyer,seller,item,state,start,end,total,data) VALUES(?,?,?,?,?,?,?,?,?)',id,uid,row.owner,item.id,item.price?'Requested':'Quote requested',start,end,item.price*qty,JSON.stringify(data)).run()
if(row)mailEvent={id,buyer:uid,seller:row.owner,actor:uid,action:'order',item:item.name,state:item.price?'Requested':'Quote requested'}
}else{
const o=await sql('SELECT * FROM orders WHERE id=? AND (buyer=? OR seller=?)',b.id,uid,uid).first()
if(!o)fail('Order unavailable.')
const {item}=JSON.parse(o.data)
let state,total=o.total,paid=null,ref=null
if(item.demo)fail('Archived example. No transactions allowed.')
if(b.action==='review'){
if(uid!==o.buyer||o.state!=='Paid'||item.demo)fail('Only customers with paid orders may review.')
result=await sql('INSERT OR IGNORE INTO feedback VALUES(?,?,?,?)',o.id,o.item,num(b.stars,5),clean(b.review,250)).run()
}else{
if(b.action==='cancel'&&['Requested','Quote requested','Quoted'].includes(o.state))state='Cancelled'
else if(b.action==='quote'&&o.seller===uid&&o.state==='Quote requested'){state='Quoted';total=num(b.total)}
else if((b.action==='accept'&&o.seller===uid&&o.state==='Requested')||(b.action==='agree'&&o.buyer===uid&&o.state==='Quoted'))state='Confirmed'
else if(b.action==='payment'&&o.state==='Confirmed'&&uid===o.seller){state='Paid';ref=clean(b.ref,80).toUpperCase();if(!/^[A-Z0-9_-]{4,80}$/.test(ref))fail('Enter a valid payment reference.');paid=new Date().toISOString()}
else fail('Action unavailable.')
result=await sql(`UPDATE orders SET state=?,total=?,paid=?,ref=? WHERE id=? AND state=? AND NOT EXISTS(SELECT 1 FROM orders other WHERE other.item=? AND other.id<>? AND other.state IN ('Confirmed','Paid') AND (?=0 OR (?=1 AND other.start<? AND other.end>?)))`,state,total,paid,ref,o.id,o.state,o.item,o.id,state==='Confirmed'?item.g:-1,state==='Confirmed'?item.g:-1,o.end,o.start).run()
if(!item.demo)mailEvent={id:o.id,buyer:o.buyer,seller:o.seller,actor:uid,action:b.action,item:item.name,state,total,hire:item.g===1}
}
}
if(!result.meta.changes)fail('Unavailable or overlapping dates. Refresh and try again.')
// Email failures must not undo completed transactions or create duplicate orders.
if(mailEvent){try{await notifyOrder(mailEvent)}catch{console.warn('Marketplace email notification failed')}}
}
const ratings=(await sql('SELECT * FROM feedback ORDER BY rowid DESC').all()).results
const listings=(await sql('SELECT id,owner,json_remove(data,\'$.photo\') AS data FROM listings WHERE active=1 ORDER BY rowid DESC').all()).results.map(r=>{
 const item=JSON.parse(r.data)
 if(item.terms&&r.owner!==uid){
  const {deposit,usage,handover,cancel}=item.terms
  item.terms={deposit,usage,handover,cancel}
 }
 return {...item,providerName:r.owner===uid?item.providerName:undefined,contact:undefined,mine:r.owner===uid,reviews:ratings.filter(v=>v.item===r.id).map(({stars,review})=>({stars,review}))}})
if(!uid)return json({guest:true,groups,items:listings,orders:[],fleet:[],history:[],busy:(await sql("SELECT DISTINCT item FROM orders WHERE state IN ('Confirmed','Paid') AND buyer<>seller AND start=''").all()).results})
const orders=(await sql('SELECT * FROM orders WHERE buyer=? OR seller=? ORDER BY rowid DESC',uid,uid).all()).results.map(({buyer,seller,data,...o})=>({...o,...JSON.parse(data),reviewed:ratings.some(r=>r.id===o.id),selling:seller===uid,buying:buyer===uid}))
for(const o of orders)if(!['Confirmed','Paid'].includes(o.state)){delete o.item.providerName;delete o.clientEmail;delete o.item.contact;delete o.item.terms}
const busy=(await sql("SELECT item,start,end FROM orders WHERE state IN ('Confirmed','Paid') AND (buyer<>seller OR buyer=?)",uid).all()).results.map(b=>({...b,item:b.item.split(':').pop()}))
const fleet=(await sql('SELECT id,plate,name FROM fleet WHERE owner=? ORDER BY rowid DESC',uid).all()).results
const history=(await sql('SELECT m.* FROM maintenance m JOIN fleet f ON m.vehicle=f.id WHERE f.owner=? ORDER BY serviced DESC,m.rowid DESC',uid).all()).results
return json({fleet,history,groups,items:listings,orders,busy})
}catch(e){return json({error:e.message.includes('payment_refs')?'Payment reference already recorded.':/D1|SQL|undefined|binding/i.test(e.message)?'Database unavailable. Please retry.':e.message},400)}
}}
