import type {AirCatchMode} from './surf-air-tricks';
const key='breakwater.airCatchMode';
export function readAirCatchMode():AirCatchMode {
 try{return localStorage.getItem(key)==='manual'?'manual':'auto';}catch{return 'auto';}
}
export function saveAirCatchMode(mode:AirCatchMode){try{localStorage.setItem(key,mode);}catch{/* Session choice still works. */}}

const carryKey='breakwater.airCarryAssist';
/** Arcade carry is on unless the player explicitly chooses the harder ride. */
export function readAirCarryAssist():boolean {
 try{return localStorage.getItem(carryKey)!=='false';}catch{return true;}
}
export function saveAirCarryAssist(enabled:boolean){try{localStorage.setItem(carryKey,String(enabled));}catch{/* Session choice still works. */}}
