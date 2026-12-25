import {setupNav,views,selectView,sourcing,navigation} from './src/landing/catalog.js'
import {icon} from './src/landing/icons.js'
import fs from 'node:fs'
const read=p=>fs.readFileSync('src/'+p,'utf8')
import sharp from 'sharp'

// Use the homepage accent for the blue lettering, preserving chrome and transparency.
const accent=read('landing/styles.css').match(/--signal:\s*#([\da-f]{6})/i)[1]
const rgb=Buffer.from(accent,'hex')
const {data,info}=await sharp('src/logo.png').ensureAlpha().raw().toBuffer({resolveWithObject:true})
for(let i=0;i<data.length;i+=4){
 const x=(i/4)%info.width,y=Math.floor(i/4/info.width)
 if(x<1140||y<355||y>569)continue
 const blue=data[i+2]-Math.max(data[i],data[i+1])
 if(blue<=25)continue
 const mix=Math.min(1,(blue-25)/65)
 for(let c=0;c<3;c++)data[i+c]=Math.round(data[i+c]*(1-mix)+rgb[c]*mix)
}
const logo=await sharp(data,{raw:info}).png().toBuffer()
fs.mkdirSync('dist/server',{recursive:true})
const assets=Object.fromEntries(['hero.mp4','hero.png','mercedes.webp','services.webp','camaro.webp','ferrari.webp','mustang.webp','fiat.webp','porsche.webp','villa.webp','rover.webp','m4.webp','prado.webp','benz.webp','manrope.woff2','display.woff2'].map(f=>['/'+f,fs.readFileSync('src/'+f).toString('base64')]))
assets['/landing-logo.webp']=(await sharp(logo).resize({width:540,withoutEnlargement:true}).webp({quality:90}).toBuffer()).toString('base64')
fs.writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';const logo='+JSON.stringify(logo.toString('base64'))+',html='+JSON.stringify(read('index.html').replace('/*VIEWS*/',()=>setupNav.toString()+'\nsetupNav()\n'+views.toString()+'\n'+selectView.toString()).replace('/*SOURCING*/',()=>JSON.stringify(sourcing)).replace('/*MARKET_NAV*/',()=>JSON.stringify(navigation('marketplace'))).replace(/ICON_([a-z]+)/g,(_,name)=>icon(name,20)).replace('</style>',()=>read('portal.css')+read('landing/gallery.css')+read('showroom.css')+read('landing/navigation.css')+'</style>').replace('/*PORTAL*/',()=>read('portal.js')).replace('/*LISTING_EDITOR*/',()=>read('listings.js')).replace('HERO_VIDEO',fs.readFileSync('src/hero.mp4').toString('base64')).replace('HERO_POSTER',fs.readFileSync('src/hero.png').toString('base64')))+',art="'+fs.readFileSync('src/showroom.png').toString('base64')+'"\n'+read('worker.js'))
