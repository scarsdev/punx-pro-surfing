import {createScoreAnnouncer} from './score-announcer';
import {createAssignedCues,readAudioAssignments,clipUrl,audioLibraryReady,audioEventLevel,onAudioLevelsChanged} from './audio-allocations';
import {REVEAL_CARD,revealCrowd} from './score-reveal-events';
import {gameAudioElement,gameAudioOut} from './game-audio-tape';

/**
 * The score reveal's sound (score-reveal.ts; the user, Nov 25 2026: "add crowd reactions for low scores, high scores etc
 * and we already have the announcer able to read out scores so link that also"). A tick as each judge's score comes up;
 * as the wave score lands, the crowd's reaction to it (one of four, by how good the score is) and the announcer reading
 * it out (score-announcer.ts: the same recordings as the finish scene's, silent until its numbers are assigned).
 * Each is an event in the audio library, so its clip can be swapped: until one is assigned, the built-in clip plays.
 */
export function createScoreRevealAudio(){
 const card=createAssignedCues(),crowd=createAssignedCues();
 let muted=false,context:AudioContext|undefined,out:AudioNode|undefined;const plain=new Set<HTMLAudioElement>();
 // The built-in clip, when the event has none assigned.
 const builtIn=(url:string,gain:number)=>{
  if(muted||typeof Audio==='undefined')return;
  const a=new Audio(url);a.volume=gain;gameAudioElement(a);plain.add(a);a.onended=()=>plain.delete(a);void a.play().catch(()=>plain.delete(a));
 };
 const announcer=createScoreAnnouncer({assignments:readAudioAssignments,resolve:clipUrl,ready:()=>audioLibraryReady,level:audioEventLevel,onLevelsChanged:onAudioLevelsChanged,
  audio:()=>context&&out?{context,destination:out}:undefined});
 async function announce(score:number){
  if(muted||typeof AudioContext==='undefined')return;
  try{
   context??=new AudioContext();out??=gameAudioOut(context);
   if(context.state!=='running')await context.resume();
   // (Silent, with its reason kept on the announcer, until the score's numbers are assigned in the audio library.)
   await announcer.play(score);
  }catch{/* No audio: the score is on screen. */}
 }
 return {
  setMuted(v:boolean){muted=v;card.setMuted(v);crowd.setMuted(v);if(v){announcer.stop();for(const a of plain)a.pause();plain.clear();}},
  /** A judge's score comes up. */
  card(){if(!card.play(REVEAL_CARD.id))builtIn(REVEAL_CARD.clip,REVEAL_CARD.gain);},
  /** The wave score lands: the crowd answers it and the announcer reads it. */
  score(score:number){const c=revealCrowd(score);if(!crowd.play(c.id))builtIn(c.clip,c.gain);void announce(score);},
  /** The reveal is left: the announcer stops mid-score; the crowd rings out. */
  stop(){announcer.stop();card.stop();},
  get announcerError(){return announcer.error;},
  dispose(){announcer.dispose();card.stop();crowd.stop();for(const a of plain)a.pause();plain.clear();void context?.close();},
 };
}
