import {INITIAL_BREAKS,isInitialBreak} from './initial-breaks';
import {BREAK_CONFIG,breakPosition,breakRecipe,breakPacingLayout,breakVariant,breakWaveQuality,newBreakSections,clamp,TEAHUPOO_FINISH,type BreakProfile} from './break-profile';
import {pacingOpportunities} from './break-pacing';

export interface BreakOpportunity {readonly kind:'barrel'|'air';readonly progress:number;readonly radius:number;readonly strength:number}
export interface BreakCue {kind:'barrel'|'air';weight:number}
const opportunities=new WeakMap<BreakProfile,{variant:number;list:readonly BreakOpportunity[]}>();
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

/** Opportunities belong to the reef/point, never to the player's position.
 * Seeded offsets vary the approach without shuffling the break's section order.
 * These are opportunities, not automatic launch/score triggers. Each wave
 * (break variant) has its own. */
export function breakOpportunities(p:BreakProfile):readonly BreakOpportunity[]{
 const variant=breakVariant(p),hit=opportunities.get(p);if(hit&&hit.variant===variant)return hit.list;
 // A wave that isn't a good one (wave-quality.ts): one that won't barrel opens no tube; a mushy one's barrels are weak.
 const quality=breakWaveQuality(p),list=rawOpportunities(p).flatMap(e=>e.kind!=='barrel'||quality==='clean'||quality==='closeout'?[e]:quality==='noBarrel'?[]:[Object.freeze({...e,strength:e.strength*MUSHY_CUE})]);
 const result=Object.freeze(list);opportunities.set(p,{variant,list:result});return result;
}
/** How strongly a mushy wave's barrel cues still draw the fold up (wave.ts cueFormation). */
export const MUSHY_CUE=.5;
function rawOpportunities(p:BreakProfile):readonly BreakOpportunity[]{
 const r=breakRecipe(p),shift=Math.sin(r.phase)*.012,pacing=breakPacingLayout(p);
 // Authored pacing (break-pacing.ts): its own cued stretches and scattered barrels.
 if(pacing)return pacingOpportunities(pacing,BREAK_CONFIG[p.id].length).map(e=>Object.freeze(e));
 const entries:BreakOpportunity[]=p.id==='cloudbreak'?[
  {kind:'air',progress:.43+shift,radius:8,strength:.8},
  {kind:'barrel',progress:.55+shift,radius:15,strength:1},
  ...(!r.singleTube?[{kind:'barrel' as const,progress:.72+shift,radius:12,strength:.85}]:[]),
  {kind:'air',progress:.96,radius:7,strength:1},
 ]:p.id==='jbay'?[
  {kind:'air',progress:.29+shift,radius:9,strength:.85},
  {kind:'air',progress:.59-shift,radius:7,strength:.75},
  {kind:'air',progress:.975,radius:8,strength:1},
 ]:[];
 if(isInitialBreak(p.id))for(const section of INITIAL_BREAKS[p.id].sections){if(section.cue)entries.push({kind:section.cue,progress:section.at,radius:section.cue==='barrel'?14:8,strength:.9});}
 const layout=newBreakSections(p);
 if(p.id==='snapper')entries.push(
  {kind:'barrel',progress:.025,radius:10,strength:1},
  ...layout.snapperTubes.map(progress=>({kind:'barrel' as const,progress,radius:10,strength:.8})),
  {kind:'air',progress:.49,radius:8,strength:.7},{kind:'air',progress:.87,radius:8,strength:.75});
 if(p.id==='hts')entries.push({kind:'barrel',progress:layout.htsDoubleUp,radius:15,strength:1},{kind:'barrel',progress:.62,radius:12,strength:.8});
 if(p.id==='desert-point'){
  entries.push({kind:'barrel',progress:.025,radius:10,strength:.8});
  for(const progress of layout.desertTurns){
   entries.push({kind:'barrel',progress:progress+.06,radius:10,strength:.8});
  }
  entries.push({kind:'barrel',progress:.9,radius:18,strength:1});
 }
 // One heavy slab and exactly one fixed, visible exit ramp.
 if(p.id==='teahupoo')entries.push({kind:'barrel',progress:.18,radius:20,strength:1},
  {kind:'air',progress:TEAHUPOO_FINISH.apex,radius:TEAHUPOO_FINISH.radius,strength:1});
 // J-Bay tube cues mark the SAME broad opening peaks used by sampleBreak.
 if(p.id==='jbay')for(let n=0;n<8;n++){
  const q=(Math.PI/2+2*Math.PI*n-r.phase)/34;
  if(q>=.46&&q<.92)entries.push({kind:'barrel',progress:q,radius:12,strength:.9});
 }
 if(p.id==='cloudbreak'&&r.takeoffTube)entries.unshift({kind:'barrel',progress:.045,radius:12,strength:.75});
 entries.sort((a,b)=>a.progress-b.progress);
 return entries.map(e=>Object.freeze(e));
}

export function breakCueAt(p:BreakProfile,x:number):BreakCue|undefined{
 let best:BreakCue|undefined;
 for(const e of breakOpportunities(p)){
  const d=Math.abs(x-breakPosition(p,e.progress))/e.radius;
  const weight=(1-smooth(0,1,d))*e.strength;
  if(weight>0&&(!best||weight>best.weight))best={kind:e.kind,weight};
 }
 return best;
}

/** Draw-up starts 38 m ahead of the peel and develops into the actual fold.
 * No abrupt spawn, billboard arrow, player-following wedge, or bonus thrust. */
export function cueFormation(cue:BreakCue|undefined,distance:number,breaking=1){
 return (cue?.weight??0)*smooth(-38,-5,distance)*(1-smooth(12,28,distance))*smooth(.65,1,breaking);
}
