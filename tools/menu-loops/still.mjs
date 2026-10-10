// Renders single frames of a menu loop to PNG for look-dev.
//   node tools/menu-loops/still.mjs <scene> <out-dir> [frames=0] [PORT=5195] [W=1280 H=720 SS=2]
import {chromium} from 'playwright-core';
import {writeFile,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
const [scene,out='.',frameList='0']=process.argv.slice(2);const view=(process.env.VIEW?`\&view=${process.env.VIEW}`:'')+(process.env.POST?`\&post=${process.env.POST}`:'');
const port=process.env.PORT??'5195',W=Number(process.env.W??1280),H=Number(process.env.H??720),SS=Number(process.env.SS??2);
const chrome=process.env.CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:W,height:H}});
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('[page]',m.text().slice(0,400));});
page.on('pageerror',e=>console.log('[pageerror]',e.message));
await page.goto(`http://127.0.0.1:${port}/debug/menu-loops/?scene=${scene}&capture=1&w=${W}&h=${H}&ss=${SS}${view}`);
await page.waitForFunction(()=>document.body.dataset.ready,null,{timeout:180000});
if(await page.evaluate(()=>document.body.dataset.ready)==='error'){console.log(await page.textContent('#loop-status'));process.exit(1);}
const info=await page.evaluate(()=>{const gl=document.createElement('canvas').getContext('webgl2');const e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'?';});
console.log('renderer',info);
for(const f of frameList.split(',').map(Number)){
 const t0=Date.now();
 await page.evaluate(i=>window.__menuLoop.renderFrame(i),f);
 const b64=await page.evaluate(()=>window.__menuLoop.readPixels());
 const raw=Buffer.from(b64,'base64');
 const file=`${out}/${scene}${process.env.VIEW?"-"+process.env.VIEW:""}-${String(f).padStart(3,"0")}.png`;
 await new Promise((res,rej)=>{const p=spawn('ffmpeg',['-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,'-i','-','-frames:v','1',file]);p.on('close',c=>c?rej(new Error('ffmpeg '+c)):res());p.stdin.end(raw);});
 console.log(file,Date.now()-t0,'ms');
}
await browser.close();
