import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {attachNativeSurfer,isMixamoRig,isUnrealRig,nativeJoint} from './surf-native-retarget';
import {SECRET_SURFERS} from './surf-roster';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';
import {createV4AirGrab} from './surf-v4-air-grab';
import {createV4RailGrab} from './surf-v4-grab';
import {placeV4Stance} from './surf-v4-stance';

// Each secret surfer's own body: Tripo's UE5 Mannequin or Mixamo rig (joint names of their own, with fingers), driven
// like the ActorCore KS body (surf-native-retarget.test.ts) through the same clips, both stances and the grabs.
for(const surfer of SECRET_SURFERS)test(`${surfer.id}: its rig is faced, sized and driven like the ActorCore body`,async()=>{
 Object.assign(globalThis,{ProgressEvent:class{}});
 const base=new URL('../public/assets/',import.meta.url).pathname,loader=new GLTFLoader();
 async function load(file:string){let j:any;if(file.endsWith('.glb')){const b=readFileSync(file),len=b.readUInt32LE(12);j=JSON.parse(b.subarray(20,20+len).toString());j.buffers[0].uri='data:application/octet-stream;base64,'+b.subarray(28+len).toString('base64');}else{j=JSON.parse(readFileSync(file,'utf8'));j.buffers.forEach((b:any)=>b.uri='data:application/octet-stream;base64,'+readFileSync(file.slice(0,file.lastIndexOf('/')+1)+b.uri).toString('base64'));}delete j.images;delete j.textures;j.materials=(j.materials??[]).map(()=>({}));return loader.parseAsync(JSON.stringify(j),'');}
 assert(surfer.nativeModel,'A secret surfer rides on a rigged model of their own');
 const native=(await load(base+surfer.nativeModel.replace('/assets/',''))).scene;
 assert.equal(isUnrealRig(native)||isMixamoRig(native),true);
 for(const name of ['Hip','Head','L_Upperarm','R_Forearm','L_Hand','R_Thigh','L_Calf','R_Foot','L_ToeBase'])assert(nativeJoint(native,name) instanceof T.Bone,'Missing '+name);
 native.traverse(o=>{if(o instanceof T.SkinnedMesh){const w=o.geometry.getAttribute('skinWeight');for(let i=0;i<w.count;i++){let sum=0;for(let k=0;k<4;k++)sum+=w.getComponent(i,k);assert(Math.abs(sum-1)<.002,'Invalid skin weight sum at '+i);}}});
 const digest=()=>{const h=createHash('sha256');native.traverse(o=>{if(o instanceof T.SkinnedMesh){for(const attr of Object.values(o.geometry.attributes) as T.BufferAttribute[])h.update(Buffer.from(attr.array.buffer));h.update(JSON.stringify(o.skeleton.boneInverses.map(m=>m.toArray())));}});return h.digest('hex');};
 const originalDigest=digest();
 const human=createHumanoidPopup((await load(base+'surfer-prototype/Superhero_Male_FullBody.gltf')).scene);
 const frame=new T.Group();frame.add(human.root);human.root.position.y=-.017;frame.rotation.set(.7,1.1,-.4);frame.position.set(3,6,-2);frame.updateMatrixWorld(true);
 const retarget=attachNativeSurfer(human,native);
 const p=(o:T.Object3D)=>human.root.worldToLocal(o.getWorldPosition(new T.Vector3()));
 const driver=(n:string)=>human.model.getObjectByName(n)!,mine=(n:string)=>nativeJoint(native,n)!;
 // At rest: her hips across the same line as the driver's, her toes the same way, ankle to head the same height.
 const savedRest=[...human.rests.values()].map(r=>({b:r.bone,p:r.bone.position.clone(),q:r.bone.quaternion.clone()}));
 for(const r of human.rests.values()){r.bone.position.copy(r.localP);r.bone.quaternion.copy(r.localQ);}
 native.traverse(o=>{if(o instanceof T.Bone)o.updateMatrixWorld(true);});human.root.updateMatrixWorld(true);
 const flat=(v:T.Vector3)=>v.setY(0).normalize();
 assert(flat(p(mine('R_Thigh')).sub(p(mine('L_Thigh')))).angleTo(flat(p(driver('thigh_r')).sub(p(driver('thigh_l')))))<T.MathUtils.degToRad(3),'Hips turned off the driver\'s');
 assert(flat(p(mine('L_ToeBase')).sub(p(mine('L_Foot')))).angleTo(flat(p(driver('ball_l')).sub(p(driver('foot_l')))))<T.MathUtils.degToRad(35),'Facing the wrong way');
 const span=(head:T.Object3D,l:T.Object3D,r:T.Object3D)=>p(head).y-(p(l).y+p(r).y)/2;
 assert(Math.abs(span(mine('Head'),mine('L_Foot'),mine('R_Foot'))/span(driver('Head'),driver('foot_l'),driver('foot_r'))-1)<.01,'Not the driver\'s height');
 for(const r of savedRest){r.b.position.copy(r.p);r.b.quaternion.copy(r.q);}
 const clips:T.AnimationClip[]=[];
 for(const n of ['surfer-study','surfer-aerials','surfer-wipeout','surfer-power-carve-extended']){const pack=await load(base+'surfer-v4/'+n+'.glb');clips.push(...pack.animations.filter(c=>n!=='surfer-study'||!['PowerCarve','Wipeout'].includes(c.name)));}
 const animation=createV4Animation(human.model,clips),feet=createV4FootContact(human.model,frame),air=createV4AirGrab(human,frame),rail=createV4RailGrab(human,frame);
 const result:{name:string;maxFootError:number;maxPalmError:number}[]=[];
 function check(name:string,sign:number){
  const before=[...human.rests.values()].map(r=>[...r.bone.position.toArray(),...r.bone.quaternion.toArray()]);retarget.update();
  assert.deepEqual([...human.rests.values()].map(r=>[...r.bone.position.toArray(),...r.bone.quaternion.toArray()]),before,'Retarget must not modify animation driver');
  native.traverse(o=>{assert(o.matrixWorld.elements.every(Number.isFinite));if(o instanceof T.SkinnedMesh)for(let i=0;i<o.geometry.getAttribute('position').count;i+=97)assert(o.getVertexPosition(i,new T.Vector3()).toArray().every(Number.isFinite));});
  for(const [n,d] of [['Hip','pelvis'],['Spine02','spine_03'],['L_Upperarm','upperarm_l'],['R_Upperarm','upperarm_r']])assert(p(mine(n)).distanceTo(p(driver(d)))<.005,`${name}/${sign}: ${n} loses authored body position`);
  const {maxFootError,maxPalmError,maxPalmAngle}=retarget.metrics;assert(maxPalmAngle<1e-5,`Palm orientation lost in ${name}, stance ${sign}: ${maxPalmAngle}`);
  result.push({name,maxFootError,maxPalmError});
 }
 for(const sign of [1,-1] as const){
  human.root.scale.z=sign;
  for(const clip of clips){animation.reset();for(let f=0;f<=6;f++){const time=clip.duration*f/6;animation.sample(clip.name,time,sign);placeV4Stance(human.root,human.model,clip.name,animation.poseTime);feet.update(clip.name,0,animation.poseTime);check(clip.name,sign);}}
  for(const id of ['nose','indy','stalefish','method'])for(let f=0;f<=4;f++){air.restore();animation.sample('AirFlight',.5,sign);placeV4Stance(human.root,human.model,'AirFlight',.5);feet.update('AirFlight',0,.5);air.update(id as never,f/4,sign,'AirFlight');check('grab:'+id,sign);}air.restore();air.clear();
  for(const id of ['rail','pigdog']){rail.restore();animation.sample('BottomTurn',.5,sign);placeV4Stance(human.root,human.model,'BottomTurn',.5);feet.update('BottomTurn',0,.5);rail.update(1,id==='pigdog'?1:-1,sign,'BottomTurn',animation.boardTilt,id==='pigdog'?1:0);check(id,sign);}rail.restore();rail.clear();
 }
 assert.equal(digest(),originalDigest,'Original surface and bind matrices changed');
 assert(result.every(r=>r.maxFootError<.003),'Feet off the board: '+Math.max(...result.map(r=>r.maxFootError)));
 assert(result.filter(r=>r.name.startsWith('grab:')||r.name==='rail').every(r=>r.maxPalmError<.008),'Hands off the rail: '+Math.max(...result.filter(r=>r.name.startsWith('grab:')||r.name==='rail').map(r=>r.maxPalmError)));
 retarget.dispose();assert.equal(human.model.visible,true);animation.dispose();human.dispose();
});
