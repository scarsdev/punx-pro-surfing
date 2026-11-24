import {assignmentFor,audioEventLevel,audioLibraryReady,clipUrl,nextVariation} from './audio-allocations';
import {speechWindow} from './score-announcer';
import {NOMINATOR_LINES,nominatorCallEvent,type NominatorCall} from './nominator';
import {gameAudioOut} from './game-audio-tape';

const clipsOf=(id:string)=>{const a=assignmentFor(id);return !a?[]:a.clips?.length?a.clips:a.clip?[a.clip]:[];};
const audible=(id:string)=>clipsOf(id).length>0&&audioEventLevel(id)>0;
/** What a call says, in order: its own line; else the lead-in and its parts from the trick recordings ("Indy", "360"),
 * when every part has one; else the call sting. Empty: the banner alone. */
export function nominatorLine(call:NominatorCall,has:(id:string)=>boolean=audible):string[]{
 const own=nominatorCallEvent(call.id);if(has(own))return [own];
 const parts=call.parts.map(p=>p.find(has));
 if(parts.length&&parts.every(Boolean))return [...(has(NOMINATOR_LINES.leadIn)?[NOMINATOR_LINES.leadIn]:[]),...parts as string[]];
 return has(NOMINATOR_LINES.sting)?[NOMINATOR_LINES.sting]:[];
}

/** The Nominator's voice (nominator.ts). A call put together from several recordings is played as one line on Web
 * Audio, each clip trimmed of its silent edges as the score announcer does, so "Indy" runs straight into "360". The
 * recordings are loaded when the run starts, so a call is said the moment its banner comes up. */
export function createNominatorVoice(options:{level:()=>number}){
 let ctx:AudioContext|undefined,generation=0,disposed=false;
 const cache=new Map<string,Promise<AudioBuffer|undefined>>(),voices=new Set<{source:AudioBufferSourceNode;gain:GainNode;call:boolean}>();
 function context(){
  if(!ctx&&typeof AudioContext!=='undefined')ctx=new AudioContext();
  if(ctx?.state==='suspended')void ctx.resume().catch(()=>{});
  return ctx;
 }
 // (The page may start before a gesture: the context is resumed by the first key or click too.)
 const unlock=()=>{if(ctx?.state==='suspended')void ctx.resume().catch(()=>{});};
 if(typeof window!=='undefined'){window.addEventListener('keydown',unlock);window.addEventListener('pointerdown',unlock);}
 function load(clip:string){
  const url=clipUrl(clip);if(!url)return Promise.resolve(undefined);
  let buffer=cache.get(url);
  if(!buffer){const c=context();buffer=c?fetch(url).then(r=>r.ok?r.arrayBuffer():Promise.reject(Error(url))).then(b=>c.decodeAudioData(b)).catch(()=>undefined):Promise.resolve(undefined);cache.set(url,buffer);}
  return buffer;
 }
 function stopCalls(){generation++;for(const v of voices)if(v.call){try{v.source.stop();}catch{/* Ended. */}}}
 /** When the survived line ends (context time). The next call comes the moment one is made, so its voice waits for
  * this: "You survived" then "Do a Superman", not both at once (user's spoken lines, Nov 5). */
 let survivedEnds:Promise<number>|undefined;
 /** Plays the clips one after another, after `after` (a context time) if given; resolves to when they end. */
 async function play(ids:readonly string[],call:boolean,after?:Promise<number>):Promise<number>{
  if(call)stopCalls();
  const token=generation,master=options.level(),c=context();
  if(disposed||!c||!ids.length||master<=0)return 0;
  const clips=ids.map(id=>{const list=clipsOf(id);return list.length>1?nextVariation(id,list):list[0];});
  const [buffers,wait]=await Promise.all([Promise.all(clips.map(clip=>clip?load(clip):Promise.resolve(undefined))),after??0]);
  if(disposed||call&&token!==generation)return 0;
  let at=Math.max(c.currentTime+.02,wait?wait+.12:0);
  buffers.forEach((buffer,i)=>{
   if(!buffer)return;
   const source=c.createBufferSource(),gain=c.createGain(),voice={source,gain,call};
   source.buffer=buffer;gain.gain.value=audioEventLevel(ids[i])*master;source.connect(gain);gain.connect(gameAudioOut(c));voices.add(voice);
   source.onended=()=>{voices.delete(voice);source.disconnect();gain.disconnect();};
   const w=speechWindow(buffer);source.start(at,w.offset,w.duration);at+=w.duration+.03;
  });
  return at;
 }
 return {
  /** Load every recording these calls and the mode's lines could play. */
  preload(calls:readonly NominatorCall[]){
   void audioLibraryReady.then(()=>{
    const ids=new Set<string>([...Object.values(NOMINATOR_LINES),...calls.flatMap(c=>[nominatorCallEvent(c.id),...c.parts.flat()])]);
    for(const id of ids)for(const clip of clipsOf(id))void load(clip);
   });
  },
  /** Says the call (cutting off the one before), after the survived line if one is being said. */
  call(call:NominatorCall){void play(nominatorLine(call),true,survivedEnds);survivedEnds=undefined;},
  /** One of the mode's lines. The tick plays under the call being said; the survived line is said first and the next
   * call (it comes the moment one is made) after it; eliminated cuts the call off. */
  line(id:typeof NOMINATOR_LINES[keyof typeof NOMINATOR_LINES]){
   if(!audible(id))return;
   const ends=play([id],id!==NOMINATOR_LINES.tick&&id!==NOMINATOR_LINES.survived);
   if(id===NOMINATOR_LINES.survived)survivedEnds=ends;
  },
  stop(){stopCalls();},
  dispose(){disposed=true;stopCalls();if(typeof window!=='undefined'){window.removeEventListener('keydown',unlock);window.removeEventListener('pointerdown',unlock);}void ctx?.close().catch(()=>{});},
 };
}
export type NominatorVoice=ReturnType<typeof createNominatorVoice>;
