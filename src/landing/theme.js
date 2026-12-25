(()=>{
 const root=document.documentElement,key='marveldrive.appearance'
 const device=matchMedia('(prefers-color-scheme: dark)')
 let preference,button
 try{preference=localStorage.getItem(key)}catch{}
 function apply(){
  const dark=preference==='dark'||(preference!=='light'&&device.matches)
  root.dataset.theme=dark?'dark':'light'
  if(button){
   button.title=dark?'Switch to light mode':'Switch to dark mode'
   button.setAttribute('aria-label',button.title)
  }
 }
 apply()
 device.addEventListener('change',apply)
 window.addEventListener('storage',event=>{
  if(event.key===key||event.key===null){preference=event.newValue;apply()}
 })
 window.addEventListener('pageshow',event=>{
  if(event.persisted){try{preference=localStorage.getItem(key)}catch{}apply()}
 })
 document.addEventListener('DOMContentLoaded',()=>{
  const target=document.querySelector('.adminPortal header')||document.querySelector('header .tools,header .nav-actions')
  if(!target)return
  button=document.createElement('button')
  button.type='button'
  button.id='appearance'
  button.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="dayIcon"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g><path class="nightIcon" d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/></svg>'
  button.onclick=()=>{
   preference=root.dataset.theme==='dark'?'light':'dark'
   try{localStorage.setItem(key,preference)}catch{}
   apply()
  }
  apply()
  target.insertBefore(button,target.querySelector(':scope > #menu'))
 })
})()
