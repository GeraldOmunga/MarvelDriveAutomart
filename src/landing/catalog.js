export const images={
 hero:'/landing/hero-bugatti.webp',

 port:'/landing/port.webp',shipping:'/landing/shipping.webp',customs:'/landing/customs.webp',parts:'/landing/parts.webp',
 workshop:'/landing/workshop.webp',repair:'/landing/repair.webp',detail:'/landing/detail.webp',
 gerald:'/landing/team-gerald.webp',cynthia:'/landing/team-cynthia.webp',nemson:'/landing/team-nemson.webp',shirlene:'/landing/team-shirlene.webp'
};

export const services=[
 ['repairs','General Repairs','Engine, brakes, electrical and full mechanical repairs.','wrench'],
 ['diagnostics','Computer Diagnostics','Advanced ECU scanning and fault diagnosis for all modern vehicles.','laptop'],
 ['tint','Window Tinting','Premium heat-rejection films applied with precision for comfort and style.','moon'],
 ['wrap','Vehicle Wrapping','Full-body and partial wraps in matte, gloss, chrome, and custom designs.','pen'],
 ['upholstery','Upholstery & Stitching','Custom leather interiors, seat repairs, and premium stitching work.','seat'],
 ['audio','Audio Installation','Car stereo, subwoofers, amplifiers, and full audio system upgrades.','speaker'],
 ['gps','Cameras & GPS','Reverse cameras, dash cams, and GPS tracking system installation.','camera'],
 ['ceramic','Ceramic Coating','Professional-grade paint protection that lasts for years.','sparkles']
].map(([id,name,description,icon])=>({id,name,description,icon}));
export const categories=[
 ['Cars For Sale','vehicles','car'],['Car Hire','hire','key'],['Importation','import','globe'],['Spare Parts','parts','wrench'],['Tires & Wheels','parts','wheel'],['Services','services','settings'],['Car Electronics','parts','battery'],['Detailing','services','sparkles']
];
export const parts=[['Engines','settings'],['Tires & Wheels','wheel'],['Body Parts','car'],['Batteries','battery'],['Lighting','bulb'],['Audio Systems','speaker'],['Performance','gauge'],['Accessories','package']];
export const advantages=[
 ['Vehicle information','Compare published specifications and ask for an independent inspection.','shield'],
 ['Delivery enquiries','Discuss destination and transport costs with your provider.','truck'],
 ['Customer support','Contact our Nairobi office for help with a request.','headphones'],
 ['Quotes in KSh','Check the agreed amount before making any payment.','wallet']
];
export const team=[['gerald','Gerald O.','FOUNDER & CEO'],['cynthia','CYNTHIA N.','SALES MANAGER'],['nemson','Nemson E.','IMPORTS SPECIALIST'],['shirlene','Shirlene D.','SERVICE MANAGER']];
export const reviews=[
 ['JM','James Mwangi','Imported Toyota Prado','Imported my Toyota Prado from Japan through MarvelDrive. The entire process was smooth, transparent, and delivered on time. Highly recommended!'],
 ['AH','Amina Hassan','Wedding Car Hire','Hired a Mercedes for my wedding — immaculate car, professional driver, and great pricing. MarvelDrive exceeded every expectation.'],
 ['KO','Kevin Otieno','Spare Parts Customer','Got genuine parts for my Mazda CX-5 at the best price in Nairobi. The team really knows their stuff and delivery was next day.']
];
export const money=n=>'KSh '+Math.round(n).toLocaleString('en-KE');
export const nav=[['HOME','home'],['MARKETPLACE','marketplace'],['CARS FOR SALE','vehicles'],['CAR HIRE','hire'],['SPARE PARTS','parts'],['IMPORTATION','import'],['SERVICES','services'],['CONTACT','contact']];

// Shared route catalogue: both the HTTP server and the frontend use these paths.
export const pagePaths=Object.freeze({roadside:'/roadside',company:'/marveldriveautomart',privacy:'/privacy',home:'/',vehicles:'/cars-for-sale',hire:'/car-hire',parts:'/spare-parts',import:'/importation',services:'/services',contact:'/contact',explore:'/explore',advantages:'/about',team:'/team',reviews:'/reviews'});
const pageTitles={company:'MarvelDrive Automart catalogue',roadside:'Towing and breakdown help',privacy:'Privacy and marketplace terms',home:'Your All-in-One Automotive Marketplace',vehicles:'Cars for Sale',hire:'Car Hire',parts:'Spare Parts',import:'Car Importation',services:'Automotive Services',contact:'Contact Us',explore:'Explore MarvelDrive',advantages:'About Us',team:'Meet the Team',reviews:'Customer Reviews'};
export function resolveLandingPage(pathname){
 const path=pathname.replace(/\/+$/,'')||'/';
 if(path==='/index.html'||path==='/landing/index.html')return {id:'home',title:pageTitles.home,path:'/'};
 const id=Object.keys(pagePaths).find(key=>pagePaths[key]===path);
 if(id)return {id,title:pageTitles[id],path};
 return null;
}

export function navigation(active){
 const anchor=(label,id)=>`<a href="${id==='marketplace'?'/marketplace':pagePaths[id]}" ${active===id?'class="active" aria-current="page"':''}>${label}</a>`
 const group=(title,links)=>`<div class="navCluster"><button type="button" aria-expanded="false" aria-controls="links-${title}" class="navTrigger${links.some(([,id])=>id===active)?' active':''}">${title}</button><div id="links-${title}" class="navPanel" hidden>${links.map(pair=>anchor(...pair)).join('')}</div></div>`
 return anchor('Home','home')+anchor('Marketplace','marketplace')+
 group('Vehicles',[['Cars for sale','vehicles'],['Car hire','hire'],['Importation','import']])+
 group('Services',[['All services','services'],['Spare parts','parts'],['Roadside help','roadside']])+anchor('Contact','contact')
}

export function setupNav(){
 let current,timer,hovered
 function close(){
  clearTimeout(timer)
  if(!current)return
  current.querySelector('button').setAttribute('aria-expanded','false')
  current.querySelector('.navPanel').hidden=true
  current=hovered=null
 }
 function open(group){
  close()
  current=group
  group.querySelector('button').setAttribute('aria-expanded','true')
  group.querySelector('.navPanel').hidden=false
 }
 document.addEventListener?.('pointerover',e=>{
  const group=e.target.closest('.navCluster')
  if(!group||e.pointerType!=='mouse'||getComputedStyle(group).position!=='relative')return
  clearTimeout(timer)
  if(current!==group){open(group);hovered=group}
 })
 document.addEventListener?.('pointerout',e=>{
  if(current&&current.contains(e.target)&&!current.contains(e.relatedTarget)&&hovered)timer=setTimeout(close,140)
 })
 document.addEventListener?.('click',e=>{
  const trigger=e.target.closest('.navTrigger')
  if(!trigger)return close()
  const group=trigger.parentElement
  if(group===current&&!hovered)return close()
  open(group)
 })
 document.addEventListener?.('focusin',e=>{if(current&&!current.contains(e.target))close()})
 document.addEventListener?.('keydown',e=>{
  if(current&&e.key==='Escape'){
   const trigger=current.querySelector('button')
   close();trigger.focus();e.stopImmediatePropagation()
  }
 },true)
}
// Local sourcing guides are separate from bookable stock. See PRICES.md.
export const sourcing=[
["rav4",0,"2019 Toyota RAV4",4400000,"XA50 · Ask for available trims and mileage.",null],
["vezel",0,"2019 Honda Vezel",2849000,"RU facelift · Ask for available trims and mileage.",null],
["xtrail",0,"2019 Nissan X-Trail 2.0",2550000,"T32 facelift · Ask for available trims and mileage.",null],
["forester",0,"2019 Subaru Forester",3250000,"SK · Ask for available trims and mileage.",null],
["fielder",0,"2019 Toyota Corolla Fielder",1835000,"E160 facelift · Ask for available trims and mileage.",null],
["c200",0,"2019 Mercedes-Benz C200",4300000,"W205 facelift · Ask for available trims and mileage.",null],
["fit",0,"2019 Honda Fit",1480000,"GK facelift · Ask for available trims and mileage.",null],
["engine",3,"Toyota 1NZ-FE complete engine",120000,"Confirm compatibility and delivery with our team.",0],
["tyre",3,"185/65R15 passenger tyre",9200,"Per tyre. Check load and speed ratings.",1],
["suv",3,"265/65R17 SUV tyre",11000,"Per tyre, up to KSh 15,600 depending on brand.",1],
["rim",3,"15-inch alloy rim · 4×100",30000,"Confirm set quantity and offset.",1],
["bumper",3,"Toyota Vitz front bumper 2009–11",12000,"Confirm compatibility and delivery with our team.",2],
["mirror",3,"Vitz folding mirror · 7 wires",10000,"Confirm compatibility and delivery with our team.",2],
["bulbs",3,"H4 halogen bulbs · 100W pair",800,"Confirm compatibility and delivery with our team.",4],
["speakers",3,"6.5-inch door speakers · 320W",15000,"Confirm compatibility and delivery with our team.",5],
["cone",3,"Washable sports air filter",2800,"Confirm compatibility and delivery with our team.",6],
["mats",3,"Universal rubber floor mats",2500,"Confirm compatibility and delivery with our team.",7],
["dash",3,"70mai A210 dash camera set",14000,"Confirm compatibility and delivery with our team.",7],
["holder",3,"Car phone holder",700,"Confirm compatibility and delivery with our team.",7],
["pump",3,"Ingco 12V tyre inflator",3999,"Confirm compatibility and delivery with our team.",1],
["blades",3,"24-inch wiper blades · pair",650,"Confirm compatibility and delivery with our team.",7],
["camera",3,"Reversing camera",999,"Confirm compatibility and delivery with our team.",7],
["plug",3,"NGK DILFR6F11G spark plug",2372,"Confirm compatibility and delivery with our team.",0],
["air",3,"Decose air filter · Nissan 16546-ED500",400,"Confirm compatibility and delivery with our team.",0],
["fog",3,"Round LED fog lights · pair",2000,"Confirm compatibility and delivery with our team.",4],
["fielder",1,"2019 Toyota Corolla Fielder",4000,"E160 facelift · Self-drive. Confirm year and dates.",null],
["prado",1,"2019 Toyota Prado TX",15000,"J150 facelift · Self-drive. Confirm year and dates.",null],
["cx5",1,"2019 Mazda CX-5",7000,"KF · Self-drive. Confirm year and dates.",null],

 ['prado',0,'2019 Toyota Land Cruiser Prado 2.7',5850000,'J150 facelift · Petrol SUV · 2.7 L. Ask about trim, mileage and service history.'],
 ['cx5',0,'2019 Mazda CX-5',2850000,'Five-seat SUV. Tell us your preferred engine and drivetrain.'],
 ['harrier',0,'2019 Toyota Harrier 2.0',3800000,'XU60 facelift · 2.0 L. Ask about trim and inspection options.'],
 ['vitz',1,'2019 Toyota Vitz facelift',3500,'Self-drive within Nairobi · 5 seats. Fuel excluded.'],
 ['noah',1,'2019 Toyota Noah facelift',7500,'Self-drive · 7 seats. Share your dates and pickup location.'],
 ['rav4',1,'2019 Toyota RAV4',8000,'Self-drive · 5 seats. Share your dates and destination.'],
 ['pads',3,'Front brake pad set',2750,'Toyota Vitz, Probox, Platz or Yaris · SZ5143. Confirm fit by chassis code.'],
 ['filter',3,'Spin-on oil filter',850,'Toyota 90915-10001 equivalent · MFC-112. Confirm your engine code.'],
 ['battery',3,'NS40 starter battery',4500,'12 V · 35 Ah. Confirm terminal layout and tray size before fitting.']
].map(([key,g,name,price,info,category])=>{
 const interest=['Cars For Sale','Car Hire','','Spare Parts'][g]
 const request=interest+' · '+name
 const ask='Please send me more photos.'
 const [year,make,...model]=name.split(' ')
 const gallery=g===3?['/landing/source-'+key+'.webp']:Array.from({length:8},(_,i)=>'/landing/source-'+key+'-'+i+'.webp')
 const group=parts[category??({battery:3,filter:0,pads:6})[key]]?.[0]
 return {id:'source-'+key+(g===1&&['fielder','prado','cx5'].includes(key)?'-hire':''),g,name,price,group,gallery,company:'MarvelDrive Automart',city:'Nairobi',info,sourcing:true,
  ...(g===0?{year:Number(year),make,model:model.join(' ')}:g===1?{hire:'Self-drive'}:{}),
  image:gallery[0],
  quote:'/contact?'+new URLSearchParams({interest,subject:request}).toString(),
  whatsapp:'https://wa.me/254717446017?text='+encodeURIComponent('Hello MarvelDrive, I am interested in '+request+'. '+ask)}
})

export const recovery=['Waiyaki Way','Mombasa Road','Jogoo Road','Outer Ring Road','Thika Road','Ngong Road','Langata Road','Mbagathi Way','Eastern Bypass'].map((road,i)=>{
 const type=['Rollback flatbed','Heavy wrecker','Wheel lift','Tilt tray','Boom recovery','Low loader','Compact flatbed','Heavy recovery','Breakdown van'][i]
 const subject=road+' · '+type+' · Please confirm availability, ETA and cost. Pickup, vehicle and destination: '
 return {road,type,image:'/landing/source-truck'+i+'.webp',quote:'/contact?'+new URLSearchParams({interest:'Other',subject}),whatsapp:'https://wa.me/254717446017?text='+encodeURIComponent(subject)}
})

export function views(x,href,detail=false){
 const photos=x.gallery||Array.from({length:x.photoCount||Number(!!x.hasPhoto)},(_,i)=>'/photo/'+encodeURIComponent(x.id)+'/'+i)
 if(!photos.length)return ''
 const attr=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
 const step=(direction,label)=>`<button type="button" class="mdStep" data-step="${direction}" aria-label="${label} photo"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="${direction<0?'M15 5l-7 7 7 7':'M9 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>`
 return `<div class="mdGallery${x.sourcing?' catalogueMedia':''}">
 <div class="mdStage">
 <button type="button" class="expandPhoto" aria-label="View full photo"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/></svg></button>
 <a class="mdCover" href="${detail?photos[0]:href}" ${detail?'target="_blank" rel="noopener"':''}><img draggable="false" loading="lazy" class="studio" src="${photos[0]}" alt="${attr(x.name)}"></a>
 ${photos.length>1?step(-1,'Previous')+step(1,'Next')+'<span class="mdCount" aria-live="polite">1 / '+photos.length+'</span>':''}
 </div>
 ${photos.length>1?'<div class="mdRail" '+(detail?'':'hidden')+'>'+photos.map((src,i)=>`<button type="button" aria-label="Photo ${i+1}" aria-pressed="${i===0}" data-view="${src}">${detail?'<img loading="lazy" alt="" src="'+src+'">':''}</button>`).join('')+'</div>':''}</div>`
}
export function selectView(){
 function enlarge(gallery,thumbnail){
  const review=thumbnail?Array.from(gallery.querySelectorAll('a img')):null
  let index=review?.indexOf(thumbnail)
  const dialog=document.createElement('dialog')
  dialog.id='photoViewer'
  dialog.setAttribute('aria-label','Full photo viewer')
  dialog.innerHTML=`<div class="photoCanvas"><img alt="" draggable="false"></div>
  <div class="photoControls"><button aria-label="Previous photo">‹</button><button aria-label="Zoom out">−</button><button aria-label="Reset zoom">100%</button><button aria-label="Zoom in">+</button><button aria-label="Next photo">›</button></div>
  <span aria-live="polite"></span><button class="exitPhoto" aria-label="Close viewer" autofocus>×</button>`
  const area=dialog.querySelector('.photoCanvas'),img=area.firstChild
  const [prev,minus,reset,plus,next,exit]=dialog.querySelectorAll('button')
  let scale=1,x=0,y=0,gesture
  const points=new Map()
  function draw(){
   const fit=Math.min(area.clientWidth/img.naturalWidth,area.clientHeight/img.naturalHeight)
   if(!Number.isFinite(fit))return
   const limit=(value,span)=>Math.max(-span,Math.min(value,span))
   x=limit(x,Math.max(0,(img.naturalWidth*fit*scale-area.clientWidth)/2))
   y=limit(y,Math.max(0,(img.naturalHeight*fit*scale-area.clientHeight)/2))
   img.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')'
   reset.textContent=Math.round(scale*100)+'%'
   minus.disabled=scale<=1
   plus.disabled=scale>=5
  }
  function zoom(value){scale=Math.max(1,Math.min(5,value));draw()}
  function show(delta){
   if(review)index=(index+delta+review.length)%review.length
   else if(delta)move(gallery,delta)
   const current=review?review[index]:gallery.querySelector('.mdCover img')
   img.alt=current.alt
   img.src=current.src
   dialog.querySelector('span').textContent=review?(index+1)+' / '+review.length:gallery.querySelector('.mdCount')?.textContent||''
   x=y=0
   zoom(1)
  }
  prev.hidden=next.hidden=review?review.length<2:!gallery.querySelector('.mdCount')
  prev.onclick=()=>show(-1)
  next.onclick=()=>show(1)
  minus.onclick=()=>zoom(scale/1.5)
  plus.onclick=()=>zoom(scale*1.5)
  reset.onclick=()=>zoom(1)
  exit.onclick=()=>dialog.close()
  img.onload=draw
  area.ondblclick=()=>zoom(scale>1?1:2)
  const distance=()=>{
   const [a,b]=points.values()
   return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))
  }
  area.onpointerdown=e=>{
   area.setPointerCapture(e.pointerId)
   points.set(e.pointerId,e)
   gesture={x,y,left:e.clientX,top:e.clientY,scale,gap:points.size===2?distance():0}
  }
  area.onpointermove=e=>{
   if(!points.has(e.pointerId)||!gesture)return
   points.set(e.pointerId,e)
   if(points.size===2&&gesture.gap)zoom(gesture.scale*distance()/gesture.gap)
   else if(points.size===1&&scale>1){
    x=gesture.x+e.clientX-gesture.left
    y=gesture.y+e.clientY-gesture.top
    draw()
   }
  }
  area.onpointerup=area.onpointercancel=e=>{
   points.delete(e.pointerId)
   if(gesture&&!gesture.gap&&scale===1&&e.type==='pointerup'){
    const dx=e.clientX-gesture.left
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(e.clientY-gesture.top))show(dx<0?1:-1)
   }
   gesture=null
  }
  dialog.onkeydown=e=>{
   e.stopPropagation()
   if(e.key==='ArrowLeft')show(-1)
   if(e.key==='ArrowRight')show(1)
   if(e.key==='+')plus.click()
   if(e.key==='-')minus.click()
  }
  const dismiss=()=>dialog.close()
  dialog.onclose=()=>{
   window.removeEventListener('resize',draw)
   window.removeEventListener('hashchange',dismiss)
   dialog.remove()
  }
  document.body.append(dialog)
  dialog.showModal()
  window.addEventListener('resize',draw)
  window.addEventListener('hashchange',dismiss)
  show(0)
 }

 let start
 const move=(gallery,step,chosen)=>{
  const buttons=Array.from(gallery.querySelectorAll('[data-view]'))
  if(!buttons.length)return
  const index=chosen?buttons.indexOf(chosen):(buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')+step+buttons.length)%buttons.length
  const button=buttons[index],cover=gallery.querySelector('.mdCover')
  cover.querySelector('img').src=button.dataset.view
  if(cover.target)cover.href=button.dataset.view
  gallery.querySelector('.mdCount').textContent=(index+1)+' / '+buttons.length
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
  const rail=button.parentElement
  if(!rail.hidden)rail.scrollLeft=button.offsetLeft-(rail.clientWidth-button.offsetWidth)/2
 }
 document.addEventListener?.('click',event=>{
  const thumb=event.target.closest('.inspect a')?.querySelector('img')
  if(thumb&&!event.ctrlKey&&!event.metaKey){
   event.preventDefault()
   return enlarge(thumb.closest('.inspect'),thumb)
  }
  const expand=event.target.closest('.expandPhoto,.mdCover[target]')
  if(expand&&!event.ctrlKey&&!event.metaKey){
   event.preventDefault()
   return enlarge(expand.closest('.mdGallery'))
  }
  const b=event.target.closest('[data-view],[data-step]')
  if(b)move(b.closest('.mdGallery'),Number(b.dataset.step),b.dataset.view?b:null)
 })
 document.addEventListener?.('keydown',event=>{
  const g=event.target.closest('.mdGallery')
  if(g&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();move(g,event.key==='ArrowLeft'?-1:1)}
 })
 document.addEventListener?.('touchstart',event=>{
  const stage=event.target.closest('.mdStage')
  start=stage&&event.touches.length===1?{stage,t:event.touches[0]}:null
 },{passive:true})
 document.addEventListener?.('touchend',event=>{
  if(!start)return
  const {stage,t}=start,point=event.changedTouches[0],dx=point.clientX-t.clientX
  start=null
  if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(point.clientY-t.clientY)*1.4)move(stage.parentElement,dx<0?1:-1)
 },{passive:true})
 document.addEventListener?.('load',event=>{
  const img=event.target
  if(img.matches?.('.mdCover img')){
   const ratio=img.naturalWidth/img.naturalHeight
   img.closest('.mdStage').style.aspectRatio=String(Math.max(0.92,Math.min(1.8,ratio<1?ratio*1.36:ratio)))
  }
 },true)
}
