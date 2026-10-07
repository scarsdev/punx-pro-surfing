import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {sampleSessionReplay,type SessionReplayFrame} from './session-replay';
import {DEFAULT_REPLAY_CAMERA,makeStoredClip,normalizeShot,type ReplayCameraOptions} from './clip-store';
import {applyStudioCamera,flyPoseAt,flyPoseOf} from './replay-studio-camera';
import {flyLook} from './fly-camera';

// The player (Oct 2026): "make the fly around work in replay mode so i can capture the most amazing angles of
// tricks i do for the game promo videos". The replay studio's fly camera: a pose, a recorded move, tracking.
const frame=(time:number):SessionReplayFrame=>({time,worldTime:time+10,pose:new Float32Array([time,2,3]),target:[time*4,1,-20],heading:0,waterLevel:0});
const sample=(t:number)=>sampleSessionReplay([frame(0),frame(5)],t)!;
const fly=(extra:Partial<ReplayCameraOptions['fly']&object>={}):ReplayCameraOptions=>({...structuredClone(DEFAULT_REPLAY_CAMERA),mode:'fly',fov:62,fly:{pose:[3,8,4,.6,-.3],track:false,...extra}});

test('a flown camera stands where it was left, looking where it looked, with its own lens',()=>{
 const camera=new PerspectiveCamera(50,1.6,.1,1000);applyStudioCamera(camera,sample(2),fly());
 assert.deepEqual(camera.position.toArray(),[3,8,4]);assert.equal(camera.fov,62);
 assert.ok(camera.getWorldDirection(new Vector3()).distanceTo(flyLook(.6,-.3))<1e-9,'the yaw and pitch it was flown to');
 // Read back, the same pose: a shot started from any camera keeps that view.
 const pose=flyPoseOf(camera);pose.forEach((v,i)=>assert.ok(Math.abs(v-[3,8,4,.6,-.3][i])<1e-9));
});

test('tracking keeps the rider in the middle of the frame wherever the camera is',()=>{
 const camera=new PerspectiveCamera(50,1.6,.1,1000);
 for(const t of [0,1.5,4]){applyStudioCamera(camera,sample(t),fly({track:true}));
  const rider=new Vector3(...sample(t).target);rider.y+=.65;const seen=rider.clone().project(camera);
  assert.ok(Math.abs(seen.x)<1e-6&&Math.abs(seen.y)<1e-6,`centred at ${t} s`);}
});

test('a recorded move plays back at the clip\'s own times, eased between keys and held at its ends',()=>{
 const path=[1,0,5,0,0,0, 2,10,5,0,1,0, 3,10,5,10,1,.5];
 const f={pose:[0,0,0,0,0] as [number,number,number,number,number],path,track:false};
 assert.deepEqual(flyPoseAt(f,.2),[0,5,0,0,0],'held before it starts');
 assert.deepEqual(flyPoseAt(f,1.5),[5,5,0,.5,0]);assert.deepEqual(flyPoseAt(f,2.5),[10,5,5,1,.25]);
 assert.deepEqual(flyPoseAt(f,9),[10,5,10,1,.5],'held after it ends');
 // Scrubbed backwards and forwards, the same frame: the export renders exactly what was flown.
 const camera=new PerspectiveCamera(50,1.6,.1,1000),options={...fly(),fly:f};
 applyStudioCamera(camera,sample(2.5),options);const at=camera.matrixWorld.clone();
 applyStudioCamera(camera,sample(4.9),options);applyStudioCamera(camera,sample(.1),options);applyStudioCamera(camera,sample(2.5),options);
 assert.deepEqual(camera.matrixWorld.elements,at.elements);
});

test('shots keep their fly camera through saving, and a broken one falls back to an ordinary camera',()=>{
 const clip=makeStoredClip(Array.from({length:51},(_,i)=>frame(i/10)),'Air','big-air');
 const kept=normalizeShot({id:'a',clipId:clip.id,in:0,out:5,speed:.5,camera:fly({path:[0,1,2,3,0,0,1,2,2,3,.1,0]})},clip);
 assert.equal(kept.camera.mode,'fly');assert.deepEqual(kept.camera.fly?.pose,[3,8,4,.6,-.3]);assert.equal(kept.camera.fly?.path?.length,12);
 const copy=structuredClone(kept);copy.camera.fly!.pose[0]=99;assert.equal(kept.camera.fly?.pose[0],3,'its own copy');
 const broken=normalizeShot({id:'b',clipId:clip.id,in:0,out:5,speed:1,camera:{...fly(),fly:{pose:[1,2,Number.NaN,0,0],track:false}}},clip);
 assert.notEqual(broken.camera.mode,'fly');assert.equal(broken.camera.fly,undefined);
 const odd=normalizeShot({id:'c',clipId:clip.id,in:0,out:5,speed:1,camera:fly({path:[0,1,2,3,0]})},clip);
 assert.equal(odd.camera.mode,'fly');assert.equal(odd.camera.fly?.path,undefined,'a cut-short move is dropped, the pose kept');
});
