// Proves a loop is seamless: renders t=0 and t=duration and reports the pixel difference.
//   PORT=5195 node tools/menu-loops/seam.mjs <scene> [...]
import {chromium} from 'playwright-core';
import {spawn} from 'node:child_process';
const port=process.env.PORT??'5173',W=640,H=360;
const browser=await chromium.launch({executablePath:process.env.CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:W,height:H}});
let worst=0;
for(const scene of process.argv.slice(2)){
 await page.goto(`http://127.0.0.1:${port}/debug/menu-loops/?scene=${scene}&capture=1&w=${W}&h=${H}&ss=1`);
 await page.waitForFunction(()=>document.body.dataset.ready,null,{timeout:300000});
 const grab=async t=>Buffer.from(await page.evaluate(t=>{window.__menuLoop.renderTime(t);return window.__menuLoop.readPixels();},t),'base64');
 const {duration,fps}=await page.evaluate(()=>window.__menuLoop);
 const a=await grab(0),b=await grab(duration),c=await grab(1/fps);
 const diff=(x,y)=>{let s=0,m=0;for(let i=0;i<x.length;i+=4)for(let k=0;k<3;k++){const d=Math.abs(x[i+k]-y[i+k]);s+=d;if(d>m)m=d;}return {mean:s/(x.length*.75),max:m};};
 const seam=diff(a,b),step=diff(a,c);
 if(process.env.DUMP){const d=Buffer.alloc(a.length);for(let i=0;i<a.length;i++)d[i]=i%4===3?255:Math.min(255,Math.abs(a[i]-b[i])*8);await new Promise(r=>{const p=spawn('ffmpeg',['-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,'-i','-','-frames:v','1',`${process.env.DUMP}/${scene}-seamdiff.png`]);p.on('close',r);p.stdin.end(d);});}
 worst=Math.max(worst,seam.mean);
 console.log(`${scene}: seam mean ${seam.mean.toFixed(3)} (max ${seam.max}) vs one-frame step mean ${step.mean.toFixed(3)}`);
}
await browser.close();
process.exitCode=worst>.5?1:0;
