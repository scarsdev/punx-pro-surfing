import {breakProgress,TEAHUPOO_FINISH,type BreakProfile} from './break-profile';
import {airSequenceTiming,airTrickReady,type AirTrickState,type AirMove} from './surf-air-tricks';

export const teahupooAirSection=(profile:BreakProfile|undefined,x:number)=>profile?.id==='teahupoo'&&breakProgress(profile,x)>=TEAHUPOO_FINISH.start;
/** Use the same release grades as the existing trick meter, including every
 * linked special. A straight air or ordinary grab has no PERFECT release. */
export function perfectFinishCatch(trick:AirTrickState,moves:readonly AirMove[]){
 return airTrickReady(trick)&&airSequenceTiming(moves,trick.timing)==='perfect';
}
