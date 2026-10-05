/** Nature mode: no music (and no commentary), just the ocean: wind, the wave
 * crashing, mist blowing past in the barrel and the odd gull overhead.
 * `?nature=1` / `?nature=0` overrides the remembered choice for one visit. */
export const NATURE_MODE_STORAGE='breakwater.natureMode';
type Store=Pick<Storage,'getItem'|'setItem'>|undefined;

export function readNatureMode(storage:Store,query:URLSearchParams){
 const requested=query.get('nature');
 if(requested==='1'||requested==='on')return true;
 if(requested==='0'||requested==='off')return false;
 try{return storage?.getItem(NATURE_MODE_STORAGE)==='on';}catch{return false;}
}
export function saveNatureMode(storage:Store,enabled:boolean){
 try{storage?.setItem(NATURE_MODE_STORAGE,enabled?'on':'off');}catch{/* Storage is optional. */}
}
