// Renders menu background loops to small seamless videos.
//   PORT=5195 node tools/menu-loops/capture.mjs [scene ...]     (default: every scene)
// Writes public/assets/menu-loops/<scene>.mp4 (H.264, faststart, no audio) and <scene>.jpg (poster = frame 0).
// A near-lossless master goes to MASTERS (default artifacts/menu-loops) so finals can be re-encoded
// without re-rendering: ENCODE_ONLY=1 node tools/menu-loops/capture.mjs <scene>.
// Env: OUT_W/OUT_H final size (default 1920x1080; 1024x576 shown on a big or Retina screen read as blurred, Oct 2026), CRF (default 32), PORT, W/H render size, SS supersampling.
// Needs the dev server running (npm run dev) and ffmpeg on PATH.
import {chromium} from 'playwright-core';
import {mkdir,stat} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const out=path.join(root,'public/assets/menu-loops');
const port=process.env.PORT??'5173',W=Number(process.env.W??1920),H=Number(process.env.H??1080),SS=Number(process.env.SS??2),CRF=process.env.CRF??'32';
const OUT_W=Number(process.env.OUT_W??1920),OUT_H=Number(process.env.OUT_H??1080),encodeOnly=process.env.ENCODE_ONLY==='1';
const masters=process.env.MASTERS??path.join(root,'artifacts/menu-loops');
await mkdir(masters,{recursive:true});
const chrome=process.env.CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
await mkdir(out,{recursive:true});

const browser=encodeOnly?undefined:await chromium.launch({executablePath:chrome,headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
const page=browser&&await browser.newPage({viewport:{width:W,height:H}});
page?.on('pageerror',e=>console.log('[pageerror]',e.message));
let scenes=process.argv.slice(2);
if(!scenes.length&&page){
 await page.goto(`http://127.0.0.1:${port}/debug/menu-loops/?capture=1&w=64&h=36&ss=1`);
 scenes=await page.evaluate(async()=>Object.keys((await import('/src/menu-loops/scenes/index.ts')).MENU_LOOP_SCENES));
}

const run=(args,input)=>new Promise((res,rej)=>{const p=spawn('ffmpeg',args,{stdio:[input?'pipe':'ignore','ignore','inherit']});p.on('close',c=>c?rej(new Error(`ffmpeg exited ${c}`)):res());if(input)input(p.stdin);});

// Busy scenes (dense caustic nets everywhere) take a higher CRF to stay inside the size budget.
const SCENE_CRF={'retro-lagoon':'34','split-view':'33','retro-hills':'33'};

async function encode(scene){
 const crf=process.env.CRF??SCENE_CRF[scene]??CRF;
 const master=path.join(masters,`${scene}.mkv`),mp4=path.join(out,`${scene}.mp4`),jpg=path.join(out,`${scene}.jpg`);
 const scale=`scale=${OUT_W}:${OUT_H}:flags=lanczos`;
 await run(['-y','-loglevel','error','-i',master,'-vf',scale,'-c:v','libx264','-preset','veryslow','-crf',crf,'-tune','film','-pix_fmt','yuv420p','-movflags','+faststart','-an',mp4]);
 await run(['-y','-loglevel','error','-i',master,'-vf',scale,'-frames:v','1','-q:v','5',jpg]);
 const kb=async f=>`${Math.round((await stat(f)).size/1024)} KB`;
 return `${await kb(mp4)} mp4 (${OUT_W}x${OUT_H}, crf ${crf}), ${await kb(jpg)} poster`;
}

for(const scene of scenes){
 const t0=Date.now();
 if(encodeOnly){console.log(`${scene}: ${await encode(scene)}`);continue;}
 await page.goto(`http://127.0.0.1:${port}/debug/menu-loops/?scene=${scene}&capture=1&w=${W}&h=${H}&ss=${SS}${process.env.POST?`&post=${process.env.POST}`:''}`);
 await page.waitForFunction(()=>document.body.dataset.ready,null,{timeout:300000});
 if(await page.evaluate(()=>document.body.dataset.ready)==='error')throw new Error(await page.textContent('#loop-status'));
 const {frames,fps}=await page.evaluate(()=>window.__menuLoop);
 const raw=['-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,'-r',String(fps),'-i','-'];
 await run([...raw,'-c:v','libx264','-preset','fast','-qp','4','-pix_fmt','yuv444p',path.join(masters,`${scene}.mkv`)],async stdin=>{
  for(let i=0;i<frames;i++){
   await page.evaluate(n=>window.__menuLoop.renderFrame(n),i);
   const buf=Buffer.from(await page.evaluate(()=>window.__menuLoop.readPixels()),'base64');
   if(!stdin.write(buf))await new Promise(r=>stdin.once('drain',r));
   if(i%24===0)process.stdout.write(`\r${scene} ${i}/${frames}`);
  }
  stdin.end();
 });
 console.log(`\r${scene}: ${frames} frames @ ${fps} fps rendered in ${((Date.now()-t0)/1000).toFixed(0)} s → ${await encode(scene)}`);
}
await browser?.close();
