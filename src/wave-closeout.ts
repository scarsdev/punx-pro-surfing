import {sampleTravellingWave,type WaveSettings} from './wave';
/** End-of-wave presentation. Time belongs to the live heat, never to a new heat. */
export const CLOSEOUT_SECONDS=9;
export const FADE_OUT_SECONDS=.65;
export const FADE_IN_SECONDS=.85;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export const ease=(n:number)=>{const t=clamp(n);return t*t*(3-2*t);};
export function createWaveCloseout(){
 let phase:'idle'|'runout'|'out'|'black'|'in'='idle',elapsed=0,wipedOut=false;
 const departing=()=>phase==='runout'||phase==='out'||phase==='black';
 return {
  get active(){return phase!=='idle';},get departing(){return departing();},get carrying(){return !wipedOut&&departing();},
  get phase(){return phase;},get age(){return Math.min(elapsed,CLOSEOUT_SECONDS);},
  get opacity(){return phase==='out'?ease((elapsed-CLOSEOUT_SECONDS)/FADE_OUT_SECONDS):phase==='black'?1:phase==='in'?1-ease(elapsed/FADE_IN_SECONDS):0;},
  // A wipeout has already played its fall/recovery. Fade that pose directly, without a standing runout.
  start(outcome:'completed'|'wipeout'='completed'){wipedOut=outcome==='wipeout';phase=wipedOut?'out':'runout';elapsed=wipedOut?CLOSEOUT_SECONDS:0;},reset(){phase='idle';elapsed=0;wipedOut=false;},
  step(dt:number){
   if(!Number.isFinite(dt)||dt<=0||phase==='idle'||phase==='black')return;
   elapsed+=dt;
   if(phase==='in'){if(elapsed>=FADE_IN_SECONDS){phase='idle';elapsed=0;}return;}
   if(elapsed>=CLOSEOUT_SECONDS+FADE_OUT_SECONDS)phase='black';
   else if(elapsed>=CLOSEOUT_SECONDS)phase='out';
  },
  /** Release the old pose BEFORE preparing the next scene, still at opaque black. */
  reveal(){if(phase!=='black')return false;phase='in';elapsed=0;return true;},
 };
}
/** The depth of water (m) over the beach at which the closeout's carry stops: the rider left in the shallows. */
export const CLOSEOUT_SHORE_DEPTH=.15;
/** Stay on the green leading edge of the existing broken wave as it rolls in. */
export function sampleCloseoutRide(startX:number,startU:number,speed:number,age:number,time:number,settings:WaveSettings){
 const t=Math.max(0,age);
 // Along-crest speed settles while the original peel catches up and closes out.
 const x=startX+speed*.65*(1-Math.exp(-t/.65));
 const u=startU+(.15-startU)*ease(t/2.2);
 return sampleTravellingWave(x,u,time,settings);
}

/** Scene preparation must never run with the previous runout controlling the rider. */
export function handoffWaveCloseout(state:ReturnType<typeof createWaveCloseout>,prepare:()=>void){
 if(!state.reveal())return false;
 prepare();
 return true;
}
