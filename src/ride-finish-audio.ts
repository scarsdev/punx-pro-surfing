import {createConfiguredScreenMusic} from './screen-music';
import {createScoreAnnouncer} from './score-announcer';
import {startAllocatedSource,connectAllocatedSource,allocatedBuffer,readAudioAssignments,clipUrl,audioLibraryReady,audioEventLevel,onAudioLevelsChanged} from './audio-allocations';
import type {HeatSnapshot} from './surf-heat';
import {gameAudioOut} from './game-audio-tape';

export const FINISH_CROWD_SOUNDS=[
 '/audio/results/crowd-subtle.mp3','/audio/results/crowd-beach-1.mp3',
 '/audio/results/crowd-beach-2.mp3','/audio/results/crowd-linger.mp3',
 '/audio/results/crowd-medium.mp3','/audio/results/crowd-small.mp3',
] as const;
export const FINISH_SOUNDS={
 judge:{url:'/audio/results/judge-score.mp3',gain:.68},
 panel:{url:'/audio/results/panel-enter.mp3',gain:.6},
 crash:{url:'/audio/results/beach-crash.mp3',gain:.38},
 loop:{url:'/audio/results/beach-loop.mp3',gain:.3},
 crowd:{url:FINISH_CROWD_SOUNDS[0],gain:.18},
 win:{url:'/audio/results/heat-win.mp3',gain:.28},
 lose:{url:'/audio/results/heat-lose.mp3',gain:.68},
 island:{url:'/audio/results/island-arrival.mp3',gain:.62},
} as const;
type Sound=keyof typeof FINISH_SOUNDS;
type Outcome='win'|'lose';
export interface FinishAudioView {session:object|null;stage:'off'|'judges'|'results';revealed:number;outcome?:Outcome;worldTour?:boolean;score?:number;confirmed?:boolean}
export interface RideFinishAudioOptions {resultsIslandUrls?:readonly string[]}
const off:FinishAudioView={session:null,stage:'off',revealed:0};
const kinds=Object.keys(FINISH_SOUNDS) as Sound[];
const ambience:Sound[]=['loop','crash','crowd','island'];
const beds:Sound[]=['loop','island'];
// Keep the island music at its own level while outcome cues duck beach ambience.
const duckedAmbience:Sound[]=['loop','crash','crowd'];
const defaultIslandPool=[FINISH_SOUNDS.island.url];

/** The heat's displayed ranking is authoritative, including shared first place. */
export function finishHeatOutcome(heat:Pick<HeatSnapshot,'complete'|'standings'>|undefined,preview=false):Outcome|undefined{
 if(!heat?.complete||preview)return;
 const player=heat.standings.find(e=>!e.computer);if(!player)return;
 return player.rank===1?'win':'lose';
}

/** One crowd selection per visit; outcome stingers wait for the final judge reveal. */
export function createRideFinishAudio(random:()=>number=Math.random,options:RideFinishAudioOptions={}){
 const screenMusic=Object.fromEntries(['judges','results','winner','loser'].map(id=>[id,createConfiguredScreenMusic('screen:'+id,.62)]));
 let activeScreenMusic:ReturnType<typeof createConfiguredScreenMusic>;
 const resultsIslandUrls=options.resultsIslandUrls?.length?[...options.resultsIslandUrls]:[FINISH_SOUNDS.island.url];
 const urls=[...new Set([...kinds.map(k=>FINISH_SOUNDS[k].url),...FINISH_CROWD_SOUNDS,...resultsIslandUrls])];
 let ctx:AudioContext|undefined,master:GainNode|undefined,loading:Promise<void>|undefined;
 let disposed=false,hidden=false,muted=false,volume=.75,error='',blocked=false;
 let scoreGeneration=0,scorePreparing=false;
 let view:FinishAudioView=off,now=0,nextCrash=Infinity,duckUntil=0,outcomeHandled=false,lastCrowd=-1,lastResultsIsland=-1,activeIslandUrl:string=FINISH_SOUNDS.island.url;
 const announcer=createScoreAnnouncer({assignments:readAudioAssignments,resolve:clipUrl,ready:()=>audioLibraryReady,level:audioEventLevel,onLevelsChanged:onAudioLevelsChanged,random,audio:()=>ctx&&master?{context:ctx,destination:master}:undefined});
 function stopScoreVoice(){scoreGeneration++;scorePreparing=false;announcer.stop();}
 async function playScoreVoice(score:number){
  stopScoreVoice();
  if(disposed||hidden||muted||volume===0)return false;
  const token=scoreGeneration;scorePreparing=true;
  try{
   // Controller-driven play may not have produced a pointer/keyboard unlock.
   // Keep this score alive through resume/decode, but never through cancellation.
   if(ctx?.state!=='running')await unlock();
   if(token!==scoreGeneration||disposed||inaudible())return false;
   return await announcer.play(score);
  }finally{if(token===scoreGeneration)scorePreparing=false;}
 }
 const buffers=new Map<string,AudioBuffer>();
 const voices=new Map<Sound,{source:AudioBufferSourceNode;gain:GainNode;releasing:boolean}>();
 const pending=new Map<Sound,{until:number;session:object|null;stage:FinishAudioView['stage'];url:string}>();
 const scheduled=new Map<Sound,{at:number;session:object|null;url:string}>();
 const starts:Record<Sound,number>={judge:0,panel:0,crash:0,loop:0,crowd:0,win:0,lose:0,island:0};
 const between=(low:number,high:number)=>low+Math.max(0,Math.min(1,random()))*(high-low);
 function chooseResultsIsland(){
  const pool=view.worldTour&&view.stage==='results'?resultsIslandUrls:defaultIslandPool;
  const choices=pool.map((_,i)=>i).filter(i=>pool.length<2||i!==lastResultsIsland);
  const choice=choices[Math.min(choices.length-1,Math.floor(between(0,choices.length)))];
  lastResultsIsland=view.worldTour&&view.stage==='results'?choice:-1;activeIslandUrl=pool[choice]??FINISH_SOUNDS.island.url;
 }
 const inaudible=()=>hidden||muted||volume===0||blocked;
 const level=(kind:Sound)=>FINISH_SOUNDS[kind].gain*(now<duckUntil&&duckedAmbience.includes(kind)?.36:1);
 function stop(kind:Sound,fade=0){
  const voice=voices.get(kind);if(!voice)return;
  if(fade&&ctx&&!voice.releasing){
   voice.releasing=true;const at=ctx.currentTime;
   voice.gain.gain.cancelScheduledValues(at);voice.gain.gain.setValueAtTime(voice.gain.gain.value,at);voice.gain.gain.linearRampToValueAtTime(0,at+fade);voice.source.stop(at+fade+.02);return;
  }
  if(fade)return;
  voice.source.onended=null;voice.source.stop();voice.source.disconnect();voice.gain.disconnect();voices.delete(kind);
 }
 function mixAmbience(){
  if(!ctx)return;
  for(const kind of duckedAmbience){const voice=voices.get(kind);if(!voice||voice.releasing)continue;
   const at=ctx.currentTime,param=voice.gain.gain;param.cancelScheduledValues(at);param.setValueAtTime(param.value,at);param.linearRampToValueAtTime(level(kind),at+.22);
  }
 }
 function cue(kind:Sound,allowPending=false,url:string=FINISH_SOUNDS[kind].url){
  if(disposed||inaudible()||view.stage==='off'||kind==='island'&&activeScreenMusic||(kind==='win'||kind==='lose')&&screenMusic[kind==='win'?'winner':'loser'])return false;
  const buffer=buffers.get(url);
  if(!ctx||!master||ctx.state!=='running'||!buffer){
   // A fresh visible event may wait briefly for its gesture/decode, never indefinitely.
   if(allowPending&&loading)pending.set(kind,{until:now+.35,session:view.session,stage:view.stage,url});
   return false;
  }
  if(kind==='win'||kind==='lose'){duckUntil=Math.max(duckUntil,now+buffer.duration);mixAmbience();}
  stop(kind);const source=ctx.createBufferSource(),gain=ctx.createGain();
  source.buffer=buffer;source.loop=beds.includes(kind);const at=ctx.currentTime,target=level(kind);
  gain.gain.setValueAtTime(ambience.includes(kind)?0:target,at);
  if(ambience.includes(kind))gain.gain.linearRampToValueAtTime(target,at+(kind==='loop'?.85:kind==='island'?.35:.18));
  connectAllocatedSource(ctx!,source,gain);gain.connect(master);const voice={source,gain,releasing:false};voices.set(kind,voice);
  source.onended=()=>{source.disconnect();gain.disconnect();if(voices.get(kind)===voice)voices.delete(kind);};
  startAllocatedSource(ctx!,source);starts[kind]++;return true;
 }
 function schedule(kind:Sound,at:number,url:string=FINISH_SOUNDS[kind].url){if(!inaudible())scheduled.set(kind,{at,session:view.session,url});}
 function tick(time:number){
  now=time;if(disposed)return;activeScreenMusic?.update(true,hidden);
  if(duckUntil&&now>=duckUntil){duckUntil=0;mixAmbience();}
  for(const [kind,event] of scheduled){
   if(event.session!==view.session||view.stage==='off'||inaudible()||now>event.at+.5&&!(scorePreparing||announcer.busy)){scheduled.delete(kind);continue;}
   if((kind==='win'||kind==='lose')&&(scorePreparing||announcer.busy)){event.at=now+.2;continue;}
   if(now<event.at)continue;
   scheduled.delete(kind);cue(kind,true,event.url);
  }
  for(const [kind,event] of pending){
   if(now>event.until||event.session!==view.session||event.stage!==view.stage||inaudible()||view.stage==='off'){pending.delete(kind);continue;}
   if(cue(kind,false,event.url))pending.delete(kind);
  }
  if(view.stage==='off'||inaudible())return;
  // Both beds continue beneath the result voice; only navigation stops them.
  for(const kind of beds){const voice=voices.get(kind);if(!voice||voice.releasing)cue(kind,true,kind==='island'?activeIslandUrl:FINISH_SOUNDS[kind].url);}
  if(now>=nextCrash&&now>=duckUntil&&!voices.has('crash')&&cue('crash'))nextCrash=now+(buffers.get(FINISH_SOUNDS.crash.url)?.duration??4)+between(9,24);
 }
 function setView(next:FinishAudioView,time:number){
  const previous=view;view=next;now=time;
  const outcome=next.stage==='results'&&next.revealed===5?next.outcome:undefined;
  const nextMusic=next.stage==='off'?undefined:next.stage==='judges'?screenMusic.judges:(outcome?screenMusic[outcome==='win'?'winner':'loser']:undefined)??screenMusic.results;
  if(nextMusic!==activeScreenMusic){activeScreenMusic?.reset();activeScreenMusic=nextMusic;if(activeScreenMusic){stop('island');activeScreenMusic.update(true,hidden);void activeScreenMusic.unlock();}}
  const newSession=previous.session!==next.session;
  if(next.stage==='off'){
   if(previous.stage!=='off')stopScoreVoice();
   if(previous.stage!=='off'){pending.clear();scheduled.clear();ambience.forEach(k=>stop(k,.6));(['judge','panel','win','lose'] as Sound[]).forEach(k=>stop(k,.15));}
   nextCrash=Infinity;return;
  }
  if(previous.stage==='off'||newSession){
   stopScoreVoice();
   pending.clear();scheduled.clear();kinds.forEach(k=>stop(k));duckUntil=0;outcomeHandled=false;activeIslandUrl=FINISH_SOUNDS.island.url;lastResultsIsland=-1;
   if(next.stage==='results')chooseResultsIsland();
   nextCrash=now+between(4,9);cue('panel',true);cue('island',true);
   // Random choice without repeating the previous crowd recording back-to-back.
   const choices=FINISH_CROWD_SOUNDS.map((_,i)=>i).filter(i=>i!==lastCrowd);
   lastCrowd=choices[Math.min(choices.length-1,Math.floor(between(0,choices.length)))];
   schedule('crowd',now+.55,FINISH_CROWD_SOUNDS[lastCrowd]);
  }else if(next.stage!==previous.stage){
   if(next.stage==='results'){
    const previousIslandUrl=activeIslandUrl;chooseResultsIsland();
    if(activeIslandUrl!==previousIslandUrl){stop('island');cue('island',true,activeIslandUrl);}
   }
   cue('panel',true);
  }
  if(!newSession&&previous.stage!=='off'&&!previous.confirmed&&next.confirmed&&next.score!==undefined&&!inaudible())void playScoreVoice(next.score);
  // A directly opened completed report must not fire five historical score clicks.
  if(!newSession&&next.revealed>previous.revealed)cue('judge',true);
  if(next.stage==='results'&&next.revealed===5&&next.outcome&&!outcomeHandled){
   outcomeHandled=true;schedule(next.outcome,now+.75);
  }
  tick(now);
 }
 async function unlock(){
  if(disposed)return;await activeScreenMusic?.unlock();if(loading)return loading;
  loading=(async()=>{
   try{
    ctx??=new AudioContext();if(!master){master=ctx.createGain();master.gain.value=muted?0:volume;master.connect(gameAudioOut(ctx));}
    blocked=false;error='';if(!hidden)await ctx.resume();
    const results=await Promise.allSettled(urls.filter(url=>!buffers.has(url)).map(async url=>{
     return [url,await allocatedBuffer(ctx!,url)] as const;
    }));
    if(disposed)return;
    for(const result of results){if(result.status==='fulfilled')buffers.set(...result.value);else error=String(result.reason);}
    if(hidden)await ctx.suspend();
   }catch(e){if(!disposed){blocked=true;error=String(e);}}
  })().finally(()=>{loading=undefined;});return loading;
 }
 function cancelOneShots(){stopScoreVoice();pending.clear();scheduled.clear();duckUntil=0;}
 function setHidden(value:boolean){
  if(hidden===value||disposed)return;hidden=value;activeScreenMusic?.update(true,hidden);cancelOneShots();
  if(hidden){kinds.forEach(k=>stop(k));if(ctx?.state==='running')void ctx.suspend();}
  else{nextCrash=now+between(4,9);if(ctx&&!blocked)void ctx.resume().catch(e=>{blocked=true;error=String(e);});}
 }
 return {unlock,setView,tick,setHidden,
  // The same recorded judge can read a wave result while gameplay continues, without starting ceremony music.
  playWaveScore(score:number){return view.stage==='off'?playScoreVoice(score):Promise.resolve(false);},
  stopWaveScore(){if(view.stage==='off')stopScoreVoice();},
  setMuted(value:boolean){muted=value;Object.values(screenMusic).forEach(m=>m?.setMuted(value));cancelOneShots();if(master)master.gain.value=muted?0:volume;if(muted)kinds.forEach(k=>stop(k));else nextCrash=now+between(4,9);},
  setVolume(value:number){volume=Number.isFinite(value)?Math.max(0,Math.min(1,value)):.75;Object.values(screenMusic).forEach(m=>m?.setVolume(volume*.62));if(master)master.gain.value=muted?0:volume;if(volume===0){cancelOneShots();kinds.forEach(k=>stop(k));}},
  get muted(){return muted;},get volume(){return volume;},
  get status(){return {ready:buffers.size===urls.length,unlocked:ctx?.state==='running',error:activeScreenMusic?.status.error||error,scoreVoice:{playing:scorePreparing||announcer.busy,error:announcer.error||((!ctx||ctx.state!=='running')&&scorePreparing?'Waiting for audio to unlock. Click or press a key.':'')},starts:{...starts},playing:[...voices.keys(),...(activeScreenMusic?.status.playing?['playlist']:[])],stage:view.stage,hidden,muted,volume,crowdClip:lastCrowd<0?'':FINISH_CROWD_SOUNDS[lastCrowd],nextCrashIn:Number.isFinite(nextCrash)?Math.max(0,nextCrash-now):null};},
  dispose(){if(disposed)return;disposed=true;announcer.dispose();Object.values(screenMusic).forEach(m=>m?.dispose());cancelOneShots();kinds.forEach(k=>stop(k));buffers.clear();master?.disconnect();if(ctx)void ctx.close();},
 };
}
