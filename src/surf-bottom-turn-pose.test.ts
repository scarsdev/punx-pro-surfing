import {createBottomTurnPose} from './surf-bottom-turn-pose';

import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createHumanoidRide} from './humanoid-ride';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';
import {placeV4Stance} from './surf-v4-stance';
import {RIDER_STANCE} from './surf-board';
import {surferStanceSign} from './surfer-stance';



const input={dt:1/60,enabled:true,grounded:true,stanceSign:-1 as const,commitment:1,extension:0,grab:0,clip:'BottomTurn',bank:.855};
async function fixture(){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const base=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',base),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,base)).toString('base64'));
 delete json.images;delete json.textures;json.materials=json.materials.map(()=>({}));
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 const rig=createHumanoidPopup(model),ride=createHumanoidRide(rig),overlay=createBottomTurnPose(rig);
 const board=new T.Group(),wave=new T.Group();wave.add(board);board.add(rig.root);
 const point=(name:string)=>rig.root.worldToLocal(model.getObjectByName(name)!.getWorldPosition(new T.Vector3()));
 const basePose=()=>ride.update({lean:.65,compression:.72,rearLoad:.62,action:{load:1,drive:0,follow:0,look:.3,side:1}});
 const snapshot=()=>[...rig.rests].map(([name,r])=>({name,p:r.bone.position.toArray(),q:r.bone.quaternion.toArray(),s:r.bone.scale.toArray()}));
 // Pelvis translation relative to the locomotion root is the seat motion,
 // not an anatomical segment. All actual bone-to-bone lengths stay fixed.
 const lengths=()=>[...rig.rests].filter(([name,r])=>name!=='pelvis'&&r.bone.parent instanceof T.Bone).map(([name,r])=>[name,point(name).distanceTo(rig.root.worldToLocal(r.bone.parent!.getWorldPosition(new T.Vector3())))] as const);
 const bytes=readFileSync(new URL('../public/assets/surfer-v4/surfer-study.glb',import.meta.url)),size=bytes.readUInt32LE(12),pack=JSON.parse(bytes.subarray(20,20+size).toString());
 pack.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+size).toString('base64');delete pack.images;delete pack.textures;pack.materials=pack.materials.map(()=>({}));
 const clips=(await new GLTFLoader().parseAsync(JSON.stringify(pack),'')).animations;
 const animation=createV4Animation(model,clips),feet=createV4FootContact(model,board);
 const sample=(clip='BottomTurn',time=1.8)=>{overlay.restore();animation.sample(clip,time,-1);placeV4Stance(rig.root,model,clip,time);feet.update(clip,0,time);};
 sample();
 return {rig,model,ride,overlay,point,sample,animation,feet,snapshot,lengths,board,wave};
}



test('loaded frontside turn: trailing hand low outside the rail, leading hand clear, planted feet and fixed arm lengths',async t=>{
 const f=await fixture();try{
  const hips=f.point('pelvis'),head=f.point('Head');
  const before=f.snapshot(),lengths=f.lengths(),feet=['l','r'].map(s=>f.point(`foot_${s}`));
  for(let i=0;i<120;i++)f.overlay.update(input);
  assert.ok(hips.y-f.point('pelvis').y>.15,'deep hip compression for the loaded turn');
  assert.ok(head.y-f.point('Head').y>.17,'chest and head fold into the crouch');
  const world=(name:string)=>f.point(name).multiply(new T.Vector3(1,1,-1)).applyQuaternion(f.animation.boardTilt);
  const lead=world('hand_l'),trail=world('hand_r'),elbow=world('lowerarm_r');
  assert.ok(trail.y<lead.y-.30,'rear hand reaches the water while leading hand balances above it');
  assert.ok(trail.y<.12&&trail.y>-.14,'loaded trailing hand reaches near the deck/water plane');
  assert.ok(trail.x<world('pelvis').x-.15,'trailing hand stays behind the torso');
  assert.ok(elbow.y>trail.y+.06,'soft elbow above the skimming hand');
  assert.ok(Math.abs(world('middle_01_r').y-trail.y)<.018,'trailing fingers skim flat instead of dangling downward');
  assert.ok(f.point('hand_r').z>.45,'hand outside the inside/toe rail');
  assert.ok(f.point('hand_l').x>f.point('upperarm_l').x+.12,'leading hand remains forward of the chest');
  const torsoDown=f.point('pelvis').sub(f.point('spine_03')).normalize();
  const upperArm=f.point('lowerarm_l').sub(f.point('upperarm_l')).normalize();
  const forearm=f.point('hand_l').sub(f.point('lowerarm_l')).normalize();
  assert.ok(upperArm.dot(torsoDown)>.999,'leading upper arm follows the torso instead of flaring at the shoulder');
  assert.ok(T.MathUtils.radToDeg(upperArm.angleTo(forearm))>80,'the leading-arm bend comes from the elbow');
  for(const [i,s]of ['l','r'].entries())assert.ok(feet[i].distanceTo(f.point(`foot_${s}`))<1e-6,`feet unaffected: ${feet[i].distanceTo(f.point(`foot_${s}`))}`);
  f.lengths().forEach(([n,v],i)=>assert.ok(Math.abs(v-lengths[i][1])<2e-6,`${n} stretched`));
  f.overlay.restore();assert.deepEqual(f.snapshot(),before);
  t.diagnostic(`trailing hand height ${trail.y.toFixed(3)}m; leading hand ${lead.y.toFixed(3)}m`);
 }finally{f.animation.dispose();f.rig.dispose();}
});

test('live turn entry and drive-out keep continuous hands and anatomical elbow hinges',async t=>{
 const f=await fixture();let maxStep=0,maxTwist=0,minFlex=180,maxFlex=0;
 try{
  f.animation.reset();let prev:T.Vector3[]|undefined;
  for(let i=0;i<480;i++){
   const age=i/120,load=T.MathUtils.smoothstep(age,0,.7)*(1-T.MathUtils.smoothstep(age,2,2.7)),extension=T.MathUtils.smoothstep(age,2,2.7);
   f.overlay.restore();f.animation.update({dt:1/120,age,lean:.65*load,compression:.25+.55*load,power:0,grab:0,u:.15,yawRate:load,stanceSign:-1,flow:{bank:.5*load,releasing:age>2,extension,push:0}});
   placeV4Stance(f.rig.root,f.model,f.animation.clipName,f.animation.poseTime);f.feet.update(f.animation.clipName,0,f.animation.poseTime);
   f.overlay.update({...input,dt:1/120,commitment:load,extension,clip:f.animation.clipName});
   const hands=['l','r'].map(s=>f.point(`hand_${s}`));if(prev)for(let n=0;n<2;n++)maxStep=Math.max(maxStep,hands[n].distanceTo(prev[n]));prev=hands;
   if(f.overlay.metrics.weight<.95)continue;
   for(const side of ['l','r']){
    const upper=f.rig.rests.get(`upperarm_${side}`)!,lower=f.rig.rests.get(`lowerarm_${side}`)!,hand=f.rig.rests.get(`hand_${side}`)!;
    const delta=lower.localQ.clone().normalize().invert().multiply(lower.bone.quaternion).normalize();
    const axes=[hand.localP.clone().normalize(),lower.p.clone().sub(upper.p).cross(hand.p.clone().sub(lower.p)).normalize().applyQuaternion(lower.q.clone().invert())];
    const angles=axes.map(axis=>T.MathUtils.radToDeg(T.MathUtils.euclideanModulo(2*Math.atan2(new T.Vector3(delta.x,delta.y,delta.z).dot(axis),delta.w)+Math.PI,2*Math.PI)-Math.PI));
    maxTwist=Math.max(maxTwist,Math.abs(angles[0]));minFlex=Math.min(minFlex,angles[1]);maxFlex=Math.max(maxFlex,angles[1]);
   }
  }
  t.diagnostic(`max hand step ${maxStep}m; forearm twist ${maxTwist}; elbow flex ${minFlex}..${maxFlex}`);
  assert.ok(maxStep<.065,'no hand pop during load or release');assert.ok(maxTwist<8,'no counter-twisted forearms');assert.ok(minFlex>5&&maxFlex<140,'no reversed or collapsed elbows');
 }finally{f.animation.dispose();f.rig.dispose();}
});

test('pause freezes the pose; air, grabs, wipeout and backside own their arms immediately',async()=>{
 const f=await fixture();try{
  const before=f.snapshot();for(let i=0;i<90;i++)f.overlay.update(input);
  const held=f.snapshot();f.overlay.update({...input,dt:0,commitment:0,extension:1});assert.deepEqual(f.snapshot(),held);
  for(const block of [{grounded:false,clip:'AirFlight'},{grab:.6},{clip:'Wipeout'},{clip:'Paddle'},{stanceSign:1 as const}]){
   for(let i=0;i<90;i++)f.overlay.update(input);
   f.overlay.update({...input,...block});assert.deepEqual(f.snapshot(),before);assert.equal(f.overlay.metrics.weight,0);
  }
 }finally{f.animation.dispose();f.rig.dispose();}
});

test('the same frontside gesture survives left/right wave-parent reflection',async()=>{
 const f=await fixture();let original:number[]|undefined;try{
  for(const hand of [-1,1]){
   f.overlay.clear();f.rig.root.scale.z=1;f.wave.scale.x=hand;f.board.rotation.set(.4,.3,-.1);f.sample();
   for(let i=0;i<90;i++)f.overlay.update(input);
   const points=['hand_l','hand_r','lowerarm_l','lowerarm_r'].flatMap(n=>f.point(n).toArray());
   if(original)points.forEach((v,i)=>assert.ok(Math.abs(v-original![i])<1e-6));else original=points;
  }
 }finally{f.animation.dispose();f.rig.dispose();}
});
