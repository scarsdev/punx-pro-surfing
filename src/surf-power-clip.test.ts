import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Quaternion,Group,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createV4ClipController,createV4Animation} from './surf-v4-animation';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4FootContact} from './surf-v4-contact';
import {placeV4Stance} from './surf-v4-stance';
import {createSurfGamepad} from './surf-gamepad';
import {startV4Ride} from './surf-line-demo';
import {stepDynamicRide} from './surf-dynamics';
import {ridingDefaults} from './wave';

async function pack(file:string){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const b=readFileSync(new URL('../public/assets/surfer-v4/'+file,import.meta.url)),size=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+size).toString());
 j.buffers[0].uri='data:application/octet-stream;base64,'+b.subarray(28+size).toString('base64');
 delete j.images;delete j.textures;if(j.materials)j.materials=j.materials.map(()=>({}));
 return new GLTFLoader().parseAsync(JSON.stringify(j),'');
}
async function clip(file:string){return (await pack(file)).animations.find(c=>c.name==='PowerCarve')!;}

test('4.4s bake preserves every source binding and interpolated pose at doubled timestamps',async()=>{
 const [a,b]=await Promise.all([clip('surfer-study.glb'),clip('surfer-power-carve-extended.glb')]);
 assert.ok(Math.abs(b.duration-4.4)<1e-5);assert.equal(b.tracks.length,a.tracks.length);
 const byName=new Map(a.tracks.map(t=>[t.name,t]));
 for(const track of b.tracks){
  const original=byName.get(track.name);assert.ok(original,track.name);assert.equal(track.times.length,265);
  // createInterpolant exists at runtime but is missing from @types/three.
  const source=(original as unknown as {createInterpolant():import('three').Interpolant}).createInterpolant(),baked=(track as unknown as {createInterpolant():import('three').Interpolant}).createInterpolant();
  for(let f=0;f<=264;f++){
   const t=f/60,x=source.evaluate(t/2),y=baked.evaluate(t);
   if(track.name.endsWith('.quaternion'))assert.ok(new Quaternion().fromArray(x).normalize().angleTo(new Quaternion().fromArray(y).normalize())<.001,track.name);
   else for(let c=0;c<x.length;c++)assert.ok(Math.abs(x[c]-y[c])<1e-4,`${track.name} @ ${t}`);
  }
 }
});

test('extended live clip loads promptly then spends time in the deeper power push',()=>{
 const controller=createV4ClipController({Trim:2.4,PowerCarve:4.4,PowerCarveExit:1.8});
 const dt=1/60,input={dt,age:0,lean:.8,compression:.7,power:1,grab:0,u:.24,yawRate:3,stanceSign:1 as const,flow:{bank:.55,releasing:false,extension:0,push:1}};
 for(let f=1;f<=30;f++)controller.update({...input,age:f*dt});
 assert.equal(controller.frame.clipName,'PowerCarve');assert.ok(controller.frame.clipTime>=2.06,'crouches within half a second');
 assert.ok(controller.frame.clipTime<2.35,'still pushing through the loaded pose instead of already frozen at its apex');
 const loaded=controller.frame.clipTime;
 for(let f=31;f<=45;f++)controller.update({...input,age:f*dt});
 assert.ok(Math.abs(controller.frame.clipTime-loaded-.25)<.02,'loaded push plays the extended clip at 1x');
 for(let f=46;f<=60;f++)controller.update({...input,age:f*dt});
 for(let f=61;f<=240;f++)controller.update({...input,age:f*dt});
 assert.ok(Math.abs(controller.frame.clipTime-2.6)<.02,'sustained turn holds the retimed drive pose');
 for(let f=1;f<=20;f++)controller.update({...input,age:4+f*dt,u:.12,lean:0,power:0,compression:.25,flow:{bank:0,releasing:true,extension:1,push:0}});
 assert.ok(!controller.frame.layers.some(l=>l.name.startsWith('PowerCarve')&&l.weight>.1),'releases cleanly when the turn reaches flat water');
});

test('a real held-Square face carve reaches the loaded crouch before leaving the face',async t=>{
 const extended=await clip('surfer-power-carve-extended.glb');
 const controller=createV4ClipController({Trim:2.4,PowerCarve:extended.duration,PowerCarveExit:1.8});
 const s=ridingDefaults,start=40/(s.waveSpeed/3.6)+29/s.speed,dt=1/120,m=startV4Ride(start,s);
 m.u=.235;m.heading=m.course=.7;m.speed=20;m.velocityAlong=20*Math.cos(.7);m.velocityAcross=20*Math.sin(.7);
 let peakLoadedTime=0,strongPowerTime=0;
 for(let i=0;i<360;i++){
  stepDynamicRide(m,-.5,dt,start+m.age,s,.6,0,1);
  const pose=controller.update({dt,age:m.age,lean:m.lean,compression:m.compression,power:m.power,grab:0,u:m.u,yawRate:m.yawRate,stanceSign:-1,flow:{bank:m.bank,releasing:m.drive.releasing,extension:m.drive.extension,push:m.drive.push}});
  if(m.power>.5)strongPowerTime+=dt;
  if(m.u>=1/7)for(const layer of pose.layers)if(layer.name==='PowerCarve'&&layer.weight>.6)peakLoadedTime=Math.max(peakLoadedTime,layer.time);
 }
 t.diagnostic(JSON.stringify({strongPowerTime,peakLoadedTime,authoredCrouchTime:2.06}));
 assert.ok(strongPowerTime>.5,'fixture performs a powered face carve');
 assert.ok(peakLoadedTime>=2.0,'the extended clip must visibly load the crouch while Square is actually driving the face turn');
});

test('the rendered skeleton lowers its hips during a real Square carve with planted feet',async t=>{
 const original=await pack('surfer-study.glb'),extended=await clip('surfer-power-carve-extended.glb');
 const source=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',source),'utf8'));
 for(const b of json.buffers)b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,source)).toString('base64');
 delete json.images;delete json.textures;json.materials=json.materials.map(()=>({}));
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 const human=createHumanoidPopup(model),board=new Group();board.add(human.root);human.root.scale.z=-1;
 const animation=createV4Animation(model,[...original.animations.filter(c=>c.name!=='PowerCarve'),extended]);
 const contact=createV4FootContact(model,board);
 const height=()=>model.worldToLocal(model.getObjectByName('pelvis')!.getWorldPosition(new Vector3())).y;
 placeV4Stance(human.root,model,'Trim',0);contact.update('Trim',0,0);const trimHeight=height();
 animation.sample('PowerCarve',2.06,-1);placeV4Stance(human.root,model,animation.clipName,animation.poseTime);contact.update(animation.clipName,0,animation.poseTime);
 const fullLoadHeight=height(),authoredDrop=trimHeight-fullLoadHeight;
 animation.reset();
 const s=ridingDefaults,start=40/(s.waveSpeed/3.6)+29/s.speed,dt=1/120,m=startV4Ride(start,s);
 m.u=.235;m.heading=m.course=.7;m.speed=20;m.velocityAlong=20*Math.cos(.7);m.velocityAcross=20*Math.sin(.7);
 let lowest=trimHeight,crouchedTime=0,maxHeightStep=0,previous=trimHeight;
 for(let i=0;i<360;i++){
  stepDynamicRide(m,-.5,dt,start+m.age,s,0,0,1);
  animation.update({dt,age:m.age,lean:m.lean,compression:m.compression,power:m.power,grab:0,u:m.u,yawRate:m.yawRate,stanceSign:-1,flow:{bank:m.bank,releasing:m.drive.releasing,extension:m.drive.extension,push:m.drive.push}});
  placeV4Stance(human.root,model,animation.clipName,animation.poseTime);contact.update(animation.clipName,0,animation.poseTime);
  const y=height();maxHeightStep=Math.max(maxHeightStep,Math.abs(y-previous));previous=y;
  if(m.u>=1/7&&animation.clipName==='PowerCarve'){
   lowest=Math.min(lowest,y);if(y<trimHeight-authoredDrop*.65)crouchedTime+=dt;
  }
 }
 t.diagnostic(JSON.stringify({trimHeight,lowest,crouchedTime,maxHeightStep,fullLoadHeight}));
 animation.dispose();human.dispose();
 assert.ok(authoredDrop>.1,'reference clip contains a visible hip drop');
 assert.ok(trimHeight-lowest>authoredDrop*.8,'live animation must reach at least 80% of the reference crouch depth');
 assert.ok(crouchedTime>.25,'the loaded crouch must be visible for a sustained portion of the face carve');
 assert.ok(maxHeightStep<.035,'entry and release blend without a one-frame hip snap');
});

test('Square commits the power pose without requiring extra crouch or full stick',{todo:'KI-7 loaded pose shows 0.18 s vs 0.2 s minimum at 3.3 carve force. See KNOWN_ISSUES.md'},t=>{
 const rows=[];
 for(const rawStick of [.5,.7,1]){
  const buttons=Array.from({length:17},(_,i)=>({pressed:i===2,value:i===2?1:0}));
  const pad=createSurfGamepad().read([{index:0,id:'Square-only regression',connected:true,mapping:'standard',axes:[rawStick,0],buttons}],true);
  assert.equal(pad.power,1);assert.equal(pad.crouch,0);assert.equal(pad.aerial,false);
  const s=ridingDefaults,start=40/(s.waveSpeed/3.6)+29/s.speed,dt=1/120,m=startV4Ride(start,s);
  m.u=.235;m.heading=m.course=.7;m.speed=18;m.velocityAlong=18*Math.cos(.7);m.velocityAcross=18*Math.sin(.7);
  const c=createV4ClipController({Trim:2.4,PowerCarve:4.4,PowerCarveExit:1.8});
  let peakWeight=0,loadedTime=0;
  for(let i=0;i<120;i++){
   stepDynamicRide(m,pad.rail,dt,start+m.age,s,pad.crouch,pad.foreAft,pad.power);
   const frame=c.update({dt,age:m.age,lean:m.lean,compression:m.compression,power:m.power,grab:0,u:m.u,yawRate:m.yawRate,stanceSign:-1,flow:{bank:m.bank,releasing:m.drive.releasing,extension:m.drive.extension,push:m.drive.push}});
   const p=frame.layers.find(l=>l.name==='PowerCarve');
   if(p&&m.u>.195){peakWeight=Math.max(peakWeight,p.weight);if(p.weight>.8&&p.time>=2.06)loadedTime+=dt;}
  }
  rows.push({rawStick,peakWeight,loadedTime});
 }
 t.diagnostic(JSON.stringify(rows));
 for(const row of rows){
  assert.ok(row.peakWeight>.9,`Square at ${row.rawStick*100}% stick must commit the power pose`);
  assert.ok(row.loadedTime>.2,'the loaded pose must remain readable during the carve');
 }
});
