import {MANEUVER_BANDS,type JudgedWave,type ManeuverClass} from './surf-wave-judging';
import type {SessionRecords} from './surf-session-records';

/**
 * What the wave criteria panel used to teach, kept without giving the score away (the user, Nov 26 2026: the live panel
 * "defeats the whole purpose and suspense of the judges scores"; then "keep these somewhere as they are helpful for
 * the user especially new users"):
 * - the judges' note: one line on why the wave scored what it did, shown once the scores are up (the heat's score
 *   board; in Free Surf, bottom centre as he paddles back out);
 * - REPEAT: a tag on a move in the tricks list when its kind has been done before on this wave;
 * - bests: called as they are beaten, and a line in the pause menu.
 * Notes thin out as the career climbs (noteShown) and a pause-menu switch turns them off.
 */
export type NoteKind='empty'|'error'|'repeat'|'execution'|'variety'|'praise';
export interface JudgesNote {kind:NoteKind;text:string}
/** Who is reading: a learner gets a note every wave; mid, no pats on the back; a pro, only when something went wrong. */
export type NoteLevel='learner'|'mid'|'pro';

/** A move is worth calling a repeat only when its kind is one the judges weigh (a band reaching this grade): pumps,
 * bottom turns and small carves are done over and over on any wave. Barrels are left out: never a thing to avoid. */
const REPEAT_CEILING=3;
const repeatable=(m:ManeuverClass)=>m!=='barrel'&&MANEUVER_BANDS[m].ceiling>=REPEAT_CEILING;
/** The kinds of move done more than once on this wave, and how many times, the most repeated first. */
export function waveRepeats(judging:JudgedWave):{maneuver:ManeuverClass;label:string;count:number;names:string[]}[]{
 const by=new Map<ManeuverClass,string[]>();
 for(const m of judging.moves??[])if(repeatable(m.maneuver))by.set(m.maneuver,[...(by.get(m.maneuver)??[]),m.name]);
 return [...by].filter(([,names])=>names.length>1).map(([maneuver,names])=>({maneuver,label:MANEUVER_BANDS[maneuver].label,count:names.length,names:[...new Set(names)]}))
  .sort((a,b)=>b.count-a.count);
}
/** The tricks list's REPEAT tags: each repeated move's name (as the list keys it) and how many of its kind are done. */
export function repeatTags(judging:JudgedWave){
 const tags=new Map<string,number>();
 for(const r of waveRepeats(judging))for(const name of r.names)tags.set(name.trim().toLocaleLowerCase().replace(/\s+/g,' '),r.count);
 return tags;
}

/** The one thing most worth telling him about the wave just surfed. */
export function judgesNote(judging:JudgedWave):JudgesNote{
 const c=judging.criteria,errors=judging.errors??0,repeats=waveRepeats(judging)[0];
 if(!c||!judging.moves?.length)return {kind:'empty',text:errors?'Nothing landed. A lost move scores nothing: finish one turn clean first.':'No moves banked. Link a turn off the top to get on the board.'};
 if(errors)return {kind:'error',text:`${errors} move${errors>1?'s':''} lost. Each one takes marks off and stops a wave reaching 9+.`};
 if(repeats&&repeats.count>=3)return {kind:'repeat',text:`${repeats.label} ×${repeats.count}. Repeats add next to nothing: show range.`};
 if((c.execution??1)<.75)return {kind:'execution',text:'Not clean. Hit the gauge dead centre, land square, commit at the lip.'};
 if(repeats)return {kind:'repeat',text:`${repeats.label} twice. The second adds little: try a different move.`};
 if(c.variety<.34)return {kind:'variety',text:'One kind of surfing. Mix rail turns, lip moves, airs and barrels.'};
 if(judging.score>=8)return {kind:'praise',text:'Excellent. Hard moves, done clean, with range.'};
 return {kind:'praise',text:'Clean wave. Harder moves on bigger sections earn 8+.'};
}
export function noteShown(note:JudgesNote,level:NoteLevel){
 return level==='learner'||(level==='mid'?note.kind!=='praise':note.kind==='empty'||note.kind==='error'||note.kind==='repeat');
}
/** A heat's circuit as a reader: the early circuits learn, the QS is told what cost marks, the tour only its mistakes.
 * Free Surf and one-off heats (no circuit) are practice: every note. */
export function noteLevel(circuit:string|undefined):NoteLevel{
 return circuit==='qs'?'mid':circuit==='ct'||circuit==='tour'?'pro':'learner';
}

export const JUDGES_NOTES_STORAGE='breakwater.judgesNotes';
export function readJudgesNotes(storage:Pick<Storage,'getItem'>|undefined){try{return storage?.getItem(JUDGES_NOTES_STORAGE)!=='off';}catch{return true;}}
export function saveJudgesNotes(on:boolean,storage:Pick<Storage,'setItem'>|undefined){try{storage?.setItem(JUDGES_NOTES_STORAGE,on?'on':'off');}catch{/* private mode */}}

const points=new Intl.NumberFormat('en-US');
/** The bests, as the pause menu's line. */
export function bestsLine(best:SessionRecords){
 return best.biggestAir||best.longestTube||best.highestWave?`Your bests (Free Surf) · Biggest air ${best.biggestAir.toFixed(1)} m · Longest tube ${best.longestTube.toFixed(1)} s · Best wave ${points.format(Math.round(best.highestWave))} pts`
  :'Your bests (Free Surf) · none yet: your biggest air, longest tube and best wave are kept here.';
}
/** A best just beaten, as a call on screen: never the first of its kind (nothing was beaten). */
export function bestCall(key:keyof SessionRecords,was:number,now:number):[string,string]|undefined{
 if(!(was>0)||!(now>was))return undefined;
 return key==='biggestAir'?['NEW BEST AIR',`${now.toFixed(1)} M · WAS ${was.toFixed(1)}`]
  :key==='longestTube'?['NEW BEST TUBE',`${now.toFixed(1)} S · WAS ${was.toFixed(1)}`]
  :['NEW BEST WAVE',`PAST ${points.format(Math.round(was))} PTS`];
}
