import test from 'node:test';
import assert from 'node:assert/strict';
import {createSurfSoundtrack,SURF_SOUNDTRACK,soundtrackLevel,type MusicMedia} from './surf-soundtrack';

class Media implements MusicMedia {
 src='';preload='';loop=false;volume=1;muted=false;paused=true;currentTime=0;duration=120;readyState=4;
 onended:MusicMedia['onended']=null;onerror:MusicMedia['onerror']=null;
 plays=0;pauses=0;loads=0;failPlay=false;gate:Promise<void>|undefined;
 async play(){this.plays++;if(this.failPlay)throw new Error('Gesture required');this.paused=false;await this.gate;}
 pause(){this.pauses++;this.paused=true;}
 load(){this.loads++;this.currentTime=0;this.paused=true;}
 removeAttribute(name:string){if(name==='src')this.src='';}
 end(){this.paused=true;this.onended?.(new Event('ended'));}
}
const quiet={hidden:false,commentary:false,wipeout:false};
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};

test('gesture starts a single streamed song; all songs advance in order and loop',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);assert.equal(m.loads,0);assert.equal(m.preload,'none');
 await music.unlock();assert.equal(m.src,SURF_SOUNDTRACK[0].url);assert.equal(m.loop,false);
 const count=SURF_SOUNDTRACK.length;assert.equal(music.status.count,count);
 for(let i=1;i<=count*2;i++){m.end();await flush();assert.equal(m.src,SURF_SOUNDTRACK[i%count].url);}
 assert.equal(m.plays,count*2+1);assert.equal(music.status.trackStarts,count*2+1);
 music.dispose();
});
test('wipeout, paused gameplay and new rides leave the same song and playhead running',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);await music.unlock();m.currentTime=76;
 for(let i=0;i<600;i++)music.update({...quiet,wipeout:i>50&&i<350},i*1000/60);
 assert.equal(m.currentTime,76);assert.equal(m.plays,1);assert.equal(m.pauses,0);assert.equal(m.loads,1);
 assert.equal(music.status.index,0);assert.equal(music.status.playing,true);music.dispose();
});
test('wipeout ducks smoothly without stopping, then restores the user volume',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);await music.unlock();music.update(quiet,0);
 music.update({...quiet,wipeout:true},16);assert.ok(m.volume<.38&&m.volume>.38*.4);
 for(let i=2;i<30;i++)music.update({...quiet,wipeout:true},i*16);
 assert.ok(Math.abs(m.volume-.38*.4)<.001);
 for(let i=30;i<60;i++)music.update({...quiet,wipeout:true,commentary:true},i*16);
 assert.ok(Math.abs(m.volume-.38*.4)<.001,'Commentary does not change the wipeout mix');
 const ducked=m.volume;music.update(quiet,960);assert.ok(m.volume>ducked&&m.volume<.38);
 for(let i=61;i<500;i++)music.update(quiet,i*16);
 assert.ok(Math.abs(m.volume-.38)<.001);assert.equal(m.plays,1);assert.equal(m.pauses,0);music.dispose();
});
test('mute preserves the playhead and next-song still advances while muted',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);await music.unlock();m.currentTime=40;music.setMuted(true);
 assert.equal(m.muted,true);assert.equal(m.currentTime,40);assert.equal(m.paused,false);
 music.next();await flush();assert.equal(music.status.index,1);assert.equal(m.muted,true);
 music.setMuted(false);assert.equal(m.muted,false);assert.equal(m.plays,2);music.dispose();
});
test('hidden page pauses and resumes in place without replaying a track',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);await music.unlock();m.currentTime=67;
 music.update({...quiet,hidden:true},0);assert.equal(m.paused,true);
 music.update(quiet,1000);await flush();assert.equal(m.paused,false);assert.equal(m.currentTime,67);
 assert.equal(m.loads,1);assert.equal(music.status.trackStarts,1);music.dispose();
});
test('blocked autoplay waits for a gesture rather than retrying every frame or rewinding',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);m.failPlay=true;await music.unlock();
 assert.match(music.status.error,/Gesture/);m.currentTime=32;
 for(let i=0;i<100;i++)music.update(quiet,i*16);assert.equal(m.plays,1);
 m.failPlay=false;await music.unlock();assert.equal(music.status.error,'');assert.equal(m.loads,1);assert.equal(m.currentTime,32);
 music.dispose();
});
test('repeated unlocks and rapid next presses do not stack pending players',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);let release!:()=>void;m.gate=new Promise(r=>release=r);
 const ready=music.unlock();void music.unlock();music.next();music.next();assert.equal(m.plays,1);
 release();await ready;await flush();assert.equal(music.status.index,2);assert.equal(m.plays,2);assert.equal(m.paused,false);
 music.dispose();
});
test('visibility change during pending playback and disposal do not leak late music',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);let release!:()=>void;m.gate=new Promise(r=>release=r);
 const ready=music.unlock();music.update({...quiet,hidden:true},0);music.update(quiet,100);release();await ready;await flush();
 assert.equal(m.paused,false);assert.equal(m.loads,1);
 music.dispose();assert.equal(m.paused,true);assert.equal(m.src,'');assert.equal(m.onended,null);
 await music.unlock();music.next();music.update(quiet,200);assert.equal(m.src,'');
});
test('a failed song reports an error and can retry or skip without blocking the playlist',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);await music.unlock();m.onerror?.(new Event('error'));
 assert.match(music.status.error,/could not be loaded/);await music.unlock();assert.equal(m.loads,2);
 m.onerror?.(new Event('error'));music.next();await flush();assert.equal(music.status.index,1);assert.equal(music.status.error,'');
 music.dispose();
});
test('volume bounds and duck multipliers remain audible without forcing user volume upward',()=>{
 const m=new Media(),music=createSurfSoundtrack(m);music.setVolume(4);assert.equal(music.volume,1);
 music.setVolume(-1);assert.equal(music.volume,0);music.setVolume(NaN);assert.equal(music.volume,.38);
 assert.equal(soundtrackLevel(.6,true,false),.6);assert.equal(soundtrackLevel(.6,true,true),.24);assert.equal(soundtrackLevel(.6,false,true),.24);
 assert.equal(soundtrackLevel(0,true,true),0);music.dispose();
});
test('screen theme switches reuse one media stream without layering',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m,[{url:'/audio/arcade/menu/ryu-theme.mp3',title:'Ryu'}]);
 await music.unlock();assert.equal(m.src,'/audio/arcade/menu/ryu-theme.mp3');assert.equal(music.status.count,1);
 music.setTracks([{url:'/audio/arcade/menu/guile-theme.mp3',title:'Guile'}]);
 await flush();assert.equal(m.src,'/audio/arcade/menu/guile-theme.mp3');assert.equal(music.status.title,'Guile');assert.equal(music.status.count,1);assert.equal(music.status.trackStarts,2);
 music.setTracks([{url:'/audio/arcade/menu/guile-theme.mp3',title:'Guile'}]);assert.equal(music.status.trackStarts,2);
 music.dispose();
});


test('airtime fades music to a faint bed immediately and keeps the same song running',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);await music.unlock();music.update(quiet,0);m.currentTime=41;
 music.update({...quiet,airborne:true},16);
 assert.ok(m.volume<.30&&m.volume>.038,'First frame starts the fade, without a hard volume cut');
 for(let i=2;i<=15;i++)music.update({...quiet,airborne:true,commentary:true},i*16);
 assert.ok(Math.abs(m.volume-.038)<.002,'Airtime takes priority over commentary');
 assert.equal(music.status.duck,'airtime');
 music.next();await flush();music.update({...quiet,airborne:true},256);
 assert.ok(m.volume<.04,'A new song stays quiet during the flight');
 assert.equal(music.status.trackStarts,2);assert.equal(m.pauses,0);
 music.dispose();
});

test('landing restores user volume smoothly, and another air interrupts the recovery',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);await music.unlock();music.update(quiet,0);
 for(let i=1;i<=30;i++)music.update({...quiet,airborne:true},i*16);
 const low=m.volume;music.update(quiet,496);
 assert.equal(music.status.duck,'none');assert.ok(m.volume>low&&m.volume<.05);
 for(let i=32;i<=60;i++)music.update(quiet,i*16);
 const recovering=m.volume;assert.ok(recovering>.1&&recovering<.38);
 music.update({...quiet,airborne:true},976);assert.ok(m.volume<recovering);
 music.setVolume(.2);
 for(let i=62;i<=95;i++)music.update({...quiet,airborne:true},i*16);
 assert.ok(Math.abs(m.volume-.02)<.001,'Airtime is relative to the current user volume');
 for(let i=96;i<=500;i++)music.update(quiet,i*16);
 assert.ok(Math.abs(m.volume-.2)<.001);assert.equal(m.loads,1);assert.equal(m.plays,1);
 music.dispose();
});

test('airtime respects mute, visibility, zero volume and wipeout recovery',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);await music.unlock();music.update(quiet,0);m.currentTime=52;
 music.setMuted(true);music.update({...quiet,airborne:true,hidden:true},200);
 assert.equal(m.paused,true);assert.equal(m.muted,true);
 music.update({...quiet,airborne:true},400);await flush();assert.equal(m.paused,false);assert.equal(m.muted,true);
 assert.equal(m.currentTime,52);assert.equal(m.loads,1);
 for(let i=26;i<=60;i++)music.update({...quiet,airborne:true},i*16);
 const low=m.volume;
 music.update({...quiet,wipeout:true},976);assert.equal(music.status.duck,'wipeout');
 assert.ok(m.volume>low&&m.volume<.38*.4,'Failure hands back to the existing impact mix smoothly');
 assert.equal(soundtrackLevel(0,true,true,true),0);assert.equal(soundtrackLevel(.6,true,true,true),.06);
 music.setVolume(0);
 for(let i=62;i<=100;i++)music.update({...quiet,airborne:true},i*16);
 assert.ok(m.volume<.00001);music.dispose();
});


test('commentary does not duck music or change the playhead',async()=>{
 const m=new Media(),music=createSurfSoundtrack(m);await music.unlock();music.update(quiet,0);m.currentTime=28;
 for(let i=1;i<=120;i++)music.update({...quiet,commentary:i<90},i*16);
 assert.equal(m.volume,.38);assert.equal(music.status.duck,'none');
 assert.equal(m.currentTime,28);assert.equal(m.loads,1);assert.equal(m.pauses,0);
 for(let i=121;i<=150;i++)music.update({...quiet,commentary:true,airborne:true},i*16);
 assert.ok(Math.abs(m.volume-.038)<.001);assert.equal(music.status.duck,'airtime');
 music.dispose();
});

test('music boost and editable air level compose with mute, headroom and wipeout ducking',()=>{
 const normal={boost:0,airLevel:.1},boost={boost:50,airLevel:.5};
 assert.equal(soundtrackLevel(.4,false,false,false,normal),.4);
 assert(Math.abs(soundtrackLevel(.4,false,false,false,boost)-.6)<1e-9);
 assert(Math.abs(soundtrackLevel(.4,false,false,true,boost)-.3)<1e-9);
 assert.equal(soundtrackLevel(.9,false,false,false,boost),1,'boost stays within media volume limits');
 assert.equal(soundtrackLevel(.9,false,false,true,boost),.5,'air percentage is relative to capped normal level');
 assert.equal(soundtrackLevel(.4,false,false,true,{boost:0,airLevel:0}),0);
 assert.equal(soundtrackLevel(.4,false,false,true,{boost:0,airLevel:1}),.4);
 assert.equal(soundtrackLevel(0,false,false,true,boost),0);
 assert.equal(soundtrackLevel(.5,false,true,true,{boost:0,airLevel:1}),.2,'wipeout still reduces the mix');
});

test('all music boost steps scale the normal music and retain the chosen air percentage',()=>{
 for(const boost of [0,10,20,30,50]){
  const mix={boost,airLevel:.35},expected=.4*(1+boost/100);
  assert(Math.abs(soundtrackLevel(.4,false,false,false,mix)-expected)<1e-9);
  assert(Math.abs(soundtrackLevel(.4,false,false,true,mix)-expected*.35)<1e-9);
 }
});
