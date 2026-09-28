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
import {startV4Ride,createSurfLineDemo} from '../src/surf-line-demo';
import {stepDynamicRide} from '../src/surf-dynamics';
import {faceContact,projectToFace} from '../src/surf-contact';
import {authoredRideOrientation} from '../src/surf-authored-frame';
import {createV4CarveContact} from '../src/surf-v4-carve-contact';
import {ridingDefaults} from '../src/wave';
const dt=1/120,s=ridingDefaults,start=40/(s.waveSpeed/3.6)+29/s.speed;
const {rig,model,animation}=await fixture();const board=new T.Group();board.add(rig.root);rig.root.scale.z=-1;
const waveRoot=new T.Group();waveRoot.add(board);
const carveContact=createV4CarveContact(model,waveRoot),contact=createV4FootContact(model,board),drive=createV4DrivePose(model),samples=[];
const m=startV4Ride(start,s),demo=createSurfLineDemo('extended');
for(let f=0;f<1800&&!demo.finished&&!m.reason;f++){
 const input=demo.update(m,dt),time=start+m.age;
 stepDynamicRide(m,input.rail,dt,time,s,input.crouch,input.foreAft,input.power,input.grab,0,undefined,{stall:0,armDrag:0});
 const c=faceContact(m.x,m.u,time,s),forward=c.along.clone().multiplyScalar(Math.cos(m.heading)).addScaledVector(c.across,Math.sin(m.heading)).normalize();
 carveContact.restore();drive.restore();animation.update({dt,age:m.age,lean:m.lean,compression:m.compression,power:m.power,grab:0,u:m.u,yawRate:m.yawRate,stanceSign:-1,flow:{bank:m.bank,releasing:m.drive.releasing,extension:m.drive.extension,push:m.drive.push}});
 placeV4Stance(rig.root,model,animation.clipName,animation.clipTime);drive.update(dt,m.lean,m.yawRate,-1,['Trim','Pump','BottomTurn','TopCarve','PowerCarve'].includes(animation.clipName));contact.update(animation.clipName);
 board.quaternion.copy(authoredRideOrientation(forward,c.normal,animation.boardTilt));
 const up=new T.Vector3(0,1,0).applyQuaternion(board.quaternion);
 board.position.copy(c.position).addScaledVector(c.normal,.04+.24*Math.sqrt(Math.max(0,1-c.normal.dot(up)**2)));board.updateMatrixWorld(true);
 carveContact.update(dt,animation.clipName,animation.clipTime,Math.max(m.power,(m.compression-.25)/.7),m.u,time,s,true);if(carveContact.metrics.shift>1e-6)contact.update(animation.clipName);
 if(f%12===0&&demo.phase>=3&&demo.phase<=4){
  const points=Object.fromEntries(['pelvis','hand_r','middle_03_r','Head'].map(n=>{const p=model.getObjectByName(n)!.getWorldPosition(new T.Vector3()),surface=projectToFace(p,m.u,time,s);return [n,{signedGap:p.clone().sub(surface.position).dot(surface.normal),distance:surface.distance}]}));
  samples.push({age:m.age,phase:demo.phase,clip:animation.clipName,time:animation.clipTime,u:m.u,correction:{...carveContact.metrics},points});
 }
}
console.log(JSON.stringify(samples,null,2));
