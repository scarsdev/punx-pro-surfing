/** APPLE MUSIC: the player's own Apple Music playlists as the ride's music, through MusicKit on the Web (v3).
 *
 * Apple's terms (Apple Developer Program License Agreement 3.3.6 D, read Nov 6 2026) shape all of this:
 * - MusicKit JS loads as its own script from Apple's CDN, only once the player picks Apple Music. It is never bundled
 *   into the game's build or re-hosted.
 * - The player starts playback and always has play, pause and skip (the pause menu's AUDIO tab).
 * - The music is never modified, mixed or synced with other content. It plays in MusicKit's own player, outside the
 *   game's audio graph: no air or wipeout ducking, no underwater filter, and it never reaches replay exports.
 * - It needs a developer token (functions/api/musickit-token.ts signs one; local dev: scripts/musickit-token-plugin.ts)
 *   and the player's own Apple Music subscription. */
export const MUSICKIT_SCRIPT='https://js-cdn.music.apple.com/musickit/v3/musickit.js';
export const MUSICKIT_TOKEN_PATH='/api/musickit-token';
export const APPLE_MUSIC_APP={name:'PUNX Pro Surfing',build:'1.0.0'};

/** The slice of MusicKit v3 the game uses. */
export interface MusicKitArtwork {url:string;width?:number;height?:number}
export interface MusicKitItem {title?:string;artistName?:string;attributes?:{name?:string;artistName?:string;artwork?:MusicKitArtwork}}
export interface MusicKitInstance {
 isAuthorized:boolean;isPlaying:boolean;volume:number;shuffleMode:number;repeatMode:number;nowPlayingItem?:MusicKitItem|null;
 authorize():Promise<string|void>;unauthorize():Promise<void>;
 setQueue(options:{playlist:string;startPlaying?:boolean}):Promise<unknown>;
 play():Promise<void>;pause():Promise<void>|void;stop?():Promise<void>|void;skipToNextItem():Promise<void>;
 addEventListener(name:string,listener:()=>void):void;removeEventListener(name:string,listener:()=>void):void;
 api:{music(path:string,query?:Record<string,string|number>):Promise<{data:{data?:{id:string;attributes?:{name?:string;artwork?:MusicKitArtwork}}[];next?:string}}>};
}
export interface MusicKitGlobal {configure(options:{developerToken:string;app:{name:string;build:string}}):Promise<MusicKitInstance>|MusicKitInstance;getInstance():MusicKitInstance}
export interface ApplePlaylist {id:string;name:string;artwork?:string}
export type AppleMusicState='off'|'loading'|'unavailable'|'signed-out'|'connecting'|'ready'|'error';
export interface AppleMusicDeps {
 /** The developer token, or undefined when this server has none (Apple Music isn't set up here). */
 token():Promise<string|undefined>;
 /** MusicKit itself, once Apple's script has loaded. */
 musicKit():Promise<MusicKitGlobal>;
 /** Waits between a playlist stepped past and the one played (‹ › runs through many). */
 settleMs?:number;
}

export function artworkUrl(art:MusicKitArtwork|undefined,size=160){return art?.url?art.url.replace('{w}',String(size)).replace('{h}',String(size)):undefined;}

export function createAppleMusic(deps:AppleMusicDeps=browserDeps(),onChange:()=>void=()=>{}){
 let state:AppleMusicState='off',error='',kit:MusicKitInstance|undefined,starting:Promise<void>|undefined;
 let playlists:ApplePlaylist[]=[],playlistId='',queued='',shuffle=false,volume=.38,muted=false;
 // wanted: the ride would have music now. userPaused: the player pressed Pause; only Play starts it again.
 let wanted=false,userPaused=false,settle=0,disposed=false;
 const changed=()=>{if(!disposed)onChange();};
 const fail=(message:string,next:AppleMusicState='error')=>{state=next;error=message;changed();};
 const applyVolume=()=>{if(kit)kit.volume=muted?0:volume;};
 const listen=()=>{for(const name of ['playbackStateDidChange','nowPlayingItemDidChange','authorizationStatusDidChange'])kit!.addEventListener(name,onKitEvent);};
 function onKitEvent(){if(kit&&!kit.isAuthorized&&(state==='ready')){state='signed-out';playlists=[];}changed();}

 /** Load MusicKit and configure it (no sign-in yet), so Connect can open Apple's sign-in straight from the press. */
 function start(){
  return starting??=(async()=>{
   state='loading';error='';changed();
   try{
    const token=await deps.token();
    if(!token){fail('Apple Music isn’t set up on this server yet.','unavailable');return;}
    const MusicKit=await deps.musicKit();
    kit=await MusicKit.configure({developerToken:token,app:APPLE_MUSIC_APP});
    listen();applyVolume();
    if(kit.isAuthorized){state='ready';await loadPlaylists();}else state='signed-out';
    changed();
   }catch(e){starting=undefined;fail('Apple Music couldn’t load: '+(e instanceof Error?e.message:String(e)));}
  })();
 }
 async function loadPlaylists(){
  if(!kit)return;
  try{
   const found:ApplePlaylist[]=[];let path:string|undefined='/v1/me/library/playlists';
   for(let page=0;path&&page<4;page++){
    const r:Awaited<ReturnType<MusicKitInstance['api']['music']>>=await kit.api.music(path,page?{}:{limit:100});
    for(const p of r.data.data??[])found.push({id:p.id,name:p.attributes?.name||'Untitled playlist',artwork:artworkUrl(p.attributes?.artwork)});
    path=r.data.next;
   }
   playlists=found;
   if(!playlists.some(p=>p.id===playlistId))playlistId=playlists[0]?.id??'';
   error=playlists.length?'':'No playlists in your Apple Music library yet.';
  }catch(e){error='Couldn’t read your playlists: '+(e instanceof Error?e.message:String(e));}
  changed();
 }
 async function queue(id:string){
  if(!kit||!id||id===queued)return;
  queued=id;
  try{kit.shuffleMode=shuffle?1:0;kit.repeatMode=2;await kit.setQueue({playlist:id,startPlaying:false});error='';}
  catch(e){queued='';error='That playlist won’t play: '+(e instanceof Error?e.message:String(e));changed();return;}
  // A browser holding playback back until a click or key press isn't an error: resume() tries again on the next one.
  if(wanted&&!userPaused)await kit.play().catch(()=>{});
  changed();
 }
 async function sync(){
  if(!kit||state!=='ready')return;
  if(wanted&&!userPaused){if(playlistId&&queued!==playlistId)await queue(playlistId);else if(queued&&!kit.isPlaying)await kit.play().catch(()=>{});}
  else if(kit.isPlaying)await kit.pause();
 }
 return {
  get state(){return state;},get error(){return error;},get playlists(){return playlists;},get playlistId(){return playlistId;},
  get shuffle(){return shuffle;},get userPaused(){return userPaused;},
  get playing(){return !!kit?.isPlaying;},
  get nowPlaying(){const item=kit?.nowPlayingItem;if(!item)return undefined;return {title:item.title??item.attributes?.name??'',artist:item.artistName??item.attributes?.artistName??'',artwork:artworkUrl(item.attributes?.artwork,300)};},
  start,
  /** Apple's sign-in window. Call it straight from a click or key press, or the browser blocks the window. */
  async connect(){
   if(state==='off'||state==='error'&&!kit){await start();}
   if(!kit||state==='unavailable')return;
   state='connecting';error='';changed();
   try{await kit.authorize();}catch(e){fail('Apple Music sign-in didn’t finish: '+(e instanceof Error?e.message:String(e)),'signed-out');return;}
   if(!kit.isAuthorized){fail('Apple Music sign-in didn’t finish.','signed-out');return;}
   state='ready';userPaused=false;changed();await loadPlaylists();await sync();
  },
  async disconnect(){if(!kit)return;wanted=false;await Promise.resolve(kit.pause()).catch(()=>{});await kit.unauthorize().catch(()=>{});playlists=[];playlistId=queued='';state='signed-out';changed();},
  /** Pick a playlist. Stepping through them with ‹ › only plays the one the player stops on. */
  choose(id:string){if(!playlists.some(p=>p.id===id))return;playlistId=id;clearTimeout(settle);settle=setTimeout(()=>{void queue(id);},deps.settleMs??700) as unknown as number;changed();},
  setShuffle(on:boolean){shuffle=on;if(kit)kit.shuffleMode=on?1:0;changed();},
  /** Play / Pause from the menu: the player's own choice, kept until they press it again. */
  async toggle(){if(!kit||state!=='ready')return;if(kit.isPlaying){userPaused=true;await kit.pause();}else{userPaused=false;if(queued!==playlistId)await queue(playlistId);else await kit.play();}changed();},
  async skip(){if(!kit||!queued)return;try{await kit.skipToNextItem();}catch{/* The end of a playlist without repeat. */}changed();},
  /** Whether the ride wants music now (not paused, not on results, not Nature Mode, the tab visible). */
  setWanted(next:boolean){if(next===wanted)return;wanted=next;void sync();},
  /** A click or key press: start the music if the browser held it back for want of one. */
  resume(){if(wanted&&!userPaused)void sync();},
  setVolume(v:number){volume=Math.max(0,Math.min(1,v));applyVolume();},
  setMuted(m:boolean){muted=m;applyVolume();},
  /** Stop for good (switching to another music source). */
  async stop(){wanted=false;clearTimeout(settle);if(kit?.isPlaying)await kit.pause();},
  dispose(){disposed=true;clearTimeout(settle);if(kit){for(const name of ['playbackStateDidChange','nowPlayingItemDidChange','authorizationStatusDidChange'])kit.removeEventListener(name,onKitEvent);void Promise.resolve(kit.pause()).catch(()=>{});}},
 };
}
export type AppleMusic=ReturnType<typeof createAppleMusic>;

/** The real thing: the token from this server, MusicKit from Apple's CDN as its own <script>. */
export function browserDeps():AppleMusicDeps{
 let script:Promise<MusicKitGlobal>|undefined;
 return {
  async token(){
   const r=await fetch(MUSICKIT_TOKEN_PATH,{cache:'no-store',credentials:'same-origin'});
   if(r.status===404||r.status===501)return undefined;
   if(!r.ok)throw Error('the token server answered '+r.status);
   const body=await r.json() as {token?:string};
   return body.token||undefined;
  },
  musicKit(){
   const w=window as Window&{MusicKit?:MusicKitGlobal};
   return script??=new Promise<MusicKitGlobal>((resolve,reject)=>{
    if(w.MusicKit){resolve(w.MusicKit);return;}
    const done=()=>{if(w.MusicKit)resolve(w.MusicKit);else reject(Error('MusicKit didn’t start'));};
    document.addEventListener('musickitloaded',done,{once:true});
    const tag=document.createElement('script');tag.src=MUSICKIT_SCRIPT;tag.async=true;
    tag.onerror=()=>{script=undefined;reject(Error('Apple’s MusicKit script didn’t load (offline or blocked?)'));};
    document.head.append(tag);
   });
  },
 };
}
