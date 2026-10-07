import * as THREE from 'three';

// Work per render pass (Render diagnostics), while shouldRun() (the panel is open): draw calls, triangles and the
// CPU time spent issuing them. A frame is cut into consecutive passes at every change of render target, each named
// after its target (nameRenderTarget, else its size). three's own passes inside renderer.render are split out too:
// the shadow maps (shadowMap.render) and the transmission pass (the multisampled, mipmapped target three binds for
// MeshPhysicalMaterial.transmission).
// No GPU time: in Chrome on a Mac nothing reliable measures it per pass. Through ANGLE's Metal backend a timer query
// reports whole command buffers (a 43 ms frame summed to 382 ms), gl.finish() returns at once, and a 1-pixel read of
// an unrelated framebuffer doesn't wait. GPU load shows up as CPU stalls in the first render of a frame, so compare
// frame rates (tools/perf/frame-cost.mjs) for that.
// Otherwise every hook is a single test.

type Target=THREE.RenderTarget<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const names=new WeakMap<Target,string>();
/** Names a render target's passes in the diagnostics readout. */
export function nameRenderTarget<T extends Target>(target:T,name:string):T{names.set(target,name);return target;}

export type PassStats={calls:number;triangles:number;cpu:number};
const WINDOW=240;

/** Three's transmission target: multisampled, mipmapped and never named by the game. */
function isTransmissionTarget(t:Target){
 const texture=t.texture as THREE.Texture;
 return t.samples>=4&&texture.generateMipmaps&&texture.minFilter===THREE.LinearMipmapLinearFilter&&!names.has(t);
}
export function renderPassLabel(t:Target|null){
 if(!t)return 'Canvas';
 return names.get(t)??(isTransmissionTarget(t)?'Transmission':`Target ${t.width}×${t.height}${(t as {isWebGLCubeRenderTarget?:boolean}).isWebGLCubeRenderTarget?' cube':''}`);
}

export function createRenderPassStats(renderer:THREE.WebGLRenderer,shouldRun:()=>boolean,output?:HTMLElement){
 const info=renderer.info.render;
 let frame:Map<string,PassStats>|undefined,label='',start=0,calls=0,triangles=0,inShadows=false,text='',stamp=0;
 const history:Map<string,PassStats>[]=[];
 /** Books the work since the last change to the open pass and opens `next`. */
 function pass(next:string){
  if(!frame||next===label)return;
  const now=performance.now();
  if(label){const s=frame.get(label)??{calls:0,triangles:0,cpu:0};s.calls+=info.calls-calls;s.triangles+=info.triangles-triangles;s.cpu+=now-start;frame.set(label,s);}
  label=next;start=now;calls=info.calls;triangles=info.triangles;
 }
 const setRenderTarget=renderer.setRenderTarget.bind(renderer);
 renderer.setRenderTarget=(target,face?,mip?)=>{if(frame&&!inShadows)pass(renderPassLabel(target));setRenderTarget(target,face,mip);};
 const shadowMap=renderer.shadowMap;
 const renderShadows=shadowMap.render.bind(shadowMap);
 shadowMap.render=(lights,scene,camera)=>{
  if(!frame)return renderShadows(lights,scene,camera);
  const resume=label;pass('Shadows');inShadows=true;
  try{renderShadows(lights,scene,camera);}finally{inShadows=false;pass(resume);}
 };
 function finish(){
  if(!frame)return;
  pass('');history.push(frame);if(history.length>WINDOW)history.shift();
  frame=undefined;label='';
 }
 const api={
  /** Each measured frame's work by pass (oldest first), for tools/perf/frame-cost.mjs. */
  frames(){return history.map(h=>Object.fromEntries(h));},
  /** Mean work per frame for each pass over the last frames, most triangles first. */
  summary(){
   const totals=new Map<string,PassStats>(),n=Math.max(1,history.length);
   for(const sums of history)for(const [k,v] of sums){const t=totals.get(k)??{calls:0,triangles:0,cpu:0};t.calls+=v.calls;t.triangles+=v.triangles;t.cpu+=v.cpu;totals.set(k,t);}
   return [...totals].map(([name,t])=>({name,calls:t.calls/n,triangles:t.triangles/n,cpu:t.cpu/n})).sort((a,b)=>b.triangles-a.triangles||b.cpu-a.cpu);
  },
  /** Call after renderer.info.reset(), before the frame's first render. */
  frameStart(){
   finish(); // (a frame that threw before frameEnd)
   if(!shouldRun())return;
   frame=new Map();label=renderPassLabel(renderer.getRenderTarget());start=performance.now();calls=info.calls;triangles=info.triangles;
  },
  frameEnd(now:number){
   if(!frame)return;
   finish();
   if(output&&now-stamp>500){
    stamp=now;const rows=api.summary(),sum=(k:'calls'|'triangles'|'cpu')=>rows.reduce((a,r)=>a+r[k],0);
    const line=(name:string,calls:number,tris:number,cpu:number)=>`${name}: ${Math.round(calls)} draws · ${(tris/1e3).toFixed(0)}k tris · ${cpu.toFixed(2)} ms`;
    const next=[`Render passes per frame (mean of ${history.length}; CPU time to issue)`,line('All',sum('calls'),sum('triangles'),sum('cpu')),
     ...rows.filter(r=>r.calls>=.5||r.cpu>=.05).map(r=>line(r.name,r.calls,r.triangles,r.cpu))].join('\n');
    if(next!==text)output.textContent=text=next;
   }
  },
 };
 (globalThis as {__renderPasses?:typeof api}).__renderPasses=api;
 return api;
}
