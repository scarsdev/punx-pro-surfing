/** Offset is relative to the event. Instant events cannot be predicted: their
 * negative offset skips clip lead-in. Scheduled cues can anticipate the event. */
export const AUDIO_OFFSET_LIMIT=3;
export function validAudioOffset(value:unknown):value is number{
 return typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=AUDIO_OFFSET_LIMIT;
}
export function audioTiming(offset=0,eventLead=0){
 const shift=validAudioOffset(offset)?offset:0;
 return eventLead>0?{delay:Math.max(0,eventLead+shift),seek:0}:{delay:Math.max(0,shift),seek:Math.max(0,-shift)};
}
/** Cancelling also prevents a late metadata load from starting an old cue. */
export function playTimedMedia(media:HTMLAudioElement,timing:{delay:number;seek:number},onStart=()=>{},onError=()=>{}){
 let cancelled=false,timer:ReturnType<typeof setTimeout>|undefined;
 function play(){
  if(cancelled)return;
  try{
   if(timing.seek>0)media.currentTime=Number.isFinite(media.duration)?Math.min(media.duration,timing.seek):timing.seek;
   void media.play().then(()=>{if(!cancelled)onStart();}).catch(()=>{if(!cancelled)onError();});
  }catch{if(!cancelled)onError();}
 }
 function start(){
  if(cancelled)return;
  if(timing.seek>0&&media.readyState===0){media.addEventListener('loadedmetadata',play,{once:true});media.addEventListener('error',failed,{once:true});media.load();}
  else play();
 }
 function failed(){if(!cancelled)onError();}
 if(timing.delay>0)timer=setTimeout(start,timing.delay*1000);else start();
 return ()=>{cancelled=true;if(timer!==undefined)clearTimeout(timer);media.removeEventListener?.('loadedmetadata',play);media.removeEventListener?.('error',failed);media.pause();};
}
