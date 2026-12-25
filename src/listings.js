const vehicleBrands='Abarth|Acura|Alfa Romeo|Alpine|Aston Martin|Audi|BAIC|Bajaj|Bentley|BMW|Bugatti|Buick|BYD|Cadillac|Changan|Chery|Chevrolet|Chrysler|Citroën|Cupra|Dacia|Daewoo|DAF|Daihatsu|Datsun|Dodge|Dongfeng|Ferrari|Fiat|Ford|Foton|Fuso|GAC|Geely|Genesis|GMC|Great Wall|Haval|Hino|Honda|Hyundai|Infiniti|Isuzu|Iveco|JAC|Jaguar|Jeep|Jetour|Kia|Lamborghini|Land Rover|Lexus|Lotus|Mahindra|MAN|Maserati|Mazda|McLaren|Mercedes-Benz|MG|MINI|Mitsubishi|Nissan|Opel|Peugeot|Porsche|Proton|RAM|Renault|Rolls-Royce|Scania|Škoda|Smart|SsangYong|Subaru|Suzuki|Tata|Tesla|Toyota|Volkswagen|Volvo|Wuling|XPeng|Zeekr'
const partGroups='Accessories|Air conditioning|Audio & electronics|Axles & drivetrain|Batteries|Belts & hoses|Body panels|Brakes|Cooling|Electrical & ignition|Engine|EV & charging|Exhaust|Filters|Fuel system|Glass & mirrors|Interior|Lighting|Lubricants|Safety|Sensors|Steering|Suspension|Transmission|Tyres & wheels|Wipers|Other'
const moreBrands='Aion|Aixam|Alpina|Arcfox|Ashok Leyland|Aston Martin|Auburn|Austin|Avatr|Baojun|Beijing|Bestune|Borgward|Brilliance|Bufori|Caterham|Chrysler|Citroen|Cupra|Daewoo|Deepal|Denza|DeLorean|Dodge|Dongfeng|DS|Eicher|FAW|Farizon|Fisker|Force|Forthing|Freightliner|GAC|Geely|Ginetta|Gonow|Great Wall Motors|GWM|Haima|Higer|Holden|Hongqi|Hummer|Ineos|International|Jaecoo|JMC|Jinbei|KAMAZ|Kenworth|King Long|Koenigsegg|Lada|Lancia|Leapmotor|Li Auto|Lifan|Lincoln|Lucid|Lynk & Co|Mack|Mahindra|MAN|Maruti Suzuki|Maxus|Maybach|Mercury|Mitsubishi Fuso|Morgan|Neta|NIO|Oldsmobile|Omoda|Ora|Pagani|Perodua|Peterbilt|Peugeot|Plymouth|Polestar|Pontiac|RAM|Range Rover|Rivian|Rover|Saab|Saturn|Scion|SEAT|Shacman|Sinotruk|Skywell|Solaris|SsangYong|Tank|Tata Daewoo|Tazzari|UD Trucks|Vauxhall|VinFast|Wey|Wiesmann|Yangwang|Yutong|Zotye'
const listingTypes=[[0,'Car for sale','car'],[1,'Car for hire','key'],[3,'Spare parts','settings'],[11,'Accessories & products','package'],[13,'Repairs','wrench'],[12,'Upgrades','sparkles'],[2,'Importation','globe'],[4,'List a service','truck']]
function reviewId(value){
 if(!value)return ''
 try{
 const u=new URL(value)
 if(!['http:','https:'].includes(u.protocol))return null
 const host=u.hostname.replace(/^(www|m)\./,'')
 const id=host==='youtu.be'?u.pathname.slice(1):host==='youtube.com'?
 (u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/)?.[1]):null
 if(id&&/^[\w-]{11}$/.test(id))return id
 }catch{}
 return null
}
function listingTools(x){
 return '<div class="listingLinks">'+
 (x.video?'<a target="_blank" rel="noopener" href="https://youtu.be/'+e(x.video)+'">▶ Watch review</a>':'')+
 '<button type="button" onclick="shareListing(this)" value="'+e(x.id)+'">Share link ↗</button></div>'
}
async function shareListing(button){
 const url=location.origin+'/marketplace#listing/'+button.value
 try{
  if(navigator.share)return await navigator.share({url})
  await navigator.clipboard.writeText(url)
  button.textContent='Link copied ✓'
 }catch(err){if(err.name!=='AbortError')prompt('Copy this listing link',url)}
}
function seller(){
 main.innerHTML=`<section><p class="sub">${link('provider','Service provider registration & verification →','accent')}</p><div class="editor panel"><small class="accent" id="progress">STEP 1 OF 4</small>
 <h2 id="stepTitle">What are you listing?</h2>
 <form data-action="list" novalidate oninput="updateListing(this)">
 <div class="choices">${listingTypes.map(([g,title,symbol])=>'<button type="button" onclick="pickType(this.form,'+g+')">'+listingIcon(symbol,26)+title+'</button>').join('')}</div>
 <div id="editorBody"></div>
 </form></div>
 <div id="myListings" class="row">${heading('My listings')}${link('agreements','Agreements','btn outline')}${link('orders','Orders & invoices','accent')}</div>
 <div class="grid">${db.items.filter(x=>x.mine).map(card).join('')||'No active listings.'}</div>
 <p class="sub">Other services include Mechanics, Mobile Services, Roadside, Workshop, Fleet Management, Vehicle Tracking and Service Records.</p></section>`
}
function pickType(f,g){
 if(f.dataset.type!==String(g)){
 f.dataset.type=g
 f.images=[]
 const car=g<2,part=g===3,product=g===11,service=!car&&!part&&!product
 const choose=(label,name,values)=>'<label>'+label+'<select name="'+name+'" required>'+options(values.split('|'),'Choose…')+'</select></label>'
 const compatible=car||part?'<label>'+(car?'Car brand':'Fits brand (optional)')+'<input list="brands" name="make" maxlength="30" placeholder="Search or type a make" '+(car?'required':'')+'></label><datalist id="brands">'+options((vehicleBrands+'|'+moreBrands).split('|'),'')+'</datalist><label>Model<input name="model" maxlength="28" '+(car?'required':'')+'></label><label>Year<input name="year" type="number" min="1886" max="'+(new Date().getFullYear()+1)+'" '+(car?'required':'')+'></label>':''
 const catalog=part?partGroups+'|Clutch|Differentials|Engine mounts|Gaskets & seals|Hubs & bearings|Hydraulics|Infotainment|Off-road equipment|Paint & trim|Radiators|Seats|Turbochargers|Wipers & washers':
 product?'Car care|Tools|Electronics|Accessories|Lubricants|Safety equipment|Other':
 g===12?'Audio|Body kit|Interior|Lighting|Performance|Suspension|Wheels|Wraps & tint|Other':
 g===13?'Bodywork|Brakes|Diagnostics|Electrical|Engine|Glass|Suspension|Transmission|Tyres|Other':''
 f.querySelector('#editorBody').innerHTML=`
 <div class="stage form">
 ${g===4?'<label>Service<select name="g">'+[4,5,6,7,8,9,10].map(i=>'<option value="'+i+'">'+categories[i]+'</option>').join('')+'</select></label>':'<input type="hidden" name="g" value="'+g+'">'}
 ${catalog?choose(part?'Parts category':'Category','category',catalog):''}
 ${car?'':field(service?'Service title':part?'Part name':'Product name','name','maxlength="65"')}
 ${compatible}
 ${car?choose('Transmission','gear','Automatic|Manual|CVT|Other')+choose('Fuel','fuel','Petrol|Diesel|Hybrid|Electric|Plug-in hybrid|Other')+(g===1?choose('Hire option','hire','Self-drive|With driver|Either'):'<label>Mileage (km)<input name="km" type="number" min="0" max="9999999"></label>'):''}
 ${car?choose('Condition','condition','New|Locally used|Foreign used'):''}
 ${part||product?field('Units in stock','stock','type="number" min="1" max="1000000"'):''}
 ${part||product?choose('Condition','condition','New|Used|Refurbished'):''}
 ${part?'<label>Part number<input name="sku" maxlength="40"></label>':''}
 ${field((g===1?'Daily rate':service?'Service fee':car?'Sale price':'Unit price')+' (KSh)','price','type="number" min="'+(service?0:1)+'" max="1000000000"')}
 ${field('City or area','city','maxlength="60"')}
 ${service?'<small class="wide">Enter 0 for a custom quote.</small>':''}
 <label class="wide">Description<textarea name="info" maxlength="400" required placeholder="Include specifications or terms. Keep contact details private."></textarea></label>
 ${field('Private phone or email','contact','maxlength="80"')}
 <small>Only shared on order confirmation.</small></div>
 <div class="stage">
 <label class="upload">${listingIcon("camera",23)} Add photos · Up to 20<input type="file" multiple accept="image/jpeg,image/png,image/webp" name="photo" onchange="addListingPhotos(this)"></label>
 <small role="status" id="photoStatus">JPEG, PNG or WebP. Select a thumbnail to set the cover.</small>
 <div class="photoStrip" id="thumbs"></div>
 <label>YouTube review (optional)<input name="video" type="url" maxlength="500" placeholder="https://youtu.be/…"></label></div>
 <div class="stage"><p>Check the buyer preview below before submitting.</p></div>
 <div class="row"><button class="btn outline" type="button" onclick="listingStep(this.form,this.form.stepIndex-1)">Back</button><button id="nextListing" class="btn">Continue →</button></div>
 <div id="buyer"><small class="accent">BUYER PREVIEW</small><img alt="Cover photo" hidden><div class="previewText"></div><div class="photoStrip" id="previewGallery"></div></div>`
 }
 listingStep(f,1)
}
function listingStep(f,i){
 f.stepIndex=i
 f.querySelector('.choices').hidden=i!==0
 f.querySelector('#editorBody').hidden=i===0
 f.querySelectorAll('.stage').forEach((el,n)=>el.hidden=n+1!==i)
 $('#progress').textContent='STEP '+(i+1)+' OF 4'
 $('#stepTitle').textContent=['What are you listing?',categories[f.dataset.type],'Photos & video','Review your listing'][i]
 $('#nextListing').textContent=i===3?'Submit for review':'Continue →'
 updateListing(f)
 $('.editor').scrollIntoView({block:'start'})
}
function listingData(f){
 const v=Object.fromEntries(new FormData(f)),g=Number(v.g)
 const vehicle=[v.year,v.make,v.model].filter(Boolean).join(' ').trim()
 const specs=[v.category,v.condition,v.sku&&'Part #'+v.sku,g===3&&vehicle&&'Fits '+vehicle,v.gear,v.fuel,v.km&&v.km+' km',v.hire,v.info].filter(Boolean)
 return {action:'list',g,...(g<2?{make:v.make,model:v.model,gear:v.gear,fuel:v.fuel,year:Number(v.year),km:v.km?Number(v.km):null,condition:v.condition,category:v.category,hire:v.hire}:{}),...([3,11].includes(g)?{stock:Number(v.stock)}:{}),name:g<2?vehicle:v.name,city:v.city,price:Number(v.price),info:specs.join(' · '),contact:v.contact,video:reviewId(v.video.trim()),photo:f.images.length?f.images.map(x=>x.split(',')[1]):undefined}
}
function updateListing(f){
 if(!f.stepIndex)return
 const x=listingData(f)
 f.elements.video.setCustomValidity(x.video===null?'Paste a valid YouTube video link.':'')
 $('#buyer .previewText').innerHTML='<h3>'+e(x.name||categories[x.g])+'</h3><strong class="accent">'+(f.elements.price.value?cash(x.price)+(x.g===1?' / day':''):'Price pending')+'</strong><p>'+e(x.city)+'</p><p class="sub">'+e(x.info)+'</p>'+(x.video?'<a class="accent" target="_blank" rel="noopener" href="https://youtu.be/'+x.video+'">▶ Watch review</a>':'')
}
async function addListingPhotos(input){
 const f=input.form,files=[...input.files],status=$('#photoStatus')
 input.value=''
 if(files.length+f.images.length>20){status.textContent='Choose up to 20 photos in total.';return}
 input.disabled=true
 f.querySelectorAll('button').forEach(b=>b.disabled=true)
 status.textContent='Preparing photos…'
 let errors=0
 for(const file of files){
  try{f.images.push(await preparePhoto(file))}catch{errors++}
 }
 if(!input.isConnected)return
 input.disabled=false
 f.querySelectorAll('button').forEach(b=>b.disabled=false)
 paintPhotos(f)
 if(errors)status.textContent='Unable to read this photo. '+errors+' skipped. Choose JPEG, PNG or WebP.'
}
function changePhoto(f,i,remove){
 const [image]=f.images.splice(i,1)
 if(!remove)f.images.unshift(image)
 paintPhotos(f)
}
function paintPhotos(f){
 $('#thumbs').innerHTML=f.images.map((src,i)=>`<div><button type="button" onclick="changePhoto(this.form,${i},false)"><img alt="Photo ${i+1}" src="${src}">${i?'Set cover':'✓ Cover'}</button><button type="button" onclick="changePhoto(this.form,${i},true)">Remove</button></div>`).join('')
 const img=$('#buyer img')
 img.hidden=!f.images.length
 if(img.hidden)img.removeAttribute('src')
 else img.src=f.images[0]
 $('#previewGallery').innerHTML=f.images.length<2?'':f.images.map((src,i)=>
  '<button type="button" onclick="this.closest(\'#buyer\').querySelector(\'img\').src=this.firstChild.src"><img alt="Preview photo '+(i+1)+'" src="'+src+'"></button>').join('')
 $('#photoStatus').textContent=f.images.length+' / 20 photos ready'
 updateListing(f)
}
async function advanceListing(f){
 if(!f.stepIndex||pending||f.elements.photo.disabled)return
 updateListing(f)
 for(const input of f.querySelectorAll('.stage:not([hidden]) input,.stage:not([hidden]) select,.stage:not([hidden]) textarea')){
  if(!input.reportValidity())return
 }
 const data=listingData(f)
 if(data.info.length>650)return report(Error('Please shorten your description.'))
 if(f.stepIndex===2&&data.g<2&&!f.images.length){$('#photoStatus').textContent='Upload at least one vehicle photo.';return}
 if(f.stepIndex<3)return listingStep(f,f.stepIndex+1)
 const buttons=f.querySelectorAll('button')
 buttons.forEach(b=>b.disabled=true)
 $('#nextListing').textContent='Submitting…'
 await send(data)
 if(f.isConnected){
  buttons.forEach(b=>b.disabled=false)
  $('#nextListing').textContent='Submit for review'
 }
}
const listingPaths={
 camera:'<path d="M3 7h5l2-3h4l2 3h5v13H3z"/><circle cx="12" cy="13" r="4"/>',

 car:'<path d="M3 16v-4l2-5h14l2 5v4m-18 0h18M5 16v3m14-3v3M5 12h2m10 0h2M6 7l1-3h10l1 3"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18"/>',
 wrench:'<path d="M14 3a6 6 0 0 0-7 8L2 16l6 6 5-5a6 6 0 0 0 8-7l-5 5-4-4 5-5z"/>',
 key:'<circle cx="7" cy="8" r="5"/><path d="m11 12 10 10m-4-4 3-3m-6 0 3-3"/>',
 settings:'<circle cx="12" cy="12" r="4"/><path d="M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z"/>',
 sparkles:'<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7zM20 2v4m-2-2h4"/>',
 truck:'<path d="M2 5h13v13H2zM15 9h4l3 4v5h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
 package:'<path d="m12 2 10 5v10l-10 5-10-5V7zM2 7l10 5 10-5M12 12v10m-5-17 10 5"/>',
}
function listingIcon(name,size=18){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(listingPaths[name]||listingPaths.arrow)+'</svg>'}

const hireFields={provider:'Hirer legal name and contact',plate:'Registration',cover:'Insurance, expiry and excess',deposit:'Deposit and refund deadline',usage:'Fuel, mileage, territory and extra charges',handover:'Collection, return and late charges',cancel:'Cancellation and refund policy'}
function editHire(id){
 const x=db.items.find(x=>x.mine&&x.g===1&&x.id===id)
 if(!x)return
 popup('Hire details',`<form class="form" data-action="hireTerms" data-id="${id}">
 <p class="wide">Updates apply to future requests. Changing the model or registration resets listing and photo verification. Post a different vehicle separately.</p>
 <label>Make, model and year<input required maxlength="65" name="name" value="${e(x.name)}"></label>
 <label>Daily rate (KSh)<input required type="number" min="1" max="1000000000" name="price" value="${x.price}"></label>
 ${Object.entries(hireFields).map(([k,label])=>`<label class="wide">${label}<input name="${k}" required maxlength="120" value="${e(x.terms?.[k]||(k==='provider'?[db.profile?.fullName,db.profile?.phone].filter(Boolean).join(' · '):''))}"></label>`).join('')}
 <button class="btn wide">Save hire details</button></form>`)
}
function driverButton(id,driver){
 return btn('driverCheck',id,driver?'Review driver check':'Verify driver','btn outline')
}
function checkDriver(id){
 const o=db.admin.orders.find(x=>x.id===id)||db.orders.find(x=>x.id===id)
 if(!o)return
 popup('Driver verification',`<form class="form" data-action="driverCheck" data-id="${e(id)}">
 <p class="wide">${e(o.customer)} · ${e(o.phone)}<br>Return by ${e(o.end)}. Check the original ID, phone and driving licence against this booking before confirming.</p>
 <label>Licence last four<input required name="suffix" pattern="[A-Za-z0-9]{4}" maxlength="4" value="${e(o.driver?.suffix)}"></label>
 <label>Licence expiry<input required type="date" name="expiry" min="${e(o.end)}" value="${e(o.driver?.expiry)}"></label>
 <button class="btn wide">Confirm driver verified</button></form>
 ${o.driver?btn('revokeDriver',id,'Revoke verification','btn outline'):''}`)
}
function pdfActions(id,kind){
 const url=(adminPortal?'/admin/api':'/api')+'?document='+kind+'&amp;id='+encodeURIComponent(id)
 return '<a class="btn pdfDownload" download href="'+url+'">Download PDF</a><a class="btn outline" target="_blank" rel="noopener" href="'+url+'&amp;inline=1">View A4 PDF</a>'
}
function documentBrand(){
 return '<div class="documentBrand"><img src="/logo.png" alt="MarvelDrive Automart"><span>Village Market, Nairobi<br>+254 728 983 010<br>info@marveldriveautomart.com</span></div>'
}
function documentWatermark(){
 return '<div class="documentMark" aria-hidden="true"><img class="water" src="/logo.png" alt="" loading="eager"><strong>MARVELDRIVE AUTOMART</strong></div>'
}
function agreement(x,o){
 const rental=!!o,d=o?.driver,t=x.terms||{},blank='____________________'
 const line=(k,v)=>'<div class="row"><span>'+e(k)+'</span><b>'+e(v||blank)+'</b></div>'
 const draft=!x.terms||rental&&!d
 const ref=(rental?'HIRE-'+o.id:'LIST-'+x.id)
 const back=adminPortal?(rental?'admin/Billing':'admin/Listings'):(rental?'orders':'sell')
 main.innerHTML=`<section><div class="row noPrint">${link(back,'← Back')}${link(adminPortal?'admin/Agreements':'agreements','Agreements','accent')}${rental?agreementActions(o,true):x.mine?btn('editHire',x.id,'Edit hire details','btn outline'):''}${pdfActions(rental?o.id:x.id,rental?'agreement':'listing')}${btn('print','',draft?'Print draft':'Print / Save PDF')}</div>
 <div class="receipt agreement">${documentWatermark()}${documentBrand()}
 ${heading(rental?'Vehicle hire agreement':'Vehicle listing agreement')}
 <small>${e(ref)} · ${x.demo?'DEMO ONLY':draft?'DRAFT · '+(!x.terms?'HIRE DETAILS MISSING':'DRIVER CHECK PENDING')+' · DO NOT SIGN':'FOR SIGNATURE'}</small>
 <p>${rental?'The Hirer rents this car to the Client. MarvelDrive Automart facilitates third-party bookings.':'MarvelDrive Automart (info@marveldriveautomart.com) and the vehicle owner or authorised provider (Hirer) agree to advertise this vehicle.'}</p>
 ${line('Hirer',t.provider||x.providerName||x.contact)}${line('Vehicle and registration',x.name+' · '+(t.plate||blank))}
 ${rental?'':line('Daily rate',cash(x.price))}
 ${rental?line('Client and phone',o.customer+' · '+o.phone)+(o.clientEmail?line('Email',o.clientEmail):'')+line('Driver check',d?'Verified '+d.checked.slice(0,10)+' · Licence ••••'+d.suffix+' · Expires '+d.expiry:'Pending verification')+line('Collection / return',o.start+' → '+o.end)+line('Hire total',o.qty+(o.qty===1?' day':' days')+' × '+cash(o.total/o.qty)+' = '+cash(o.total)+(o.paid?' · Paid':' · Outstanding'))+(o.notes?line('Booking notes',o.notes):''):line('Listing period', 'From signing until written withdrawal')+line('Platform fee and settlement',null)}
 ${Object.entries(hireFields).slice(2).map(([k,label])=>line(label,t[k])).join('')}
 <h3>${rental?'Vehicle use and return':'Listing and bookings'}</h3>
 <p>The Hirer confirms authority to rent this vehicle and must maintain registration, roadworthiness and insurance for paid hire. Both parties must agree in writing to changes after signing.</p>
 ${rental?`<p><b>Pickup and return.</b> Check the licence and cover. Record fuel, mileage, keys and damage with photos at both handovers. Return on time. Agree extensions in writing beforehand.</p>
 <p><b>Driving.</b> Only approved, insured drivers may drive. No subletting, racing, impaired or illegal driving. After an accident, stop safely, get help, tell the Hirer promptly and follow police and insurer instructions. The Hirer arranges assistance.</p>
 <p><b>Payment.</b> The Client pays agreed charges and documented losses from misuse or negligence, less insurance payments. The Hirer covers normal wear and existing faults, itemises deductions and refunds the deposit balance on time.</p>`:
 `<p>The Hirer authorises publication of photos, description and rates, must keep availability current and must disclose defects. MarvelDrive will record requests and facilitate contact. Each rental requires a separate Hirer–Client agreement. Edits apply only to future requests.</p>
 <p>The payment collector must document payments and refunds, deduct only agreed charges and settle by the agreed deadline. Either party may end the listing by written notice. MarvelDrive may suspend unsafe or inaccurate listings. Honour existing bookings or arrange refunds and notify affected clients.</p>`}
 <p>Protect personal data. Use it only for bookings, checks and claims. Discuss disputes first. Legal rights still apply.</p>
 ${line('Governing law and forum',null)}
 <small>Fill in any blanks before signing. Each party keeps a signed copy.</small>
 ${line('Hirer · signature and date',null)}${line((rental?'Client':'MarvelDrive representative')+' · signature and date',null)}
 </div></section>`
}

function isHireBooking(o){
 return o.item.g===1&&!o.item.demo&&['Confirmed','Paid'].includes(o.state)
}
function agreementStatus(o){
 if(!isHireBooking(o))return 'Awaiting booking confirmation'
 const missing=[]
 if(!o.item.terms)missing.push('provider details')
 if(!o.driver)missing.push('driver verification')
 return missing.length?'Draft · Waiting for '+missing.join(' and '):'Ready for signature'
}
function hireButtons(id,o=db.orders.find(v=>v.id===id)){
 return link('doc/'+id+'/contract','Generate agreement','btn')+
  btn('printHire',id,o?.driver&&o.item.terms?'Print / Save PDF':'Print draft','btn outline')
}
async function printDocument(){
 const logo=$('.receipt .water')
 if(!logo)return report(Error('Open the document before printing.'))
 try{
  await logo.decode()
  await document.fonts.ready
  if(logo.isConnected)window.print()
 }catch{report(Error('Watermark could not load. Refresh and retry.'))}
}
function agreementActions(o,inside=false){
 if(!isHireBooking(o))return link('orders','View request','btn outline')
 let controls=inside?'':hireButtons(o.id,o)
 if(!o.item.terms&&(o.selling||adminPortal&&o.company))controls+=btn('bookingTerms',o.id,'Complete hire details','btn')
 if(adminPortal)controls+=driverButton(o.id,o.driver)
 return controls
}
function completeBooking(id){
 const o=db.orders.find(o=>o.id===id)
 if(!o||o.item.terms)return
 popup('Complete hire details',`<form class="form" data-action="bookingTerms" data-id="${e(id)}">
 <p class="wide">${e(o.item.name)} · ${cash(o.total)} · ${e(o.customer)}<br>Enter the terms agreed with the client. Once saved, these details are fixed for this booking.</p>
 ${Object.entries(hireFields).map(([k,label])=>`<label class="wide">${label}<input name="${k}" required maxlength="120" value="${k==='provider'?e(o.company?o.item.contact:[db.profile?.fullName,o.item.contact].filter(Boolean).join(' · ')):''}"></label>`).join('')}
 ${o.selling&&db.items.some(x=>x.mine&&x.id===o.item.id&&x.terms&&x.name===o.item.name)?'<button type="button" class="btn outline wide" data-act="copyTerms" data-id="'+e(id)+'">Fill from my listing</button>':''}
 <button class="btn wide">Save booking terms</button></form>`)
}
function agreementDesk(){
 const cars=db.items.filter(x=>x.mine&&x.g===1)
 const hires=db.orders.filter(o=>isHireBooking(o)||o.item.g===1&&o.state==='Requested')
 main.innerHTML=`<section><div class="row">${heading('Hire agreements')}${btn('refresh','','Refresh','btn outline')}</div>
 <p class="sub">Check the details, then print or save a PDF. Sign only after the provider has completed the terms and staff have verified the driver.</p>
 <h3>Rental agreements</h3>
 <div class="grid">${hires.map(o=>`<article><small>${e(agreementStatus(o))}</small><h3>${e(o.item.name)}</h3><p>${e(o.customer)} · ${cash(o.total)}</p><p>${e(o.start)} → ${e(o.end)}</p><div class="actions">${agreementActions(o)}</div></article>`).join('')||'<p>No hire bookings on this account. '+link('1','Browse cars for hire','accent')+'</p>'}</div>
 <h3>Listing agreements</h3>
 <div class="grid">${cars.map(x=>`<article><small>${x.terms?'Ready for signature':'Draft · Complete hire details'}</small><h3>${e(x.name)}</h3><p>${cash(x.price)} / day</p><div class="actions">${btn('editHire',x.id,'Edit hire details')}${link('doc/'+x.id+'/listing','Listing agreement','btn outline')}</div></article>`).join('')||'<p>No active hire listings. '+link('sell','List a vehicle','accent')+'</p>'}</div>
 <p>${link('orders','← Orders & invoices','accent')}</p></section>`
}
