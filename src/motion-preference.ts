/**
 * The game's MOTION setting (the chip on the surfer select and the heat versus screen): the player's own choice,
 * saved, and until they make one, ON, whatever the system's reduce-motion says (user, Oct 2026: "make that the default
 * re motion off please", after the wipeout's page wipe hid behind macOS Reduce Motion; earlier: "why the broadcast
 * transitions arent showing"). Everything in the game that moves for show asks here, not the system: the scripts
 * through reducedMotionQuery, the stylesheets through the `motion-reduced` class on <html> (their rules sit under
 * `:where(html.motion-reduced)` / `:where(html:not(.motion-reduced))`, not `@media (prefers-reduced-motion)`).
 */
export const MOTION_KEY='breakwater-versus-motion';
/** On <html> while MOTION is off. */
export const MOTION_REDUCED_CLASS='motion-reduced';
type Store=Pick<Storage,'getItem'>;
function localStore():Store|undefined{try{return typeof localStorage==='undefined'?undefined:localStorage;}catch{return undefined;}}
/** Whether to hold the show motion back: only when the player has turned MOTION off. */
export function motionReduced(storage:Store|undefined=localStore()){
 try{return storage?.getItem(MOTION_KEY)==='reduced';}catch{return false;}
}
/** Stands in for matchMedia('(prefers-reduced-motion: reduce)'), answering from the MOTION setting. (It changes only on
 * the menus' MOTION chips, and every page reads it fresh, so nothing listens for changes.) */
export const reducedMotionQuery:Pick<MediaQueryList,'matches'|'addEventListener'|'removeEventListener'>={
 get matches(){return motionReduced();},addEventListener(){},removeEventListener(){},
};
/** Put the MOTION setting on <html> for the stylesheets. */
export function syncMotionClass(){
 if(typeof document!=='undefined')document.documentElement.classList.toggle(MOTION_REDUCED_CLASS,motionReduced());
}
/** The MOTION chip: save the player's choice and apply it to the page. */
export function saveMotion(on:boolean){
 try{localStorage.setItem(MOTION_KEY,on?'full':'reduced');}catch{}
 syncMotionClass();
}
syncMotionClass();
