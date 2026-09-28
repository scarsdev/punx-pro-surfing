/** Mutable, allocation-free arcade boost state; independent of board dynamics. */
export interface BoostState {
 charge:number;
 intensity:number;
 /** Empty tanks require release at or above the rearm threshold. */
 armed:boolean;
}

const DRAIN_SECONDS=3,RECHARGE_SECONDS=5,REARM_CHARGE=.2,MAX_DT=.1;
const clamp01=(value:number)=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;

export function createBoostState():BoostState {
 return {charge:1,intensity:0,armed:true};
}

/** Mutates and returns state. dt is seconds, capped at 100 ms; invalid dt does not advance time.
 * Disabled boost freezes charge. Once depleted, recharge continues while held but
 * boosting cannot resume until released with at least 20% charge.
 */
export function stepBoost(state:BoostState,requested:boolean,enabled:boolean,dt:number):BoostState {
 state.charge=clamp01(state.charge);
 state.intensity=0;
 if(!enabled)return state;
 const elapsed=Number.isFinite(dt)?Math.max(0,Math.min(MAX_DT,dt)):0;
 if(state.charge===0)state.armed=false;
 if(requested&&state.armed&&elapsed>0){
  const demand=elapsed/DRAIN_SECONDS;
  const consumed=Math.min(state.charge,demand);
  // Average intensity for the step prevents a nearly empty tank giving a free full step.
  state.intensity=clamp01(consumed/demand);
  state.charge=clamp01(state.charge-consumed);
  if(state.charge<1e-9){state.charge=0;state.armed=false;}
 }else{
  state.charge=clamp01(state.charge+elapsed/RECHARGE_SECONDS);
  if(!requested&&state.charge>=REARM_CHARGE)state.armed=true;
 }
 return state;
}

/** Forward acceleration in m/s², bounded to [0,4]; full through 14 m/s, zero at 18.
 * This tapers boost thrust, not total speed; wave forces remain independent.
 */
export function boostAcceleration(speed:number,intensity:number):number {
 if(!Number.isFinite(speed))return 0;
 return 4*clamp01(intensity)*clamp01((18-Math.max(0,speed))/4);
}
