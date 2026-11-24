/** A very shallow reef in front of Nias's suck. The user asked for it on Oct 27 2026: "make the hollow triple suck part
 * gloriously difficult with dry reef showing and coral heads breaching the water"; then, of the dry reef and its
 * wipeouts, "its more of a nuisance then a fun game obstacle make it very shallow but not out fo the water". It is a
 * flat of reef a little under the surface just shoreward of where the trough drains through the suck (break-pacing.ts,
 * THE SUCK), with coral heads off it. The suck still drains the trough deep in front of the face, over the ledge, but it
 * keeps `film` m of water over the flat and its heads (reef-draw.ts), so the reef shows through thin water. Nothing on it
 * takes the rider.
 *
 * In wave coordinates (the travelling wave's own x and z, as the draw reads them), not the reference coast's: the ride's
 * geography fit moves the coast and its reef map with each ride (ride-geography.ts), and this has to sit where the
 * trough really drains. Laid along the line the pocket runs (suckShelfLine): where the crest is as the curl reaches
 * each x, which every change to the break's pacing, and each wave's own, moves (slowing Nias's fat paddle-in put the
 * curl through the suck 1.7 s later, ~11 m further in). */
import {BREAK_ORIGIN,breakPeelTime,breakShapeVersion,breakVariant,crestAt,type BreakId,type BreakProfile} from './break-profile';
import {breakTravel} from './break-pacing';
import {reefNoise} from './reef-topography';
import {ridingDefaults} from './wave';

export interface SuckShelf {
 /** Its stretch of the ride (shares), easing in and out over `ease` m along the line. */
 from:number;to:number;ease:number;
 /** Metres shoreward of the pocket's line (suckShelfLine) where its seaward lip tops out (negative: seaward of it), how
  * far that lip climbs off the deeper reef, and how far shoreward the flat runs before it falls back off. */
 edge:number;lip:number;width:number;
 /** Its flat (m below sea level), and the water the suck always leaves over it (reef-draw.ts reefDrawSeabedCap). */
 depth:number;film:number;
 /** How far in front of the trough (m) the drained water climbs back to sea level over the suck (reef-draw.ts
  * reefDrawSlope; Nias's ~30 elsewhere): a short rise lets the trough drain deep over the ledge with the shelf's
  * thin water just beyond it. */
 slope:number;
 /** Coral heads off the flat: one per `spacing` m cell on `share` of them, across `band` (m from the lip), `radius`
  * (m) wide, standing `rise` m off the flat (under its film of water even at the suck). */
 heads:{spacing:number;share:number;band:readonly [number,number];radius:readonly [number,number];rise:readonly [number,number]};
}
/** The trough runs through Nias's suck ~7 m in from the pocket's line at the curl. The lip ~15 m in front of it, past
 * the drained basin's short rise, lets it drain 3-4 m below sea level over the ledge (any swell from 3 m); the flat beyond
 * stands ~0.8 m under the surface (0.4 m of water left on it at the suck), the heads a little over 0.1 m under it. */
export const SUCK_SHELF:Readonly<Partial<Record<BreakId,SuckShelf>>>={
 nias:{from:.085,to:.2,ease:10,edge:22,lip:4,width:30,depth:.8,film:.4,slope:12,
  heads:{spacing:3.2,share:.55,band:[0,26],radius:[.8,1.7],rise:[.12,.28]}},
};
export const suckShelf=(profile:BreakProfile|undefined)=>profile?SUCK_SHELF[profile.id]:undefined;

const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
function hash(x:number,y:number){let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
const span=(p:BreakProfile,c:SuckShelf)=>[BREAK_ORIGIN+c.from*p.length,BREAK_ORIGIN+c.to*p.length] as const;

/** The line the pocket runs along through the shelf (wave-space z at x): where the crest is as the curl reaches x
 * (ride-geography.ts pocketZ, at the riding peel speed and the break's travel), for this wave, every metre. */
const lines=new WeakMap<BreakProfile,{key:string;x0:number;z:Float32Array}>();
export function suckShelfLine(p:BreakProfile,x:number){
 const c=SUCK_SHELF[p.id]!,key=`${breakVariant(p)}:${breakShapeVersion(p)}:${p.length}`;
 let line=lines.get(p);
 if(line?.key!==key){
  const [a,b]=span(p,c),x0=Math.floor(a-c.ease-30),n=Math.ceil(b+c.ease+30)-x0+1,z=new Float32Array(n);
  const speed=ridingDefaults.speed,swell=(breakTravel(p.id)??ridingDefaults.waveSpeed)/3.6;
  for(let i=0;i<n;i++){const base=-48+swell*(40/swell+29/speed+breakPeelTime(p,x0+i,speed));z[i]=crestAt(p,x0+i,base,base);}
  line={key,x0,z};lines.set(p,line);
 }
 const f=Math.max(0,Math.min(line.z.length-1.001,x-line.x0)),i=Math.floor(f);
 return line.z[i]+(line.z[i+1]-line.z[i])*(f-i);
}
/** 0-1 along the line: how far the shelf is in at x. */
export function suckShelfAlong(p:BreakProfile,x:number){
 const c=SUCK_SHELF[p.id];if(!c)return 0;
 const [x0,x1]=span(p,c);return smooth(x0-c.ease,x0+c.ease,x)*(1-smooth(x1-c.ease,x1+c.ease,x));
}
/** 0-1: how far the shelf stands at wave-space (x,z), its lip to where it falls back off, along the line too. */
function shelfShare(p:BreakProfile,c:SuckShelf,x:number,z:number){
 const bank=z-suckShelfLine(p,x);
 return suckShelfAlong(p,x)*smooth(c.edge-c.lip,c.edge,bank)*(1-smooth(c.edge+c.width,c.edge+c.width+14,bank));
}
/** The shelf's surface (m, below sea level) at wave-space (x,z): its flat with a little relief, sinking away where it
 * isn't (-Infinity where there is no shelf at all). */
export function suckShelfHeight(p:BreakProfile,x:number,z:number){
 const c=SUCK_SHELF[p.id];if(!c)return -Infinity;
 const w=shelfShare(p,c,x,z);if(w<=0)return -Infinity;
 const bank=z-suckShelfLine(p,x),relief=(reefNoise(x*.35,bank*.35)-.5)*.5+(reefNoise(x*1.1+7,bank*1.1+3)-.5)*.22;
 return -c.depth-relief-(1-w)*6;
}
export interface CoralHead {x:number;z:number;r:number;base:number;top:number}
/** The head standing in one spacing cell of the shelf (i along the line, j across it, from its lip), if any. */
function headInCell(p:BreakProfile,c:SuckShelf,i:number,j:number):CoralHead|undefined{
 const h=c.heads,a=hash(i*7+1,j*13+5),b=hash(i*11+3,j*5+17),d=hash(i*3+29,j*19+2);
 const x=(i+.2+.6*a)*h.spacing,bank=c.edge+h.band[0]+(j+.2+.6*b)*h.spacing;
 if(bank>c.edge+h.band[1])return undefined;
 const z=suckShelfLine(p,x)+bank,along=suckShelfAlong(p,x);
 if(d>=h.share*along)return undefined;
 const base=suckShelfHeight(p,x,z);if(!Number.isFinite(base))return undefined;
 const r=h.radius[0]+(h.radius[1]-h.radius[0])*hash(i*5+41,j*7+23),top=base+h.rise[0]+(h.rise[1]-h.rise[0])*hash(i*17+9,j*3+31);
 return base>-c.depth-1?{x,z,r,base,top}:undefined;
}
const headCache=new WeakMap<BreakProfile,{key:string;list:CoralHead[]}>();
/** Every coral head on the break's shelf, this wave (for drawing them). */
export function suckShelfHeads(p:BreakProfile):CoralHead[]{
 const key=`${breakVariant(p)}:${breakShapeVersion(p)}:${p.length}`,hit=headCache.get(p);if(hit?.key===key)return hit.list;
 const c=SUCK_SHELF[p.id],out:CoralHead[]=[];
 if(c){
  const [x0,x1]=span(p,c),h=c.heads;
  for(let i=Math.floor((x0-c.ease)/h.spacing);i<=Math.ceil((x1+c.ease)/h.spacing);i++)
   for(let j=0;j<=Math.ceil((h.band[1]-h.band[0])/h.spacing);j++){const head=headInCell(p,c,i,j);if(head)out.push(head);}
 }
 headCache.set(p,{key,list:out});return out;
}
/** A head's surface over (x,z): a low dome off the shelf (-Infinity off it). */
export function coralHeadHeight(head:CoralHead,x:number,z:number){
 const d=Math.hypot(x-head.x,z-head.z)/head.r;return d>=1?-Infinity:head.base+(head.top-head.base)*Math.sqrt(1-d*d);
}
/** The reef's top at wave-space (x,z) on the shelf: its flat or a coral head on it (-Infinity off the shelf). */
export function suckReefTop(p:BreakProfile,x:number,z:number){
 const c=SUCK_SHELF[p.id];if(!c)return -Infinity;
 let top=suckShelfHeight(p,x,z);if(top===-Infinity)return top;
 const h=c.heads,i0=Math.floor(x/h.spacing),bank=z-suckShelfLine(p,x),j0=Math.floor((bank-c.edge-h.band[0])/h.spacing);
 // (A head's dome stays within its cell's neighbours: radius under the spacing.)
 for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++){
  if(j<0)continue;const head=headInCell(p,c,i,j);if(head)top=Math.max(top,coralHeadHeight(head,x,z));
 }
 return top;
}
