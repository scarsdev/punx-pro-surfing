import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createV4Animation} from './surf-v4-animation';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4FootContact} from './surf-v4-contact';
import {placeV4Stance} from './surf-v4-stance';

async function pack(file:string){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const b=readFileSync(new URL('../public/assets/surfer-v4/'+file,import.meta.url)),size=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+size).toString());
 j.buffers[0].uri='data:application/octet-stream;base64,'+b.subarray(28+size).toString('base64');
 delete j.images;delete j.textures;if(j.materials)j.materials=j.materials.map(()=>({}));
 return new GLTFLoader().parseAsync(JSON.stringify(j),'');
}
async function clip(file:string){return (await pack(file)).animations.find(c=>c.name==='PowerCarve')!;}



import * as T from 'three';
import {createPowerCarvePose,powerCarveGesture} from './surf-power-carve-pose';
async function fixture(){
 const original=await pack('surfer-study.glb'),extended=await clip('surfer-power-carve-extended.glb');
 const source=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',source),'utf8'));
 for(const b of json.buffers)b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,source)).toString('base64');
 delete json.images;delete json.textures;json.materials=json.materials.map(()=>({}));
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 const human=createHumanoidPopup(model),board=new Group();board.add(human.root);
 const animation=createV4Animation(model,[...original.animations.filter(c=>c.name!=='PowerCarve'),extended]);
 const contact=createV4FootContact(model,board),overlay=createPowerCarvePose(human);
 const p=(n:string)=>human.root.worldToLocal(model.getObjectByName(n)!.getWorldPosition(new Vector3()));
 const sample=(time=1.3)=>{overlay.restore();animation.sample('PowerCarve',time*2,-1);placeV4Stance(human.root,model,'PowerCarve',time);contact.update('PowerCarve',0,time);};
 const snapshot=()=>[...human.rests].map(([n,r])=>({n,p:r.bone.position.toArray(),q:r.bone.quaternion.toArray(),s:r.bone.scale.toArray()}));
 const flex=(s:string)=>{const knee=p(`calf_${s}`);return 180-T.MathUtils.radToDeg(p(`thigh_${s}`).sub(knee).angleTo(p(`foot_${s}`).sub(knee)));};
 const lengths=()=>[...human.rests].filter(([n,r])=>n!=='pelvis'&&r.bone.parent instanceof T.Bone).map(([n,r])=>[n,p(n).distanceTo(human.root.worldToLocal(r.bone.parent!.getWorldPosition(new Vector3())))] as const);
 const close=()=>{overlay.clear();animation.dispose();human.dispose();};sample();
 return {human,board,model,animation,contact,overlay,p,sample,snapshot,flex,lengths,close};
}

test('power carve extends the front leg, loads rear knee and keeps both ankles planted',async t=>{
 const f=await fixture();try{
  const before=f.snapshot(),lengths=f.lengths(),ankles=['l','r'].map(s=>f.p(`foot_${s}`));
  for(let i=0;i<90;i++)f.overlay.update(1/60,'PowerCarve',1.3,true);
  const front=f.flex('l'),rear=f.flex('r');
  t.diagnostic(`knee flex front ${front}, rear ${rear}; pelvis ${f.p('pelvis').toArray()}; ankle error ${f.overlay.metrics.maxFootError}`);
  assert.ok(front<rear-15,'front leg drives long while rear knee remains loaded');
  assert.ok(front>=11&&rear<136,'no locked or collapsed knees');
  // the classic console surf game drive (1 Oct reference): back arm up, front arm out and down (was the reverse).
  assert.ok(f.p('hand_r').y>f.p('hand_l').y+.25,'arms open independently: back hand high, front hand low');
  for(const [i,s]of ['l','r'].entries())assert.ok(f.p(`foot_${s}`).distanceTo(ankles[i])<1e-5);
  f.lengths().forEach(([n,v],i)=>assert.ok(Math.abs(v-lengths[i][1])<2e-6,`${n} stretched`));
  f.overlay.restore();assert.deepEqual(f.snapshot(),before);
 }finally{f.close();}
});

test('power carve loads, extends, recoils, freezes and exits without touching other move poses',async()=>{
 const f=await fixture();try{
  assert.equal(powerCarveGesture('Trim',2).weight,0);
  assert.ok(powerCarveGesture('PowerCarve',.3).extension<powerCarveGesture('PowerCarve',1).extension);
  assert.ok(powerCarveGesture('PowerCarveExit',.30).recoil>.9);
  const before=f.snapshot();for(let i=0;i<90;i++)f.overlay.update(1/60,'PowerCarve',1.3,true);
  const drive=f.p('pelvis'),front=f.flex('l');
  for(let i=0;i<15;i++)f.overlay.update(1/60,'PowerCarveExit',.30,true);
  assert.ok(f.p('pelvis').x>drive.x+.10,'hip returns over front knee during recoil');
  assert.ok(f.flex('l')>front+15,'front knee draws up during recovery');
  const paused=f.snapshot();f.overlay.update(0,'PowerCarveExit',.6,true);assert.deepEqual(f.snapshot(),paused);
  for(let i=0;i<120;i++)f.overlay.update(1/60,'Trim',0,true);
  assert.equal(f.overlay.metrics.weight,0);assert.deepEqual(f.snapshot(),before);
  f.overlay.update(1/60,'PowerCarve',1,true);f.overlay.update(1/60,'AirFlight',1,false);assert.deepEqual(f.snapshot(),before);
 }finally{f.close();}
});

test('power carve elbow hinges stay anatomical and forearms do not counter-twist during load and release',async t=>{
 const f=await fixture();let maxTwist=0,minFlex=Infinity,maxFlex=-Infinity,maxJump=0,worstFrame=0;
 try{
  let last=f.p('hand_l');
  for(let i=0;i<240;i++){
   f.overlay.update(1/60,i<120?'PowerCarve':'PowerCarveExit',i<120?Math.min(1.3,i/60):(i-120)/60,true);
   const jump=last.distanceTo(f.p('hand_l'));if(jump>maxJump){maxJump=jump;worstFrame=i;}last=f.p('hand_l');
   if(f.overlay.metrics.weight<.001)continue;
   for(const s of ['l','r']){
    const upper=f.human.rests.get(`upperarm_${s}`)!,lower=f.human.rests.get(`lowerarm_${s}`)!,hand=f.human.rests.get(`hand_${s}`)!;
    const delta=lower.localQ.clone().normalize().invert().multiply(lower.bone.quaternion).normalize();
    const angles=[hand.localP.clone().normalize(),lower.p.clone().sub(upper.p).cross(hand.p.clone().sub(lower.p)).normalize().applyQuaternion(lower.q.clone().invert())].map(axis=>{
     const a=2*Math.atan2(new Vector3(delta.x,delta.y,delta.z).dot(axis),delta.w);return T.MathUtils.radToDeg(T.MathUtils.euclideanModulo(a+Math.PI,2*Math.PI)-Math.PI);
    });
    maxTwist=Math.max(maxTwist,Math.abs(angles[0]));minFlex=Math.min(minFlex,angles[1]);maxFlex=Math.max(maxFlex,angles[1]);
   }
  }
  t.diagnostic(`forearm twist ${maxTwist}; elbow flex ${minFlex}..${maxFlex}; hand frame displacement ${maxJump} at frame ${worstFrame}`);
  assert.ok(maxTwist<8);assert.ok(minFlex>-5&&maxFlex<145);assert.ok(maxJump<.09);
 }finally{f.close();}
});

test('power carve solves in the neutral frame, with equal anatomy for both displayed stances',async()=>{
 const f=await fixture();let ref:number[]|undefined;
 try{for(const mirror of [1,-1]){
  f.overlay.clear();f.human.root.scale.z=1;f.board.rotation.set(.4,.3,-.1);f.board.scale.x=mirror;f.sample();
  for(let i=0;i<90;i++)f.overlay.update(1/60,'PowerCarve',1.3,true);
  f.human.root.scale.z=mirror;f.human.root.updateMatrixWorld(true);
  const points=['pelvis','hand_l','hand_r','foot_l','foot_r'].flatMap(n=>f.p(n).toArray());
  if(ref)points.forEach((v,i)=>assert.ok(Math.abs(v-ref![i])<1e-6));else ref=points;
 }}finally{f.close();}
});

test('live Square loading and release preserve the final deck contacts in both stances',async t=>{
 const {startV4Ride}=await import('./surf-line-demo');
 const {stepDynamicRide}=await import('./surf-dynamics');
 const {ridingDefaults:s}=await import('./wave');
 let peak=0,worstFoot=0,worstHandStep=0;
 for(const stanceSign of [1,-1] as const){
  const f=await fixture();try{
   f.animation.reset();const start=40/(s.waveSpeed/3.6)+29/s.speed,dt=1/120,m=startV4Ride(start,s);
   m.u=.235;m.heading=m.course=.7;m.speed=20;m.velocityAlong=20*Math.cos(.7);m.velocityAcross=20*Math.sin(.7);
   let previous:Vector3|undefined;
   for(let i=0;i<360;i++){
    f.human.root.scale.z=1;f.overlay.restore();
    stepDynamicRide(m,-.5,dt,start+m.age,s,.6,0,i<100?1:0);
    f.animation.update({dt,age:m.age,lean:m.lean,compression:m.compression,power:m.power,grab:0,u:m.u,yawRate:m.yawRate,stanceSign,flow:{bank:m.bank,releasing:m.drive.releasing,extension:m.drive.extension,push:m.drive.push}});
    const clip=f.animation.clipName,time=f.animation.poseTime;
    placeV4Stance(f.human.root,f.model,clip,time);f.contact.update(clip,0,time);
    const ankles=['l','r'].map(s=>f.p(`foot_${s}`));
    f.overlay.update(dt,clip,time,true);peak=Math.max(peak,f.overlay.metrics.weight);
    f.contact.update(clip,0,time);
    for(const [i,side]of ['l','r'].entries())worstFoot=Math.max(worstFoot,ankles[i].distanceTo(f.p(`foot_${side}`)));
    const hand=f.p('hand_l');if(previous)worstHandStep=Math.max(worstHandStep,hand.distanceTo(previous));previous=hand;
    f.human.root.scale.z=stanceSign;f.human.root.updateMatrixWorld(true);
   }
  }finally{f.close();}
 }
 t.diagnostic(`peak gesture ${peak}; final ankle error ${worstFoot}m; hand step ${worstHandStep}m at 120Hz`);
 assert.ok(peak>.94,'Square reaches the extended drive');assert.ok(worstFoot<1e-5);assert.ok(worstHandStep<.085,'load and release remain continuous');
});
