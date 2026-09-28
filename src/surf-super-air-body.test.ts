import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';
import {placeV4Stance} from './surf-v4-stance';
import {createAerialState,type AerialState} from './surf-aerial';
import {createReplayPose} from './super-air-replay-pose';
import {createSuperAirBodyPose} from './surf-super-air-body';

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
 const model=(await parse(source)).scene,rig=createHumanoidPopup(model),board=new T.Group();board.add(rig.root);
 const animation=createV4Animation(model,clips),contact=createV4FootContact(model,board),pose=createSuperAirBodyPose(model);
 const point=(name:string)=>model.getObjectByName(name)!.getWorldPosition(new T.Vector3());
 const snapshot=()=>[...rig.rests.values()].flatMap(({bone})=>[...bone.position.toArray(),...bone.quaternion.toArray(),...bone.scale.toArray()]);
 function sample(progress=.5,stance:1|-1=1,clip='AirFlight'){
  pose.restore();rig.root.scale.z=1;animation.sample(clip,progress,stance);placeV4Stance(rig.root,model,clip,progress);contact.update(clip,0,progress);
 }
 return {model,rig,board,animation,contact,pose,point,snapshot,sample,dispose(){pose.clear();animation.dispose();rig.dispose();}};
}
function air(vy=16):AerialState{
 const a=createAerialState();Object.assign(a,{phase:'flight',flightTime:1,launchVy:20,height:12,progress:.5,remainingTime:2,
  velocity:[8,vy,1],superAir:{wedge:'test',multiplier:2,liftScale:1.22}});return a;
}

test('real-rig ascent and descent react differently while both stances retain supported feet',async t=>{
 const f=await fixture();let maxFootError=0,maxCompression=0,maxHandMove=0;
 try{for(const stance of [1,-1] as const){
  const poses:T.Vector3[]=[];
  for(const vy of [16,0,-16]){
   f.sample(.5,stance);f.rig.root.scale.z=stance;
   const feet=['foot_l','foot_r'].map(f.point),hip=f.point('pelvis'),hand=f.point('hand_r');
   const carrier=f.board.matrix.clone(),root=f.rig.root.position.clone();f.rig.root.scale.z=1;
   const a=air(vy),before=JSON.stringify(a);f.pose.update(a,8,stance);f.contact.update('AirFlight',0,.5);f.rig.root.scale.z=stance;
   assert.equal(JSON.stringify(a),before,'Visual feedback cannot mutate flight physics or trick state');
   assert.ok(f.board.matrix.equals(carrier));assert.ok(f.rig.root.position.equals(root));
   ['foot_l','foot_r'].forEach((name,i)=>{
    const error=f.point(name).distanceTo(feet[i]);maxFootError=Math.max(maxFootError,error);assert.ok(error<.001,`${stance} ${vy} ${name}: ${error}`);
    assert.ok(f.point(name==='foot_l'?'calf_l':'calf_r').y>f.point(name).y+.03,'Knee remains above ankle');
   });
   if(vy!==0){
    const kneeSpan=Math.abs(f.point('calf_l').x-f.point('calf_r').x),footSpan=Math.abs(f.point('foot_l').x-f.point('foot_r').x);
    assert.ok(kneeSpan<footSpan*.45&&kneeSpan>.12,'Knees draw inward without crossing while feet retain the wide surf stance');
   }
   const compression=hip.y-f.point('pelvis').y;maxCompression=Math.max(maxCompression,compression);
   assert.ok(compression>=-1e-6&&compression<.12,'Aerodynamic tuck lowers hips within the supported leg reach');
   if(vy!==0)assert.ok(compression>.075,'Powered ascent and descent visibly deepen the crouch');
   maxHandMove=Math.max(maxHandMove,hand.distanceTo(f.point('hand_r')));poses.push(f.point('Head'));
   assert.ok(f.snapshot().every(Number.isFinite));
  }
  assert.ok(poses[0].distanceTo(poses[2])>.12,'Ascent and descent have visibly different torso/head reactions');
  assert.ok(poses[0].distanceTo(poses[1])>.03,'Ascent relaxes at the apex');
 }}finally{f.dispose();}
 assert.ok(maxCompression>.03);assert.ok(maxHandMove>.35);
 t.diagnostic(JSON.stringify({maxFootError,maxCompression,maxHandMove}));
});

test('airflow changes a held fall, paused sampling is exact, and restoration does not accumulate',async()=>{
 const f=await fixture();try{
  f.sample();const base=f.snapshot(),a=air(-16);
  f.pose.update(a,8);const first=f.snapshot();
  assert.notDeepEqual(first,base);
  for(let i=0;i<120;i++)f.pose.update(a,8);
  assert.deepEqual(f.snapshot(),first,'Repeated paused updates reproduce exactly the same pose');
  f.pose.update(a,8.1);const next=f.snapshot();assert.ok(next.some((n,i)=>Math.abs(n-first[i])>.001),'Held descent has subtle airflow motion');
  f.pose.restore();assert.deepEqual(f.snapshot(),base,'Restore returns exact sampled joint transforms');
  for(let i=0;i<100;i++){f.pose.update(a,8+i/60);f.pose.restore();}
  assert.deepEqual(f.snapshot(),base);f.pose.update(a,8);f.pose.clear();assert.deepEqual(f.snapshot(),base);
 }finally{f.dispose();}
});

test('ordinary airs, contact phases, active choreography and invalid flight samples keep the authored pose',async()=>{
 const f=await fixture();try{
  f.sample();const base=f.snapshot();
  const cases:(AerialState|undefined)[]=[undefined,{...air(),superAir:null}];
  for(const phase of ['grounded','landing','wipeout'] as const)cases.push({...air(),phase});
  cases.push({...air(),grab:{...air().grab,id:'indy',weight:.3}});
  for(const phase of ['executing','recovering','retry','failed'] as const)cases.push({...air(),trick:{...air().trick,id:'backflip',phase,weight:0}});
  cases.push({...air(),trick:{...air().trick,id:'backflip',phase:'caught',weight:.1}});
  for(const field of ['flightTime','launchVy','height','progress','remainingTime'] as const)cases.push({...air(),[field]:NaN});
  cases.push({...air(),velocity:[8,Infinity,0]},{...air(),remainingTime:.10},{...air(),flightTime:0},{...air(),progress:.99,remainingTime:2});
  for(const a of cases){f.pose.update(air(),8);f.pose.update(a,8);assert.deepEqual(f.snapshot(),base,'Overlay yields immediately without leaving stale offsets');}
  f.pose.update(air(),NaN);assert.deepEqual(f.snapshot(),base);
  f.pose.update(air(),Number.MAX_VALUE);assert.ok(f.snapshot().every(Number.isFinite));f.pose.restore();
  const a=air();a.trick.id='backflip';a.trick.phase='caught';f.pose.update(a,8);assert.notDeepEqual(f.snapshot(),base,'Completed trick yields back to body feedback');
  f.pose.restore();f.pose.update(air(.01),8);const up=f.snapshot();f.pose.update(air(-.01),8);const down=f.snapshot();
  assert.ok(up.every((n,i)=>Math.abs(n-down[i])<1e-5),'No pose snap when vertical velocity changes sign');
 }finally{f.dispose();}
});

test('real-rig ascent through falling landing prep stays planted and the finished body replays unchanged',async t=>{
 const f=await fixture();let maxFootError=0,maxFrameHeadStep=0;
 try{
  let previous:T.Vector3|undefined;
  for(let i=0;i<=180;i++){
   const age=i/60,remaining=3-age,vy=20-age*13.3;
   const progress=vy>0?.5*(1-vy/20):.5+.5*T.MathUtils.smoothstep(.65-remaining,0,.59);
   f.sample(progress);const feet=['foot_l','foot_r'].map(f.point);
   const a=air(vy);Object.assign(a,{flightTime:age,remainingTime:remaining,progress});f.pose.update(a,age);f.contact.update('AirFlight',0,progress);
   ['foot_l','foot_r'].forEach((n,j)=>{maxFootError=Math.max(maxFootError,f.point(n).distanceTo(feet[j]));});
   const head=f.point('Head');if(previous)maxFrameHeadStep=Math.max(maxFrameHeadStep,head.distanceTo(previous));previous=head;
  }
  assert.ok(maxFootError<.001);assert.ok(maxFrameHeadStep<.06,'Landing preparation does not snap the body');
  assert.equal(f.pose.metrics.weight,0,'The authored pose has full ownership at contact');
  f.sample(.5,-1);f.pose.update(air(-16),8);f.contact.update('AirFlight',0,.5);f.rig.root.scale.z=-1;
  const replay=createReplayPose([f.board]),recorded=replay.capture();
  f.pose.restore();f.animation.reset();f.rig.root.scale.z=1;replay.apply(recorded);
  assert.deepEqual(replay.capture(),recorded,'Existing bone capture preserves all feedback without re-simulation');
  t.diagnostic(JSON.stringify({maxFootError,maxFrameHeadStep}));
 }finally{f.dispose();}
});

test('the fast descent stays fully braced until the final landing preparation',async()=>{
 const f=await fixture();try{
  f.sample(.65);const a=air(-14);Object.assign(a,{progress:.65,remainingTime:.5});
  f.pose.update(a,8);assert.equal(f.pose.metrics.arms,1,'Do not drop the leading arm while still diving');
  f.pose.restore();f.sample(.96);Object.assign(a,{progress:.96,remainingTime:.10});
  f.pose.update(a,8.4);assert.equal(f.pose.metrics.arms,0,'Hands are free for touchdown');
 }finally{f.dispose();}
});

function chestFrame(f:Awaited<ReturnType<typeof fixture>>,stance:1|-1){
 const lateral=f.point('upperarm_l').sub(f.point('upperarm_r')).normalize();
 const up=f.point('neck_01').sub(f.point('spine_01'));up.addScaledVector(lateral,-up.dot(lateral)).normalize();
 return {lateral,back:new T.Vector3().crossVectors(up,lateral).multiplyScalar(stance).normalize()};
}

test('both wings stream behind the posed torso during ascent, descent and spins',async t=>{
 const f=await fixture();let leastHandBack=Infinity,leastElbowBack=Infinity,leastArmParallel=Infinity;
 try{for(const stance of [1,-1] as const)for(const vy of [14,-9])for(const yaw of [0,1.1,2.7,4.5])for(const progress of [.16,.5]){
  f.board.quaternion.identity();f.sample(progress,stance);
  const a=air(vy),rotation=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,vy>0?.62:-.42,'YXZ'));
  // Rotation can change independently of travel. That is when raw airflow
  // used to pull the leading arm across the chest.
  a.orientation=rotation.toArray();a.velocity=[12,vy,-12];a.progress=progress;
  f.board.quaternion.copy(rotation);f.board.updateWorldMatrix(true,true);
  const lengths=['l','r'].map(s=>[f.point(`upperarm_${s}`).distanceTo(f.point(`lowerarm_${s}`)),f.point(`lowerarm_${s}`).distanceTo(f.point(`hand_${s}`))]);
  f.pose.update(a,8,stance);f.contact.update('AirFlight',0,progress);f.rig.root.scale.z=stance;f.board.updateWorldMatrix(true,true);
  const frame=chestFrame(f,stance);
  ['l','r'].forEach((s,i)=>{
   const shoulder=f.point(`upperarm_${s}`),elbow=f.point(`lowerarm_${s}`),hand=f.point(`hand_${s}`),side=s==='l'?1:-1;
   const handBack=hand.clone().sub(shoulder).dot(frame.back),elbowBack=elbow.clone().sub(shoulder).dot(frame.back);
   leastHandBack=Math.min(leastHandBack,handBack);leastElbowBack=Math.min(leastElbowBack,elbowBack);
   assert.ok(handBack>.20,`Hand behind torso: ${s}, ${stance}, ${vy}, ${yaw}: ${handBack}`);
   assert.ok(elbowBack>.09,`Elbow behind torso: ${elbowBack}`);
   // Every point on the forearm stays behind the shoulder plane, even if
   // the leading hand passes inward behind the back along the rocket trail.
   for(const alpha of [0,.25,.5,.75,1])assert.ok(elbow.clone().lerp(hand,alpha).sub(shoulder).dot(frame.back)>.09);
   if(i===1){
    const other=f.point('hand_l').sub(f.point('upperarm_l')).normalize();
    const parallel=hand.clone().sub(shoulder).normalize().dot(other);leastArmParallel=Math.min(leastArmParallel,parallel);
    assert.ok(parallel>.97,'Both arms stream in the same direction instead of spreading sideways');
   }
   assert.ok(Math.abs(shoulder.distanceTo(elbow)-lengths[i][0])<1e-6);
   assert.ok(Math.abs(elbow.distanceTo(hand)-lengths[i][1])<1e-6);
   const extension=shoulder.distanceTo(hand)/(lengths[i][0]+lengths[i][1]);
   assert.ok(extension>.97&&extension<.99,'G-force extends both arms while retaining soft elbows');
  });
 }}finally{f.dispose();}
 t.diagnostic(JSON.stringify({leastHandBack,leastElbowBack,leastArmParallel}));
});

test('fast ascent and descent keep the wing pose regardless of launch height',async()=>{
 for(const vy of [9,-9])for(const stance of [1,-1] as const){
  let reference:number[]|undefined;
  for(const launchVy of [20,40]){
   // Use a fresh base clip/contact solver for each independent launch.
   const f=await fixture();try{
    f.sample(.5,stance);const a=air(vy);a.launchVy=launchVy;
    a.trick.id='backflip';a.trick.phase='caught';
    f.pose.update(a,8,stance);f.contact.update('AirFlight',0,.5);f.rig.root.scale.z=stance;
    assert.ok(f.pose.metrics.arms>.97,'Do not blend back to ordinary balancing arms in fast flight');
    const frame=chestFrame(f,stance);
    for(const side of ['l','r'])assert.ok(f.point(`hand_${side}`).sub(f.point(`upperarm_${side}`)).dot(frame.back)>.20,'Both hands remain behind the shoulders');
    const current=f.snapshot();if(reference)assert.deepEqual(current,reference,'Same velocity gives same reaction for a taller launch');reference=current;
   }finally{f.dispose();}
  }
 }
});
