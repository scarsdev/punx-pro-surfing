import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {SELECT_SHOW,closeUp,landing,lockDrop,selectCamera,spoutFall,spoutRise} from './select-show';
import {createSelectPose} from './player-select-pose';
import {boardBearing} from './select-boards';

test('the spout covers the swap: full height before the surfer changes, gone when he has stood up',()=>{
 assert.equal(spoutRise(0),0);assert.equal(spoutRise(SELECT_SHOW.rise),1);assert.ok(spoutRise(SELECT_SHOW.rise/2)>.7,'up fast');
 assert.equal(spoutFall(-1),0);assert.equal(spoutFall(0),0);assert.equal(spoutFall(SELECT_SHOW.fall),1);
 assert.equal(landing(0),1);assert.equal(landing(SELECT_SHOW.stand),0);assert.equal(landing(9),0);
 for(let t=0,last=1;t<=1;t+=.02){const now=landing(t);assert.ok(now<=last+1e-9,'he only rises');last=now;}
 assert.ok(SELECT_SHOW.stand>=SELECT_SHOW.fall,'still rising as the water clears');
});
test('the camera: wide on a fresh surfer, in on his face when left alone, down to his feet on lock-in',()=>{
 assert.equal(closeUp(0),0);assert.equal(closeUp(SELECT_SHOW.closeStart-.01),0);
 const held=SELECT_SHOW.closeStart+SELECT_SHOW.closeEase+1;assert.equal(closeUp(held),1);assert.equal(closeUp(held+SELECT_SHOW.closeCycle),1,'it comes round again');
 assert.equal(closeUp(SELECT_SHOW.closeStart+2*SELECT_SHOW.closeEase+SELECT_SHOW.closeHold+1),0,'and backs out between');
 assert.equal(lockDrop(0),0);assert.equal(lockDrop(SELECT_SHOW.dropStart),0,'the salute first');assert.equal(lockDrop(SELECT_SHOW.dropEnd),1);
 assert.ok(SELECT_SHOW.lock>SELECT_SHOW.dropEnd+.3,'the words are read before the screen closes');
 const wide=selectCamera({aspect:1,time:3,close:0,drop:0,facing:1});
 // The wide shot the screen always had, from a little higher (the beach round the pool lies open under it).
 assert.ok(Math.abs(wide.position[0]+5.3*.42)<1e-9&&Math.abs(wide.position[1]-1.45)<1e-9&&Math.abs(wide.position[2]-5.3*.91)<1e-9);assert.deepEqual(wide.target,[0,.8,0]);
 const near=selectCamera({aspect:1,time:3,close:1,drop:0,facing:1}),feet=selectCamera({aspect:1,time:3,close:1,drop:1,facing:1});
 assert.ok(Math.hypot(near.position[0],near.position[2])<3.2&&near.target[1]>1.2,'head and chest');
 assert.ok(feet.target[1]<.4&&feet.position[1]<1.5,'low over the pedestal');
 for(const k of [0,.3,.7,1])for(const v of selectCamera({aspect:.5,time:1,close:k,drop:1-k,facing:-1}).position)assert.ok(Number.isFinite(v));
});
test('the board stage: the camera backs off to the quiver, each board in a place of its own round the pedestal',()=>{
 const wide=selectCamera({aspect:1,time:3,close:0,drop:0,facing:1}),rack=selectCamera({aspect:1,time:3,close:0,drop:1,facing:1,board:1});
 assert.ok(Math.hypot(rack.position[0],rack.position[2])>Math.hypot(wide.position[0],wide.position[2])+1&&rack.position[1]>wide.position[1],'back and up');
 for(let place=0;place<5;place++){
  const bearings=[0,1,2,3,4].map(i=>boardBearing(i-place));
  assert.ok(Math.abs(bearings[place]-48*Math.PI/180)<1e-9,'the chosen board front right');
  for(let i=0;i<5;i++)for(let j=i+1;j<5;j++)assert.ok(Math.abs(Math.atan2(Math.sin(bearings[i]-bearings[j]),Math.cos(bearings[i]-bearings[j])))>.5,'no two boards share a place');
 }
 assert.ok(Math.abs(boardBearing(-.001)-boardBearing(.001))<.01,'and the ring turns without a jump');
 assert.ok(SELECT_SHOW.boardLock>SELECT_SHOW.boardFlash+.6,'BOARD LOCKED is read before the white-out');
});
test('the landing crouch keeps the feet on the board and every limb in reach, down to its deepest',async()=>{
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url),json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`);
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{constructor(public type:string){}}});
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 model.updateMatrixWorld(true);const box=new T.Box3().setFromObject(model);model.scale.multiplyScalar(1.78/(box.max.y-box.min.y));model.updateMatrixWorld(true);
 const pose=createSelectPose(model),y=(n:string)=>pose.rests.get(n)!.bone.getWorldPosition(new T.Vector3()).y;
 try{
  pose.sample(.4,1,0,0);const standing={hips:y('pelvis'),head:y('Head'),hand:y('hand_l')};
  for(let variant=0;variant<8;variant++)for(let land=0;land<=1.001;land+=.125){
   pose.sample(.4,variant,0,land);assert.ok(pose.reachError<.001,`out of reach at land ${land}: ${pose.reachError}`);
   ['l','r'].forEach((side,i)=>assert.ok(pose.rests.get(`foot_${side}`)!.bone.getWorldPosition(new T.Vector3()).distanceTo(pose.feet[i])<1e-5,'Foot drift'));
  }
  pose.sample(.4,1,0,1);
  assert.ok(standing.hips-y('pelvis')>.22,'hips well down');assert.ok(standing.head-y('Head')>.22,'head down with them');assert.ok(standing.hand-y('hand_l')>.25,'hands low');
  assert.ok(y('pelvis')>.35&&y('hand_l')>.2,'not through the board');
 }finally{model.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());}});}
});
