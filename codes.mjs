import nodemailer from 'nodemailer'
import {randomInt,randomBytes,createHash} from 'node:crypto'

const mailbox='info@marveldriveautomart.com'
const test=!process.env.RENDER && process.env.NODE_ENV==='test' && process.env.TEST_SMTP_PORT
const key=test?'':process.env.RESEND_API_KEY?.trim()
const sender='security@auth.marveldriveautomart.com'
async function resend({to,subject,text,html}){
 const result=await fetch('https://api.resend.com/emails',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:JSON.stringify({from:'MarvelDrive Automart <'+sender+'>',reply_to:mailbox,to:[to.address],subject,text,html})
 })
 if(!result.ok||!(await result.json()).id){
  throw Object.assign(Error('Resend delivery failed'),{code:'RESEND',responseCode:result.status})
 }
}
const transport=key?{sendMail:resend}:test ? nodemailer.createTransport({host:'127.0.0.1',port:Number(test),ignoreTLS:true})
 : process.env.SMTP_PASS && nodemailer.createTransport({
 host:'mail.privateemail.com',port:465,secure:true,
 auth:{user:mailbox,pass:process.env.SMTP_PASS},
 connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000
})
export const mailReady=!!transport
// Keep addresses, credentials and server response text out of logs.
function mailFailure(stage,err){
 const category=['RESEND','EAUTH','ETIMEDOUT','ESOCKET','ECONNECTION','EENVELOPE','EMESSAGE','EDNS'].includes(err.code)?err.code:'OTHER'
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
  await transport.sendMail({from:'MarvelDrive Automart <'+mailbox+'>',to:{address:mailbox,name:'MarvelDrive Automart'},subject:'Website enquiry '+reference,text:'New website enquiry '+reference+'\n\n'+lines+'\n\nThis is an enquiry only. No funds were collected.'})
  return true
 }catch(err){mailFailure('enquiry',err);return false}
}
