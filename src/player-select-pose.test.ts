import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createSelectPose,selectIdle,setSelectIdleEnergy} from './player-select-pose';
test('ready idles articulate the real rig while feet stay anchored and bone lengths stay intact',async()=>{
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url),json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`);
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{constructor(public type:string){}}});
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 model.updateMatrixWorld(true);const box=new T.Box3().setFromObject(model);model.scale.multiplyScalar(1.78/(box.max.y-box.min.y));model.updateMatrixWorld(true);
 const pose=createSelectPose(model),wrists:T.Vector3[]=[],heads:T.Quaternion[]=[];
 for(let variant=0;variant<8;variant++)for(let frame=0;frame<=48;frame++){
  pose.sample(frame/12,variant,frame===48?1:0);assert.ok(pose.reachError<.001,`unreachable stance ${variant} frame ${frame}: ${pose.reachError}`);
  ['l','r'].forEach((side,i)=>assert.ok(pose.rests.get(`foot_${side}`)!.bone.getWorldPosition(new T.Vector3()).distanceTo(pose.feet[i])<1e-5,'Foot drift'));
  for(const r of pose.rests.values()){
   assert.ok(Math.abs(r.bone.quaternion.length()-1)<1e-5);assert.ok(r.bone.position.toArray().every(Number.isFinite));
   if(r.bone.name!=='pelvis')assert.ok(r.bone.position.distanceTo(r.localP)<1e-9,'Bone length changed');
  }
  if(variant===0){wrists.push(pose.rests.get('hand_r')!.bone.getWorldPosition(new T.Vector3()));heads.push(pose.rests.get('Head')!.bone.getWorldQuaternion(new T.Quaternion()));}
 }
 assert.ok(wrists.some(p=>p.distanceTo(wrists[0])>.03),'Arms need their own visible motion');assert.ok(heads.some(q=>q.angleTo(heads[0])>.035),'Gaze must articulate');
 pose.sample(0,3);const still=pose.rests.get('hand_r')!.bone.getWorldPosition(new T.Vector3());pose.sample(0,3);assert.ok(still.distanceTo(pose.rests.get('hand_r')!.bone.getWorldPosition(new T.Vector3()))<1e-9,'Reduced motion must be deterministic');
 model.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());}});
});

test('fighters breathe on the select screen: the shoulders heave with each breath, still breathing with MOTION OFF',async()=>{
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url),json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`);
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{constructor(public type:string){}}});
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 model.updateMatrixWorld(true);const box=new T.Box3().setFromObject(model);model.scale.multiplyScalar(1.78/(box.max.y-box.min.y));model.updateMatrixWorld(true);
 const pose=createSelectPose(model),y=(n:string)=>pose.rests.get(n)!.bone.getWorldPosition(new T.Vector3()).y;
 try{
  for(const energy of [1,0]){
   setSelectIdleEnergy(energy);const shoulders:number[]=[],hips:number[]=[];
   for(let t=0;t<4;t+=.1){pose.sample(t,2);shoulders.push((y('upperarm_l')+y('upperarm_r'))/2);hips.push(y('pelvis'));assert.ok(pose.reachError<.001);}
   const heave=Math.max(...shoulders)-Math.min(...shoulders),bob=Math.max(...hips)-Math.min(...hips);
   if(energy)assert.ok(bob>.03,`the fighter's bounce (${bob.toFixed(3)} m)`);
   else{assert.ok(bob<1e-6,'MOTION OFF stills the bounce');assert.ok(heave>.012,`still breathing: the shoulders heave ${heave.toFixed(3)} m`);}
  }
  const breaths=Array.from({length:80},(_,i)=>selectIdle(i*.05,0,0).breath);
  assert.ok(Math.max(...breaths)>.55&&Math.min(...breaths)<.02,'a full breath in and out every few seconds');
 }finally{setSelectIdleEnergy(1);model.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());}});}
});
