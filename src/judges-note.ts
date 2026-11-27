import {MANEUVER_BANDS,type JudgedWave,type ManeuverClass} from './surf-wave-judging';
import type {SessionRecords} from './surf-session-records';
import type {TrickScore} from './surf-scoring';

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

/** What went wrong on the ride, from its moves (surf-scoring.ts `judged`): the wipeout and how many scoring moves came
 * before it, and the moves lost on the way (a trick not landed, a barrel he was clipped in). */
export interface RideFaults {fell:boolean;/** Scoring moves landed before the fall. */before:number;lost:string[]}
export function rideFaults(moves:readonly Pick<TrickScore,'name'|'status'|'lame'|'flowLost'|'kind'>[]):RideFaults{
 const fall=moves.findIndex(m=>m.status==='bailed'&&/^wipeout$/i.test(m.name));
 const scoring=(m:typeof moves[number])=>m.status==='banked'&&!m.lame&&!/bottom turn|^pump/i.test(m.name);
 return {fell:fall>=0,before:(fall>=0?moves.slice(0,fall):moves).filter(scoring).length,
  lost:moves.filter(m=>m.status==='bailed'&&!m.flowLost&&!/^wipeout$/i.test(m.name)).map(m=>m.name.replace(/^super air · /i,''))};
}
const lostText=(name:string)=>/barrel/i.test(name)?'You got clipped in the barrel. Come out clean to score it.':`You lost the ${name}. Land it or leave it out.`;

/** The one thing most worth telling him about the wave just surfed, said plainly (the user, Nov 27 2026: the notes were
 * "erroneous and not to the point enough. Like if user wipes out after a few moves say - you fell early try not wiping
 * out!"). What went wrong comes first, in the order it cost him: the fall, a lost move, repeats, small or sloppy surfing. */
export function judgesNote(judging:JudgedWave,ride?:RideFaults):JudgesNote{
 const c=judging.criteria,repeats=waveRepeats(judging)[0],moves=judging.moves??[],best=Math.max(0,...moves.map(m=>m.grade));
 if(ride?.fell)return {kind:'error',text:ride.before===0?'You fell before landing a move. Stay on your feet first.'
  :ride.before<=4?'You fell early. Try not wiping out!':'You wiped out. Finish on your feet to keep your marks.'};
 if(ride?.lost.length)return {kind:'error',text:ride.lost.length>1?`You lost ${ride.lost.length} moves. Land them or leave them out.`:lostText(ride.lost[0])};
 if(!ride&&judging.errors)return {kind:'error',text:`You lost ${judging.errors>1?`${judging.errors} moves`:'a move'}. Land them or leave them out.`};
 if(!c||!moves.length)return {kind:'empty',text:'No moves. Hit the lip or throw a turn to score.'};
 if(repeats&&repeats.count>=3)return {kind:'repeat',text:`${repeats.label} ${repeats.count} times. Same move over and over: mix it up.`};
 if(best<3.5)return {kind:'variety',text:'Only small moves. Go bigger: airs, barrels, hard hits at the lip.'};
 if((c.execution??1)<.75)return {kind:'execution',text:'Sloppy timing. Hit the gauge in the middle and land square.'};
 if(repeats)return {kind:'repeat',text:`${repeats.label} twice. Swap one for a different move.`};
 if(c.variety<.34)return {kind:'variety',text:'All one kind of move. Add an air, a barrel or a big turn.'};
 if(judging.score>=8)return {kind:'praise',text:'Excellent. Big moves, done clean, with range.'};
 return {kind:'praise',text:'Clean wave. Bigger, harder moves score higher.'};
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
