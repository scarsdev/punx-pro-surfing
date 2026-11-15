import {startAllocatedSource,connectAllocatedSource,allocatedBuffers,eventForSource,nextVariationIndex} from './audio-allocations';
import {TUTORIAL_PASS_URLS,praiseTakes} from './sound-takes';
import {createBarrelAudio} from './barrel-audio';
import type {TrickScore} from './surf-scoring';
import {gameAudioOut} from './game-audio-tape';

type SurfAchievement=TrickScore['kind'];
export const TRICK_COMMENTARY_MIN_POINTS=1500;

// Pass 09 was not supplied. Wind is the identical user-supplied aerial asset.
export const SURF_PRAISE_URLS=TUTORIAL_PASS_URLS;
export const WAITING_AUDIO_URLS=['/audio/wipeout-birds.mp3','/audio/aerial-wind.mp3'] as const;

export function createWipeoutWaitingAudio(){
 const sounds=WAITING_AUDIO_URLS.map((url,i)=>createBarrelAudio(url,{loop:true,volume:i===0?.20:.16}));
 return {
  unlock:()=>Promise.all(sounds.map(s=>s.unlock())).then(()=>{}),
  update(waiting:boolean,suspended:boolean){sounds.forEach(s=>s.update(waiting,suspended));},
  reset(){sounds.forEach(s=>s.reset());},
  setMuted(value:boolean){sounds.forEach(s=>s.setMuted(value));},
  get muted(){return sounds[0].muted;},
  get status(){return {ready:sounds.every(s=>s.status.ready),unlocked:sounds.every(s=>s.status.unlocked),
   playing:sounds.some(s=>s.status.playing),starts:sounds.map(s=>s.status.starts),error:sounds.map(s=>s.status.error).filter(Boolean).join('; ')};},
  dispose(){sounds.forEach(s=>s.dispose());},
 };
}

/** Separate seeded audio shuffle: never consumes the foamball/gameplay RNG.
 * A bag plays every supplied clip once before reshuffling, with no seam repeat. */
export function createPraiseShuffle(count:number,seed=0x51a7){
 if(!Number.isInteger(count)||count<1)throw new Error('At least one praise clip is required');
 let bag:number[]=[],last=-1,state=seed>>>0;
 const random=()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
 return ()=>{
  if(!bag.length){
   bag=Array.from({length:count},(_,i)=>i);
   for(let i=count-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
   if(count>1&&bag[count-1]===last)[bag[0],bag[count-1]]=[bag[count-1],bag[0]];
  }
  last=bag.pop()!;return last;
 };
}

/** One voice at a time. Keep only the latest recent achievement while a line
 * is playing; pause freezes it, failure/restart/mute discard stale praise. */
export function createSurfPraiseAudio(urls:readonly string[]=SURF_PRAISE_URLS,seed=0x51a7){
 const choose=createPraiseShuffle(urls.length,seed),volume=.65;
 // Each line's takes (sound-takes.ts): its assigned variations, else the line and its built-in alternates.
 let ctx:AudioContext|undefined,gain:GainNode|undefined,buffers:AudioBuffer[][]=[];
 let loading:Promise<void>|undefined,source:AudioBufferSourceNode|undefined;
 let active=false,paused=false,muted=false,disposed=false,error='',starts=0,nextAt=0,lastClip='';
 let pending:{kind:SurfAchievement;at:number}|undefined,lastEvent:SurfAchievement|''='';
 function stop(){const old=source;source=undefined;if(old){old.onended=null;old.stop();old.disconnect();}pending=undefined;nextAt=0;}
 function sync(){
  if(!ctx||disposed)return;
  if(!active){stop();return;}
  if(paused){if(ctx.state==='running')void ctx.suspend();return;}
  if(pending&&ctx.currentTime-pending.at>2.5)pending=undefined;
  if(source||!pending||muted||buffers.length!==urls.length||ctx.state!=='running'||ctx.currentTime<nextAt)return;
  // A line from the shuffled set, then one of its takes, never the same take twice running.
  const index=choose(),takes=buffers[index],take=takes.length>1?nextVariationIndex(eventForSource(urls[index]),`praise:${takes.length}`,takes.length):0;
  const voice=ctx.createBufferSource();voice.buffer=takes[take];connectAllocatedSource(ctx!,voice,gain!);
  lastEvent=pending.kind;pending=undefined;lastClip=urls[index];source=voice;
  voice.onended=()=>{voice.disconnect();if(source===voice){source=undefined;sync();}};
  const at=ctx.currentTime;nextAt=at+takes[take].duration+.45;startAllocatedSource(ctx!,voice,at);starts++;
 }
 async function unlock(){
  if(disposed)return;
  try{
   ctx??=new AudioContext();
   if(!gain){gain=ctx.createGain();gain.gain.value=muted?0:volume;gain.connect(gameAudioOut(ctx));}
   await ctx.resume();if(disposed)return;
   if(buffers.length!==urls.length&&!loading)loading=Promise.all(urls.map(async url=>{
    return allocatedBuffers(ctx!,url,eventForSource(url),praiseTakes(url));
   })).then(result=>{if(!disposed)buffers=result;}).finally(()=>{loading=undefined;});
   await loading;error='';sync();
  }catch(e){if(!disposed)error=e instanceof Error?e.message:String(e);}
 }
 return {unlock,
  update(riding:boolean,suspended:boolean){
   const resume=riding&&!suspended&&(paused||!active);active=riding;paused=suspended;
   if(resume&&ctx&&!disposed)void ctx.resume().then(sync).catch(e=>{error=String(e);});sync();
  },
  cue(score:Pick<TrickScore,'kind'|'points'|'status'>){
   // Praise only a completed, banked move; provisional points and combo totals do not qualify.
   if(score.status!=='banked'||!Number.isFinite(score.points)||score.points<TRICK_COMMENTARY_MIN_POINTS)return false;
   // Never queue a compliment for later gesture unlock or a paused/dead ride.
   if(!ctx||disposed||!active||paused||muted||ctx.state!=='running'||buffers.length!==urls.length)return false;
   pending={kind:score.kind,at:ctx.currentTime};sync();return true;
  },
  reset(){active=false;paused=false;stop();},
  setMuted(value:boolean){muted=value;if(gain)gain.gain.value=value?0:volume;if(value)stop();},
  get muted(){return muted;},
  get status(){return {ready:buffers.length===urls.length,unlocked:ctx?.state==='running',playing:!!source&&ctx?.state==='running'&&!muted,
   starts,error,lastClip,lastEvent,queued:pending?.kind??'',durations:buffers.map(b=>b[0].duration)};},
  dispose(){if(disposed)return;disposed=true;stop();gain?.disconnect();if(ctx)void ctx.close();},
 };
}
