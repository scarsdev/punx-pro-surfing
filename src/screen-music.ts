import {assignmentFor} from './audio-allocations';
import {createSurfSoundtrack} from './surf-soundtrack';
/** Every screen with music must register a Screen playlists event and own this lifecycle (see AUDIO_SETTINGS.md). */
export function createConfiguredScreenMusic(eventId:string,volume=.48){
 if(!assignmentFor(eventId)||typeof Audio==='undefined')return;
 const silent=assignmentFor(eventId)?.clip===null;
 const media=new Audio();media.hidden=true;media.dataset.audioRole='screen-playlist';media.dataset.audioEvent=eventId;
 if(typeof document!=='undefined')document.body.append(media);
 const music=createSurfSoundtrack(media,[{url:'',title:'Silent'}],eventId);music.setVolume(volume);
 let active=false,muted=false,hidden=false,unlocked=false;
 function update(next:boolean,nextHidden:boolean){
  const begin=next&&!active;active=next;hidden=nextHidden;
  if(!next){music.stop();return;}
  music.update({hidden,commentary:false,wipeout:false},typeof performance==='undefined'?0:performance.now());
  if(begin&&unlocked&&!hidden&&!silent)void music.unlock();
 }
 return {
  async unlock(){unlocked=true;if(active&&!hidden&&!silent)await music.unlock();},update,
  reset(){active=false;music.stop();},setMuted(v:boolean){muted=v;music.setMuted(v);},get muted(){return muted;},
  setVolume(v:number){music.setVolume(v);},
  get status(){const s=music.status;return {ready:silent||s.ready,unlocked,playing:!silent&&s.playing&&!muted,starts:s.trackStarts,error:s.error,selectedUrl:s.url,durations:[s.duration]};},
  dispose(){music.dispose();media.remove();},
 };
}
