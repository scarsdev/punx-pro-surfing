/** Square/Circle carving and lip airs slow the shared simulation clock; input and rendering keep real time.
 * Integrate the easing curve so the same hold lasts equally at different FPS. */
export const CARVE_TIME_SCALE=.28;
export const AIR_MOVE_TIME_SCALE=.75;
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
   if(airborne){scale=AIR_MOVE_TIME_SCALE;return dt*scale;}
   if(!eligible){scale=1;return dt;}
   const target=held?CARVE_TIME_SCALE:1,tau=held?CARVE_ONSET_TAU:CARVE_RELEASE_TAU;
   const offset=scale-target,decay=Math.exp(-dt/tau);
   scale=target+offset*decay;
   return target*dt+offset*tau*(1-decay);
  },
 };
}
