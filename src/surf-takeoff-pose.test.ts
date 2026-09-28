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



test('crest-drop arms flare aft and up, then release completely to the riding pose',async()=>{
 const f=await fixture();try{
  f.sample('PaddleToStand',3.25);const before=f.snapshot();
  const entry=createPaddleEntry();entry.phase='popup';entry.popupTime=1.25;
  f.overlay.update(entry,5);
  assert.ok(f.overlay.metrics.weight>.99);
  const lateral=f.point('upperarm_l').sub(f.point('upperarm_r')).normalize();
  const up=f.point('neck_01').sub(f.point('spine_01')).normalize();
  const back=new T.Vector3().crossVectors(up,lateral).normalize();
  for(const side of ['l','r']){
   const reach=f.point(`hand_${side}`).sub(f.point(`upperarm_${side}`));
   assert.ok(reach.dot(back)>.15,'hands trail behind the chest');
   assert.ok(reach.dot(up)>.15,'arms lift under the drop, not a level-ground balance');
  }
  assert.ok(f.point('hand_l').distanceTo(f.point('hand_r'))>.9,'readable spread-wing silhouette');
  const frozen=f.snapshot();f.overlay.update(entry,5);assert.deepEqual(f.snapshot(),frozen);
  entry.phase='riding';entry.plantedAge=5;f.overlay.update(entry,5.4);assert.deepEqual(f.snapshot(),before);
  entry.phase='popup';f.overlay.update(entry,5);f.overlay.update(entry,5,false);assert.deepEqual(f.snapshot(),before);
 }finally{f.animation.dispose();f.rig.dispose();}
});
