import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup,popupTargets} from './humanoid-popup';
import {createHumanoidRide,type HumanoidRideInput} from './humanoid-ride';
import type {ReferenceTurnPose} from './reference-turn';

async function fixture(){
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>{b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`;});
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{constructor(public type:string){}}});
 const rig=createHumanoidPopup((await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene);
 const parent=new T.Group();parent.position.set(2,3,4);parent.rotation.set(.4,.3,-.2);parent.scale.z=-1;parent.add(rig.root);
 const point=(name:string)=>rig.root.worldToLocal(rig.rests.get(name)!.bone.getWorldPosition(new T.Vector3()));
 return {rig,point,ride:createHumanoidRide(rig)};
}
// Independent weight-one input contract: deliberately not sampled from the
// event controller, so expiration or reference blending cannot mask rig issues.
function reference(lean:number,load:number):ReferenceTurnPose {
 return {kind:'normal',phase:.5,weight:1,pelvis:[-.25-.04*load,.64-.25*.8-.035*load,-.10-.23*lean],
  fold:.40+.30*load,twist:Math.sign(lean)*.24,hands:[[.10,-.31,.27],[-.36,-.13,-.08]]};
}

for(const authored of [false,true])test(`loaded whole-body commitment on both rails, weight-one reference=${authored}`,async t=>{
 const {rig,point,ride}=await fixture();
 try{for(const side of [-1,1]){
  const lean=side*.65,gravityUp:[number,number,number]=[0,1,side*.25];
  const input:HumanoidRideInput={lean,compression:.65,rearLoad:.7,gravityUp,
   action:{load:1,drive:0,follow:0,look:side*.6,side},reference:authored?reference(lean,1):undefined};
  const report=ride.update(input),feet=point('foot_l').add(point('foot_r')).multiplyScalar(.5);
  const height=point('Head').sub(feet),angle=T.MathUtils.radToDeg(Math.atan2(height.z,height.y));
  const flex=['l','r'].map(s=>{const knee=point(`calf_${s}`);return 180-T.MathUtils.radToDeg(point(`thigh_${s}`).sub(knee).angleTo(point(`foot_${s}`).sub(knee)));});
  t.diagnostic(JSON.stringify({authored,side,angle,kneeFlexDegrees:flex,foot:report.maxFootError}));
  assert.ok(-side*angle>18,`loaded body must commit into either rail, angle=${angle}`);
  assert.ok(Math.abs(angle)<65,'commitment remains bounded, not a head-down fold');
  assert.ok(height.dot(new T.Vector3(...gravityUp).normalize())>.20,'head stays above support');
  assert.ok(flex[1]-flex[0]>5,'rear loading must fold the rear knee more than the front');
  flex.forEach(f=>assert.ok(f>35&&f<150,'anatomical knee flexion'));
  ['l','r'].forEach((s,i)=>assert.ok(point(`foot_${s}`).distanceTo(popupTargets(1.85).feet[i])<.003));
 }}finally{rig.dispose();}
});

test('frozen weight-one reference cannot erase live lean or load; reversal is continuous',async t=>{
 const {rig,point,ride}=await fixture(),pose=reference(0,1);
 const input:HumanoidRideInput={lean:.65,compression:.65,rearLoad:.7,gravityUp:[0,1,0],reference:pose,
  action:{load:0,drive:0,follow:0,look:0,side:0}};
 try{
  ride.update(input);const released=point('Head');
  ride.update({...input,action:{...input.action!,load:1}});const loaded=point('Head');
  assert.ok(released.z-loaded.z>.12,'live load must deepen body commitment despite an unchanged reference');
  let jointStep=0,pointStep=0,foot=0,previous:T.Quaternion[]|undefined,last:T.Vector3[]|undefined;
  let startHead=0,startPelvis=0;
  for(let f=0;f<=360;f++){
   const lean=.65*Math.cos(Math.PI*f/360);
   const report=ride.update({...input,lean,action:{...input.action!,load:1}});
   if(f===0){startHead=point('Head').z;startPelvis=point('pelvis').z;}
   const qs=[...rig.rests.values()].map(r=>r.bone.quaternion.clone().normalize());
   const ps=['Head','pelvis','hand_l','hand_r'].map(point);
   if(previous)qs.forEach((q,i)=>jointStep=Math.max(jointStep,q.angleTo(previous![i])));
   if(last)ps.forEach((p,i)=>pointStep=Math.max(pointStep,p.distanceTo(last![i])));
   foot=Math.max(foot,report.maxFootError);previous=qs;last=ps;
   for(const r of rig.rests.values()){
    assert.ok(Math.abs(r.bone.quaternion.length()-1)<1e-6);
    if(r.bone.name!=='pelvis')assert.ok(r.bone.position.distanceTo(r.localP)<1e-9,'no limb stretching');
   }
  }
  t.diagnostic(JSON.stringify({loadHeadShift:released.z-loaded.z,reversalHeadShift:point('Head').z-startHead,
   reversalPelvisShift:point('pelvis').z-startPelvis,jointStepDegrees:T.MathUtils.radToDeg(jointStep),pointStep,foot}));
  assert.ok(point('Head').z-startHead>.50,'whole torso must reverse, not merely twist shoulders');
  assert.ok(point('pelvis').z-startPelvis>.20,'hips must accompany the upper body');
  assert.ok(jointStep<T.MathUtils.degToRad(15));assert.ok(pointStep<.05);assert.ok(foot<.003);
 }finally{rig.dispose();}
});
