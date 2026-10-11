/** Tongue re-barrel: the tube behind the rider re-forms instead of closing.
 *
 * The idea comes from Kelly Slater's Pro Surfer (Treyarch, 2002), rebuilt for this wave rather than ported (the study:
 * BreakwaterOPUS/research/ksps-re/WAVE-MODEL.md §3). There a "Tongue" section remaps how far through its breaking cycle
 * each stretch of the wave is, so water that should already be whitewater pitches as barrel again. Here every column's
 * shape comes from how far behind the curl it is (wave.ts breakDistance), so a tongue remaps that distance. While the
 * curl peels through a tongue window, the tube doesn't close where it normally would. The pocket and the mouth stay as
 * they are, the foam ball is held back `extend` metres, and the corridor between them is stretched into a long tube:
 * - Ramp in: the water that had already collapsed behind the rider throws as barrel again.
 * - Hold: a long tube, with room to sit deeper than usual.
 * - Ramp out: the foam ball catches up from behind and the tube spits.
 * Everything that asks how far behind the curl a column is gets the remapped distance: the rendered surface, foam, tube
 * cover, wipeouts, floaters and spray. They all agree.
 *
 * `?tongue=always` in the URL gives every tongue stretch a tongue on every wave, and `?tongue=off` disables them. */
export const TONGUE={
 /** Extra open tube behind the rider at full strength (m): how far the foam ball is held back. */
 extend:14,
 /** The re-formed corridor starts this far before the tube's usual closure (m). The pocket, the mouth and the
  * first stretch of tube are left alone. */
 lead:5,
 /** Through the corridor the tube's phase advances at this share of the usual rate: a long stretch of the same open
  * tube. Above 0, so the remap never folds back on itself. */
 slack:.15,
 /** Metres the corridor eases in and out over (no crease where it starts or ends). */
 ease:4,
 /** Curl travel (m) over which the collapsed water re-throws (ramp in), and over which the foam ball catches up
  * and the tube spits (ramp out). */
 rampIn:16,rampOut:10,
 /** The spit as it collapses: plume strength (the barrel spit's usual is .6-1.4) and how long it blows (s). */
 spit:{strength:1.6,duration:1.5},
};
/** One tongue on a wave: where the curl is (wave-local x, m) when it starts re-forming and when it has closed again. */
export interface TongueWindow {start:number;end:number}
export type TongueMode='rolled'|'always'|'off';
const urlMode=():TongueMode=>{
 try{const v=typeof location==='undefined'?null:new URLSearchParams(location.search).get('tongue');return v==='always'||v==='off'?v:'rolled';}
 catch{return 'rolled';}
};
let mode:TongueMode=urlMode();
/** Testing and review: 'always' gives every tongue stretch a tongue on every wave, 'off' none, 'rolled' their chance. */
export const tongueMode=()=>mode;
export function setTongueMode(next:TongueMode){mode=next;}
const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** How fully a tongue is holding the tube open (0-1) with the curl at `peel`. */
export function tongueWeight(list:readonly TongueWindow[],peel:number){
 let w=0;
 for(const t of list){
  if(peel<=t.start||peel>=t.end)continue;
  w=Math.max(w,Math.min(smooth(t.start,t.start+TONGUE.rampIn,peel),1-smooth(t.end-TONGUE.rampOut,t.end,peel)));
 }
 return w;
}
// ∫ smoothstep from 0 to u (u in 0-1): how much of an ease has been crossed.
const eased=(u:number)=>u*u*u-u*u*u*u/2;
/** The distance behind the curl a column shows while a tongue holds the tube open (`w`, 0-1). `closure` is where the
 * tube normally starts to close (wave.ts barrelDimensions). In front of the re-formed corridor nothing changes. Through
 * it the distance climbs at only `slack` of its usual rate, eased in and out, so the open tube runs on. Past it,
 * everything is shifted `extend·w` back. */
export function tongueDistance(d:number,w:number,closure:number){
 const from=closure-TONGUE.lead;
 if(w<=0||d<=from)return d;
 const r=TONGUE.ease,give=1-TONGUE.slack,plateau=TONGUE.extend/give-r,to=from+plateau+2*r,x=d-from;
 const held=d>=to?plateau+r:x<r?r*eased(x/r):x<=plateau+r?r/2+x-r:plateau+r-r*eased((to-d)/r);
 return d-w*give*held;
}
/** The tube's spit as a tongue lets go: the same shape as crest-spray.ts barrelSpitEvent (strength 0 outside it),
 * timed from the curl reaching the ramp out, at the curl's speed (m/s). */
export function tongueSpit(list:readonly TongueWindow[],peel:number,speed:number){
 for(const t of list){
  const age=(peel-(t.end-TONGUE.rampOut))/Math.max(.5,speed);
  if(age>=0&&age<TONGUE.spit.duration)return {age,duration:TONGUE.spit.duration,strength:TONGUE.spit.strength};
 }
 return {age:0,duration:TONGUE.spit.duration,strength:0};
}
