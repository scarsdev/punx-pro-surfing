import {breakPosition,sampleBreak,type BreakProfile} from './break-profile';

/** A small set of authored drop-off choices along the active break. The
 * percentages are game-space positions on the same profile used by the wave,
 * not a second route or a predicted result. */
export type EntryZoneId='peak'|'runner'|'shoulder';
/** Fresh rides begin at the opening section; later dots remain explicit choices. */
export const DEFAULT_ENTRY_ZONE:EntryZoneId='peak';

export interface SurfEntryZone {
 id:EntryZoneId;
 label:string;
 shortLabel:string;
 progress:number;
 x:number;
 section:string;
 description:string;
 paddleU:number;
}

const ZONE_PROGRESS:Record<EntryZoneId,number>={peak:0,runner:.48,shoulder:.82};
/** A break's own drop-off spots where they differ. Teahupoʻo's shoulder is up the point of its West Bowl, where the
 * barrel bends round (crest-bend.ts): paddling into the turned face there, the wave was on the paddler at once. */
export const BREAK_ZONE_PROGRESS:Readonly<Partial<Record<string,Partial<Record<EntryZoneId,number>>>>>={teahupoo:{shoulder:.6}};
const ZONE_LABELS:Record<EntryZoneId,{label:string;shortLabel:string;description:string}>={
 peak:{label:'Peak / first bowl',shortLabel:'PEAK',description:'Earlier energy and more time to line up the drop.'},
 runner:{label:'Main runner',shortLabel:'RUNNER',description:'The balanced section: a longer wall with room to build speed.'},
 shoulder:{label:'Outside shoulder',shortLabel:'SHOULDER',description:'Later section: faster approach and less room to wait.'},
};

const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));

/** Return stable zone positions for a profile. A zone always lands inside the
 * profiled ride, even when a deep takeoff shifts the profile start offshore. */
export function entryZones(profile:BreakProfile):readonly SurfEntryZone[]{
 const start=clamp(Math.max(0,profile.start),0,.2);
 return (Object.keys(ZONE_PROGRESS) as EntryZoneId[]).map(id=>{
  const progress=clamp(start+(1-start)*(BREAK_ZONE_PROGRESS[profile.id]?.[id]??ZONE_PROGRESS[id]),0,1);
  const section=sampleBreak(profile,progress);
  const meta=ZONE_LABELS[id];
  return Object.freeze({
   id,label:meta.label,shortLabel:meta.shortLabel,progress,
   x:breakPosition(profile,progress),section:section.label,description:meta.description,
   // Start far enough offshore to give the player a real depth decision.
   paddleU:id==='shoulder'?.252:.258,
  });
 });
}

export function entryZone(profile:BreakProfile,id:EntryZoneId|undefined):SurfEntryZone{
 return entryZones(profile).find(zone=>zone.id===id)??entryZones(profile).find(zone=>zone.id===DEFAULT_ENTRY_ZONE)!;
}

/** Keep a selected zone valid when the user changes breaks. The choice persists
 * across retries; only an unavailable id falls back to the opening peak. */
export function validEntryZoneId(profile:BreakProfile,id:EntryZoneId|undefined):EntryZoneId{
 return entryZone(profile,id).id;
}
