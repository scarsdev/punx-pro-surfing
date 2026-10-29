import {breakPosition,breakVariant,type BreakProfile} from './break-profile';
import {pocketArrivalTime} from './ride-geography';
import {sampleTravellingWave,type WaveSettings} from './wave';

/** Teahupoʻo's dry reef, inside its end bowl (the user, Oct 30 2026: "let the surfer be able to exit cleanly as the
 * waves ends and let him hit dry reef like we added in pipeline ... on the dry sand"; and before, "the tower is usually
 * past near dry reef"). The bowl shuts on the shallowest of the reef, by its corner, and in from it the reef's flat
 * comes up to just under the sea: a rider whose wave is over in the bowl (spat out of its tube, break-profile.ts
 * TEAHUPOO_SPIT, or caught by it) rides on in onto it (main.ts), the fins catch and he is thrown face first onto it
 * (beach-faceplant.ts), as at Pipeline's sand. One who makes the bowl rides round the wrap clear of it.
 *
 * Not bare: awash, 3-6 inches under the water (the user, on it drawn as brown rock standing out of the sea: "lets make
 * it look like the same colour as the reef we already have there and even if we make it just 3-6inches deep water
 * thatll be enough to cause the surfer to [crash]"). So it has no mesh of its own: the water draws the game's reef there
 * as it is, ~1.1-1.6 m down, its coral and pale sand in the reef's teal. (Raised in the seabed map the water draws, the
 * flat showed khaki over the 3-6 inches the fins feel, and grey-olive still at 0.7 m: the reef's colour is its depth.)
 * Only on the reef: none out over the pass, where that seabed is deeper than `pass` m (past the bowl's end it ran out
 * over the channel; main.ts reefFlatAt).
 *
 * It lies along the wave's own line where the curl reaches it (the tube's line at the pocket's arrival), so it sits the
 * same way inside every wave of the break whatever its peel: from `back` m short of the ride's end to `on` m past it
 * (along x), and from `seaward` m in from that line toward land to `seaward + depth`, square to the line (round the
 * bowl's bend the line runs ~75° in toward land: 60 m in z was a strip 15 m across). Its top lies `top` m under the
 * sea, humped `rough` m by coral heads and `swell` m by the flat's own rise and fall (3 to 6 inches deep all over: the
 * fins, CLOSEOUT_SHORE_DEPTH, catch anywhere on it); over its `edge` m wide margin it drops to `foot` m, its outline
 * ragged by `ragged` of the margin, then slopes on down to the bed. */
export const TEAHUPOO_DRY_REEF={back:30,on:45,seaward:12,depth:22,top:-.11,rough:.02,swell:.015,foot:-1.6,edge:6,ragged:.4,pass:-6} as const;
/** On in onto it after the wave is over: spat out, at `speed` m/s at least (ahead of the bowl coming down behind him: at the
 * beach's SHORE_RUN pace it caught him up and lifted him up its face), carving in off the bowl's line toward land
 * `angle` rad over `turn` s (riding on along the line, or "straight in" just 15° off it, he ran alongside the reef's edge
 * in the bowl's foam). His fins catch where he rides no more than `water` m above the sea and the reef lies within
 * CLOSEOUT_SHORE_DEPTH under him (main.ts): not on reef still under the bowl's water, where he would dive into the sea. */
export const REEF_RUN={speed:14,angle:.7,turn:.4,water:.2} as const;
/** The tube's line on the face (u), where the curl's arrival lays the reef. */
const LINE_U=.19;

export interface DryReef {
 /** Wave-local x of the ride's end, and the span (with the margin) the reef is laid over, every 1 m. */
 end:number;x0:number;x1:number;
 /** z of the wave's line where the curl reaches each metre from x0. */
 line:Float64Array;
}
const built=new WeakMap<BreakProfile,{key:string;reef:DryReef}>();
/** The dry reef inside this wave's end bowl: Teahupoʻo's only (not its hidden wave). Memoized per wave (the break's
 * profile is kept from wave to wave, each its own variant: breakVariant). */
export function teahupooDryReef(s:WaveSettings):DryReef|undefined{
 const p=s.profile;if(p?.id!=='teahupoo'||s.secret||!(s.speed>0)||!(s.waveSpeed>0))return undefined;
 const key=`${breakVariant(p)}|${s.speed}|${s.waveSpeed}|${s.height}|${p.length}`,hit=built.get(p);if(hit?.key===key)return hit.reef;
 const r=TEAHUPOO_DRY_REEF,end=breakPosition(p,1),x0=Math.floor(end-r.back-r.edge),x1=Math.ceil(end+r.on+r.edge);
 const line=new Float64Array(x1-x0+1);
 for(let i=0;i<line.length;i++){const x=x0+i;line[i]=sampleTravellingWave(x,LINE_U,pocketArrivalTime(p,x,s),s)[2];}
 const reef={end,x0,x1,line};built.set(p,{key,reef});return reef;
}
/** z of the wave's line at x (clamped to the reef's span). */
export function dryReefLine(r:DryReef,x:number){
 const f=Math.max(0,Math.min(r.line.length-1,x-r.x0)),i=Math.min(r.line.length-2,Math.floor(f));
 return r.line[i]+(r.line[i+1]-r.line[i])*(f-i);
}
/** The line's slope (dz/dx) at x. */
function lineSlope(r:DryReef,x:number){const i=Math.max(0,Math.min(r.line.length-2,Math.floor(x-r.x0)));return r.line[i+1]-r.line[i];}
/** Metres in from the line toward land at (x, z), square to it. */
function across(r:DryReef,x:number,z:number){return (z-dryReefLine(r,x))/Math.hypot(1,lineSlope(r,x));}
const smooth=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
/** Metres inside the reef's outline (its margin starts at 0, the bed at -edge), the outline ragged. */
function inside(r:DryReef,x:number,z:number){
 const c=TEAHUPOO_DRY_REEF,a=across(r,x,z);
 const d=Math.min(x-(r.x0+c.edge),r.x1-c.edge-x,a-c.seaward,c.seaward+c.depth-a);
 return d+c.ragged*c.edge*(.6*Math.sin(.13*x+.21*z+1.7)+.4*Math.sin(.31*x-.17*z+.3));
}
/** The reef's surface at (x, z), wave-local metres, where it shows: its top and margin (undefined off it). */
export function dryReefHeight(r:DryReef,x:number,z:number){
 if(x<r.x0||x>r.x1)return undefined;
 const c=TEAHUPOO_DRY_REEF,d=inside(r,x,z);if(d<-c.edge)return undefined;
 const heads=c.rough*(.55*Math.sin(.41*x+.9)*Math.sin(.37*z+.4)+.3*Math.sin(.97*x-.71*z+2.1)+.15*Math.sin(1.9*x+1.6*z))+c.swell*Math.sin(.09*x+.13*z);
 return c.foot+(c.top+heads-c.foot)*smooth((d+c.edge)/c.edge);
}
/** His heading `age` s into the run in onto it from x, from `start`: carved in REEF_RUN.angle off the line toward land.
 * (The line runs atan(slope) round from +x toward +z, land; a heading turns the other way: wave-local -π/2 is +z.) */
export function reefRunHeading(r:DryReef,x:number,start:number,age:number){
 const to=-(Math.atan(lineSlope(r,x))+REEF_RUN.angle),off=Math.atan2(Math.sin(to-start),Math.cos(to-start));
 return start+off*smooth(age/REEF_RUN.turn);
}
