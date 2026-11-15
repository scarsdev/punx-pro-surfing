import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';
import {createV4AirGrab} from './surf-v4-air-grab';
import {placeV4Stance} from './surf-v4-stance';
import {createAirTrickPose,airTrickPoseAmount,airReversePoseAmount,CHRIST_GRIP_X} from './surf-air-trick-pose';
import {createAirTrick,stepAirTrick,airTrickReady,airTrickAcquisitionTime,AIR_TRICKS,type AirTrickId} from './surf-air-tricks';
import {airTrickRotation,airTrickVisualAngle} from './surf-air-trick-transform';
import {AERIAL_GRABS} from './surf-aerial-grabs';
import {BOARD,RIDER_STANCE,boardWidth,boardRocker,boardRidingSurface} from './surf-board';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const ids=Object.keys(AIR_TRICKS) as AirTrickId[];
test('backflip visual grab releases by 300 degrees without auto-catching or changing controls',()=>{
 const t=createAirTrick(false,'manual');let tucked=false,released=false;
 for(let i=0;i<120;i++){
  stepAirTrick(t,{id:'backflip',held:true},1/120,.5,4);
  const degrees=T.MathUtils.radToDeg(t.rotation),amount=airTrickPoseAmount(t);
  if(degrees>90&&degrees<220){assert.equal(amount,1);tucked=true;}
  if(degrees>=300){assert.equal(amount,0);released=true;assert.equal(t.phase,'executing');assert.equal(airTrickReady(t),false);}
 }
 assert.ok(tucked&&released);
 for(const id of ['rodeo','christ','shoveit'] as const)assert.equal(airTrickPoseAmount({id,rotation:6,weight:.8}),.8);
});

test('super-air backflip releases and re-tucks every turn without changing ordinary singles',()=>{
 const amount=(degrees:number,multi=true)=>airTrickPoseAmount({id:'backflip',rotation:T.MathUtils.degToRad(degrees),weight:1,multi});
 for(const turn of [0,1,2]){
  for(const degrees of [90,180,230])assert.ok(Math.abs(amount(turn*360+degrees)-1)<1e-12,'full rail grip returns each revolution');
  for(const degrees of [300,335,360])assert.ok(amount(turn*360+degrees)<1e-12,'early final rail release');
 }
 for(const seam of [360,720,1080]){
  assert.ok(amount(seam+.001)<1e-8,'no snap to full tuck at the wrap');
  assert.ok(amount(seam+45)>.49&&amount(seam+45)<.51,'next turn visibly re-acquires');
  assert.equal(amount(seam+90,false),0,'ordinary single never starts another visual grip');
 }
 for(const degrees of [0,60,230,260,300,335,360])assert.equal(amount(degrees,true),amount(degrees,false),'first-turn envelope remains unchanged');
 for(const degrees of [325,395,685,755,1045,1115]){
  const t={id:'backflip' as const,rotation:T.MathUtils.degToRad(degrees),weight:1,multi:true};
  assert.equal(airTrickPoseAmount({...t,phase:'executing'}),airTrickPoseAmount({...t,phase:'recovering'}),'release changes no pose at the phase boundary');
 }
 for(const invalid of [NaN,Infinity,-Infinity])assert.equal(airTrickPoseAmount({id:'backflip',rotation:invalid,weight:1,multi:true}),0);
});
async function fixture(){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const source=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 source.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,path)).toString('base64'));
 const loader=new GLTFLoader();
 const parse=(j:any)=>{delete j.images;delete j.textures;j.materials=j.materials.map(()=>({}));return loader.parseAsync(JSON.stringify(j),'');};
 const clips:T.AnimationClip[]=[];
 for(const name of ['surfer-study','surfer-aerials']){
  const bin=readFileSync(new URL(`../public/assets/surfer-v4/${name}.glb`,import.meta.url)),size=bin.readUInt32LE(12);
  const j=JSON.parse(bin.subarray(20,20+size).toString());j.buffers[0].uri='data:application/octet-stream;base64,'+bin.subarray(28+size).toString('base64');
  clips.push(...(await parse(j)).animations);
 }
 const model=(await parse(source)).scene,rig=createHumanoidPopup(model),board=new T.Group(),wave=new T.Group();
 wave.add(board);board.add(rig.root);rig.root.position.y=-.017;
 const animation=createV4Animation(model,clips),contact=createV4FootContact(model,board),pose=createAirTrickPose(rig,board);
 const point=(name:string)=>board.worldToLocal(model.getObjectByName(name)!.getWorldPosition(V()));
 const anatomical=(name:string)=>rig.root.worldToLocal(model.getObjectByName(name)!.getWorldPosition(V()));
 function base(stance:1|-1,time=.52){pose.restore();rig.root.scale.z=stance;animation.sample('AirFlight',time,stance);placeV4Stance(rig.root,model,'AirFlight',time);contact.update('AirFlight',0,time);}
 const snapshot=()=>[...rig.rests.values()].flatMap(r=>[...r.bone.position.toArray(),...r.bone.quaternion.toArray(),...r.bone.scale.toArray()]);
 const lengths=()=>[...rig.rests].filter(([name,r])=>name!=='pelvis'&&r.bone.parent instanceof T.Bone).map(([name,r])=>anatomical(name).distanceTo(rig.root.worldToLocal(r.bone.parent!.getWorldPosition(V()))));
 const soles:{mesh:T.SkinnedMesh;index:number;side:'l'|'r'}[]=[];
 model.traverse(o=>{
  if(!(o instanceof T.SkinnedMesh)||!o.geometry.attributes.skinIndex)return;
  const ix=o.geometry.attributes.skinIndex,wt=o.geometry.attributes.skinWeight;
  for(let i=0;i<ix.count;i++)for(const side of ['l','r'] as const){
   let weight=0;for(let k=0;k<4;k++)if([`foot_${side}`,`ball_${side}`].includes(o.skeleton.bones[ix.getComponent(i,k)].name))weight+=wt.getComponent(i,k);
   if(weight>.9)soles.push({mesh:o,index:i,side});
  }
 });
 function clearance(){
  model.updateWorldMatrix(true,true);model.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.update();});
  const gap={l:Infinity,r:Infinity};
  for(const {mesh,index,side} of soles){const p=board.worldToLocal(mesh.getVertexPosition(index,V()).applyMatrix4(mesh.matrixWorld));gap[side]=Math.min(gap[side],p.y-boardRidingSurface(p.x,p.z));}
  return gap;
 }
 const flex=(side:string)=>{const knee=anatomical(`calf_${side}`);return 180-T.MathUtils.radToDeg(anatomical(`thigh_${side}`).sub(knee).angleTo(anatomical(`foot_${side}`).sub(knee)));};
 return {rig,model,board,wave,animation,contact,pose,base,point,anatomical,snapshot,lengths,clearance,flex,dispose(){pose.clear();animation.dispose();rig.dispose();}};
}

test('backflip crouches above the deck instead of flattening the pelvis and knees along it',async t=>{
 const f=await fixture();
 try{for(const stance of [1,-1] as const){
  f.base(stance);f.pose.update('backflip',1,stance);
  const feet=['l','r'].map(s=>f.point(`foot_${s}`));
  const support=feet[0].clone().lerp(feet[1],.5),hip=f.point('pelvis');
  const kneeRise=['l','r'].map((s,i)=>f.point(`calf_${s}`).y-feet[i].y);
  const flex=['l','r'].map(s=>f.flex(s));
  t.diagnostic(JSON.stringify({stance,hip:hip.toArray(),support:support.toArray(),kneeRise,flex,palmError:f.pose.metrics.palmError,shoulder:f.point('upperarm_r').toArray(),chest:f.point('spine_03').toArray()}));
  assert.ok(hip.y-support.y>=.36,'pelvis stays above a supported crouch, not seated on the board');
  assert.ok(Math.min(...kneeRise)>=.14,'both shins rise from the deck instead of lying along it');
  assert.ok(Math.max(...flex)<=135,'knees retain room in the crouch instead of folding to their IK limit');
 }}finally{f.dispose();}
});

test('backflip and rodeo: planted soles, deep tucks and correct rear-hand/opposing-rail contacts',async t=>{
 const f=await fixture();let worstPalm=0;
 try{for(const stance of [1,-1] as const)for(const id of ['backflip','rodeo'] as const){
  f.wave.scale.x=-1;f.wave.rotation.set(.2,.4,.1);f.board.position.set(4,3,-2);f.board.rotation.set(.8,1.1,-.3);
  f.base(stance);const feet=['l','r'].map(s=>f.point(`foot_${s}`)),hip=f.anatomical('pelvis').y,head=f.anatomical('Head').y;
  f.pose.update(id,1,stance);const gaps=f.clearance();
  for(const side of ['l','r'] as const)assert.ok(gaps[side]>-.005&&gaps[side]<.01,`${id}/${stance}/${side}: sole ${gaps[side]}`);
  if(id==='backflip'){
   assert.ok(f.anatomical('Head').y<head-.20,'tuck comes from hinging the torso over bent knees');
   assert.ok(Math.min(f.flex('l'),f.flex('r'))>90&&Math.max(f.flex('l'),f.flex('r'))<135,`supported knee flexion: ${f.flex('l')}, ${f.flex('r')}`);
   ['l','r'].forEach((s,i)=>assert.ok(f.point(`foot_${s}`).distanceTo(feet[i])<1e-5));
   const x=BOARD.tail+BOARD.length*.5,rail=V(x,boardRocker(x)+.012,stance*boardWidth(.5));
   const palm=f.point('hand_r').lerp(f.point('middle_01_r'),.55),error=palm.distanceTo(rail);
   worstPalm=Math.max(worstPalm,error);assert.ok(error<.008,`backflip rear palm at toe-side midpoint: ${error}`);
   assert.ok(f.point('hand_l').distanceTo(rail)>.10,'front hand remains free');
   assert.ok(f.pose.metrics.palmError!==null&&f.pose.metrics.palmError<.008);
  }else{
   assert.ok(f.anatomical('pelvis').y<hip-.07,'rodeo: readable hip tuck');
   for(const [side,station,railSign] of [['r',.4,1],['l',.64,-1]] as const){
    const x=T.MathUtils.lerp(RIDER_STANCE.rearX,RIDER_STANCE.frontX,station);
    const rail=V(x,boardRocker(x)+.012,railSign*stance*boardWidth((x-BOARD.tail)/BOARD.length));
    const palm=f.point(`hand_${side}`).lerp(f.point(`middle_01_${side}`),.55),error=palm.distanceTo(rail);
    worstPalm=Math.max(worstPalm,error);assert.ok(error<.008,`rodeo ${side} opposite-rail contact ${error}`);
   }
   assert.ok(Math.abs(f.flex('l')-f.flex('r'))>20,'rodeo asymmetric legs');
  }
  assert.equal(f.pose.boardOffset.length(),0);assert.equal(f.pose.boardRotation.angleTo(new T.Quaternion()),0);
 }}finally{f.dispose();}
 t.diagnostic(`maximum backflip/rodeo palm/rail error ${worstPalm}m`);
});

test('Christ: upright crucifix, extended airborne legs, actual front palm aligns with independently moved board',async t=>{
 const f=await fixture();const offsets:T.Vector3[]=[];
 try{for(const stance of [1,-1] as const){
  f.base(stance);const boardBefore={p:f.board.position.toArray(),q:f.board.quaternion.toArray(),s:f.board.scale.toArray()};
  f.pose.update('christ',1,stance);const gaps=f.clearance();
  assert.ok(Math.min(gaps.l,gaps.r)>.15,`both feet off deck: ${JSON.stringify(gaps)}`);
  assert.ok(Math.max(f.flex('l'),f.flex('r'))<35,'extended legs, not a crouch');
  const hip=f.anatomical('pelvis'),head=f.anatomical('Head');
  assert.ok(head.y-hip.y>.45&&Math.abs(head.z-hip.z)<.15,'upright extended torso');
  for(const s of ['l','r']){
   const shoulder=f.anatomical(`upperarm_${s}`),hand=f.anatomical(`hand_${s}`);
   assert.ok(Math.abs(hand.y-shoulder.y)<.07,'arms horizontal');
   assert.ok((hand.x-shoulder.x)*(s==='l'?1:-1)>.4,'opposed extended arms');
  }
  const x=CHRIST_GRIP_X,rail=V(x,boardRocker(x)+.012,-stance*boardWidth((x-BOARD.tail)/BOARD.length));
  rail.applyQuaternion(f.pose.boardRotation).add(f.pose.boardOffset);
  const palm=f.point('hand_l').lerp(f.point('middle_01_l'),.55);
  assert.ok(palm.distanceTo(rail)<1e-6,'actual front palm touches returned visual-board rail');
  assert.ok(f.point('hand_r').distanceTo(rail)>.8,'rear arm remains free opposite board');
  assert.ok(f.pose.boardOffset.length()>.6);offsets.push(f.pose.boardOffset.clone());
  assert.deepEqual({p:f.board.position.toArray(),q:f.board.quaternion.toArray(),s:f.board.scale.toArray()},boardBefore,'boardGroup is never mutated');
 }
 assert.ok(Math.abs(offsets[0].z+offsets[1].z)<1e-6,'board carry side reflects with stance');
 t.diagnostic(`Christ board offsets ${offsets.map(v=>v.toArray())}`);
 }finally{f.dispose();}
});

test('backflip grip remains at whole-board toe-rail midpoint through inversion and changing flight poses',async t=>{
 const f=await fixture();let maxError=0;
 try{for(const handedness of [1,-1])for(const stance of [1,-1] as const)for(let i=0;i<=24;i++){
  f.wave.scale.x=handedness;f.wave.rotation.set(.3,-.6,.2);
  f.board.rotation.set(.1,.35,i/24*Math.PI*2);f.board.position.set(2,4,-3);
  f.base(stance,i/24);const feet=['l','r'].map(s=>f.point(`foot_${s}`));
  f.pose.update('backflip',1,stance);
  const rail=V(BOARD.tail+BOARD.length*.5,boardRocker(0)+.012,stance*boardWidth(.5));
  const palm=f.point('hand_r').lerp(f.point('middle_01_r'),.55);
  maxError=Math.max(maxError,palm.distanceTo(rail));
  assert.ok(palm.distanceTo(rail)<.008,'rear palm stays on the same toe-side midpoint');
  assert.ok(f.point('hand_l').distanceTo(rail)>.2,'free front hand does not imitate a second grab');
  ['l','r'].forEach((s,k)=>assert.ok(f.point(`foot_${s}`).distanceTo(feet[k])<1e-5,'feet retained through inversion'));
 }}finally{f.dispose();}
 t.diagnostic(`100 mirrored/rotated flight samples; maximum backflip palm error ${maxError}m`);
});

test('shove-it: both skinned soles clear the yaw-spinning board and catch as weight reaches zero',async()=>{
 const f=await fixture();
 try{for(const stance of [1,-1] as const){
  f.base(stance);const clean=f.snapshot();f.pose.update('shoveit',1,stance);
  const gaps=f.clearance();assert.ok(Math.min(gaps.l,gaps.r)>.18,`clearance ${JSON.stringify(gaps)}`);
  // Every board yaw has bounded rocker, so even the nose cannot hit these soles.
  for(let yaw=0;yaw<Math.PI*2;yaw+=Math.PI/12)for(const s of ['l','r']){
   const p=f.point(`foot_${s}`).applyAxisAngle(V(0,1,0),-yaw);
   assert.ok(p.y-boardRidingSurface(p.x,p.z)>.20);
  }
  assert.equal(f.pose.boardRotation.angleTo(new T.Quaternion()),0,'parent alone owns board spin');
  for(const w of [.75,.5,.25,0])f.pose.update('shoveit',w,stance);
  assert.deepEqual(f.snapshot(),clean);const catchGap=f.clearance();
  assert.ok(Math.max(Math.abs(catchGap.l),Math.abs(catchGap.r))<.01);
 }}finally{f.dispose();}
});

test('all tricks preserve segment lengths/scales, repeat without accumulation, and restore on clear/null/invalid weights',async()=>{
 const f=await fixture();
 try{for(const stance of [1,-1] as const)for(const id of ids){
  f.base(stance);const clean=f.snapshot(),lengths=f.lengths(),scales=[...f.rig.rests.values()].map(r=>r.bone.scale.toArray());
  for(const weight of [0,.001,.2,.5,.8,1,.8,.5,.2,0]){
   f.pose.update(id,weight,stance);
   f.lengths().forEach((length,i)=>assert.ok(Math.abs(length-lengths[i])<2e-6,`${id}/${stance}/${weight}: segment length`));
   [...f.rig.rests.values()].forEach((r,i)=>{assert.ok(r.bone.quaternion.toArray().every(Number.isFinite));assert.deepEqual(r.bone.scale.toArray(),scales[i]);});
   const before=f.snapshot(),offset=f.pose.boardOffset.clone(),rotation=f.pose.boardRotation.clone();
   f.pose.update(id,weight,stance);assert.deepEqual(f.snapshot(),before);assert.ok(offset.equals(f.pose.boardOffset)&&rotation.equals(f.pose.boardRotation));
  }
  assert.deepEqual(f.snapshot(),clean);
  for(const invalid of [null,-1,NaN,Infinity] as const){
   f.pose.update(id,1,stance);f.pose.update(invalid===null?null:id,invalid??1,stance);
   assert.deepEqual(f.snapshot(),clean);assert.equal(f.pose.boardOffset.length(),0);assert.equal(f.pose.boardRotation.angleTo(new T.Quaternion()),0);
  }
  f.pose.update(id,1,stance);f.pose.clear();assert.deepEqual(f.snapshot(),clean);f.pose.clear();assert.deepEqual(f.snapshot(),clean);
 }}finally{f.dispose();}
});

test('parent acquisition and recovery envelopes are continuous and end in an exact catch',async t=>{
 const f=await fixture();let maxHandStep=0;
 try{for(const stance of [1,-1] as const)for(const id of ids){
  f.base(stance);const clean=f.snapshot();let previous=['l','r'].map(s=>f.point(`hand_${s}`));
  const acquire=airTrickAcquisitionTime(id);
  for(let frame=0;frame<=Math.ceil((acquire+.24)*60);frame++){
   const time=frame/60,weight=time<acquire?time/acquire:Math.max(0,1-(time-acquire)/.24);
   f.pose.update(id,weight,stance);
   const current=['l','r'].map(s=>f.point(`hand_${s}`));
   current.forEach((p,i)=>{const step=p.distanceTo(previous[i]);maxHandStep=Math.max(maxHandStep,step);assert.ok(step<.3,`${id}: hand snaps ${step}m`);});previous=current;
  }
  assert.deepEqual(f.snapshot(),clean);
 }}finally{f.dispose();}
 t.diagnostic(`maximum hand step at 60Hz with parent timings ${maxHandStep}m`);
});

test('three-cycle real-rig motion stays finite and continuous across every tuck/release and 360/720/1080 boundary',async t=>{
 const f=await fixture(),full=Math.PI*2;
 let maxJointStep=0,maxPoseStep=0,maxBoundaryStep=0,samples=0;
 const names=['pelvis','Head','hand_l','hand_r','foot_l','foot_r'];
 const points=()=>names.map(name=>f.model.getObjectByName(name)!.getWorldPosition(V()));
 try{for(const stance of [1,-1] as const)for(const id of ['backflip','rodeo','shoveit'] as const){
  f.wave.scale.x=-stance;f.wave.rotation.set(.2,.4,-.1);f.board.position.set(2,4,-3);
  const rate=AIR_TRICKS[id].rate,angles=[];
  for(let frame=0;frame/60*rate<3*full;frame++)angles.push(frame/60*rate);
  for(const turn of [0,1,2])for(const degrees of [90,230,300,360]){
   const boundary=turn*full+T.MathUtils.degToRad(degrees);
   angles.push(boundary-1e-4,boundary,boundary+1e-4);
  }
  angles.sort((a,b)=>a-b);
  let previous:T.Vector3[]|undefined,previousLocal:T.Vector3[]|undefined,previousAngle=0;
  for(const rotation of angles){
   const state={id,multi:true,rotation,phase:'executing' as const,weight:Math.min(1,rotation/rate/.14)};
   f.board.quaternion.copy(airTrickRotation(state));
   f.base(stance,.3+.4*Math.min(1,rotation/(3*full)));
   const clean=f.snapshot(),amount=airTrickPoseAmount(state);
   f.pose.update(id,amount,stance);
   assert.ok(f.snapshot().every(Number.isFinite),`${id}/${stance}/${rotation}: finite bone transforms`);
   assert.ok(f.pose.boardOffset.toArray().every(Number.isFinite)&&f.pose.boardRotation.toArray().every(Number.isFinite));
   const current=points(),local=names.map(name=>f.anatomical(name));
   if(previous)current.forEach((p,i)=>{
    const step=p.distanceTo(previous![i]);maxJointStep=Math.max(maxJointStep,step);
    const poseStep=local[i].distanceTo(previousLocal![i]);maxPoseStep=Math.max(maxPoseStep,poseStep);
    assert.ok(poseStep<.4,`${id}/${stance}/${names[i]} at ${rotation/full} turns: ${poseStep}m pose step at 60Hz`);
    // World motion includes the rigid inversion; bound it separately from
    // the hand/body acquisition and release within the moving carrier.
    assert.ok(step<.45,`${id}/${stance}/${names[i]} at ${rotation/full} turns: ${step}m world step at 60Hz`);
    if(rotation-previousAngle<1.01e-4){maxBoundaryStep=Math.max(maxBoundaryStep,step);assert.ok(step<.001,'no joint pop at a turn boundary');}
   });
   previous=current;previousLocal=local;previousAngle=rotation;samples++;
   if(id==='shoveit'){
    assert.equal(f.board.quaternion.angleTo(new T.Quaternion()),0,'board-only spin never moves the carrier/rider');
    assert.equal(f.pose.boardRotation.angleTo(new T.Quaternion()),0,'pose does not add board roll/pitch');
   }
   f.pose.restore();assert.deepEqual(f.snapshot(),clean,'every sampled cycle restores the exact base rig');
  }
 }}finally{f.dispose();}
 t.diagnostic(JSON.stringify({samples,maxJointStep,maxPoseStep,maxBoundaryStep}));
});

test('single/double/triple catches leave all eight subsequent grabs intact and restore cleanly',async t=>{
 const f=await fixture(),grab=createV4AirGrab(f.rig,f.board),full=Math.PI*2;
 let combinations=0,maxPalmError=0;
 const base=(stance:1|-1)=>{f.pose.restore();grab.restore();f.base(stance);return f.snapshot();};
 try{for(const stance of [1,-1] as const)for(const id of ids)for(const turns of id==='christ'?[1]:[1,2,3])for(const next of AERIAL_GRABS){
  let clean=base(stance);
  const held={id,multi:true,rotation:id==='christ'?0:(turns-.5)*full,phase:'executing' as const,weight:1};
  f.pose.update(id,airTrickPoseAmount(held),stance);
  for(let frame=0;frame<=15;frame++){
   // Parent supplies the current attempt's cumulative release/catch angle.
   // Early and late releases are both covered, including later-cycle re-tucks.
   const p=frame/15,e=p*p*(3-2*p),target=id==='christ'?0:turns*full;
   const release=target+(next.x<0?-35:35)*Math.PI/180;
   const state={...held,catchTurns:turns,phase:'recovering' as const,rotation:id==='christ'?0:release+(target-release)*e,weight:1-e};
   clean=base(stance);f.pose.update(id,airTrickPoseAmount(state),stance);
   assert.ok(f.snapshot().every(Number.isFinite));
  }
  assert.deepEqual(f.snapshot(),clean,'catch restores the original animation');
  const caught={...held,phase:'caught' as const,rotation:turns*full,weight:0};
  for(const amount of [.25,.75,1]){
   clean=base(stance);grab.update(next.id,amount,stance,'AirFlight');
   const expected=f.snapshot(),tweak=grab.boardTweak.clone();
   f.pose.update(caught.id,airTrickPoseAmount(caught),stance);
   assert.deepEqual(f.snapshot(),expected,`${id} ${turns} -> ${next.id}: zero-weight special must not deform the grab`);
   assert.ok(grab.boardTweak.equals(tweak),'special must not clear the new grab board tilt');
   assert.equal(f.pose.metrics.active,null);
   assert.equal(f.pose.boardOffset.length(),0);
   assert.deepEqual(f.pose.boardRotation.toArray(),new T.Quaternion().toArray());
   assert.equal(airTrickVisualAngle(caught),0,'no prior shove-it/flip rotation enters the grab');
   if(amount===1){assert.ok(grab.palmError!==null&&grab.palmError<.008);maxPalmError=Math.max(maxPalmError,grab.palmError!);}
  }
  f.pose.restore();grab.restore();assert.deepEqual(f.snapshot(),clean,'grab restores without a stale special baseline');
  // A later special has its own acquisition; the previous caught pose owns
  // no saved bones or visual board carry after the parent resets rotation.
  const fresh={...held,rotation:0,weight:0};
  f.pose.update('christ',airTrickPoseAmount(fresh),stance);assert.deepEqual(f.snapshot(),clean);
  f.pose.update('christ',1,stance);f.pose.clear();assert.deepEqual(f.snapshot(),clean);
  combinations++;
 }}finally{f.pose.restore();grab.restore();grab.clear();f.dispose();}
 t.diagnostic(JSON.stringify({combinations,maxPalmError}));
});


test('Superman holds both rails with extended legs aft and recovers without bone stretch',async t=>{
 const f=await fixture();
 try{for(const stance of [1,-1] as const){
  f.base(stance);const rest=f.snapshot(),lengths=f.lengths();
  f.pose.update('superman',1,stance);
  const hip=f.point('pelvis'),head=f.point('Head'),feet=['l','r'].map(s=>f.point('foot_'+s));
  t.diagnostic(JSON.stringify({stance,hip:hip.toArray(),head:head.toArray(),feet:feet.map(v=>v.toArray()),palm:f.pose.metrics.palmError}));
  assert.ok(head.x-hip.x>.3,'body extends horizontally toward the board');
  assert.ok(feet.every(v=>v.x<hip.x-.5&&v.y>.15),'both legs extend aft and clear the board');
  assert.ok((f.pose.metrics.palmError??1)<.01,'both palms hold the rails');
  assert.ok(f.lengths().every((v,i)=>Math.abs(v-lengths[i])<1e-5),'no bone stretching');
  f.pose.restore();assert.deepEqual(f.snapshot(),rest);
 }}finally{f.dispose();}
});


test('a plain spun air takes the air reverse body once well round: an indy on the toe rail, the front arm up and out',async()=>{
 // (The user's references, Oct 2026: John John Florence's, Filipe Toledo's and Dane Reynolds' air reverses; "he needs
 // to grab rail or it looks like a mannequin rotating in the air".)
 assert.equal(airReversePoseAmount(.3),0,'not yet: a small correction stays the plain air');
 assert.equal(airReversePoseAmount(-2.5),1,'well round either way');
 const f=await fixture();
 try{for(const stance of [1,-1] as const)for(const spin of [3,-3]){
  f.base(stance);const feet=['l','r'].map(side=>f.point(`foot_${side}`)),shoulder=f.point('upperarm_l');
  f.pose.update('air-reverse',1,stance,spin);
  for(const [i,side] of ['l','r'].entries())assert.ok(f.point(`foot_${side}`).distanceTo(feet[i])<.003,`${stance}/${spin}/${side}: planted`);
  const palm=f.pose.metrics.palmError;assert.ok(palm!==null&&palm<.008,`${stance}/${spin}: the rear hand holds the rail (${palm})`);
  assert.ok(f.point('hand_l').y>f.point('upperarm_l').y+.1,`${stance}/${spin}: the front arm up and out`);
  assert.ok(shoulder.y>0);
 }}finally{f.dispose();}
});
test('the alley-oop is ungrabbed: feet planted, tucked, arms out, the front arm swinging up overhead to land',async()=>{
 // (The user's reference, Oct 2026: John John Florence's alley-oop.)
 const f=await fixture();
 try{for(const stance of [1,-1] as const){
  f.base(stance);const feet=['l','r'].map(side=>f.point(`foot_${side}`)),head=f.point('Head');
  f.pose.update('alley-oop',1,stance,Math.PI*2*.3);
  for(const [i,side] of ['l','r'].entries())assert.ok(f.point(`foot_${side}`).distanceTo(feet[i])<.003,`${stance}/${side}: planted`);
  const midHand=f.point('hand_l');
  f.pose.update('alley-oop',1,stance,Math.PI*2*.97);
  assert.ok(f.point('hand_l').y>midHand.y+.25,`${stance}: the front arm rises to land`);
  assert.ok(f.point('hand_l').y>head.y-.05,`${stance}: overhead`);
 }}finally{f.dispose();}
});
test('new held signature and flip grabs reach the hull with both stances',async t=>{
 const f=await fixture();const samples=[];
 try{for(const stance of [1,-1] as const)for(const id of ['mctwist','madonna','miller-flip','sean-penn','andrecht','judo','rocket','cannonball','truckdriver','kickflip-indy'] as const){
  f.base(stance);const feet=['l','r'].map(side=>f.point(`foot_${side}`));f.pose.update(id,1,stance,Math.PI*1.98);
  if(id!=='rocket')for(const [i,side] of ['l','r'].entries()){
   const distance=f.point(`foot_${side}`).distanceTo(feet[i]);
   if(side==='l'&&['madonna','sean-penn','judo'].includes(id))assert.ok(distance>.25,`${id}: front leg must leave the deck`);
   else assert.ok(distance<.003,`${id}/${side}: planted foot drifts ${distance}`);
  }
  const error=f.pose.metrics.palmError; samples.push({id,stance,error});
  assert.ok(error!==null&&error<.008,`${id}/${stance}: palm ${error}`);
 }}finally{t.diagnostic(JSON.stringify(samples));f.dispose();}
});


test('Kickflip Indy lowers onto the deck continuously before acquiring its rail grab',async()=>{
 const f=await fixture();try{for(const stance of [1,-1] as const){
  let previous:T.Vector3[]|null=null;
  for(let frame=55;frame<=99;frame++){
   f.base(stance);f.pose.update('kickflip-indy',1,stance,frame/100*Math.PI*2);
   const current=['hand_l','hand_r','foot_l','foot_r'].map(name=>f.point(name));
   if(previous)current.forEach((p,i)=>assert.ok(p.distanceTo(previous![i])<.15,`joint ${i} pops at ${frame}%`));
   previous=current;
  }
 }}finally{f.dispose();}
});
