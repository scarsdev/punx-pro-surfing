import test from 'node:test';
import assert from 'node:assert/strict';
import {createMyMusicLibrary,pickSongs,songTitle,audioType,type MyMusicStore,type MyTrack} from './my-music-library';
import {createAppleMusic,artworkUrl,type MusicKitInstance,type MusicKitGlobal} from './apple-music';
import {signMusicKitToken,musicKitTokenResponse,musicKitKeyFrom} from './musickit-token';
import {createPlayerMusic,MUSIC_SOURCE_STORAGE,type RideSoundtrack} from './player-music';
import {SURF_SOUNDTRACK} from './surf-soundtrack';

const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
const song=(name:string,size=1000,type='audio/mpeg',folder?:string)=>{const f=new File([new Uint8Array(size)],name,{type});if(folder)Object.defineProperty(f,'webkitRelativePath',{value:`${folder}/${name}`});return f;};
function memoryStore():MyMusicStore&{rows:Map<string,MyTrack>}{const rows=new Map<string,MyTrack>();return {rows,all:async()=>[...rows.values()],put:async t=>{rows.set(t.id,t);},remove:async id=>{rows.delete(id);},clear:async()=>{rows.clear();}};}
const urls=()=>{let n=0;const revoked:string[]=[];return {revoked,create:()=>`blob:song-${n++}`,revoke:(u:string)=>{revoked.push(u);}};};

test('song titles drop extensions, track numbers and underscores but keep names that start with a number',()=>{
 assert.equal(songTitle('01 - Dayvan Cowboy.mp3'),'Dayvan Cowboy');
 assert.equal(songTitle('Album/07. Street_Hassle.flac'),'Street Hassle');
 assert.equal(songTitle('1-03 Sirocco.m4a'),'Sirocco');
 assert.equal(songTitle('2Pac - Changes.mp3'),'2Pac - Changes');
 assert.equal(songTitle('.mp3'),'Untitled');
 // A blank browser type is read from the extension.
 assert.equal(audioType({name:'a.flac',type:''}),'audio/flac');assert.equal(audioType({name:'cover.jpg',type:'image/jpeg'}),'');
});

test('picking songs keeps playable audio in album order and says why the rest were skipped',()=>{
 const files=[song('10 Ten.mp3',10,'audio/mpeg','Album'),song('2 Two.mp3',10,'audio/mpeg','Album'),song('cover.jpg',10,'image/jpeg','Album'),song('._2 Two.mp3',10,'audio/mpeg','Album'),
  song('Track.aiff',10,'audio/aiff'),song('Empty.mp3',0),song('Old.mp3',10)];
 const {keep,skipped}=pickSongs(files,[{id:'x',name:'Old.mp3',path:'Old.mp3',type:'audio/mpeg',size:10,added:0}],t=>t!=='audio/aiff');
 assert.deepEqual(keep.map(f=>f.name),['2 Two.mp3','10 Ten.mp3']);
 assert.deepEqual(Object.fromEntries(skipped.map(s=>[s.name,s.reason])),{'Album/cover.jpg':'not an audio file','Track.aiff':'this browser can’t play it','Empty.mp3':'empty file','Old.mp3':'already added'});
});

test('my music library stores songs, plays them from object URLs and forgets them on clear',async()=>{
 const store=memoryStore(),u=urls(),lib=createMyMusicLibrary(store,u);
 await lib.ready();assert.equal(lib.count,0);
 const r=await lib.add([song('B.mp3',200),song('A.mp3',100)],()=>true);
 assert.equal(r.added,2);assert.equal(lib.count,2);assert.equal(lib.bytes,300);assert.equal(store.rows.size,2);
 assert.deepEqual(lib.playlist().map(t=>t.title),['A','B']);
 const firstUrls=lib.playlist().map(t=>t.url);assert.deepEqual(lib.playlist().map(t=>t.url),firstUrls,'one object URL per song');
 const rev=lib.revision;assert.equal((await lib.add([song('A.mp3',100)],()=>true)).added,0);assert.equal(lib.revision,rev,'nothing new, same playlist');
 // A fresh page reads the same songs back.
 const again=createMyMusicLibrary(store,urls());await again.ready();assert.deepEqual(again.list().map(t=>t.name),['A.mp3','B.mp3']);
 await lib.clear();assert.equal(lib.count,0);assert.equal(store.rows.size,0);assert.deepEqual(u.revoked.sort(),firstUrls.sort());
 // Full storage skips the song with a reason instead of throwing.
 const full=createMyMusicLibrary({...memoryStore(),put:async()=>{throw new DOMException('quota','QuotaExceededError');}},urls());
 assert.deepEqual((await full.add([song('C.mp3')],()=>true)).skipped,[{name:'C.mp3',reason:'browser storage is full'}]);
});

async function testKey(){
 const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']) as CryptoKeyPair;
 const pkcs8=new Uint8Array(await crypto.subtle.exportKey('pkcs8',pair.privateKey));
 const pem=`-----BEGIN PRIVATE KEY-----\n${Buffer.from(pkcs8).toString('base64').match(/.{1,64}/g)!.join('\n')}\n-----END PRIVATE KEY-----`;
 return {pem,publicKey:pair.publicKey};
}
const decode=(part:string)=>JSON.parse(Buffer.from(part,'base64url').toString('utf8'));

test('the developer token is an ES256 JWT Apple can verify, short-lived and tied to the page origin',async()=>{
 const {pem,publicKey}=await testKey(),now=Date.UTC(2026,10,6);
 const {token,expires}=await signMusicKitToken({teamId:'ABCDE12345',keyId:'KEY1234567',privateKey:pem},{now,origins:['https://stab-world-tour.pages.dev']});
 const [h,p,sig]=token.split('.');
 assert.deepEqual(decode(h),{alg:'ES256',kid:'KEY1234567',typ:'JWT'});
 const payload=decode(p);assert.equal(payload.iss,'ABCDE12345');assert.equal(payload.iat,now/1000);assert.deepEqual(payload.origin,['https://stab-world-tour.pages.dev']);
 assert.ok(payload.exp>payload.iat&&payload.exp-payload.iat<=15777000,'Apple caps tokens at six months');assert.equal(expires,payload.exp*1000);
 assert.equal(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,Buffer.from(sig,'base64url'),new TextEncoder().encode(`${h}.${p}`)),true);
 await assert.rejects(signMusicKitToken({teamId:'nope',keyId:'KEY1234567',privateKey:pem}),/Team ID/);
});

test('the token endpoint says when Apple Music is not set up, and reads a key pasted with \\n newlines',async()=>{
 assert.equal((await musicKitTokenResponse({},'https://x.test/api/musickit-token')).status,404);
 const {pem}=await testKey();
 const env={APPLE_MUSIC_TEAM_ID:'ABCDE12345',APPLE_MUSIC_KEY_ID:'KEY1234567',APPLE_MUSIC_PRIVATE_KEY:pem.replace(/\n/g,'\\n')};
 assert.ok(musicKitKeyFrom(env)!.privateKey.includes('\n'));
 const r=await musicKitTokenResponse(env,'http://127.0.0.1:5173/api/musickit-token');
 assert.equal(r.status,200);assert.deepEqual(decode(String(r.body.token).split('.')[1]).origin,['http://127.0.0.1:5173']);
});

function fakeKit(authorized=false){
 const listeners=new Set<()=>void>(),calls:string[]=[];
 const kit:MusicKitInstance&{calls:string[]}={calls,isAuthorized:authorized,isPlaying:false,volume:1,shuffleMode:0,repeatMode:0,nowPlayingItem:null,
  async authorize(){calls.push('authorize');kit.isAuthorized=true;return 'user-token';},async unauthorize(){calls.push('unauthorize');kit.isAuthorized=false;},
  async setQueue(o){calls.push('queue:'+o.playlist);kit.nowPlayingItem={title:'Song',artistName:'Artist',attributes:{artwork:{url:'https://a/{w}x{h}.jpg'}}};},
  async play(){calls.push('play');kit.isPlaying=true;listeners.forEach(l=>l());},async pause(){calls.push('pause');kit.isPlaying=false;},async skipToNextItem(){calls.push('next');},
  addEventListener:(_n,l)=>{listeners.add(l);},removeEventListener:(_n,l)=>{listeners.delete(l);},
  api:{music:async(path)=>({data:path.startsWith('/v1/me/library/playlists')?{data:[{id:'p.one',attributes:{name:'Dawn Patrol'}},{id:'p.two',attributes:{name:'Heat'}}]}:{data:[]}})}};
 const global:MusicKitGlobal={configure:async()=>kit,getInstance:()=>kit};
 return {kit,global};
}

test('apple music: connect, pick a playlist, play with the ride and pause with the game, the player’s Pause wins',async()=>{
 const {kit,global}=fakeKit();
 const apple=createAppleMusic({token:async()=>'dev-token',musicKit:async()=>global,settleMs:0});
 await apple.start();assert.equal(apple.state,'signed-out');
 await apple.connect();assert.equal(apple.state,'ready');assert.deepEqual(apple.playlists.map(p=>p.name),['Dawn Patrol','Heat']);assert.equal(apple.playlistId,'p.one');
 apple.setVolume(.5);assert.equal(kit.volume,.5);apple.setMuted(true);assert.equal(kit.volume,0);apple.setMuted(false);
 apple.setWanted(true);await flush();assert.deepEqual(kit.calls.slice(-2),['queue:p.one','play']);assert.equal(kit.repeatMode,2,'the playlist loops');
 assert.equal(apple.nowPlaying?.title,'Song');assert.equal(apple.nowPlaying?.artwork,'https://a/300x300.jpg');
 apple.setWanted(false);await flush();assert.equal(kit.isPlaying,false);
 apple.setWanted(true);await flush();assert.equal(kit.isPlaying,true);
 await apple.toggle();assert.equal(kit.isPlaying,false);assert.equal(apple.userPaused,true);
 apple.setWanted(false);apple.setWanted(true);apple.resume();await flush();assert.equal(kit.isPlaying,false,'stays paused until Play');
 await apple.toggle();assert.equal(kit.isPlaying,true);
 apple.choose('p.two');await new Promise(r=>setTimeout(r,5));await flush();assert.ok(kit.calls.includes('queue:p.two'));
 await apple.skip();assert.equal(kit.calls.at(-1),'next');
 await apple.disconnect();assert.equal(apple.state,'signed-out');assert.equal(kit.isAuthorized,false);
 assert.equal(artworkUrl(undefined),undefined);
});

test('apple music without a developer token says it isn’t set up, never loads Apple’s script, and the game’s music plays on',async()=>{
 let loaded=false;const apple=createAppleMusic({token:async()=>undefined,musicKit:async()=>{loaded=true;return fakeKit().global;}});
 await apple.start();assert.equal(apple.state,'unavailable');assert.match(apple.error,/isn’t set up/);assert.equal(loaded,false);
 await apple.connect();assert.equal(apple.state,'unavailable');
 const music=createPlayerMusic({soundtrack:fakeSoundtrack(),storage:memoryStorage(),library:createMyMusicLibrary(memoryStore(),urls()),apple});
 music.setSource('apple');assert.equal(music.hidesRideSoundtrack,false);
 const note=music.rows.find(r=>'id'in r&&r.id==='pause-apple-status');assert.ok(note?.kind==='note'&&typeof note.text==='function'&&/plays until then/.test(note.text()));
 music.dispose();
});

function fakeSoundtrack(){
 const sets:{titles:string[];event?:string}[]=[];let unlocked=0,skipped=0;
 const s:RideSoundtrack&{sets:typeof sets;unlocked:number;skipped:number}={sets,get unlocked(){return unlocked;},get skipped(){return skipped;},volume:.38,muted:false,status:{started:true,title:'Sirocco'},
  setTracks(tracks,eventId){sets.push({titles:tracks.map(t=>t.title),event:eventId});},next(){skipped++;},async unlock(){unlocked++;}};
 return s;
}
const memoryStorage=()=>{const m=new Map<string,string>();return {m,getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};};

test('music source: my songs replace the ride soundtrack, Apple Music and Off silence it, the pick is remembered',async()=>{
 const soundtrack=fakeSoundtrack(),storage=memoryStorage(),{kit,global}=fakeKit(true);
 const apple=createAppleMusic({token:async()=>'dev-token',musicKit:async()=>global,settleMs:0});
 const library=createMyMusicLibrary(memoryStore(),urls());
 const music=createPlayerMusic({soundtrack,storage,library,apple,random:()=>0});
 await music.libraryReady;
 assert.equal(music.source,'game');assert.equal(music.hidesRideSoundtrack,false);
 const row=(id:string)=>music.rows.find(r=>'id'in r&&r.id===id)!;const shown=(id:string)=>!row(id).hidden?.();
 assert.equal(shown('pause-my-music-folder'),false);
 // My Music with no songs: the game's soundtrack plays on.
 music.setSource('mine');assert.equal(storage.m.get(MUSIC_SOURCE_STORAGE),'mine');assert.equal(shown('pause-my-music-folder'),true);assert.equal(shown('pause-music-next'),false);
 assert.deepEqual(soundtrack.sets.at(-1),{titles:SURF_SOUNDTRACK.map(t=>t.title),event:'screen:gameplay'});
 await music.addSongs([song('01 Alpha.mp3'),song('02 Beta.mp3'),song('03 Gamma.mp3')]);
 assert.deepEqual(soundtrack.sets.at(-1),{titles:['Alpha','Beta','Gamma'],event:'player:my-music'});assert.ok(soundtrack.unlocked>0);
 assert.equal(shown('pause-music-next'),true);assert.equal(shown('pause-music-shuffle'),true);
 const shuffle=row('pause-music-shuffle');if(shuffle.kind==='choice')shuffle.set(true);
 assert.deepEqual(soundtrack.sets.at(-1)?.titles,['Beta','Gamma','Alpha'],'shuffled');
 const next=row('pause-music-next');if(next.kind==='action')next.run();assert.equal(soundtrack.skipped,1);
 // Apple Music: the ride soundtrack keeps quiet and Apple plays while the ride would have music.
 music.setSource('apple');assert.equal(music.hidesRideSoundtrack,false,'the game’s music plays while Apple Music loads');assert.equal(music.silent,false);
 await flush();await flush();assert.equal(apple.state,'ready');assert.equal(music.hidesRideSoundtrack,true);
 music.update(true);await flush();assert.equal(kit.isPlaying,true);assert.equal(kit.volume,.38);
 music.update(false);await flush();assert.equal(kit.isPlaying,false);
 music.update(true);await flush();
 // Off: Apple stops and every game music bed keeps quiet.
 music.setSource('off');await flush();assert.equal(kit.isPlaying,false);assert.equal(music.silent,true);assert.equal(music.hidesRideSoundtrack,true);assert.equal(shown('pause-music-off-note'),true);
 // The next page comes back on the same pick.
 const reloaded=createPlayerMusic({soundtrack:fakeSoundtrack(),storage,library,apple:createAppleMusic({token:async()=>undefined,musicKit:async()=>global})});
 assert.equal(reloaded.source,'off');
 music.dispose();reloaded.dispose();
});
