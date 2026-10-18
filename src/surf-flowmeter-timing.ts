export const FLOW_SCORE_READ=.65,FLOW_MELT_TIME=.2,FLOW_PULL_START=.12,FLOW_PULL_TIME=.43;
export const FLOW_ABSORB_AT=FLOW_SCORE_READ+FLOW_PULL_START+FLOW_PULL_TIME;
/** The HUD owns the clock, so pause, reset and hidden tabs cannot leak cues. */
export function createFlowTransferTiming(offset=0,reducedMotion=false){
 // Reduced-motion mode still gets a brief, straight score-to-gauge transfer;
 // only the long liquid curl and letter-melt are omitted by the renderer.
 const impactAt=reducedMotion?FLOW_SCORE_READ+.24:FLOW_ABSORB_AT,cueAt=Math.max(0,impactAt+offset);
 let age=0,absorbed=false,played=false;
 return {
  get age(){return age;},get absorbed(){return absorbed;},get done(){return absorbed&&played;},
  update(dt:number){
   if(dt<=0)return {absorb:false,cue:false};
   age+=dt;
   const absorb=!absorbed&&age+1e-8>=impactAt,cue=!played&&age+1e-8>=cueAt;
   if(absorb)absorbed=true;if(cue)played=true;
   return {absorb,cue};
  },
 };
}

/** One full-charge cue, deferred while hidden/paused; spending rearms it. */
export function createFlowFullCue(){
 let played=false;
 return {reset(){played=false;},step(ready:boolean,active:boolean){
  if(!ready){played=false;return false;}
  if(!active||played)return false;
  played=true;return true;
 }};
}

export const FLOW_DRAIN_TIME=1.2;
/** Presentation only: the charge is already spent. One cue on the first active frame. */
export function createFlowDrainTiming(){
 let age=0,active=false,played=false;
 return {
  get active(){return active;},get progress(){return Math.min(1,age/FLOW_DRAIN_TIME);},
  start(){age=0;active=true;played=false;},
  reset(){age=0;active=false;played=false;},
  update(dt:number,reducedMotion=false){
   if(!active||dt<=0)return false;
   const cue=!played;played=true;
   age=reducedMotion?FLOW_DRAIN_TIME:Math.min(FLOW_DRAIN_TIME,age+dt);
   if(age+1e-8>=FLOW_DRAIN_TIME){age=FLOW_DRAIN_TIME;active=false;}
   return cue;
  },
 };
}
/** The flying points don't cross the screen in view (the user, Oct 19 2026: not to distract): seen forming and leaving
 * the score at the top right, gone for most of the way, back in view just short of the meter to burst into it. By the
 * share of the way travelled: fading out over `leave`, back in over `arrive`; it bursts over the flight's last `burst`. */
export const FLIGHT_SHOW={leave:[.12,.2],arrive:[.68,.76],burst:.14} as const;
const ramp=(v:number,[a,b]:readonly [number,number])=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** How much of the flying points shows `pull` of the way along (0 at the score, 1 in the meter). */
export function flightShown(pull:number){return Math.max(1-ramp(pull,FLIGHT_SHOW.leave),ramp(pull,FLIGHT_SHOW.arrive));}
