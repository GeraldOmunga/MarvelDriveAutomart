export const base='https://media.base44.com/images/public/6a5c015502d0c74b5a13e681/';
export const images={
 hero:'/landing/hero-bugatti.webp',
 sclass:'59943dd2d_generated_bc86dea7.png',prado:'205cf8e66_generated_f24574fe.png',x5:'4d46cd04c_generated_194aed77.png',cx5:'715292b2e_generated_a84a8389.png',range:'c90779737_generated_e62f2fe1.png',harrier:'5ba50ecf5_generated_cb3d15b5.png',
 v8:'12b0acac3_generated_5bd1d999.png',eclass:'1023ddebe_generated_7ac09723.png',vitz:'8bb73f960_generated_f23ce3ce.png',bmw5:'ef05df67e_generated_7c32a058.png',
 port:'9388d5211_generated_894367cb.png',shipping:'2e386f086_generated_5d5220dc.png',customs:'39914011c_generated_9996b9c4.png',parts:'2c941ecdb_generated_1f3cf32d.png',
 workshop:'86ed73666_generated_169b02e6.png',repair:'bff880e06_generated_8ebe7758.png',detail:'eae9d368b_generated_3d4b5bab.png',
 gerald:'/landing/team-gerald.webp',cynthia:'/landing/team-cynthia.webp',nemson:'/landing/team-nemson.webp',shirlene:'/landing/team-shirlene.webp'
};
export const vehicles=[
 ['sclass','Mercedes-Benz S-Class','NEW','3,500cc','Petrol','12,000 km',8500000],
 ['prado','Toyota Land Cruiser Prado','IMPORT','3,000cc','Diesel','28,000 km',7900000],
 ['x5','BMW X5 xDrive 30d','HOT','3,000cc','Diesel','35,000 km',6400000],
 ['cx5','Mazda CX-5 SkyActiv','USED','2,000cc','Petrol','42,000 km',3200000],
 ['range','Range Rover Sport HSE','PREMIUM','3,000cc','Diesel','22,000 km',11200000],
 ['harrier','Toyota Harrier 2023','HOT','2,500cc','Hybrid','18,000 km',5800000]
].map(([id,name,badge,engine,fuel,mileage,price])=>({id,name,badge,engine,fuel,mileage,price}));
export const hireCars=[
 ['v8','Toyota Land Cruiser V8','SELF DRIVE',7,'Diesel','A/C',12000],
 ['eclass','Mercedes-Benz E-Class','CHAUFFEUR',4,'Petrol','WiFi',15000],
 ['vitz','Toyota Vitz / Yaris','SELF DRIVE',5,'Petrol','A/C',4500],
 ['bmw5','BMW 5 Series','CHAUFFEUR',4,'Diesel','WiFi',18000]
].map(([id,name,badge,seats,fuel,feature,price])=>({id,name,badge,seats,fuel,feature,price}));
export const services=[
 ['repairs','General Repairs','Engine, brakes, electrical and full mechanical repairs by certified technicians.','wrench'],
 ['diagnostics','Computer Diagnostics','Advanced ECU scanning and fault diagnosis for all modern vehicles.','laptop'],
 ['tint','Window Tinting','Premium heat-rejection films applied with precision for comfort and style.','moon'],
 ['wrap','Vehicle Wrapping','Full-body and partial wraps in matte, gloss, chrome, and custom designs.','pen'],
 ['upholstery','Upholstery & Stitching','Custom leather interiors, seat repairs, and premium stitching work.','seat'],
 ['audio','Audio Installation','Car stereo, subwoofers, amplifiers, and full audio system upgrades.','speaker'],
 ['gps','Cameras & GPS','Reverse cameras, dash cams, and GPS tracking system installation.','camera'],
 ['ceramic','Ceramic Coating','Professional-grade paint protection that lasts for years.','sparkles']
].map(([id,name,description,icon])=>({id,name,description,icon,price:2500}));
export const categories=[
 ['Cars For Sale','vehicles','car'],['Car Hire','hire','key'],['Importation','import','globe'],['Spare Parts','parts','wrench'],['Tires & Wheels','parts','wheel'],['Services','services','settings'],['Car Electronics','parts','battery'],['Detailing','services','sparkles']
];
export const parts=[['Engines','settings'],['Tires & Wheels','wheel'],['Body Parts','car'],['Batteries','battery'],['Lighting','bulb'],['Audio Systems','speaker'],['Performance','gauge'],['Accessories','package']];
export const advantages=[
 ['Certified Pre-Owned','Every vehicle is inspected and certified by our automotive engineers before listing.','shield'],
 ['Nationwide Delivery','We deliver your purchased vehicle or parts right to your doorstep anywhere in Kenya.','truck'],
 ['24/7 Customer Support','Our team is always available to assist with purchases, imports, and service bookings.','headphones'],
 ['Financing Support','We connect you with trusted financial partners to make vehicle ownership possible.','wallet']
];
export const team=[['gerald','Gerald O.','FOUNDER & CEO'],['cynthia','CYNTHIA N.','SALES MANAGER'],['nemson','Nemson E.','IMPORTS SPECIALIST'],['shirlene','Shirlene D.','SERVICE MANAGER']];
export const reviews=[
 ['JM','James Mwangi','Imported Toyota Prado','Imported my Toyota Prado from Japan through MarvelDrive. The entire process was smooth, transparent, and delivered on time. Highly recommended!'],
 ['AH','Amina Hassan','Wedding Car Hire','Hired a Mercedes for my wedding — immaculate car, professional driver, and great pricing. MarvelDrive exceeded every expectation.'],
 ['KO','Kevin Otieno','Spare Parts Customer','Got genuine parts for my Mazda CX-5 at the best price in Nairobi. The team really knows their stuff and delivery was next day.']
];
export const money=n=>'KSh '+Math.round(n).toLocaleString('en-KE');
export const nav=[['HOME','home'],['CARS FOR SALE','vehicles'],['CAR HIRE','hire'],['SPARE PARTS','parts'],['IMPORTATION','import'],['SERVICES','services'],['CONTACT','contact']];

// Shared route catalogue: both the HTTP server and the frontend use these paths.
export const pagePaths=Object.freeze({home:'/',vehicles:'/cars-for-sale',hire:'/car-hire',parts:'/spare-parts',import:'/importation',services:'/services',contact:'/contact',explore:'/explore',advantages:'/about',team:'/team',reviews:'/reviews'});
const pageTitles={home:'Your All-in-One Automotive Marketplace',vehicles:'Cars for Sale',hire:'Car Hire',parts:'Spare Parts',import:'Car Importation',services:'Automotive Services',contact:'Contact Us',explore:'Explore MarvelDrive',advantages:'About Us',team:'Meet the Team',reviews:'Customer Reviews'};
export function resolveLandingPage(pathname){
 const path=pathname.replace(/\/+$/,'')||'/';
 if(path==='/index.html'||path==='/landing/index.html')return {id:'home',title:pageTitles.home,path:'/'};
 const id=Object.keys(pagePaths).find(key=>pagePaths[key]===path);
 if(id)return {id,title:pageTitles[id],path};
 if(path.startsWith('/cars-for-sale/')){
  const vehicle=vehicles.find(v=>path==='/cars-for-sale/'+v.id);
  if(vehicle)return {id:'vehicle',title:vehicle.name,path,vehicle};
 }
 return null;
}
