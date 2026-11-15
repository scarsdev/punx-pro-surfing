/** Keep the surrounding sea mesh under a heavy reef's drained water.
 * The sea is a coarse (10 m) flat sheet drawn just below the wave sheet's own
 * level; where the reef draws the trough below sea level (reef-draw.ts) it
 * would otherwise lie on top of the drained basin and scoop like a lid.
 * Rendering only: gameplay already reads the wave sheet directly. */
import {sampleTravellingWaveAt,travellingWaveColumn,waveLifecycle,type WaveSettings} from './wave';
import {reefDrawStrength,reefSeabedHeight} from './reef-draw';
import {suckShelf,suckShelfAlong} from './suck-shelf';

/** Across-shore window (m) covering one sea cell either side of a vertex, so
 * every sea triangle stays below the drained surface it spans. */
const WINDOW=10;
/** Sea vertices this close to the wave sheet's shoreward edge stay at sea level
 * (the sea outside the sheet must not dip); the drained brow starts well inside. */
const EDGE_KEEP=10;
const CLEARANCE=.15;
/** Water the sea sheet keeps over the seabed: its optics read the depth
 * below its own surface, and a sheet at the bed draws as dark, dry reef. */
const BED_WATER=.55;
const SAMPLES=40;

/** Lowers sea vertices (positions: x,y,z triples of a cols × rows grid, y in
 * the sea mesh's local space, `seaOffset` its world y) below the lowest
 * drained wave surface within WINDOW. Columns outside [xStart,xEnd] (the
 * rendered wave sheet) are untouched. Returns how many vertices moved. */
// Reused between frames (frame-loop hygiene: no per-frame allocation).
let profZ=new Float32Array(0),profY=new Float32Array(0),profFront=new Float32Array(0),profMinZ=new Float32Array(0),profOn=new Uint8Array(0);
export function lowerSeaUnderReefDraw(positions:Float32Array,cols:number,rows:number,seaOffset:number,time:number,s:WaveSettings,xStart:number,xEnd:number){
 if(s.secret||reefDrawStrength(s.profile)<=0)return 0;
 const state=waveLifecycle(time,s);
 if(state.reef<=0)return 0;
 const n=SAMPLES+1;
 if(profOn.length!==cols){profZ=new Float32Array(cols*n);profY=new Float32Array(cols*n);profFront=new Float32Array(cols);profMinZ=new Float32Array(cols);profOn=new Uint8Array(cols);}
 profOn.fill(0);
 for(let c=0;c<cols;c++){
  const x=positions[c*3];
  if(x<xStart||x>xEnd)continue;
  const column=travellingWaveColumn(x,time,s,state);
  if(!(column.column.drawDepth>0))continue;
  let minZ=Infinity;
  // Forewater and the face up to the crown: everything that can sit low.
  for(let i=0;i<n;i++){const p=sampleTravellingWaveAt(column,i/SAMPLES*2/7);profZ[c*n+i]=p[2];profY[c*n+i]=p[1];minZ=Math.min(minZ,p[2]);}
  profFront[c]=profZ[c*n];profMinZ[c]=minZ;profOn[c]=1;
 }
 let moved=0;
 for(let c=0;c<cols;c++){
  if(!profOn[c])continue;
  for(let r=0;r<rows;r++){
   const k=(r*cols+c)*3,z=positions[k+2];
   if(z>profFront[c]-EDGE_KEEP||z<profMinZ[c]-WINDOW)continue;
   let lowest=Infinity;
   for(let q=Math.max(0,c-1);q<=Math.min(cols-1,c+1);q++){
    if(!profOn[q])continue;
    for(let i=0;i<n;i++){const j=q*n+i;if(Math.abs(profZ[j]-z)<=WINDOW&&profY[j]<lowest)lowest=profY[j];}
   }
   // (Over a suck's very shallow shelf, suck-shelf.ts, under the thin water the draw leaves on it.)
   const shelf=suckShelfAlong(s.profile!,positions[k]),keep=shelf>0?BED_WATER+(Math.min(BED_WATER,suckShelf(s.profile)!.film-.15)-BED_WATER)*shelf:BED_WATER;
   const target=Math.max(lowest-CLEARANCE,reefSeabedHeight(s.profile!,positions[k],z)+keep)-seaOffset;
   if(target<positions[k+1]){positions[k+1]=target;moved++;}
  }
 }
 return moved;
}
