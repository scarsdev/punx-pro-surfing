import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup,POPUP_DURATION,popupTargets,solveHinge} from './humanoid-popup';

async function fixture(){
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 // Node tests use the actual model and weights, omitting only GPU textures.
 json.buffers.forEach((b:{uri:string})=>b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`);
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));
 delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class {constructor(public type:string){}}});
 const gltf=await new GLTFLoader().parseAsync(JSON.stringify(json),'');return createHumanoidPopup(gltf.scene);
}
test('hinge is finite on a straight chain and respects lengths / bend side',()=>{
 const a=new T.Vector3(),target=new T.Vector3(0,-.5,0),pole=new T.Vector3(0,0,1);
 const h=solveHinge(a,target,pole,.43,.44);
 assert.ok(Math.abs(h.joint.distanceTo(a)-.43)<1e-8);
 assert.ok(Math.abs(h.joint.distanceTo(h.end)-.44)<1e-8);assert.ok(h.joint.z>0);
});
test('feet travel simultaneously and remain planted after the draw',()=>{
 const start=popupTargets(0),mid=popupTargets(.55),end=popupTargets(2);
 const front=(mid.feet[0].x-start.feet[0].x)/(end.feet[0].x-start.feet[0].x);
 const rear=(mid.feet[1].x-start.feet[1].x)/(end.feet[1].x-start.feet[1].x);
 assert.ok(Math.abs(front-rear)<1e-9);
 for(const t of [1.1,1.4,2.4])for(let i=0;i<2;i++)assert.ok(popupTargets(t).feet[i].distanceTo(end.feet[i])<1e-9);
});
test('real imported rig has stable local lengths and a seekable finite clip',async()=>{
 const rig=await fixture();
 try{
  assert.ok(rig.stats.bones>50);assert.ok(rig.clip.validate());
  let maxStep=0;let previous:T.Quaternion[]=[];
  let maxPalmError=0,maxPlantedFootError=0;
  for(let i=0;i<=288;i++){
   rig.sample(i/120);const current=[...rig.rests.values()];
   const target=popupTargets(i/120),contacts=rig.contacts();
   if(i/120<=1.02)for(let j=0;j<2;j++)maxPalmError=Math.max(maxPalmError,contacts[j].distanceTo(target.hands[j]));
   if(i/120>=1.08)for(let j=0;j<2;j++)maxPlantedFootError=Math.max(maxPlantedFootError,contacts[j+2].distanceTo(target.feet[j]));
   current.forEach((r,j)=>{
    assert.ok(r.bone.matrixWorld.elements.every(Number.isFinite));
    assert.ok(Math.abs(r.bone.quaternion.length()-1)<1e-5);
    if(r.bone.name!=='pelvis')assert.ok(r.bone.position.distanceTo(r.localP)<1e-7);
    if(previous[j])maxStep=Math.max(maxStep,r.bone.quaternion.angleTo(previous[j]));
   });previous=current.map(r=>r.bone.quaternion.clone());
  }
  rig.sample(POPUP_DURATION);rig.sample(0);const a=rig.contacts();rig.sample(1);rig.sample(0);
  rig.contacts().forEach((p,i)=>assert.ok(p.distanceTo(a[i])<1e-7));
  console.log('Humanoid intake',rig.stats,{maxStep,maxPalmError,maxPlantedFootError});
  assert.ok(maxPalmError<.003,`Supporting palms left deck targets: ${maxPalmError}m`);
  assert.ok(maxPlantedFootError<.001,`Planted ankles slid: ${maxPlantedFootError}m`);
  assert.ok(maxStep<.35,`Abrupt bone rotation: ${maxStep}`);
 }finally{rig.dispose();}
});
test('planted contacts follow board roll, pitch and translation without drift',async()=>{
 const rig=await fixture(),boardFrame=new T.Group();boardFrame.add(rig.root);
 try{
  for(const t of [0,.34,.64,.94,1.1,1.4,2.4]){
   boardFrame.position.set(.3,.18,-.4);boardFrame.rotation.set(.22,-.37,.16);
   boardFrame.updateMatrixWorld(true);rig.sample(t);
   const target=popupTargets(t);
   rig.contacts().forEach((p,i)=>{
    if(i<2&&t>1.02)return;
    const expected=boardFrame.localToWorld((i<2?target.hands[i]:target.feet[i-2]).clone());
    assert.ok(p.distanceTo(expected)<.003,`Contact ${i} detached at ${t}`);
   });
  }
 }finally{rig.dispose();}
});
