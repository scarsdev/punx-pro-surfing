/** Free Surf without scores (the user, Oct 2026: "Can we turn off scores for freesurf or have option in pause so its just
 * freesurfing no scores if thats what the user wants just wave after wave surfing"): a pause-menu choice, remembered.
 * Off, nothing on screen counts points or grades the surfing (body.scores-off: the score bug and its callouts, the
 * wave criteria, the combo chain, the flow meter, the hold gauges, the last three waves) and no wave score card comes up between waves;
 * the next wave just rolls in. The game keeps scoring underneath (records, followers), unseen. (Its CSS is imported by
 * main.ts, as the HUDs' are.) */
export const FREE_SURF_SCORES_STORAGE='breakwater.freeSurfScores';
export function readFreeSurfScores(storage:Pick<Storage,'getItem'>|undefined){
 try{return storage?.getItem(FREE_SURF_SCORES_STORAGE)!=='off';}catch{return true;}
}
export function saveFreeSurfScores(on:boolean,storage:Pick<Storage,'setItem'>|undefined){
 try{storage?.setItem(FREE_SURF_SCORES_STORAGE,on?'on':'off');}catch{/* private mode */}
}
/** Shows or hides every score readout on the page (free-surf-scores.css). */
export function applyFreeSurfScores(on:boolean,body:{classList:{toggle(name:string,force?:boolean):unknown}}=document.body){
 body.classList.toggle('scores-off',!on);
}
