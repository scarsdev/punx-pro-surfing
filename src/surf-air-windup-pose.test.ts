import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';
import {createAirWindupPose} from './surf-air-windup-pose';
import {placeV4Stance} from './surf-v4-stance';
async function fixture(){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const base=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const source=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',base),'utf8'));
 source.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,base)).toString('base64'));
 const loader=new GLTFLoader();
 const parse=(j:any)=>{delete j.images;delete j.textures;j.materials=j.materials.map(()=>({}));return loader.parseAsync(JSON.stringify(j),'');};
 const clips:T.AnimationClip[]=[];
 for(const name of ['surfer-study','surfer-aerials']){
  const bin=readFileSync(new URL(`../public/assets/surfer-v4/${name}.glb`,import.meta.url)),size=bin.readUInt32LE(12);
  const pack=JSON.parse(bin.subarray(20,20+size).toString());pack.buffers[0].uri='data:application/octet-stream;base64,'+bin.subarray(28+size).toString('base64');
  clips.push(...(await parse(pack)).animations);
 }
 const model=(await parse(source)).scene,rig=createHumanoidPopup(model);
 const board=new T.Group();board.add(rig.root);
 const animation=createV4Animation(model,clips),contact=createV4FootContact(model,board),pose=createAirWindupPose(model);
 const point=(name:string)=>model.getObjectByName(name)!.getWorldPosition(new T.Vector3());
 return {rig,board,model,animation,contact,pose,point};
}
test('actual surfer rig visibly leads with the chest in either direction, with planted feet in both stances',async t=>{
 const f=await fixture();const measured:number[]=[];
 try{for(const stance of [1,-1] as const)for(const direction of [-1,1]){
  f.pose.restore();f.rig.root.scale.z=1;f.animation.sample('AirLaunch',0,stance);
  placeV4Stance(f.rig.root,f.model,'AirLaunch',0);f.contact.update('AirLaunch',0,0);
  f.rig.root.scale.z=stance;
  const feet=['foot_l','foot_r','pelvis'].map(f.point),shoulders=f.point('upperarm_l').sub(f.point('upperarm_r'));
  const start=Math.atan2(-shoulders.z,shoulders.x);
  f.rig.root.scale.z=1;f.pose.update(direction,stance);f.rig.root.scale.z=stance;
  const rotated=f.point('upperarm_l').sub(f.point('upperarm_r'));
  const delta=Math.atan2(Math.sin(Math.atan2(-rotated.z,rotated.x)-start),Math.cos(Math.atan2(-rotated.z,rotated.x)-start));
  measured.push(T.MathUtils.radToDeg(delta));
  assert.equal(Math.sign(delta),direction);assert.ok(Math.abs(delta)>.65&&Math.abs(delta)<.85,'visible 44 degree chest wind-up');
  ['foot_l','foot_r','pelvis'].forEach((name,i)=>assert.ok(f.point(name).distanceTo(feet[i])<1e-8,'feet and hips do not slide'));
  f.rig.root.scale.z=1;f.pose.restore();f.rig.root.scale.z=stance;
  assert.ok(f.point('upperarm_l').sub(f.point('upperarm_r')).distanceTo(shoulders)<1e-8,'restores cleanly without stacking rotations');
 }}finally{f.pose.restore();f.animation.dispose();f.rig.dispose();}
 t.diagnostic(`Chest yaw degrees: ${measured.join(', ')}`);
});
