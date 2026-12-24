function badge(label){
 return `<svg class="verifiedSeal" role="img" aria-label="Verified ${label}" viewBox="0 0 24 24"><title>Verified ${label}</title><path fill="#168bff" d="M12 0l3 2 4 .4 1.6 3.5L24 9l-1 3 1 3-3.4 3-1.6 3.6-4 .4-3 2-3-2-4-.4L3.4 18 0 15l1-3-1-3 3.4-3L5 2.4 9 2z"/><path d="m6.5 12 3.6 3.6L17.5 8" fill="none" stroke="white" stroke-width="2.5"/></svg>`
}
function metrics(rows){
 return '<div class="metrics">'+rows.map(([k,v])=>'<div><small>'+e(k)+'</small><strong>'+e(v)+'</strong></div>').join('')+'</div>'
}
function profileSettings(){
 const u=db.profile
 if(!u)return ''
 return `<div class="panel profileCard"><div><small>ACCOUNT TYPE</small><h3>${e(u.role)} ${u.verified?badge('account'):''}</h3><p class="sub">${u.verified?'Verified by MarvelDrive':'Awaiting admin verification'}</p></div>
 <div>${u.admin?link('admin','Admin dashboard','btn'):''}<button class="btn outline" onclick="changeRole()">Change account type</button></div></div>`
}
function roleMenu(role){
 return '<label>Account type<select name="role">'+['Client','Dealer','Hirer','Service provider'].map(r=>'<option '+(r===role?'selected':'')+'>'+r+'</option>').join('')+'</select></label>'
}
function changeRole(){
 popup('Account type','<form data-action="profile">'+roleMenu(db.profile.role)+'<p class="sub">Changing type requires a new verification by an administrator.</p><button class="btn">Save account type</button></form>')
}
function moderate(command,id,enable,index){
 let ref
 if(command==='recordPayment'){
  ref=prompt('Only record a payment you have received in full. Enter its payment reference.')
  if(!ref?.trim())return
 }else if(!confirm('Confirm '+({verifyAccount:'account verification',verifyPhoto:'photo verification',verifyPost:'post verification',remove:'listing removal',block:'account suspension',declineBooking:'booking rejection',confirmBooking:'booking and invoice',retry:'email retry',resolve:'enquiry resolution'}[command]||'change')+(enable?'?':' reversal?')))return
 send({action:'admin',command,id,enable,index,ref})
}
function control(action,id,label,enable=true,index=-1){
 return `<button class="btn outline" onclick="moderate('${action}',this.value,${!!enable},${index})" value="${e(id)}">${e(label)}</button>`
}
function adminView(){
 const a=db.admin
 if(!a){
  const configured=db.adminConfigured
  const title=!configured?'Administrator setup pending':db.guest?'Administrator sign-in':'Administrator access required'
  const message=!configured?'The site owner has not assigned an administrator yet. Creating a marketplace account does not grant access.':db.guest?'Use the account assigned by the site owner.':'Your current account has no administrative permissions. Sign out to use the administrator account.'
  main.innerHTML=`<section class="portalLogin"><div class="panel"><small class="authTag">MARVELDRIVE / ADMINISTRATION</small><h2>${title}</h2><p class="sub">${message}</p>
  ${configured&&!db.guest?btn('logout','','Switch account'):''} ${link('home','Return to marketplace','accent')}</div>${configured&&db.guest?loginPanel():''}</section>`
  return
 }
 const pages=['Overview','Accounts','Listings','Bookings','Enquiries','Orders','Email','Activity']
 const tab=pages.includes(route.split('/')[1])?route.split('/')[1]:'Overview'
 const bookings=a.requests.filter(r=>r.reference.startsWith('MD-BK-'))
 const enquiries=a.requests.filter(r=>r.reference.startsWith('MD-IN-'))
 const active=a.listings.filter(x=>x.active)
 const count=x=>x.photoCount||Number(!!x.hasPhoto)
 const pendingPhotos=active.reduce((sum,x)=>sum+Array.from({length:count(x)},(_,i)=>!(x.photos&(1<<i))).filter(Boolean).length,0)
 const summary=metrics([['Live listings',active.length],['Photos to check',pendingPhotos],['Accounts to check',a.users.filter(x=>!x.verified&&!x.blocked).length],['New bookings',bookings.filter(r=>r.status==='pending_review').length]])
 const row=(label,title,body,buttons='')=>`<article class="reviewRow"><small>${e(label)}</small><h3>${e(title)}</h3><div class="sub">${body}</div><div class="reviewActions">${buttons}</div></article>`
 const requests=r=>row(r.status+' · '+r.reference,r.item||r.interest,
  e([r.name||r.firstName+' '+r.lastName,r.phone,r.email,r.start,r.end,r.amount?cash(r.amount):'',r.message||r.notes].filter(Boolean).join(' · ')),
  r.status==='pending_review'?control('confirmBooking',r.reference,'Confirm & invoice')+control('declineBooking',r.reference,'Decline'):
  r.status==='confirmed'?link('doc/'+r.reference,'Invoice','btn')+control('recordPayment',r.reference,'Record payment'):
  r.status==='paid'?link('doc/'+r.reference+'/paid','Receipt','btn'):r.message?control('resolve',r.reference,r.status==='new'?'Resolve':'Reopen',r.status==='new'):'')
 let rows=[]
 if(tab==='Overview'){
  rows=[['Listings',active.filter(x=>!x.verified).length+' unverified posts','Review photos and descriptions separately.'],['Accounts',a.users.length+' registered accounts','Review account types and manage access.'],['Bookings',bookings.length+' booking requests','Confirm availability and issue documents.'],['Enquiries',enquiries.filter(x=>x.status==='new').length+' open enquiries','Follow up with customers.'],['Email',a.mail.filter(x=>!x.sent).length+' pending messages','Monitor invoice and receipt deliveries.']].map(([page,title,body])=>row(page,title.startsWith('1 ')?title.replace(/enquiries$/,'enquiry').replace(/s$/,''):title,body,link('admin/'+page,'Open '+page.toLowerCase()+' →','accent')))
 }else if(tab==='Accounts')rows=a.users.map(u=>row((u.id===a.self?'Administrator':u.role)+' · '+(u.blocked?'Suspended':'Active'),u.email,u.verified?badge('account')+' Verified':'Unverified',control('verifyAccount',u.id,u.verified?'Revoke verification':'Verify account',!u.verified)+(u.id===a.self?'':control('block',u.id,u.blocked?'Restore access':'Suspend',!u.blocked))))
 else if(tab==='Listings')rows=a.listings.map(x=>row(categories[x.g]+' · '+(x.active?'Live':x.removed?'Removed':'Withdrawn'),x.name,
  e(x.email+' · '+x.city+' · '+cash(x.price))+'<p>'+e(x.info)+'</p>'+(x.video?'<a class="accent" href="https://youtu.be/'+e(x.video)+'" target="_blank" rel="noopener">Watch review ↗</a>':'')+
  '<div class="inspect">'+Array.from({length:count(x)},(_,i)=>{
   const ok=x.photos&(1<<i)
   return `<div><a href="/photo/${x.id}/${i}" target="_blank" rel="noopener"><img loading="lazy" alt="Photo ${i+1}" src="/photo/${x.id}/${i}"></a>${ok?badge('photo'):''}${control('verifyPhoto',x.id,ok?'Revoke':'Verify photo',!ok,i)}</div>`
  }).join('')+'</div>',control('verifyPost',x.id,x.verified?'Revoke post badge':'Verify post',!x.verified)+(x.active||x.removed?control('remove',x.id,x.removed?'Restore':'Take down',!x.removed):'')))
 else if(tab==='Bookings')rows=bookings.map(requests)
 else if(tab==='Enquiries')rows=enquiries.map(requests)
 else if(tab==='Orders')rows=a.orders.map(x=>row(x.state,x.name,e(cash(x.total)+' · '+x.id)))
 else if(tab==='Email')rows=a.mail.map(x=>row(x.sent?'Accepted by provider':x.attempts>=6?'Delivery failed':'Queued',x.action==='payment'?'Payment & receipt':'Invoice',e(x.id+' · '+x.attempts+' attempts'),!x.sent&&x.attempts>=6?control('retry',x.key,'Retry'):''))
 else if(tab==='Activity')rows=a.audit.map(x=>row(x.created+' UTC',x.action,e(x.actor+' · '+x.target)))
 main.innerHTML=`<section class="console"><div class="desk"><div><small>MARVELDRIVE &nbsp; / &nbsp; ADMINISTRATION</small><h2>${e(tab)}</h2></div><div>${btn('refresh','','Refresh','btn outline')} ${link('sell','+ New listing','btn')}</div></div>
 ${summary}<div class="tabs">${pages.map(name=>link('admin/'+name,name,tab===name?'active':'')).join('')}</div>
 <input id="portalSearch" aria-label="Filter results" placeholder="Search this tab…" oninput="for(const item of document.querySelectorAll('.reviewRow'))item.hidden=!item.textContent.toLowerCase().includes(this.value.toLowerCase())">
 <div class="reviewGrid">${rows.join('')||'<p class="sub">No entries yet.</p>'}</div></section>`
}
