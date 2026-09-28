import {peelPosition,waveLifecycle,type WaveSettings} from './wave';

export interface AirCarryState {
 enabled:boolean;
 /** True only while this step supplies missing down-line speed. */
 active:boolean;
 targetGap:number;
 addedSpeed:number;
}
export function createAirCarry():AirCarryState{return {enabled:false,active:false,targetGap:0,addedSpeed:0};}
const peelAt=(time:number,s:WaveSettings)=>peelPosition(waveLifecycle(time,s).peelTime,s);
export function beginAirCarry(c:AirCarryState,x:number,time:number,s:WaveSettings){
 c.active=false;c.addedSpeed=0;
 // Spend excess lead before intervening. A late launch keeps its existing
 // risk; assistance does not teleport a rider out of already-broken water.
 c.targetGap=Math.min(6,x-peelAt(time,s));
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
 const required=(futurePeel+c.targetGap-x)/horizon;
 // No braking of a good launch and no runaway rescue impulse near touchdown.
 const ceiling=Math.min(28,Math.max(12,(futurePeel-peel)/horizon*1.75));
 const deficit=Math.min(required,ceiling)-vx;
 if(deficit<=.02)return vx;
 const added=Math.min(20*dt,deficit*(1-Math.exp(-dt/.14)));
 c.active=true;c.addedSpeed+=added;
 return vx+added;
}
