import test from 'node:test';
import assert from 'node:assert/strict';
import {createSelectMusic,PLAYER_SELECT_MUSIC} from './player-select-music';
import type {MusicMedia} from './surf-soundtrack';
function media(){return {src:'',preload:'',loop:false,volume:0,muted:false,paused:true as boolean,currentTime:0,duration:29,readyState:4,onended:null,onerror:null,play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;},load(){},removeAttribute(){}} satisfies MusicMedia;}
test('menu music loops, survives navigation, fades during lock-in and stops before VS',async()=>{
 const audio=media(),music=createSelectMusic(audio);music.start();await music.unlock();assert.equal(audio.src,PLAYER_SELECT_MUSIC);assert.equal(audio.loop,true);
 for(let i=0;i<90;i++)music.update(1/60,false,false);assert.ok(audio.volume>.47);audio.currentTime=13;
 music.update(.1,false,false);assert.equal(audio.currentTime,13);
 for(let i=0;i<36;i++)music.update(1/60,false,true);assert.ok(audio.volume<.002);music.stop();assert.equal(audio.paused,true);assert.equal(audio.volume,0);
 music.start();assert.equal(audio.currentTime,0);music.dispose();
});
test('hidden menus pause and resume their music position; mute remains independent',async()=>{
 const audio=media(),music=createSelectMusic(audio);music.start();await music.unlock();audio.currentTime=8;music.update(.1,true,false);assert.equal(audio.paused,true);
 music.update(.1,false,false);await music.unlock();assert.equal(audio.paused,false);assert.equal(audio.currentTime,8);
 music.setMuted(true);assert.equal(audio.muted,true);music.dispose();
});
test('a delayed autoplay result cannot restart music after the menu has closed',async()=>{
 const audio=media();let release:()=>void=()=>{};audio.play=()=>new Promise<void>(r=>{release=()=>{audio.paused=false;r();};});
 const music=createSelectMusic(audio);music.start();music.stop();release();await Promise.resolve();await Promise.resolve();assert.equal(audio.paused,true);assert.equal(music.status.playing,false);music.dispose();
});
