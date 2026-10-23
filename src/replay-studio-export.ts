export interface ReplayExportRequest {
 canvas:HTMLCanvasElement;duration:number;render:(seconds:number)=>void;signal:AbortSignal;
 music?:Blob;musicOffset?:number;musicVolume?:number;progress?:(seconds:number)=>void;
}
export function replayExportSupport(){
 if(typeof MediaRecorder==='undefined'||!HTMLCanvasElement.prototype.captureStream)return undefined;
 return ['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
}
/** Real-time canvas + chosen soundtrack export. No simulation is run to reconstruct frames. */
export async function exportReplayFilm(request:ReplayExportRequest):Promise<Blob>{
 const mimeType=replayExportSupport();if(!mimeType)throw new Error('WebM recording is not supported in this browser. Use current Chrome or Edge to export; saved edits remain available here.');
 if(!Number.isFinite(request.duration)||request.duration<=0||request.duration>600)throw new Error('Choose an edit between 0 and 10 minutes long.');
 if(request.signal.aborted)throw new DOMException('Export cancelled.','AbortError');
 let stream:MediaStream|undefined,context:AudioContext|undefined,music:HTMLAudioElement|undefined,musicUrl:string|undefined,raf=0;
 let recorder:MediaRecorder|undefined;
 try{
  request.render(0);stream=request.canvas.captureStream(60);
  if(request.music){
   context=new AudioContext();await context.resume();music=new Audio();music.preload='auto';music.loop=true;musicUrl=URL.createObjectURL(request.music);music.src=musicUrl;
   if(request.signal.aborted)throw new DOMException('Export cancelled.','AbortError');
   await new Promise<void>((resolve,reject)=>{
    let timeout:ReturnType<typeof setTimeout>;const cleanup=()=>{clearTimeout(timeout);request.signal.removeEventListener('abort',abort);music!.onloadedmetadata=null;music!.onerror=null;};
    const abort=()=>{cleanup();reject(new DOMException('Export cancelled.','AbortError'));};
    request.signal.addEventListener('abort',abort,{once:true});
    music!.onloadedmetadata=()=>{cleanup();resolve();};
    music!.onerror=()=>{cleanup();reject(new Error('This browser cannot decode the uploaded soundtrack. Choose another audio file.'));};
    timeout=setTimeout(()=>{cleanup();reject(new Error('The soundtrack took too long to load. Choose a smaller audio file.'));},15_000);
   });
   const source=context.createMediaElementSource(music),gain=context.createGain(),destination=context.createMediaStreamDestination();gain.gain.value=Math.max(0,Math.min(1,request.musicVolume??.7));source.connect(gain);gain.connect(destination);
   destination.stream.getAudioTracks().forEach(track=>stream!.addTrack(track));
   music.currentTime=Number.isFinite(music.duration)&&music.duration>0?(request.musicOffset??0)%music.duration:0;
  }
  if(request.signal.aborted)throw new DOMException('Export cancelled.','AbortError');
  const chunks:Blob[]=[];recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:8_000_000});
  const result=await new Promise<Blob>((resolve,reject)=>{
   let error:Error|undefined;
   const stop=(failure?:Error)=>{error??=failure;cancelAnimationFrame(raf);music?.pause();if(recorder!.state!=='inactive')recorder!.stop();};
   const abort=()=>stop(new DOMException('Export cancelled.','AbortError'));
   request.signal.addEventListener('abort',abort,{once:true});
   recorder!.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
   recorder!.onerror=()=>{const failure=new Error('The browser could not finish the recording. The saved edit is unchanged.');if(recorder!.state==='inactive'){request.signal.removeEventListener('abort',abort);reject(failure);}else stop(failure);};
   recorder!.onstop=()=>{request.signal.removeEventListener('abort',abort);error?reject(error):chunks.length?resolve(new Blob(chunks,{type:mimeType})):reject(new Error('The recording contained no video.'));};
   recorder!.start(250);
   const start=performance.now();
   const tick=(now:number)=>{
    if(request.signal.aborted){abort();return;}
    try{const t=Math.min(request.duration,(now-start)/1000);request.render(t);request.progress?.(t);if(t>=request.duration){stop();return;}raf=requestAnimationFrame(tick);}catch(e){stop(e instanceof Error?e:new Error(String(e)));}
   };
   if(music)void music.play().catch(()=>stop(new Error('Soundtrack playback was blocked. Click Export again to allow audio.')));
   raf=requestAnimationFrame(tick);
  });
  return result;
 }finally{
  cancelAnimationFrame(raf);if(recorder&&recorder.state!=='inactive')recorder.stop();stream?.getTracks().forEach(track=>track.stop());music?.pause();if(music){music.removeAttribute('src');music.load();}if(musicUrl)URL.revokeObjectURL(musicUrl);await context?.close();
 }
}
