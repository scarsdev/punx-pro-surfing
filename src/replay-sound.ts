/** A clip's recorded game sound on the replay studio's timeline: which stretch each shot plays, scheduling them
 * (shared by the preview and the export, so both sound the same), and the preview's player. */
import {clipSoundChannels,type ClipSound} from './tape-sound';
import {shotDuration,type EditProject,type StoredClip} from './clip-store';

/** From timeline second `at`, the clip's sound from `offset` for `duration` seconds of recording, at `rate` (the
 * shot's speed: slow motion pitches it down, as tape does). */
export interface SoundSegment {at:number;clipId:string;offset:number;duration:number;rate:number}
export interface ScheduledSound extends SoundSegment {buffer:AudioBuffer}
const FADE=.012,LEAD=.04;

/** The stretch of `clip`'s sound under its tape time `from`..`to`, played at `rate` from timeline second `at`. */
export function clipSoundSegment(clip:StoredClip,from:number,to:number,rate:number,at=0):SoundSegment|undefined{
 const s=clip.sound;if(!s||!(rate>0))return undefined;
 const offset=Math.max(0,from-s.start),last=Math.min(s.frames/s.rate,to-s.start);
 return last-offset>1e-3?{at:at+Math.max(0,s.start-from)/rate,clipId:clip.id,offset,duration:last-offset,rate}:undefined;
}
/** Every shot's sound, laid end to end as the edit plays them. */
export function projectSoundSegments(project:EditProject,clips:readonly StoredClip[]):SoundSegment[]{
 const out:SoundSegment[]=[];let at=0;
 for(const shot of project.shots){
  const clip=clips.find(c=>c.id===shot.clipId),segment=clip&&clipSoundSegment(clip,shot.in,shot.out,shot.speed,at);
  if(segment)out.push(segment);at+=shotDuration(shot);
 }
 return out;
}
/** Starts each segment still ahead of timeline second `from` into `destination`, the timeline's 0 at context time
 * `t0`, each faded in and out over a few milliseconds so cuts between shots don't click. */
export function scheduleSound(context:BaseAudioContext,destination:AudioNode,segments:readonly ScheduledSound[],t0:number,from=0){
 const nodes:AudioScheduledSourceNode[]=[];
 for(const s of segments){
  const skip=Math.max(0,from-s.at),left=s.duration-skip*s.rate;if(left<=1e-3)continue;
  const when=t0+s.at+skip,real=left/s.rate,fade=Math.min(FADE,real/2);
  const source=context.createBufferSource(),gain=context.createGain();
  source.buffer=s.buffer;source.playbackRate.value=s.rate;
  gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(1,when+fade);gain.gain.setValueAtTime(1,when+real-fade);gain.gain.linearRampToValueAtTime(0,when+real);
  source.connect(gain);gain.connect(destination);source.start(when,s.offset+skip*s.rate,left);source.stop(when+real+.02);
  source.onended=()=>{source.disconnect();gain.disconnect();};nodes.push(source);
 }
 return nodes;
}
export async function clipSoundBuffer(sound:ClipSound){
 const [l,r]=await clipSoundChannels(sound),buffer=new AudioBuffer({length:Math.max(1,l.length),numberOfChannels:2,sampleRate:sound.rate});
 buffer.copyToChannel(l,0);buffer.copyToChannel(r,1);return buffer;
}

/** The studio's preview: plays the timeline's sound from the playhead, and is the playhead's clock while it does. */
export function createReplaySoundPlayer(){
 let context:AudioContext|undefined,out:GainNode|undefined,nodes:AudioScheduledSourceNode[]=[],token=0,t0=0,from=0,live=false,active=false;
 const buffers=new Map<string,{sound:ClipSound;buffer:Promise<AudioBuffer|undefined>}>();
 function bufferFor(clip:StoredClip|undefined){
  const s=clip?.sound;if(!clip||!s)return Promise.resolve(undefined);
  const known=buffers.get(clip.id);if(known?.sound===s)return known.buffer;
  const buffer=clipSoundBuffer(s).catch(()=>undefined);buffers.set(clip.id,{sound:s,buffer});return buffer;
 }
 async function resolve(segments:readonly SoundSegment[],clips:readonly StoredClip[]):Promise<ScheduledSound[]>{
  const list=await Promise.all(segments.map(s=>bufferFor(clips.find(c=>c.id===s.clipId))));
  return segments.flatMap((s,i)=>list[i]?[{...s,buffer:list[i]!}]:[]);
 }
 function stop(){token++;active=false;live=false;for(const node of nodes){try{node.stop();}catch{/* Not started yet. */}}nodes=[];}
 return {
  resolve,
  get active(){return active;},
  /** Plays `segments` from the playhead (read once they're ready, as it keeps moving meanwhile). */
  play(segments:readonly SoundSegment[],clips:readonly StoredClip[],playhead:()=>number,volume:number){
   stop();if(!segments.length||typeof AudioContext==='undefined')return;
   const request=token;active=true;
   void resolve(segments,clips).then(ready=>{
    if(request!==token||!ready.length)return;
    try{context??=new AudioContext();if(!out){out=context.createGain();out.connect(context.destination);}}catch{return;}
    out.gain.value=volume;void context.resume().catch(()=>{});
    from=playhead();t0=context.currentTime+LEAD-from;nodes=scheduleSound(context,out,ready,t0,from);live=true;
   });
  },
  setVolume(volume:number){if(out&&context)out.gain.setTargetAtTime(volume,context.currentTime,.02);},
  /** The timeline second being heard now; none unless its sound is playing. */
  position(){
   if(!live||!context||context.state!=='running')return undefined;
   const latency=Number.isFinite(context.outputLatency)?context.outputLatency:0;
   return Math.max(from,context.currentTime-latency-t0);
  },
  /** Loads a clip's sound ahead of its first play. */
  warm(clip:StoredClip|undefined){void bufferFor(clip);},
  forget(clipId:string){buffers.delete(clipId);},
  stop,
  async dispose(){stop();buffers.clear();const c=context;context=undefined;out=undefined;await c?.close().catch(()=>{});},
 };
}
