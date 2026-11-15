/** Render-only tape. It never owns a physics state or calls scoring. */
import type {SurfActionReplayEvent} from './surf-action-audio';
import type {AerialState} from './surf-aerial';
export interface ReplayResult {outcome:'landed'|'wipeout';name:string;points:number;reason:string}
export interface ReplayFrame<T> {time:number;height:number;pose:T;air?:{age:number;velocity:[number,number,number];waveOrdinal?:number};audioEvents?:SurfActionReplayEvent[]}
export const REPLAY_SETTING='breakwater-super-air-replays';
export function readSuperAirReplays(storage?:Pick<Storage,'getItem'>){try{return (storage??localStorage).getItem(REPLAY_SETTING)!=='off';}catch{return true;}}
export function saveSuperAirReplays(enabled:boolean,storage?:Pick<Storage,'setItem'>){try{(storage??localStorage).setItem(REPLAY_SETTING,enabled?'on':'off');}catch{/* Session setting still applies. */}}
export function createSuperAirTape<T>(){
 let frames:ReplayFrame<T>[]=[],recording=false,pending:ReplayResult|undefined,playing=false,elapsed=0;
 let enabled=true,apex=0,duration=0,contactAge:number|undefined;
 let sealed=false;
 let lipCrossing:AerialState['lipCrossing'];
 const reset=()=>{frames=[];recording=false;pending=undefined;playing=false;elapsed=0;contactAge=undefined;sealed=false;lipCrossing=undefined;};
 function timeline(at:number){
  const first=frames[0].time,last=frames.at(-1)!.time;
  // A short bumper, a tracking pass, 28% speed around apex, then landing hold.
  const peak=frames[apex].time,start=Math.max(first,peak-.28),end=Math.min(last,peak+.3);
  let remaining=Math.max(0,at-.38),source=first;
  for(const [to,speed] of [[start,.85],[end,.28],[last,.72]]){
   const seconds=(to-source)/speed;if(remaining<=seconds)return source+remaining*speed;
   remaining-=seconds;source=to;
  }
  return last;
 }
 return {
  get enabled(){return enabled;},set enabled(value:boolean){enabled=value;if(!value)reset();},
  get recording(){return recording;},get pending(){return pending;},get active(){return playing;},get count(){return frames.length;},get result(){return pending;},get duration(){return duration;},get elapsed(){return elapsed;},
  reset,
  audioEventsBetween(from:number,to:number){
   if(to<from)return [] as SurfActionReplayEvent[];
   return frames.flatMap(frame=>frame.audioEvents??[]).filter(event=>event.time>from&&event.time<=to).sort((a,b)=>a.time-b.time);
  },
  get waiting(){return contactAge!==undefined;},get delay(){return contactAge??0;},get ready(){return !!pending&&contactAge!==undefined&&contactAge+1e-8>=2;},
  get lipCrossing(){return lipCrossing;},
  /** The world times its frames run from and to (none: nothing recorded). */
  get span(){return frames.length?[frames[0].time,frames.at(-1)!.time] as const:undefined;},
  contact(hit?:AerialState['lipCrossing']){if(recording&&contactAge===undefined){contactAge=0;lipCrossing=hit?.touchdownTime===undefined?undefined:structuredClone(hit);}},
  wait(dt:number,suspended=false){if(contactAge!==undefined&&!playing&&!suspended)contactAge+=Math.max(0,Math.min(Number.isFinite(dt)?dt:0,.25));},
  seal(){sealed=true;},
  begin(){if(!enabled||playing||contactAge!==undefined)return;frames=frames.slice(-10);recording=true;pending=undefined;sealed=false;lipCrossing=undefined;},
  capture(frame:ReplayFrame<T>){
   if(!enabled||playing||sealed)return;
   const prior=frames.at(-1);if(prior&&frame.time<=prior.time)return;
   if(prior&&frame.time-prior.time<1/60&&!pending)return;
   frames.push(frame);
   if(!recording)while(frames.length>10)frames.shift();
   // A corrupt/stalled attempt must never grow without bound or replay a clipped takeoff.
   if(recording&&(frames.length>900||frame.time-frames[0].time>15))reset();
  },
  finish(result:ReplayResult){if(enabled&&recording&&!pending){pending={...result};contactAge??=0;}},
  start(){
   if(!pending||!recording||contactAge===undefined||contactAge+1e-8<2)return false;
   if(frames.length<2){reset();return false;}
   recording=false;playing=true;elapsed=0;apex=frames.reduce((best,f,i)=>f.height>frames[best].height?i:best,0);
   const first=frames[0].time,last=frames.at(-1)!.time,peak=frames[apex].time;
   const start=Math.max(first,peak-.28),end=Math.min(last,peak+.3);
   duration=.38+(start-first)/.85+(end-start)/.28+(last-end)/.72+1.05;
   return true;
  },
  advance(dt:number,hidden=false){if(playing&&!hidden)elapsed+=Math.max(0,Math.min(Number.isFinite(dt)?dt:0,.1));return playing&&elapsed>=duration;},
  sample(){
   if(!playing)return undefined;
   const time=timeline(elapsed);let i=1;while(i<frames.length-1&&frames[i].time<time)i++;
   const a=frames[i-1],b=frames[i],mix=Math.max(0,Math.min(1,(time-a.time)/(b.time-a.time)));
   const progress=(time-frames[0].time)/Math.max(.001,frames.at(-1)!.time-frames[0].time);
   return {a,b,mix,time,progress,hold:time>=frames.at(-1)!.time-.001,intro:elapsed<.38,slow:Math.abs(time-frames[apex].time)<.3};
  },
 };
}

/** Explain the failed final move rather than repeating a stale earlier catch message. */
export function superAirFailureReason(reason:string,catchMode:'auto'|'manual'){
 if(reason.includes('release in the catch window before touchdown'))return catchMode==='auto'?'The final trick was still running at touchdown. Start the last trick earlier.':'The final trick was not caught before touchdown. Release earlier to catch the board before landing.';
 return reason;
}
