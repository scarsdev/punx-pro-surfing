/** Square/Circle carving and lip airs slow the shared simulation clock; input and rendering keep real time.
 * Integrate the easing curve so the same hold lasts equally at different FPS. */
export const CARVE_TIME_SCALE=.28;
/** The quickest air speed, LEGEND150 (air-speed.ts AIR_SPEED_LEGEND). */
export const AIR_SPEED_MAX=1.5;
/** Airs play at 75% game speed. ?airspeed=100 (a percent, 25-150) plays them at another, remembered in that tab through
 * the menus (sessionStorage), so two tabs compare them side by side (the user, Oct 19 2026). */
export const AIR_SPEED_OVERRIDE=(()=>{
 if(typeof location==='undefined')return null;
 const read=(v:string|null)=>{const n=Number(v);return v!==null&&Number.isFinite(n)&&n>=25&&n<=AIR_SPEED_MAX*100?n/100:null;};
 let stored:string|null=null;try{stored=sessionStorage.getItem('breakwater-airspeed');}catch{/* private mode */}
 const asked=read(new URLSearchParams(location.search).get('airspeed')),scale=asked??read(stored);
 if(asked!==null)try{sessionStorage.setItem('breakwater-airspeed',String(Math.round(asked*100)));}catch{/* private mode */}
 return scale;
})();
/** The default air speed (a grom's: air-speed.ts AIR_SPEED_BY_TIER); the game sets each session's with setAirMoveTimeScale. */
export const AIR_MOVE_TIME_SCALE=.75;
let airMoveScale=AIR_SPEED_OVERRIDE??AIR_MOVE_TIME_SCALE;
/** This session's air speed (a ?airspeed= comparison keeps its own). */
export function setAirMoveTimeScale(scale:number){if(AIR_SPEED_OVERRIDE===null&&scale>0&&scale<=AIR_SPEED_MAX+1e-9)airMoveScale=scale;}
export const airMoveTimeScale=()=>airMoveScale;
export const isAirMovePhase=(phase:string|undefined)=>phase==='launch'||phase==='flight';
/** The air clock's shape (the user, Nov 1 2026: "launch fast into the air from the lip", then "time slows down a tad
 * whilst in the majority of the air curve", and before landing "normal pace time resumes"): sped up off the lip
 * (`launchEnd`, a speed ramp as action-sports edits cut it), easing to the session's air speed through the hang, never
 * quicker there than `hang` (seeing CT100 run one quick arc: "add a dip"), slowest at the top (`peak` x the hang's
 * while he moves slower than `peakBand` x his launch's vertical speed: "slowing time during the peak more"), and back
 * to real time into the landing (`landEnd`: at 130% the touchdown read as "a magnetic pull ... too fake"). `launch` /
 * `landing`: seconds of flight (game time) it takes to ease in after the lip, and starts to ease out before touchdown. */
export const AIR_CLOCK={launch:.3,landing:.35,hang:.9,launchEnd:1.3,landEnd:1,peak:.7,peakBand:.15};
const ease=(t:number)=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);};
const unit=(v:number,fallback:number)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:fallback));
/** How near the top: 1 at the apex, easing to 0 as his vertical speed `vy` passes AIR_CLOCK.peakBand of the launch's. */
export function airPeak(vy:number,launchVy:number){
 if(!Number.isFinite(vy)||!(launchVy>0))return 0;
 return 1-ease(Math.abs(vy)/(AIR_CLOCK.peakBand*launchVy));
}
/** How deep into the hang the flight is: 0 at the lip and at touchdown, 1 through the middle (`remaining`: game seconds
 * to touchdown, surf-aerial.ts remainingTime; unknown counts as far). */
export function airHang(flightTime:number,remaining?:number){
 return ease(Math.max(0,flightTime)/AIR_CLOCK.launch)*(1-airLanding(remaining));
}
/** How close to touchdown: 0 until the last AIR_CLOCK.landing s, 1 on contact. */
export function airLanding(remaining?:number){
 const left=Number.isFinite(remaining)?Math.max(0,remaining!):Infinity;
 return 1-ease(left/AIR_CLOCK.landing);
}
/** The air clock (a share of real time) at `hang` (airHang), `peak` (airPeak) and `landing` (airLanding), for an air
 * speed of `air`. Past CT100 (CHAMP110, the user's "more advanced air speed option of 110", Nov 7 2026) the hang runs
 * that much quicker than the CT's dipped hang; the lip and the touchdown stay as every level has them, until the hang
 * outruns them (LEGEND150, "add air 150 also", Nov 8 2026): then they keep up with it, so the clock never slows into the
 * lip's ramp or the landing. */
export function airClockScale(hang:number,peak=0,landing=0,air=airMoveScale){
 const level=Math.min(air,AIR_CLOCK.hang)*Math.max(1,air),hangScale=level*(1-(1-AIR_CLOCK.peak)*unit(peak,0));
 const launchEnd=Math.max(AIR_CLOCK.launchEnd,level),landEnd=Math.max(AIR_CLOCK.landEnd,level);
 const end=launchEnd+(landEnd-launchEnd)*unit(landing,0);
 return end+(hangScale-end)*unit(hang,1);
}
export const CARVE_ONSET_TAU=.04;
export const CARVE_RELEASE_TAU=.14;
export function createCarveTimeScale(){
 let scale=1;
 return {
  get scale(){return scale;},
  reset(){scale=1;},
  /** `hang`: how deep into an air (airHang), 1 the session's air speed throughout; `peak`: how near its top (airPeak);
   * `landing`: how close to touchdown (airLanding). */
  advance(realDt:number,held:boolean,eligible=true,airborne=false,hang=1,peak=0,landing=0){
   const dt=Number.isFinite(realDt)?Math.max(0,realDt):0;
   if(dt===0)return 0;
   // Flight owns its exact speed, regardless of held trick/grab buttons or carve easing.
   if(airborne){scale=airClockScale(hang,peak,landing);return dt*scale;}
   if(!eligible){scale=1;return dt;}
   const target=held?CARVE_TIME_SCALE:1,tau=held?CARVE_ONSET_TAU:CARVE_RELEASE_TAU;
   const offset=scale-target,decay=Math.exp(-dt/tau);
   scale=target+offset*decay;
   return target*dt+offset*tau*(1-decay);
  },
 };
}
