import {sampleTravellingWave,type WaveSettings} from './wave';
/** End-of-wave presentation. Time belongs to the live heat, never to a new heat. */
export const CLOSEOUT_SECONDS=9;
export const FADE_OUT_SECONDS=.65;
export const FADE_IN_SECONDS=.85;
/** A wipeout's page wipe (user, Oct 2026: "a page wipe transition from the wipeout to the moment the surfer's then
 * paddling into his next wave"): a still of its last frame covers the screen in place of the black (eraser-wipe.ts),
 * the next wave goes in under it once it's held (wipeCovered; given up on after WIPE_COVER_GIVE_UP s), and it's rubbed
 * away over WIPE_OFF_SECONDS (ERASER.seconds and the two frames before it starts). */
export const WIPE_COVER_GIVE_UP=2;
export const WIPE_OFF_SECONDS=.6;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export const ease=(n:number)=>{const t=clamp(n);return t*t*(3-2*t);};
export function createWaveCloseout(){
 let phase:'idle'|'runout'|'out'|'black'|'in'='idle',elapsed=0,wipedOut=false,wipe=false;
 const departing=()=>phase==='runout'||phase==='out'||phase==='black';
 const fade=()=>phase==='out'?ease((elapsed-CLOSEOUT_SECONDS)/FADE_OUT_SECONDS):phase==='black'?1:phase==='in'?1-ease(elapsed/FADE_IN_SECONDS):0;
 return {
  get active(){return phase!=='idle';},get departing(){return departing();},get carrying(){return !wipedOut&&departing();},
  get phase(){return phase;},get age(){return Math.min(elapsed,CLOSEOUT_SECONDS);},
  /** The black drawn over the scene (none under a page wipe: the stinger covers it). */
  get opacity(){return wipe?0:fade();},
  /** The screen is covered, by the black or the stinger: the last wave's score and its call wait. */
  get covered(){return wipe?phase==='out'||phase==='black'||phase==='in'&&elapsed<WIPE_OFF_SECONDS:fade()>0;},
  /** This closeout is a page wipe (main.ts covers and uncovers the stinger). */
  get wipe(){return wipe;},
  // A wipeout has already played its fall/recovery. Fade that pose directly, without a standing runout (or wipe it).
  start(outcome:'completed'|'wipeout'='completed',transition:'fade'|'wipe'='fade'){wipedOut=outcome==='wipeout';wipe=wipedOut&&transition==='wipe';phase=wipedOut?'out':'runout';elapsed=wipedOut?CLOSEOUT_SECONDS:0;},
  reset(){phase='idle';elapsed=0;wipedOut=false;wipe=false;},
  /** Cut a finished ride's runout short (main.ts: he has face-planted on the sand, beach-faceplant.ts): out now, by the
   * page wipe (or the fade). The ride still counts as finished, and he stays where he lies under it. */
  endRunout(transition:'fade'|'wipe'='wipe'){if(phase!=='runout')return false;phase='out';elapsed=CLOSEOUT_SECONDS;wipe=transition==='wipe';return true;},
  /** The stinger has covered the screen: the next wave can go in under it. */
  wipeCovered(){if(wipe&&phase==='out')phase='black';},
  step(dt:number){
   if(!Number.isFinite(dt)||dt<=0||phase==='idle'||phase==='black')return;
   elapsed+=dt;
   if(phase==='in'){if(elapsed>=(wipe?WIPE_OFF_SECONDS:FADE_IN_SECONDS)){phase='idle';elapsed=0;wipe=false;}return;}
   // A wipe waits for the stinger, not the clock (unless it never reports).
   if(wipe){if(elapsed>=CLOSEOUT_SECONDS+WIPE_COVER_GIVE_UP)phase='black';return;}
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
