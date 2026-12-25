import worker from './dist/server/index.js'
import {DB} from './db.mjs'
import assert from 'node:assert/strict'
async function call(user,b,status=200){
let r=await worker.fetch(new Request('https://test/api',{method:b?'POST':'GET',headers:{'content-type':'application/json',origin:'https://test','oai-authenticated-user-id':user},body:JSON.stringify(b)}),{DB})
let j=await r.json()
assert.equal(r.status,status,j.error);return j}
await call('',{action:'list'},401)
for(const g of [1,0,2,3,4,5,6,7,8,9,10,11,12,13]){
const item=(await call('seller',{action:'list',g,price:g===2?0:1200,contact:'seller phone',name:'Test',city:'Nairobi',info:'test'})).items[0]
const b={action:'order',id:item.id,start:'2090-01-04',end:'2090-01-07',notes:'test',phone:'test',customer:'A',qty:2}
const {id,total}=(await call('buyer',b)).orders[0]
assert.equal(item.contact,undefined);assert.equal(total,g===1?3600:g===2?0:[3,11].includes(g)?2400:1200)
await call('other',{action:'accept',id},400)
if(g===2){await call('seller',{action:'quote',total:12000,id});await call('buyer',{action:'agree',id})}
else await call('seller',{action:'accept',id})
await call('buyer',{action:'payment',ref:'test',id},400)
await call('seller',{action:'payment',ref:'test',id})
assert.equal((await call('buyer')).orders[0].state,'Paid')
assert.equal((await call('buyer')).orders[0].item.contact,'seller phone')
await call('buyer',{action:'review',id,stars:5,review:'Good'})
assert.equal((await call('other')).items[0].reviews.length,1)
await call('buyer',{action:'review',id,stars:5,review:'Duplicate'},400)
if(g<=1){
const second=(await call('other',b)).orders[0]
await call('seller',{action:'accept',id:second.id},400)
}
}
console.log('All categories passed')
const car=(await call('owner',{action:'vehicle',plate:'KAA 123A',vehicle:'Prado'})).fleet[0]
const log={action:'service',id:car.id,when:'2025-01-01',km:12345,cost:5000,work:'Oil change',next:'2026-01-01'}
await call('other',log,400)
const record=(await call('owner',log)).history[0]
assert.equal(record.cost,5000)
assert.equal((await call('other')).history.length,0)
assert.equal((await call('other')).fleet.length,0)
await call('other',{action:'removeService',id:record.id},400)
assert.equal((await call('owner',{action:'removeService',id:record.id})).history.length,0)
console.log('Vehicle privacy and maintenance tests passed')
const html=await (await worker.fetch(new Request('https://test/'),{DB})).text()
const nodes={},doc={querySelector:k=>nodes[k]??={value:'',classList:{toggle(){}}}}
const run=new Function('document','location','matchMedia','fetch','navigator',html.split('<script>')[1].split('</script>')[0].split('onhashchange=')[0]+`
db=arguments[5];ready=true
for(const r of ['home','8','9','10','sell']){
 location.hash='#'+r;render()
 arguments[6](r,main.innerHTML)
}`)
await call('seller',{action:'list',g:0,price:1200,contact:'test',name:'BMW M4',city:'Nairobi',info:'test'})
run(doc,{origin:'https://test'},()=>({matches:true}),null,{},await call('owner'),(r,h)=>{
if(r==='home'||r==='sell')for(const n of ['Fleet Management','Service Records','Vehicle Tracking'])assert(h.includes(n))
if(r==='home'){
 assert(h.includes('id="discover"')&&h.includes('categoryShelf')&&!h.includes('Marketplace listings'))
 assert(!/Every auto|class="benz"/i.test(h))
 assert(nodes['#nav'].innerHTML.includes('href="/marketplace" class="active"'))
 assert(h.includes('Explore services')&&h.includes('Roadside help')&&h.includes('BMW M4'))
 doc.querySelector('#featured').scrollIntoView=()=>{}
 doc.querySelector('#limit').value='100'
 doc.querySelector('#make').value='BMW'
 nodes['#make'].onchange()
 nodes['#finder'].onsubmit({preventDefault(){},stopPropagation(){}})
 assert(nodes['#found'].innerHTML.includes('BMW M4')&&!nodes['#found'].innerHTML.includes('Range Rover'))
 assert(h.includes('Find services')&&h.includes('Our services'))
}
if(r==='9')assert(nodes['#results'].innerHTML.includes('Test'))
if(r==='8'||r==='10')assert(h.includes('KAA123A'))
})
const contacts=html.split('<footer id="contact"')[1].split('</footer>')[0]
assert(contacts.includes('Contact us'))
assert(!/Share MarvelDrive|Follow us|wa.me\/\?text/.test(html))
assert(contacts.includes('Suite 808, Applewood Adams, Ngong Road, Nairobi, Kenya'))
assert(contacts.includes('P.O. Box 1233 Ngong Rd, Nairobi'))
assert(contacts.includes('https://maps.app.goo.gl/ptX8MfPrk13wFChZ8'))
assert(html.includes('--signal:#00d4f5') && html.includes('--background:#0b0e14'))
assert.equal(contacts.match(/<svg /g).length,6)
const profiles=[...contacts.matchAll(/href="https:\/\/([^"]+)" target="_blank" rel="noopener noreferrer" aria-label="([^"]+)"/g)]
assert.deepEqual(profiles.map(m=>m[1]),['www.facebook.com/share/1FNHdjDsX4/','www.instagram.com/marveldriveautomart/','www.tiktok.com/@marveldriveautomart','youtube.com/@marveldriveautomart-p9p','x.com/MarvelDr_A','wa.me/254717446017'])

const guest=await call('')
assert(guest.guest && guest.items.length>0)
for(const k of ['orders','history','fleet'])assert.deepEqual(guest[k],[])
assert(guest.items.every(x=>!x.contact&&!x.mine))
assert(!JSON.stringify(guest).includes('KAA123A'))
console.log('Guest access checks passed')
assert(html.includes('href="https://wa.me/254717446017"'))


// All authentication stages use the same branded surface without changing their inputs.
const renderAuth=new Function('document','location','matchMedia','fetch','navigator',html.split('<script>')[1].split('</script>')[0].split('onhashchange=')[0]+`
db=arguments[5];ready=true;verification=true
location.hash='#orders';render()
arguments[6]('login',main.innerHTML)
for(const mode of ['signup','forgot','register','reset'])arguments[6](mode,loginPanel(mode,'test@example.invalid'))
`)
renderAuth(doc,{origin:'https://test'},()=>({matches:true}),null,{},guest,(mode,h)=>{
 assert(h.includes('class="panel access"'))
 assert(h.includes('data-action="'+mode+'"'))
 assert(h.includes('type="email"'))
 if(['register','reset'].includes(mode)) assert(h.includes('autocomplete="one-time-code"'))
 if(['login','register','reset'].includes(mode)) assert(h.includes('type="password"'))
})
console.log('Unified theme and authentication view checks passed')
