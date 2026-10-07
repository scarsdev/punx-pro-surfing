import {chromium} from '../../node_modules/playwright-core/index.mjs';
// Frame cost at a break, measured in headless Chrome on this machine's GPU (2026-10-07; docs/PERF-2026-10-07.md):
// uncapped frame rate, GPU time per frame from EXT_disjoint_timer_query_webgl2 around every animation-frame
// callback, the game's own CPU profiler (Render diagnostics), and triangles drawn. Needs the dev server on :5173.
// Usage: [DPR=2] node tools/perf/frame-cost.mjs <tag> [extra url params] [setup js run in the page first]
//  e.g. node tools/perf/frame-cost.mjs plants-off "" "const d=window.__breakwaterDev;for(const [id,n] of d.meshes())if(/Trees|forest|palm/i.test(n))d.show(id,false);"
// Other sessions and the player share the GPU: repeat runs and compare medians; runs that reloaded are flagged.
const tag=process.argv[2]??'base',extra=process.argv[3]??'',setup=process.argv[4]??'';
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-gpu','--disable-gpu-vsync','--disable-frame-rate-limit']});
const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:Number(process.env.DPR??2)});
await page.addInitScript(()=>{
 // GPU time per frame: a timer query around every animation-frame callback (all of a frame's GL work).
 const orig=HTMLCanvasElement.prototype.getContext;let gl=null,ext=null;
 HTMLCanvasElement.prototype.getContext=function(type,...a){const c=orig.call(this,type,...a);if(type==='webgl2'&&c&&!gl){gl=c;ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');window.__gpuExt=!!ext;}return c;};
 const pending=[];window.__gpu=[];window.__cpu=[];
 const raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=cb=>raf(t=>{
  let q=null;if(ext&&gl){q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);}
  const t0=performance.now();cb(t);window.__cpu.push(performance.now()-t0);
  if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q);}
  for(let i=pending.length-1;i>=0;i--){const p=pending[i];if(gl.getQueryParameter(p,gl.QUERY_RESULT_AVAILABLE)){if(!gl.getParameter(ext.GPU_DISJOINT_EXT))window.__gpu.push(gl.getQueryParameter(p,gl.QUERY_RESULT)/1e6);gl.deleteQuery(p);pending.splice(i,1);}}
 });
});
let navs=0;page.on('framenavigated',f=>{if(f===page.mainFrame())navs++;});
await page.goto(`http://127.0.0.1:5173/?graphics=4&character=legacy&look=r186&water=1&break=temae&seed=1&start=0&surferId=kelly-slater&mode=freesurf&height=4&autoPop=1${extra}`,{waitUntil:'load',timeout:120000});
await page.waitForFunction(()=>window.__breakwaterDev?.state?.(),null,{timeout:180000,polling:500});
await page.waitForTimeout(5000);
const back=page.getByText('BACK TO THE WAVES',{exact:false});if(await back.count()&&await back.first().isVisible().catch(()=>false)){await back.first().click().catch(()=>{});await page.waitForTimeout(500);}
if(setup)await page.evaluate(setup);
await page.evaluate(()=>{const d=document.getElementById('frame-profile')?.closest('details');if(d)d.open=true;window.__gpu.length=0;window.__cpu.length=0;window.__frames=0;});
const navs0=navs;const t0=Date.now();await page.waitForTimeout(8000);const secs=(Date.now()-t0)/1000;const reloaded=navs>navs0;
const r=await page.evaluate(()=>{const s=a=>{const v=[...a].sort((x,y)=>x-y);return v.length?{n:v.length,mean:+(v.reduce((p,c)=>p+c,0)/v.length).toFixed(2),p50:+v[Math.floor(v.length*.5)].toFixed(2),p95:+v[Math.floor(v.length*.95)].toFixed(2)}:null;};
 return {gpuExt:window.__gpuExt,gpu:s(window.__gpu),cpu:s(window.__cpu),frames:window.__cpu.length,tris:window.__breakwaterDev.triangles(),profile:document.getElementById('frame-profile')?.textContent??''};});
const pick=n=>{const m=r.profile.match(new RegExp(n+': ([0-9.]+) ms'));return m?m[1]:'?';};
console.log(`${reloaded?'RELOADED ':''}${tag}\tfps ${(r.frames/secs).toFixed(1)}\tgpu p50 ${r.gpu?.p50} mean ${r.gpu?.mean}\tjs p50 ${r.cpu?.p50}\tupdate ${pick('Update total')} wave ${pick('Wave shape')} particles ${pick('Particles')} depth ${pick('Depth submit')} color ${pick('Color submit')}\ttris ${(r.tris/1e6).toFixed(2)}M`);
await browser.close();
