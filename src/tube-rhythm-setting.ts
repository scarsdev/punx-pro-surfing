/** The pause menu's TUBE RHYTHM choice (tube-rhythm.ts): on by default; off, the tube is the plain ride it was. Saved.
 * `?tubeRhythm=on|off` overrides it for the session (dev films, tests), as does the dev hook. */
const KEY='breakwater-tube-rhythm';
let override:boolean|undefined;
function stored(){try{return localStorage.getItem(KEY)!=='off';}catch{return true;}}
let on=typeof localStorage==='undefined'?true:stored();
export const tubeRhythmSetting={
 get on(){return override??on;},
 set(value:boolean){on=value;override=undefined;try{localStorage.setItem(KEY,value?'on':'off');}catch{/* private mode: this session only */}},
 /** For this session only, not saved (undefined: back to the saved choice). */
 override(value:boolean|undefined){override=value;},
};
