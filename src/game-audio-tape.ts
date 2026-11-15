/** The game's own sound for the replay studio (the player, Nov 2026: demo films "with game audio"). Every game sound
 * system plays through gameAudioOut(ctx) instead of straight into ctx.destination, and the assigned cues' <audio>
 * voices go through gameAudioElement, so one capture context hears the whole mix as the player does (after their
 * volume settings). While the replay tape rolls it keeps that sound beside the tape, marked against the tape's
 * clock (markGameSound), and a saved clip takes its stretch of it (gameSoundFor; cut in game-sound-worker.ts).
 * Music stays out (screen playlists, the edit's soundtrack): an edit lays its own over the top. */
import {SOUND_GRAIN,packClipSound,type ClipSound,type SoundMark} from './tape-sound';
import type {SoundCutRequest,SoundCutResult} from './game-sound-worker';

export type {ClipSound} from './tape-sound';

/** Seconds from a sound being played in a game context to it reaching the capture (through a MediaStream): measured
 * 13-21 ms in Chrome 152 on the Mac, Nov 2026 (clicks fired against marks, mean 16). Marks are set that much later,
 * so a sound lands on the frame that played it. */
const BRIDGE_LAG=.016;
/** Seconds a ScriptProcessor buffer's input runs ahead of its playbackTime (the fallback recorder's own offset):
 * measured 200-204 ms in headless Chrome 152 with 4096-frame buffers at 48 kHz, Nov 2026 (clicks within ±8 ms). */
const SCRIPT_LEAD=.204;
/** How long the AudioWorklet may take to load before the fallback recorder takes over (some builds, headless
 * Chrome among them, never finish loading one). */
const WORKLET_WAIT_MS=3000;
const CHUNK=4096,MARK_CAPACITY=4096,MARGIN=.3,TAIL=.5,MAX_SECONDS=150;
const WORKLET=`registerProcessor('breakwater-game-sound',class extends AudioWorkletProcessor{
constructor(){super();this.buf=new Float32Array(${CHUNK*2});this.n=0;this.at=-1;}
process(inputs,outputs){const input=inputs[0]||[],l=input[0],r=input[1]||l,len=outputs[0]&&outputs[0][0]?outputs[0][0].length:128;
for(let i=0;i<len;i++){if(this.at<0)this.at=currentFrame+i;const j=this.n*2;this.buf[j]=l?l[i]:0;this.buf[j+1]=r?r[i]:0;
if(++this.n===${CHUNK}){this.port.postMessage({at:this.at,data:this.buf},[this.buf.buffer]);this.buf=new Float32Array(${CHUNK*2});this.n=0;this.at=-1;}}
return true;}});`;

interface Capture {context:AudioContext;mix:GainNode;rate:number}
let capture:Capture|undefined,failed=false,lastResume=0,worklet:'off'|'loading'|'ready'|'script'='off';
let chunks:{at:number;pcm:Int16Array}[]=[];
const markTimes=new Float64Array(MARK_CAPACITY),markFrames=new Float64Array(MARK_CAPACITY);
let markHead=0,markCount=0;
const markIndex=(i:number)=>(markHead-markCount+i+MARK_CAPACITY)%MARK_CAPACITY;
const markTime=(i:number)=>markTimes[markIndex(i)],markFrame=(i:number)=>markFrames[markIndex(i)];

function supported(){
 return typeof document!=='undefined'&&typeof AudioContext!=='undefined'&&typeof AudioWorkletNode!=='undefined'&&typeof MediaStream!=='undefined'&&typeof URL?.createObjectURL==='function';
}
function resume(force=false){
 const c=capture;if(!c||c.context.state!=='suspended')return;
 const now=performance.now();if(!force&&now-lastResume<1000)return;lastResume=now;void c.context.resume().catch(()=>{});
}
function ensureCapture(){
 if(capture||failed||!supported())return capture;
 try{
  const context=new AudioContext(),mix=context.createGain(),url=URL.createObjectURL(new Blob([WORKLET],{type:'text/javascript'}));
  capture={context,mix,rate:context.sampleRate};worklet='loading';
  // The fallback: a ScriptProcessor (deprecated, but everywhere) when the worklet won't load.
  const script=()=>{
   if(worklet==='ready'||worklet==='script'||typeof context.createScriptProcessor!=='function')return;
   worklet='script';const node=context.createScriptProcessor(CHUNK,2,1);
   node.onaudioprocess=event=>{
    const input=event.inputBuffer,l=input.getChannelData(0),r=input.numberOfChannels>1?input.getChannelData(1):l,data=new Float32Array(CHUNK*2);
    for(let i=0;i<CHUNK;i++){data[i*2]=l[i];data[i*2+1]=r[i];}
    receive({at:Math.round((event.playbackTime+SCRIPT_LEAD)*context.sampleRate),data});
   };
   mix.connect(node);node.connect(context.destination);
  };
  const fallback=setTimeout(script,WORKLET_WAIT_MS);
  context.audioWorklet.addModule(url).then(()=>{
   clearTimeout(fallback);if(worklet==='script')return;
   const node=new AudioWorkletNode(context,'breakwater-game-sound',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:2,channelCountMode:'explicit',channelInterpretation:'speakers'});
   node.port.onmessage=(event:MessageEvent<{at:number;data:Float32Array}>)=>receive(event.data);
   // (Its output is silence; joined to the speakers so the context keeps pulling it.)
   mix.connect(node);node.connect(context.destination);worklet='ready';
  }).catch(()=>{clearTimeout(fallback);script();}).finally(()=>URL.revokeObjectURL(url));
  const wake=()=>resume(true);
  for(const type of ['pointerdown','keydown','touchend'])addEventListener(type,wake,{capture:true,passive:true});
  resume(true);
 }catch{failed=true;capture=undefined;}
 return capture;
}

function hasMarkBetween(lo:number,hi:number){
 let a=0,b=markCount;while(a<b){const mid=(a+b)>>1;if(markFrame(mid)<lo)a=mid+1;else b=mid;}
 return a<markCount&&markFrame(a)<=hi;
}
/** Keeps only the sound beside the tape: chunks near a mark (the tape rolling), and the last half-second (it may be
 * the lead-in to a mark still to come). Pauses, menus and the studio itself are dropped as they pass. */
function prune(){
 const c=capture;if(!c||!chunks.length)return;
 const margin=MARGIN*c.rate,tail=chunks[chunks.length-1].at+CHUNK-TAIL*c.rate,oldest=markCount?markFrame(0)-margin:Infinity;
 chunks=chunks.filter(ch=>ch.at+CHUNK>=tail||(ch.at+CHUNK>=oldest&&hasMarkBetween(ch.at-margin,ch.at+CHUNK+margin)));
 const max=Math.ceil(MAX_SECONDS*c.rate/CHUNK);if(chunks.length>max)chunks.splice(0,chunks.length-max);
}
function receive(data:{at:number;data:Float32Array}){
 const f=data.data,pcm=new Int16Array(f.length);
 for(let i=0;i<f.length;i++){const v=f[i];pcm[i]=v>=1?32767:v<=-1?-32767:Math.round(v*32767);}
 chunks.push({at:data.at,pcm});prune();
}

const taps=new WeakMap<BaseAudioContext,AudioNode>();
/** Where a game sound system's output goes instead of `context.destination`: the speakers, and the capture. */
export function gameAudioOut(context:AudioContext):AudioNode{
 const known=taps.get(context);if(known)return known;
 const c=ensureCapture();if(!c||typeof context.createMediaStreamDestination!=='function')return context.destination;
 try{
  const tap=context.createGain();tap.connect(context.destination);
  const out=context.createMediaStreamDestination();tap.connect(out);
  const source=c.context.createMediaStreamSource(out.stream);source.connect(c.mix);
  context.addEventListener('statechange',()=>{if(context.state==='closed'){source.disconnect();for(const track of out.stream.getTracks())track.stop();}});
  taps.set(context,tap);resume(true);return tap;
 }catch{return context.destination;}
}
/** Puts an <audio> cue in the capture too, at its own volume, while it plays. */
export function gameAudioElement(media:HTMLMediaElement){
 const c=ensureCapture(),grab=(media as HTMLMediaElement&{captureStream?:()=>MediaStream}).captureStream;
 if(!c||typeof grab!=='function')return;
 let source:MediaStreamAudioSourceNode|undefined,level:GainNode|undefined;
 const volume=()=>{if(level)level.gain.value=media.muted?0:media.volume;};
 const attach=()=>{
  if(source)return;
  try{const stream=grab.call(media);if(!stream.getAudioTracks().length)return;source=c.context.createMediaStreamSource(stream);level=c.context.createGain();volume();source.connect(level);level.connect(c.mix);}
  catch{source=undefined;level=undefined;}
 };
 const detach=()=>{source?.disconnect();level?.disconnect();source=undefined;level=undefined;};
 media.addEventListener('playing',attach);media.addEventListener('volumechange',volume);
 for(const type of ['pause','ended','emptied'])media.addEventListener(type,detach);
}

/** The replay tape kept a frame at tape time `time`: note where the recording is. */
export function markGameSound(time:number){
 const c=capture;if(!c||!Number.isFinite(time))return;
 if(c.context.state!=='running'){resume();return;}
 if(markCount&&time<markTime(markCount-1))markCount=0;
 markTimes[markHead]=time;markFrames[markHead]=(c.context.currentTime+BRIDGE_LAG)*c.rate;
 markHead=(markHead+1)%MARK_CAPACITY;markCount=Math.min(MARK_CAPACITY,markCount+1);
}

let worker:Worker|undefined,nextCut=0;
const cuts=new Map<number,(result:SoundCutResult|undefined)=>void>();
function cutter(){
 if(worker)return worker;
 worker=new Worker(new URL('./game-sound-worker.ts',import.meta.url),{type:'module'});
 worker.onmessage=(event:MessageEvent<SoundCutResult>)=>{const done=cuts.get(event.data.id);cuts.delete(event.data.id);done?.(event.data);};
 worker.onerror=()=>{for(const done of cuts.values())done(undefined);cuts.clear();worker?.terminate();worker=undefined;};
 return worker;
}
/** The game sound heard under tape time `from`..`to`, cut to the tape's clock; none when nothing was recorded. */
export async function gameSoundFor(from:number,to:number):Promise<ClipSound|undefined>{
 const c=capture;if(!c||!markCount||!(to>from)||!chunks.length)return undefined;
 const marks:SoundMark[]=[];
 for(let i=0;i<markCount;i++){const t=markTime(i);if(t>=from-1&&t<=to+1)marks.push({time:t,frame:markFrame(i)});}
 if(!marks.length)return undefined;
 // The recording around those marks (a grain and its search either side), copied out for the worker.
 const pad=SOUND_GRAIN*2+.25*c.rate;
 let lo=Infinity,hi=-Infinity;for(const m of marks){lo=Math.min(lo,m.frame);hi=Math.max(hi,m.frame);}
 const base=Math.max(chunks[0].at,Math.floor(lo-pad)),end=Math.min(chunks[chunks.length-1].at+CHUNK,Math.ceil(hi+pad));
 if(end<=base)return undefined;
 const pcm=new Int16Array((end-base)*2);
 for(const ch of chunks){
  const a=Math.max(base,ch.at),b=Math.min(end,ch.at+CHUNK);if(b<=a)continue;
  pcm.set(ch.pcm.subarray((a-ch.at)*2,(b-ch.at)*2),(a-base)*2);
 }
 const id=++nextCut,request:SoundCutRequest={id,marks,base,pcm,from,to,rate:c.rate};
 let result:SoundCutResult|undefined;
 try{result=await new Promise<SoundCutResult|undefined>(resolve=>{cuts.set(id,resolve);cutter().postMessage(request,[pcm.buffer]);});}
 catch{cuts.delete(id);return undefined;}
 return result?packClipSound(result.pcm,result.peak,c.rate,from):undefined;
}
/** For the dev hooks and checks: is it listening, and how much does it hold. */
export function gameSoundStatus(){
 const c=capture,rate=c?.rate??0;
return {state:c?.context.state??(failed?'failed':'off'),worklet,rate,seconds:rate?chunks.length*CHUNK/rate:0,marks:markCount,
  tape:markCount?[markTime(0),markTime(markCount-1)]:undefined};
}
