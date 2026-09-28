import {mapAnnouncementEvent} from './map-announcement-events';
import {startAllocatedSource,connectAllocatedSource,allocatedBuffer,audioLibraryReady,assignmentFor,clipUrl,eventForSource} from './audio-allocations';
import type {BreakId} from './break-profile';
type Destination=BreakId|'wave-pool';
export const MAP_ARRIVAL_AUDIO:Partial<Record<Destination,string>>={
 jbay:'/audio/arcade/locations/jbay.wav',
 'desert-point':'/audio/arcade/locations/desert-point.wav',
 hts:'/audio/arcade/locations/hts.wav',
 snapper:'/audio/arcade/locations/snapper.wav',
 cloudbreak:'/audio/arcade/locations/cloudbreak.wav',
 teahupoo:'/audio/arcade/locations/teahupoo.wav',
 'wave-pool':'/audio/arcade/locations/wave-pool.wav',
};
type Options={now?:()=>number;createContext?:()=>AudioContext;loadBuffer?:(ctx:AudioContext,url:string,eventId:string)=>Promise<AudioBuffer>};

/** Prepare during flight, announce only on its actual arrival. One shared
 * context/cache and one voice; redirects invalidate any pending load. */
export function createMapArrivalAudio(options:Options={}){
 const now=options.now??(()=>performance.now());
 let ctx:AudioContext|undefined,voice:AudioBufferSourceNode|undefined,gain:GainNode|undefined;
 const buffers=new Map<Destination,AudioBuffer>(),loading=new Map<Destination,Promise<AudioBuffer>>();
 let destination:Destination|undefined,arrivedAt:number|undefined,announced=false;
 let muted=false,disposed=false,request=0,starts=0,error='',lastDestination='';
 function stop(){
  request++;destination=undefined;arrivedAt=undefined;announced=false;
  if(voice){const old=voice;voice=undefined;old.onended=null;old.stop();old.disconnect();}
  gain?.disconnect();gain=undefined;
 }
 function startIfReady(){
  if(disposed||muted||!ctx||ctx.state!=='running'||!destination||arrivedAt===undefined||announced)return;
  // A slow load must never announce a long-forgotten arrival.
  if(now()-arrivedAt>750){announced=true;return;}
  const buffer=buffers.get(destination);if(!buffer)return;
  const source=ctx.createBufferSource(),output=ctx.createGain();
  source.buffer=buffer;output.gain.value=.9;connectAllocatedSource(ctx!,source,output);output.connect(ctx.destination);
  voice=source;gain=output;announced=true;lastDestination=destination;starts++;
  source.onended=()=>{source.disconnect();output.disconnect();if(voice===source){voice=undefined;gain=undefined;}};
  startAllocatedSource(ctx!,source);
 }
 async function unlock(){
  if(disposed||muted)return;
  try{
   ctx??=(options.createContext??(()=>new AudioContext()))();
   if(ctx.state!=='running')await ctx.resume();
   startIfReady();
  }catch(cause){if(!disposed)error=String(cause);}
 }
 async function prepare(id:Destination){
  stop();destination=id;error='';
  if(disposed||muted)return;
  const token=request;
  await unlock();
  if(token!==request||disposed||muted||!ctx)return;
  try{
   let url=MAP_ARRIVAL_AUDIO[id];
   const eventId=url?eventForSource(url):mapAnnouncementEvent(id);
   if(!url){
    await audioLibraryReady;
    if(token!==request||disposed||muted)return;
    const clip=assignmentFor(eventId)?.clip;
    url=clip?clipUrl(clip):undefined;
    if(!url){announced=true;return;}
   }
   if(!buffers.has(id)){
    let pending=loading.get(id);
    if(!pending){
     const context=ctx;
     pending=(options.loadBuffer?options.loadBuffer(context,url,eventId):allocatedBuffer(context,url,eventId)).then(buffer=>{if(!disposed)buffers.set(id,buffer);return buffer;}).finally(()=>loading.delete(id));
     loading.set(id,pending);
    }
    await pending;
   }
   if(token===request&&!disposed){error='';startIfReady();}
  }catch(cause){if(token===request&&!disposed)error=String(cause);}
 }
 return {
  prepare,unlock,stop,
  arrive(id:Destination){if(id!==destination||disposed||muted||arrivedAt!==undefined||announced)return;arrivedAt=now();startIfReady();},
  setMuted(value:boolean){muted=value;if(value)stop();},
  get status(){return {playing:!!voice,pending:arrivedAt!==undefined&&!announced,ready:!!destination&&buffers.has(destination),destination:destination??'',lastDestination,starts,error};},
  dispose(){if(disposed)return;stop();disposed=true;buffers.clear();loading.clear();if(ctx)void ctx.close().catch(()=>{});},
 };
}
