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
import {createSurferSecondaryPose} from './surf-secondary-motion';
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

test('live rig follow-through keeps deck contacts in both stances and yields to contact choreography',async t=>{
 const f=await fixture(),secondary=createSurferSecondaryPose(f.model);let maxFootError=0,maxHipMove=0,maxHandMove=0;
 try{for(const stance of [1,-1] as const){
  secondary.clear();f.rig.root.scale.z=1;f.animation.sample('Trim',0,stance);placeV4Stance(f.rig.root,f.model,'Trim',0);f.contact.update('Trim',0,0);
  secondary.update({time:0,enabled:true,stanceSign:stance,lean:0,compression:.25,extension:0,speed:9,yawRate:0,power:0,airborne:false,windup:0});
  for(let frame=1;frame<=90;frame++){
   secondary.restore();f.rig.root.scale.z=1;f.animation.sample('Trim',0,stance);placeV4Stance(f.rig.root,f.model,'Trim',0);f.contact.update('Trim',0,0);
   f.rig.root.scale.z=stance;const feet=['foot_l','foot_r'].map(f.point),hip=f.point('pelvis'),hands=['hand_l','hand_r'].map(f.point);f.rig.root.scale.z=1;
   secondary.update({time:frame/60,enabled:true,stanceSign:stance,lean:frame<45?.85:-.85,compression:frame<45?.85:.25,extension:frame>=45?1:0,speed:frame<45?12:9,yawRate:frame<45?1.4:-1.4,power:0,airborne:false,windup:0});
   f.contact.update('Trim',0,0);f.rig.root.scale.z=stance;
   ['foot_l','foot_r'].forEach((n,i)=>{const error=f.point(n).distanceTo(feet[i]);maxFootError=Math.max(error,maxFootError);assert.ok(error<.001,`${stance} foot contact ${error}`);});
   maxHipMove=Math.max(maxHipMove,f.point('pelvis').distanceTo(hip));hands.forEach((p,i)=>maxHandMove=Math.max(maxHandMove,p.distanceTo(f.point(['hand_l','hand_r'][i]))));
  }
  secondary.restore();f.rig.root.scale.z=1;f.animation.sample('AirLaunch',0,stance);
  const tracked=['pelvis','spine_03','upperarm_l','hand_r'].map(n=>f.model.getObjectByName(n)!);
  const before=tracked.map(b=>({p:b.position.clone(),q:b.quaternion.clone()}));
  secondary.update({time:1.52,enabled:false,stanceSign:stance,lean:1,compression:1,extension:0,speed:20,yawRate:5,power:0,airborne:true,windup:0});
  tracked.forEach((b,i)=>{assert.ok(b.position.equals(before[i].p));assert.ok(b.quaternion.equals(before[i].q));});
 }}finally{secondary.clear();f.animation.dispose();f.rig.dispose();}
 assert.ok(maxHipMove>.015);assert.ok(maxHandMove>.025);
 t.diagnostic(JSON.stringify({maxFootError,maxHipMove,maxHandMove}));
});
