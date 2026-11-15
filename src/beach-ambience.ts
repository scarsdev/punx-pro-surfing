import {startAllocatedSource,connectAllocatedSource,allocatedBuffer} from './audio-allocations';
import {createPraiseShuffle} from './surf-feedback-audio';
import {gameAudioOut} from './game-audio-tape';

export const BEACH_AMBIENCE=[
 {url:'/audio/beach/cruise-ship-horn.mp3',title:'Distant ship horn',gain:.65},
 {url:'/audio/beach/plane.mp3',title:'Passing plane',gain:.65},
 {url:'/audio/beach/seagull-1.mp3',title:'Seagull 1',gain:1},
 {url:'/audio/beach/seagull-2.mp3',title:'Seagull 2',gain:.65},
 {url:'/audio/beach/seagull-3.mp3',title:'Seagull 3',gain:.8},
 {url:'/audio/beach/coastal-ambience.mp3',title:'Coastal ambience',gain:1},
] as const;

/** Quiet stretches are deliberate. Sample a fresh gap after each sound ends,
 * rather than firing on a fixed interval or counting from its start. */
export function beachAmbienceGap(random:()=>number=Math.random){
 const band=random(),position=random();
 return band<.35?18+position*22:band<.75?60+position*65:140+position*40;
}
export interface BeachAmbienceMix {suspended:boolean;commentary:boolean;wipeout:boolean}

/** Page-level soundscape: ride restarts never reset it. One non-looping source,
 * one audio clock, and no timers that can pile up while a tab is hidden. */
export function createBeachAmbience(options:{seed?:number;random?:()=>number}={}){
 const random=options.random??Math.random;
 const choose=createPraiseShuffle(BEACH_AMBIENCE.length,options.seed??crypto.getRandomValues(new Uint32Array(1))[0]);
 let ctx:AudioContext|undefined,gain:GainNode|undefined,buffers:AudioBuffer[]=[];
 let source:AudioBufferSourceNode|undefined,clipGain:GainNode|undefined,loading:Promise<void>|undefined,transition:Promise<void>|undefined;
 let disposed=false,unlocked=false,blocked=false,muted=false,volume=.22,error='',starts=0,lastClip='';
 let nextAt:number|undefined,lastGap=0;
 let mix:BeachAmbienceMix={suspended:false,commentary:false,wipeout:false};
 const held=()=>mix.suspended||muted||volume===0;
 function mixVolume(){
  if(!ctx||!gain)return;
  const target=muted?0:volume*(mix.commentary?.3:mix.wipeout?.45:1);
  gain.gain.setTargetAtTime(target,ctx.currentTime,.12);
 }
 function syncContext(){
  if(!ctx||disposed||!unlocked||blocked||transition)return;
  const suspend=held();
  if(suspend?ctx.state!=='running':ctx.state==='running')return;
  transition=(suspend?ctx.suspend():ctx.resume()).catch(e=>{
   if(!disposed){blocked=true;error=String(e);}
  }).finally(()=>{transition=undefined;if(!disposed)syncContext();});
 }
 function playIfDue(){
  if(!ctx||!gain||disposed||held()||blocked||ctx.state!=='running'||source||buffers.length!==BEACH_AMBIENCE.length)return;
  if(nextAt===undefined||ctx.currentTime<nextAt)return;
  const index=choose(),voice=ctx.createBufferSource(),level=ctx.createGain();
  voice.buffer=buffers[index];voice.loop=false;level.gain.value=BEACH_AMBIENCE[index].gain;
  connectAllocatedSource(ctx!,voice,level);level.connect(gain);source=voice;clipGain=level;nextAt=undefined;
  voice.onended=()=>{
   voice.disconnect();level.disconnect();
   if(source!==voice||disposed)return;
   source=undefined;clipGain=undefined;lastGap=beachAmbienceGap(random);nextAt=ctx!.currentTime+lastGap;
  };
  startAllocatedSource(ctx!,voice);starts++;lastClip=BEACH_AMBIENCE[index].title;
 }
 function unlock(){
  if(disposed)return Promise.resolve();
  if(loading)return loading;
  loading=(async()=>{
   try{
    ctx??=new AudioContext();
    if(!gain){gain=ctx.createGain();gain.gain.value=muted?0:volume;gain.connect(gameAudioOut(ctx));}
    // Invoke resume in the gesture call stack, before any fetch or await.
    await ctx.resume();if(disposed)return;
    unlocked=true;blocked=false;error='';syncContext();
    if(buffers.length!==BEACH_AMBIENCE.length){
     const decoded=await Promise.all(BEACH_AMBIENCE.map(async clip=>{
      return allocatedBuffer(ctx!,clip.url);
     }));
     if(disposed)return;buffers=decoded;
    }
    // Brief first wait makes the new soundscape apparent, then full random gaps.
    if(nextAt===undefined&&!source){lastGap=8+random()*10;nextAt=ctx.currentTime+lastGap;}
    mixVolume();syncContext();
   }catch(e){if(!disposed){blocked=true;error=e instanceof Error?e.message:String(e);}}
  })().finally(()=>{loading=undefined;});
  return loading;
 }
 return {
  unlock,
  update(value:BeachAmbienceMix){if(disposed)return;mix=value;mixVolume();syncContext();playIfDue();},
  setMuted(value:boolean){muted=value;mixVolume();syncContext();},
  setVolume(value:number){volume=Number.isFinite(value)?Math.max(0,Math.min(1,value)):.22;mixVolume();syncContext();},
  get muted(){return muted;},get volume(){return volume;},
  get status(){return {ready:buffers.length===BEACH_AMBIENCE.length,unlocked,playing:!!source&&!held()&&ctx?.state==='running',
   starts,lastClip,lastGap,remaining:nextAt===undefined?null:Math.max(0,nextAt-(ctx?.currentTime??0)),
   suspended:held(),error,durations:buffers.map(b=>b.duration)};},
  dispose(){
   if(disposed)return;disposed=true;
   if(source){source.onended=null;source.stop();source.disconnect();source=undefined;}
   clipGain?.disconnect();gain?.disconnect();buffers=[];if(ctx)void ctx.close();
  },
 };
}
