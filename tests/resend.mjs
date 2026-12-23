import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
process.env.RESEND_API_KEY='test-only'
delete process.env.TEST_SMTP_PORT
const {challenges,mailReady}=await import('../codes.mjs')
assert(mailReady)
const db=new DatabaseSync(':memory:')
const codes=challenges(db)
let body,ok=true
global.fetch=async(url,opts)=>{
 assert.equal(url,'https://api.resend.com/emails')
 assert.equal(opts.headers.Authorization,'Bearer test-only')
 body=JSON.parse(opts.body)
 return Response.json(ok?{id:'accepted'}:{error:'rejected'},{status:ok?200:403})
}
const email='test@example.com'
for(const purpose of ['reset','register']){
 await codes.issue(email,purpose)
 assert.deepEqual(body.to,[email])
 assert.match(body.from,/security@auth\.marveldriveautomart\.com/)
 const [code]=body.text.match(/\d{8}/)
 assert(body.html.includes(code))
 assert(codes.consume(email,purpose,code))
 assert(!codes.consume(email,purpose,code))
}
ok=false
await assert.rejects(codes.issue(email,'reset'),/Email delivery failed/)
assert.equal(db.prepare('SELECT count(*) n FROM challenges').get().n,0)
console.log('Resend mock tests passed including rejection cleanup')
