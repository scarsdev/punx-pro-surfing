import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createSurfWipeout} from './surf-wipeout';
import {defaults} from './wave';
for(const height of [.05,6])test(`wipeout from ${height}m separates board, impacts once and recovers`,()=>{
 const w=createSurfWipeout();w.start(new T.Vector3(100,height,-100),new T.Quaternion(),8,1,defaults);
 let crossings=0,wasHit=false,maxSeparation=0;
 for(let i=0;i<1200&&!w.finished;i++){
  w.step(1/120,26+i/120,defaults);
  if(w.impact&&!wasHit)crossings++;wasHit=w.impact;
  maxSeparation=Math.max(maxSeparation,w.riderPosition.distanceTo(w.boardPosition));
  assert([...w.riderPosition,...w.boardPosition,...w.riderQuaternion].every(Number.isFinite));
 }
 assert.equal(crossings,1);assert(maxSeparation>1);assert(w.finished);
 assert(w.riderPosition.distanceTo(w.boardPosition)<1e-8);assert(w.riderQuaternion.angleTo(w.boardQuaternion)<1e-8);
 assert.equal(w.clipTime,3.2);assert.equal(w.phase,'Back on board');
 w.clear();assert.equal(w.active,false);assert.equal(w.impact,false);assert.equal(w.finished,false);
});
test('pause does not move the fall and restarting clears old impact',()=>{
 const w=createSurfWipeout(),p=new T.Vector3(100,.05,-100),q=new T.Quaternion();w.start(p,q,8,-1,defaults);
 for(let i=0;i<100;i++)w.step(1/120,26+i/120,defaults);
 const before=[w.elapsed,...w.riderPosition,...w.boardPosition];
 w.step(0,40,defaults);assert.deepEqual([w.elapsed,...w.riderPosition,...w.boardPosition],before);
 assert(w.impact);w.start(p,q,8,-1,defaults);assert.equal(w.impact,false);assert.equal(w.elapsed,0);assert.deepEqual(w.riderPosition,p);
});

import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createV4ClipController} from './surf-v4-animation';
test('baked wipeout has a complete finite 3.2 second skeleton sequence and interrupts entry',async()=>{
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const file=readFileSync(new URL('../public/assets/surfer-v4/surfer-wipeout.glb',import.meta.url)),size=file.readUInt32LE(12);
 const json=JSON.parse(file.subarray(20,20+size).toString());
 json.buffers[0].uri='data:application/octet-stream;base64,'+file.subarray(28+size).toString('base64');
 delete json.images;delete json.textures;json.materials=json.materials.map(()=>({}));
 const gltf=await new GLTFLoader().parseAsync(JSON.stringify(json),'');
 const clip=gltf.animations.find(c=>c.name==='Wipeout');assert(clip);assert(Math.abs(clip.duration-3.2)<1e-5);
 for(const track of clip.tracks)assert([...track.values].every(Number.isFinite),track.name);
 for(const bone of ['pelvis','calf_l','calf_r','lowerarm_l','lowerarm_r','hand_l','hand_r'])assert(clip.tracks.some(t=>t.name.startsWith(bone+'.')),bone);
 const c=createV4ClipController({Trim:2.4,PaddleToStand:3.25,Wipeout:clip.duration});c.reset(true);
 const f=c.update({dt:.1,age:.1,lean:0,compression:0,power:0,grab:0,u:.2,yawRate:0,stanceSign:1,aerial:{phase:'wipeout',time:.1,progress:0,impact:0,spin:0}});
 assert.equal(f.clipName,'Wipeout');
});
