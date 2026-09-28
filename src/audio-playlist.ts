import {assignmentFor,clipUrl,resolveAudio,needsUploadedAudio,uploadedClips} from './audio-allocations';
import {BUILTIN_CLIPS} from './audio-library';
export type AudioTrack={url:string;title:string};
/** Fisher-Yates bags avoid repeats, including the boundary between bags. */
export function createTrackOrder(count:number,shuffle:boolean,random= Math.random){
 let bag:number[]=[],last=-1;
 return {next(){
  if(!shuffle){last=(last+1)%count;return last;}
  if(!bag.length){bag=Array.from({length:count},(_,i)=>i);for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.max(0,Math.min(.999999,random()||0))*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}if(count>1&&bag[0]===last)[bag[0],bag[1]]=[bag[1],bag[0]];}
  last=bag.shift()!;return last;
 }};
}
export function screenPlaylist(eventId:string,defaults:readonly AudioTrack[]){
 const a=assignmentFor(eventId),ids=a?.clips??(a?.clip?[a.clip]:undefined);
 const tracks=ids?.map(url=>({url,title:uploadedClips().find(c=>c.id===url)?.name??BUILTIN_CLIPS.find(c=>c.id===url)?.name??'Uploaded track'}))??[...defaults];
 return {tracks,shuffle:a?.shuffle??false,custom:!!ids,
  ready:()=>tracks.some(t=>ids?t.url.startsWith('upload:'):needsUploadedAudio(t.url)),
  resolve:(url:string)=>ids?{url:clipUrl(url)??'',volume:a?.volume??1}:a?.clip===null?{url,volume:0}:resolveAudio(url)};
}
