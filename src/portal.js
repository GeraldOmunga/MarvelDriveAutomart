function badge(label){
 return `<svg class="verifiedSeal" role="img" aria-label="Verified ${label}" viewBox="0 0 24 24"><title>Verified ${label}</title><path fill="#168bff" d="M12 0l3 2 4 .4 1.6 3.5L24 9l-1 3 1 3-3.4 3-1.6 3.6-4 .4-3 2-3-2-4-.4L3.4 18 0 15l1-3-1-3 3.4-3L5 2.4 9 2z"/><path d="m6.5 12 3.6 3.6L17.5 8" fill="none" stroke="white" stroke-width="2.5"/></svg>`
}
function metrics(rows){
 return '<div class="metrics">'+rows.map(([k,v])=>'<div><small>'+e(k)+'</small><strong>'+e(v)+'</strong></div>').join('')+'</div>'
}
function contactInputs(u={}){
 return `<label>Full name<input name="fullName" autocomplete="name" required minlength="2" maxlength="80" value="${e(u.fullName)}"></label>
 <label>Mobile phone<input type="tel" name="mobile" required autocomplete="tel" placeholder="07XX XXX XXX" maxlength="24" value="${e(u.phone)}"></label>`
}
function profileSettings(){
 const u=db.profile
 if(!u)return ''
 return `<div class="panel profileCard"><div><small>ACCOUNT TYPE</small><h3>${e(u.role)} ${u.verified?badge('account'):''}</h3><p class="sub">${u.verified?'Verified by MarvelDrive':'Awaiting admin verification'}</p></div>
 <div><button class="btn" data-act="contact">Booking details</button> <button class="btn outline" onclick="changeRole()">Change account type</button></div></div>`
}
function roleMenu(role){
 return '<label>Account type<select name="role">'+['Client','Dealer','Hirer','Service provider'].map(r=>'<option '+(r===role?'selected':'')+'>'+r+'</option>').join('')+'</select></label>'
}
function changeRole(){
 popup('Account type','<form data-action="profile">'+roleMenu(db.profile.role)+'<p class="sub">Changing type requires a new verification by an administrator.</p><button class="btn">Save account type</button></form>')
}
function adminAction(button,command,id,enable,index){
 const a=db.admin
 const request=a.requests.find(r=>r.reference===id)
 const listing=a.listings.find(x=>x.id===id)
 const user=a.users.find(u=>u.id===id)
 const pay=command==='recordPayment'||command==='cash'
 const title=button.textContent
 const effects={
  commission:'Record the agreed commission for this paid order. This does not transfer funds or mark a commission collected.',
  verifyAccount:enable?'Show the verified badge on this account.':'Remove the verified badge from this account.',
  block:enable?'Sign this user out and hide their listings.':'Allow this user to sign in again.',
  verifyPost:enable?'Approve the listing details. Photos are reviewed separately.':'Withdraw approval and hide this listing.',
  verifyGallery:enable?'Approve all '+index+' photos for this listing?':'Withdraw approval for all '+index+' photos?',
  remove:enable?'Hide this listing from the marketplace.':'Make this listing public again.',
  confirmBooking:'Confirm availability and queue the invoice email for this customer.',
  declineBooking:'Decline this request. No invoice will be issued.',
  cash:'Confirm full cash payment against the signed receipt. This queues a receipt email.',recordPayment:'Record only funds received in full. This will mark the invoice paid and queue a receipt email.',
  resolve:enable?'Mark this enquiry as handled.':'Return this enquiry to the open queue.',
  retry:'Queue this message for another delivery attempt.'
 }
 const detail=request?[request.item||request.interest,request.name||request.email,request.start,request.end,id]:
 listing?[listing.name,listing.city,listing.email]:[user?.email||a.mail.find(x=>x.key===id)?.id||id]
 const amount=request?.amount?'<strong>'+cash(request.amount)+' · '+(request.payment==='mpesa'?'M-Pesa':'Cash')+'</strong>':''
 const danger=['remove','block','declineBooking'].includes(command)&&enable
 popup(e(title),`<form id="decision"><div class="subject">${detail.filter(Boolean).map(e).join(' · ')}${amount}</div>
 <p>${effects[command]}</p>
 ${command==='commission'?'<label>Commission (KSh)<input required name="amount" type="number" min="1" max="'+a.orders.find(o=>o.id===id).total+'"></label><label>Agreement reference<input required name="ref" maxlength="80"></label>':''}
 ${command==='verifyAccount'&&enable&&user?.role==='Service provider'?'<label><input type="checkbox" required> I checked the business identity and supporting reference.</label>':''}
 ${pay?'<label>Payment reference<input name="ref" required maxlength="80" pattern=".*[^ ].*" autocomplete="off" placeholder="Transaction or receipt number"></label>':''}
 <div class="reviewActions"><button type="button" class="btn outline" onclick="modal.close()">Cancel</button>
 <button class="btn ${danger?'danger':''}">${e(title)}</button></div></form>`)
 modal.setAttribute('aria-label',title)
 const form=$('#decision')
 form.onsubmit=async event=>{
  event.preventDefault()
  event.stopPropagation()
  const ref=form.elements.ref?.value.trim()
  if(pay&&!ref){$('.error').textContent='Enter the payment reference.';return}
  const submit=form.querySelector('button:last-child')
  submit.disabled=true
  await send({action:'admin',command,id,enable,index,ref,revision:user?.revision,amount:Number(form.elements.amount?.value)})
  submit.disabled=false
 }
 if(pay)form.elements.ref.focus()
}
let feedbackTimer
function adminFeedback(b){
 const messages={
  commission:['','Agreed commission recorded'],driverCheck:['Driver check revoked','Driver verified'],
  verifyAccount:['Verification removed','Account verified'],verifyGallery:['Gallery approval removed','All photos approved'],
  verifyPost:['Listing verification removed','Listing verified'],remove:['Listing restored','Listing taken down'],
  block:['Access restored','Account suspended'],confirmBooking:['','Booking confirmed · Invoice queued'],
  declineBooking:['','Booking declined'],cash:['','Cash recorded'],recordPayment:['','Payment recorded · Receipt queued'],
  resolve:['Enquiry reopened','Enquiry resolved'],retry:['','Email queued again']
 }
 const clicked=b&&Array.from(main.querySelectorAll('.reviewRow button[value]')).find(el=>el.value===b.id&&!el.closest('[hidden]'))
 const status=$('#adminFeedback')
 if(clicked&&status&&status.getBoundingClientRect().top<0)clicked.closest('.reviewRow').prepend(status)
 if(!status)return
 status.textContent=b?messages[b.command][Number(b.enable)]:'Data refreshed'
 clearTimeout(feedbackTimer)
 feedbackTimer=setTimeout(()=>status.textContent='',4000)
}
const adminIcons={
 Agreements:'M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h4',
 Overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 Listings:'M3 17v-6l3-6h12l3 6v6H3z M3 11h18 M6 14h2m8 0h2 M5 17v2m14-2v2',
 Accounts:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 Bookings:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 15h2m4 0h2',
 Enquiries:'M3 4h18v13H9l-6 4zM7 9h10M7 13h6',
 Orders:'M4 7h16l1 14H3zM8 10V6a4 4 0 0 1 8 0v4',
 Billing:'M3 5h18v14H3zM3 10h18M7 15h4',
 Email:'M2 5h20v14H2zM2 5l10 8L22 5',
 Activity:'M2 12h5l3-9 4 18 3-9h5',
 Menu:'M3 6h18M3 12h18M3 18h18',
 Refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6'
}
const adminIcon=name=>`<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${adminIcons[name]}"/></svg>`
function trends(bookings){
 const day=ms=>new Date(ms+10800000).toISOString().slice(0,10)
 const now=Date.now()
 const days=Array.from({length:7},(_,i)=>day(now-(6-i)*86400000))
 const chart=(label,values,money)=>{
  const peak=Math.max(1,...values)
  const format=n=>money?'KSh '+n.toLocaleString('en-KE'):String(n)
  return `<div class="trend"><span>${label}</span><strong>${format(values.reduce((a,b)=>a+b,0))}</strong>
   <div class="bars">${days.map((d,i)=>`<div title="${d} · ${format(values[i])}"><small>${values[i]?values[i].toLocaleString('en',{notation:'compact'}):'–'}</small><i style="height:${2+values[i]*64/peak}px"></i><span>${new Date(d).toLocaleDateString('en',{weekday:'short',timeZone:'UTC'})}</span></div>`).join('')}</div></div>`
 }
 const totals=new Map(days.map(day=>[day,{requests:0,revenue:0}]))
 for(const r of bookings){
  const created=totals.get(day(Date.parse(r.created)))
  if(created)created.requests++
  if(r.status==='paid'&&r.paid){
   const paid=totals.get(day(Date.parse(r.paid)))
   if(paid)paid.revenue+=r.amount
  }
 }
 return '<div class="trends">'+chart('Booking revenue received',Array.from(totals.values(),x=>x.revenue),true)+chart('Booking requests',Array.from(totals.values(),x=>x.requests),false)+'</div>'
}
function control(action,id,label,enable=true,index=-1){
 return `<button class="btn outline" onclick="adminAction(this,'${action}',this.value,${!!enable},${index})" value="${e(id)}">${e(label)}</button>`
}
function adminView(){
 const a=db.admin
 if(!a){
  main.innerHTML='<section class="adminEntry">'+(db.adminConfigured?loginPanel():'<h2>Administrator setup pending</h2>')+'</section>'
  return
 }
 const pages=['Overview','Listings','Accounts','Bookings','Enquiries','Orders','Agreements','Billing','Email','Activity']
 const tab=pages.includes(route.split('/')[1])?route.split('/')[1]:'Overview'
 const bookings=a.requests.filter(r=>r.reference.startsWith('MD-BK-'))
 const enquiries=a.requests.filter(r=>r.reference.startsWith('MD-IN-'))
 const active=a.listings.filter(x=>x.active)
 const count=x=>x.photoCount||Number(!!x.hasPhoto)
 const approved=x=>x.photos===(1<<count(x))-1
 const pendingPhotos=active.filter(x=>count(x)&&!approved(x)).length
 const row=(label,title,body,buttons='')=>`<article class="reviewRow"><small class="${/declined|suspended|failed|removed/i.test(label)?'badState':/pending|queued|confirmed|new/i.test(label)?'waiting':/paid|live|active|resolved|accepted/i.test(label)?'good':''}">${e(label.replaceAll('_',' '))}</small><h3>${e(title)}</h3><div class="sub">${body}</div><div class="reviewActions">${buttons}</div></article>`
 const requests=r=>row(r.status+' · '+r.reference,r.item||r.interest,
  e([r.name||r.firstName+' '+r.lastName,r.phone,r.email,r.start,r.end,r.amount?cash(r.amount):'',r.ref,r.message||r.notes].filter(Boolean).join(' · ')),
  r.status==='pending_review'?control('confirmBooking',r.reference,'Confirm & invoice')+control('declineBooking',r.reference,'Decline'):
  ['confirmed','paid'].includes(r.status)?link('doc/'+r.reference,'Invoice','btn outline')+
  (r.kind==='hire'?hireButtons(r.reference)+driverButton(r.reference,db.orders.find(o=>o.id===r.reference)?.driver):'')+
  (r.status==='confirmed'?(r.payment==='cash'?control('recordPayment',r.reference,'Record cash'):'Contact support to reconcile'):link('doc/'+r.reference+'/paid','Receipt','btn')):
  r.message?control('resolve',r.reference,r.status==='new'?'Resolve':'Reopen',r.status==='new'):'')
 let rows=[]
 if(tab==='Agreements'){
  for(const o of db.orders.filter(isHireBooking))rows.push(row(agreementStatus(o),o.item.name,e(o.customer+' · '+o.id+' · '+o.start+' → '+o.end),agreementActions(o)))
  for(const x of a.listings.filter(x=>x.g===1&&x.active))rows.push(row('Listing agreement',x.name,e(x.email+' · '+cash(x.price)+' / day'),link('doc/'+x.id+'/listing','View listing agreement','btn outline')))
 }
 else if(tab==='Billing')rows=bookings.filter(r=>['paid','confirmed'].includes(r.status)).map(requests)
 else if(tab==='Accounts')rows=a.users.map(u=>row((u.id===a.self?'Administrator':u.role)+' · '+(u.blocked?'Suspended':'Active'),u.email,(u.verified?badge('account')+' Verified':'Unverified')+(u.role==='Service provider'?'<p>'+e(u.business?[u.business,u.area,u.specialty,'Private reference '+u.reference].join(' · '):'Awaiting business profile')+'</p>':''),(u.role==='Service provider'&&!u.business&&!u.verified?'':control('verifyAccount',u.id,u.verified?'Revoke verification':'Verify account',!u.verified))+(u.id===a.self?'':control('block',u.id,u.blocked?'Restore access':'Suspend',!u.blocked))))
 else if(tab==='Listings')rows=a.listings.map(x=>row(displayCategory(x)+' · '+(x.active?(x.verified&&(!count(x)||x.photos===(1<<count(x))-1)?'Reviewed':'Pending review'):x.removed?'Removed':'Withdrawn'),x.name,
  (x.verified?'<span class="verifiedLabel">Listing details approved</span>':'<span class="waiting">Awaiting verification</span>')+'<br>'+e(x.email+' · '+x.city+' · '+cash(x.price))+'<p>'+e(x.info)+'</p>'+(x.video?'<a class="accent" href="https://youtu.be/'+e(x.video)+'" target="_blank" rel="noopener">Watch review ↗</a>':'')+
  '<div class="inspect">'+Array.from({length:count(x)},(_,i)=>{
   return `<div><a href="/admin/photo/${x.id}/${i}" target="_blank" rel="noopener"><img loading="lazy" alt="Photo ${i+1}" src="/admin/photo/${x.id}/${i}"></a></div>`
  }).join('')+'</div>',(count(x)&&x.active?control('verifyGallery',x.id,approved(x)?'Revoke photo approval':'Approve all photos ('+count(x)+')',!approved(x),count(x)):'')+(x.g===1?link('doc/'+x.id+'/listing','Listing agreement','btn outline'):'')+control('verifyPost',x.id,x.verified?'Revoke approval':'Approve listing',!x.verified)+(x.active||x.removed?control('remove',x.id,x.removed?'Restore':'Take down',!x.removed):'')))
 else if(tab==='Bookings')rows=bookings.map(requests)
 else if(tab==='Enquiries')rows=enquiries.map(requests)
 else if(tab==='Orders')rows=a.orders.map(x=>row(x.state,x.name,e(cash(x.total)+' · '+x.id+' · '+(x.checkout||'')),(x.g===1&&['Confirmed','Paid'].includes(x.state)?hireButtons(x.id)+driverButton(x.id,x.driver):'')+(x.state==='Confirmed'?(x.checkout==='Pending'?btn('reconcile',x.id,'Check M-Pesa'):['Starting','Review'].includes(x.checkout)?'Requires reconciliation':control('cash',x.id,'Record cash')):'')))
 else if(tab==='Email')rows=a.mail.map(x=>row(x.sent?'Accepted by provider':x.attempts>=6?'Delivery failed':'Queued',x.action==='payment'?'Payment & receipt':'Invoice',e(x.id+' · '+x.attempts+' attempts'),!x.sent&&x.attempts>=6?control('retry',x.key,'Retry'):''))
 else if(tab==='Activity')rows=a.audit.map(x=>row(x.created+' UTC',x.action,e(x.actor+' · '+x.target)))
 if(tab==='Listings')for(const item of a.catalogue||[]){
  rows.push(row(item.company+' · '+categories[item.g],item.name,
    'On request · '+cash(item.price)+(item.g===1?' / day':'')+' · '+item.gallery.length+' images',
    '<a href="/marketplace#listing/'+item.id+'" class="btn outline">View catalogue entry</a>'))
 }
 if(tab==='Billing'){
  const fees=new Map((a.commissions||[]).map(c=>[c.order_id,c]))
  for(const order of a.orders.filter(o=>o.state==='Paid')){
   const fee=fees.get(order.id)
   rows.push(row('Paid order · '+order.id,order.name,e(cash(order.total)+(fee?' · Agreed commission '+cash(fee.amount)+' · '+fee.agreement:' · No commission recorded')),fee?'':control('commission',order.id,'Record agreed commission')))
  }
 }
 const overview=tab==='Overview'
 const tasks=[
  ['Bookings','Booking requests',bookings.filter(r=>r.status==='pending_review').length],
  ['Listings','Galleries to review',pendingPhotos],
  ['Accounts','Accounts to verify',a.users.filter(x=>!x.verified&&!x.blocked).length],
  ['Enquiries','Open enquiries',enquiries.filter(x=>x.status==='new').length],
  ['Email','Failed emails',a.mail.filter(x=>!x.sent&&x.attempts>=6).length]
 ]
 const due=bookings.filter(r=>r.status==='confirmed')
 const metricsList=[['Listings','Active submissions',active.length],['Bookings','New bookings',tasks[0][2]],['Accounts','Accounts',a.users.length],['Billing','Direct invoices due',due.length]]
 const sidebar=pages.map(name=>{
  const n=tasks.find(t=>t[0]===name)?.[2]
  return `<a href="#admin/${name}" ${tab===name?'aria-current="page"':''} title="${name}">${adminIcon(name)}<span>${name}</span>${n?'<b>'+n+'</b>':''}</a>`
 }).join('')
 const queue=tasks.filter(x=>x[2]).map(([page,title,n])=>link('admin/'+page,adminIcon(page)+'<span>'+title+'</span><b>'+n+'</b> ›')).join('')
 const overviewBody=!overview?'':`<p class="sub">Configuration · Email ${a.integrations?.email?'configured':'off'} · M-Pesa ${e(a.integrations?.payments)} · Storage ${a.integrations?.storage?'available':'offline'}</p><div class="kpis">${metricsList.map(([page,title,n])=>link('admin/'+page,adminIcon(page)+'<strong>'+n+'</strong><span>'+title+'</span>')).join('')}</div>
 <div class="overviewGrid"><div><h3>Booking activity</h3><p>Last 7 days · Nairobi time</p>${trends(bookings)}</div>
 <div class="queue"><h3>Needs attention</h3>${queue||'<p>All caught up</p>'}</div></div>`
 const billing=tab==='Billing'?`<div class="billingTotal">Agreed commissions · KSh ${(a.commissions||[]).reduce((n,c)=>n+c.amount,0).toLocaleString('en-KE')} (excludes payment collection)<br>Direct bookings outstanding · ${due.length} invoices <strong>KSh ${due.reduce((n,r)=>n+r.amount,0).toLocaleString('en-KE')}</strong></div>`:''
 main.innerHTML=`<section class="console">
 <aside id="sections" aria-label="Administration">${sidebar}</aside>
 <div class="workspace">
 <div class="desk"><button id="sectionsToggle" aria-controls="sections" aria-label="Toggle sections">${adminIcon('Menu')}</button>
 <h2>${tab}</h2><button class="reload" data-act="refresh" aria-label="Refresh" title="Refresh">${adminIcon('Refresh')}</button>${link('sell','+ New listing','btn')}</div>
 <div id="adminFeedback" role="status"></div>
 ${overview?overviewBody:billing+`<input type="search" id="portalSearch" aria-label="Search ${tab}" placeholder="Search ${tab.toLowerCase()}…">
 <div class="reviewGrid">${rows.join('')}</div><p id="noResults" ${rows.length?'hidden':''}>${rows.length?'No matching results.':'No entries yet.'}</p>`}
 </div></section>`
 const toggle=$('#sectionsToggle'),shell=$('.console')
 const narrow=matchMedia('(max-width: 860px), (max-aspect-ratio: 2/3)')
 function syncMenu(){
  const expanded=narrow.matches?shell.classList.contains('menuOpen'):!document.body.classList.contains('compactNav')
  toggle.setAttribute('aria-expanded',expanded)
 }
 toggle.onclick=()=>{
  if(narrow.matches)shell.classList.toggle('menuOpen')
  else document.body.classList.toggle('compactNav')
  syncMenu()
 }
 shell.onkeydown=ev=>{
  if(ev.key==='Escape'&&shell.classList.contains('menuOpen')){toggle.click();toggle.focus()}
 }
 $('#sections').onclick=()=>{shell.classList.remove('menuOpen');syncMenu()}
 syncMenu()
 const search=$('#portalSearch')
 if(search)search.oninput=()=>{
  const q=search.value.trim().toLowerCase()
  for(const item of main.querySelectorAll('.reviewRow'))item.hidden=!item.textContent.toLowerCase().includes(q)
  $('#noResults').hidden=!!main.querySelector('.reviewRow:not([hidden])')
 }
}
