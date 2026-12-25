const groups=['Cars for Sale','Car Hire','Importation','Spare Parts','Mechanics','Mobile Services','Roadside','Workshop','Fleet Management','Vehicle Tracking','Service Records','Other products','Upgrades','Repairs']
const samples=[
[0,'Toyota Land Cruiser Prado',7900000,'2021 · Diesel · Automatic · 48,000 km'],
[0,'Range Rover Sport',11200000,'2020 · Petrol · Automatic · 54,000 km'],
[0,'Mazda CX-5',3200000,'2019 · Petrol · Automatic · 63,000 km'],
[1,'Mercedes-Benz E-Class',12500,'Automatic · 5 seats · Self-drive'],
[1,'Toyota Prado',15000,'4×4 · 7 seats · Self-drive'],
[1,'Toyota Vitz',3500,'Compact · 5 seats · Self-drive'],
[2,'Import a vehicle',0,'Specify make, model, year and budget. Request a landed cost estimate.'],
[2,'Import spare parts',0,'Include the OEM part number, quantity and vehicle model.'],
[3,'Front brake pads',5800,'Toyota Prado · front axle set'],
[3,'Oil filter',1450,'Mazda CX-5 · 2.0 petrol'],
[3,'Shock absorber',9200,'Toyota Hilux · rear · per unit'],
[3,'All-terrain tyre',21200,'265/65 R17 · per tyre'],
[4,'Atlas Garage',2500,'Toyota & Lexus · Diesel diagnostics · Westlands'],
[4,'Coast Motor Works',3000,'BMW & Mercedes · Electrical diagnostics · Nyali','Mombasa'],
[4,'Rift Auto Care',2000,'Mazda & Subaru · Suspension · Milimani','Nakuru'],
...[['Mobile mechanic',2500],['Mobile tinting',7500],['PPF wrap',0],['Accessory installation',2000],['Mobile tyre fitting',1500],['Mobile detailing',3500]].map(([n,p])=>[5,n,p,'On-site visit · specify vehicle and address']),
...['Breakdown recovery','Flatbed towing','Jump start','Fuel delivery','Puncture assistance','Vehicle lockout'].map(n=>[6,n,0,'Scheduled support · include pickup and destination']),
...['Pre-purchase inspection','Wheel alignment','Air conditioning','Bodywork & paint','EV battery diagnostics','Oil & filter service','GPS & dashcams','Ceramic coating','Insurance repair estimate','Transmission repair'].map(n=>[7,n,0,'Workshop appointment · describe your vehicle and needs']),
[8,'Fleet maintenance plans',0,'Scheduled servicing and downtime planning for company fleets.'],
[8,'Fleet operations review',0,'Driver allocation, running costs and fuel reporting.'],
[9,'GPS tracker installation',0,'Supply and fit a tracker for a vehicle you own or manage.'],
[9,'Fleet tracking setup',0,'Ask about location reports, geofences and subscription fees.'],
[10,'Service history review',0,'Organise existing workshop invoices and flag gaps in maintenance.'],
[10,'Maintenance schedule',0,'Build a service plan based on mileage and vehicle age.'],
[0,'Aston Martin Vantage',24500000,'2022 · Petrol · Automatic · 18,000 km'],
[0,'BMW M4',9200000,'2022 · Petrol · Automatic · 25,000 km'],
[0,'Ford Mustang',6800000,'2017 · Petrol · Automatic'],
[0,'Chevrolet Camaro',7500000,'2018 · Petrol · Automatic']
].map(([g,name,price,info,city='Nairobi'],i)=>({id:'demo'+i,g,name,price,info,city,demo:true}))
const fail=m=>{throw new Error(m)}
const clean=(v,n=160)=>typeof v==='string'&&v.trim()&&v.length<=n?v.trim():fail('Check all required fields and lengths.')
const num=(v,max=1000000000)=>Number.isSafeInteger(v)&&v>=1&&v<=max?v:fail('Invalid amount or quantity.')
const date=v=>{if(!/^\d{4}-\d\d-\d\d$/.test(v)||new Date(v).toISOString().slice(0,10)!==v||v<new Date(Date.now()+10800000).toISOString().slice(0,10))fail('Choose a valid date from today onwards.');return v}
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}})
export default {async fetch(req,{DB,notifyOrder=async()=>{}}){
const path=new URL(req.url).pathname
if(Object.hasOwn(assets,path))return new Response(Uint8Array.from(atob(assets[path]),c=>c.charCodeAt(0)),{headers:{'Content-Type':path.endsWith('woff2')?'font/woff2':'image/webp','Cache-Control':'public,max-age=86400'}})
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
const data={id,g,video:b.video?String(b.video):'',photoCount:Array.isArray(b.photo)?b.photo.length:b.photo?1:0,photo:b.photo,hasPhoto:!!b.photo,contact:clean(b.contact,80),name:clean(b.name,65),info:clean(b.info,650),city:clean(b.city,60),price:g>1&&g!==3&&g!==11&&b.price===0?0:num(b.price)}
result=await sql('INSERT INTO listings VALUES(?,?,?,1)',id,uid,JSON.stringify(data)).run()
}else if(b.action==='hide'){
result=await sql('UPDATE listings SET active=0 WHERE owner=? AND id=?',uid,b.id).run()
}else if(b.action==='order'){
const row=await sql('SELECT * FROM listings WHERE active=1 AND id=?',b.id).first()
const item=row?JSON.parse(row.data):samples.find(x=>x.id===b.id)
if(!item||row?.owner===uid)fail('Choose an available listing from another seller.')
if(item.g===1&&b.version!==undefined&&b.version!==(item.version||''))fail('Hire terms changed. Refresh and review before booking.')
delete item.photo
const start=item.g===1||item.g>=4&&item.g!==11?date(b.start):'',end=item.g===1?date(b.end):''
const qty=end?num((Date.parse(end)-Date.parse(start))/86400000,365):[3,11].includes(item.g)?num(b.qty,100):1
const data={item,qty,customer:clean(b.customer,80),phone:clean(b.phone,30),notes:clean(b.notes,400),created:new Date().toISOString()}
result=await sql('INSERT INTO orders(id,buyer,seller,item,state,start,end,total,data) VALUES(?,?,?,?,?,?,?,?,?)',id,uid,row?.owner||uid,item.demo?uid+":"+item.id:item.id,item.price?'Requested':'Quote requested',start,end,item.price*qty,JSON.stringify(data)).run()
if(row)mailEvent={id,buyer:uid,seller:row.owner,actor:uid,action:'order',item:item.name,state:item.price?'Requested':'Quote requested'}
}else{
const o=await sql('SELECT * FROM orders WHERE id=? AND (buyer=? OR seller=?)',b.id,uid,uid).first()
if(!o)fail('Order unavailable.')
const {item}=JSON.parse(o.data)
let state,total=o.total,paid=null,ref=null
if(b.action==='review'){
if(uid!==o.buyer||o.state!=='Paid'||item.demo)fail('Only customers with paid orders may review.')
result=await sql('INSERT OR IGNORE INTO feedback VALUES(?,?,?,?)',o.id,o.item,num(b.stars,5),clean(b.review,250)).run()
}else{
if(b.action==='cancel'&&['Requested','Quote requested','Quoted'].includes(o.state))state='Cancelled'
else if(b.action==='quote'&&o.seller===uid&&o.state==='Quote requested'){state='Quoted';total=num(b.total)}
else if((b.action==='accept'&&o.seller===uid&&o.state==='Requested')||(b.action==='agree'&&o.buyer===uid&&o.state==='Quoted'))state='Confirmed'
else if(b.action==='payment'&&o.state==='Confirmed'&&uid===o.seller){state='Paid';ref=clean(b.ref,80);paid=new Date().toISOString()}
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
 return {...item,contact:undefined,mine:r.owner===uid,reviews:ratings.filter(v=>v.item===r.id).map(({stars,review})=>({stars,review}))}})
if(!uid)return json({guest:true,groups,items:[...listings,...samples],orders:[],fleet:[],history:[],busy:(await sql("SELECT DISTINCT item FROM orders WHERE state IN ('Confirmed','Paid') AND buyer<>seller AND start=''").all()).results})
const orders=(await sql('SELECT * FROM orders WHERE buyer=? OR seller=? ORDER BY rowid DESC',uid,uid).all()).results.map(({buyer,seller,data,...o})=>({...o,...JSON.parse(data),reviewed:ratings.some(r=>r.id===o.id),selling:seller===uid,buying:buyer===uid}))
for(const o of orders)if(!['Confirmed','Paid'].includes(o.state)){delete o.item.contact;delete o.item.terms}
const busy=(await sql("SELECT item,start,end FROM orders WHERE state IN ('Confirmed','Paid') AND (buyer<>seller OR buyer=?)",uid).all()).results.map(b=>({...b,item:b.item.split(':').pop()}))
const fleet=(await sql('SELECT id,plate,name FROM fleet WHERE owner=? ORDER BY rowid DESC',uid).all()).results
const history=(await sql('SELECT m.* FROM maintenance m JOIN fleet f ON m.vehicle=f.id WHERE f.owner=? ORDER BY serviced DESC,m.rowid DESC',uid).all()).results
return json({fleet,history,groups,items:[...listings,...samples],orders,busy})
}catch(e){return json({error:/D1|SQL|undefined|binding/i.test(e.message)?'Database unavailable. Please retry.':e.message},400)}
}}
