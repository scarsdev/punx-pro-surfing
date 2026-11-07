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
export const CARVE_ONSET_TAU=.04;
export const CARVE_RELEASE_TAU=.14;
export function createCarveTimeScale(){
 let scale=1;
 return {
  get scale(){return scale;},
  reset(){scale=1;},
  advance(realDt:number,held:boolean,eligible=true,airborne=false){
   const dt=Number.isFinite(realDt)?Math.max(0,realDt):0;
   if(dt===0)return 0;
   // Flight owns its exact speed, regardless of held trick/grab buttons or carve easing.
   if(airborne){scale=airMoveScale;return dt*scale;}
   if(!eligible){scale=1;return dt;}
   const target=held?CARVE_TIME_SCALE:1,tau=held?CARVE_ONSET_TAU:CARVE_RELEASE_TAU;
   const offset=scale-target,decay=Math.exp(-dt/tau);
   scale=target+offset*decay;
   return target*dt+offset*tau*(1-decay);
  },
 };
}
