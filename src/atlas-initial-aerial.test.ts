import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {INITIAL_BREAK_IDS} from './initial-breaks';
import {INITIAL_AERIAL_MASK_SIZE,INITIAL_AERIAL_PLATE_URLS,INITIAL_AERIAL_ROUTES,INITIAL_AERIAL_SOURCES,initialAerialMask,initialAerialWater} from './atlas-initial-aerial';

test('every initial break has a real aerial plate on disk, credited with its open source',()=>{
 const credit=readFileSync(new URL('../public/assets/atlas/AERIAL-PLATES-CREDIT.md',import.meta.url),'utf8');
 for(const id of INITIAL_BREAK_IDS){
  const url=INITIAL_AERIAL_PLATE_URLS[id],file=url.split('/').at(-1)!;
  assert.ok(existsSync(new URL(`../public${url}`,import.meta.url)),`${id}: ${url}`);
  assert.ok(credit.includes(file),`${id}: ${file} credited`);
  assert.match(INITIAL_AERIAL_SOURCES[id].imagery,/^(USGS|Copernicus Sentinel-2)/,id);
 }
});

test('each OpenStreetMap water mask holds both sea and land, and the routes break on the sea',()=>{
 for(const id of INITIAL_BREAK_IDS){
  const cells=initialAerialMask(id),water=cells.reduce((a,b)=>a+b,0)/cells.length;
  assert.equal(cells.length,INITIAL_AERIAL_MASK_SIZE**2);
  assert.ok(water>.3&&water<.95,`${id}: ${water.toFixed(2)} water`);
  const routes=INITIAL_AERIAL_ROUTES[id];assert.ok(routes.length>=2,id);
  for(const route of routes){
   for(const [x,y] of route.points)assert.ok(initialAerialWater(id,x,y)>.95,`${id}: ${x},${y} on water`);
   // The face lights the shoreward side: marching out from the line, land comes first that way.
   let agree=0;
   for(let i=0;i<route.points.length-1;i++){
    const [ax,ay]=route.points[i],[bx,by]=route.points[i+1],len=Math.hypot(bx-ax,by-ay),nx=-(by-ay)/len*route.shoreward,ny=(bx-ax)/len*route.shoreward;
    const land=(sign:number)=>{for(let d=.01;d<=1;d+=.01){const x=(ax+bx)/2+nx*d*sign,y=(ay+by)/2+ny*d*sign;if(x<0||x>1||y<0||y>1)return Infinity;if(initialAerialWater(id,x,y)<.5)return d;}return Infinity;};
    if(land(1)<land(-1))agree++;
   }
   assert.ok(agree>(route.points.length-1)/2,`${id}: the shoreward side is the land side`);
  }
 }
});
