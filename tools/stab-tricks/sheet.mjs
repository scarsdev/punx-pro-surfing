// Contact sheets of trick clips for review: starts its own Vite for this checkout, films each clip in viewer.html from a
// few angles at even times, and writes one PNG per clip.
//   node tools/stab-tricks/sheet.mjs <out-dir> <clip>[:scene[:views[:zoom]]] ...
//   e.g. node tools/stab-tricks/sheet.mjs /tmp/sheets AirTrick_air-walk FaceTrick_coffin:face FaceTrick_christ-tube:tube:quarter,front
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import {mkdirSync,writeFileSync} from 'node:fs';
const root=new URL('../../',import.meta.url).pathname;
const [out,...specs]=process.argv.slice(2);mkdirSync(out,{recursive:true});
// (BASE=http://127.0.0.1:5210/ films from a dev server already running on this checkout instead.)
const server=process.env.BASE?null:await createServer({root,configFile:root+'vite.config.ts',server:{port:Number(process.env.PORT??5211),strictPort:false,host:'127.0.0.1'},logLevel:'error'});
if(server)await server.listen();const base=process.env.BASE??server.resolvedUrls.local[0];
const browser=await chromium.launch({executablePath:process.env.CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:400,height:400}});
page.on('pageerror',e=>console.error('page error',e.message));
try{
 for(const spec of specs){
  const [clip,scene='air',views='quarter,side,front',zoom='1',cols='8']=spec.split(':');
  await page.goto(`${base}tools/stab-tricks/viewer.html?clip=${clip}&scene=${scene}&zoom=${zoom}&still=1`);
  await page.waitForFunction(()=>window.ready===true,null,{timeout:60000});
  const d=await page.evaluate(()=>window.clipDuration),n=Number(cols);
  const times=Array.from({length:n},(_,i)=>+(d*i/(n-1)).toFixed(3));
  const url=await page.evaluate(([v,t])=>window.sheet(v,t,220,260),[views.split(','),times]);
  const file=`${out}/${clip}.png`;writeFileSync(file,Buffer.from(url.split(',')[1],'base64'));console.log(file);
 }
}finally{await browser.close();await server?.close();}
