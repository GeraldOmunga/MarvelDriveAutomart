import fs from 'node:fs'
const logo=fs.readFileSync('src/logo.png')
if(logo.toString('hex',0,8)!=='89504e470d0a1a0a') throw Error('Expected a PNG logo')
const read=p=>fs.readFileSync('src/'+p,'utf8')
fs.mkdirSync('dist/server',{recursive:true})
const assets=Object.fromEntries(['mercedes.webp','services.webp','camaro.webp','ferrari.webp','mustang.webp','fiat.webp','porsche.webp','villa.webp','rover.webp','m4.webp','prado.webp','benz.webp','manrope.woff2','display.woff2'].map(f=>['/'+f,fs.readFileSync('src/'+f).toString('base64')]))
fs.writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';const logo='+JSON.stringify(logo.toString('base64'))+',html='+JSON.stringify(read('index.html').replace('HERO_VIDEO',fs.readFileSync('src/hero.mp4').toString('base64')).replace('HERO_POSTER',fs.readFileSync('src/hero.png').toString('base64')))+',art="'+fs.readFileSync('src/showroom.png').toString('base64')+'"\n'+read('worker.js'))
