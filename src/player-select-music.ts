import {audioLibraryReady} from './audio-allocations';
import {screenPlaylist,createTrackOrder} from './audio-playlist';
import type {MusicMedia} from './surf-soundtrack';
import {ARCADE_AUDIO} from './arcade-audio';
export const PLAYER_SELECT_MUSIC=ARCADE_AUDIO.playerSelectTheme;
export const PLAYER_SELECT_MUSIC_VARIANTS=[PLAYER_SELECT_MUSIC] as const;
type SelectMusicOptions={random?:()=>number};

/** One menu-owned stream. The supplied selector clip is the sole source for
 * every mode, so changing screens cannot leave an older playlist underneath. */
export function createSelectMusic(media:MusicMedia,tracks:readonly string[]=[PLAYER_SELECT_MUSIC],options:SelectMusicOptions={} ){
 const config=screenPlaylist('screen:character-select',(tracks.length?tracks:[PLAYER_SELECT_MUSIC]).map(url=>({url,title:url})));
 const playlist=config.tracks.map(t=>t.url);
 const order=createTrackOrder(playlist.length,config.shuffle,options.random);
 const random=options.random??Math.random;
 let selectionGeneration=0;
 let index=0,lastIndex=-1,active=false,hidden=false,disposed=false,blocked=false,error='',pending:Promise<void>|undefined,level=0,ending=false;
 media.preload='auto';media.loop=playlist.length===1;media.volume=0;
 function chooseInitial(){
  if(config.custom){index=order.next();return;}
  if(playlist.length===1){index=0;lastIndex=0;return;}
  const value=Number(random());let next=Number.isFinite(value)?Math.floor(Math.max(0,Math.min(.999999,value))*playlist.length):0;
  if(next===lastIndex)next=(next+1)%playlist.length;
  index=next;lastIndex=next;
 }
 function select(){media.src=config.resolve(playlist[index]).url;media.preload='auto';media.loop=playlist.length===1;media.load();}
 function play(){
  if(disposed||!active||hidden||media.muted||blocked||pending||!media.paused)return pending??Promise.resolve();
  const attempt=media.play().then(()=>{if(disposed||!active||hidden)media.pause();else{blocked=false;error='';}}).catch(e=>{if(active&&!hidden&&!disposed){blocked=true;error=e instanceof Error?e.message:String(e);}});
  pending=attempt;void attempt.finally(()=>{if(pending===attempt)pending=undefined;});return attempt;
 }
 function next(){
  if(disposed||!active)return;
  index=config.custom?order.next():(index+1)%playlist.length;lastIndex=index;select();if(!hidden)void play();
 }
 media.onended=()=>next();
 return {
  start(){if(disposed)return;active=true;ending=false;level=0;chooseInitial();const token=++selectionGeneration;const begin=()=>{if(disposed||!active||token!==selectionGeneration)return;select();media.volume=0;media.currentTime=0;blocked=false;void play();};if(config.ready())void audioLibraryReady.then(begin);else begin();},
  unlock(){if(disposed||!active)return Promise.resolve();blocked=false;error='';return play();},
  update(dt:number,nextHidden:boolean,nextEnding:boolean){
   if(disposed)return;const wasHidden=hidden;hidden=nextHidden;ending=nextEnding;
   if(hidden){media.pause();return;}if(wasHidden)void play();
   const target=active&&!ending?.48:0;level+=(target-level)*(1-Math.exp(-Math.max(0,Math.min(dt,.1))/(ending?.10:.35)));media.volume=level*config.resolve(playlist[index]).volume;
  },
  stop(){selectionGeneration++;active=false;level=0;media.volume=0;media.pause();},
  setMuted(value:boolean){media.muted=value;if(!value){blocked=false;void play();}},
  get status(){return {playing:active&&!hidden&&!media.paused&&!media.muted,blocked,error,level,position:media.currentTime,duration:media.duration,loop:media.loop,index,count:playlist.length,track:playlist[index]};},
  dispose(){disposed=true;media.onended=null;this.stop();media.removeAttribute('src');media.load();},
 };
}
