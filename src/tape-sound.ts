/** The replay tape's sound, as maths (no audio API): where on a real-time recording each stretch of tape lies, the
 * recording re-cut to the tape's clock, and a clip's sound packed for storage. game-audio-tape.ts records; this cuts. */

/** One tape frame against the recording: its tape time, and the recording's frame (sample index) at that moment. */
export interface SoundMark {time:number;frame:number}
/** A clip's recorded game sound: stereo 16-bit PCM, interleaved, its first frame at tape time `start`. */
export interface ClipSound {rate:number;start:number;frames:number;pcm:Blob}

export const SOUND_GRAIN=2048;
const HOP=SOUND_GRAIN/2,SEARCH=256;
let hann:Float32Array|undefined;
const windowOf=()=>hann??=Float32Array.from({length:SOUND_GRAIN},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/SOUND_GRAIN));

/** Where on the recording each stretch of tape lies. The tape's clock runs with the game's (slowed through carves, the
 * trick cam and hit stops, stopped while paused) while sound runs in real time, so marks that keep one offset from it
 * (within `tolerance` seconds: frame jitter) make one run, read straight through at that offset (their median). */
export function soundRuns(marks:readonly SoundMark[],rate:number,tolerance=.03){
 const runs:{time:number;offset:number}[]=[];let offsets:number[]=[],start=0;
 const close=()=>{if(offsets.length){offsets.sort((a,b)=>a-b);runs.push({time:start,offset:offsets[offsets.length>>1]});}};
 for(const m of marks){
  if(!Number.isFinite(m.time)||!Number.isFinite(m.frame))continue;
  const o=m.frame-m.time*rate;if(offsets.length&&Math.abs(o-offsets[0])<=tolerance*rate){offsets.push(o);continue;}
  close();offsets=[o];start=m.time;
 }
 close();return runs;
}

/** Of the `span` frames read from `at - SEARCH`, where the grain that follows `template` (the previous grain's
 * continuation over the overlap) lines up best: the most similar waveform, so a cut keeps its pitch (WSOLA). */
function bestMatch(template:Float32Array,span:Float32Array,at:number){
 let best=at,score=-Infinity;
 for(let d=0;d<=2*SEARCH;d+=2){
  let dot=0,energy=0;
  for(let i=0;i<HOP;i+=2){const j=(d+i)*2,x=span[j]+span[j+1],t=template[i*2]+template[i*2+1];dot+=t*x;energy+=x*x;}
  if(energy>1e-9){const s=dot/Math.sqrt(energy);if(s>score){score=s;best=at-SEARCH+d;}}
 }
 return best;
}

/** The sound under tape time `from`..`to` as the replay plays it (the tape's clock at 1x), stereo interleaved.
 * `read(frame, count)` gives the recording (silence where it has none). Within a run the recording is read straight
 * through and comes back exactly; where the tape's clock jumped against it (slow motion, a pause), the next
 * overlapping grain starts at the new place, matched to the last, so the sound stays on the picture. */
export function renderTapeSound(marks:readonly SoundMark[],read:(frame:number,count:number)=>Float32Array,from:number,to:number,rate:number):Float32Array{
 const runs=soundRuns(marks,rate),length=Math.max(0,Math.round((to-from)*rate));
 if(!runs.length||!length||!(rate>0))return new Float32Array(length*2);
 const out=new Float32Array((length+SOUND_GRAIN+HOP)*2),w=windowOf();
 const sourceAt=(t:number)=>{
  if(t<runs[0].time)return Math.round(t*rate+runs[0].offset);
  let lo=0,hi=runs.length-1;while(lo<hi){const mid=(lo+hi+1)>>1;if(runs[mid].time<=t)lo=mid;else hi=mid-1;}
  return Math.round(t*rate+runs[lo].offset);
 };
 let previous=NaN;
 // Grains of SOUND_GRAIN frames every HOP (periodic Hann at half overlap sums to exactly 1), the first from -HOP.
 for(let start=-HOP;start<length;start+=HOP){
  let at=sourceAt(from+(start+HOP)/rate)-HOP;
  if(Number.isFinite(previous)){
   const natural=previous+HOP;
   if(Math.abs(at-natural)<=SEARCH)at=natural;
   else at=bestMatch(read(natural,HOP),read(at-SEARCH,2*SEARCH+HOP),at);
  }
  previous=at;
  const grain=read(at,SOUND_GRAIN),base=(start+HOP)*2;
  for(let i=0;i<SOUND_GRAIN;i++){const g=w[i],j=i*2;out[base+j]+=g*grain[j];out[base+j+1]+=g*grain[j+1];}
 }
 return out.slice(HOP*2,(HOP+length)*2);
}

/** Interleaved stereo floats as 16-bit PCM, and the loudest sample (0-1). */
export function toPcm16(stereo:Float32Array){
 const pcm=new Int16Array(stereo.length);let peak=0;
 for(let i=0;i<stereo.length;i++){const v=Math.max(-1,Math.min(1,stereo[i]||0)),a=Math.abs(v);if(a>peak)peak=a;pcm[i]=Math.round(v*32767);}
 return {pcm,peak};
}
/** A clip's sound for storage; none when nothing was heard (the game muted, or no recording reached it). */
export function packClipSound(pcm:Int16Array,peak:number,rate:number,start:number):ClipSound|undefined{
 if(!(peak>=2/32767)||!(rate>0)||!Number.isFinite(start)||pcm.length<2)return undefined;
 return {rate,start,frames:pcm.length>>1,pcm:new Blob([pcm.buffer as ArrayBuffer])};
}
export function isClipSound(value:unknown):value is ClipSound{
 const s=value as ClipSound|undefined;
 return !!s&&typeof s==='object'&&Number.isFinite(s.rate)&&s.rate>0&&Number.isFinite(s.start)&&Number.isInteger(s.frames)&&s.frames>0&&typeof Blob!=='undefined'&&s.pcm instanceof Blob;
}
/** The clip's sound as left and right channels (-1..1). */
export async function clipSoundChannels(sound:ClipSound):Promise<[Float32Array<ArrayBuffer>,Float32Array<ArrayBuffer>]>{
 const pcm=new Int16Array(await sound.pcm.arrayBuffer()),n=Math.min(sound.frames,pcm.length>>1),l=new Float32Array(n),r=new Float32Array(n);
 for(let i=0;i<n;i++){l[i]=pcm[i*2]/32768;r[i]=pcm[i*2+1]/32768;}
 return [l,r];
}
