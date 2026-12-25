import {randomInt,randomBytes,createHash} from 'node:crypto'

const mailbox='info@marveldriveautomart.com'
const test=!process.env.RENDER && process.env.NODE_ENV==='test' && process.env.TEST_SMTP_PORT
const key=test?'':process.env.RESEND_API_KEY?.trim()
const sender=process.env.EMAIL_FROM?.trim() || 'MarvelDrive Automart <noreply@marveldriveautomart.com>'
// The API key is scoped to the verified MarvelDrive root domain. Never send from
// a different company or an unverified subdomain, or fall back after an API error.
const senderAddress=sender.match(/^[^<>\r\n]+ <([^<>\r\n]+)>$/)?.[1] || sender
const validSender=/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@marveldriveautomart\.com$/i.test(senderAddress)
async function resend({to,subject,text,html}){
 if(!validSender)throw Object.assign(Error('Invalid EMAIL_FROM for MarvelDrive'),{code:'MAIL_CONFIG'})
 const result=await fetch('https://api.resend.com/emails',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:JSON.stringify({from:sender,reply_to:mailbox,to:[to.address],subject,text,html})
 })
 if(!result.ok||!(await result.json()).id){
  throw Object.assign(Error('Resend delivery failed'),{code:'RESEND',responseCode:result.status})
 }
}
const nodemailer=!key&&(test||process.env.SMTP_PASS)?(await import('nodemailer')).default:null
const transport=key?{sendMail:resend}:test ? nodemailer.createTransport({host:'127.0.0.1',port:Number(test),ignoreTLS:true})
 : process.env.SMTP_PASS && nodemailer.createTransport({
 host:'mail.privateemail.com',port:465,secure:true,
 auth:{user:mailbox,pass:process.env.SMTP_PASS},
 connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000
})
export const mailReady=!!transport
// Keep addresses, credentials and server response text out of logs.
function mailFailure(stage,err){
 const category=['RESEND','MAIL_CONFIG','EAUTH','ETIMEDOUT','ESOCKET','ECONNECTION','EENVELOPE','EMESSAGE','EDNS'].includes(err.code)?err.code:'OTHER'
 console.warn('Mail '+stage+' failed',category,Number(err.responseCode)||0)
}
if(process.env.RENDER && mailReady && !key){
 transport.verify().then(()=>console.info('Mail connection verified'),err=>mailFailure('connection',err))
}
const pepper=randomBytes(32)
const fingerprint=(email,purpose,code)=>createHash('sha256').update(pepper).update(JSON.stringify([email,purpose,code])).digest('hex')

export function challenges(db){
 db.exec('CREATE TABLE IF NOT EXISTS challenges(email TEXT,purpose TEXT,hash TEXT,expires INTEGER,tries INTEGER,PRIMARY KEY(email,purpose))')
 return {
 async issue(email,purpose){
  const code=String(randomInt(10000000,100000000))
  const hash=fingerprint(email,purpose,code)
  const title=purpose==='reset'?'Reset your password':'Verify your email'
  db.prepare('DELETE FROM challenges WHERE expires<=?').run(Date.now())
  db.prepare('INSERT OR REPLACE INTO challenges VALUES(?,?,?,?,5)').run(email,purpose,hash,Date.now()+600000)
  try{
   await transport.sendMail({from:'MarvelDrive Automart <'+mailbox+'>',to:{address:email,name:''},subject:title+' | MarvelDrive Automart',
    html:`<div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:28px;color:#101828"><strong style="color:#0648ff">MARVELDRIVE AUTOMART</strong><h1 style="font-size:24px">${title}</h1><p>Enter this code on MarvelDrive Automart within 10 minutes.</p><p style="background:#eef3ff;padding:18px;font:bold 28px monospace;letter-spacing:4px;text-align:center">${code}</p><p>Never share this code. If you didn’t request it, ignore this email.</p></div>`,
    text:title+' with this MarvelDrive Automart code: '+code+'\n\nIt expires in 10 minutes. Never share this code. If you did not request it, ignore this email.'})
  }catch(err){
   mailFailure("delivery",err)
   db.prepare('DELETE FROM challenges WHERE hash=?').run(hash)
   throw Error('Email delivery failed')
  }
 },
 consume(email,purpose,code){
  const row=db.prepare('UPDATE challenges SET tries=tries-1 WHERE email=? AND purpose=? AND expires>? AND tries>0 RETURNING hash').get(email,purpose,Date.now())
  if(!row||typeof code!=='string'||row.hash!==fingerprint(email,purpose,code))return false
  return db.prepare('DELETE FROM challenges WHERE hash=?').run(row.hash).changes===1
 }
 }
}


// Forward website enquiries only to the established company mailbox. The
// persistent enquiry record remains available if the mail service is unavailable.
export async function notifyLandingRequest(reference,record){
 if(!transport)return false
 const lines=Object.entries(record).map(([key,value])=>key+': '+(value??'')).join('\n')
 try{
  await transport.sendMail({from:'MarvelDrive Automart <'+mailbox+'>',to:{address:mailbox,name:'MarvelDrive Automart'},subject:(record.kind?'Booking request ':'Website enquiry ')+reference,text:'New website request '+reference+'\n\n'+lines+'\n\nThis is a request only. No funds were collected and no booking has been confirmed.'})
  return true
 }catch(err){mailFailure('enquiry',err);return false}
}

/**
 * Notify account holders only after the marketplace has persisted a real order
 * or a successful state transition. The addresses are read from account storage,
 * not from user-supplied request fields. Sample listings never send email.
 */
export function recipientsFor({buyer,seller,action}){
 if(buyer===seller)return []
 return ['quote','account'].includes(action)?[buyer]:['order','accept','agree','cancel','payment','agreement'].includes(action)?[buyer,seller]:[]
}
const escapeMail=value=>String(value??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
export async function notifyMarketplaceOrder(db,event){
 if(!transport||!event)return false
 const {id,buyer,action,item,state,hire,total}=event
 const targets=recipientsFor(event).filter(uid=>!event.recipient||uid===event.recipient)
 if(!targets.length)return false
 const outcomes=await Promise.all(targets.map(async uid=>{
  const email=uid==='guest'?event.guestEmail:db.prepare('SELECT email FROM users WHERE id=?').get(uid)?.email
  if(!email)return false
  const client=uid===buyer
  const admin=buyer==='guest'&&!client
  const base='https://marveldriveautomart.com/'+(admin?'admin':'marketplace')+'#'
  const doc=base+'doc/'+encodeURIComponent(id)
  const invoice=['accept','agree','payment'].includes(action)
  const [title,body]={
   account:state==='Verified'?['Your account is verified','Thank you for completing the account check. You can now review your profile and manage your requests.']:['Account review required','Your verification status has changed. Please check your profile or contact us if you need assistance.'],
   order:client?['Request received','Thank you for your request. We’ll email you when the provider responds. No payment has been taken.']:['New marketplace request','A client has requested your vehicle, product or service. Please review the details and confirm availability or send a quote.'],
   quote:['Your quote is ready','Thank you for waiting. Please review the quoted amount and accept it if you wish to proceed.'],
   accept:['Booking / order confirmed · Invoice',client?'Thank you for choosing MarvelDrive Automart. Your booking or order is confirmed. Please review your invoice before paying.':'Thank you for confirming availability. Please review the invoice and coordinate the next steps with your client.'],
   agree:['Order confirmed · Invoice',client?'Thank you for accepting the quote. Your invoice is ready.':'Your client has accepted your quote. Please review the invoice and arrange the service with your client.'],
   cancel:['Marketplace request cancelled','This request is now closed. If you need help with another booking, please contact us.'],
   payment:['Payment confirmed · Receipt',client?'Thank you for your payment. We have recorded it successfully. Please keep your receipt for your records.':'Payment has been recorded for this order. Please coordinate handover or service with your client. This notice does not confirm a provider payout.'],
   agreement:['Car hire agreement ready','The driver check and hire details are complete. Please review the agreement together before signing.']
  }[action]
  const links=[]
  if(action==='payment')links.push(['Download receipt',doc+'/paid?download=1'])
  if(invoice)links.push(['Download invoice',doc+'?download=1'])
  if(hire&&(invoice||action==='agreement'))links.push(['Download hire agreement',doc+'/contract?download=1'])
  links.push([action==='account'?'View account':'View order',base+(admin?'admin/Bookings':'orders')])
  const details=[['Reference',id],['Item',item],['Status',state]]
  if(total>0)details.push([event.deposit?'Reservation deposit':action==='quote'?'Quote':'Total','KSh '+Number(total).toLocaleString('en-KE')])
  const note=action==='account'?'Sign in to review your account.':(hire&&invoice?'A draft agreement must be verified and completed before signing. ':'')+(action==='payment'?'Check your receipt and contact us if you do not recognise the payment. ':'')+'Sign in with this email address to access your private documents.'
  const text=['Hello,',body,...details.map(([k,v])=>k+': '+v),...links.map(([k,v])=>(k==='Download invoice'?'Invoice':k)+': '+v),note,'Kind regards,\nMarvelDrive Automart\n'+mailbox].join('\n\n')
  const html=`<div style="background:#edf3fb;padding:18px;font:16px/1.55 Arial,sans-serif;color:#112948"><div style="max-width:560px;margin:auto;background:white;border-radius:12px;overflow:hidden">
  <div style="background:#081e40;padding:18px 26px"><img width="185" alt="MarvelDrive Automart" src="https://marveldriveautomart.com/logo.png"></div>
  <div style="padding:24px"><h1 style="font-size:23px;margin:0 0 18px">${title}</h1>Hello,<p>${body}</p>
  <table width="100%" cellpadding="7" style="font-size:14px;background:#f2f6fb">${details.map(([k,v])=>'<tr><td>'+k+'</td><td><b>'+escapeMail(v)+'</b></td></tr>').join('')}</table>
  <p style="font-size:14px">${note}</p>${links.map(([k,url],i)=>'<a style="display:inline-block;margin:4px 6px 4px 0;background:'+(i?'#112e58':'#065aca')+';color:white;font-size:14px;font-weight:bold;text-decoration:none;padding:12px 16px;border-radius:6px" href="'+escapeMail(url)+'">'+k+'</a>').join('')}
  <p>Kind regards,<br><b>MarvelDrive Automart</b><br><a href="mailto:${mailbox}">${mailbox}</a></p></div></div></div>`
  try{
   await transport.sendMail({from:'MarvelDrive Automart <'+mailbox+'>',to:{address:email,name:''},subject:title+' | MarvelDrive Automart',text,html})
   return true
  }catch(err){mailFailure('order',err);return false}
 }))
 return outcomes.every(Boolean)
}
