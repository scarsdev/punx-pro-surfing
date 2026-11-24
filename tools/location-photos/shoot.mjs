// Renders the pause menu's Change Location photos (src/location-photos.ts) from a running dev server:
//   node tools/location-photos/shoot.mjs <port> <out dir> [break ids, comma-separated] [camera] [seconds]
// Each break is loaded in Free Surf with the camera (shoulder-jetski by default), every overlay hidden, and the game's
// picture saved 1600x900 at each of the seconds after the wave starts (2,5,8). Pick a frame per break and save it as
// public/assets/location-photos/<id>.jpg, 1280x720 (JPEG ~82): the Oct 30 2026 set used 5 s for jbay, desert-point,
// skeleton-bay, g-land, nias, macaronis and angourie (the wave with the land beside it), 2 s for the rest.
import {chromium} from 'playwright-core';
const ALL='cloudbreak,jbay,snapper,hts,desert-point,teahupoo,skeleton-bay,g-land,nias,temae,sunset,pipeline,waimea,duranbah,lowers,macaronis,beran,angourie,wave-pool';
const [,,port='5173',out='.',ids=ALL,cam='shoulder-jetski',times='2,5,8']=process.argv;
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
for(const id of ids.split(',')){
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const venue=id==='wave-pool'?'venue=wave-pool':`break=${id}`;
 await page.goto(`http://127.0.0.1:${port}/?graphics=4&character=legacy&look=r186&water=5&${venue}&seed=1&start=0&mode=freesurf&height=4&board=shortboard&waterModel=d&camera=${cam}`);
 await page.waitForFunction(()=>window.__breakwaterDev?.geography?.().real==='ready',null,{timeout:90000}).catch(()=>console.log(id,'real geography not ready'));
 await page.waitForTimeout(2500);
 // Only the game's WebGL picture: every overlay hidden.
 await page.addStyleTag({content:'body *{visibility:hidden!important} canvas.__shot{visibility:visible!important}'});
 await page.evaluate(()=>[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0].classList.add('__shot'));
 await page.evaluate(()=>window.__breakwaterDev.ride());
 let last=0;
 for(const t of times.split(',').map(Number)){await page.waitForTimeout((t-last)*1000);last=t;await page.screenshot({path:`${out}/${id}-${cam}-${t}.jpg`,type:'jpeg',quality:88});}
 console.log(id,'done');
 await page.close();
}
await browser.close();
