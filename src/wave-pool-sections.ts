import {LINE_SECTIONS,sectionClap,steadyPeelSection,type LineSection,type Shoal} from './line-sections';

/**
 * The wave pool's sections (the user, Nov 7 2026, sending a reel of PerfectSwell's Riyue Bay pool, "we need to replicate
 * this section for our wave pool"): a pool's wave breaks the same way every time, over the same spots in its floor, so
 * its sections stand at fixed places down the pool, on every wave. The pool's wave is the lab's own (no break profile):
 * it peels at a steady pace from x = 4 (wave.ts peelPosition), and wave-pool-stage.ts lays the pool along the pocket's
 * track, its top end wall where the wave comes off it WAVE_POOL_LEAD s before the peel starts.
 */
/** Seconds before the peel starts at which the wave comes off the top end wall (wave-pool-stage.ts lays the pool out by it). */
export const WAVE_POOL_LEAD=13;
/** Where the lab wave's peel starts (wave.ts peelPosition without a break: x = 4 + speed x peel time). */
const PEEL_ORIGIN=4;
/** The crest x (wave-local m) of the pocket when it is `metres` down the pool from its top end wall, for the wave's peel
 * `speed` and its travel toward shore `swell` (m/s). The pocket runs along the pool at their hypotenuse; at the start of
 * the peel (waveLifecycle: peel time = time - 40 / swell - 29 / speed, the surfer's entry at most 45 s in) it is the
 * top end's 4 m plus the shoreward run of the LEAD seconds before, down the pool. */
export function wavePoolCrestX(metres:number,speed:number,swell:number){
 const run=Math.hypot(speed,swell),start=40/swell+29/speed,entry=Math.min(45,start);
 return PEEL_ORIGIN+speed*((metres-4-WAVE_POOL_LEAD*swell*swell/run)/run+entry-start);
}
/** The reverse: metres down the pool from the top end wall where the pocket is at crest x. */
export function wavePoolMetres(x:number,speed:number,swell:number){
 const run=Math.hypot(speed,swell),start=40/swell+29/speed,entry=Math.min(45,start);
 return 4+WAVE_POOL_LEAD*swell*swell/run+run*((x-PEEL_ORIGIN)/speed-entry+start);
}
export interface WavePoolSection {
 kind:'clap';
 /** Metres down the pool from the top end wall to where its edge stands up (its peak). */
 at:number;
 /** How far out to sea its edge stands (m): the swell gets there `out / swell` s before the curl, so it pitches that far ahead. */
 out:number;
 /** Its ramp's length down the line (m), and its seaward face (m of depth per m out). */
 width:number;face:number;
 /** How much taller it stacks at its peak (share of the swell's height). */
 lift:number;
}
export const WAVE_POOL_SECTIONS={
 // The air section. The reel (Ryji Masuda, surfer_magazine, Oct 2025) and PerfectSwell's own film from 0:41 (Rob
 // Kelly): a clean, soft wall to set up on, a turn or two; then ahead a second peak stands up and pitches, throwing back
 // at the rider about two seconds before it meets the curl's lip; the two clap together and the water shoots straight
 // up, metres over the lip, and the rider boosts off the clap, lands in its whitewater beyond and rides on. Here it
 // stands about 20 s into the ride at the riding pace, after room for a few turns. (Its kind's ranges are LINE_SECTIONS.
 // kinds.clap; a pool's floor is the same under every wave, so its own values are fixed.)
 list:[{kind:'clap',at:240,out:16,width:9,face:.3,lift:.5}] as readonly WavePoolSection[],
};
const cache=new Map<string,readonly LineSection[]>();
/** The pool wave's sections down the line, in order, for its peel `speed` and travel toward shore `swell` (m/s): every
 * wave breaks on all of them. */
export function wavePoolLineSections(speed:number,swell:number):readonly LineSection[]{
 if(!(speed>0)||!(swell>0))return [];
 const key=`${speed}|${swell}`,hit=cache.get(key);if(hit)return hit;
 const list:LineSection[]=[];
 for(const f of WAVE_POOL_SECTIONS.list){
  const k=LINE_SECTIONS.kinds[f.kind],edge=wavePoolCrestX(f.at,speed,swell),ramp=f.width;
  // (As a break's fixed shoal, line-sections.ts breakShoals: its edge `out` m out, its ramp on out at the kind's rate.)
  const shoal:Shoal={kind:f.kind,fixed:true,x:edge+ramp,reach:f.out+ramp*k.ramp*swell/speed,width:ramp,edge:k.edge,lip:f.out,ramp,fall:k.fall,face:f.face};
  const sec=steadyPeelSection(shoal,speed,swell,f.lift,PEEL_ORIGIN);
  if(sec)list.push(sec);
 }
 list.sort((a,b)=>a.peak-b.peak);
 if(cache.size>32)cache.clear();
 cache.set(key,list);return list;
}
/** Where and when each of the pool wave's air sections claps (its arm thrown back meets the curl's lip): the column x,
 * the peel time it happens at (s), and the section. */
export function wavePoolClaps(speed:number,swell:number){
 return wavePoolLineSections(speed,swell).filter(o=>o.kind==='clap').map(section=>{const c=sectionClap(section);return {x:c.x,peelTime:(c.curl-PEEL_ORIGIN)/speed,section};});
}
