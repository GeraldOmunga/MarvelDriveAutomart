import {selectView,views,recovery,sourcing,images,services,categories,parts,advantages,team,reviews,money,navigation,pagePaths,resolveLandingPage} from './catalog.js';
import {icon} from './icons.js';
const $=s=>document.querySelector(s);
const officeAddress='Suite 808, Applewood Adams, Ngong Road, Nairobi, Kenya';
const postalAddress='AppleWood Adams, P.O. Box 1233 Ngong Rd, Nairobi';
const officeMap='https://maps.app.goo.gl/ptX8MfPrk13wFChZ8';
// Redirect legacy homepage section bookmarks to the corresponding independent page.
const page=resolveLandingPage(location.pathname)||resolveLandingPage('/');
const legacy=location.hash.slice(1);
if(page.id==='home'&&Object.hasOwn(pagePaths,legacy)&&pagePaths[legacy]!=='/')location.replace(pagePaths[legacy]);
else if(page.id==='home'&&/^#(?:[0-9]+|orders|sell|search|help|doc\/.*)$/.test(location.hash))location.replace('/marketplace'+location.hash);
const pathFor=id=>pagePaths[id]||'/';
const contactHref=(interest='',subject='')=>pagePaths.contact+'?'+new URLSearchParams({interest,subject}).toString();
const activePage=page.id==='vehicle'?'vehicles':page.id;
if(page.id!=='home')document.body.classList.add('inner-page');
document.title='MarvelDrive Automart | '+page.title;
const img=(id,alt,cls='')=>{const src=images[id];return `<img class="${cls}" src="${src}" data-remote="${src}" alt="${alt}" ${id==='hero'?'fetchpriority="high"':'loading="lazy"'}>`};
const headingTag=page.id==='home'?'h2':'h1';
const head=(tag,title,link='',center=false)=>`<div class="section-heading ${center?'center':''}"><div><span class="eyebrow">${tag}</span><${headingTag}>${title}</${headingTag}></div>${link}</div>`;
const btn=(label,href,kind='outline')=>`<a class="btn ${kind}" href="${href}">${label}</a>`;
const tile=(name,symbol,href)=>`<a class="tile" href="${href}"><span class="icon-box">${icon(symbol,25)}</span><strong>${name}</strong></a>`;
let storedFavorites=[];try{const saved=JSON.parse(localStorage.getItem('marvel-favorites')||'[]');if(Array.isArray(saved))storedFavorites=saved}catch{}
const favoriteIds=new Set(storedFavorites);

$('#header').innerHTML=`<div class="nav-wrap"><a class="logo" href="/" aria-label="MarvelDrive Automart"><img src="/landing-logo.webp" fetchpriority="high" alt="MarvelDrive Automart"></a><nav aria-label="Main navigation">${navigation(activePage)}</nav><div class="nav-actions"><button data-panel="search" aria-label="Search">${icon('search',19)}</button><a href="/marketplace#orders" aria-label="My account">${icon('user',19)}</a><button data-panel="favorites" aria-label="Saved vehicles">${icon('heart',20)}</button><a class="sell-link" href="/marketplace#sell" aria-label="List a vehicle or service">+</a><button id="menu" aria-label="Toggle navigation" aria-expanded="false">${icon('menu',24)}</button></div></div>`;
const offerings=new Map([
 ['Fleet management',['Fleet management proposal','Scheduled fleet maintenance','Repair and breakdown coordination','GPS installation']],
 ['Mechanics',['Diagnostics','General service','Engine repair','Brakes and suspension','Auto electrical']],
 ['Mobile services',['Mobile repairs','Tinting','Paint protection film','Accessory installation']],
 ['Car detailing',['Ceramic coating','Interior deep clean','Paint correction']],
 ['Vehicle inspection',['Pre-purchase inspection','Mechanical inspection']],
 ['Car insurance',['Third-party cover','Comprehensive cover']],
 ['GPS tracking',['Tracker installation','Fleet monitoring']],
 ['Tyre assistance',['Puncture repair','Tyre replacement']],
 ['Battery assistance',['Jump-start','Battery delivery']]
])
const requested=new URLSearchParams(location.search).get('service')
const options=page.id==='contact'&&offerings.get(requested)
const sections={
privacy:`<section id="privacy" class="section"><div class="container">${head('MARVELDRIVE AUTOMART','PRIVACY AND MARKETPLACE TERMS')}
<h2>How your information is used</h2><p>We store account details, requests and transaction records to manage your account, respond to enquiries and administer orders. When you submit an order, your provider can see your name, phone and notes. Approved listing details and photos are public. Keep personal information out of public descriptions and images.</p>
<h2>Service providers and storage</h2><p>Our hosting and email providers process data for storage and notifications. Payment requests sent to Safaricom include your phone, reference and amount. Session cookies keep you signed in. Saved vehicles on the homepage use this browser’s local storage. Clear site data to remove them.</p>
<h2>Requests and payments</h2><p>A request does not guarantee a booking. Confirm vehicle condition, ownership, fees, insurance, hire terms and cancellation arrangements with your provider before you pay. Never share a PIN or verification code. Contact our office about disputes, cancellations and refund requests. Include your reference and leave out sensitive documents.</p>
<h2>Privacy requests</h2><p>For access, correction, deletion or objections to processing, email <a href="mailto:info@marveldriveautomart.com">info@marveldriveautomart.com</a> or visit Suite 808, Applewood Adams, Ngong Road, Nairobi. We may need to verify your identity and retain records required by law. You may also contact Kenya’s Office of the Data Protection Commissioner.</p></div></section>`,

home:`<section id="home" class="hero"><div class="hero-background">${img('hero','White Bugatti Chiron in a dark showroom')}</div><div class="hero-overlay"></div><div class="container hero-content"><div class="hero-copy"><span class="hero-badge">Kenya’s automotive marketplace</span><h1>Your All-in-One<br><em>Automotive</em><br>Marketplace</h1><p>Buy, hire or import a car. Find spare parts and book services across Kenya.</p><div class="hero-buttons">${btn(icon('car',17)+' Explore Cars '+icon('arrow',16),pagePaths.vehicles,'primary')}${btn(icon('globe',17)+' Discover Services',pagePaths.services,'outline')}</div></div></div></section>`,
explore:`<section id="explore" class="section"><div class="container">${head('EXPLORE','EVERYTHING AUTOMOTIVE','',true)}<div class="category-grid">${categories.map(([name,link,symbol])=>tile(name,symbol,pathFor(link))).join('')}</div></div></section>`,
vehicles:`<section id="vehicles" class="section"><div class="container">${head('FOR SALE','FEATURED VEHICLES',btn('View All Cars '+icon('arrow',16),'/marketplace#0'))}<div id="inventory-0" class="vehicle-grid" aria-live="polite">Loading listings…</div></div></section>`,
hire:`<section id="hire" class="section alternate"><div class="container">${head('CAR HIRE','HIRE A VEHICLE',btn('See All Hire Cars '+icon('arrow',16),'/marketplace#1'))}<div id="inventory-1" class="vehicle-grid" aria-live="polite">Loading listings…</div></div></section>`,
advantages:`<section id="advantages" class="section"><div class="container">${head('OUR ADVANTAGE','WHY CHOOSE MARVELDRIVE?','',true)}<div class="four-grid">${advantages.map(([name,description,symbol])=>`<article class="advantage"><span class="icon-box">${icon(symbol,27)}</span><h3>${name}</h3><p>${description}</p></article>`).join('')}</div></div></section>`,
import:`<section id="import" class="section alternate"><div class="container import-grid"><div>${head('IMPORT SERVICES','IMPORT YOUR DREAM CAR WITH EASE')}<p class="large-copy">We source and ship vehicles directly from the world's top automotive markets — with transparent pricing, full customs clearance, and doorstep delivery in Kenya.</p><div class="country-list">${['🇯🇵 Japan','🇬🇧 United Kingdom','🇦🇪 Dubai','🇸🇬 Singapore','🇹🇭 Thailand'].map(t=>`<span>${t}</span>`).join('')}</div><div class="check-grid">${['Vehicle Sourcing','Pre-Purchase Inspection','Shipping & Logistics','Customs Clearance','Registration Support','Doorstep Delivery'].map(t=>`<div>${icon('check',17)}${t}</div>`).join('')}</div>${btn('REQUEST IMPORT QUOTE '+icon('arrow',17),contactHref('Car Importation','a vehicle import quote'),'primary')}</div><div class="import-photo-grid">${img('port','Cars at import port','wide')}${img('shipping','Car shipping')}${img('customs','Car at customs')}</div></div></section>`,
parts:`<section id="parts" class="section"><div class="container">${head('PARTS STORE','SPARE PARTS & COMPONENTS','',true)}<div class="vehicle-grid" id="inventory-3" aria-live="polite">Loading parts…</div><div class="parts-grid"><div class="photo-banner">${img('parts','Spare parts macro')}<div class="photo-copy"><h3>OEM &amp; AFTERMARKET PARTS</h3><p>Check part numbers, compatibility and delivery with the supplier.</p>${btn('SHOP ALL PARTS '+icon('arrow',17),'/marketplace#3','primary')}</div></div><div class="parts-tiles">${parts.map(([n,i])=>tile(n,i,'/spare-parts?category='+encodeURIComponent(n))).join('')}</div></div></div></section>`,
company:`<section id="company" class="section"><div class="container">${head('LOCAL SOURCING','MARVELDRIVE AUTOMART','',true)}<p class="center">Call <a href="tel:+254717446017">0717 446 017</a> · <a href="tel:+254728983010">0728 983 010</a> or ${btn('Request roadside help','/roadside')}</p>${[0,1,3].map(g=>'<h2>'+['Cars for sale','Car hire','','Spare parts'][g]+'</h2><div class="vehicle-grid" id="inventory-'+g+'"></div>').join('')}</div></section>`,
roadside:`<section id="roadside" class="section"><div class="container">${head('NAIROBI','TOWING & BREAKDOWN HELP','',true)}<p class="center section-intro">In immediate danger, call 999 or 112. For recovery, share your location, direction of travel, vehicle and destination. We confirm the truck, arrival time and price before dispatch. Truck images illustrate recovery options.</p>
<div class="help-actions"><a class="btn primary" href="tel:+254717446017">Call 0717 446 017</a><a class="btn outline" href="tel:+254728983010">Call 0728 983 010</a></div>
<div class="help-actions"><label>Nearest road <select id="road-choice">${recovery.map(x=>`<option>${x.road}</option>`).join('')}<option>Other road</option></select></label><button type="button" class="btn outline" id="use-pin">Use my GPS location</button><a class="btn primary" id="share-road" href="${recovery[0].whatsapp}">Continue to WhatsApp</a></div>
<p class="center section-intro" id="pin-status" role="status">Choose a road or add your GPS pin. Review the message in WhatsApp before sending.</p><div class="vehicle-grid">${recovery.map(x=>`<article class="vehicle-card"><div class="vehicle-image"><img loading="lazy" src="${x.image}" alt="${x.type}"></div><div class="card-content"><h3>${x.road}</h3><p>${x.type}</p><div class="source-actions">${btn('WhatsApp us',x.whatsapp,'primary')}${btn('Get a quote',x.quote)}<a href="tel:+254717446017">0717 446 017</a> · <a href="tel:+254728983010">0728 983 010</a></div></div></article>`).join('')}</div></div></section>`,
services:`<section id="services" class="section alternate"><div class="container">${head('VEHICLE CARE','COMPLETE AUTOMOTIVE SERVICES','',true)}<p class="center section-intro">${btn("Browse all services","/marketplace?services")} ${btn("Find providers","/marketplace#providers")} ${btn("List your services","/marketplace#provider")} ${btn("Towing & breakdown help →","/roadside","primary")}</p><div class="center section-intro"><h3>Fleet management</h3><p>We coordinate scheduled maintenance, repairs, breakdown recovery and GPS installation. Keep vehicle service records, mileage and costs together in your private fleet dashboard.</p>${btn("Explore fleet management →","/marketplace#8")}</div><div class="service-photos">${[['workshop','Workshop enquiries','Request a diagnosis and compare repair options.'],['repair','Engine & Mechanical Repairs','Full engine diagnostics, overhauls, and precision repairs.'],['detail','Premium Detailing & Coating','Ceramic coatings, paint protection, and full interior/exterior detailing.']].map(([id,n,d])=>`<article class="photo-banner ${id==='workshop'?'wide':''}">${img(id,n)}<div class="photo-copy"><h3>${n}</h3><p>${d}</p></div></article>`).join('')}</div><div class="four-grid service-grid">${services.map(s=>`<a class="service-card" href="${contactHref('Vehicle Service',s.name)}"><span class="icon-box">${icon(s.icon,22)}</span><span><strong>${s.name}</strong><small>${s.description}</small></span></a>`).join('')}</div><div class="center section-foot"><a class="btn primary" href="/marketplace#4">FIND A MECHANIC</a></div></div></section>`,
team:`<section id="team" class="section"><div class="container">${head('OUR PEOPLE','MEET THE TEAM','',true)}<div class="four-grid">${team.map(([id,n,role])=>`<article class="team-card">${img(id,n)}<div><h3>${n}</h3><span class="eyebrow">${role}</span><div class="social"><a href="${contactHref('Other',n)}" aria-label="Contact ${n}">${icon('mail',16)}</a></div></div></article>`).join('')}</div></div></section>`,
reviews:`<section id="reviews" class="section alternate"><div class="container">${head('REVIEWS','WHAT OUR CLIENTS SAY','',true)}<div class="review-grid">${reviews.map(([initial,n,role,message])=>`<article class="review-card"><div class="stars">★★★★★</div><blockquote>“${message}”</blockquote><div class="review-person"><span>${initial}</span><div><h4>${n}</h4><small>${role}</small></div></div></article>`).join('')}</div></div></section>`,
mall:`<section class="section mall"><div class="ghost">DRIVE</div><div class="container center"><h2>THE ULTIMATE <em>AUTOMOTIVE MALL</em></h2><p>Explore spare parts, car rentals, vehicle wrapping, and servicing — all under one roof in Nairobi, Kenya.</p><div class="country-list centered">${['Cars For Sale','Car Hire','Importation','Spare Parts','Repairs','Accessories'].map(t=>`<span>${t}</span>`).join('')}</div>${btn('EXPLORE ALL OFFERS '+icon('arrow',17),'/marketplace#search','primary')}</div></section>`,
contact:`<section id="contact" class="section"><div class="container">${head('GET IN TOUCH','CONTACT US','',true)}<p class="center section-intro">Visit our office, call us, or send a message — we're always ready to help.</p><div class="contact-grid"><div>${[['pin','Our Office',officeAddress,'Open Google Maps for directions'],['mail','Postal Address',postalAddress,''],['phone','Phone / WhatsApp','+254 717 446 017','WhatsApp available'],['phone','Second line','+254 728 983 010','Call MarvelDrive'],['mail','Email','info@marveldriveautomart.com','Contact our team'],['clock','Working Hours','Mon – Sat: 8:00 AM – 6:00 PM','Sunday: 10:00 AM – 4:00 PM']].map(([i,t,a,b])=>`<div class="contact-info"><span class="icon-box">${icon(i,23)}</span><div><h4>${t}</h4><p>${t==='Phone / WhatsApp'?'<a href="https://wa.me/254717446017">'+a+'</a>':t==='Email'?'<a href="mailto:info@marveldriveautomart.com">'+a+'</a>':t==='Our Office'?'<a href="'+officeMap+'" target="_blank" rel="noopener noreferrer">'+a+'</a>':a}${b?'<br>'+b:''}</p></div></div>`).join('')}<a class="map-link" href="${officeMap}" target="_blank" rel="noopener noreferrer" aria-label="Get directions to MarvelDrive Automart at Applewood Adams">${icon('pin',30)}<span>Get Directions — Applewood Adams</span></a></div><form id="contact-form" class="contact-form"><h3>${options?requested:'Send Us a Message'}</h3><div class="field-grid"><label>First Name<input required name="firstName" placeholder="John" maxlength="80"></label><label>Last Name<input required name="lastName" placeholder="Doe" maxlength="80"></label><label>Email Address<input required name="email" type="email" placeholder="you@email.com" maxlength="160"></label><label>Phone Number<input required name="phone" type="tel" placeholder="+254 712 345 678" maxlength="40"></label><label class="full">I'm Interested In<select name="interest">${['Cars For Sale','Car Hire','Car Importation','Spare Parts','Vehicle Service','Other'].map(v=>`<option>${v}</option>`).join('')}</select></label><label>Vehicle or part (optional)<input name="vehicle" maxlength="100" placeholder="Year, make, model or part number"></label><label>Budget in KSh (optional)<input type="number" name="budget" min="1" max="1000000000"></label>${options?`<label>Service<select name="service" required><option value="">Choose service</option>${options.map(n=>`<option value="${requested} · ${n}">${n}</option>`).join('')}</select></label><label class="full">Service location<input name="area" required maxlength="120" placeholder="Town, road and nearest landmark"></label>`:'<label>Import country (optional)<input name="source" maxlength="60"></label>'}<label>Preferred appointment (Nairobi time, optional)<input type="datetime-local" name="appointment"></label><label class="full">Message<textarea required name="message" placeholder="Tell us what you're looking for..." maxlength="2000" rows="5"></textarea></label><small class="full">We store your contact details and request for our team to follow up. Appointment times require confirmation. Please leave out identity numbers and payment details. <a href="/privacy">Privacy and marketplace terms</a></small></div><button class="btn primary full-width" type="submit">${icon('mail',17)} SEND MESSAGE</button><p class="form-status" aria-live="polite"></p></form></div></div></section>`
};

const bread=page.id==='home'?'':`<div class="page-breadcrumb"><div class="container"><nav aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span>${page.id==='vehicle'?'<a href="'+pagePaths.vehicles+'">Cars for Sale</a><span aria-hidden="true">/</span>':''}<span aria-current="page">${page.title}</span></nav></div></div>`;
const homeSections=['home','explore','vehicles','hire','advantages','import','parts','services','team','reviews','mall','contact'];
$('#app').innerHTML=page.id==='home'?homeSections.map(id=>sections[id]).join(''):bread+sections[page.id];
const footerLinks=[
 ['Cars For Sale',pagePaths.vehicles],['Car Hire',pagePaths.hire],['Importation',pagePaths.import],['Spare Parts',pagePaths.parts],['Automotive Services',pagePaths.services],['About Us',pagePaths.advantages],['Our Team',pagePaths.team],['Reviews',pagePaths.reviews],['Contact Us',pagePaths.contact],['Marketplace','/marketplace'],['Seller Centre','/marketplace#sell'],['Orders & Invoices','/marketplace#orders']
];
const footerSocials=[
 ['Facebook','facebook','https://www.facebook.com/share/1FNHdjDsX4/'],
 ['Instagram','instagram','https://www.instagram.com/marveldriveautomart/'],
 ['TikTok','tiktok','https://www.tiktok.com/@marveldriveautomart'],
 ['YouTube','youtube','https://youtube.com/@marveldriveautomart-p9p'],
 ['X','x','https://x.com/MarvelDr_A'],
 ['WhatsApp','whatsapp','https://wa.me/254717446017']
];
const socialMarks={
 facebook:'<path fill="currentColor" d="M14.1 22v-8.9h3l.5-3.5h-3.5V7.4c0-1 .3-1.7 1.8-1.7H18V2.5a28 28 0 0 0-2.9-.2c-3 0-5.1 1.8-5.1 5.1v2.2H7v3.5h3V22z"/>',
 instagram:'<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="17.5" cy="6.7" r="1.25" fill="currentColor"/>',
 tiktok:'<path fill="currentColor" d="M14 2h3c.3 3 1.9 4.7 5 5.1v3.2c-2 0-3.8-.7-5.1-1.8v7.3a6.3 6.3 0 1 1-6.3-6.3c.5 0 1 .1 1.4.2v3.3a3.1 3.1 0 1 0 1.9 2.8z"/>',
 youtube:'<path fill="currentColor" d="M8.3 5.2 19 12 8.3 18.8z"/>',
 x:'<path fill="currentColor" d="M3 3h4.6l5.3 7.1L19 3h2l-7.2 8.4L21 21h-4.5l-5.8-7.8L4 21H2l7.7-9.1zm3.2 1.5 11 15h1.6l-11-15z"/>',
 whatsapp:'<path d="M20.7 11.8a8.7 8.7 0 0 1-13.1 7.5L3 20.6l1.3-4.5A8.7 8.7 0 1 1 20.7 11.8Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 7.7c.4-.4 1-.4 1.2.1l1.1 2.2c.2.3.1.6-.2.9l-.6.6c.7 1.4 1.8 2.5 3.2 3.2l.7-.9c.2-.3.6-.4.9-.2l2.2 1c.4.2.5.7.3 1.1-.4.8-1.2 1.3-2.1 1.3-3.6-.3-8.2-4.8-8.2-8.2 0-.4.7-1.1 1.5-1.1Z" fill="currentColor"/>'
};
const footerSocialMark=key=>'<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">'+socialMarks[key]+'</svg>';
$('#footer').innerHTML=`<div class="container"><div class="footer-grid"><div class="footer-brand"><a class="logo" href="/" aria-label="MarvelDrive Automart"><img src="/landing-logo.webp" alt="MarvelDrive Automart"></a><p>Your automotive world, simplified. Buy, import, hire, repair and upgrade — all on one platform.</p></div><nav class="footer-explore" aria-label="Explore MarvelDrive"><h4>Explore</h4><div class="footer-links">${footerLinks.map(([label,href])=>`<a class="footer-link" href="${href}">${label}</a>`).join('')}</div></nav><div class="footer-contact"><h4>Contact</h4><a class="footer-link footer-contact-link" href="tel:+254717446017">${icon('phone',16)}<span>+254 717 446 017</span></a><a class="footer-link footer-contact-link" href="mailto:info@marveldriveautomart.com">${icon('mail',16)}<span>info@marveldriveautomart.com</span></a><h5>Office address</h5><a class="footer-address" href="${officeMap}" target="_blank" rel="noopener noreferrer">${officeAddress} ${icon('arrow',14)}</a><h5>Postal address</h5><p class="footer-address">${postalAddress}</p></div><div class="footer-follow"><h4>Follow MarvelDrive</h4><div class="footer-socials">${footerSocials.map(([name,key,url])=>`<a class="footer-social social-${key}" href="${url}" target="_blank" rel="noopener noreferrer" title="${name}" aria-label="MarvelDrive on ${name}">${footerSocialMark(key)}</a>`).join('')}</div></div></div><div class="copyright"><a href="/privacy">Privacy and marketplace terms</a><span>© 2026 MarvelDrive Automart. All rights reserved.</span><strong>Buy • Import • Hire • Repair • Upgrade</strong></div></div>`;
function initImages(root=document){root.querySelectorAll('img[data-remote]').forEach(i=>{if(i.dataset.ready)return;i.dataset.ready='1';const fallback=()=>{i.classList.add('broken')};i.addEventListener('error',fallback);if(i.complete&&!i.naturalWidth)fallback()})}
initImages();
const modal=$('#modal');let lastFocus;
function openModal(title,subtitle,body){lastFocus=document.activeElement;modal.innerHTML=`<div class="modal-head"><div><span class="eyebrow">${subtitle}</span><h3 id="modal-title">${title}</h3></div><button type="button" data-close aria-label="Close dialog">${icon('close',21)}</button></div><div class="modal-body">${body}</div>`;if(!modal.open)modal.showModal();document.body.classList.add('modal-open');initImages(modal)}
function closeModal(){if(modal.open)modal.close()}
modal.addEventListener('close',()=>{document.body.classList.remove('modal-open');lastFocus?.focus()});
modal.addEventListener('click',e=>{if(e.target===modal)closeModal()});

async function request(path,payload){const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const result=await r.json();if(!r.ok)throw Error(result.error||'Unable to complete request');return result}

function message(t){const el=$('#toast');el.textContent=t;el.classList.add('visible');clearTimeout(message.timer);message.timer=setTimeout(()=>el.classList.remove('visible'),3000)}
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let inventory=sourcing,status='Loading listings…'
const listingURL=x=>'/marketplace#listing/'+encodeURIComponent(x.id)
document.addEventListener('click',selectView)
function sourceCard(x){
 return `<article class="vehicle-card sourcing"><div class="vehicle-image"><a href="${listingURL(x)}"><img loading="lazy" src="${x.image}" alt="${x.name}"></a>
 <button class="favorite" data-fav="${x.id}" aria-label="Save listing" aria-pressed="${favoriteIds.has(x.id)}">${icon('heart',18)}</button></div>
 ${views(x)}<div class="card-content"><small><a href="/marveldriveautomart">MarvelDrive Automart</a> · ${x.g===1?'Self-drive hire':'Local sourcing'} · Nairobi</small>
 <h3><a href="${listingURL(x)}">${x.name}</a></h3>
 <strong>Guide price · ${money(x.price)}${x.g===1?' / day':''}</strong>
 <p>${x.info}</p><p>AI model imagery. We confirm the exact ${x.g===3?'part':'vehicle'}, photos and price on request.</p>
 <div class="source-actions">${btn('WhatsApp us',x.whatsapp,'primary')}${btn('Get a quote',x.quote)}<a href="tel:+254717446017">0717 446 017</a> <a href="tel:+254728983010">0728 983 010</a></div></div></article>`
}
function showInventory(){
 for(const g of [0,1,3]){
  const grid=$('#inventory-'+g)
  if(!grid)continue
  const category=g===3&&page.id==='parts'&&new URLSearchParams(location.search).get('category')
  const selected=parts.find(([n])=>n===category)
  if(selected)grid.insertAdjacentHTML('beforebegin','<p>'+selected[0]+' · <a href="/spare-parts">All parts</a></p>')
  const items=inventory.filter(x=>x.g===g&&(page.id!=='company'||x.sourcing)&&(!selected||x.group===category)).slice(0,page.id==='home'?6:60)
  grid.innerHTML=items.map(x=>x.sourcing?sourceCard(x):`<article class="vehicle-card"><div class="vehicle-image"><img loading="lazy" alt="${escapeText(x.name).replaceAll('"','&quot;')}" src="/photo/${encodeURIComponent(x.id)}"><button class="favorite" data-fav="${encodeURIComponent(x.id)}" aria-label="Save vehicle" aria-pressed="${favoriteIds.has(x.id)}">${icon('heart',18)}</button></div><div class="card-content"><small>${escapeText(x.city)}</small><h3>${escapeText(x.name)}</h3><p>${money(x.price)}${g===1?' / day':''}</p>${btn('View listing',listingURL(x),'primary')}</div></article>`).join('')||
  `<div><p class="listing-note">${status||'No approved listings in this category yet.'}</p>${btn('Tell us what you need',contactHref(['Cars For Sale','Car Hire','','Spare Parts'][g]))}</div>`
 }
}
fetch('/api/inventory').then(async response=>{
 if(!response.ok)throw Error()
 inventory=[...(await response.json()),...sourcing]
 status=''
}).catch(()=>{status='Listings unavailable. Please try again later.'}).finally(()=>{showInventory();refreshResults()})
function refreshResults(){
 const results=$('#search-results')
 if(!results)return
 const field=$('#search-input')
 const matches=inventory.filter(x=>field?[x.name,x.city,x.info].join(' ').toLowerCase().includes(field.value.trim().toLowerCase()):favoriteIds.has(x.id))
 results.innerHTML=matches.map(x=>`<a class="result" href="${listingURL(x)}"><span>${escapeText(x.name)}</span><span>${x.sourcing?'Guide · ':''}${x.price?money(x.price):'Request quote'}${x.g===1?' / day':''}</span></a>`).join('')||status||(field?'No matching listings.':'No saved listings available.')
}
function panel(type){
 const search=type==='search'
 openModal(search?'Search listings':'Saved vehicles','MarvelDrive Automart',(search?'<label>Search<input id="search-input" type="search" placeholder="Make, model, city or service"></label>':'')+'<div id="search-results" class="search-results"></div>')
 if(search)$('#search-input').oninput=refreshResults
 refreshResults()
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button,a');if(!el)return;
 if(el.matches('[data-close]'))closeModal();
 if(el.id==='menu'){const open=$('#header').classList.toggle('nav-open');el.setAttribute('aria-expanded',open)}
 if(el.matches('nav a')){$('#header').classList.remove('nav-open');$('#menu').setAttribute('aria-expanded','false')}
 if(el.dataset.fav){const id=el.dataset.fav;if(favoriteIds.has(id)){favoriteIds.delete(id)}else favoriteIds.add(id);try{localStorage.setItem('marvel-favorites',JSON.stringify([...favoriteIds]))}catch{};el.classList.toggle('active',favoriteIds.has(id));el.setAttribute('aria-pressed',favoriteIds.has(id));el.setAttribute('aria-label',(favoriteIds.has(id)?'Remove from':'Add to')+' favorites');message(favoriteIds.has(id)?'Vehicle saved to favorites':'Vehicle removed')}
 if(el.dataset.panel)panel(el.dataset.panel);

});
const contactForm=$('#contact-form');
if(contactForm&&page.id==='contact'){
 const params=new URLSearchParams(location.search),interest=params.get('interest'),subject=params.get('subject');
 if([...contactForm.elements.interest.options].some(o=>o.value===interest))contactForm.elements.interest.value=interest;
 if(options)contactForm.elements.message.value=requested==='Fleet management'?'Please quote for my fleet. Vehicle count, types and operating routes: ':'Please confirm availability and the total cost in KSh.'
 if(subject)contactForm.elements.message.value='I am interested in '+subject.slice(0,200)+'.';
}
contactForm?.addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,s=f.querySelector('.form-status'),b=f.querySelector('button');b.disabled=true;s.textContent='Submitting…';try{const r=await request('/api/landing/inquiries',Object.fromEntries(new FormData(f)));s.textContent=(r.notified?'Your message was sent. Reference: ':'Your message was saved; email delivery was not confirmed. Contact +254 717 446 017. Reference: ')+r.reference;f.reset()}catch(err){s.textContent=err.message}finally{b.disabled=false}});
function onScroll(){$('#header').classList.toggle('scrolled',page.id!=='home'||window.scrollY>50)}
window.addEventListener('scroll',onScroll,{passive:true});onScroll();

if(page.id==='roadside'&&$('#road-choice')){
 const road=$('#road-choice'),share=$('#share-road'),status=$('#pin-status'),button=$('#use-pin')
 let pin=''
 function update(){
  share.href='https://wa.me/254717446017?text='+encodeURIComponent('I need roadside assistance · '+road.value+pin+'. Please confirm ETA and price. Vehicle and destination: ')
 }
 road.onchange=update
 update()
 button.onclick=()=>{
  if(pin){pin='';update();status.textContent='GPS pin removed.';button.textContent='Use my GPS location';return}
  const failed=()=>{button.disabled=false;status.textContent='Location unavailable. Add a landmark or share your location in WhatsApp.'}
  if(!navigator.geolocation)return failed()
  button.disabled=true
  status.textContent='Finding your location…'
  navigator.geolocation.getCurrentPosition(({coords})=>{
   pin=' · https://maps.google.com/?q='+coords.latitude+','+coords.longitude
   update()
   button.disabled=false
   button.textContent='Remove GPS pin'
   status.textContent='Pin added. Review the location in WhatsApp before sending.'
  },failed,{timeout:12000,enableHighAccuracy:true})
 }
}
