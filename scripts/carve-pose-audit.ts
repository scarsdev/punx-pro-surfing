import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from '../src/humanoid-popup';
import {createV4Animation} from '../src/surf-v4-animation';
import {createV4FootContact} from '../src/surf-v4-contact';
import {createV4DrivePose} from '../src/surf-v4-drive-pose';
import {boardRidingSurface} from '../src/surf-board';
import {placeV4Stance} from '../src/surf-v4-stance';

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
 return {rig,model,clips:gltf.animations,animation:createV4Animation(model,gltf.animations),contact:createV4FootContact(model)};
}


const {placeV4Stance}=await import('../src/surf-v4-stance');
const {rig,model,animation}=await fixture();
const board=new T.Group();board.add(rig.root);const contact=createV4FootContact(model,board);
const p=(n:string)=>model.worldToLocal(model.getObjectByName(n)!.getWorldPosition(new T.Vector3()));
const flex=(a:string,b:string,c:string)=>180-T.MathUtils.radToDeg(p(a).sub(p(b)).angleTo(p(c).sub(p(b))));
for(const stanceSign of [1,-1] as const){
 rig.root.scale.z=stanceSign;animation.reset();
 for(let f=0;f<240;f++){
  animation.update({dt:1/120,age:f/120,lean:.32*stanceSign,compression:.81,power:1,grab:0,u:.24,yawRate:-2*stanceSign,stanceSign,flow:{bank:.22*stanceSign,releasing:false,extension:0,push:0}});
  placeV4Stance(rig.root,model,animation.clipName,animation.clipTime);contact.update(animation.clipName);board.quaternion.copy(animation.boardTilt);board.updateMatrixWorld(true);
 }
 const torso=p('spine_03').sub(p('pelvis'));
 console.log(JSON.stringify({stanceSign,clip:animation.clipName,time:animation.clipTime,torso:torso.toArray(),neck:p('neck_01').sub(p('pelvis')).toArray(),frontKnee:flex('thigh_l','calf_l','foot_l'),rearKnee:flex('thigh_r','calf_r','foot_r'),frontElbow:flex('upperarm_l','lowerarm_l','hand_l'),rearElbow:flex('upperarm_r','lowerarm_r','hand_r'),points:Object.fromEntries(['pelvis','spine_03','neck_01','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r','foot_l','foot_r'].map(n=>[n,p(n).toArray()]))}));
}
