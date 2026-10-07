import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {SAND_SLAM_REASON,SAND_THROW,WALL_STEP,createSurfWipeout} from './surf-wipeout';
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
// The player (Oct 2026): ridden into the beach, the shorebreak throws the surfer up onto the dry sand.
test('thrown by the shorebreak, the surfer is carried in and lies on the dry sand, not under it',()=>{
 const w=createSurfWipeout(),beach=(x:number,z:number)=>z>-80?.9+(z+80)*.05:undefined;
 w.setGround(beach);w.start(new T.Vector3(100,.2,-100),new T.Quaternion(),8,1,defaults,SAND_SLAM_REASON);
 let landedOnSand=false;
 for(let i=0;i<120*(SAND_THROW.carry+1)&&!w.finished;i++){
  w.step(1/120,26+i/120,defaults);landedOnSand||=w.onSand;
  assert([...w.riderPosition,...w.boardPosition].every(Number.isFinite));
 }
 assert(landedOnSand,'washed up onto the sand');assert(w.finished);assert.equal(w.phase,'Thrown up the beach');
 const ground=beach(w.riderPosition.x,w.riderPosition.z)!;
 assert(w.riderPosition.y>ground-1,`on the sand, not buried in it (${w.riderPosition.y.toFixed(2)} vs ${ground.toFixed(2)})`);
 assert(w.boardPosition.y>=beach(w.boardPosition.x,w.boardPosition.z)!-.01,'the board lies on it too');
 assert(w.riderPosition.distanceTo(w.boardPosition)>.3,'sprawled, not back on the board');
 // Without a beach the same throw is an ordinary wipeout in the water.
 const sea=createSurfWipeout();sea.start(new T.Vector3(100,.2,-100),new T.Quaternion(),8,1,defaults);
 for(let i=0;i<1200&&!sea.finished;i++)sea.step(1/120,26+i/120,defaults);
 assert.equal(sea.onSand,false);assert.equal(sea.phase,'Back on board');
});
// The player (Oct 2026): the Rock is solid. Carried at it, the surfer stops against its face.
test('carried at a rock the surfer is held against its face, never lifted onto its top',()=>{
 const rock=(_x:number,z:number)=>z>-90&&z<-60?9:undefined;
 for(const reason of [SAND_SLAM_REASON,'Caught inside']){
  const w=createSurfWipeout();w.setGround(rock);w.start(new T.Vector3(100,.2,-100),new T.Quaternion(),8,1,defaults,reason);
  let closest=-Infinity;
  for(let i=0;i<120*(SAND_THROW.carry+1)&&!w.finished;i++){
   w.step(1/120,26+i/120,defaults);closest=Math.max(closest,w.boardPosition.z);
   assert(w.boardPosition.z<-90&&w.riderPosition.z<-89,`held off the face (${reason}: board ${w.boardPosition.z.toFixed(2)}, rider ${w.riderPosition.z.toFixed(2)})`);
   assert(w.riderPosition.y<4&&w.boardPosition.y<4,`never on its top (${reason})`);
   assert([...w.riderPosition,...w.boardPosition].every(Number.isFinite));
  }
  assert(w.finished,reason);assert(closest>-91,`carried right up to it (${closest.toFixed(2)})`);
 }
 // A beach's step up out of the water is no wall: the earlier test's throw still lands on the sand.
 assert(WALL_STEP>.9);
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
