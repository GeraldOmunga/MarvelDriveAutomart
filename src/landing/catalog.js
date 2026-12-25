export const images={
 hero:'/landing/hero-bugatti.webp',

 port:'/landing/port.webp',shipping:'/landing/shipping.webp',customs:'/landing/customs.webp',parts:'/landing/parts.webp',
 workshop:'/landing/workshop.webp',repair:'/landing/repair.webp',detail:'/landing/detail.webp',
 gerald:'/landing/team-gerald.webp',cynthia:'/landing/team-cynthia.webp',nemson:'/landing/team-nemson.webp',shirlene:'/landing/team-shirlene.webp'
};

export const services=[
 ['repairs','General Repairs','Engine, brakes, electrical and full mechanical repairs.','wrench'],
 ['diagnostics','Computer Diagnostics','Advanced ECU scanning and fault diagnosis for all modern vehicles.','laptop'],
 ['tint','Window Tinting','Premium heat-rejection films applied with precision for comfort and style.','moon'],
 ['wrap','Vehicle Wrapping','Full-body and partial wraps in matte, gloss, chrome, and custom designs.','pen'],
 ['upholstery','Upholstery & Stitching','Custom leather interiors, seat repairs, and premium stitching work.','seat'],
 ['audio','Audio Installation','Car stereo, subwoofers, amplifiers, and full audio system upgrades.','speaker'],
 ['gps','Cameras & GPS','Reverse cameras, dash cams, and GPS tracking system installation.','camera'],
 ['ceramic','Ceramic Coating','Professional-grade paint protection that lasts for years.','sparkles']
].map(([id,name,description,icon])=>({id,name,description,icon}));
export const categories=[
 ['Cars For Sale','vehicles','car'],['Car Hire','hire','key'],['Importation','import','globe'],['Spare Parts','parts','wrench'],['Tires & Wheels','parts','wheel'],['Services','services','settings'],['Car Electronics','parts','battery'],['Detailing','services','sparkles']
];
export const parts=[['Engines','settings'],['Tires & Wheels','wheel'],['Body Parts','car'],['Batteries','battery'],['Lighting','bulb'],['Audio Systems','speaker'],['Performance','gauge'],['Accessories','package']];
export const advantages=[
 ['Vehicle information','Compare published specifications and ask for an independent inspection.','shield'],
 ['Delivery enquiries','Discuss destination and transport costs with your provider.','truck'],
 ['Customer support','Contact our Nairobi office for help with a request.','headphones'],
 ['Quotes in KSh','Check the agreed amount before making any payment.','wallet']
];
export const team=[['gerald','Gerald O.','FOUNDER & CEO'],['cynthia','CYNTHIA N.','SALES MANAGER'],['nemson','Nemson E.','IMPORTS SPECIALIST'],['shirlene','Shirlene D.','SERVICE MANAGER']];
export const reviews=[
 ['JM','James Mwangi','Imported Toyota Prado','Imported my Toyota Prado from Japan through MarvelDrive. The entire process was smooth, transparent, and delivered on time. Highly recommended!'],
 ['AH','Amina Hassan','Wedding Car Hire','Hired a Mercedes for my wedding — immaculate car, professional driver, and great pricing. MarvelDrive exceeded every expectation.'],
 ['KO','Kevin Otieno','Spare Parts Customer','Got genuine parts for my Mazda CX-5 at the best price in Nairobi. The team really knows their stuff and delivery was next day.']
];
export const money=n=>'KSh '+Math.round(n).toLocaleString('en-KE');
export const nav=[['HOME','home'],['MARKETPLACE','marketplace'],['CARS FOR SALE','vehicles'],['CAR HIRE','hire'],['SPARE PARTS','parts'],['IMPORTATION','import'],['SERVICES','services'],['CONTACT','contact']];

// Shared route catalogue: both the HTTP server and the frontend use these paths.
export const pagePaths=Object.freeze({privacy:'/privacy',home:'/',vehicles:'/cars-for-sale',hire:'/car-hire',parts:'/spare-parts',import:'/importation',services:'/services',contact:'/contact',explore:'/explore',advantages:'/about',team:'/team',reviews:'/reviews'});
const pageTitles={privacy:'Privacy and marketplace terms',home:'Your All-in-One Automotive Marketplace',vehicles:'Cars for Sale',hire:'Car Hire',parts:'Spare Parts',import:'Car Importation',services:'Automotive Services',contact:'Contact Us',explore:'Explore MarvelDrive',advantages:'About Us',team:'Meet the Team',reviews:'Customer Reviews'};
export function resolveLandingPage(pathname){
 const path=pathname.replace(/\/+$/,'')||'/';
 if(path==='/index.html'||path==='/landing/index.html')return {id:'home',title:pageTitles.home,path:'/'};
 const id=Object.keys(pagePaths).find(key=>pagePaths[key]===path);
 if(id)return {id,title:pageTitles[id],path};
 return null;
}

export function navigation(active){
 return nav.map(([label,id])=>{
  const href=id==='marketplace'?'/marketplace':pagePaths[id]
  return `<a href="${href}" ${active===id?'class="active" aria-current="page"':''}>${label}</a>`
 }).join('')
}

// Local sourcing guides are separate from bookable stock. See PRICES.md.
export const sourcing=[
 ['prado',0,'2019 Toyota Land Cruiser Prado 2.7',5850000,'Petrol SUV · 2.7 L. Ask about trim, mileage and service history.'],
 ['cx5',0,'2019 Mazda CX-5',2850000,'Five-seat SUV. Tell us your preferred engine and drivetrain.'],
 ['harrier',0,'2019 Toyota Harrier 2.0',3800000,'Five-seat SUV · 2.0 L. Ask about trim and inspection options.'],
 ['vitz',1,'Toyota Vitz',3500,'Self-drive within Nairobi · 5 seats. Fuel excluded.'],
 ['noah',1,'Toyota Noah',7500,'Self-drive · 7 seats. Share your dates and pickup location.'],
 ['rav4',1,'Toyota RAV4',8000,'Self-drive · 5 seats. Share your dates and destination.'],
 ['pads',3,'Front brake pad set',2750,'Toyota Vitz, Probox, Platz or Yaris · SZ5143. Confirm fit by chassis code.'],
 ['filter',3,'Spin-on oil filter',850,'Toyota 90915-10001 equivalent · MFC-112. Confirm your engine code.'],
 ['battery',3,'NS40 starter battery',4500,'12 V · 35 Ah. Confirm terminal layout and tray size before fitting.']
].map(([key,g,name,price,info])=>{
 const interest=['Cars For Sale','Car Hire','','Spare Parts'][g]
 const request=interest+' · '+name
 const ask=g===1?'Please confirm available dates, exact vehicle photos, deposit and daily rate.':g===3?'Please confirm fitment, photos and total price.':'Please send the available units, actual photos, mileage and final prices.'
 const [year,make,...model]=name.split(' ')
 return {id:'source-'+key,g,name,price,city:'Nairobi',info,sourcing:true,
  ...(g===0?{year:Number(year),make,model:model.join(' ')}:g===1?{hire:'Self-drive'}:{}),
  image:'/landing/source-'+key+'.webp',
  quote:'/contact?'+new URLSearchParams({interest,subject:request}).toString(),
  whatsapp:'https://wa.me/254717446017?text='+encodeURIComponent('Hello MarvelDrive, I am interested in '+request+'. '+ask)}
})
