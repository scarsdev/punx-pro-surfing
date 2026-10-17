/**
 * The game's MOTION setting (the chip on the surfer select and the heat versus screen): the player's own choice,
 * saved, and until they make one, ON, whatever the system's reduce-motion says (user, Oct 2026: "make that the default
 * re motion off please", after the wipeout's page wipe hid behind macOS Reduce Motion). Everything that moves for show (the broadcast
 * stinger, the slates, the select screen's idle) asks here, not the system alone: a player with the system's
 * reduce motion on who turned MOTION ON in the game wants the motion (user, Oct 2026: "why the broadcast transitions
 * arent showing" with macOS Reduce Motion on).
 */
export const MOTION_KEY='breakwater-versus-motion';
type Store=Pick<Storage,'getItem'>;
function localStore():Store|undefined{try{return typeof localStorage==='undefined'?undefined:localStorage;}catch{return undefined;}}
/** Whether to hold the show motion back: only when the player has turned MOTION off. */
export function motionReduced(storage:Store|undefined=localStore()){
 try{return storage?.getItem(MOTION_KEY)==='reduced';}catch{return false;}
}
