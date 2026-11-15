import type {Encounter,Species} from './wildlife';

/**
 * The encounters in a saved replay (the user, Oct 23 2026: the kayakers didn't show up in saved replays). Each replay
 * frame (session-replay.ts, its `world`) carries this wave's encounters as the view drew them that frame, so the replay
 * studio, its edits, its Fly camera and its exports put the kayakers, dinghies, jet skis, kooks and the animals back
 * where they were and as they were: paddling, sprayed and sinking, aired over, run down. JSON-safe and small. Clips
 * saved before carry none, and play without them.
 */
export interface EncounterFrame {
 id:number;species:Species;x:number;u:number;speed:number;
 /** Each member: [dx, du, phase], and a 1 after them once a bluebottle has stung. */members:number[][];
 warned?:true;done?:true;rewarded?:true;hit?:true;how?:'air'|'spray';
 /** The whale's (an orca's) seconds since it breached (none before). */breach?:number;
 /** The view's clock when it saw the warning and the end (wildlife-view.ts): the breaches', the sinking's timing. */warnedAt?:number;doneAt?:number;
 /** The loose ski's girls riding along with him (wildlife.ts RIDE_ALONG): her speed (m/s) and how far she's turned about. */along?:[number,number];
}
export interface WildlifeFrame {/** Which wave's encounters (a new list, a new number). */wave:number;/** The view's clock. */time:number;list:EncounterFrame[]}

const round=(v:number,places:number)=>{const k=10**places;return Math.round(v*k)/k;};
/** One encounter as drawn now (`warnedAt`/`doneAt`: the view's clock then, or -1). */
export function encounterFrame(e:Encounter,warnedAt:number,doneAt:number):EncounterFrame{
 const f:EncounterFrame={id:e.id,species:e.species,x:round(e.x,3),u:round(e.u,5),speed:e.speed,members:e.members.map(m=>m.stung?[round(m.dx,4),round(m.du,5),round(m.phase,5),1]:[round(m.dx,4),round(m.du,5),round(m.phase,5)])};
 if(e.warned)f.warned=true;if(e.done)f.done=true;if(e.rewarded)f.rewarded=true;if(e.hit)f.hit=true;if(e.how)f.how=e.how;
 if(e.breach>=0)f.breach=round(e.breach,3);if(warnedAt>=0)f.warnedAt=round(warnedAt,3);if(doneAt>=0)f.doneAt=round(doneAt,3);
 if(e.along?.rolling)f.along=[round(e.along.v,2),round(e.along.turn,3)];
 return f;
}
/** An encounter to draw a replay's with (its state comes from each frame: applyEncounterFrame). */
export function encounterFromFrame(f:EncounterFrame):Encounter{
 return {id:f.id,species:f.species,x:f.x,u:f.u,speed:f.speed,age:0,warned:false,dwell:0,done:false,rewarded:false,hit:false,breach:-1,
  members:f.members.map(([dx=0,du=0,phase=0])=>({dx,du,phase}))};
}
/** The encounter as it was between two frames (`b`: the same one a frame later, none at a cut): where it is eased
 * between them, what had happened to it as of the first. */
export function applyEncounterFrame(e:Encounter,a:EncounterFrame,b:EncounterFrame|undefined,mix:number){
 const k=b?mix:0,lerp=(x:number,y:number)=>x+(y-x)*k;
 e.x=lerp(a.x,b?.x??a.x);e.u=lerp(a.u,b?.u??a.u);
 e.warned=!!a.warned;e.done=!!a.done;e.rewarded=!!a.rewarded;e.hit=!!a.hit;e.how=a.how;
 e.breach=a.breach===undefined?-1:b?.breach!==undefined?lerp(a.breach,b.breach):a.breach;
 e.members.forEach((m,i)=>{const r=a.members[i];if(!r)return;m.dx=r[0];m.du=r[1];m.stung=r[3]===1;});
 e.along=a.along?{left:0,talking:false,rolling:true,v:lerp(a.along[0],b?.along?.[0]??a.along[0]),turn:lerp(a.along[1],b?.along?.[1]??a.along[1]),riderX:Number.NaN,riderV:0}:undefined;
}
/** A frame's encounters to draw, keyed so the view builds them again only when they change: by what they're built
 * from, their members' phases too (each roll's own: the model variant, a dinghy's heading), as the wave's number starts
 * again with each visit and an edit can cut between clips from different ones. */
export const wildlifeFrameKey=(f:WildlifeFrame)=>`${f.wave}:${f.list.map(e=>`${e.id}${e.species}${e.members.map(m=>m[2]).join('/')}`).join()}`;
/** A frame's `world.wildlife` as recorded, if it holds any (an old clip's, or another snapshot's: none). */
export function readWildlifeFrame(world:unknown):WildlifeFrame|undefined{
 const f=(world as {wildlife?:WildlifeFrame}|undefined)?.wildlife;
 return f&&Number.isFinite(f.time)&&Array.isArray(f.list)&&f.list.length?f:undefined;
}
