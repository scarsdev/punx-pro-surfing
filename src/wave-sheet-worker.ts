import {buildFoamDroplets,buildSeaSurface,buildWaveSheetColumn,sheetNormalsRange,type SeaFrame,type WaveSheetArrays,type WaveSheetFrame} from './wave-sheet';
import {setBreakWaveState,type BreakProfile,type BreakWaveState} from './break-profile';
import {columnExtent} from './wave-column-culling';
import {updateWaveSurfaceDistance} from './wave-surface-distance';
import type {ReefDrawSample,WaveSettings} from './wave';

// Builds the breaking wave's sheet off the main thread (wave-sheet-host.ts), one of a few workers sharing each frame: its
// share of the columns in view and their extents for the culling, then (once every worker's columns are in) its share
// of the unwrapped surface distance and the normals, into arrays shared with the page; the last one also the open sea.
// Its own copy of the wave modules is kept in the main thread's state (the settings, the break's variant, land end,
// shoreline, moods), so it draws the wave gameplay rides.

export interface WaveSheetShared {positions:SharedArrayBuffer;foamWeights:SharedArrayBuffer;surfaceFlow:SharedArrayBuffer;surfaceLead:SharedArrayBuffer;
 surfaceDistance:SharedArrayBuffer;normals:SharedArrayBuffer;extent:SharedArrayBuffer;
 /** The run along the crest, and each column's crest frame (wave-surface-distance.ts). */
 surfaceAlong:SharedArrayBuffer;crest:{bend:SharedArrayBuffer;stretch:SharedArrayBuffer;sin:SharedArrayBuffer;arc:SharedArrayBuffer};
 /** Four per worker: [0] the last job's sheet done (negative: it failed), [1] 1 once it is running, [2] the last job's
  * sea done. */
 status:SharedArrayBuffer;
 /** Each worker's last job's time (ms). */
 timing:SharedArrayBuffer;
 /** Workers arrived at a job's barrier, counted up across jobs (job × workers once every one has). */
 barrier:SharedArrayBuffer}
export type WaveSheetMessage=
 {type:'init';nx:number;nu:number;shared:WaveSheetShared;indices:{1:Uint32Array;2:Uint32Array};worker:number;workers:number}|
 /** The open sea's sheet, shared too (its x, z set). */
 {type:'sea-init';positions:SharedArrayBuffer;normals:SharedArrayBuffer;index:Uint16Array|Uint32Array;grid:number}|
 /** The lip's droplets (main.ts foam), shared too. */
 {type:'foam-init';positions:SharedArrayBuffer;count:number}|
 /** The open sea, after the same job's sheet (and its settings). */
 {type:'sea';job:number;sea:SeaFrame}|
 {type:'build';job:number;frame:WaveSheetFrame;
  /** This worker's columns to build, and the vertex columns whose distance and normals are its share (from..to). */
  columns:Int32Array;own:[number,number];
  /** This worker's share of the lip's droplets (from..to), if they are built with the sheet. */
  foam?:[number,number];
  /** Which of the sheet's triangle lists is drawn: 1 every vertex, 2 every other (water styles V3+, main.ts arcadeIndex). */
  index:1|2;
  /** The settings, with their profile copied as `profileId` (the same break as the main thread's while the id stays). */
  settings:WaveSettings;profileId:number;
  /** Sent only when it changed. */
  breakState?:BreakWaveState;
  /** Measuring only: hold this many times the build's own time, as a slower core would (?sheetWorkerSlow). */
  slow?:number};

let nx=0,nu=0,arrays:WaveSheetArrays|undefined,surfaceDistance:Float32Array,surfaceAlong:Float32Array,normals:Float32Array,extent:Float32Array,status:Int32Array,timing:Float64Array,barrier:Int32Array;
let me=0,workers=1;
/** How long a worker waits at the barrier for the others before giving the frame up (ms). */
const BARRIER_MS=400;
let indices:{1:Uint32Array;2:Uint32Array};
let sea:{positions:Float32Array;normals:Float32Array;index:Uint16Array|Uint32Array;grid:number}|undefined;
let foam:{positions:Float32Array;count:number}|undefined;
const profiles=new Map<number,BreakProfile>();
let settings:WaveSettings|undefined,settingsKey='',settingsProfile=-1;
const reefDrawSample:ReefDrawSample={draw:0};

function sync(m:Extract<WaveSheetMessage,{type:'build'}>){
 const s=m.settings;
 let profile=s.profile?profiles.get(m.profileId):undefined;
 if(s.profile&&!profile){profile=s.profile;profiles.set(m.profileId,profile);}
 if(profile&&m.breakState)setBreakWaveState(profile,m.breakState);
 // One settings object while they don't change, so the wave's caches keyed on it hold.
 const key=JSON.stringify(s);
 if(key!==settingsKey||settingsProfile!==m.profileId){settingsKey=key;settingsProfile=m.profileId;settings={...s,profile};}
 return settings!;
}

self.onmessage=(e:MessageEvent<WaveSheetMessage>)=>{
 const m=e.data;
 if(m.type==='init'){
  nx=m.nx;nu=m.nu;indices=m.indices;me=m.worker;workers=m.workers;const sh=m.shared;
  arrays={positions:new Float32Array(sh.positions),foamWeights:new Float32Array(sh.foamWeights),surfaceFlow:new Float32Array(sh.surfaceFlow),surfaceLead:new Float32Array(sh.surfaceLead),
   crest:{refZ:0,hand:1,bend:new Float32Array(sh.crest.bend),stretch:new Float32Array(sh.crest.stretch),sin:new Float32Array(sh.crest.sin),arc:new Float32Array(sh.crest.arc)}};
  surfaceAlong=new Float32Array(sh.surfaceAlong);
  surfaceDistance=new Float32Array(sh.surfaceDistance);normals=new Float32Array(sh.normals);extent=new Float32Array(sh.extent);
  status=new Int32Array(sh.status);timing=new Float64Array(sh.timing);barrier=new Int32Array(sh.barrier);
  Atomics.store(status,me*4+1,1);
  return;
 }
 if(m.type==='foam-init'){foam={positions:new Float32Array(m.positions),count:m.count};return;}
 if(m.type==='sea-init'){sea={positions:new Float32Array(m.positions),normals:new Float32Array(m.normals),index:m.index,grid:m.grid};return;}
 if(m.type==='sea'){
  try{const f=m.sea;buildSeaSurface(sea!.positions,sea!.normals,sea!.index,sea!.grid,f.frame,f.time,f.seaLevel,f.lower,f.xStart,f.xEnd,settings!,f.slope);Atomics.store(status,me*4+2,m.job);}
  catch(error){console.warn('Wave sheet worker failed on the sea; the page builds it itself:',error);Atomics.store(status,me*4+2,-m.job);}
  Atomics.notify(status,me*4+2);return;
 }
 const start=performance.now(),stride=m.frame.stride,a=arrays!;let failure:unknown;
 try{
  const s=sync(m);
  for(const i of m.columns){
   buildWaveSheetColumn(i,nx,nu,s,m.frame,a,reefDrawSample);
   columnExtent(a.positions,i*(nu+1)*3,(i*(nu+1)+nu+1)*3,3*stride,extent,i*6);
  }
  if(m.foam&&foam)buildFoamDroplets(foam.positions,m.foam[0],m.foam[1],foam.count,m.frame.time,s,m.frame.frame!);
 }catch(error){failure=error;}
 // The distances and normals read neighbouring columns, some another worker's: they wait for every worker's columns.
 Atomics.add(barrier,0,1);Atomics.notify(barrier,0);
 const target=m.job*workers,arrived=performance.now(),deadline=arrived+BARRIER_MS;
 for(let seen=Atomics.load(barrier,0);seen<target;seen=Atomics.load(barrier,0)){
  if(performance.now()>deadline){failure??=new Error('another worker never finished its columns');break;}
  Atomics.wait(barrier,0,seen,20);
 }
 const waited=performance.now()-arrived;
 if(!failure)try{
  const [from,to]=m.own;
  const crest=a.crest!;crest.refZ=m.frame.frame!.z;crest.hand=m.frame.hand??1;
  updateWaveSurfaceDistance(a.positions,surfaceDistance,nx,nu,stride,from,to,crest,surfaceAlong);
  sheetNormalsRange(a.positions,indices[m.index],nu,m.index,normals,from,to);
 }catch(error){failure=error;}
 const took=performance.now()-start;
 if(m.slow&&m.slow>1){const until=performance.now()+(took-waited)*(m.slow-1);while(performance.now()<until){}}
 timing[me]=took;
 if(failure)console.warn('Wave sheet worker failed; the page builds the sheet itself:',failure);
 Atomics.store(status,me*4,failure?-m.job:m.job);Atomics.notify(status,me*4);
};
