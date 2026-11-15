/** The ride's music source, the player's pick in Pause → AUDIO:
 * - GAME: the game's soundtrack (surf-soundtrack.ts, the Audio Settings playlist).
 * - MY MUSIC: the player's own songs, a folder or files copied into this browser (my-music-library.ts). Until they add
 *   any, the game's soundtrack keeps playing. Plays through the same soundtrack player, so volume and ducking apply.
 * - APPLE MUSIC: the player's Apple Music playlists (apple-music.ts), in MusicKit's own player: never ducked or mixed.
 *   Until it's signed in with a playlist (or when this server has no developer token), the game's soundtrack plays.
 * - OFF: no game music anywhere in a session, for Spotify or anything else playing in its own app. Waves, sound effects
 *   and commentary stay.
 * (Spotify itself can't be built in: its developer policy rules out games, Nov 6 2026.) */
import type {BmRow} from './brush-menu';
import {createMyMusicLibrary,droppedFiles,type MyMusicLibrary} from './my-music-library';
import {createAppleMusic,type AppleMusic} from './apple-music';
import {SURF_SOUNDTRACK} from './surf-soundtrack';

export type MusicSource='game'|'mine'|'apple'|'off';
export const MUSIC_SOURCES:readonly {value:MusicSource;label:string}[]=[{value:'game',label:'Game'},{value:'mine',label:'My Music'},{value:'apple',label:'Apple Music'},{value:'off',label:'Off'}];
export const MUSIC_SOURCE_STORAGE='stab-music-source',MUSIC_SHUFFLE_STORAGE='stab-music-shuffle';
const GAMEPLAY_EVENT='screen:gameplay',MY_MUSIC_EVENT='player:my-music';
const isSource=(v:unknown):v is MusicSource=>MUSIC_SOURCES.some(s=>s.value===v);

/** What this needs of the ride's soundtrack player. */
export interface RideSoundtrack {setTracks(tracks:readonly {url:string;title:string}[],eventId?:string):void;next():void;unlock():Promise<void>;
 readonly volume:number;readonly muted:boolean;readonly status:{started:boolean;title:string}}
export interface PlayerMusicOptions {
 soundtrack:RideSoundtrack;
 /** Repaint the pause menu (songs added, Apple's playlists arrived). */
 refresh?:()=>void;
 storage?:Pick<Storage,'getItem'|'setItem'>|undefined;
 library?:MyMusicLibrary;
 apple?:AppleMusic;
 random?:()=>number;
}

export function createPlayerMusic(o:PlayerMusicOptions){
 const storage=o.storage,random=o.random??Math.random,refresh=()=>o.refresh?.();
 const read=(key:string)=>{try{return storage?.getItem(key)??null;}catch{return null;}};
 const write=(key:string,value:string)=>{try{storage?.setItem(key,value);}catch{/* The pick still holds this session. */}};
 let source:MusicSource=isSource(read(MUSIC_SOURCE_STORAGE))?read(MUSIC_SOURCE_STORAGE) as MusicSource:'game';
 let shuffle=read(MUSIC_SHUFFLE_STORAGE)==='on',note='',confirmClear=0,applied='',adding=false,disposed=false;
 const library=o.library??createMyMusicLibrary();
 const apple=o.apple??createAppleMusic(undefined,()=>refresh());
 apple.setShuffle(shuffle);

 /** Put the right playlist on the soundtrack player: the player's songs (shuffled if asked), else the game's. */
 function applyTracks(){
  if(disposed)return;
  const mine=source==='mine'&&library.count>0;
  const key=mine?`mine:${library.revision}:${shuffle}`:'game';
  if(key===applied)return;applied=key;
  if(!mine){o.soundtrack.setTracks(SURF_SOUNDTRACK,GAMEPLAY_EVENT);return;}
  const songs=library.playlist();
  if(shuffle)for(let i=songs.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[songs[i],songs[j]]=[songs[j],songs[i]];}
  o.soundtrack.setTracks(songs,MY_MUSIC_EVENT);
 }
 const libraryReady=library.ready().then(()=>{applyTracks();refresh();});

 function setSource(next:MusicSource){
  if(next===source)return;
  const was=source;source=next;write(MUSIC_SOURCE_STORAGE,next);note='';confirmClear=0;
  if(was==='apple')void apple.stop();
  if(next==='apple')void apple.start();
  applyTracks();
  // A menu press is a user gesture: let the soundtrack player start (it stays quiet until the ride is back on).
  if(next==='game'||next==='mine')void o.soundtrack.unlock();
  refresh();
 }
 function setShuffle(on:boolean){shuffle=on;write(MUSIC_SHUFFLE_STORAGE,on?'on':'off');apple.setShuffle(on);applyTracks();refresh();}
 async function addSongs(files:readonly File[]){
  if(!files.length||adding)return;
  adding=true;note=`Adding ${files.length} file${files.length===1?'':'s'}…`;refresh();
  try{
   const r=await library.add(files);
   const skipped=r.skipped.length?` Skipped ${r.skipped.length}: ${r.skipped.slice(0,3).map(s=>`${s.name.split('/').pop()} (${s.reason})`).join(', ')}${r.skipped.length>3?'…':''}.`:'';
   note=r.added?`Added ${r.added} song${r.added===1?'':'s'}.${skipped}`:`No songs added.${skipped}`;
   applyTracks();if(r.added)void o.soundtrack.unlock();
  }catch(e){note='Couldn’t add those songs: '+(e instanceof Error?e.message:String(e));}
  finally{adding=false;refresh();}
 }
 async function clearSongs(){
  if(!confirmClear||Date.now()>confirmClear){confirmClear=Date.now()+4000;refresh();return;}
  confirmClear=0;await library.clear();note='Your songs are gone from this browser (the files on your computer are untouched).';applyTracks();refresh();
 }

 // The file pickers live in the pause dialog (mount), so the modal doesn't make them inert.
 const pickers=typeof document==='undefined'?undefined:(()=>{
  const box=document.createElement('div');box.hidden=true;box.className='my-music-pickers';
  const folder=Object.assign(document.createElement('input'),{type:'file',multiple:true});folder.setAttribute('webkitdirectory','');folder.setAttribute('aria-label','Add a folder of songs');
  const files=Object.assign(document.createElement('input'),{type:'file',multiple:true,accept:'audio/*,.mp3,.m4a,.aac,.flac,.ogg,.opus,.wav'});files.setAttribute('aria-label','Add songs');
  for(const input of [folder,files])input.onchange=()=>{const picked=[...input.files??[]];input.value='';void addSongs(picked);};
  box.append(folder,files);return {box,folder,files};
 })();

 const mineHidden=()=>source!=='mine',appleHidden=()=>source!=='apple';
 const appleTakesOver=()=>apple.state==='ready'&&!!apple.playlistId;
 const untilThen=' The game’s soundtrack plays until then.';
 const mb=(bytes:number)=>bytes>=1e9?`${(bytes/1e9).toFixed(1)} GB`:`${Math.max(1,Math.round(bytes/1e6))} MB`;
 const mineLine=()=>{
  if(note)return note;
  if(!library.count)return 'No songs yet: add a folder or some files from this computer. They’re copied into this browser and never uploaded. The game’s soundtrack plays until then.';
  return `${library.count} song${library.count===1?'':'s'} in this browser · ${mb(library.bytes)}${o.soundtrack.status.started?` · ♪ ${o.soundtrack.status.title}`:''}`;
 };
 const appleLine=()=>{
  const now=apple.nowPlaying;
  switch(apple.state){
   case 'off':case 'loading':return 'Loading Apple Music…';
   case 'unavailable':return apple.error+untilThen;
   case 'signed-out':return (apple.error||'Connect your Apple Music account (an Apple Music subscription is needed).')+untilThen;
   case 'connecting':return 'Finish signing in in Apple’s window…';
   case 'error':return apple.error+untilThen;
   case 'ready':return now?.title?`♪ ${now.title}${now.artist?` — ${now.artist}`:''} · Apple Music${apple.userPaused?' (paused)':''}`:apple.error?apple.error+(appleTakesOver()?'':untilThen):'Pick a playlist, then head back to the waves.';
  }
 };
 const gesture='Use a click or the keyboard for this one: browsers only open it from a click or a key press, not a controller button.';
 const rows:BmRow[]=[
  {kind:'section',id:'pause-music-section',label:'Music'},
  {kind:'choice',id:'pause-music-source',label:'Music Source',options:MUSIC_SOURCES,get:()=>source,set:v=>{if(isSource(v))setSource(v);},def:'game',
   help:()=>source==='game'?'The game’s soundtrack.':source==='mine'?'Your own songs from this computer, kept in this browser. Volume, Nature Mode and the air and wipeout dips work as with the game’s music.':source==='apple'?'Your Apple Music playlists. Apple’s music plays as it is: no dips under airs or wipeouts.':'No game music. Play Spotify, Apple Music or anything else in its own app; waves, sound effects and commentary stay on.'},
  {kind:'note',id:'pause-my-music-status',hidden:mineHidden,text:mineLine},
  {kind:'action',id:'pause-my-music-folder',label:'Add A Folder',mark:'↗',hidden:mineHidden,help:`Pick a folder of songs (MP3, AAC/M4A, FLAC, Ogg, WAV); its subfolders come too. You can also drop a folder onto this menu. ${gesture}`,run:()=>pickers?.folder.click()},
  {kind:'action',id:'pause-my-music-files',label:'Add Songs',mark:'↗',hidden:mineHidden,help:`Pick one or more song files. ${gesture}`,run:()=>pickers?.files.click()},
  {kind:'action',id:'pause-music-connect-apple',label:'Connect Apple Music',mark:'↗',hidden:()=>appleHidden()||!['signed-out','error'].includes(apple.state),help:`Opens Apple’s sign-in. ${gesture}`,run:()=>void apple.connect()},
  {kind:'note',id:'pause-apple-status',hidden:appleHidden,text:appleLine},
  {kind:'choice',id:'pause-apple-playlist',label:'Playlist',hidden:()=>appleHidden()||apple.state!=='ready'||!apple.playlists.length,options:()=>apple.playlists.length?apple.playlists.map(p=>({value:p.id,label:p.name})):[{value:'',label:'—'}],get:()=>apple.playlistId,set:v=>apple.choose(String(v)),help:'Your Apple Music library’s playlists. It starts when you stop on one.'},
  {kind:'action',id:'pause-apple-play',label:()=>apple.playing?'Pause Apple Music':'Play Apple Music',mark:'',hidden:()=>appleHidden()||apple.state!=='ready'||!apple.playlistId,help:'Plays while you surf; pauses with the game. Pausing here keeps it paused until you press Play.',run:()=>void apple.toggle().then(refresh)},
  {kind:'action',id:'pause-music-next',label:'Next Song',mark:'',hidden:()=>source==='mine'?!library.count:source==='apple'?apple.state!=='ready'||!apple.playlistId:true,help:'Skip to the next song.',run:()=>{if(source==='apple')void apple.skip();else{o.soundtrack.next();void o.soundtrack.unlock();}refresh();}},
  {kind:'choice',id:'pause-music-shuffle',label:'Shuffle',options:[{value:true,label:'On'},{value:false,label:'Off'}],get:()=>shuffle,set:v=>setShuffle(!!v),hidden:()=>source==='mine'?library.count<2:source==='apple'?apple.state!=='ready':true,help:()=>source==='apple'?'Shuffle your playlist.':'Play your songs in a random order, or in folder and track order.'},
  {kind:'action',id:'pause-my-music-clear',label:()=>confirmClear&&Date.now()<confirmClear?'Press Again To Remove All Songs':'Remove All Songs',mark:'',hidden:()=>mineHidden()||!library.count,help:'Takes your songs out of this browser. The files on your computer stay where they are.',run:()=>void clearSongs()},
  {kind:'action',id:'pause-apple-disconnect',label:'Disconnect Apple Music',mark:'',hidden:()=>appleHidden()||apple.state!=='ready',help:'Signs this browser out of Apple Music.',run:()=>void apple.disconnect().then(refresh)},
  {kind:'note',id:'pause-music-off-note',hidden:()=>source!=='off',text:'Game music is off. Play your own music in another app; waves, sound effects and commentary stay on.'},
 ];

 if(source==='apple')void apple.start();
 let lastVolume=-1,lastMuted:boolean|undefined;
 const drag=(e:DragEvent)=>{if(source!=='mine'||!e.dataTransfer?.types.includes('Files'))return;e.preventDefault();e.dataTransfer.dropEffect='copy';};
 const drop=(e:DragEvent)=>{if(source!=='mine'||!e.dataTransfer?.types.includes('Files'))return;e.preventDefault();void droppedFiles(e.dataTransfer).then(addSongs);};
 let mountedOn:HTMLElement|undefined;
 return {
  rows,
  get source(){return source;},
  setSource,
  libraryReady,
  library,apple,
  /** The pause dialog: the file pickers go inside it, and a folder dropped on it is added. */
  mount(root:HTMLElement){mountedOn=root;if(pickers)root.append(pickers.box);root.addEventListener('dragover',drag);root.addEventListener('drop',drop);},
  /** Whether the game's ride soundtrack keeps quiet: Apple Music has a playlist to play instead, or the player turned
   * music off. Until Apple Music is signed in with a playlist, the game's soundtrack plays on. */
  get hidesRideSoundtrack(){return source==='off'||source==='apple'&&appleTakesOver();},
  /** Whether every game music bed keeps quiet (pause, replays, the session desk…). */
  get silent(){return source==='off';},
  /** Each soundtrack update: whether the ride would have music now. Cheap when nothing changed. */
  update(rideMusicOn:boolean){
   if(source!=='apple')return;
   apple.setWanted(rideMusicOn);
   const volume=o.soundtrack.volume,muted=o.soundtrack.muted;
   if(volume!==lastVolume){lastVolume=volume;apple.setVolume(volume);}
   if(muted!==lastMuted){lastMuted=muted;apple.setMuted(muted);}
  },
  /** A click or key press anywhere: start Apple Music if the browser held it back for want of one. */
  unlock(){if(source==='apple')apple.resume();},
  addSongs,
  dispose(){disposed=true;apple.dispose();pickers?.box.remove();mountedOn?.removeEventListener('dragover',drag);mountedOn?.removeEventListener('drop',drop);},
 };
}
export type PlayerMusic=ReturnType<typeof createPlayerMusic>;
