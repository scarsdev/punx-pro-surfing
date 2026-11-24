export const FLOW_SCORE_READ=.65,FLOW_MELT_TIME=.2,FLOW_PULL_START=.12,FLOW_PULL_TIME=.43;
export const FLOW_ABSORB_AT=FLOW_SCORE_READ+FLOW_PULL_START+FLOW_PULL_TIME;
/** The points fireball's flight to the meter (user, Oct 2026: "show the points fireball forming top right and then it
 * departing from the top right and then have it go invisible across majority of the screen and then just before it hits
 * the flow meter have it reappear and explode into the meter"). Shares of the flight time (`p`, 0-1) and of the way
 * (`pull`): it leaves in sight, gathering speed, for the first `departReach` of the way; flies unseen, fast, until
 * `arriveReach`; then reappears for the last stretch and hits. */
export const FLOW_FLIGHT={depart:.35,departReach:.16,arrive:.7,arriveReach:.8} as const;
/** How far along the way the fireball is (0-1) at `p` of its flight time, and how fast it is going (way per flight time). */
export function flowFlightPull(p:number):{pull:number;rate:number}{
 const {depart,departReach,arrive,arriveReach}=FLOW_FLIGHT,t=Math.max(0,Math.min(1,p));
 if(t<depart){const u=t/depart;return {pull:departReach*u**1.5,rate:1.5*departReach*Math.sqrt(u)/depart};}
 if(t<arrive)return {pull:departReach+(arriveReach-departReach)*(t-depart)/(arrive-depart),rate:(arriveReach-departReach)/(arrive-depart)};
 return {pull:arriveReach+(1-arriveReach)*(t-arrive)/(1-arrive),rate:(1-arriveReach)/(1-arrive)};
}
/** Whether the fireball is drawn at `p` of its flight: leaving the score, then again just before the meter. */
export const flowFlightVisible=(p:number)=>p<FLOW_FLIGHT.depart||p>=FLOW_FLIGHT.arrive;

/** The meter hit's sound by the size of the fill (user, Oct 2026: "big points hitting the meter are louder and smaller
 * points are quieter", then "increase the gap between them more"): the fill's size on a log scale from the smallest that
 * flies (`min` HUD units) to `full`, its level from `range` dB down up to the set level, and the pitch a touch deeper for
 * big hits and brighter for small ones, with a little `jitter` so no two land the same. 3 units ≈ -15 dB, 5 ≈ -11 dB,
 * 8 ≈ -7 dB, 12 ≈ -4 dB, 20+ full. */
export const FLOW_HIT_SOUND={min:1.5,full:20,range:20,deep:.92,bright:1.08,jitter:.03} as const;
export function flowHitSound(points:number,roll=Math.random()){
 const {min,full,range,deep,bright,jitter}=FLOW_HIT_SOUND,fill=Number.isFinite(points)?Math.max(min,points):min;
 const size=Math.max(0,Math.min(1,Math.log(fill/min)/Math.log(full/min)));
 return {gain:10**(-range*(1-size)/20),rate:(bright+(deep-bright)*size)*(1+(Math.max(0,Math.min(1,roll))*2-1)*jitter)};
}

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
