import type {CareerFrameEvidence} from './surf-career-film';
/** Render-only recording. World/physics and scoring are never stepped when seeking. */
export type ReplayVector = [number, number, number];
export interface SessionReplayFrame {
 time:number; worldTime:number; pose:Float32Array; target:ReplayVector; heading:number; waterLevel:number;
 /** JSON-safe wave settings / break / weather snapshot owned by the scene adapter. */
 world?:unknown;
 career?:CareerFrameEvidence;
}
export interface SessionReplaySample {a:SessionReplayFrame;b:SessionReplayFrame;mix:number;time:number;worldTime:number;target:ReplayVector;heading:number;waterLevel:number}
export type HighlightKind='manual'|'tube-pb'|'big-air'|'combo'|'wipeout';
export interface ReplayHighlight {id:string;kind:Exclude<HighlightKind,'manual'>;label:string;value?:number;eligible:boolean}
export interface ReplayCapture {frames:SessionReplayFrame[];kind:HighlightKind;label:string;eventId?:string}
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
export function replayFrameBytes(frame:SessionReplayFrame){try{return frame.pose.byteLength+256+JSON.stringify(frame.world??null).length*2;}catch{return Infinity;}}
export function cloneReplayFrame(frame:SessionReplayFrame):SessionReplayFrame{return {...frame,career:frame.career?{...frame.career}:undefined,pose:frame.pose.slice(),target:[...frame.target],world:frame.world===undefined?undefined:structuredClone(frame.world)};}
export function sampleSessionReplay(frames:readonly SessionReplayFrame[],time:number):SessionReplaySample|undefined {
 if(!frames.length)return;
 const t=clamp(time,frames[0].time,frames[frames.length-1].time);let lo=0,hi=frames.length-1;
 while(lo+1<hi){const mid=(lo+hi)>>>1;if(frames[mid].time<=t)lo=mid;else hi=mid;}
 const a=frames[lo],b=frames[hi],mix=b.time>a.time?clamp((t-a.time)/(b.time-a.time),0,1):0;
 const lerp=(x:number,y:number)=>x+(y-x)*mix;
 const turn=Math.atan2(Math.sin(b.heading-a.heading),Math.cos(b.heading-a.heading));
 return {a,b,mix,time:t,worldTime:lerp(a.worldTime,b.worldTime),target:a.target.map((v,i)=>lerp(v,b.target[i])) as ReplayVector,heading:a.heading+turn*mix,waterLevel:lerp(a.waterLevel,b.waterLevel)};
}
export function createSessionReplay(options:{seconds?:number;fps?:number;maxBytes?:number;onCapture?:(capture:ReplayCapture)=>void}={}){
 const seconds=clamp(options.seconds??45,8,90),fps=clamp(options.fps??30,10,60),maxBytes=options.maxBytes??32*1024*1024;
 let frames:SessionReplayFrame[]=[],bytes=0,last=-Infinity,epoch=0;
 const seen=new Set<string>();
 let pending:{signal:ReplayHighlight;at:number;end:number;epoch:number}[]=[];
 function capture(from:number,to:number,kind:HighlightKind,label:string,eventId?:string):ReplayCapture|undefined {
  const selected=frames.filter(f=>f.time>=from&&f.time<=to);
  if(selected.length<2||selected[selected.length-1].time-selected[0].time<.2)return;
  return {frames:selected.map(cloneReplayFrame),kind,label,eventId};
 }
 function settle(until:number,flush=false){
  const ready=pending.filter(p=>flush||until>=p.end);pending=pending.filter(p=>!ready.includes(p));
  for(const p of ready)if(p.epoch===epoch){const clip=capture(p.at-6,Math.min(p.end,until),p.signal.kind,p.signal.label,p.signal.id);if(clip)options.onCapture?.(clip);}
 }
 return {
  get count(){return frames.length;},get bytes(){return bytes;},get duration(){return frames.length>1?frames[frames.length-1].time-frames[0].time:0;},
  record(frame:SessionReplayFrame){
   if(!Number.isFinite(frame.time)||!Number.isFinite(frame.worldTime)||!frame.pose.length||!frame.target.every(Number.isFinite)||replayFrameBytes(frame)>maxBytes)return false;
   if(frame.time<last){settle(last,true);frames=[];bytes=0;last=-Infinity;epoch++;}
   if(frame.time-last<1/fps-1e-5)return false;
   if(frames.length&&frames[frames.length-1].pose.length!==frame.pose.length){settle(last,true);frames=[];bytes=0;epoch++;}
   const copy=cloneReplayFrame(frame);frames.push(copy);bytes+=replayFrameBytes(copy);last=frame.time;
   while(frames.length>1&&(last-frames[0].time>seconds||bytes>maxBytes)){bytes-=replayFrameBytes(frames.shift()!);}
   settle(last);return true;
  },
  highlight(signal:ReplayHighlight){
   if(!signal.eligible||!frames.length)return false;
   const key=`${signal.kind}:${signal.id}`;if(seen.has(key))return false;
   seen.add(key);if(seen.size>512)seen.delete(seen.values().next().value!);
   // Bound simultaneous saves; different disciplines stay separate and don't replay one event every frame.
   if(pending.length>=4)pending.shift();pending.push({signal:{...signal},at:last,end:last+2,epoch});return true;
  },
  captureRecent(label='Free surf',duration=12){settle(last,true);const clip=capture(last-clamp(duration,1,seconds),last,'manual',label);if(clip)options.onCapture?.(clip);return clip;},
  flush(){settle(last,true);},
  reset(){settle(last,true);frames=[];bytes=0;last=-Infinity;pending=[];epoch++;},
 };
}
