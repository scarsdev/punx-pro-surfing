/** Directional preparation is earned on the face and latched once at takeoff. */
export interface AirWindup {
 direction:number; held:number; amount:number;
 launchAmount:number; boostDirection:number; boost:number;
}
export const AIR_SPIN_RATE=4.3;
export const AIR_PREPARED_SPIN_MULTIPLIER=1.65;
export const AIR_WINDUP_SECONDS=.18;
export function createAirWindup():AirWindup{return {direction:0,held:0,amount:0,launchAmount:0,boostDirection:0,boost:0};}
export function resetAirWindup(w:AirWindup){Object.assign(w,createAirWindup());}
export function stepAirWindup(w:AirWindup,spin:number,eligible:boolean,dt:number){
 if(!Number.isFinite(dt)||dt<=0)return;
 const direction=eligible&&Number.isFinite(spin)&&Math.abs(spin)>.12?Math.sign(spin):0;
 w.held=direction?(w.direction===direction?w.held:0)+dt:0;
 w.held=Math.min(AIR_WINDUP_SECONDS,w.held);w.direction=direction;
 // Shoulders start responding on the very first input frame; no charged pose pop.
 w.amount+=(direction-w.amount)*(1-Math.exp(-dt/.085));
 if(Math.abs(w.amount)<.0001)w.amount=0;
 w.launchAmount=0;w.boostDirection=0;w.boost=0;
}
export function launchAirWindup(w:AirWindup){
 w.launchAmount=w.amount;
 w.boost=w.held>=.10?w.held/AIR_WINDUP_SECONDS:0;
 w.boostDirection=w.boost?w.direction:0;
 w.direction=0;w.held=0;w.amount=0;
}
export function preparedAirSpinRate(w:AirWindup,spin:number){
 const boost=Math.sign(spin)===w.boostDirection?w.boost:0;
 return spin*AIR_SPIN_RATE*(1+(AIR_PREPARED_SPIN_MULTIPLIER-1)*boost);
}
export function airWindupPoseAmount(w:AirWindup,phase:string,flightTime:number){
 if(phase==='grounded')return w.amount;
 if(phase!=='launch'&&phase!=='flight')return 0;
 const t=Math.max(0,Math.min(1,flightTime/.28));
 return w.launchAmount*(1-t*t*(3-2*t));
}
