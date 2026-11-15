import {oceanSwell,peelPosition,sampleTravellingWave,sampleTravellingWaveAt,smooth,travellingFoamAt,travellingFoamColumn,travellingWaveColumn,waveLeft,waveLineSections,type ReefDrawSample,type WaveSettings,type waveLifecycle} from './wave';
import {poolCrossFoam} from './wave-pool-wedge';
import {upThePoint} from './break-profile';
import {lineLeadAt} from './line-sections';
import {waveSurfaceSeamAlong,waveSurfaceSeamEdge,type SurfaceCrestFrame} from './wave-surface-distance';
import {deformLipSurface,refineLipSampleX,type LipDeformationImpact} from './surf-lip-deformation';
import {crestSampleX} from './wave-detail';
import {swellTrain,type SwellTrainFrame} from './ocean-swell-train';
import {lowerSeaUnderReefDraw} from './reef-sea';
import {computeNormalsInto} from './fast-normals';

// The breaking wave's sheet, one column (crest sample) at a time: built on the main thread (main.ts buildWaveColumn)
// or, the same function on the same inputs, in a worker (wave-sheet-worker.ts), so both draw the same wave.

/** One frame's inputs to the sheet. */
export interface WaveSheetFrame {stride:number;pocket:number;time:number;hiddenFocus:number;hiddenVisibility:number;xStart:number;xEnd:number;
 lipImpact:LipDeformationImpact|undefined;frame:ReturnType<typeof waveLifecycle>|undefined;
 /** The sea's level (main.ts ocean.position.y). */
 seaLevel:number;
 /** How the wave is drawn mirrored in x (main.ts handedness): the crest frame's `hand`. */
 hand?:number}
/** The sheet's per-vertex arrays (main.ts geometry attributes). */
export interface WaveSheetArrays {positions:Float32Array;foamWeights:Float32Array;surfaceFlow:Float32Array;surfaceLead:Float32Array;
 /** Each column's frame where the crest bends round (wave-surface-distance.ts), written as the column is built. */
 crest?:SurfaceCrestFrame}
/** The secret wave's cut through its backwash (surf-hidden-path.ts hiddenBackwashCut), when it shows. */
export type HiddenCut=(x:number,u:number,focus:number,visibility:number)=>number;

/** The open sea's sheet (main.ts updateSeaSurface): a grid × grid of x,y,z (x and z fixed), its heights from the swell
 * and the set's lines (sunk under a heavy reef's drained trough with `lower`), its normals (over `index`) steepened by
 * `slope` for the light. */
export function buildSeaSurface(a:Float32Array,n:Float32Array,index:ArrayLike<number>,grid:number,frame:SwellTrainFrame,time:number,seaLevel:number,lower:boolean,xStart:number,xEnd:number,settings:WaveSettings,slope:number){
 for(let k=0;k<a.length;k+=3)a[k+1]=oceanSwell(a[k],a[k+2],time)*.5+swellTrain(a[k],a[k+2],frame);
 // A heavy reef drains its trough below the sea sheet's level: sink the sea under it.
 if(lower)lowerSeaUnderReefDraw(a,grid,grid,seaLevel,time,settings,xStart,xEnd);
 computeNormalsInto(a,index,index.length,n);
 // Long, low swell barely tilts the surface; steepen its lighting (not its
 // height) so the lines catch the sky and moon the way they do in real life.
 for(let k=0;k<n.length;k+=3){const x=n[k]*slope,z=n[k+2]*slope,l=Math.hypot(x,n[k+1],z);n[k]=x/l;n[k+1]/=l;n[k+2]=z/l;}
}
/** computeNormalsInto's normals, bit for bit, for the sheet's vertex columns v0..v1 alone (one worker's share): the
 * triangles touching them in the same order, added only into them. The sheet's triangles run in blocks of one quad
 * column each, every `stride`-th column (main.ts indices; stride 2: its arcadeIndex). */
export function sheetNormalsRange(p:Float32Array,ids:ArrayLike<number>,nu:number,stride:number,n:Float32Array,v0:number,v1:number){
 const row=nu+1,block=nu/stride*6,lo=v0*row,hi=(v1+1)*row;
 n.fill(0,lo*3,hi*3);
 const first=Math.max(0,Math.ceil((v0-stride)/stride)),last=Math.min(ids.length/block-1,Math.floor(v1/stride));
 for(let t=first*block;t<(last+1)*block;t+=3){
  const ia=ids[t],ib=ids[t+1],ic=ids[t+2],oa=ia>=lo&&ia<hi,ob=ib>=lo&&ib<hi,oc=ic>=lo&&ic<hi;
  if(!oa&&!ob&&!oc)continue;
  const a=ia*3,b=ib*3,c=ic*3,bx=p[b],by=p[b+1],bz=p[b+2];
  const cbx=p[c]-bx,cby=p[c+1]-by,cbz=p[c+2]-bz,abx=p[a]-bx,aby=p[a+1]-by,abz=p[a+2]-bz;
  const x=cby*abz-cbz*aby,y=cbz*abx-cbx*abz,z=cbx*aby-cby*abx;
  // Read all three before writing, as computeNormalsInto does (matters for degenerate triangles).
  const ax0=n[a]+x,ay0=n[a+1]+y,az0=n[a+2]+z,bx0=n[b]+x,by0=n[b+1]+y,bz0=n[b+2]+z,cx0=n[c]+x,cy0=n[c+1]+y,cz0=n[c+2]+z;
  if(oa){n[a]=ax0;n[a+1]=ay0;n[a+2]=az0;}if(ob){n[b]=bx0;n[b+1]=by0;n[b+2]=bz0;}if(oc){n[c]=cx0;n[c+1]=cy0;n[c+2]=cz0;}
 }
 for(let k=lo*3;k<hi*3;k+=3){const x=n[k],y=n[k+1],z=n[k+2],s=1/(Math.sqrt(x*x+y*y+z*z)||1);n[k]=x*s;n[k+1]=y*s;n[k+2]=z*s;}
}
/** The lip's round droplets (main.ts foam: `count` points along the first 60 m of the crest), points from..to, at `time`
 * with its waveLifecycle `state`. */
export function buildFoamDroplets(positions:Float32Array,from:number,to:number,count:number,time:number,settings:WaveSettings,state:ReturnType<typeof waveLifecycle>){
 for(let i=from;i<to;i++){
   const x=-30+60*i/count;const d=peelPosition(state.peelTime,settings)-x;
   const active=state.breaking*smooth(0,4,d)*(1-smooth(20,27,d));
   const p=sampleTravellingWave(x,3/7,time,settings);
   const seed=Math.sin(i*127.1)*43758.5453;const f=seed-Math.floor(seed);
   positions[i*3]=x+Math.sin(i*7.3)*0.16;
   positions[i*3+1]=active>0.05?Math.max(0.04,p[1]-(1-f)*active*settings.height+Math.sin(time*2+i)*0.09):-2;
   positions[i*3+2]=p[2]+f*active*1.4;
 }
}
/** The sea's inputs for a frame (buildSeaSurface). */
export interface SeaFrame {frame:SwellTrainFrame;time:number;seaLevel:number;lower:boolean;xStart:number;xEnd:number;slope:number}

/** Builds column i of the sheet (crest sample i, every `stride`-th row across the face) of an nx × nu grid. */
export function buildWaveSheetColumn(i:number,nx:number,nu:number,settings:WaveSettings,sheet:WaveSheetFrame,arrays:WaveSheetArrays,reefDrawSample:ReefDrawSample,hiddenCut?:HiddenCut){
 const {stride,pocket,time,hiddenFocus,hiddenVisibility,xStart,xEnd,lipImpact:mainLipImpact,seaLevel}=sheet,frameState=sheet.frame!;
 const {positions,foamWeights,surfaceFlow,surfaceLead}=arrays;
 const baseX=crestSampleX(i,nx,pocket),x=mainLipImpact?refineLipSampleX(baseX,mainLipImpact):baseX;
 const waveColumn=travellingWaveColumn(x,time,settings,frameState),foamColumn=travellingFoamColumn(x,time,settings,frameState);
 const crest=arrays.crest;if(crest){crest.bend[i]=waveColumn.bend;crest.stretch[i]=waveColumn.stretch;crest.sin[i]=waveColumn.crestSin;crest.arc[i]=waveColumn.crestArc;}
 // (Up the point, behind the takeoff, the wave and its foam give way to the sea: upThePoint.)
 const point=upThePoint(settings.secret?undefined:settings.profile?.id,x),seamAlong=waveSurfaceSeamAlong(x,xStart,xEnd);
 // (Where it has died on the sand, wave.ts waveLandfall, the shader draws it as the sea, not whitewater: its broken water
 // lay white across the beach.)
 const left=waveLeft(waveColumn);
 surfaceLead.fill(settings.secret?0:lineLeadAt(waveLineSections(settings),x),i*(nu+1),(i+1)*(nu+1));
 for(let j=0;j<=nu;j+=stride){
  const u=j/nu,k=(i*(nu+1)+j)*3,p=sampleTravellingWaveAt(waveColumn,u,reefDrawSample);
  if(mainLipImpact)deformLipSurface(p,u,mainLipImpact,p);
  const visible=hiddenVisibility>0?1-hiddenCut!(x,u,hiddenFocus,hiddenVisibility):1,visibleWaveY=p[1]*visible;
  // (The sheet takes the sea's swell only where it blends into the sea, toward its edges: where seamBlend<1.)
  const seamBlend=waveSurfaceSeamEdge(u)*seamAlong*point,seaY=seamBlend<1?oceanSwell(x,p[2],time)*.5+seaLevel:0;
  // A heavy reef's drained forewater stays out of the edge feather (it is
  // already level with the sea at the sheet edge), so it is drawn where a
  // waiting paddler rests on it; the crest ends still fade it out.
  const reefDraw=(u<1/7?-reefDrawSample.draw:0)*visible;
  // (The wave pool's wedge crumbling on it: wave-pool-wedge.ts.)
  foamWeights[i*(nu+1)+j]=(waveColumn.cross?Math.max(travellingFoamAt(foamColumn,u),poolCrossFoam(waveColumn.cross,p[0],p[2])):travellingFoamAt(foamColumn,u))*point;
  positions[k]=p[0];positions[k+1]=(seamBlend<1?seaY+(visibleWaveY-reefDraw-seaY)*seamBlend:visibleWaveY-reefDraw)+reefDraw*seamAlong*point;positions[k+2]=p[2];
  surfaceFlow[k]=x;surfaceFlow[k+2]=seamBlend*left;
 }
}
