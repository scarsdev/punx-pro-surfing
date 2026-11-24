/** Cuts a saved clip's game sound off the main thread (game-audio-tape.ts posts the recording around it, already
 * copied out): a long clip with slow motion is tens of milliseconds of maths, which would hitch the ride. */
import {renderTapeSound,toPcm16,type SoundMark} from './tape-sound';

export interface SoundCutRequest {id:number;marks:SoundMark[];base:number;pcm:Int16Array;from:number;to:number;rate:number}
export interface SoundCutResult {id:number;pcm:Int16Array;peak:number}

const scope=self as unknown as {onmessage:((event:MessageEvent<SoundCutRequest>)=>void)|null;postMessage(message:SoundCutResult,transfer:Transferable[]):void};
scope.onmessage=(event:MessageEvent<SoundCutRequest>)=>{
 const {id,marks,base,pcm,from,to,rate}=event.data,frames=pcm.length>>1;
 const read=(frame:number,count:number)=>{
  const out=new Float32Array(count*2),first=Math.max(0,frame-base),last=Math.min(frames,frame-base+count);
  for(let f=first;f<last;f++){const o=(f-(frame-base))*2;out[o]=pcm[f*2]/32768;out[o+1]=pcm[f*2+1]/32768;}
  return out;
 };
 const cut=toPcm16(renderTapeSound(marks,read,from,to,rate)),result:SoundCutResult={id,pcm:cut.pcm,peak:cut.peak};
 scope.postMessage(result,[cut.pcm.buffer]);
};
