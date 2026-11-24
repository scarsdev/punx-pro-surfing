import {breakWaveState,type BreakProfile,type BreakWaveState} from './break-profile';
import type {WaveSettings} from './wave';
import type {SeaFrame,WaveSheetFrame} from './wave-sheet';
import type {WaveSheetMessage,WaveSheetShared} from './wave-sheet-worker';

// The breaking wave's sheet built in workers, in the same frame (wave-sheet-worker.ts): the page hands them the frame's
// columns early (main.ts updateWave), split between them, carries on with the rest of the frame (spray, the surfer, the
// HUD...) and waits for them only where the sheet is next read (the barrel camera, or just before the frame is drawn).
// The arrays are shared with them, so nothing is copied. Needs a cross-origin isolated page (vite.config.ts and
// public/_headers send COOP and COEP) for SharedArrayBuffer; without it, or if a worker fails, the page builds the sheet
// itself as before.

/** Whether the sheet can be built in workers here: SharedArrayBuffer, and WebGL taking shared arrays. */
export function canShareWaveSheet(gl:WebGL2RenderingContext|WebGLRenderingContext){
 if(typeof SharedArrayBuffer==='undefined'||!globalThis.crossOriginIsolated||typeof Worker==='undefined'||typeof Atomics==='undefined')return false;
 const buffer=gl.createBuffer();if(!buffer)return false;
 const bound=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
 try{gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(new SharedArrayBuffer(16)),gl.DYNAMIC_DRAW);return gl.getError()===gl.NO_ERROR;}
 catch{return false;}
 finally{gl.bindBuffer(gl.ARRAY_BUFFER,bound);gl.deleteBuffer(buffer);}
}
/** A Float32Array on shared memory (for the workers) or not. */
export const sheetArray=(length:number,shared:boolean)=>shared?new Float32Array(new SharedArrayBuffer(length*4)):new Float32Array(length);
/** How many workers share the sheet: up to three, leaving two cores to the page and the GPU process (two with `lean`,
 * an 8 GB machine: each holds its own copy of the wave's modules). */
export const sheetWorkerCount=(cores=navigator.hardwareConcurrency||4,lean=false)=>Math.max(1,Math.min(lean?2:3,cores-2));

export interface WaveSheetHostArrays {positions:Float32Array;foamWeights:Float32Array;surfaceFlow:Float32Array;surfaceLead:Float32Array;surfaceDistance:Float32Array;normals:Float32Array;extent:Float32Array;
 surfaceAlong:Float32Array;crest:{bend:Float32Array;stretch:Float32Array;sin:Float32Array;arc:Float32Array}}
/** How long the page waits for a stuck worker before building the sheet itself, for good (ms). */
const STALL_MS=500;

export function createWaveSheetHost(nx:number,nu:number,arrays:WaveSheetHostArrays,indices:{1:Uint32Array;2:Uint32Array},options:{slow?:number;workers?:number}={}){
 const count=Math.max(1,options.workers??1);
 const status=new Int32Array(new SharedArrayBuffer(16*count)),timing=new Float64Array(new SharedArrayBuffer(8*count)),barrier=new Int32Array(new SharedArrayBuffer(4));
 const buffer=(a:Float32Array)=>a.buffer as SharedArrayBuffer;
 const shared:WaveSheetShared={positions:buffer(arrays.positions),foamWeights:buffer(arrays.foamWeights),surfaceFlow:buffer(arrays.surfaceFlow),surfaceLead:buffer(arrays.surfaceLead),
  surfaceDistance:buffer(arrays.surfaceDistance),normals:buffer(arrays.normals),extent:buffer(arrays.extent),
  surfaceAlong:buffer(arrays.surfaceAlong),crest:{bend:buffer(arrays.crest.bend),stretch:buffer(arrays.crest.stretch),sin:buffer(arrays.crest.sin),arc:buffer(arrays.crest.arc)},
  status:status.buffer as SharedArrayBuffer,timing:timing.buffer as SharedArrayBuffer,barrier:barrier.buffer as SharedArrayBuffer};
 let failed='',job=0,pending=0,pendingColumns:Int32Array|undefined,pendingSea:SeaFrame|undefined,seaShared=false,foamCount=0,waited=0,jobs=0;
 let workers:Worker[]=[];
 const fail=(why:string)=>{if(!failed)console.warn('Wave sheet workers off:',why);failed||=why;for(const w of workers)w.terminate();workers=[];};
 for(let k=0;k<count;k++){
  const w=new Worker(new URL('./wave-sheet-worker.ts',import.meta.url),{type:'module'});
  w.onerror=e=>{e.preventDefault();fail(e.message||'worker error');};
  w.postMessage({type:'init',nx,nu,shared,indices,worker:k,workers:count} satisfies WaveSheetMessage);workers.push(w);
 }
 // (Each worker's share of the vertex columns for the distances and normals: even runs.)
 const own=Array.from({length:count},(_,k)=>[Math.round(k*(nx+1)/count),Math.round((k+1)*(nx+1)/count)-1] as [number,number]);
 const profileIds=new WeakMap<BreakProfile,number>();let nextProfile=1;
 let sentProfile:BreakProfile|undefined,sent:BreakWaveState|undefined;
 const same=(a:BreakWaveState,b:BreakWaveState)=>a.variant===b.variant&&a.landEnd===b.landEnd&&a.shoreline===b.shoreline&&a.moods===b.moods&&a.moodVersion===b.moodVersion;
 const seaWorker=count-1,doneAt=(k:number)=>Atomics.load(status,k*4);
 return {
  /** Running and ready for a frame's columns. */
  get ready(){if(!workers.length||failed||!this.enabled)return false;for(let k=0;k<count;k++)if(Atomics.load(status,k*4+1)!==1)return false;return true;},
  /** A frame's columns are being built. */
  get busy(){return pending!==0;},
  /** Starts building `columns` (crest samples) of the frame, split between the workers. The settings and the break's
   * state are the page's now. */
  post(frame:WaveSheetFrame,settings:WaveSettings,columns:Int32Array,index:1|2){
   if(!workers.length)return false;
   const profile=settings.profile;let profileId=0,breakState:BreakWaveState|undefined;
   if(profile){
    profileId=profileIds.get(profile)??0;if(!profileId){profileId=nextProfile++;profileIds.set(profile,profileId);}
    const state=breakWaveState(profile);if(profile!==sentProfile||!sent||!same(state,sent)){breakState=state;sentProfile=profile;sent=state;}
   }
   job++;pending=job;pendingColumns=columns;pendingSea=undefined;jobs++;
   const per=Math.ceil(columns.length/count);
   const foam=(k:number)=>foamCount?[Math.round(k*foamCount/count),Math.round((k+1)*foamCount/count)] as [number,number]:undefined;
   try{for(let k=0;k<count;k++)workers[k].postMessage({type:'build',job,frame,columns:columns.slice(k*per,(k+1)*per),own:own[k],foam:foam(k),settings,profileId,breakState,slow:this.slow,index} satisfies WaveSheetMessage);}
   catch(error){pending=0;fail(String(error));return false;}
   return true;
  },
  /** Shares the lip's droplets (main.ts foam): from now on each frame's sheet builds them too, split between the workers. */
  shareFoam(positions:Float32Array,count:number){
   if(!workers.length)return;foamCount=count;
   for(const w of workers)w.postMessage({type:'foam-init',positions:buffer(positions),count} satisfies WaveSheetMessage);
  },
  /** Shares the open sea's sheet (its x, z set; main.ts ocean) with the last worker. */
  shareSea(positions:Float32Array,normals:Float32Array,index:Uint16Array|Uint32Array,grid:number){
   if(!workers.length)return;seaShared=true;
   workers[seaWorker].postMessage({type:'sea-init',positions:buffer(positions),normals:buffer(normals),index:index.slice(),grid} satisfies WaveSheetMessage);
  },
  /** After a frame's columns (post), the open sea too, from that frame's settings. */
  postSea(sea:SeaFrame){
   if(!workers.length||!pending||!seaShared||pendingSea)return false;
   try{workers[seaWorker].postMessage({type:'sea',job:pending,sea} satisfies WaveSheetMessage);}catch(error){fail(String(error));return false;}
   pendingSea=sea;return true;
  },
  /** Waits for the frame's columns: those posted, and whether the workers built them (if not, they have stopped for
   * good, and the caller builds them itself). Undefined if none were posted. With them, the sea posted, if one was,
   * and whether it was built. */
  finish(){
   if(!pending)return undefined;
   const want=pending,columns=pendingColumns!,sea=pendingSea,start=performance.now();
   const settled=(v:number)=>v===want||v===-want;let ok=true,seaOk=!!sea;
   for(let k=0;k<count;k++){
    for(let n=0;!settled(doneAt(k));n++)if((n&1023)===0&&(failed||performance.now()-start>STALL_MS)){fail(failed||'stalled');break;}
    if(doneAt(k)!==want)ok=false;
   }
   if(sea){
    for(let n=0;!settled(Atomics.load(status,seaWorker*4+2));n++)if((n&1023)===0&&(failed||performance.now()-start>STALL_MS)){fail(failed||'stalled');break;}
    seaOk=Atomics.load(status,seaWorker*4+2)===want;
   }
   pending=0;pendingSea=undefined;waited=performance.now()-start;
   if(!ok||sea&&!seaOk)fail('build failed');
   return {columns,ok,sea,seaOk};
  },
  get failed(){return failed;},
  /** Off: the page builds the sheet itself (dev A/B: __breakwaterDev.waveSheet({worker:false})). */
  enabled:true,
  /** Measuring only: the workers hold this many times their own work (a slower core: CPU throttling slows only the page). */
  slow:options.slow??1,
  /** The workers, the last frame's wait for them, and the longest of their last jobs (ms). */
  get diagnostics(){return {workers:count,ready:this.ready,failed,jobs,waited,build:Math.max(...timing)};},
  dispose(){for(const w of workers)w.terminate();workers=[];},
 };
}
export type WaveSheetHost=ReturnType<typeof createWaveSheetHost>;
