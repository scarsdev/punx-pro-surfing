// Browser smoke test: boots the Vite dev server and loads the main game plus the
// other entry pages in headless Chrome. Fails on uncaught page errors, console
// errors (except missing machine-local user-library media) or a game loop that
// does not advance. Run before committing changes to main.ts, rendering or UI.
//
//   npm run smoke                      # uses the installed Google Chrome
//   SMOKE_BROWSER=/path/to/chromium npm run smoke
//   SMOKE_PAGES=game npm run smoke     # only the main game
import {createServer} from 'vite';
import {chromium} from 'playwright-core';

const pages=[
 {name:'game',path:'/?surfer=authored&graphics=5&look=r186&water=5&break=snapper',game:true},
 {name:'reefs',path:'/debug/reefs/?break=snapper&view=coast'},
 {name:'tour-globe',path:'/debug/tour-globe/'},
 {name:'results',path:'/results/'},
 {name:'audio-settings',path:'/settings/audio/'},
 {name:'player-select',path:'/debug/player-select/'},
].filter(p=>!process.env.SMOKE_PAGES||process.env.SMOKE_PAGES.split(',').includes(p.name));
const ignorable=text=>/\/audio\/user-library\/|Failed to load resource: the server responded with a status of 404/.test(text);

const server=await createServer({server:{port:5399,strictPort:false,host:'127.0.0.1'},logLevel:'warn'});
await server.listen();
const base=server.resolvedUrls.local[0].replace(/\/$/,'');
const browser=await chromium.launch(process.env.SMOKE_BROWSER?{executablePath:process.env.SMOKE_BROWSER,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}:{channel:'chrome'});
let failed=0;
try{
 for(const spec of pages){
  const page=await browser.newPage({viewport:{width:960,height:540}});
  const problems=[],missing=new Set();
  page.on('pageerror',e=>problems.push('pageerror: '+e.message));
  page.on('console',m=>{if(m.type()==='error'&&!ignorable(m.text()))problems.push('console.error: '+m.text().slice(0,300));});
  page.on('response',r=>{if(r.status()>=400){const u=r.url().replace(base,'');if(!u.includes('/audio/user-library/'))missing.add(r.status()+' '+u);}});
  const started=Date.now();
  await page.goto(base+spec.path,{waitUntil:'load',timeout:120000});
  let note='';
  if(spec.game){
   await page.waitForFunction(()=>/·/.test(document.getElementById('status')?.textContent??''),null,{timeout:120000});
   const read=()=>page.evaluate(()=>document.getElementById('status')?.textContent??'');
   // The game opens paused once the rider has loaded; resume it like a player would.
   const resume=page.getByRole('button',{name:'Resume'}).first();
   for(let i=0;i<90&&(await read()).startsWith('Paused');i++){
    if(await resume.count()&&await resume.isVisible()){await resume.click().catch(()=>{});await page.waitForTimeout(1000);}
    else await page.waitForTimeout(1000);
   }
   const before=await read();await page.waitForTimeout(8000);const after=await read();
   const t=s=>Number(/([\d.]+) s/.exec(s)?.[1]??NaN);
   if(!(t(after)>t(before)))problems.push(`game loop did not advance (${before} -> ${after})`);
   note=after;
  }else await page.waitForTimeout(4000);
  for(const m of missing)problems.push('missing asset: '+m);
  const ok=problems.length===0;if(!ok)failed++;
  console.log(`${ok?'PASS':'FAIL'} ${spec.name} (${((Date.now()-started)/1000).toFixed(1)} s)${note?' · '+note:''}`);
  for(const p of problems.slice(0,10))console.log('   '+p);
  await page.close();
 }
}finally{await browser.close();await server.close();}
process.exit(failed?1:0);
