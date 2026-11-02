import type {BreakId} from './break-profile';

/** A beach break's sandbanks, new under every wave: a fun park to surf (Duranbah, user, Nov 2026: it "feels too much
 * like a point break when its a beachbreak": "more closeout sections and unique wedging sections"; then "make it a fun
 * park for surfing nothing boring - wedges, deep slow spots, fast hollow, closeouts, barrels, get creative with dbah").
 * Each wave rolls its own run of features down the line from just past the takeoff, no two alike in a row, packed close
 * with only a few metres of plain wave between them, so a ride is always reading the next one:
 * - a wedge: a side wave, or the backwash off the Tweed River wall, stacks into the wave and a lumpy peak pops up out
 *   of nowhere ahead of the curl, steep and thick, throwing both ways (line-sections.ts `wedge`): hit its peak, float
 *   it, boost off it or pull in behind it;
 * - a closeout section: a bank lined up with the swell shuts down ahead of the curl all at once (line-sections.ts
 *   `section`): hit it, float it or boost;
 * - a sandbank barrel: a hollow bank peaking ahead, its barrel running down it (line-sections.ts `backdoor`): drive
 *   under its lip from behind the peak;
 * - a deep gutter: the bank drops into a hole and the wave backs off there, slow, smaller and fat, until the next bank
 *   stands it up again (break-profile.ts waveMoods `gutter`): pump, cut back, wait for it;
 * - a fast hollow bank: the peel races and the lip throws long and hollow (waveMoods `hollow`): pull in and drive.
 * And most waves end in a closeout well before the end of the old long wall (break-profile.ts CLOSEOUTS): short,
 * shifty rides. Without a variant (tests, tools, demo rides) none of it: the wave as authored. */
export type ParkKind='wedge'|'closeout'|'barrel'|'gutter'|'hollow';
export interface ParkFeature {kind:ParkKind;
 /** Its stretch of the ride (break progress). */
 start:number;end:number}
type Range=readonly [number,number];
export const BEACH_PARK={
 breaks:['duranbah'] as readonly BreakId[],
 /** Where its features may lie (break progress): from just past the takeoff to the end. */
 window:[.07,.97] as Range,
 /** How often each comes up against the others (never the same twice in a row). */
 weights:{wedge:3.2,closeout:2.4,barrel:1.4,gutter:1.2,hollow:1.3} as Record<ParkKind,number>,
 /** Each one's length along the line (m), and the plain wave left between two (m). */
 length:{wedge:[16,24],closeout:[20,30],barrel:[26,36],gutter:[20,32],hollow:[24,36]} as Record<ParkKind,Range>,
 gap:[3,10] as Range,
 /** A deep gutter: the peel's pace (x the wave's own, before the surges' soft bounds), the wave's size there, and the
  * metres its edges ease over (a mound, never a step: break-pacing.ts NATURAL). */
 gutter:{pace:.55,height:.8,edge:16},
 /** A fast hollow bank: its pace, the hollow and steepness it adds, its lip's throw (x), and its edges (m). */
 hollow:{pace:1.45,hollow:.25,steepness:.12,projection:1.2,edge:10},
};
export const isBeachPark=(id:BreakId)=>BEACH_PARK.breaks.includes(id);
function random(seed:number){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
const cache=new Map<string,readonly ParkFeature[]>();
/** This wave's features down the line, in order (none without a variant, or at a break that isn't a park). `length`:
 * the ride's (m), its progress 0-1. */
export function beachPark(id:BreakId,seed:number,variant:number,length:number):readonly ParkFeature[]{
 if(!variant||!isBeachPark(id)||!(length>0))return [];
 const key=`${id}|${seed}|${variant}|${length}`,hit=cache.get(key);if(hit)return hit;
 const rng=random((seed*2654435761+variant*40503+id.length*977)>>>0),r=(range:Range)=>range[0]+rng()*(range[1]-range[0]);
 const out:ParkFeature[]=[],[w0,w1]=BEACH_PARK.window,kinds=Object.keys(BEACH_PARK.weights) as ParkKind[];
 let at=w0*length+r([0,BEACH_PARK.gap[1]]),last:ParkKind|undefined;
 for(;;){
  const pool=kinds.filter(k=>k!==last),total=pool.reduce((a,k)=>a+BEACH_PARK.weights[k],0);
  let pick=rng()*total,kind=pool[pool.length-1];for(const k of pool){pick-=BEACH_PARK.weights[k];if(pick<=0){kind=k;break;}}
  const len=r(BEACH_PARK.length[kind]);if(at+len>w1*length)break;
  out.push({kind,start:at/length,end:(at+len)/length});
  at+=len+r(BEACH_PARK.gap);last=kind;
 }
 if(cache.size>64)cache.clear();cache.set(key,out);return out;
}
