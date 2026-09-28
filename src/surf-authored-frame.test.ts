import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';
import {boardDeck} from './surf-board';

async function fixture(){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const base=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const original=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',base),'utf8'));
 original.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,base)).toString('base64'));
 const bin=readFileSync(new URL('../public/assets/surfer-v4/surfer-study.glb',import.meta.url)),size=bin.readUInt32LE(12);
 const pack=JSON.parse(bin.subarray(20,20+size).toString());pack.buffers[0].uri='data:application/octet-stream;base64,'+bin.subarray(28+size).toString('base64');
 for(const j of [original,pack]){delete j.images;delete j.textures;j.materials=j.materials.map(()=>({}));}
 const loader=new GLTFLoader(),gltf=await loader.parseAsync(JSON.stringify(pack),'');
 const model=(await loader.parseAsync(JSON.stringify(original),'')).scene,rig=createHumanoidPopup(model);
 rig.root.position.y=-.017;
 return {rig,model,animation:createV4Animation(model,gltf.animations),contact:createV4FootContact(model)};
}

import {authoredRideOrientation} from './surf-authored-frame';
import {ridingDefaults} from './wave';
import {startDynamicRide,stepDynamicRide,dynamicDemoInput} from './surf-dynamics';
import {faceContact} from './surf-contact';
import {tryAerialLaunch} from './surf-aerial';

test('authored turns keep the deck upright and head supported while the seat loads beside the rail',async t=>{
 const {rig,model,animation,contact}=await fixture(),board=new T.Group();board.add(rig.root);
 const s=ridingDefaults,start=40/(s.waveSpeed/3.6)+29/s.speed,dt=1/120;let minUp=1,minHead=10,minHip=10,oldMinUp=1;
 for(const sign of [1,-1] as const)for(const railSign of [1,-1]){
  const m=startDynamicRide(start,s);rig.root.scale.z=sign;animation.reset();
  for(let i=0;i<1080;i++){
   const a=dynamicDemoInput(m);stepDynamicRide(m,a.rail*railSign,dt,start+m.age,s,a.crouch,a.foreAft);
   animation.update({dt,age:m.age,lean:m.lean,compression:m.compression,power:m.power,grab:0,u:m.u,yawRate:m.yawRate,stanceSign:sign});contact.update(animation.clipName);
   const c=faceContact(m.x,m.u,start+m.age,s),forward=c.along.clone().multiplyScalar(Math.cos(m.heading)).addScaledVector(c.across,Math.sin(m.heading)).normalize();
   const old=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(forward,c.normal,new T.Vector3().crossVectors(forward,c.normal).normalize())).multiply(animation.boardTilt);
   oldMinUp=Math.min(oldMinUp,new T.Vector3(0,1,0).applyQuaternion(old).y);
   board.quaternion.copy(authoredRideOrientation(forward,c.normal,animation.boardTilt));board.updateMatrixWorld(true);
   minUp=Math.min(minUp,new T.Vector3(0,1,0).applyQuaternion(board.quaternion).y);
   minHead=Math.min(minHead,model.getObjectByName('Head')!.getWorldPosition(new T.Vector3()).y);
   minHip=Math.min(minHip,model.getObjectByName('pelvis')!.getWorldPosition(new T.Vector3()).y);
  }
 }
 // A power carve deliberately places the seat below deck height beside the
 // rail. Deck/head inversion is still forbidden; water contact is verified in
 // surf-v4-contact.test.ts against the actual curved face.
 assert.ok(oldMinUp<-.3,'Exercise the real inversion that this regression prevents');
 assert.ok(minUp>.1,`Deck inverted: ${minUp}`);assert.ok(minHead>.1,`Head dropped below board: ${minHead}`);assert.ok(minHip>-.28,`Seat descended beyond the supported off-rail push: ${minHip}`);
 t.diagnostic(JSON.stringify({oldMinUp,minUp,minHead,minHip}));animation.dispose();rig.dispose();
});
test('aerial release uses the same authored frame as the grounded board',()=>{
 const s=ridingDefaults,start=40/(s.waveSpeed/3.6)+29/s.speed,m=startDynamicRide(start,s);m.u=.236;m.heading=m.course=1.05;m.speed=9;m.velocityAlong=9*Math.cos(m.heading);m.velocityAcross=9*Math.sin(m.heading);m.aerial.charge=.5;m.aerial.wasHeld=true;
 const c=faceContact(m.x,m.u,start,s),forward=c.along.clone().multiplyScalar(Math.cos(m.heading)).addScaledVector(c.across,Math.sin(m.heading)).normalize(),tilt=new T.Quaternion().setFromEuler(new T.Euler(.4,0,.05));
 const before=authoredRideOrientation(forward,c.normal,tilt);assert.ok(tryAerialLaunch(m,false,1/120,start,s,tilt.toArray() as [number,number,number,number]));
 assert.ok(before.angleTo(new T.Quaternion().fromArray(m.aerial.orientation))<1e-6);
 const up=new T.Vector3(0,1,0).applyQuaternion(before),clearance=.04+.24*Math.sqrt(Math.max(0,1-c.normal.dot(up)**2));
 assert.ok(new T.Vector3(...m.aerial.position).distanceTo(c.position.clone().addScaledVector(c.normal,clearance))<1e-8,'No dropped board centre at release');
});

import {stepAerial,isAirborne} from './surf-aerial';
import {AERIAL_GRABS} from './surf-aerial-grabs';
import {sampleTravellingWave} from './wave';
test('authored launch clearance still returns every grab to the same moving lip region',()=>{
 const s=ridingDefaults,start=40/(s.waveSpeed/3.6)+29/s.speed,dt=1/120;
 for(const bank of [-.4,0,.4])for(const grab of AERIAL_GRABS){
  const m=startDynamicRide(start,s);m.u=.236;m.heading=m.course=1.05;m.speed=9;m.velocityAlong=9*Math.cos(m.heading);m.velocityAcross=9*Math.sin(m.heading);m.aerial.charge=.5;m.aerial.wasHeld=true;
  const tilt=new T.Quaternion().setFromEuler(new T.Euler(bank,0,.05));tryAerialLaunch(m,false,dt,start,s,tilt.toArray() as [number,number,number,number]);let held=false;
  for(let i=0;i<400&&isAirborne(m.aerial);i++){
   stepAerial(m,i<70?.5:0,dt,start+m.age,s,grab.id);held ||= m.aerial.grab.weight>.99;
   if(isAirborne(m.aerial))assert.ok(Math.abs(m.aerial.position[2]-sampleTravellingWave(m.aerial.position[0],m.aerial.lipU!,start+m.age,s)[2]-m.aerial.lipOffsetZ)<1e-8);
  }
  assert.ok(held,grab.id);assert.equal(m.aerial.phase,'landing',grab.id);assert.equal(m.aerial.grab.weight,0);assert.ok(Math.abs(m.u-.236)<.025);assert.ok(m.speed>7);
 }
});

test('live pressure blends keep the actual rig supported and feet planted across both stances',async t=>{
 const {rig,model,animation,contact}=await fixture(),board=new T.Group(),lead=createV4DrivePose(model);board.add(rig.root);
 const s=ridingDefaults,start=40/(s.waveSpeed/3.6)+29/s.speed,dt=1/120;let minUp=1,minHead=10,minHip=10,oldMinUp=1;
 for(const sign of [1,-1] as const)for(const railSign of [1,-1]){
  const m=startDynamicRide(start,s);rig.root.scale.z=sign;lead.clear();animation.reset();
  for(let i=0;i<1080;i++){
   const a=dynamicDemoInput(m);stepDynamicRide(m,a.rail*railSign,dt,start+m.age,s,a.crouch,a.foreAft);
   lead.restore();animation.update({dt,age:m.age,lean:m.lean,compression:m.compression,power:m.power,grab:0,u:m.u,yawRate:m.yawRate,stanceSign:sign,flow:{bank:m.bank,releasing:m.drive.releasing,extension:m.drive.extension,push:m.drive.push}});lead.update(dt,m.lean,m.yawRate,sign,true);contact.update(animation.clipName);
   for(const side of ['l','r']){const p=model.worldToLocal(model.getObjectByName(`foot_${side}`)!.getWorldPosition(new T.Vector3()));const target=new T.Vector3(side==='l'?.27:-.59,.148,side==='l'?-.015:.015);assert.ok(p.distanceTo(target)<.025,'Loaded feet remain planted');}
   const c=faceContact(m.x,m.u,start+m.age,s),forward=c.along.clone().multiplyScalar(Math.cos(m.heading)).addScaledVector(c.across,Math.sin(m.heading)).normalize();
   const old=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(forward,c.normal,new T.Vector3().crossVectors(forward,c.normal).normalize())).multiply(animation.boardTilt);
   oldMinUp=Math.min(oldMinUp,new T.Vector3(0,1,0).applyQuaternion(old).y);
   board.quaternion.copy(authoredRideOrientation(forward,c.normal,animation.boardTilt));board.updateMatrixWorld(true);
   minUp=Math.min(minUp,new T.Vector3(0,1,0).applyQuaternion(board.quaternion).y);
   minHead=Math.min(minHead,model.getObjectByName('Head')!.getWorldPosition(new T.Vector3()).y);
   minHip=Math.min(minHip,model.getObjectByName('pelvis')!.getWorldPosition(new T.Vector3()).y);
  }
 }

 assert.ok(minUp>.1,`Deck inverted: ${minUp}`);assert.ok(minHead>.1,`Head dropped below board: ${minHead}`);assert.ok(minHip>-.28,`Seat descended beyond the supported off-rail push: ${minHip}`);
 t.diagnostic(JSON.stringify({oldMinUp,minUp,minHead,minHip}));animation.dispose();rig.dispose();
});

import {createV4DrivePose} from './surf-v4-drive-pose';

test('upper-body anticipation is bounded, reversible and cannot accumulate while paused',async()=>{
 const {rig,model,animation}=await fixture(),lead=createV4DrivePose(model);
 animation.update({dt:1/60,age:1,lean:.8,compression:.7,power:0,grab:0,u:.2,yawRate:2,stanceSign:1});
 const names=['spine_01','spine_02','spine_03','neck_01','Head','pelvis','upperarm_l','lowerarm_l','lowerarm_r'];
 const before=new Map(names.map(n=>[n,model.getObjectByName(n)!.quaternion.clone()]));
 for(let i=0;i<120;i++){lead.restore();lead.update(1/120,.8,2,1,true);}
 const pose=names.map(n=>model.getObjectByName(n)!.quaternion.toArray());
 for(let i=0;i<30;i++){lead.restore();lead.update(0,.8,2,1,true);}
 assert.deepEqual(names.map(n=>model.getObjectByName(n)!.quaternion.toArray()),pose);
 for(const n of ['pelvis','upperarm_l','lowerarm_l','lowerarm_r'])assert.ok(before.get(n)!.angleTo(model.getObjectByName(n)!.quaternion)<1e-7);
 for(const n of ['spine_01','spine_02','spine_03','neck_01'])assert.ok(before.get(n)!.angleTo(model.getObjectByName(n)!.quaternion)<.16);
 lead.clear();for(const n of names)assert.ok(before.get(n)!.angleTo(model.getObjectByName(n)!.quaternion)<1e-7);
 lead.update(1/60,.8,2,1,false);for(const n of names)assert.ok(before.get(n)!.angleTo(model.getObjectByName(n)!.quaternion)<1e-7);
 animation.dispose();rig.dispose();
});

test('Square face carve opens the torso into the bank, folds through load and releases without moving the feet',async()=>{
 const {rig,model,animation}=await fixture(),drive=createV4DrivePose(model);
 const point=(name:string)=>model.getObjectByName(name)!.getWorldPosition(new T.Vector3());
 const sample=(clip:string,time:number,stanceSign:1|-1)=>{
  drive.clear();let base:{torso:T.Vector3;head:T.Vector3;feet:T.Vector3[]}|undefined,posed:typeof base;
  for(let i=0;i<90;i++){
   drive.restore();animation.sample(clip,time,stanceSign);model.updateMatrixWorld(true);
   const hip=point('pelvis'),chest=point('spine_03'),head=point('Head'),feet=['foot_l','foot_r'].map(point);
   base??={torso:chest.clone().sub(hip),head:head.clone().sub(hip),feet:feet.map(p=>p.clone())};
   drive.update(1/60,0,0,stanceSign,true,clip,time);model.updateMatrixWorld(true);
   const posedHip=point('pelvis'),posedChest=point('spine_03'),posedHead=point('Head');
   posed={torso:posedChest.sub(posedHip),head:posedHead.sub(posedHip),feet:feet.map(()=>new T.Vector3())};
  }
  const footDrift=['foot_l','foot_r'].map((name,i)=>point(name).distanceTo(base!.feet[i]));
  return {base:base!,posed:posed!,footDrift};
 };
 try{
  for(const stanceSign of [1,-1] as const){
   rig.root.scale.z=stanceSign;animation.reset();
   const opening=sample('PowerCarve',.70,stanceSign),loaded=sample('PowerCarve',1.15,stanceSign),exit=sample('PowerCarveExit',.25,stanceSign),circle=sample('TopCarve',.70,stanceSign);
   assert.ok(opening.posed.torso.x<opening.base.torso.x-.03,`Square opening must recline toward the tail: ${opening.posed.torso.x} vs ${opening.base.torso.x}`);
   assert.ok(loaded.posed.torso.x>opening.posed.torso.x+.02,'loaded Square phase folds back down and around');
   assert.ok(exit.posed.torso.x>opening.posed.torso.x+.02,'Square exit eases the opening recline');
   assert.ok(Math.abs(circle.posed.torso.x-circle.base.torso.x)<1e-6,'TopCarve must not receive the Square torso overlay');
   for(const pose of [opening,loaded,exit]){assert.ok(pose.posed.head.y>.4,'opening must keep the head above the hips');assert.ok(pose.footDrift.every(error=>error<1e-7),`feet moved ${pose.footDrift}`);}
  }
 }finally{drive.clear();animation.dispose();rig.dispose();}
});
