import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createAnatomySelectPose} from './anatomy-select-pose';

async function loadAnatomy(){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const bin=readFileSync(new URL('../public/assets/characters/cletus-rawlins/anatomy.glb',import.meta.url));
 const n=bin.readUInt32LE(12),j=JSON.parse(bin.subarray(20,20+n).toString());
 j.buffers[0].uri='data:application/octet-stream;base64,'+bin.subarray(28+n).toString('base64');delete j.images;delete j.textures;j.materials=j.materials.map(()=>({}));
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(j),'')).scene;
 const b=new T.Box3().setFromObject(model);model.scale.setScalar(1.75/(b.max.y-b.min.y));model.updateMatrixWorld(true);return model;
}
test('the anatomical rig holds both feet through ready, salute and deep crouch',async t=>{
 const model=await loadAnatomy(),pose=createAnatomySelectPose(model),v=new T.Vector3();let maxDrift=0;
 const lengths=new Map<string,number>();for(const r of pose.rests.values())lengths.set(r.bone.name,r.bone.position.length());
 for(const depth of [0,.5,1])for(const confirm of [0,.5,1])for(let frame=0;frame<=120;frame++){
  pose.sample(frame/15,0,confirm,depth);model.updateMatrixWorld(true);
  for(const r of pose.rests.values()){
   assert.ok(r.bone.matrixWorld.elements.every(Number.isFinite),`finite ${r.bone.name}`);
   if(r.bone.name!=='pelvis')assert.ok(Math.abs(r.bone.position.length()-lengths.get(r.bone.name)!)<1e-6,`bone stretch ${r.bone.name}`);
  }
  for(const [i,side] of ['l','r'].entries()){
   const drift=pose.rests.get(`foot_${side}`)!.bone.getWorldPosition(v).distanceTo(pose.feet[i]);maxDrift=Math.max(maxDrift,drift);
   assert.ok(drift<.002,`foot ${side}: ${drift}`);
   const hip=pose.rests.get(`thigh_${side}`)!.bone.getWorldPosition(new T.Vector3()),knee=pose.rests.get(`calf_${side}`)!.bone.getWorldPosition(new T.Vector3()),ankle=v.clone();
   const flex=180-T.MathUtils.radToDeg(hip.sub(knee).angleTo(ankle.sub(knee)));assert.ok(flex<151&&flex>1,`knee flex ${flex}`);
  }
 }
 t.diagnostic(`1089 poses; maximum foot drift ${maxDrift.toFixed(8)} m`);
});
test('the exported surface stays finite and inside human bounds in a full crouch',async()=>{
 const model=await loadAnatomy(),pose=createAnatomySelectPose(model),p=new T.Vector3();
 for(const depth of [0,1]){
  pose.sample(2,0,0,depth);model.updateMatrixWorld(true);
  let count=0,minY=Infinity,maxY=-Infinity;
  model.traverse(o=>{if(o instanceof T.SkinnedMesh){o.skeleton.update();for(let i=0;i<o.geometry.attributes.position.count;i+=7){o.getVertexPosition(i,p);o.localToWorld(p);assert.ok(p.toArray().every(Number.isFinite));assert.ok(Math.abs(p.x)<.8&&Math.abs(p.z)<.9,`exploded surface ${o.name}`);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);count++;}}});
  assert.ok(count>3000);assert.ok(minY>-.04&&maxY<1.9,`surface height ${minY}..${maxY}`);
 }
});

test('the hands follow the forearms with natural, inward finger flex on both sides',async t=>{
 const model=await loadAnatomy(),pose=createAnatomySelectPose(model);let maxWrist=0;
 for(const time of [0,.8,1.6,2.4,3.2])for(const confirm of [0,1])for(const depth of [0,1]){
  pose.sample(time,0,confirm,depth);model.updateMatrixWorld(true);
  for(const [i,side] of ['l','r'].entries()){
   const get=(n:string)=>pose.rests.get(`${n}_${side}`)!;
   const point=(n:string)=>get(n).bone.getWorldPosition(new T.Vector3());
   const hand=get('hand'),handQ=hand.bone.getWorldQuaternion(new T.Quaternion());
   const undoHand=hand.q.clone().multiply(handQ.clone().invert());
   const forward=point('middle_01').sub(point('hand')).normalize();
   const forearm=point('hand').sub(point('lowerarm')).normalize();
   const angle=T.MathUtils.radToDeg(forward.angleTo(forearm));maxWrist=Math.max(maxWrist,angle);
   assert.ok(angle<8,`sharp wrist bend ${side}: ${angle}`);
   const restForward=get('middle_01').p.clone().sub(hand.p).normalize();
   const across=get('index_01').p.clone().sub(get('pinky_01').p).normalize();
   const palmar=restForward.clone().cross(across).normalize().multiplyScalar(i===0?1:-1);
   for(const finger of ['index','middle','ring','pinky']){
    const restDirection=get(`${finger}_02`).p.clone().sub(get(`${finger}_01`).p).normalize();
    const posedDirection=point(`${finger}_02`).sub(point(`${finger}_01`)).normalize().applyQuaternion(undoHand);
    assert.ok(posedDirection.dot(palmar)>restDirection.dot(palmar),`${finger} must flex into the palm on ${side}`);
   }
  }
 }
 t.diagnostic(`maximum wrist bend ${maxWrist.toFixed(2)} degrees`);
});
