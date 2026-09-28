import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createHumanoidRide} from './humanoid-ride';
import {createSurfArmDrag,wallDragInputs,dragWallTarget} from './surf-arm-drag';
import {defaults,peelPosition,waveLifecycle} from './wave';
import {faceContact} from './surf-contact';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {stanceRideInput} from './surfer-stance';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';
import {placeV4Stance} from './surf-v4-stance';
import {authoredRideOrientation} from './surf-authored-frame';
import {handWetness} from './surf-water-contact';
const V=()=>new T.Vector3();

async function fixture(){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const base=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',base),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,base)).toString('base64'));
 delete json.images;delete json.textures;json.materials=json.materials.map(()=>({}));
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 const rig=createHumanoidPopup(model),wave=new T.Group(),board=new T.Group();
 wave.add(board);board.add(rig.root);
 return {rig,wave,board,ride:createHumanoidRide(rig),drag:createSurfArmDrag(rig,wave)};
}

test('wall buttons follow travel left/right on either wave, not natural/goofy handedness',()=>{
 assert.deepEqual(wallDragInputs(1,0,1),{inside:1,curtain:0});
 assert.deepEqual(wallDragInputs(0,1,-1),{inside:1,curtain:0});
 assert.deepEqual(wallDragInputs(1,0,-1),{inside:0,curtain:1});
 for(const direction of [-1,1])assert.deepEqual(wallDragInputs(1,1,direction),{inside:1,curtain:1});
});

test('left/right wall mapping follows travel after turning back toward the foam',()=>{
 for(const direction of [-1,1])for(const heading of [0,.7,Math.PI,-Math.PI]){
  const right=new T.Vector3(Math.cos(heading)*direction,0,-Math.sin(heading)).cross(new T.Vector3(0,1,0));
  for(const [left,rhs] of [[1,0],[0,1]]){
   const request=wallDragInputs(left,rhs,direction,heading);
   const wallDirection=new T.Vector3(0,0,request.inside?-1:1);
   assert.ok(wallDirection.dot(right)*(rhs?1:-1)>0,`wrong wall: direction ${direction}, heading ${heading}, left ${left}`);
  }
 }
});

test('holding a wall reach cannot latch the wrong arm as the rider turns',async()=>{
 const {rig,wave,board,ride,drag}=await fixture();
 const point=(n:string)=>wave.worldToLocal(rig.model.getObjectByName(n)!.getWorldPosition(V()));
 try{
  for(const direction of [-1,1])for(const sign of [-1,1] as const){
   drag.clear();wave.scale.x=direction;rig.root.scale.z=sign;
   const s={...defaults,height:4.2},time=26,c=faceContact(peelPosition(waveLifecycle(time,s).peelTime,s)-3,.189,time,s);
   for(const heading of [0,Math.PI,0]){
    drag.restore();
    const along=c.along.clone().multiplyScalar(Math.cos(heading)).addScaledVector(c.across,Math.sin(heading));
    const side=V().crossVectors(along,c.normal);
    board.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(along,c.normal,side));
    board.position.copy(c.position).addScaledVector(c.normal,.04);
    ride.update(stanceRideInput({lean:0,compression:.25,rearLoad:.5,gravityUp:[along.y,c.normal.y,side.y]},sign));
    const result=drag.update(1,1,time,s);
    const inside=point('upperarm_l').z<point('upperarm_r').z?'l':'r';
    assert.equal(result.insideHand,inside,'use the shoulder on the wall side, not a cached arm');
    for(const arm of ['l','r']){
     const reach=point(`middle_03_${arm}`).sub(point(`upperarm_${arm}`));
     assert.ok(reach.z*(arm===inside?-1:1)>.35,`arm ${arm} crossed the body instead of reaching sideways`);
     assert.ok(Math.abs(reach.y)<.15,'Christ-air reach stays at shoulder height');
    }
   }
  }
 }finally{drag.clear();rig.dispose();}
});

test('arm drag leaves compression unchanged and each dry hand contributes zero brake',()=>{
 const run=(inside:number,curtain:number,wet=0)=>{
  const m=startDynamicRide(26,defaults);m.heading=m.course=0;m.velocityAcross=0;
  for(let i=0;i<30;i++)stepDynamicRide(m,0,1/120,26+i/120,defaults,0,0,0,0,0,undefined,{stall:0,armDrag:inside,curtainDrag:curtain,handContact:wet,curtainContact:wet});
  return m;
 };
 const baseline=run(0,0);
 for(const pair of [[1,0],[0,1],[1,1]]){
  const dry=run(...pair as [number,number]);assert.equal(dry.compression,baseline.compression);assert.equal(dry.barrel.drag,0);
 }
 assert.ok(run(1,1,1).barrel.drag>run(1,0,1).barrel.drag,'two wet hands provide more drag');
});

test('live skeleton reaches with fingers, retains hips and feet, and cannot bridge a huge barrel',async()=>{
 const {rig,wave,board,ride,drag}=await fixture();
 const point=(name:string)=>wave.worldToLocal(rig.model.getObjectByName(name)!.getWorldPosition(V()));
 let contacts=0,dryCurtains=0,bothContacts=0;
 try{
  for(const height of [2,4.2,9])for(const direction of [-1,1])for(const sign of [-1,1] as const)for(const u of [.178,.183,.189]){
   drag.clear();wave.scale.x=direction;rig.root.scale.z=sign;
   const s={...defaults,height},time=26,x=peelPosition(waveLifecycle(time,s).peelTime,s)-3;
   const c=faceContact(x,u,time,s),side=V().crossVectors(c.along,c.normal);
   board.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(c.along,c.normal,side));
   board.position.copy(c.position).addScaledVector(c.normal,.04);
   ride.update(stanceRideInput({lean:0,compression:.25,rearLoad:.5,gravityUp:[c.along.y,c.normal.y,side.y]},sign));
   const names=['pelvis','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r'];
   const before=names.map(point),local=[...rig.rests.values()].map(r=>r.bone.position.clone());
   for(const amounts of [[1,0],[0,1],[1,1]]){
    drag.restore();const a=drag.update(amounts[0],amounts[1],time,s);
    if(amounts[0]&&a.insideContact>0)contacts++;
    if(height===9&&amounts[1]&&a.curtainContact===0)dryCurtains++;
    names.forEach((n,i)=>assert.ok(point(n).distanceTo(before[i])<1e-6,`${n} moved into a drag squat`));
    [...rig.rests.values()].forEach((r,i)=>assert.ok(r.bone.position.distanceTo(local[i])<1e-8,`${r.bone.name} stretched`));
    if(u===.189&&amounts[0]&&!amounts[1])assert.ok(a.insideContact>.9,`inside reach missed at ${height}m, stance ${sign}: ${JSON.stringify(a)}`);
    if(height===2&&amounts[0]&&amounts[1]&&a.insideContact>0&&a.curtainContact>0)bothContacts++;
   }
  }
  assert.ok(contacts>0,'at least a reachable inside wall must wet the fingers');
  assert.ok(bothContacts>0,'a small tube permits both fingertips to touch when the stance puts both walls in reach');
  assert.ok(dryCurtains>=4,'distant curtain does not invent hand contact');
 }finally{drag.clear();rig.dispose();}
});

test('authored V4 trim keeps leg support while wall reaches stay near shoulder height',async t=>{
 const {rig,wave,board,drag}=await fixture();
 const bin=readFileSync(new URL('../public/assets/surfer-v4/surfer-study.glb',import.meta.url)),size=bin.readUInt32LE(12);
 const pack=JSON.parse(bin.subarray(20,20+size).toString());pack.buffers[0].uri='data:application/octet-stream;base64,'+bin.subarray(28+size).toString('base64');
 delete pack.images;delete pack.textures;pack.materials=pack.materials.map(()=>({}));
 const clips=(await new GLTFLoader().parseAsync(JSON.stringify(pack),'')).animations;
 const animation=createV4Animation(rig.model,clips),feet=createV4FootContact(rig.model);
 rig.root.position.y=-.017;
 const point=(n:string)=>wave.worldToLocal(rig.model.getObjectByName(n)!.getWorldPosition(V()));
 try{
  for(const height of [2,4.2,9])for(const sign of [-1,1] as const){
   drag.clear();wave.scale.x=sign;rig.root.scale.z=sign;animation.reset();
   const s={...defaults,height},time=26,c=faceContact(peelPosition(waveLifecycle(time,s).peelTime,s)-3,.189,time,s);
   animation.update({dt:0,age:0,lean:0,compression:.25,power:0,grab:0,u:.189,yawRate:0,stanceSign:sign});
   placeV4Stance(rig.root,rig.model,animation.clipName,animation.clipTime);feet.update(animation.clipName);
   board.quaternion.copy(authoredRideOrientation(c.along,c.normal,animation.boardTilt));
   const boardUp=V().set(0,1,0).applyQuaternion(board.quaternion);
   board.position.copy(c.position).addScaledVector(c.normal,.04+.24*Math.sqrt(Math.max(0,1-c.normal.dot(boardUp)**2)));
   const hip=point('pelvis'),ankles=['foot_l','foot_r'].map(point);
   for(const amounts of [[1,0],[0,1],[1,1]]){
    drag.restore();const result=drag.update(amounts[0],amounts[1],time,s);
    assert.ok(point('pelvis').distanceTo(hip)<1e-6);['foot_l','foot_r'].forEach((n,i)=>assert.ok(point(n).distanceTo(ankles[i])<1e-6));
    const active=amounts[0]?result.insideHand!:result.insideHand==='l'?'r':'l';
    assert.ok(point(`middle_03_${active}`).y>point(`upperarm_${active}`).y-.3,'wide reach must stay near shoulder height');
    for(const [wall,amount] of [['inside',amounts[0]],['curtain',amounts[1]]] as const){
     if(!amount)continue;
     const side=wall==='inside'?result.insideHand!:result.insideHand==='l'?'r':'l';
     const reach=point(`middle_03_${side}`).sub(point(`upperarm_${side}`));
     assert.ok(reach.z*(wall==='inside'?-1:1)>.35,`${wall} arm must extend out on its own side`);
     assert.ok(Math.abs(reach.y)<.15,'hands stay near shoulder height, not overhead or at the ribs');
    }
    // The new two-arm hold keeps its full span instead of folding elbows to
    // force both hands onto this particular cross-section. Only actual wet
    // fingertips brake; a small tube alone is not proof that both hands touch.
    if(amounts[0]&&amounts[1]){
     assert.equal(result.insideContact,handWetness(result.insideGap));
     assert.equal(result.curtainContact,handWetness(result.curtainGap));
    }
    if(amounts[0]&&!amounts[1])assert.ok(result.insideContact>0,`V4 dry inside reach: ${height}/${sign}: ${result.insideGap}`);
    if(height===9)assert.equal(result.curtainContact,0);
    t.diagnostic(JSON.stringify({height,sign,amounts,...result}));
   }
  }
  let wetPairs=0;
  for(const height of [2,2.2,2.4])for(let u=.175;u<=.205;u+=.002){
   drag.clear();wave.scale.x=-1;rig.root.scale.z=-1;animation.reset();
   const s={...defaults,height},time=26,c=faceContact(peelPosition(waveLifecycle(time,s).peelTime,s)-3,u,time,s);
   animation.update({dt:0,age:0,lean:0,compression:.25,power:0,grab:0,u,yawRate:0,stanceSign:-1});
   placeV4Stance(rig.root,rig.model,animation.clipName,animation.clipTime);feet.update(animation.clipName);
   board.quaternion.copy(authoredRideOrientation(c.along,c.normal,animation.boardTilt));
   const side=V().set(0,0,1).applyQuaternion(board.quaternion);
   board.position.copy(c.position).addScaledVector(c.normal,.04+Math.abs(c.normal.dot(side))*.24);
   const result=drag.update(1,1,time,s);
   if(result.insideContact>0&&result.curtainContact>0)wetPairs++;
  }
  assert.ok(wetPairs>0,'a narrow tube still permits both wide hands to touch when the line matches the arm span');
 }finally{drag.clear();animation.dispose();rig.dispose();}
});

test('overlay restores the authored pose and ineligible air/entry states stay untouched',async()=>{
 const {rig,ride,drag}=await fixture();
 try{
  ride.update({lean:0,compression:.25,rearLoad:.5});
  const bones=[...rig.rests.values()].map(r=>r.bone),before=bones.map(b=>b.quaternion.clone());
  for(let i=0;i<20;i++){drag.restore();drag.update(1,1,26,defaults);}
  drag.clear();bones.forEach((b,i)=>assert.ok(b.quaternion.angleTo(before[i])<1e-6));
  drag.update(1,1,26,defaults,false);bones.forEach((b,i)=>assert.ok(b.quaternion.angleTo(before[i])<1e-6));
  assert.equal(drag.result.insideContact,0);assert.equal(drag.result.curtainContact,0);
 }finally{rig.dispose();}
});

test('single-arm reaches stay outside their shoulder, including ahead of the barrel',async()=>{
 const {rig,wave,board,drag}=await fixture();
 const bin=readFileSync(new URL('../public/assets/surfer-v4/surfer-study.glb',import.meta.url)),size=bin.readUInt32LE(12);
 const pack=JSON.parse(bin.subarray(20,20+size).toString());pack.buffers[0].uri='data:application/octet-stream;base64,'+bin.subarray(28+size).toString('base64');
 delete pack.images;delete pack.textures;pack.materials=pack.materials.map(()=>({}));
 const clips=(await new GLTFLoader().parseAsync(JSON.stringify(pack),'')).animations;
 const animation=createV4Animation(rig.model,clips),feet=createV4FootContact(rig.model);
 rig.root.position.y=-.017;
 const point=(n:string)=>wave.worldToLocal(rig.model.getObjectByName(n)!.getWorldPosition(V()));
 try{
  for(const height of [4.2,5.6])for(const offset of [3,-3])for(const u of [.189,.23])for(const heading of [0,1,-1])for(const sign of [-1,1] as const)for(const amounts of [[1,0],[0,1],[1,1]]){
   drag.clear();wave.scale.x=sign;rig.root.scale.z=sign;animation.reset();
   const s={...defaults,height},time=26,c=faceContact(peelPosition(waveLifecycle(time,s).peelTime,s)+offset,u,time,s);
   animation.update({dt:0,age:0,lean:0,compression:.25,power:0,grab:0,u,yawRate:0,stanceSign:sign});
   placeV4Stance(rig.root,rig.model,animation.clipName,animation.clipTime);feet.update(animation.clipName);
   const forward=c.along.clone().multiplyScalar(Math.cos(heading)).addScaledVector(c.across,Math.sin(heading));
   board.quaternion.copy(authoredRideOrientation(forward,c.normal,animation.boardTilt));
   const boardSide=V().set(0,0,1).applyQuaternion(board.quaternion);
   board.position.copy(c.position).addScaledVector(c.normal,.04+Math.abs(c.normal.dot(forward))*.94+Math.abs(c.normal.dot(boardSide))*.24);
   const result=drag.update(amounts[0],amounts[1],time,s);
   for(const [wall,amount]of [['inside',amounts[0]],['curtain',amounts[1]]]as const){
    if(!amount)continue;
    const side=wall==='inside'?result.insideHand!:result.insideHand==='l'?'r':'l';
    const other=side==='l'?'r':'l',shoulder=point(`upperarm_${side}`);
    const outward=shoulder.clone().sub(point(`upperarm_${other}`));outward.y=0;outward.normalize();
    const reach=point(`middle_03_${side}`).sub(shoulder);
    assert.ok(reach.dot(outward)>.35,`arm crossed chest: ${JSON.stringify({height,offset,u,heading,sign,amounts,side,outward:reach.dot(outward),waterTargetSide:dragWallTarget(shoulder,time,s,wall).sub(shoulder).dot(outward)})}`);
    if(amounts[0]&&amounts[1]||dragWallTarget(shoulder,time,s,wall).sub(shoulder).dot(outward)<0){
     const elbow=point(`lowerarm_${side}`),wrist=point(`hand_${side}`);
     const bend=elbow.clone().sub(shoulder).angleTo(wrist.sub(elbow));
     assert.ok(bend<.75,`wide reach has a folded elbow: ${JSON.stringify({height,offset,u,heading,sign,amounts,side,bend})}`);
    }
   }
  }
 }finally{drag.clear();animation.dispose();rig.dispose();}
});

test('pigdog combines rail control with contact-gated front-hand drag',()=>{
 const run=(pigdog:boolean,wet:number)=>{
  const m=startDynamicRide(26,defaults);m.pigdog=pigdog;m.heading=m.course=0;m.velocityAlong=20;m.velocityAcross=0;
  for(let i=0;i<30;i++)stepDynamicRide(m,0,1/120,26+i/120,defaults,0,0,0,1,0,undefined,{stall:0,armDrag:0,curtainDrag:1,handContact:wet,curtainContact:1});
  return m;
 };
 const dry=run(true,0),wet=run(true,1),normal=run(false,1);
 assert.ok(wet.grab>.8,'rear hand retains grab control while front hand brakes');
 assert.ok(wet.barrel.drag>.8);assert.equal(wet.barrel.curtainRequest,0);
 assert.equal(dry.barrel.drag,0,'a dry front hand cannot slow the surfer');
 assert.ok(wet.velocityAlong<dry.velocityAlong,'wet front fingers must scrub speed');
 assert.equal(normal.barrel.drag,0,'ordinary rail grabs do not receive pigdog drag');
});
