import {startAllocatedSource,connectAllocatedSource,allocatedBuffer} from './audio-allocations';
import {gameAudioOut} from './game-audio-tape';
export const AIR_LANDING_CROSSFADE_SECONDS=.45;
type AerialAudioFiles={launchUrl:string;windUrl:string};
type AirVoice={source:AudioBufferSourceNode;gain:GainNode;wind:boolean;stopAt:number};

/** Start cue and ride bed, with optional aerial one-shot / wind on the same
 * audio clock. Only wind is cut on touchdown; the launch cue finishes naturally. */
export function createRideAudio(startUrl:string,loopUrl:string,aerial?:AerialAudioFiles){
 let ctx:AudioContext|undefined,master:GainNode|undefined,bed:GainNode|undefined;
 let buffers:AudioBuffer[]=[],sources:AudioBufferSourceNode[]=[],loading:Promise<void>|undefined;
 let airVoices:AirVoice[]=[],airborne=false,airStarted=false,airStarts=0;
 let active=false,paused=false,started=false,muted=false,disposed=false,error='',starts=0;
 const urls=[startUrl,loopUrl,...(aerial?[aerial.launchUrl,aerial.windUrl]:[])];
 function ramp(param:AudioParam,value:number,seconds:number){
  const now=ctx!.currentTime;
  // Hold the interpolated value if another transition interrupts a fade.
  if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(now);
  else {const held=param.value;param.cancelScheduledValues(now);param.setValueAtTime(held,now);}
  param.linearRampToValueAtTime(value,now+seconds);
 }
 function stopAir(){
  for(const v of airVoices){v.source.onended=null;v.source.stop();v.source.disconnect();v.gain.disconnect();}
  airVoices=[];airStarted=false;
 }
 function stop(){
  for(const s of sources){s.onended=null;s.stop();s.disconnect();}sources=[];started=false;
  stopAir();
  if(aerial&&ctx&&bed){bed.gain.cancelScheduledValues(ctx.currentTime);bed.gain.setValueAtTime(.6,ctx.currentTime);}
 }
 function startAir(){
  stopAir();
  const at=ctx!.currentTime;
  for(const [i,wind] of [[2,false],[3,true]] as const){
   const source=ctx!.createBufferSource(),gain=ctx!.createGain();
   source.buffer=buffers[i];source.loop=wind;connectAllocatedSource(ctx!,source,gain);gain.connect(master!);
   gain.gain.setValueAtTime(wind?0:.85,at);
   if(wind)gain.gain.linearRampToValueAtTime(.65,at+.12);
   const voice:AirVoice={source,gain,wind,stopAt:Infinity};airVoices.push(voice);
   source.onended=()=>{airVoices=airVoices.filter(v=>v!==voice);source.disconnect();gain.disconnect();};
   startAllocatedSource(ctx!,source,at);
  }
  ramp(bed!.gain,.24,.12);airStarted=true;airStarts++;
 }
 function land(){
  const end=ctx!.currentTime+AIR_LANDING_CROSSFADE_SECONDS;
  for(const v of airVoices)if(v.wind&&v.stopAt===Infinity){
   ramp(v.gain.gain,0,AIR_LANDING_CROSSFADE_SECONDS);
   v.stopAt=end;v.source.stop(end+.02);
  }
  ramp(bed!.gain,.6,AIR_LANDING_CROSSFADE_SECONDS);airStarted=false;
 }
 function sync(){
  if(!ctx||disposed)return;
  if(!active){if(started||airVoices.length)stop();return;}
  if(paused){if(ctx.state==='running')void ctx.suspend();return;}
  if(buffers.length!==urls.length||ctx.state!=='running')return;
  if(!started){
   const at=ctx.currentTime;
   buffers.slice(0,2).forEach((buffer,i)=>{
    const source=ctx!.createBufferSource();source.buffer=buffer;source.loop=i===1;
    connectAllocatedSource(ctx!,source,i===1?bed!:master!);
    source.onended=()=>{sources=sources.filter(s=>s!==source);source.disconnect();};
    sources.push(source);startAllocatedSource(ctx!,source,at);
   });
   started=true;starts++;
  }
  if(aerial){if(airborne&&!airStarted)startAir();else if(!airborne&&airStarted)land();}
 }
 async function unlock(){
  if(disposed)return;
  try{
   ctx??=new AudioContext();
   if(!master){master=ctx.createGain();master.gain.value=muted?0:.8;master.connect(gameAudioOut(ctx));bed=ctx.createGain();bed.gain.value=.6;bed.connect(master);}
   await ctx.resume();
   if(disposed)return;
   if(buffers.length!==urls.length&&!loading)loading=Promise.all(urls.map(async url=>{
    return allocatedBuffer(ctx!,url);
   })).then(result=>{if(!disposed)buffers=result;}).finally(()=>{loading=undefined;});
   await loading;error='';sync();
  }catch(e){if(!disposed)error=e instanceof Error?e.message:String(e);}
 }
 return {unlock,
  replayAirborne(inAir:boolean,restart=false){
   if(!aerial||disposed||muted||!ctx||!master||buffers.length!==urls.length)return;
   if(restart){stopAir();airStarted=false;}
   airborne=inAir;active=true;paused=false;
   const transition=()=>{if(disposed||muted)return;sync();};
   if(ctx.state==='running')transition();else void ctx.resume().then(transition).catch(e=>{error=String(e);});
  },
  update(riding:boolean,suspended:boolean,inAir=false){
   const resume=riding&&!suspended&&(paused||!active);active=riding;paused=suspended;airborne=riding&&inAir;
   if(resume&&ctx&&!disposed)void ctx.resume().then(sync).catch(e=>{error=String(e);});
   sync();
  },
  reset(){active=false;paused=false;airborne=false;stop();},
  setMuted(value:boolean){muted=value;if(master)master.gain.value=muted?0:.8;},
  get muted(){return muted;},
  get status(){
   const audible=ctx?.state==='running'&&!muted,now=ctx?.currentTime??0;
   return {ready:buffers.length===urls.length,unlocked:ctx?.state==='running',playing:sources.length>0&&audible,looping:sources.some(s=>s.loop),starts,error,durations:buffers.map(b=>b.duration),
    airStarts,windPlaying:audible&&airVoices.some(v=>v.wind&&v.stopAt>now),windFading:airVoices.some(v=>v.wind&&v.stopAt>now&&v.stopAt!==Infinity),launchPlaying:audible&&airVoices.some(v=>!v.wind)};
  },
  dispose(){if(disposed)return;disposed=true;stop();bed?.disconnect();master?.disconnect();if(ctx)void ctx.close();},
 };
}
