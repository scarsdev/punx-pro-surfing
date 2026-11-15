import {createTakeoffPose} from './surf-takeoff-pose';
import {createPaddleEntry} from './surf-takeoff';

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
 const rig=createHumanoidPopup(model),ride=createHumanoidRide(rig),overlay=createTakeoffPose(rig);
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



test('frontside down the drop, the front arm hangs relaxed by his side and the rear one reaches out from his chest',async()=>{
 const f=await fixture();try{
  f.sample('PaddleToStand',3.25);const before=f.snapshot();
  // (Down the drop: riding by .8 s now, surf-takeoff TAKEOFF_DURATION, the user Nov 14 2026: "its a very fast process
  // irl". It was 1.7 s into a 1.95 s pop-up.)
  const entry=createPaddleEntry();entry.phase='riding';entry.plantedAge=5;
  f.overlay.update(entry,5.3,true,true);assert.ok(f.overlay.metrics.weight>.9);
  const lateral=f.point('upperarm_l').sub(f.point('upperarm_r')).normalize();
  const level=new T.Vector3(0,1,0),span=lateral.clone().addScaledVector(level,-lateral.y).normalize(),chest=new T.Vector3().crossVectors(span,level).normalize();
  const front=f.point('hand_l').sub(f.point('upperarm_l')),rear=f.point('hand_r').sub(f.point('upperarm_r'));
  assert.ok(front.y<-.35,`front arm not down by his side: ${front.y.toFixed(3)}`);
  assert.ok(rear.clone().normalize().dot(chest)>.6,`rear arm not out from his chest: ${rear.clone().normalize().dot(chest).toFixed(2)}`);
  assert.ok(f.point('hand_l').distanceTo(f.point('hand_r'))<.9,'still a spread-wing scarecrow');
  f.overlay.update(entry,6,true,true);assert.deepEqual(f.snapshot(),before);
 }finally{f.animation.dispose();f.rig.dispose();}
});

test('backside down the drop: the front arm hanging low and relaxed, the back one bent to the toe-side rail, never up over the head, then release completely to the riding pose',async()=>{
 const f=await fixture();try{
  f.sample('PaddleToStand',3.25);const before=f.snapshot();
  // (Riding by .8 s now, surf-takeoff TAKEOFF_DURATION; it was 1.25 s into the 1.95 s pop-up.)
  const entry=createPaddleEntry();entry.phase='riding';entry.plantedAge=4.8;
  f.overlay.update(entry,5);
  assert.ok(f.overlay.metrics.weight>.99);
  const lateral=f.point('upperarm_l').sub(f.point('upperarm_r')).normalize();
  const up=f.point('neck_01').sub(f.point('spine_01')).normalize();
  const back=new T.Vector3().crossVectors(up,lateral).normalize();
  for(const side of ['l','r']){
   const reach=f.point(`hand_${side}`).sub(f.point(`upperarm_${side}`));
   // (User, Nov 9 2026: the back arm "bent and pointed toward the toe side rail", in front of his chest, not to the tail.)
   // (Against gravity: the board here is level, so the rig's own up. And "lets relax the front arm lower".)
   if(side==='l')assert.ok(reach.dot(back)>-.05&&reach.y<-.2&&reach.y>-.6,`front arm hangs low by his side: ${reach.y.toFixed(3)} down, ${reach.dot(back).toFixed(3)} back`);
   else assert.ok(reach.dot(back)<-.1&&reach.y>-.3&&reach.y<.2,`back hand out in front of his chest, to the toe-side rail, about chest high: ${reach.dot(back).toFixed(3)}, ${reach.y.toFixed(3)}`);
  }
  assert.ok(f.point('hand_l').distanceTo(f.point('hand_r'))>.45,'hands apart, not clasped');
  // (User, Nov 9 2026: "bend the back arm at elbow and lower the front arm a little".)
  const bend=(side:string)=>{const sh=f.point(`upperarm_${side}`),e=f.point(`lowerarm_${side}`),h=f.point(`hand_${side}`);return e.clone().sub(sh).angleTo(h.clone().sub(e))*180/Math.PI;};
  assert.ok(bend('r')>60,`back arm bent at the elbow: ${bend('r').toFixed(0)}°`);
  // The front forearm relaxed (a soft elbow), its palm in to his leg: it faced back toward his heels ("palm of hand should
  // be rotated 180 degrees"), then flat out forward, broadside behind him ("why is the front hand so huge"). The back
  // palm down over the water.
  assert.ok(bend('l')>12&&bend('l')<60,`front elbow soft: ${bend('l').toFixed(0)}°`);
  const backOfHand=(side:string)=>{const r=f.rig.rests.get(`hand_${side}`)!,m=f.rig.rests.get(`middle_01_${side}`)!;
   const restFrame=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(...(()=>{const y=m.p.clone().sub(r.p).normalize(),z=new T.Vector3(0,1,0).addScaledVector(y,-y.y).normalize();return [new T.Vector3().crossVectors(y,z),y,z] as const;})()));
   const now=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(new T.Matrix4().multiplyMatrices(f.rig.root.matrixWorld.clone().invert(),r.bone.matrixWorld)));
   return new T.Vector3(0,0,1).applyQuaternion(now.multiply(r.q.clone().invert()).multiply(restFrame));};
  assert.ok(backOfHand('l').dot(lateral)>.35,`front palm in to his leg: back of the hand ${backOfHand('l').dot(lateral).toFixed(2)} out`);
  assert.ok(backOfHand('r').y>.5,`back palm faces down: ${backOfHand('r').y.toFixed(2)}`);
  const frozen=f.snapshot();f.overlay.update(entry,5);assert.deepEqual(f.snapshot(),frozen);
  f.overlay.update(entry,5.8);assert.deepEqual(f.snapshot(),before);
  f.overlay.update(entry,5);f.overlay.update(entry,5,false);assert.deepEqual(f.snapshot(),before);
 }finally{f.animation.dispose();f.rig.dispose();}
});
