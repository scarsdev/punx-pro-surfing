import {startAllocatedSource,connectAllocatedSource,allocatedBuffers,eventForSource,nextVariationIndex} from './audio-allocations';
import {gameAudioOut} from './game-audio-tape';
// Leave headroom for the three simultaneous impact layers.
const WIPEOUT_VOLUME=.55;
/** Layer user-supplied clips simultaneously on one audio clock at body/water impact. */
export function createWipeoutAudio(urls:readonly [string,...string[]]){
 // Each clip's takes: its recorded variations when it has several (audio-allocations.ts), one picked per wipeout.
 let ctx:AudioContext|undefined,gain:GainNode|undefined,buffers:AudioBuffer[][]=[];
 let sources:AudioBufferSourceNode[]=[],loading:Promise<void>|undefined;
 let hit=false,played=false,paused=false,muted=false,disposed=false,error='',starts=0;
 function stop(){for(const s of sources){s.onended=null;s.stop();s.disconnect();}sources=[];}
 function sync(){
  if(!ctx||disposed)return;
  if(!hit){stop();played=false;return;}
  if(paused){if(ctx.state==='running')void ctx.suspend();return;}
  if(played||buffers.length!==urls.length||ctx.state!=='running')return;
  const at=ctx.currentTime;
  for(const [i,takes] of buffers.entries()){
   const buffer=takes.length>1?takes[nextVariationIndex(eventForSource(urls[i]),'wipeout:'+takes.length,takes.length)]:takes[0];
   const source=ctx.createBufferSource();source.buffer=buffer;connectAllocatedSource(ctx!,source,gain!);
   source.onended=()=>{sources=sources.filter(s=>s!==source);source.disconnect();};
   sources.push(source);startAllocatedSource(ctx!,source,at);
  }
  played=true;starts++;
 }
 async function unlock(){
  if(disposed)return;
  try{
   ctx??=new AudioContext();
   if(!gain){gain=ctx.createGain();gain.gain.value=muted?0:WIPEOUT_VOLUME;gain.connect(gameAudioOut(ctx));}
   await ctx.resume();
   if(buffers.length!==urls.length&&!loading)loading=Promise.all(urls.map(async url=>{
    return allocatedBuffers(ctx!,url);
   })).then(result=>{buffers=result;}).finally(()=>{loading=undefined;});
   await loading;error='';sync();
  }catch(e){if(!disposed)error=e instanceof Error?e.message:String(e);}
 }
 return {unlock,
  update(impact:boolean,suspended:boolean){
   const resume=impact&&!suspended&&(paused||!hit);hit=impact;paused=suspended;
   if(resume&&ctx)void ctx.resume().then(sync).catch(e=>{error=String(e);});
   sync();
  },
  reset(){hit=false;played=false;paused=false;stop();},
  setMuted(value:boolean){muted=value;if(gain)gain.gain.value=muted?0:WIPEOUT_VOLUME;},
  get muted(){return muted;},
  get status(){return {ready:buffers.length===urls.length,unlocked:ctx?.state==='running',playing:sources.length>0&&ctx?.state==='running'&&!muted,starts,error,durations:buffers.map(b=>b[0].duration),takes:buffers.map(b=>b.length)};},
  dispose(){disposed=true;stop();gain?.disconnect();if(ctx)void ctx.close();},
 };
}
