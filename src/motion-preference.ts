/**
 * The game's MOTION setting (the chip on the surfer select and the heat versus screen): the player's own choice,
 * saved, and until they make one, the system's reduce-motion setting. Everything that moves for show (the broadcast
 * stinger, the slates, the select screen's idle) asks here, not the system alone: a player with the system's
 * reduce motion on who turned MOTION ON in the game wants the motion (user, Oct 2026: "why the broadcast transitions
 * arent showing" with macOS Reduce Motion on).
 */
export const MOTION_KEY='breakwater-versus-motion';
type Store=Pick<Storage,'getItem'>;
function localStore():Store|undefined{try{return typeof localStorage==='undefined'?undefined:localStorage;}catch{return undefined;}}
const systemReduced=()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Whether to hold the show motion back: the saved choice if there is one, else the system's setting. */
export function motionReduced(storage:Store|undefined=localStore(),system=systemReduced){
 try{const saved=storage?.getItem(MOTION_KEY);if(saved==='full')return false;if(saved==='reduced')return true;}catch{}
 return system();
}
