import {peelPosition,sectionAhead,sectionFrontX,waveLifecycle,type WaveSettings} from './wave';
import {shoalExtent,type LineSection} from './line-sections';

export interface AirCarryState {
 enabled:boolean;
 /** True only while this step supplies missing down-line speed. */
 active:boolean;
 targetGap:number;
 addedSpeed:number;
 /** A section down the line launched off (line-sections.ts): land on the open face past it, not near the curl behind. */
 section?:LineSection;
 /** Metres ahead of the curl an air off the wave pool's wedge ramp comes down (wave-pool-wedge.ts): its long flight
  * would land on the curl's lip otherwise. Set at launch. */
 landAhead?:number;
}
export function createAirCarry():AirCarryState{return {enabled:false,active:false,targetGap:0,addedSpeed:0};}
/** Metres past a section's front the carry aims to land (the open face beyond its whitewater). */
export const SECTION_LANDING=5;
const peelAt=(time:number,s:WaveSettings)=>peelPosition(waveLifecycle(time,s).peelTime,s);
export function beginAirCarry(c:AirCarryState,x:number,time:number,s:WaveSettings){
 c.active=false;c.addedSpeed=0;c.landAhead=undefined;
 // Spend excess lead before intervening. A late launch keeps its existing
 // risk; assistance does not teleport a rider out of already-broken water.
 c.targetGap=Math.min(6,x-peelAt(time,s));
 c.section=s.secret?undefined:sectionAhead(x,waveLifecycle(time,s).peelTime,s,10,1.5);
}
/** Optional arcade projection. Predict the receiving pocket using the actual
 * section-dependent peel clock. Only add missing X speed, with finite eased
 * acceleration; ballistic height, trick input and collision stay independent.
 * Shoreward carry remains owned by the moving-lip constraint in stepAerial. */
export function airCarryVelocity(c:AirCarryState,x:number,vx:number,remaining:number,dt:number,time:number,s:WaveSettings){
 c.active=false;
 if(!c.enabled||dt<=0||!Number.isFinite(dt)||!Number.isFinite(remaining))return vx;
 const horizon=Math.max(.18,Math.min(5,remaining));
 const peel=peelAt(time,s),futurePeel=peelAt(time+horizon,s);
 let required=(futurePeel+c.targetGap-x)/horizon;
 // No braking of a good launch and no runaway rescue impulse near touchdown.
 let ceiling=Math.min(28,Math.max(12,(futurePeel-peel)/horizon*1.75));
 // Off a section: clear its whitewater onto the face beyond (never past where its shoal ends).
 if(c.section){
  const future=waveLifecycle(time+horizon,s).peelTime,end=shoalExtent(c.section.shoal)[1];
  const target=Math.min(sectionFrontX(c.section,future,s),end)+SECTION_LANDING;
  required=Math.max(required,(target-x)/horizon);ceiling=Math.max(ceiling,Math.min(24,required));
 }
 if(c.landAhead!==undefined){required=Math.max(required,(futurePeel+c.landAhead-x)/horizon);ceiling=Math.max(ceiling,Math.min(24,required));}
 const deficit=Math.min(required,ceiling)-vx;
 if(deficit<=.02)return vx;
 const added=Math.min(20*dt,deficit*(1-Math.exp(-dt/.14)));
 c.active=true;c.addedSpeed+=added;
 return vx+added;
}
