import PDF from 'pdfkit'
import sharp from 'sharp'
const logo=await sharp('src/logo.png').resize(620).png().toBuffer()
const navy='#092147',blue='#094fa8',ink='#142a47',muted='#46617d',rule='#bed0e1'
const money=n=>!Number.isFinite(n)?'Pending':'KSh '+Number(n).toLocaleString('en-KE')
const date=v=>v?String(v).slice(0,10):'—'
const blank='________________________'
const clean=v=>String(v??'').replace(/[\x00-\x1f\x7f]+/g,' ').trim()
export function documentFor(data,id,kind){
 if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))return
 if(kind==='listing'){
  const x=data.admin?.listings.find(v=>v.id===id)||data.items.find(v=>v.mine&&v.id===id)
  if(x?.g===1)return {x,kind,id}
  return
 }
 const o=data.orders.find(v=>v.id===id)
 if(!o||!['Confirmed','Paid'].includes(o.state)||o.item.demo)return
 if(kind==='receipt'&&!o.paid||kind==='agreement'&&o.item.g!==1||o.staffView&&kind!=='agreement')return
 if(['receipt','invoice','agreement'].includes(kind))return {o,x:o.item,id,kind}
}
export function makePDF({o,x,id,kind}){
 const hire=kind==='agreement',listing=kind==='listing',receipt=kind==='receipt',legal=hire||listing
 const title={invoice:'INVOICE',receipt:'PAYMENT RECEIPT',listing:'VEHICLE LISTING AGREEMENT',agreement:'CAR HIRE AGREEMENT'}[kind]
 const t=x.terms||{},driver=o?.driver
 const status=legal?(!x.terms||hire&&!driver?'DRAFT  /  DO NOT SIGN':'FOR SIGNATURE'):o.paid?'PAID':'PAYMENT DUE'
 const pdf=new PDF({size:'A4',margin:0,info:{Title:title+' '+id}})
 const chunks=[]
 const output=new Promise((resolve,reject)=>{
  pdf.on('data',c=>chunks.push(c)).on('end',()=>resolve(Buffer.concat(chunks))).on('error',reject)
 })
 pdf.registerFont('body','node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf')
 pdf.registerFont('bold','node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf')
 const font=(size,bold=false)=>pdf.font(bold?'bold':'body').fontSize(size)
 function text(v,left,y,width,size=9,bold=false,color=ink,align='left'){
  font(size,bold).fillColor(color).text(clean(v),left,y,{width,align,lineGap:1})
 }
 function bar(y){pdf.moveTo(26,y).lineTo(569,y).strokeColor(rule).lineWidth(.6).stroke()}
 let page=0
 function header(){
  if(page++)pdf.addPage()
  pdf.rect(0,0,595.3,68).fill(navy)
  pdf.image(logo,25,7,{width:157})
  text('VILLAGE MARKET   /   NAIROBI',242,16,326,9,true,'white','right')
  text('+254 728 983 010     •     info@marveldriveautomart.com',195,33,373,9,false,'white','right')
  pdf.rect(0,68,595.3,3).fill(blue)
  text(title,26,85,380,18,true,navy)
  text(status,410,89,158,10,true,status.startsWith('DRAFT')?'#9f3904':blue,'right')
  text('REFERENCE   '+id,26,111,465,8,true,muted)
  text('PAGE  '+page,490,111,78,8,true,muted,'right')
  pdf.save().opacity(.085).image(logo,62,340,{width:470}).restore()
  pdf.rect(0,810,595.3,32).fill(navy)
  text('MARVELDRIVE AUTOMART',26,822,200,8,true,'white')
  text('marveldriveautomart.com     /     Nairobi, Kenya',225,820,344,9,false,'white','right')
 }
 header()
 let y=134
 function space(h){if(y+h>797){header();y=134}}
 function row(a,b){
  const width=b?265:543
  const cards=[a,b].filter(Boolean).map(([heading,lines])=>{
   const cells=lines.filter(Boolean).map(v=>{
    const [label,value]=Array.isArray(v)?v:['',v]
    const w=width-(label?96:20)
    const size=legal?8.9:10
    const h=Math.max(label?font(8,true).heightOfString(label,{width:73}):0,font(size).heightOfString(clean(value)||blank,{width:w,lineGap:1}))+(hire?3:6)
    return {label,value:clean(value)||blank,w,size,h}
   })
   return {heading,cells,h:(hire?27:32)+cells.reduce((s,c)=>s+c.h,0)}
  })
  const h=Math.max(...cards.map(v=>v.h))
  space(h)
  cards.forEach(({heading,cells},i)=>{
   const l=26+i*278
   pdf.roundedRect(l,y,width,h,4).lineWidth(.7).strokeColor(rule).stroke()
   pdf.roundedRect(l,y,width,20,3).fill(i?blue:navy)
   text(heading,l+9,y+4,width-18,9,true,'white')
   let top=y+(hire?23:26)
   for(const c of cells){
    if(c.label)text(c.label,l+9,top+2,73,8,true,muted)
    text(c.value,l+(c.label?86:10),top,c.w,c.size)
    top+=c.h
   }
  })
  y+=h+(hire?6:9)
 }
 const provider=t.provider||x.providerName||x.contact||'See listing contact'
 const party=['01    OWNER / HIRER',[['Provider',provider],['Registration',t.plate]]]
 const client=['02    CLIENT',[['Full name',o?.customer],['Phone',o?.phone],o?.clientEmail&&['Email',o.clientEmail],hire&&['Licence',driver?'****'+driver.suffix+'   /   expires '+driver.expiry:'Check pending'],hire&&driver&&['Checked',date(driver.checked)]]]
 if(!legal){
  row(['01    PROVIDER',[['Name / contact',provider],['Order date',date(o.created)]]],client)
  row(['03    ORDER DETAILS',[['Description',x.name],o.start&&['Dates',o.start+(o.end?' to '+o.end:'')],['Quantity',o.qty+' × '+money(o.total/o.qty)],['Total',money(o.total)]]])
  row(['04    PAYMENT RECORD',[['Amount paid',money(o.paid?o.total:0)],o.paid&&['Paid on',date(o.paid)],o.paid&&['Reference',o.ref],o.paid&&['Method',o.paymentMethod||'Recorded by provider'],['Balance',money(o.paid?0:o.total)]]])
  text(o.paid?'Thank you for your payment. Please keep this record.':'Please use your order reference when arranging payment.',26,y+10,543,12,true,blue)
  text('Marketplace record only. This is not a KRA tax invoice.',26,y+37,543,9,false,muted)
 }else{
  row(party,hire?client:['02    PLATFORM',['MarvelDrive Automart','info@marveldriveautomart.com','From signing until written withdrawal.']])
  row(['03    VEHICLE & PERIOD',[['Vehicle',x.name],hire&&['Pickup',o.start],hire&&['Return',o.end],['Handover',t.handover],hire&&o.notes&&['Notes',o.notes]]],
      ['04    CHARGES',[['Daily rate',money(hire?o.total/o.qty:x.price)],hire&&['Hire total',o.qty+' day(s)   /   '+money(o.total)],hire&&['Balance',money(o.paid?0:o.total)],hire&&o.paid&&['Payment',(o.paymentMethod||'Recorded')+' · '+o.ref],['Deposit',t.deposit],listing&&['Platform fee',null]]])
  row(['05    COVER & USE',[['Insurance',t.cover],['Fuel / distance',t.usage]]],['06    CANCELLATION & CHANGES',[['Refund terms',t.cancel],'Both parties must agree to changes in writing.']])
  if(hire){
   row(['07    DRIVING & RETURN',['The provider must supply a safe, registered car insured for paid hire and check the driver’s licence. Only approved, insured drivers may drive. No subletting, racing, impaired or illegal driving. Return on time. Agree extensions in writing first.']],
       ['08    INCIDENTS & LIABILITY',['Stop safely, get help and notify the provider promptly. Follow police and insurer instructions. The provider arranges assistance and covers normal wear and existing faults. The client pays agreed charges and documented losses from misuse or negligence, less insurance payments.']])
   row(['09    VEHICLE INSPECTION',[['Mileage out / in','_________   /   _________'],['Fuel out / in','_________   /   _________'],['Damage',null],['Tyres / keys',null]]],
       ['10    HANDOVER CHECKLIST',['Record condition with photos at pickup and return.','[  ] Spare wheel     [  ] Jack     [  ] Tools','[  ] First aid kit      [  ] Triangle      [  ] Extinguisher','Itemise deductions and refund the remaining deposit by the agreed deadline.']])
  }else{
   row(['07    LISTING TERMS',['The Hirer confirms authority to rent the vehicle, permits publication of photos, description and rates, and must maintain registration, roadworthiness and hire insurance. Report defects and availability changes promptly. MarvelDrive records requests. Each rental requires a separate agreement. Changes apply only to future requests.']],
       ['08    SETTLEMENT & WITHDRAWAL',['Record payments and refunds. Deduct only agreed charges and settle by the agreed deadline. Either party may withdraw by written notice. MarvelDrive may suspend unsafe or inaccurate listings. Honour existing bookings or arrange refunds and notify affected clients.']])
  }
  space(116)
  text('Protect personal data. Use it only for bookings, checks and claims. Discuss disputes first. Legal rights still apply.',26,y,543,8.5)
  text('Governing law and forum  ______________________________      Complete all blanks before signing. Each party keeps a copy.',26,y+16,543,8)
  bar(y+36)
  ;['OWNER / HIRER',hire?'CLIENT':'MARVELDRIVE REPRESENTATIVE','WITNESS'].forEach((name,i)=>{
   const l=26+183*i
   text(name,l,y+47,177,8,true,blue)
   text('Signature  __________________',l,y+70,177,9)
   text('Date          __________________',l,y+92,177,9)
  })
 }
 pdf.end()
 return output
}
