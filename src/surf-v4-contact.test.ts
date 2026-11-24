import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {FRONT_FOOT,createV4FootContact} from './surf-v4-contact';
import {createV4DrivePose} from './surf-v4-drive-pose';
import {boardDeck,boardRidingSurface,RIDER_STANCE} from './surf-board';
import {placeV4Stance} from './surf-v4-stance';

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

test('v4 real-rig blends keep both planted ankles fixed under bank, heading and either stance',async t=>{
 const {rig,model,animation,contact}=await fixture();const board=new T.Group();board.position.set(20,4,-15);board.rotation.set(.7,1.4,-.3);board.add(rig.root);
 let maxError=0;
 for(const sign of [1,-1] as const){
  rig.root.scale.z=sign;animation.reset();
  for(let f=0;f<660;f++){
   animation.update({dt:1/60,age:f/60,lean:f<180?-.8:f<360?.8:f<480?0:-.8,compression:.6,power:f>=480?1:0,grab:0,u:.2,yawRate:.3,stanceSign:sign});
   const arm=model.getObjectByName('upperarm_r')!.quaternion.clone();contact.update(animation.clipName);
   assert.ok(arm.equals(model.getObjectByName('upperarm_r')!.quaternion),'Contact cleanup must preserve authored arms');
   for(const side of ['l','r']){
    const actual=model.worldToLocal(model.getObjectByName(`foot_${side}`)!.getWorldPosition(new T.Vector3()));
    const expected=new T.Vector3(side==='l'?.27:-.59,.148,side==='l'?-.015:.015);
    maxError=Math.max(maxError,actual.distanceTo(expected));assert.ok(actual.distanceTo(expected)<1e-5,`Planted ${side} drift at ${f}`);
   }
  }
 }
 t.diagnostic(`1320 pose samples, maximum model-space ankle drift ${maxError}m`);animation.dispose();rig.dispose();
});

test('v4 retains the popup slide and calibrated standing sole clearance on the game deck',async()=>{
 const {rig,model,animation}=await fixture(),board=new T.Group();board.add(rig.root);const contact=createV4FootContact(model,board);
 animation.reset(true);
 for(let f=1;f<=195;f++){
  animation.update({dt:1/60,age:f/60,lean:0,compression:.25,power:0,grab:0,u:.2,yawRate:0,stanceSign:1,entry:true});
  if(animation.clipName==='PaddleToStand'){
   const foot=model.getObjectByName('foot_l')!,q=foot.quaternion.clone(),p=foot.getWorldPosition(new T.Vector3());contact.update(animation.clipName);
   assert.ok(q.equals(foot.quaternion)&&p.distanceTo(foot.getWorldPosition(new T.Vector3()))<1e-9,'Do not pin the sliding front foot');
  }
 }
 animation.reset();placeV4Stance(rig.root,model,'Trim',0);contact.update('Trim');rig.root.updateMatrixWorld(true);
 const body=model.getObjectByName('SuperHero_Male') as T.SkinnedMesh;body.skeleton.update();
 for(const side of ['l','r']){
  let clearance=Infinity;
  const skin=body.geometry.attributes.skinIndex,weights=body.geometry.attributes.skinWeight;
  for(let i=0;i<skin.count;i++){
   let weight=0;for(let k=0;k<4;k++){const name=body.skeleton.bones[skin.getComponent(i,k)].name;if(name===`foot_${side}`||name===`ball_${side}`)weight+=weights.getComponent(i,k);}
   if(weight>.8){const p=body.localToWorld(body.getVertexPosition(i,new T.Vector3()));clearance=Math.min(clearance,p.y-boardRidingSurface(p.x,p.z));}
  }
  assert.ok(clearance>=0&&clearance<.009,`${side} sole/deck clearance ${clearance}m`);
 }
 animation.dispose();rig.dispose();
});

test('grounded turns retain supported hip clearance instead of collapsing into the old deep tuck',async t=>{
 const {rig,model,animation,contact}=await fixture();const read=(n:string)=>model.worldToLocal(model.getObjectByName(n)!.getWorldPosition(new T.Vector3()));
 const samples=[];
 for(const [lean,power,name] of [[-.8,0,'BottomTurn'],[.8,0,'TopCarve'],[.8,1,'PowerCarve']] as const){
  animation.reset();for(let f=0;f<200;f++){animation.update({dt:1/60,age:f/60,lean,compression:.65,power,grab:0,u:.2,yawRate:.3,stanceSign:1});contact.update(animation.clipName);}
  assert.equal(animation.clipName,name);const hip=read('pelvis').y;assert.ok(hip>.60&&hip<.72,`${name}: hip height ${hip}`);
  const flex=['l','r'].map(s=>{const knee=read(`calf_${s}`);return 180-T.MathUtils.radToDeg(read(`thigh_${s}`).sub(knee).angleTo(read(`foot_${s}`).sub(knee)));});assert.ok(Math.max(...flex)<110,`${name}: excessive loaded knee tuck ${flex}`);samples.push({name,hip,flex});
 }
 t.diagnostic(JSON.stringify(samples));animation.dispose();rig.dispose();
});

test('standing trim has rear-leg support, forward chest bias and relaxed elbows',async t=>{
 const {rig,model,animation,contact}=await fixture();
 const point=(n:string)=>model.getObjectByName(n)!.getWorldPosition(new T.Vector3());
 const flex=(a:string,b:string,c:string)=>180-T.MathUtils.radToDeg(point(a).sub(point(b)).angleTo(point(c).sub(point(b))));
 let minimumRearBias=Infinity,minimumForward=Infinity;
 for(const sign of [1,-1] as const){
  rig.root.scale.z=sign;animation.reset();
  for(let f=0;f<144;f++){
   animation.update({dt:1/60,age:f/60,lean:0,compression:.25,power:0,grab:0,u:.2,yawRate:0,stanceSign:sign});contact.update('Trim');
   const hip=point('pelvis'),chest=point('spine_03');
   const front=flex('thigh_l','calf_l','foot_l'),rear=flex('thigh_r','calf_r','foot_r');
   minimumRearBias=Math.min(minimumRearBias,rear-front);minimumForward=Math.min(minimumForward,chest.x-hip.x);
   assert.ok(hip.y>.70&&hip.y<.77,`Trim should be softly flexed, hip ${hip.y}`);
   assert.ok(rear>front+8,`Rear knee should fold more than front: ${rear}/${front}`);
   assert.ok(chest.x>hip.x+.04,'Chest should lead toward the nose, not sit behind the hips');
   for(const side of ['l','r']){const elbow=flex(`upperarm_${side}`,`lowerarm_${side}`,`hand_${side}`);assert.ok(elbow>20&&elbow<55,`Relaxed ${side} elbow: ${elbow}`);}
  }
 }
 t.diagnostic(JSON.stringify({minimumRearBias,minimumForward}));animation.dispose();rig.dispose();
});

test('pop-up and takeoff finish on the same complete standing pose as Trim',async()=>{
 const {rig,model,clips,animation}=await fixture();animation.dispose();
 const mixer=new T.AnimationMixer(model),bones:T.Bone[]=[];model.traverse(o=>{if(o instanceof T.Bone&&o.name!=='root')bones.push(o);});
 const sample=(name:string,end=false)=>{
  mixer.stopAllAction();const clip=clips.find(c=>c.name===name)!.clone();clip.tracks=clip.tracks.filter(t=>!t.name.startsWith('root.'));
  const action=mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();mixer.update(end?clip.duration:0);
  return bones.map(b=>({q:b.quaternion.clone(),p:b.position.clone(),name:b.name}));
 };
 const trim=sample('Trim');
 for(const name of ['PopUp','PaddleToStand','TakeOff']){
  const end=sample(name,true);
  end.forEach((b,i)=>{assert.ok(b.q.angleTo(trim[i].q)<.001,`${name} ${b.name} rotation mismatch`);assert.ok(b.p.distanceTo(trim[i].p)<1e-5,`${name} ${b.name} position mismatch`);});
 }
 mixer.stopAllAction();mixer.uncacheRoot(model);rig.dispose();
});

test('authored shoulders and wrists move continuously through riding clips and return to trim',async t=>{
 const {rig,model,clips,animation}=await fixture();animation.dispose();
 const mixer=new T.AnimationMixer(model),names=['clavicle_l','clavicle_r','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','hand_l','hand_r','thumb_01_l','thumb_01_r'];
 const bones=names.map(n=>model.getObjectByName(n)!);let maxStep=0;
 for(const name of ['Trim','BottomTurn','TopCarve','PowerCarve','Roundhouse','LinkedCarves']){
  mixer.stopAllAction();const clip=clips.find(c=>c.name===name)!.clone();clip.tracks=clip.tracks.filter(t=>!t.name.startsWith('root.'));const action=mixer.clipAction(clip);action.play();mixer.update(0);
  let previous=bones.map(b=>b.quaternion.clone());
  for(let f=1;f<=Math.round(clip.duration*60)+1;f++){
   mixer.update(1/60);
   bones.forEach((b,i)=>{const step=b.quaternion.angleTo(previous[i]);maxStep=Math.max(maxStep,step);assert.ok(Number.isFinite(step)&&step<.35,`${name} ${b.name} jumped ${step} rad at ${f}`);previous[i].copy(b.quaternion);});
  }
 }
 t.diagnostic(`Maximum arm/shoulder/wrist step at 60 Hz: ${maxStep} radians`);mixer.stopAllAction();mixer.uncacheRoot(model);rig.dispose();
});

test('live loading and exit gestures keep planted feet and continuous head/hand motion in both stances',async t=>{
 const {rig,model,animation,contact}=await fixture();let maxStep=0,exitFrames=0,peak={f:0,name:'',clip:''};
 for(const sign of [1,-1] as const){
  animation.reset();const previous=new Map<string,T.Vector3>();
  for(let f=0;f<420;f++){
   const phase=Math.floor(f/140),loaded=f%140<90,lean=loaded?(phase===0?-.8:.8):0;
   animation.update({dt:1/120,age:f/120,lean,compression:loaded?.88:.25,power:phase===2?1:0,grab:0,u:.2,yawRate:lean,stanceSign:sign,flow:{bank:lean*.7,releasing:!loaded,extension:Math.min(1,(f%140-90)/40),push:loaded?0:2}});
   contact.update(animation.clipName);model.updateMatrixWorld(true);
   if(animation.clipName.endsWith('Exit'))exitFrames++;
   for(const side of ['l','r']){
    const p=model.worldToLocal(model.getObjectByName(`foot_${side}`)!.getWorldPosition(new T.Vector3()));
    assert.ok(p.distanceTo(new T.Vector3(side==='l'?.27:-.59,.148,side==='l'?-.015:.015))<1e-5);
   }
   for(const name of ['Head','hand_l','hand_r','pelvis']){
    const p=model.worldToLocal(model.getObjectByName(name)!.getWorldPosition(new T.Vector3()));
    assert.ok(p.toArray().every(Number.isFinite));if(previous.has(name)&&p.distanceTo(previous.get(name)!)>maxStep){maxStep=p.distanceTo(previous.get(name)!);peak={f,name,clip:animation.clipName};}previous.set(name,p);
   }
  }
 }
 t.diagnostic(JSON.stringify(peak));assert.ok(exitFrames>100);assert.ok(maxStep<.12,`no one-frame limb teleport: ${maxStep}`);
 t.diagnostic(JSON.stringify({exitFrames,maxStep}));animation.dispose();rig.dispose();
});

test('held bottom turn reaches the rear arm out toward the water with an open supported palm in both controllers and stances',async t=>{
 const {rig,model,animation,contact}=await fixture(),board=new T.Group();board.add(rig.root);
 const drive=createV4DrivePose(model);
 const point=(n:string)=>model.getObjectByName(n)!.getWorldPosition(new T.Vector3());
 let maxWrist=0,minForward=1,minPalmUp=1,minReach=1,maxElbow=0,minOutside=Infinity;
 for(const stance of [1,-1] as const)for(const momentum of [false,true])for(const compression of [.72,.86,.95]){
  drive.clear();rig.root.scale.z=stance;animation.reset();
  for(let f=0;f<180;f++){
   drive.restore();
   animation.update({dt:1/60,age:f/60,lean:-.35*stance,compression,power:0,grab:0,u:.2,yawRate:.65,stanceSign:stance,
    ...(momentum?{flow:{bank:-.55*stance,releasing:false,extension:0,push:0}}:{})});
   drive.update(1/60,-.35*stance,.65,stance,momentum);
   contact.update(animation.clipName);board.quaternion.copy(animation.boardTilt);board.updateMatrixWorld(true);
   if(f<120)continue;
   assert.equal(animation.clipName,'BottomTurn');
   const shoulder=point('upperarm_r'),elbow=point('lowerarm_r'),hand=point('hand_r');
   const upper=elbow.clone().sub(shoulder),lower=hand.clone().sub(elbow);
   const reach=hand.distanceTo(shoulder)/(upper.length()+lower.length()),flex=T.MathUtils.radToDeg(upper.angleTo(lower));
   const outside=(hand.z-shoulder.z)*stance;
   minReach=Math.min(minReach,reach);maxElbow=Math.max(maxElbow,flex);minOutside=Math.min(minOutside,outside);
   assert.ok(reach>.90&&flex>15&&flex<60,'Rear arm needs a long soft reach, not a right-angle fold into the waist');
   assert.ok(outside>.14&&hand.y<shoulder.y-.15,'Palm must reach beyond the shoulder toward the water, not back into the ribs');
   const forearm=lower.normalize(),fingers=point('middle_01_r').sub(hand).normalize();
   const across=point('index_01_r').sub(point('pinky_01_r')).normalize();
   const palmUp=fingers.clone().cross(across).normalize().multiplyScalar(stance);
   const wrist=T.MathUtils.radToDeg(forearm.angleTo(fingers));
   maxWrist=Math.max(maxWrist,wrist);minForward=Math.min(minForward,fingers.x);minPalmUp=Math.min(minPalmUp,palmUp.y);
   assert.ok(elbow.y<shoulder.y-.10,'Rear elbow must lower toward the water');
   assert.ok(hand.x>elbow.x+.07&&fingers.x>.45,'Forearm and fingers must reach forward as well as out beside the surfer');
   assert.ok(fingers.y>-.4&&palmUp.y>.5,'Open palm must face toward the surface with fingers presented ahead');
   assert.ok(wrist<30,'Present the palm without breaking the wrist away from the forearm');
   const first=point('middle_02_r').sub(point('middle_01_r')),second=point('middle_03_r').sub(point('middle_02_r'));
   assert.ok(T.MathUtils.radToDeg(first.angleTo(second))<20,'Skimming preparation needs open fingers');
  }
 }
 t.diagnostic(JSON.stringify({maxWrist,minForward,minPalmUp,minReach,maxElbow,minOutside}));drive.clear();animation.dispose();rig.dispose();
});

test('face carve drives the tail leg while folding the front knee and keeps two distinct open-arm roles',async t=>{
 const {rig,model,animation}=await fixture(),board=new T.Group();board.add(rig.root);
 const contact=createV4FootContact(model,board);
 const p=(n:string)=>model.worldToLocal(model.getObjectByName(n)!.getWorldPosition(new T.Vector3()));
 const flex=(a:string,b:string,c:string)=>180-T.MathUtils.radToDeg(p(a).sub(p(b)).angleTo(p(c).sub(p(b))));
 const samples=[];
 for(const stanceSign of [1,-1] as const){
  rig.root.scale.z=stanceSign;animation.reset();
  for(let f=0;f<240;f++){
   animation.update({dt:1/120,age:f/120,lean:.32*stanceSign,compression:.81,power:1,grab:0,u:.24,yawRate:-2*stanceSign,stanceSign,
    flow:{bank:.22*stanceSign,releasing:false,extension:0,push:0}});
   placeV4Stance(rig.root,model,animation.clipName,animation.clipTime);
   contact.update(animation.clipName);
  }
  assert.equal(animation.clipName,'PowerCarve');
  const front=flex('thigh_l','calf_l','foot_l'),rear=flex('thigh_r','calf_r','foot_r');
  assert.ok(front>rear+7&&front<105,'front knee folds while the rear leg pushes into the tail');
  const torso=p('spine_03').sub(p('pelvis'));
  assert.ok(torso.x>.06,`loaded chest must lead noseward rather than recline toward the tail: ${torso.x}m`);
  const inclination=T.MathUtils.radToDeg(torso.angleTo(new T.Vector3(0,1,0)));
  assert.ok(inclination>25&&inclination<55,`torso hinges across the rail without standing rigidly on the steep bank: ${inclination} degrees`);
  const leading=flex('upperarm_l','lowerarm_l','hand_l'),trailing=flex('upperarm_r','lowerarm_r','hand_r');
  assert.ok(leading>80&&leading<110,'leading elbow folds further beside the head under full exertion');
  assert.ok(trailing>12&&trailing<40,'trailing arm opens with a supported soft elbow');
  for(const side of ['l','r'])assert.ok(model.getObjectByName(`middle_02_${side}`)!.quaternion.angleTo(new T.Quaternion())<.4,'carve hands must remain open');
  samples.push({stanceSign,front,rear,leading,trailing,chestForward:torso.x,inclination});
 }
 t.diagnostic(JSON.stringify(samples));animation.dispose();rig.dispose();
});


test('late power push reaches the curved face without stretching legs or losing planted feet',async t=>{
 const {createV4CarveContact}=await import('./surf-v4-carve-contact');
 const {startV4Ride,createSurfLineDemo}=await import('./surf-line-demo');
 const {stepDynamicRide}=await import('./surf-dynamics');
 const {faceContact,projectToFace}=await import('./surf-contact');
 const {authoredRideOrientation}=await import('./surf-authored-frame');
 const {ridingDefaults}=await import('./wave');
 const {RIDER_STANCE}=await import('./surf-board');
 const {rig,model,animation}=await fixture(),wave=new T.Group(),board=new T.Group();wave.add(board);board.add(rig.root);rig.root.scale.z=-1;
 const contact=createV4FootContact(model,board),carve=createV4CarveContact(model,wave),drive=createV4DrivePose(model);
 const dt=1/120,s=ridingDefaults,start=40/(s.waveSpeed/3.6)+29/s.speed,m=startV4Ride(start,s),demo=createSurfLineDemo('extended');
 let minimumHip=Infinity,minimumFingers=Infinity,maxFootDrift=0,maxStretch=0,maxCorrection=0;
 for(let frame=0;frame<900&&!demo.finished&&!m.reason;frame++){
  const input=demo.update(m,dt),time=start+m.age;
  stepDynamicRide(m,input.rail,dt,time,s,input.crouch,input.foreAft,input.power,input.grab,0,undefined,{stall:0,armDrag:0});
  const c=faceContact(m.x,m.u,time,s),forward=c.along.clone().multiplyScalar(Math.cos(m.heading)).addScaledVector(c.across,Math.sin(m.heading)).normalize();
  carve.restore();drive.restore();animation.update({dt,age:m.age,lean:m.lean,compression:m.compression,power:m.power,grab:0,u:m.u,yawRate:m.yawRate,stanceSign:-1,flow:{bank:m.bank,releasing:m.drive.releasing,extension:m.drive.extension,push:m.drive.push}});
  placeV4Stance(rig.root,model,animation.clipName,animation.clipTime);drive.update(dt,m.lean,m.yawRate,-1,['Trim','Pump','BottomTurn','TopCarve','PowerCarve'].includes(animation.clipName));contact.update(animation.clipName);
  board.quaternion.copy(authoredRideOrientation(forward,c.normal,animation.boardTilt));
  const up=new T.Vector3(0,1,0).applyQuaternion(board.quaternion);
  board.position.copy(c.position).addScaledVector(c.normal,.04+.24*Math.sqrt(Math.max(0,1-c.normal.dot(up)**2)));board.updateMatrixWorld(true);
  const point=(name:string)=>model.getObjectByName(name)!.getWorldPosition(new T.Vector3());
  const chains=[['thigh_l','calf_l'],['calf_l','foot_l'],['thigh_r','calf_r'],['calf_r','foot_r'],['upperarm_r','lowerarm_r'],['lowerarm_r','hand_r']];
  const lengths=chains.map(([a,b])=>point(a).distanceTo(point(b)));
  carve.update(dt,animation.clipName,animation.clipTime,Math.max(m.power,(m.compression-.25)/.7),m.u,time,s,true);
  if(carve.metrics.shift>1e-6)contact.update(animation.clipName);
  chains.forEach(([a,b],i)=>maxStretch=Math.max(maxStretch,Math.abs(point(a).distanceTo(point(b))-lengths[i])));
  for(const side of ['l','r']){
   const ankle=board.worldToLocal(point(`foot_${side}`)),station=side==='l'?RIDER_STANCE.frontX:RIDER_STANCE.rearX;
   maxFootDrift=Math.max(maxFootDrift,Math.abs(ankle.x-station));
  }
  maxCorrection=Math.max(maxCorrection,carve.metrics.shift);
  if(demo.phase===3&&animation.clipTime>1.2){
   const hip=point('pelvis'),finger=point('middle_03_r');
   for(const [p,key]of [[hip,'hip'],[finger,'finger']] as const){
    const surface=projectToFace(p,m.u,time,s),gap=p.clone().sub(surface.position).dot(surface.normal);
    if(key==='hip')minimumHip=Math.min(minimumHip,gap);else minimumFingers=Math.min(minimumFingers,gap);
   }
  }
 }
 assert.ok(minimumHip<.09&&minimumHip>-.08,`seat reaches the face without burying the pelvis: ${minimumHip}`);
 assert.ok(minimumFingers<0&&minimumFingers>-.20,`rear fingers enter the face: ${minimumFingers}`);
 assert.ok(maxFootDrift<1e-4,`planted ankle stations: ${maxFootDrift}`);
 assert.ok(maxStretch<1e-5,`bone lengths remain anatomical: ${maxStretch}`);
 assert.ok(maxCorrection<.27,`bounded surface correction: ${maxCorrection}`);
 carve.restore();const releasedHip=model.getObjectByName('pelvis')!.position.clone();
 carve.update(dt,'AirFlight',.4,1,m.u,start+m.age,s,false);
 assert.equal(carve.metrics.shift,0,'air and grab modes cannot retain a water-contact correction');
 assert.ok(releasedHip.equals(model.getObjectByName('pelvis')!.position));
 t.diagnostic(JSON.stringify({minimumHip,minimumFingers,maxFootDrift,maxStretch,maxCorrection}));
 carve.clear();drive.clear();animation.dispose();rig.dispose();
});


test('tail flair advances only the front foot six inches and restores the ordinary stance',async()=>{
 const {rig,model,animation}=await fixture(),board=new T.Group();board.add(rig.root);const contact=createV4FootContact(model,board);
 for(const stanceSign of [1,-1] as const){
  rig.root.scale.z=stanceSign;animation.reset();
  for(const weight of [0,.5,1,.5,0]){
   animation.update({dt:.05,age:1,lean:-.5,compression:.86,power:0,grab:0,u:2/7,yawRate:0,stanceSign,tailFlair:{phase:'slide',time:1,balance:0}});
   placeV4Stance(rig.root,model,animation.clipName,animation.poseTime);
   contact.update(animation.clipName,0,animation.poseTime,.1524*weight);board.updateMatrixWorld(true);
   for(const side of ['l','r']){
    const foot=model.getObjectByName('foot_'+side)!;
    const ankle=board.worldToLocal(foot.getWorldPosition(new T.Vector3()));
    const expected=side==='l'?RIDER_STANCE.frontX+.1524*weight:RIDER_STANCE.rearX;
    assert.ok(Math.abs(ankle.x-expected)<1e-5,`${stanceSign} ${side} stance weight ${weight}: ${ankle.x} vs ${expected}`);
   }
  }
 }
 animation.dispose();rig.dispose();
});

test('he rides with the front foot square across the board, turned in place, and the back foot left alone',async()=>{
 // (User, Nov 9 2026: "the front foot should be perpendicular to the rail at 90 degrees to the direction of travel",
 // takeoff and riding both; the clips turn it some 26° to the nose.)
 const {rig,model,animation}=await fixture(),board=new T.Group();board.rotation.set(.3,.8,-.2);board.add(rig.root);const contact=createV4FootContact(model,board);
 const at=(n:string)=>board.worldToLocal(model.getObjectByName(n)!.getWorldPosition(new T.Vector3()));
 const yaw=(s:string)=>{const toe=at('ball_'+s).sub(at('foot_'+s));return Math.atan2(toe.x,Math.abs(toe.z))*180/Math.PI;};
 for(const stanceSign of [1,-1] as const){
  rig.root.scale.z=stanceSign;animation.reset();animation.update({dt:.05,age:1,lean:0,compression:.5,power:0,grab:0,u:.2,yawRate:0,stanceSign});
  placeV4Stance(rig.root,model,animation.clipName,animation.poseTime);
  contact.update(animation.clipName,0,animation.poseTime,0,0);board.updateMatrixWorld(true);
  const was={front:yaw('l'),back:yaw('r'),ankle:at('foot_l'),rear:at('foot_r')};
  assert.ok(was.front>10,`${stanceSign}: the riding front foot is turned to the nose (${was.front.toFixed(1)}°)`);
  for(const share of [.5,1]){
   animation.update({dt:.05,age:1.05,lean:0,compression:.5,power:0,grab:0,u:.2,yawRate:0,stanceSign});placeV4Stance(rig.root,model,animation.clipName,animation.poseTime);
   contact.update(animation.clipName,0,animation.poseTime,0,share);board.updateMatrixWorld(true);
   assert.ok(Math.abs(yaw('l')-was.front*(1-share))<1.5,`${stanceSign} share ${share}: front foot at ${yaw('l').toFixed(1)}°, not ${(was.front*(1-share)).toFixed(1)}°`);
   assert.ok(Math.abs(yaw('r')-was.back)<.01&&at('foot_r').distanceTo(was.rear)<1e-4,`${stanceSign}: back foot moved`);
   assert.ok(Math.abs(at('foot_l').x-was.ankle.x)<1e-4,`${stanceSign}: front ankle left its spot along the board`);
  }
  // As he rides (surfer-lab): square, on its spot 2 in nose-ward of the old one ("too far back").
  contact.update(animation.clipName,0,animation.poseTime,0,FRONT_FOOT.square,FRONT_FOOT.forward);board.updateMatrixWorld(true);
  assert.ok(Math.abs(yaw('l'))<1.5,`${stanceSign}: riding front foot at ${yaw('l').toFixed(1)}°`);
  assert.ok(Math.abs(at('foot_l').x-RIDER_STANCE.frontX-FRONT_FOOT.forward)<1e-4&&FRONT_FOOT.forward>.04,`${stanceSign}: front foot not forward`);
 }
 animation.dispose();rig.dispose();
});

// (user, Oct 2026: no deck pad on the longboard, "fix the foot on the longboard".)
test('on a board with no deck pad (the longboard) the feet stand on the bare deck, not on a pad that isn\'t there',async()=>{
 const sole=async(padded:boolean)=>{
  const {rig,model,animation}=await fixture(),board=new T.Group();board.add(rig.root);board.userData.deckPad=padded;const contact=createV4FootContact(model,board);
  animation.reset();placeV4Stance(rig.root,model,'Trim',0);contact.update('Trim');rig.root.updateMatrixWorld(true);
  const body=model.getObjectByName('SuperHero_Male') as T.SkinnedMesh;body.skeleton.update();
  const out:Record<string,{deck:number;pad:number}>={};
  for(const side of ['l','r']){
   let deck=Infinity,pad=Infinity;const skin=body.geometry.attributes.skinIndex,weights=body.geometry.attributes.skinWeight;
   for(let i=0;i<skin.count;i++){
    let weight=0;for(let k=0;k<4;k++){const name=body.skeleton.bones[skin.getComponent(i,k)].name;if(name===`foot_${side}`||name===`ball_${side}`)weight+=weights.getComponent(i,k);}
    if(weight>.8){const p=body.localToWorld(body.getVertexPosition(i,new T.Vector3()));deck=Math.min(deck,p.y-boardDeck(p.x,p.z));pad=Math.min(pad,p.y-boardRidingSurface(p.x,p.z));}
   }
   out[side]={deck,pad};
  }
  animation.dispose();rig.dispose();return out;
 };
 const bare=await sole(false),padded=await sole(true);
 for(const side of ['l','r'])assert.ok(bare[side].deck>=0&&bare[side].deck<.009,`${side}: on the bare deck (${bare[side].deck}m over it)`);
 // The rear foot (on the pad when there is one) comes down onto the deck: by the pad's thickness.
 const rear=['l','r'].reduce((a,b)=>padded[a].deck>padded[b].deck?a:b);
 assert.ok(padded[rear].deck-bare[rear].deck>.003,`the rear foot drops onto the deck (${padded[rear].deck.toFixed(4)} -> ${bare[rear].deck.toFixed(4)} m)`);
});
