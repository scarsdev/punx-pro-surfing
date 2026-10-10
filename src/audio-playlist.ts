import {assignmentFor,clipUrl,resolveAudio,needsUploadedAudio,uploadedClips} from './audio-allocations';
import {BUILTIN_CLIPS} from './audio-library';
export type AudioTrack={url:string;title:string};
export {createTrackOrder} from './audio-order';
export function screenPlaylist(eventId:string,defaults:readonly AudioTrack[]){
 const a=assignmentFor(eventId),ids=a?.clips??(a?.clip?[a.clip]:undefined);
 const tracks=ids?.map(url=>({url,title:uploadedClips().find(c=>c.id===url)?.name??BUILTIN_CLIPS.find(c=>c.id===url)?.name??'Uploaded track'}))??[...defaults];
 return {tracks,shuffle:a?.shuffle??false,custom:!!ids,
  ready:()=>tracks.some(t=>ids?t.url.startsWith('upload:'):needsUploadedAudio(t.url)),
  resolve:(url:string)=>ids?{url:clipUrl(url)??'',volume:a?.volume??1}:a?.clip===null?{url,volume:0}:resolveAudio(url)};
}
