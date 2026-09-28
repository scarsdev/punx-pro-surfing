import {createSurfArmDrag} from './surf-arm-drag';
import {defaults,peelPosition,waveLifecycle} from './wave';
import {faceContact} from './surf-contact';
import {authoredRideOrientation} from './surf-authored-frame';
import {handWetness} from './surf-water-contact';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';
import {placeV4Stance} from './surf-v4-stance';
import {BOARD,boardWidth,RIDER_STANCE} from './surf-board';
import {outsideGrabRail} from './surf-grab';
import {surferStanceSign} from './surfer-stance';
import {createV4RailGrab} from './surf-v4-grab';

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
 placeV4Stance(rig.root,model,'Trim',0);
 return {rig,model,animation:createV4Animation(model,gltf.animations),contact:createV4FootContact(model)};
}

test('grounded grab palm follows the selected rail through sustained turns in either stance',async t=>{
 const {rig,model,animation,contact}=await fixture();const board=new T.Group();board.add(rig.root);const grab=createV4RailGrab(rig,board);
 let worst=0;
 for(const stance of [1,-1] as const)for(const rail of [1,-1] as const){
  grab.clear();animation.reset();rig.root.scale.z=stance;
  for(let f=0;f<90;f++){
   grab.restore();animation.update({dt:1/60,age:f/60,lean:rail*.8,compression:.65,power:0,grab:1,u:.2,yawRate:.4,stanceSign:stance});
   board.position.set(f*.1,3,8);board.quaternion.copy(animation.boardTilt);
   const toeBefore=model.worldToLocal(model.getObjectByName('ball_l')!.getWorldPosition(new T.Vector3())).sub(model.worldToLocal(model.getObjectByName('foot_l')!.getWorldPosition(new T.Vector3()))).normalize();
   const freeSide=rail*stance<0?'r':'l';
   const freeFingers=[...rig.rests.values()].map(r=>r.bone).filter(b=>/^(index|middle|ring|pinky|thumb)_/.test(b.name)&&b.name.endsWith(`_${freeSide}`)).map(b=>({bone:b,q:b.quaternion.clone().normalize()}));
   grab.update(1,rail,stance,animation.clipName,animation.boardTilt);contact.update(animation.clipName,1);
   for(const {bone,q}of freeFingers)assert.ok(bone.quaternion.angleTo(q)<1e-6,`Grab flattened the balancing hand: ${bone.name}`);
   const toeAfter=model.worldToLocal(model.getObjectByName('ball_l')!.getWorldPosition(new T.Vector3())).sub(model.worldToLocal(model.getObjectByName('foot_l')!.getWorldPosition(new T.Vector3()))).normalize();assert.ok(toeBefore.dot(toeAfter)>.999999,'Grab pelvis tilted planted sole');
   if(stance===1){const delta=(n:string)=>model.getObjectByName(n)!.getWorldQuaternion(new T.Quaternion()).multiply(rig.rests.get(n)!.q.clone().invert()).normalize();assert.ok(delta('Head').angleTo(delta('spine_03'))<T.MathUtils.degToRad(60),'Grab gaze hyperextends the head relative to the chest');}
   worst=Math.max(worst,grab.palmError??Infinity);
   assert.ok((grab.palmError??Infinity)<.008,`Rail ${rail} stance ${stance}: palm error ${grab.palmError} points ${JSON.stringify(['pelvis','upperarm_r','lowerarm_r','hand_r'].map(n=>[n,model.worldToLocal(model.getObjectByName(n)!.getWorldPosition(new T.Vector3())).toArray()]))}`);
   const pelvis=model.worldToLocal(model.getObjectByName('pelvis')!.getWorldPosition(new T.Vector3()));assert.ok(pelvis.y>.46,`Grounded grab pelvis: ${JSON.stringify({stance,rail,f,pelvis,scale:model.scale.x})}`);
   assert.equal(grab.grippingHand,rail*stance<0?'l':'r');
   const free=grab.grippingHand==='l'?'r':'l';
   const front=model.worldToLocal(model.getObjectByName(`hand_${free}`)!.getWorldPosition(new T.Vector3()));const shoulder=model.worldToLocal(model.getObjectByName(`upperarm_${free}`)!.getWorldPosition(new T.Vector3()));
   assert.ok(front.distanceTo(shoulder)>.42,'Free arm must counterbalance away from torso');
   const outward=shoulder.clone().sub(model.worldToLocal(model.getObjectByName('spine_03')!.getWorldPosition(new T.Vector3())));outward.y=0;outward.normalize();assert.ok(front.clone().sub(shoulder).dot(outward)>.12,`Free arm crosses torso ${JSON.stringify({stance,rail,f,outward:outward.toArray(),reach:front.clone().sub(shoulder).toArray()})}`);
   for(const side of ['l','r']){const knee=model.worldToLocal(model.getObjectByName(`calf_${side}`)!.getWorldPosition(new T.Vector3()));assert.ok(knee.y>.10,`Knee penetrates deck: ${knee.y}`);const foot=model.worldToLocal(model.getObjectByName(`foot_${side}`)!.getWorldPosition(new T.Vector3()));assert.ok(foot.distanceTo(new T.Vector3(side==='l'?.27:-.59,.148,side==='l'?-.015:.015))<1e-5);}
  }
 }
 t.diagnostic(`Maximum palm/rail error ${worst}m`);animation.dispose();rig.dispose();
});

test('grab overlay does not accumulate or poison the held clip, and leaves popup unmodified',async()=>{
 const {rig,model,animation,contact}=await fixture();const board=new T.Group();board.add(rig.root);const grab=createV4RailGrab(rig,board);
 const input={dt:1/60,age:0,lean:.8,compression:.65,power:1,grab:1,u:.2,yawRate:.4,stanceSign:1 as const};
 for(let i=0;i<120;i++){grab.restore();animation.update({...input,age:i/60});grab.update(.6,1,1,animation.clipName);contact.update(animation.clipName,1);}
 const pose=model.getObjectByName('spine_03')!.quaternion.clone();
 for(let i=0;i<60;i++){grab.restore();animation.update({...input,dt:0});grab.update(.6,1,1,animation.clipName);contact.update(animation.clipName,1);}
 assert.ok(pose.angleTo(model.getObjectByName('spine_03')!.quaternion)<1e-6,'Paused grab accumulated into a different pose');
 grab.restore();grab.clear();animation.reset(true);const before=model.getObjectByName('pelvis')!.position.clone();grab.update(1,1,1,'PaddleToStand');assert.ok(before.equals(model.getObjectByName('pelvis')!.position));
 animation.dispose();rig.dispose();
});

test('knees remain above the deck throughout grab entry and release, not just the held endpoint',async()=>{
 const {rig,model,animation,contact}=await fixture();const board=new T.Group();board.add(rig.root);const grab=createV4RailGrab(rig,board);
 for(const rail of [1,-1] as const){
  grab.clear();animation.reset();
  for(let f=0;f<121;f++){
   const amount=f<=60?f/60:(120-f)/60;
   grab.restore();animation.update({dt:1/60,age:f/60,lean:rail*.8,compression:.65,power:0,grab:amount,u:.2,yawRate:.3,stanceSign:1});
   grab.update(amount,rail,1,animation.clipName,animation.boardTilt);contact.update(animation.clipName,amount);
   for(const side of ['l','r']){const knee=model.worldToLocal(model.getObjectByName(`calf_${side}`)!.getWorldPosition(new T.Vector3()));assert.ok(knee.y>.09,`${rail}/${side} knee ${knee.y} at blend ${amount}`);}
  }
 }
 animation.dispose();rig.dispose();
});


test('grab input does not redirect takeoff knees before the grounded grab is eligible',async()=>{
 const {rig,model,animation,contact}=await fixture();const board=new T.Group();board.add(rig.root);const grab=createV4RailGrab(rig,board);
 const sample=(amount:number)=>{grab.clear();animation.reset(true);for(let f=0;f<216;f++){grab.restore();animation.update({dt:1/60,age:f/60,lean:0,compression:.5,power:0,grab:amount,u:.2,yawRate:0,stanceSign:1,entry:true});grab.update(amount,1,1,animation.clipName,animation.boardTilt);contact.update(animation.clipName,amount);}assert.equal(animation.clipName,'TakeOff');return ['calf_l','calf_r','foot_l','foot_r'].map(n=>model.getObjectByName(n)!.getWorldPosition(new T.Vector3()));};
 const released=sample(0),held=sample(1);released.forEach((p,i)=>assert.ok(p.distanceTo(held[i])<1e-6));animation.dispose();rig.dispose();
});


test('actual palm is outside the turn centre; natural right-hand bottom turn uses the front hand',async()=>{
 const {rig,model,animation,contact}=await fixture(),world=new T.Group(),board=new T.Group();
 world.add(board);board.add(rig.root);const grab=createV4RailGrab(rig,board);
 for(const wave of [-1,1])for(const stance of ['natural','goofy'] as const)for(const yaw of [-.5,.5]){
  grab.restore();grab.clear();animation.reset();world.scale.x=wave;
  const sign=surferStanceSign(stance,wave),rail=outsideGrabRail(yaw,Math.sign(yaw),yaw);
  rig.root.scale.z=sign;
  for(let f=0;f<150;f++){
   grab.restore();animation.update({dt:1/60,age:f/60,lean:Math.sign(yaw)*.8,compression:.65,power:0,grab:1,u:.2,yawRate:yaw,stanceSign:sign});
   board.quaternion.copy(animation.boardTilt);grab.update(1,rail,sign,animation.clipName,animation.boardTilt);contact.update(animation.clipName,1);
  }
  const hand=grab.grippingHand!;
  const palm=model.getObjectByName(`hand_${hand}`)!.getWorldPosition(new T.Vector3()).lerp(model.getObjectByName(`middle_01_${hand}`)!.getWorldPosition(new T.Vector3()),.55);
  const deckPalm=board.worldToLocal(palm.clone());
  assert.equal(Math.sign(deckPalm.z),rail,'Actual skinning chain must reach the outside rail');
  assert.ok(Math.abs(Math.abs(deckPalm.z)-boardWidth((deckPalm.x-BOARD.tail)/BOARD.length))<.008);
  // Heading grows towards -Z before waveWorld's X reflection. Compare actual
  // world palm against this independent vector, not against the IK target.
  const inward=new T.Vector3(0,0,-Math.sign(yaw));
  // Compare to the centreline at the grip station. Measuring from the board's
  // origin mixes longitudinal stance translation with rail side on a tilted hull.
  const origin=board.localToWorld(new T.Vector3(deckPalm.x,deckPalm.y,0));
  assert.ok(palm.clone().sub(origin).dot(inward)<-.05,`Palm points into the turn centre: ${JSON.stringify({wave,stance,yaw,clip:animation.clipName,palm:palm.toArray(),deck:deckPalm.toArray(),tilt:animation.boardTilt.toArray()})}`);
  const frontside=rail*sign<0;assert.equal(hand,frontside?'l':'r');
  if(wave===-1&&stance==='natural'&&yaw>0){
   assert.equal(animation.clipName,'BottomTurn');assert.equal(hand,'l','Natural stance right-hand bottom turn must use the front/left hand');
   assert.ok(deckPalm.x>rig.root.position.x-.16*model.scale.x,'Front hand grips noseward of stance centre');
   const front=model.worldToLocal(model.getObjectByName('upperarm_l')!.getWorldPosition(new T.Vector3()));
   const rear=model.worldToLocal(model.getObjectByName('upperarm_r')!.getWorldPosition(new T.Vector3()));
   assert.ok(front.x>rear.x,'Torso must not rotate the front shoulder behind the rear shoulder');
  }
 }
 animation.dispose();rig.dispose();
});

test('standing rear ankle stays over the tail pad, including reflected stance',async()=>{
 const {rig,model,animation}=await fixture(),board=new T.Group();board.add(rig.root);const contact=createV4FootContact(model,board);
 for(const stance of [-1,1]){
  rig.root.scale.z=stance;animation.reset();animation.update({dt:1/60,age:0,lean:0,compression:.25,power:0,grab:0,u:.2,yawRate:0,stanceSign:stance as 1|-1});
  placeV4Stance(rig.root,model,animation.clipName,0);contact.update(animation.clipName);
  const rear=board.worldToLocal(model.getObjectByName('foot_r')!.getWorldPosition(new T.Vector3()));
  const front=board.worldToLocal(model.getObjectByName('foot_l')!.getWorldPosition(new T.Vector3()));
  assert.ok(Math.abs(rear.x-RIDER_STANCE.rearX)<1e-5);
  assert.ok(Math.abs(front.x-RIDER_STANCE.frontX)<1e-5,'front foot stays near the stance support area');
 }
 animation.dispose();rig.dispose();
});

test('pigdog squats with rear palm on toe rail and both feet supported through entry, hold and release',async()=>{
 const {rig,model,animation}=await fixture(),world=new T.Group(),board=new T.Group();world.add(board);board.add(rig.root);
 const contact=createV4FootContact(model,board),grab=createV4RailGrab(rig,board);
 for(const wave of [-1,1]){
  const stance=wave===1?'natural':'goofy';
  const sign=surferStanceSign(stance,wave);assert.equal(sign,1);
  world.scale.x=wave;rig.root.scale.z=sign;grab.restore();grab.clear();animation.reset();
  let heldHeight=0;
  for(let f=0;f<181;f++){
   const amount=f<60?f/60:f>120?(180-f)/60:1;
   grab.restore();animation.update({dt:1/60,age:f/60,lean:.08*Math.sin(f/20),compression:.75,power:0,grab:amount,u:.20,yawRate:0,stanceSign:sign});
   placeV4Stance(rig.root,model,animation.clipName,animation.poseTime);board.rotation.set(.12*Math.sin(f/30),f*.001,.08);
   grab.update(amount,1,sign,animation.clipName,undefined,1);contact.update(animation.clipName,amount);
   const deck=(name:string)=>board.worldToLocal(model.getObjectByName(name)!.getWorldPosition(new T.Vector3()));
   for(const side of ['l','r']){
    assert.ok(deck(`calf_${side}`).y>.06,`knee below deck ${side} ${f}`);
    assert.ok(Math.abs(deck(`foot_${side}`).x-(side==='l'?RIDER_STANCE.frontX:RIDER_STANCE.rearX))<.003,`foot unsupported ${side} ${f}: ${deck(`foot_${side}`).toArray()}`);
   }
   if(amount===1){
    assert.equal(grab.grippingHand,'r','rear chain must hold rail');
    const palm=deck('hand_r').lerp(deck('middle_01_r'),.55);
    assert.ok((grab.palmError??Infinity)<.008,`palm drift ${grab.palmError}`);
    assert.ok(palm.z>.1,'grip must be on toe side');
    assert.ok(Math.abs(palm.x)<.008,'rear palm must grip the midpoint of the board');
    assert.ok(deck('hand_l').x>deck('hand_r').x+.08,'free front hand must lead');
    heldHeight=deck('pelvis').y;assert.ok(heldHeight<.62&&heldHeight>.30,`not a supported squat: ${heldHeight}`);
   }
  }
  assert.ok(heldHeight>0);
 }
 grab.restore();const clean=model.getObjectByName('pelvis')!.position.clone();
 grab.update(1,1,1,'TakeOff',undefined,1);assert.ok(clean.equals(model.getObjectByName('pelvis')!.position));
 animation.dispose();rig.dispose();
});

test('pigdog front arm reaches the real inside face without moving the rail hand or lower body',async()=>{
 const {rig,model,animation}=await fixture(),wave=new T.Group(),board=new T.Group();wave.add(board);board.add(rig.root);
 const feet=createV4FootContact(model,board),grab=createV4RailGrab(rig,board),drag=createSurfArmDrag(rig,wave);
 let wet=0,dry=0;
 for(const mirror of [-1,1])for(const height of [2,4.2,9])for(const u of [.16,.175,.189,.205,.23]){
  drag.clear();grab.restore();grab.clear();animation.reset();wave.scale.x=mirror;rig.root.scale.z=1;
  const s={...defaults,height},time=26,c=faceContact(peelPosition(waveLifecycle(time,s).peelTime,s)-3,u,time,s);
  animation.update({dt:1,age:1,lean:0,compression:.75,power:0,grab:1,u,yawRate:0,stanceSign:1});
  placeV4Stance(rig.root,model,animation.clipName,animation.poseTime);
  board.position.copy(c.position).addScaledVector(c.normal,.06);board.quaternion.copy(authoredRideOrientation(c.along,c.normal,animation.boardTilt));
  grab.update(1,1,1,animation.clipName,animation.boardTilt,1);feet.update(animation.clipName,1);
  const at=(n:string)=>model.getObjectByName(n)!.getWorldPosition(new T.Vector3());
  const protectedNames=['pelvis','spine_03','foot_l','foot_r','upperarm_r','lowerarm_r','hand_r','middle_01_r'];
  const before=protectedNames.map(at),frontBefore=at('hand_l');
  const result=drag.update(1,1,time,s,true,true);
  assert.equal(result.insideHand,'l','front chain reaches wall in both reflected worlds');
  assert.equal(result.curtainContact,0,'rail hand cannot brake against a curtain');
  protectedNames.forEach((n,i)=>assert.ok(at(n).distanceTo(before[i])<1e-6,`${n} pulled away by wall reach`));
  assert.ok(at('hand_l').distanceTo(frontBefore)>.01,'front hand must seek the sampled water');
  assert.equal(result.insideContact,handWetness(result.insideGap));
  if(result.insideContact>.1)wet++;if(result.insideContact===0)dry++;
 }
 assert.ok(wet>0,'nearby face must be reachable from the pigdog stance');
 assert.ok(dry>0,'distant walls must remain dry');
 drag.clear();grab.restore();animation.dispose();rig.dispose();
});

test('entering pigdog while already holding the toe rail preserves support and rail contact',async()=>{
 const {rig,model,animation}=await fixture(),board=new T.Group();board.add(rig.root);
 const feet=createV4FootContact(model,board),grab=createV4RailGrab(rig,board);
 for(let frame=0;frame<=120;frame++){
  const pig=frame<=60?frame/60:(120-frame)/60;
  grab.restore();animation.update({dt:1/60,age:frame/60,lean:0,compression:.75,power:0,grab:1,u:.2,yawRate:0,stanceSign:1});
  placeV4Stance(rig.root,model,animation.clipName,animation.poseTime);
  grab.update(1,1,1,animation.clipName,animation.boardTilt,pig);feet.update(animation.clipName,1);
  assert.ok((grab.palmError??Infinity)<.008,`palm lost rail during pigdog blend ${pig}`);
  for(const side of ['l','r']){
   const knee=board.worldToLocal(model.getObjectByName(`calf_${side}`)!.getWorldPosition(new T.Vector3()));
   assert.ok(knee.y>.06,`knee enters deck in pigdog blend ${pig}: ${knee.y}`);
  }
 }
 grab.restore();animation.dispose();rig.dispose();
});
