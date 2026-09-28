import type {HeatState} from './surf-heat';
import {VERSUS_FINAL_SOUND,VERSUS_STANDARD_SOUNDS} from './extra-audio';

export const VERSUS_SECONDS=6.7;
export const VERSUS_PORTRAITS='/assets/versus/slater-curren.png';
export const VERSUS_SOUND='/audio/results/versus-screen.mp3';
/** Existing VS audio remains in the standard pool; supplied clips rotate on
 * standard heats. Finals use their eligible pool explicitly from the tour
 * match round, never from a generic result label. */
export {VERSUS_STANDARD_SOUNDS,VERSUS_FINAL_SOUND};
/** Finals may use the supplied boss intro or either standard intro. */
export const VERSUS_FINAL_SOUNDS=[...VERSUS_STANDARD_SOUNDS,VERSUS_FINAL_SOUND] as const;

/** A retry is another wave in the same heat, not another versus introduction. */
export function createHeatVersusGate(){
 const seen=new WeakSet<HeatState>();
 const pending=(heat:HeatState)=>!seen.has(heat)&&!heat.finished&&heat.elapsed===0&&heat.entrants.every(e=>e.waves.length===0);
 return {pending,claim(heat:HeatState){
  if(!pending(heat))return false;
  seen.add(heat);return true;
 }};
}

export function createVersusClock(){
 let age=0,active=false;
 return {
  start(){age=0;active=true;},
  step(dt:number,hidden=false){if(active&&!hidden&&Number.isFinite(dt)&&dt>0)age=Math.min(VERSUS_SECONDS,age+dt);return active&&age>=VERSUS_SECONDS;},
  stop(){active=false;},get age(){return age;},get active(){return active;},
 };
}
