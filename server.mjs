import http from 'node:http'
import { DB } from './db.mjs'
import worker from './dist/server/index.js'
const live='https://marveldrive-automart.praiseworthychart128.chatgpt.site/'
http.createServer(async(req,res)=>{
 try {
 if(!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end()
 const path=new URL(req.url,'http://localhost').pathname
 if(path==='/health')return res.writeHead(200).end('ok')
 if(path==='/signin-with-chatgpt')return res.writeHead(302,{location:live}).end()
 const r=await worker.fetch(new Request('http://localhost'+path),{DB})
 let body=Buffer.from(await r.arrayBuffer())
 if(r.headers.get('content-type')?.includes('text/html')){
 const html=body.toString()
 const start=html.indexOf('function loginPanel(){')
 const end=html.indexOf('function render(){',start)
 if(start<0||end<0)throw Error('Missing preview panel')
 body=Buffer.from(html.slice(0,start)+`function loginPanel(){
 return '<div class="panel">This preview is for browsing. <a class="accent" href="${live}'+encodeURI(location.hash).replaceAll('"','%22')+'">Continue on MarvelDrive to sign in →</a></div>'
 }
 `+html.slice(end))
 }
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(body)
 }catch{res.writeHead(500).end('Server error')}
}).listen(Number(process.env.PORT||4173),'0.0.0.0')
