import {startAllocatedSource,connectAllocatedSource,allocatedBuffer} from './audio-allocations';
import {gameAudioOut} from './game-audio-tape';
/** User-supplied entry cue (or an explicitly looping heartbeat). Sources never stack. Web Audio is
 * unlocked by a real page gesture; gamepad-only users have an enable button. */
export function createBarrelAudio(url:string,options:{loop?:boolean;volume?:number}={}){
 let volume=options.volume??.65;
 let ctx:AudioContext|undefined,gain:GainNode|undefined,buffer:AudioBuffer|undefined;
 let source:AudioBufferSourceNode|undefined,loading:Promise<void>|undefined;
 let inside=false,paused=false,played=false,muted=false,disposed=false,error='',starts=0,startOffset=0,sourceOffset=0,sourceStartedAt=0;
 function stop(){const old=source;source=undefined;if(old){old.onended=null;old.stop();old.disconnect();}}
 function sync(){
  if(!ctx||disposed)return;
  if(!inside){stop();played=false;return;}
  if(paused){if(ctx.state==='running')void ctx.suspend();return;}
  if(ctx.state!=='running')return;
  if(!buffer||played||muted||volume===0)return;
  source=ctx.createBufferSource();source.buffer=buffer;source.loop=options.loop??false;connectAllocatedSource(ctx!,source,gain!);
  sourceOffset=Math.max(0,Math.min(buffer.duration,startOffset));sourceStartedAt=ctx.currentTime;
  const active=source;source.onended=()=>{if(source===active){source=undefined;active.disconnect();}};
  const timing=startAllocatedSource(ctx!,source,0,sourceOffset);sourceStartedAt=timing.at;sourceOffset=timing.offset;startOffset=0;played=true;starts++;
 }
 async function unlock(){
  if(disposed)return;
  try{
   ctx??=new AudioContext();gain??=ctx.createGain();gain.gain.value=muted?0:volume;
   gain.disconnect();gain.connect(gameAudioOut(ctx));
   await ctx.resume();
   if(disposed)return;
   if(!buffer&&!loading)loading=(async()=>{
    const decoded=await allocatedBuffer(ctx!,url);
    if(!disposed)buffer=decoded;
   })().finally(()=>{loading=undefined;});
   await loading;error='';sync();
  }catch(e){error=e instanceof Error?e.message:String(e);}
 }
 return {
  unlock,
  update(nextInside:boolean,nextPaused:boolean){
   const resume=nextInside&&!nextPaused&&(paused||!inside);inside=nextInside;paused=nextPaused;
   if(resume&&ctx&&inside&&!disposed)void ctx.resume().then(sync).catch(e=>{error=String(e);});
   sync();
  },
  reset(){inside=false;paused=false;played=false;startOffset=0;sourceOffset=0;stop();},
  /** Begin the next one-shot at an already-heard offset when a screen route
   * changes. This keeps a confirm tail alive without freezing the selector. */
  startAt(seconds:number){if(disposed)return;startOffset=buffer?Math.max(0,Math.min(buffer.duration,Number(seconds)||0)):Math.max(0,Number(seconds)||0);played=false;stop();},
  setMuted(value:boolean){muted=value;if(gain)gain.gain.value=muted?0:volume;sync();},
  setVolume(value:number){volume=Number.isFinite(value)?Math.max(0,Math.min(1,value)):.65;if(gain)gain.gain.value=muted?0:volume;sync();},
  get muted(){return muted;},
  get volume(){return volume;},
  get status(){const position=source&&ctx?Math.min(buffer?.duration??0,sourceOffset+Math.max(0,ctx.currentTime-sourceStartedAt)):played?(buffer?.duration??0):startOffset;return {ready:!!buffer,unlocked:!!ctx&&ctx.state==='running',playing:!!source&&ctx?.state==='running'&&!muted&&volume>0,starts,error,duration:buffer?.duration??0,position,volume};},
  dispose(){if(disposed)return;disposed=true;stop();gain?.disconnect();if(ctx)void ctx.close();},
 };
}

/** A one-shot pool used for alternate intros and result stingers. A new
 * entry chooses one clip and drives only that clip, so variants never overlap
 * and repeated frame updates cannot stack sources. */
export function createBarrelVariantAudio(urls:readonly string[],options:{loop?:boolean;volume?:number;random?:()=>number}={}){
 if(!urls.length)throw new Error('Audio variant pool needs at least one URL');
 const clips=urls.map(url=>createBarrelAudio(url,{loop:options.loop,volume:options.volume}));
 const random=options.random??Math.random;
 let selected=0,lastSelected=-1,inside=false,disposed=false;
 function choose(){
  if(urls.length===1){selected=0;lastSelected=0;return;}
  const value=Number(random());
  let next=Number.isFinite(value)?Math.floor(Math.max(0,Math.min(.999999,value))*urls.length):0;
  if(next===lastSelected)next=(next+1)%urls.length;
  selected=next;lastSelected=next;
 }
 return {
  unlock:async()=>{if(disposed)return;await Promise.all(clips.map(clip=>clip.unlock()));},
  update(nextInside:boolean,nextPaused:boolean){
   if(disposed)return;
   if(nextInside&&!inside)choose();
   inside=nextInside;
   clips.forEach((clip,index)=>clip.update(nextInside&&index===selected,nextPaused));
  },
  reset(){inside=false;clips.forEach(clip=>clip.reset());},
  setMuted(value:boolean){clips.forEach(clip=>clip.setMuted(value));},
  get muted(){return clips[0].muted;},
  get status(){
   const statuses=clips.map(clip=>clip.status),current=statuses[selected];
   return {
    ready:statuses.every(status=>status.ready),
    unlocked:statuses.every(status=>status.unlocked),
    playing:current.playing,
    starts:statuses.reduce((sum,status)=>sum+status.starts,0),
    selectedUrl:urls[selected],
    durations:statuses.map(status=>status.duration),
    error:statuses.map(status=>status.error).filter(Boolean).join('; '),
   };
  },
  dispose(){if(disposed)return;disposed=true;clips.forEach(clip=>clip.dispose());},
 };
}
