import {PACING_EVENTS} from './break-pacing';
import {BREAK_CONFIG,CLOSEOUTS,breakPacingLayout,breakPosition,breakVariant,breakWaveQuality,closeoutSections,waveMoods,type BreakProfile} from './break-profile';
import type {SectionCall} from './section-call-events';
import type {DynamicRide} from './surf-dynamics';
import {waveLineSections,type WaveSettings} from './wave';
import {shoalExtent} from './line-sections';

/** When a section is called (section-call-events.ts): `lead` seconds of the rider's travel down the line
 * before they reach it, as the Super Air approach cue; never later than `late` s (a call that close no longer
 * helps the line: it's skipped); `gap` s at least between calls (a new call cuts the last one off). */
export const SECTION_CALL={lead:3,late:.6,gap:1.4};
export interface CalledSection {kind:SectionCall;start:number;end:number}
/** This wave's sections that formed at random, in order down the line (wave-space x): its pools' sections
 * (a giant double-up from its back door on), rolling whitewater, the barrels (one sucking up after the
 * whitewater is a reform), a closeout, the racing and fat sections of the breaks without pacing, and (given
 * the wave's settings) the sections down the line that break ahead of the curl, called from 20 m before their
 * peak. */
export function randomSections(p:BreakProfile,s?:WaveSettings):CalledSection[]{
 const out:CalledSection[]=[],at=(q:number)=>breakPosition(p,q),layout=breakPacingLayout(p),length=BREAK_CONFIG[p.id].length;
 // (A wave that won't barrel, wave-quality.ts, calls none of its barrels: their sections are open walls on it.)
 const quality=breakWaveQuality(p),tubes=quality!=='noBarrel';
 if(layout){
  for(const e of layout.events){if(!tubes&&(PACING_EVENTS[e.kind] as {cue?:string}).cue==='barrel')continue;const door=((PACING_EVENTS[e.kind] as {door?:{length:number}}).door?.length??0)/length;out.push({kind:e.kind,start:at(e.centre-e.half-door),end:at(e.centre+e.half)});}
  for(const c of layout.crumbles)out.push({kind:'crumble',start:at(c.centre-c.half),end:at(c.centre+c.half)});
  if(tubes)for(const o of layout.pulses)out.push({kind:o.shape?'reform':o.stretch.pulses?.call??'barrel',start:at(o.centre-o.half),end:at(o.centre+o.half)});
 }
 // (A shorebreak's dump ends every wave there: it isn't rolled.)
 // (And a close-outish wave's, wave-quality.ts.)
 if(CLOSEOUTS.breaks.includes(p.id)||quality==='closeout')for(const c of closeoutSections(p))out.push({kind:'closeout',start:at(c.start),end:at(c.end)});
 // (A beach park's deep gutter is called as a mushy section, its fast hollow bank as a speed section: beach-park.ts.)
 for(const m of waveMoods(p))if(tubes||m.kind!=='hollow')out.push({kind:m.kind==='gutter'?'mush':m.kind==='hollow'?'speed':m.kind,start:at(m.start),end:at(m.end)});
 if(s?.profile===p&&!s.secret)for(const o of waveLineSections(s))out.push({kind:o.kind==='backdoor'?'backdoorSection':o.kind==='wedge'?'wedge':o.kind==='ramp'?'ramp':'fastSection',start:o.peak-20,end:Math.max(o.peak-19,shoalExtent(o.shoal)[1])});
 return out.sort((a,b)=>a.start-b.start);
}
type Rider=Pick<DynamicRide,'x'|'velocityAlong'|'reason'>;
/** Calls each section of the wave once, in order, as the rider rides toward it. Observe once per simulation
 * step while riding; a new wave (or break) starts over. */
export function createSectionCaller(){
 let profile:BreakProfile|undefined,variant=NaN,sections:CalledSection[]=[],next=0,last=-Infinity;
 return {
  reset(){profile=undefined;variant=NaN;sections=[];next=0;last=-Infinity;},
  /** The section to call now, if any (`time` in seconds). */
  step(m:Rider,time:number,s:WaveSettings,enabled=true):SectionCall|null{
   if(!enabled||s.secret||!s.profile)return null;
   const v=breakVariant(s.profile);
   if(profile!==s.profile||variant!==v){profile=s.profile;variant=v;sections=randomSections(profile,s);next=0;}
   // Only travelling down the line (a cutback or stall waits).
   if(m.reason||!Number.isFinite(m.x)||!(m.velocityAlong>.5))return null;
   while(next<sections.length){
    const ahead=(sections[next].start-m.x)/m.velocityAlong;
    if(ahead<SECTION_CALL.late){next++;continue;}
    if(ahead>SECTION_CALL.lead||time-last<SECTION_CALL.gap)return null;
    last=time;return sections[next++].kind;
   }
   return null;
  },
 };
}
