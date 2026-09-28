import {projectAudio} from './audio-project';
import {musicMixOrDefault,DEFAULT_MUSIC_MIX,type MusicMix} from './music-mix';
import {audioLibraryReady} from './audio-allocations';
import {screenPlaylist,createTrackOrder} from './audio-playlist';
export const SURF_SOUNDTRACK=[
 {url:'/audio/music/foto-viva-nicola-conte-remix.mp3',title:'Foto Viva (Nicola Conte Remix)'},
 {url:'/audio/music/escravos-do-jo-da-lata.mp3',title:'Friends from Rio — Escravos do Jo (Da Lata)'},
 {url:'/audio/music/pearl-jam-wma.mp3',title:'Pearl Jam — W.M.A.'},
 {url:'/audio/music/sirocco.mp3',title:'Sirocco'},
 {url:'/audio/music/alone-in-kyoto.mp3',title:'Alone in Kyoto'},
 {url:'/audio/music/boards-of-canada-dayvan-cowboy.mp3',title:'Boards of Canada — Dayvan Cowboy'},
 {url:'/audio/music/cardinal-sin.mp3',title:'Cardinal Sin'},
 {url:'/audio/music/good-times-mono.mp3',title:'Good Times (Mono Version)'},
 {url:'/audio/music/lou-reed-street-hassle.mp3',title:'Lou Reed — Street Hassle'},
 {url:"/audio/music/in-the-jaws-of-life.mp3",title:"In the Jaws of Life"},
 {url:"/audio/music/take-me-back-slowed-reverbed.mp3",title:"Take Me Back — Slowed / Reverbed"},
 {url:"/audio/music/armand-hammer-alchemist-calypso-gene.mp3",title:"Armand Hammer & The Alchemist — Calypso Gene (feat. Silka & Cleo Reed)"},
 {url:"/audio/music/armand-hammer-dont-lose-your-job.mp3",title:"Armand Hammer — Don't Lose Your Job"},
] as const;
export interface SoundtrackMix {hidden:boolean;commentary:boolean;wipeout:boolean;airborne?:boolean}
/** Leave a faint musical bed during launch/flight; the separate ride, wind and
 * board effect players retain their own mix. Use wall time, including slow-mo. */
export const AIRTIME_MUSIC_LEVEL=DEFAULT_MUSIC_MIX.airLevel;
// Commentary stays at the selected music level for the current mix trial.
export const soundtrackLevel=(volume:number,_commentary:boolean,wipeout:boolean,airborne=false,mix:MusicMix=musicMixOrDefault(projectAudio()?.musicMix))=>Math.min(1,volume*(1+mix.boost/100))*Math.min(airborne?mix.airLevel:1,wipeout?.4:1);
export interface MusicMedia {
 src:string;preload:string;loop:boolean;volume:number;muted:boolean;paused:boolean;currentTime:number;duration:number;readyState:number;
 onended:((event:Event)=>void)|null;onerror:((event:Event|string)=>void)|null;
 play():Promise<void>;pause():void;load():void;removeAttribute(name:string):void;
}

/** One streamed element for long songs: no full-playlist PCM decode and no
 * additional audio context. This lifetime belongs to the page, never the ride.
 * Muting, pausing gameplay, wiping out and restarting never seek the music.
 * Hiding the page pauses/resumes at its current position. */
export function createSurfSoundtrack(media:MusicMedia,tracks:readonly {url:string;title:string}[]=SURF_SOUNDTRACK,eventId='screen:gameplay'){
 if(!tracks.length)throw new Error('The soundtrack needs at least one song');
 let config=screenPlaylist(eventId,tracks),order=createTrackOrder(config.tracks.length,config.shuffle);
 let playlist=config.tracks,index=order.next(),started=false,disposed=false,hidden=false,blocked=false,loadFailed=false,error='',pending:Promise<void>|undefined;
 let volume=.38,level=volume,commentary=false,wipeout=false,airborne=false,lastTime:number|undefined,generation=0,trackStarts=0;
 media.preload='none';media.loop=false;media.volume=volume;
 function select(){generation++;loadFailed=false;media.src=config.resolve(playlist[index].url).url;media.preload='auto';media.load();trackStarts++;}
 function play(){
  if(disposed||!started||hidden||blocked||pending||!media.paused)return pending??Promise.resolve();
  const token=generation;
  const attempt=media.play().then(()=>{
   if(disposed||hidden||!started)media.pause();else if(token===generation)error='';
  }).catch(e=>{
   // Replacing a source or hiding during an in-flight play can abort normally.
   if(disposed||hidden||token!==generation)return;
   blocked=true;error=e instanceof Error?e.message:String(e);
  });
  pending=attempt;
  void attempt.finally(()=>{if(pending===attempt){pending=undefined;if(token!==generation&&!disposed)void play();}});
  return attempt;
 }
 function next(){
  if(disposed)return;
  index=order.next();blocked=false;error='';
  if(started){select();void play();}
 }
 media.onended=()=>next();
 media.onerror=()=>{if(!disposed){loadFailed=true;blocked=true;error='Song could not be loaded. Retry music or choose the next song.';}};
 return {
  async unlock(){
   if(disposed)return;
   if(config.ready())await audioLibraryReady;if(disposed)return;blocked=false;error='';
   if(!started){started=true;select();}else if(loadFailed){loadFailed=false;media.load();}
   await play();
  },
  stop(){if(disposed)return;started=false;blocked=false;generation++;media.pause();media.volume=0;level=0;},
  next,
  /** Replace the active playlist without creating a second media stream. */
  setTracks(nextTracks:readonly {url:string;title:string}[],nextEventId=eventId){
   if(disposed||!nextTracks.length)return;
   const nextConfig=screenPlaylist(nextEventId,nextTracks);
   if(nextEventId===eventId&&nextConfig.tracks.length===playlist.length&&nextConfig.tracks.every((track,i)=>track.url===playlist[i].url&&track.title===playlist[i].title))return;
   eventId=nextEventId;config=nextConfig;playlist=config.tracks;order=createTrackOrder(playlist.length,config.shuffle);index=order.next();blocked=false;loadFailed=false;error='';
   if(started){select();void play();}
  },
  update(mix:SoundtrackMix,now:number){
   if(disposed)return;
   const wasHidden=hidden;hidden=mix.hidden;commentary=mix.commentary;wipeout=mix.wipeout;airborne=!!mix.airborne;
   if(hidden&&!wasHidden)generation++; // Ignore a pending play aborted by visibility.
   const dt=lastTime===undefined?0:Math.max(0,Math.min(.25,(now-lastTime)/1000));lastTime=now;
   const target=soundtrackLevel(volume,commentary,wipeout,airborne);
   // Fast, click-free takeoff dip (~150 ms); gradual recovery after touchdown.
   const fadeSeconds=target<level?(airborne?.045:.07):1.1;
   level+=(target-level)*(1-Math.exp(-dt/fadeSeconds));
   media.volume=Math.max(0,Math.min(1,level))*config.resolve(playlist[index].url).volume;
   if(hidden){if(!media.paused)media.pause();}else if(wasHidden)void play();
  },
  setVolume(value:number){volume=Number.isFinite(value)?Math.max(0,Math.min(1,value)):.38;},
  setMuted(value:boolean){media.muted=value;},
  get muted(){return media.muted;},
  get volume(){return volume;},
  get status(){return {started,playing:started&&!media.paused&&!hidden,muted:media.muted,ready:media.readyState>=2,
   index,count:playlist.length,title:playlist[index].title,url:playlist[index].url,trackStarts,position:media.currentTime,duration:media.duration,level:media.volume,
   duck:airborne?'airtime':wipeout?'wipeout':'none',error};},
  dispose(){if(disposed)return;disposed=true;generation++;media.onended=media.onerror=null;media.pause();media.removeAttribute('src');media.load();},
 };
}
