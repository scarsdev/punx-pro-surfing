import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup,popupTargets,TAKEOFF_DURATION,PADDLE_DURATION} from './humanoid-popup';
import {createHumanoidRide} from './humanoid-ride';
import {captureBonePose,blendBonePose} from './humanoid-transition';

async function fixture(){
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`);
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));
 delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class {constructor(public type:string){}}});
 return createHumanoidPopup((await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene);
}

test('actual entry rig: support exchange, planted ankles, finite unstretched continuous motion',async()=>{
 const rig=await fixture();
 try{
  const metrics={palm:0,foot:0,rotationStep:0,positionStep:0,rotationAt:'',positionAt:'',palmAt:0};
  for(const [duration,sample] of [[TAKEOFF_DURATION,rig.sampleTakeoff],[PADDLE_DURATION,rig.samplePaddle]] as const){
   let previous:T.Quaternion[]=[];let previousPoints:T.Vector3[]=[];
   // Includes half-bake samples: interpolation must preserve contact too.
   for(let f=0;f<=Math.round(duration*480);f++){
    const t=f/480;sample(t);
    const current=[...rig.rests.values()];
    const contacts=rig.contacts();
    if(sample===rig.sampleTakeoff){
     if(t<=.30)contacts.slice(0,2).forEach((p,i)=>{const error=p.distanceTo(popupTargets(0).hands[i]);if(error>metrics.palm){metrics.palm=error;metrics.palmAt=t;}});
     if(t>=.30)contacts.slice(2).forEach((p,i)=>metrics.foot=Math.max(metrics.foot,p.distanceTo(popupTargets(2.4).feet[i])));
    }
    current.forEach((r,i)=>{
     assert.ok(r.bone.matrixWorld.elements.every(Number.isFinite));
     assert.ok(Math.abs(r.bone.quaternion.length()-1)<1e-5);
     if(r.bone.name!=='pelvis')assert.ok(r.bone.position.distanceTo(r.localP)<1e-7,'No limb translation/stretch');
     if(previous[i]){const step=r.bone.quaternion.angleTo(previous[i]);if(step>metrics.rotationStep){metrics.rotationStep=step;metrics.rotationAt=`${duration} ${t} ${r.bone.name}`;}}
     const p=r.bone.getWorldPosition(new T.Vector3());
     if(previousPoints[i]){const step=p.distanceTo(previousPoints[i]);if(step>metrics.positionStep){metrics.positionStep=step;metrics.positionAt=`${duration} ${t} ${r.bone.name}`;}}
     previousPoints[i]=p;
     const parent=rig.rests.get(r.bone.parent?.name??'');
     if(parent&&r.bone.name!=='pelvis')assert.ok(Math.abs(p.distanceTo(parent.bone.getWorldPosition(new T.Vector3()))-r.p.distanceTo(parent.p))<1e-5,'Actual world bone length changed');
    });
    previous=current.map(r=>r.bone.quaternion.clone());
   }
  }
  console.log('Imported entry motion metrics',metrics);
  assert.ok(metrics.palm<.003,`Support drift ${metrics.palm}`);
  assert.ok(metrics.foot<.001,`Plant drift ${metrics.foot}`);
  assert.ok(metrics.rotationStep<.45,`Bone flip ${metrics.rotationStep}`);
  assert.ok(metrics.positionStep<.09,`Joint jump ${metrics.positionStep}`);
 }finally{rig.dispose();}
});

test('entry clips seek deterministically across modes under a transformed board parent',async()=>{
 const rig=await fixture(),board=new T.Group();
 try{
  assert.ok(rig.paddleClip.validate()&&rig.takeoffClip.validate());
  const points=(sample:(t:number)=>void,t:number)=>{sample(t);return rig.contacts();};
  const local=points(rig.sampleTakeoff,.36);
  board.add(rig.root);board.position.set(4,2,-3);board.rotation.set(.7,-.4,.6);board.updateMatrixWorld(true);
  rig.samplePaddle(.57);rig.sample(1.7);
  points(rig.sampleTakeoff,.36).forEach((p,i)=>assert.ok(p.distanceTo(board.localToWorld(local[i].clone()))<1e-6));
  for(const sample of [rig.samplePaddle,rig.sampleTakeoff,rig.sample]){
   const a=points(sample,.12);rig.sampleTakeoff(.55);rig.samplePaddle(.9);rig.sample(0);
   points(sample,.12).forEach((p,i)=>assert.ok(p.distanceTo(a[i])<1e-7));
  }
  const end=points(rig.sampleTakeoff,TAKEOFF_DURATION);
  points(rig.sampleTakeoff,100).forEach((p,i)=>assert.ok(p.distanceTo(end[i])<1e-7));
 }finally{rig.dispose();}
});

test('paddle has alternating forward pulls, lifted recoveries, prone trunk and a seamless loop',async()=>{
 const rig=await fixture();
 try{
  const start=(()=>{rig.samplePaddle(0);return rig.contacts();})();
  rig.samplePaddle(PADDLE_DURATION/2);const opposite=rig.contacts();
  assert.ok(start[0].x-opposite[0].x>.5);
  assert.ok(opposite[1].x-start[1].x>.5);
  rig.samplePaddle(PADDLE_DURATION/4);const stroke=rig.contacts();
  assert.ok(stroke[1].y-stroke[0].y>.3,'Recovery must lift above the pulling hand');
  const pelvis=rig.rests.get('pelvis')!.bone.getWorldPosition(new T.Vector3());
  const chest=rig.rests.get('spine_03')!.bone.getWorldPosition(new T.Vector3());
  assert.ok(chest.x-pelvis.x>.2&&Math.abs(chest.y-pelvis.y)<.2,'Trunk must remain prone');
  rig.samplePaddle(PADDLE_DURATION);rig.contacts().forEach((p,i)=>assert.ok(p.distanceTo(start[i])<1e-7));
  rig.samplePaddle(PADDLE_DURATION-1e-5);const before=rig.contacts();
  rig.samplePaddle(1e-5);rig.contacts().forEach((p,i)=>assert.ok(p.distanceTo(before[i])<.001));
 }finally{rig.dispose();}
});

test('paddle to takeoff to riding blends continuously and actually reaches the riding pose',async t=>{
 const rig=await fixture(),ride=createHumanoidRide(rig);
 const ease=(v:number)=>{v=T.MathUtils.clamp(v,0,1);return v*v*(3-2*v);};
 const blend=(from:ReturnType<typeof captureBonePose>,w:number)=>{blendBonePose(rig.rests.values(),from,w);rig.root.updateWorldMatrix(true,true);};
 let previous:T.Vector3[]|undefined,maxStep=0,maxFoot=0;
 try{
  for(let f=0;f<=1584;f++){
   const time=f/480;
   if(time<2.4)rig.samplePaddle(time);
   else if(time<2.4+TAKEOFF_DURATION){
    rig.samplePaddle(2.4);const from=captureBonePose(rig.rests.values());
    rig.sampleTakeoff(time-2.4);blend(from,ease((time-2.4)/.1));
   }else{
    rig.sampleTakeoff(TAKEOFF_DURATION);const from=captureBonePose(rig.rests.values());
    ride.update({lean:0,compression:.25,rearLoad:.5});blend(from,ease((time-2.4-TAKEOFF_DURATION)/.25));
   }
   const points=['pelvis','Head','hand_l','hand_r','foot_l','foot_r'].map(name=>rig.rests.get(name)!.bone.getWorldPosition(new T.Vector3()));
   if(previous)points.forEach((p,i)=>maxStep=Math.max(maxStep,p.distanceTo(previous![i])));
   previous=points;
   if(time>=2.7)rig.contacts().slice(2).forEach((p,i)=>maxFoot=Math.max(maxFoot,p.distanceTo(popupTargets(2.4).feet[i])));
  }
  const result=captureBonePose(rig.rests.values());ride.update({lean:0,compression:.25,rearLoad:.5});
  [...rig.rests.values()].forEach((r,i)=>assert.ok(r.bone.quaternion.angleTo(result[i].q)<1e-6,'Blend did not reach riding target'));
  t.diagnostic(JSON.stringify({maxStep,maxFoot}));
  assert.ok(maxStep<.06,`Transition joint jump ${maxStep}`);
  assert.ok(maxFoot<.025,`Planted ankle drift in blend ${maxFoot}`);
 }finally{rig.dispose();}
});

test('actual paddle elbows stay below chest height throughout low recovery, including banked playback',async t=>{
 const rig=await fixture(),board=new T.Group();board.add(rig.root);
 let maxElbowAboveChest=-Infinity;
 try{
  for(const banked of [false,true]){
   board.position.set(banked?2:0,banked?1:0,0);
   board.rotation.set(banked?.6:0,banked?-.3:0,banked?.45:0);
   board.updateMatrixWorld(true);
   for(let f=0;f<=PADDLE_DURATION*480;f++){
    rig.samplePaddle(f/480);
    const localPoint=(name:string)=>board.worldToLocal(rig.rests.get(name)!.bone.getWorldPosition(new T.Vector3()));
    const chest=localPoint('spine_03');
    for(const side of ['l','r']){
     const elbow=localPoint(`lowerarm_${side}`);
     maxElbowAboveChest=Math.max(maxElbowAboveChest,elbow.y-chest.y);
     assert.ok(elbow.y<=chest.y+.001,`${side} elbow above chest at ${f/480}: ${elbow.y-chest.y}m`);
    }
   }
  }
  t.diagnostic(JSON.stringify({maxElbowAboveChest}));
 }finally{rig.dispose();}
});
