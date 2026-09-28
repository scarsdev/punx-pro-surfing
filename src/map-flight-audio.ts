import {startAllocatedSource,connectAllocatedSource,allocatedBuffer} from './audio-allocations';
/** Pitch-preserving offline stretches of the supplied plane pass. Runtime rate
 * correction is only a few percent; the map animation owns the arrival time. */
export const MAP_FLIGHT_AUDIO_VARIANTS=[1440,1640,1840,2040,2240,2440,2640,2840,3000].map(ms=>({
 url:`/audio/arcade/map/plane-${ms}.wav`,duration:ms/1000,
}));

type Variant={url:string;duration:number};
type Options={
 volume?:number;
 now?:()=>number;
 createContext?:()=>AudioContext;
 loadBuffer?:(context:AudioContext,url:string)=>Promise<AudioBuffer>;
};

/** One flight at a time. Loading, redirects, mute and disposal invalidate old
 * requests so an engine can never start after its plane has already landed. */
export function createMapFlightAudio(variants:readonly Variant[]=MAP_FLIGHT_AUDIO_VARIANTS,options:Options={}){
 const now=options.now??(()=>performance.now());
 const volume=options.volume??.7;
 let context:AudioContext|undefined,loading:Promise<void>|undefined;
 let buffers:AudioBuffer[]=[];
 let voice:{source:AudioBufferSourceNode;gain:GainNode}|undefined;
 let request=0,muted=false,disposed=false,pending=false,starts=0,error='';
 let durationMs=0,rate=1,variantUrl='',remainingMs=0;

 function stop(){
  request++;pending=false;
  if(voice){const old=voice;voice=undefined;old.source.stop();old.source.disconnect();old.gain.disconnect();}
 }
 async function unlock(){
  if(disposed||muted)return;
  try{
   context??=(options.createContext??(()=>new AudioContext()))();
   const ctx=context;
   // Call resume before awaiting anything: Safari requires the user gesture.
   const resume=ctx.state==='running'?Promise.resolve():ctx.resume();
   if(!loading){
    loading=Promise.all(variants.map(v=>options.loadBuffer?options.loadBuffer(ctx,v.url):allocatedBuffer(ctx,v.url))).then(loaded=>{if(!disposed)buffers=loaded;}).catch(cause=>{loading=undefined;throw cause;});
   }
   await Promise.all([resume,loading]);error='';
  }catch(cause){if(!disposed)error=cause instanceof Error?cause.message:String(cause);}
 }
 async function play(flightDurationMs:number,startedAt=now()){
  stop();
  if(disposed||muted||!Number.isFinite(flightDurationMs)||flightDurationMs<=0)return;
  const token=request;durationMs=flightDurationMs;pending=true;
  await unlock();
  if(token!==request||disposed||muted)return;
  pending=false;
  const ctx=context;
  if(!ctx||ctx.state!=='running'||buffers.length!==variants.length||!buffers.length)return;
  const elapsed=Math.max(0,(now()-startedAt)/1000),duration=flightDurationMs/1000,remaining=duration-elapsed;
  if(remaining<=.04)return;
  const index=variants.reduce((best,v,i)=>Math.abs(v.duration-duration)<Math.abs(variants[best].duration-duration)?i:best,0);
  const buffer=buffers[index],source=ctx.createBufferSource(),gain=ctx.createGain();
  source.buffer=buffer;rate=buffer.duration/duration;source.playbackRate.value=rate;
  variantUrl=variants[index].url;remainingMs=remaining*1000;
  const at=ctx.currentTime,end=at+remaining,fade=Math.min(.08,remaining*.25);
  gain.gain.setValueAtTime(0,at);
  gain.gain.linearRampToValueAtTime(volume,at+Math.min(.02,remaining*.15));
  gain.gain.setValueAtTime(volume,end-fade);
  gain.gain.linearRampToValueAtTime(0,end);
  connectAllocatedSource(ctx!,source,gain);gain.connect(ctx.destination);
  const active={source,gain};voice=active;
  source.onended=()=>{if(voice===active)voice=undefined;source.disconnect();gain.disconnect();};
  // Skip any loading delay, preserving the same landing deadline as the icon.
  startAllocatedSource(ctx!,source,at,elapsed*rate);source.stop(end);starts++;
 }
 return {
  unlock,play,stop,
  setMuted(value:boolean){muted=value;if(value)stop();},
  get status(){return {ready:buffers.length===variants.length&&buffers.length>0,playing:!!voice,pending,muted,starts,durationMs,remainingMs,rate,variantUrl,error};},
  dispose(){if(disposed)return;stop();disposed=true;buffers=[];if(context)void context.close().catch(()=>{});},
 };
}
