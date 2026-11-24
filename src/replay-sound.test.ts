import test from 'node:test';
import assert from 'node:assert/strict';
import {clipSoundSegment,projectSoundSegments,scheduleSound,type ScheduledSound} from './replay-sound';
import {createEditProject,DEFAULT_REPLAY_CAMERA,makeStoredClip,prepareLibrary,type EditShot} from './clip-store';
import type {SessionReplayFrame} from './session-replay';

const frame=(time:number):SessionReplayFrame=>({time,worldTime:time,pose:new Float32Array([1]),target:[0,0,0],heading:0,waterLevel:0});
const sound=(start:number,seconds:number)=>({rate:1000,start,frames:seconds*1000,pcm:new Blob([new Int16Array(seconds*2000).fill(100).buffer])});
const clip=(start:number,end:number,heard=true)=>makeStoredClip(Array.from({length:(end-start)*10+1},(_,i)=>frame(start+i/10)),'Wave','manual',undefined,heard?sound(start,end-start):undefined);
const shot=(clipId:string,a:number,b:number,speed=1):EditShot=>({id:`${clipId}-${a}`,clipId,in:a,out:b,speed,camera:DEFAULT_REPLAY_CAMERA});

test('a clip carries its sound in its size, and storage keeps it (or drops a broken one)',()=>{
 const c=clip(0,10);assert.equal(c.bytes,clip(0,10,false).bytes+c.sound!.pcm.size);
 const broken={...clip(0,10),sound:{rate:0,start:0,frames:1,pcm:'x'}} as never;
 const saved=prepareLibrary({clips:[c,broken],projects:[]});
 assert.ok(saved.clips[0].sound);assert.equal(saved.clips[1].sound,undefined);
});
test('each shot plays its own stretch of sound at its speed, one after another; a silent clip leaves its gap',()=>{
 const a=clip(0,10),b=clip(20,30,false),c=clip(40,50),p=createEditProject();
 p.shots=[shot(a.id,2,6,.5),shot(b.id,21,23),shot(c.id,41,45,2)];
 const segments=projectSoundSegments(p,[a,b,c]);
 assert.deepEqual(segments.map(s=>[s.clipId,s.at,s.offset,s.duration,s.rate]),[[a.id,0,2,4,.5],[c.id,10,1,4,2]]);
});
test('sound that starts after the shot\'s in point comes in that much later',()=>{
 const c={...clip(0,10),sound:sound(1,9)};
 assert.deepEqual(clipSoundSegment(c,0,4,2),{at:.5,clipId:c.id,offset:0,duration:3,rate:2});
 assert.equal(clipSoundSegment(clip(0,10,false),0,4,1),undefined);
});
test('scheduling from the playhead skips what has played and fades every cut in and out',()=>{
 const started:number[][]=[],ramps:number[][]=[];
 const context={createBufferSource:()=>({playbackRate:{value:1},connect(){},disconnect(){},start:(...a:number[])=>started.push(a),stop(){}}),
  createGain:()=>({gain:{setValueAtTime(){},linearRampToValueAtTime:(v:number,t:number)=>ramps.push([v,t])},connect(){},disconnect(){}})} as unknown as BaseAudioContext;
 const buffer={} as AudioBuffer,segments:ScheduledSound[]=[{at:0,clipId:'a',offset:2,duration:4,rate:.5,buffer},{at:8,clipId:'b',offset:1,duration:4,rate:2,buffer}];
 scheduleSound(context,{} as AudioNode,segments,100,3);
 // 3 s into the first shot is 1.5 s of its recording at half speed; the second waits for 8 s.
 assert.deepEqual(started,[[103,3.5,2.5],[108,1,4]]);
 assert.deepEqual(ramps.slice(0,2).map(([v,t])=>[v,+t.toFixed(4)]),[[1,103.012],[0,108]]);
 started.length=0;scheduleSound(context,{} as AudioNode,segments,100,9);assert.deepEqual(started,[[109,3,2]]);
});
