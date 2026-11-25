import {scheduleSound,type ScheduledSound} from './replay-sound';

export interface ReplayExportRequest {
 canvas:HTMLCanvasElement;duration:number;render:(seconds:number)=>void;signal:AbortSignal;
 music?:Blob;musicOffset?:number;musicVolume?:number;progress?:(seconds:number)=>void;
 /** The clips' own game sound, laid on the timeline (replay-sound.ts), at `volume` (0-1). */
 sound?:{segments:readonly ScheduledSound[];volume:number};
 /** Drawn over every frame of the film (the player's username plate): the film is then recorded off a copy of the
  * canvas with it on, as the page's own overlays are not part of the game's canvas. */
 overlay?:(ctx:CanvasRenderingContext2D,width:number,height:number)=>void;
}
/** MP4 first (H.264 with AAC: every editor opens it), where the browser can record it; WebM otherwise. */
const EXPORT_TYPES=['video/mp4;codecs=avc1.640033,mp4a.40.2','video/mp4;codecs=avc1.64002A,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
export function replayExportSupport(){
 if(typeof MediaRecorder==='undefined'||!HTMLCanvasElement.prototype.captureStream)return undefined;
 return EXPORT_TYPES.find(type=>MediaRecorder.isTypeSupported(type));
}
/** The film's file extension for a recorded type. */
export const replayExportExtension=(type:string)=>type.startsWith('video/mp4')?'mp4':'webm';
/** The video bitrate for a canvas: about 0.18 bits a pixel at 60 fps (about 22 Mb/s at 1080p), 16-80 Mb/s. */
export function replayExportBitrate(width:number,height:number){
 const pixels=Number.isFinite(width*height)&&width*height>0?width*height:1920*1080;
 return Math.round(Math.max(16e6,Math.min(80e6,pixels*60*.18)));
}
/** Real-time canvas + game sound + chosen soundtrack export. No simulation is run to reconstruct frames. While
 * there is sound, the timeline runs on the audio clock, so the picture stays on it however the frames fall. */
export async function exportReplayFilm(request:ReplayExportRequest):Promise<Blob>{
 const mimeType=replayExportSupport();if(!mimeType)throw new Error('Film recording is not supported in this browser. Use current Chrome or Edge to export; saved edits remain available here.');
 if(!Number.isFinite(request.duration)||request.duration<=0||request.duration>600)throw new Error('Choose an edit between 0 and 10 minutes long.');
 if(request.signal.aborted)throw new DOMException('Export cancelled.','AbortError');
 let stream:MediaStream|undefined,context:AudioContext|undefined,music:HTMLAudioElement|undefined,musicUrl:string|undefined,raf=0;
 let recorder:MediaRecorder|undefined,sources:AudioScheduledSourceNode[]=[];
 const sound=request.sound?.segments.length?request.sound:undefined;
 try{
  // (With an overlay, each frame is copied to a second canvas, the overlay drawn on it, and that one recorded.)
  const film=request.overlay?document.createElement('canvas'):undefined,pen=film?.getContext('2d')??undefined;
  const frame=(t:number)=>{request.render(t);if(film&&pen){if(film.width!==request.canvas.width||film.height!==request.canvas.height){film.width=request.canvas.width;film.height=request.canvas.height;}pen.drawImage(request.canvas,0,0);request.overlay!(pen,film.width,film.height);}};
  frame(0);stream=(film&&pen?film:request.canvas).captureStream(60);
  let destination:MediaStreamAudioDestinationNode|undefined;
  if(request.music||sound){context=new AudioContext();await context.resume();destination=context.createMediaStreamDestination();}
  if(request.music){
   music=new Audio();music.preload='auto';music.loop=true;musicUrl=URL.createObjectURL(request.music);music.src=musicUrl;
   if(request.signal.aborted)throw new DOMException('Export cancelled.','AbortError');
   await new Promise<void>((resolve,reject)=>{
    let timeout:ReturnType<typeof setTimeout>;const cleanup=()=>{clearTimeout(timeout);request.signal.removeEventListener('abort',abort);music!.onloadedmetadata=null;music!.onerror=null;};
    const abort=()=>{cleanup();reject(new DOMException('Export cancelled.','AbortError'));};
    request.signal.addEventListener('abort',abort,{once:true});
    music!.onloadedmetadata=()=>{cleanup();resolve();};
    music!.onerror=()=>{cleanup();reject(new Error('This browser cannot decode the uploaded soundtrack. Choose another audio file.'));};
    timeout=setTimeout(()=>{cleanup();reject(new Error('The soundtrack took too long to load. Choose a smaller audio file.'));},15_000);
   });
   const source=context!.createMediaElementSource(music),gain=context!.createGain();gain.gain.value=Math.max(0,Math.min(1,request.musicVolume??.7));source.connect(gain);gain.connect(destination!);
   music.currentTime=Number.isFinite(music.duration)&&music.duration>0?(request.musicOffset??0)%music.duration:0;
  }
  if(destination)destination.stream.getAudioTracks().forEach(track=>stream!.addTrack(track));
  if(request.signal.aborted)throw new DOMException('Export cancelled.','AbortError');
  const width=request.canvas.width,height=request.canvas.height;
  const chunks:Blob[]=[];recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:replayExportBitrate(width,height),...(destination?{audioBitsPerSecond:256_000}:{})});
  // The audio clock where there is one running (a mock or a blocked context has none): the timeline's 0 a beat
  // ahead, so the game sound is scheduled onto it before it starts.
  const audioClock=!!context&&context.state==='running'&&Number.isFinite(context.currentTime);
  const t0=audioClock?context!.currentTime+.1:0;
  if(sound&&context&&destination){const gain=context.createGain();gain.gain.value=Math.max(0,Math.min(1,sound.volume));gain.connect(destination);sources=scheduleSound(context,gain,sound.segments,audioClock?t0:context.currentTime);}
  const result=await new Promise<Blob>((resolve,reject)=>{
   let error:Error|undefined;
   const stop=(failure?:Error)=>{error??=failure;cancelAnimationFrame(raf);music?.pause();if(recorder!.state!=='inactive')recorder!.stop();};
   const abort=()=>stop(new DOMException('Export cancelled.','AbortError'));
   request.signal.addEventListener('abort',abort,{once:true});
   recorder!.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
   recorder!.onerror=()=>{const failure=new Error('The browser could not finish the recording. The saved edit is unchanged.');if(recorder!.state==='inactive'){request.signal.removeEventListener('abort',abort);reject(failure);}else stop(failure);};
   recorder!.onstop=()=>{request.signal.removeEventListener('abort',abort);error?reject(error):chunks.length?resolve(new Blob(chunks,{type:mimeType})):reject(new Error('The recording contained no video.'));};
   recorder!.start(250);
   const start=performance.now();let musicStarted=false;
   const startMusic=()=>{if(musicStarted||!music)return;musicStarted=true;void music.play().catch(()=>stop(new Error('Soundtrack playback was blocked. Click Export again to allow audio.')));};
   const tick=(now:number)=>{
    if(request.signal.aborted){abort();return;}
    try{
     const elapsed=audioClock?context!.currentTime-t0:(now-start)/1000;if(elapsed>=0)startMusic();
     const t=Math.max(0,Math.min(request.duration,elapsed));frame(t);request.progress?.(t);if(t>=request.duration){stop();return;}raf=requestAnimationFrame(tick);
    }catch(e){stop(e instanceof Error?e:new Error(String(e)));}
   };
   if(!audioClock)startMusic();
   raf=requestAnimationFrame(tick);
  });
  return result;
 }finally{
  cancelAnimationFrame(raf);if(recorder&&recorder.state!=='inactive')recorder.stop();stream?.getTracks().forEach(track=>track.stop());
  for(const source of sources){try{source.stop();}catch{/* Never started. */}}
  music?.pause();if(music){music.removeAttribute('src');music.load();}if(musicUrl)URL.revokeObjectURL(musicUrl);await context?.close();
 }
}
