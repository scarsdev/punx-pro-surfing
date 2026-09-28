import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createHumanoidRide} from './humanoid-ride';
import {createTailStallPose} from './surf-tail-stall-pose';
test('tail pressure shifts hips over the rear foot, keeps both ankles planted and restores without drift',async()=>{
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const base=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',base),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,base)).toString('base64'));
 delete json.images;delete json.textures;json.materials=json.materials.map(()=>({}));
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 const rig=createHumanoidPopup(model),ride=createHumanoidRide(rig),pose=createTailStallPose(rig);
 try{
  ride.update({lean:0,compression:.45,rearLoad:.8});
  const point=(n:string)=>rig.root.worldToLocal(model.getObjectByName(n)!.getWorldPosition(new T.Vector3()));
  const hips=point('pelvis'),feet=['l','r'].map(s=>point(`foot_${s}`));
  const before=[...rig.rests.values()].map(r=>({p:r.bone.position.clone(),q:r.bone.quaternion.clone()}));
  for(let i=0;i<60;i++)pose.update(.8,true);
  assert.ok(point('pelvis').x<hips.x-.18,'visible tailward weight shift');
  assert.ok(point('pelvis').y<hips.y-.06,'rear knee loads instead of standing tall');
  ['l','r'].forEach((s,i)=>assert.ok(point(`foot_${s}`).distanceTo(feet[i])<1e-5,'feet stay on the deck'));
  pose.update(.8,false);
  [...rig.rests.values()].forEach((r,i)=>{assert.ok(r.bone.position.distanceTo(before[i].p)<1e-10);assert.ok(r.bone.quaternion.angleTo(before[i].q)<1e-6);});
 }finally{rig.dispose();}
});
