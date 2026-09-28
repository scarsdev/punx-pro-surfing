import test from 'node:test';
import assert from 'node:assert/strict';
import { createV4ClipController, type V4AnimationInput, type V4AerialInput } from './surf-v4-animation';

const base: V4AnimationInput = {dt:1/60,age:10,lean:0,compression:.25,power:0,grab:0,u:.2,yawRate:0,stanceSign:1};
const air=(phase:V4AerialInput['phase'],time:number,progress=0):V4AerialInput=>({phase,time,progress,impact:.6,spin:0});

test('physics clock selects extension, normalized flight and impact without automatic grabs',()=>{
 const c=createV4ClipController();
 let frame=c.update({...base,lean:.9,power:1,grab:1,aerial:air('launch',.17)});
 assert.equal(frame.clipName,'AirLaunch');assert.equal(frame.clipTime,.17);assert.equal(frame.status,'Air launch');
 frame=c.update({...base,aerial:air('flight',9,.43)});
 assert.equal(frame.clipName,'AirFlight');assert.equal(frame.clipTime,.43);
 frame=c.update({...base,aerial:air('landing',.12,1)});
 assert.equal(frame.clipName,'AirLand');assert.equal(frame.clipTime,.12);
 assert.ok(frame.layers.some(l=>l.name==='AirFlight'&&l.weight>0),'Phase changes crossfade');
 frame=c.update({...base,dt:.3,aerial:air('landing',.75,1)});
 assert.equal(frame.clipTime,.75);
 frame=c.update(base);assert.equal(frame.clipName,'Trim');
 assert.ok(frame.layers.some(l=>l.name==='AirLand'&&l.weight>0),'Recovery fades into ride');
});

test('re-entering a fading aerial must sample current physics phase instead of stale cached time',()=>{
 const c=createV4ClipController();
 c.update({...base,dt:.2,aerial:air('flight',.7,.4)});
 c.update({...base,aerial:air('landing',.07,1)});
 const f=c.update({...base,aerial:air('flight',.9,.85)});
 assert.equal(f.clipTime,.85);assert.equal(f.layers.find(l=>l.name==='AirFlight')!.time,.85);
 assert.ok(Math.abs(f.layers.reduce((n,l)=>n+l.weight,0)-1)<1e-8);
});

test('aerial pause, reset, missing clips and invalid sample times remain bounded',()=>{
 const c=createV4ClipController();c.update({...base,aerial:air('flight',.4,.4)});
 const before=c.frame;c.update({...base,dt:0,aerial:air('landing',.2,1)});assert.deepEqual(c.frame,before);
 c.reset();assert.equal(c.update(base).clipName,'Trim');
 assert.equal(c.update({...base,aerial:air('launch',999)}).clipTime,.28);
 assert.equal(c.update({...base,aerial:air('flight',999,-10)}).clipTime,0);
 assert.equal(c.update({...base,aerial:air('flight',NaN,NaN)}).clipTime,0);
 assert.equal(c.update({...base,aerial:air('wipeout',.8)}).clipName,'Wipeout');
 const missing=createV4ClipController({Trim:2.4});
 assert.equal(missing.update({...base,aerial:air('flight',10,.7)}).clipName,'Trim');
});

test('entry completes before aerial inputs can replace the takeoff sequence',()=>{
 const c=createV4ClipController();c.reset(true);
 assert.equal(c.update({...base,age:.1,dt:.1,aerial:air('launch',.1)}).clipName,'PaddleToStand');
 assert.equal(c.update({...base,age:3.9,dt:3.8,aerial:air('launch',.2)}).clipName,'AirLaunch');
});

import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';

async function assetFixture(){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const source=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const original=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',source),'utf8'));
 original.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,source)).toString('base64'));
 const loader=new GLTFLoader();
 const parse=(j:any)=>{delete j.images;delete j.textures;j.materials=j.materials.map(()=>({}));return loader.parseAsync(JSON.stringify(j),'');};
 const clips=[];
 for(const name of ['surfer-study','surfer-aerials']){
  const bin=readFileSync(new URL(`../public/assets/surfer-v4/${name}.glb`,import.meta.url)),size=bin.readUInt32LE(12);
  const j=JSON.parse(bin.subarray(20,20+size).toString());j.buffers[0].uri='data:application/octet-stream;base64,'+bin.subarray(28+size).toString('base64');
  clips.push(...(await parse(j)).animations);
 }
 const model=(await parse(original)).scene,rig=createHumanoidPopup(model);
 return {model,rig,clips,animation:createV4Animation(model,clips),contact:createV4FootContact(model)};
}

test('actual aerial pack preserves root ownership, supported feet, asymmetric knees and anticipatory landing extension',async t=>{
 const {model,rig,clips,animation,contact}=await assetFixture();
 for(const [name,duration] of [['AirLaunch',.28],['AirFlight',1],['AirLand',.75]] as const){
  const clip=clips.find(c=>c.name===name)!;assert.ok(clip);assert.ok(Math.abs(clip.duration-duration)<1e-6);
 }
 const local=(n:string)=>model.worldToLocal(model.getObjectByName(n)!.getWorldPosition(new T.Vector3()));
 const pose=(phase:V4AerialInput['phase'],time:number,progress:number,stanceSign:1|-1=1)=>{
  animation.update({...base,dt:.2,stanceSign,aerial:air(phase,time,progress)});contact.update(animation.clipName);model.updateMatrixWorld(true);
  return local('pelvis').y;
 };
 const extension=pose('launch',.28,0),apex=pose('flight',.5,.5),approach=pose('flight',1,.98),impact=pose('landing',.12,1),recovery=pose('landing',.75,1);
 assert.ok(extension>.80&&apex>.50&&apex<.62&&approach>.75);
 assert.ok(impact>.58&&impact<.67&&recovery>.74&&recovery<.80);
 animation.reset();contact.update('Trim');assert.ok(Math.abs(local('pelvis').y-recovery)<1e-5,'Landing ends on exact Trim pelvis');
 let maxFootError=0;
 for(const sign of [1,-1] as const){
  rig.root.scale.z=sign;
  for(let i=0;i<=100;i++){
   pose('flight',i/100,i/100,sign);
   assert.ok(animation.boardTilt.angleTo(new T.Quaternion())<1e-6,'Air body clip must not add board bank');
   for(const side of ['l','r']){
    const actual=local(`foot_${side}`),expected=new T.Vector3(side==='l'?.27:-.59,.148,side==='l'?-.015:.015);
    maxFootError=Math.max(maxFootError,actual.distanceTo(expected));assert.ok(actual.distanceTo(expected)<1e-5);
    assert.ok(local(`calf_${side}`).y>.2,'Knee must remain above planted ankle');
    const hand=local(`hand_${side}`);assert.ok(hand.y>.65,'No implicit aerial rail grab');
    const elbow=local(`lowerarm_${side}`);
    const flex=180-T.MathUtils.radToDeg(local(`upperarm_${side}`).sub(elbow).angleTo(hand.clone().sub(elbow)));
    assert.ok(flex>=8&&flex<=115,`Authored elbow has bounded single-hinge flexion: ${flex}`);
   }
   assert.ok(Math.abs(local('calf_l').x-local('calf_r').x)>.3,'Asymmetric stance maintains separated knee positions');
  }
 }
 t.diagnostic(JSON.stringify({extension,apex,approach,impact,recovery,maxFootError}));
 animation.dispose();rig.dispose();
});


test('held aerial charge sustains anticipation without advancing launch or grabbing, then fades away on release',()=>{
 const c=createV4ClipController();
 for(let i=0;i<600;i++){
  const f=c.update({...base,grab:1,power:1,lean:.9,aerial:air('load',i/60,i/600)});
  assert.equal(f.clipName,'AirLaunch');assert.equal(f.clipTime,0);assert.equal(f.status,'Loading aerial');
 }
 const exit=c.update(base);assert.equal(exit.clipName,'Trim');
 assert.ok(exit.layers.some(l=>l.name==='AirLaunch'&&l.weight>0));
 assert.equal(c.update({...base,dt:.2}).layers.length,1);
});
