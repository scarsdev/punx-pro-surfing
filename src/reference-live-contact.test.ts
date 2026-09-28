import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup,popupTargets} from './humanoid-popup';
import {createHumanoidRide,type HumanoidRideInput} from './humanoid-ride';
import {createReferenceTurn,stepReferenceTurn,referenceTurnPose,sampleReferenceTurn} from './reference-turn';
import {createLiveSurfMotion,stepLiveSurfMotion} from './live-surf-motion';
import {createBodyMotion,stepBodyMotion} from './surf-body-motion';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {faceContact} from './surf-contact';
import {defaults} from './wave';
import {BOARD,boardWidth,boardRocker} from './surf-board';

async function fixture(){
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>{b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`;});
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));
 delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{constructor(public type:string){}}});
 return createHumanoidPopup((await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene);
}
type Rig=Awaited<ReturnType<typeof fixture>>;
const local=(rig:Rig,name:string)=>rig.root.worldToLocal(rig.rests.get(name)!.bone.getWorldPosition(new T.Vector3()));
function ankleError(rig:Rig){
 const feet=popupTargets(1.85).feet;
 return Math.max(...['l','r'].map((s,i)=>local(rig,`foot_${s}`).distanceTo(feet[i])));
}
function palmError(rig:Rig,side:number){
 const palm=local(rig,'hand_r').lerp(local(rig,'middle_01_r'),.55);
 const rail=new T.Vector3(-.45,boardRocker(-.45)+.012,side*boardWidth((-.45-BOARD.tail)/BOARD.length));
 return palm.distanceTo(rail);
}
function validSkeleton(rig:Rig){
 for(const r of rig.rests.values()){
  assert.ok(r.bone.matrixWorld.elements.every(Number.isFinite));
  assert.ok(Math.abs(r.bone.quaternion.length()-1)<1e-6);
  if(r.bone.name!=='pelvis')assert.ok(r.bone.position.distanceTo(r.localP)<1e-9,'no bone stretching');
 }
 for(const s of ['l','r']){
  const thigh=local(rig,`thigh_${s}`),knee=local(rig,`calf_${s}`),foot=local(rig,`foot_${s}`);
  const flexion=Math.PI-thigh.sub(knee).angleTo(foot.sub(knee));
  assert.ok(flexion<T.MathUtils.degToRad(150.01),'respect hinge flexion limit');
 }
}

for(const side of [-1,1])test(`live powered reversal keeps planted ankles with gravity/support input, side=${side}`,async t=>{
 const rig=await fixture(),ride=createHumanoidRide(rig),m=startDynamicRide(26,defaults);
 const live=createLiveSurfMotion(),body=createBodyMotion(),dt=1/120;
 const parent=new T.Group();parent.add(rig.root);parent.position.set(2,3,-4);parent.rotation.set(.4,-.3,.2);
 let actual=0,reported=0,minimumHipDistance=Infinity;
 try{
  for(let i=0;i<240;i++){
   const time=i*dt,rail=time<.2?0:time<1?side:time<1.2?0:-side,power=time>=.5?1:0;
   stepDynamicRide(m,rail,dt,26+m.age,defaults,.6,1,power,0);
   stepBodyMotion(body,{rail,lean:m.lean,compression:m.compression,u:m.u,heading:m.heading,yawRate:m.yawRate,speed:m.speed},dt);
   const reference=stepLiveSurfMotion(live,{lean:m.lean,compression:m.compression,speed:m.speed,yawRate:m.yawRate,power:m.power,grab:0,action:body},dt);
   const c=faceContact(m.x,m.u,26+m.age,defaults);
   const forward=c.along.clone().multiplyScalar(Math.cos(m.heading)).addScaledVector(c.across,Math.sin(m.heading)).normalize();
   const up=c.normal.clone().applyAxisAngle(forward,-m.bank),right=new T.Vector3().crossVectors(forward,up).normalize();
   const support=T.MathUtils.clamp(m.lateralAcceleration/9.81,-.85,.85)*.75;
   const lateral=c.across.clone().multiplyScalar(Math.cos(m.heading)).addScaledVector(c.along,-Math.sin(m.heading));
   const gravityUp:[number,number,number]=[forward.y+lateral.dot(forward)*support,up.y+lateral.dot(up)*support,right.y+lateral.dot(right)*support];
   const snapshot=structuredClone(m);
   const out=ride.update({lean:m.lean,compression:m.compression,rearLoad:m.rearLoad,power:m.power,yawRate:m.yawRate,gravityUp,action:body,reference});
   assert.deepEqual(m,snapshot,'animation must not change physics');
   actual=Math.max(actual,ankleError(rig));reported=Math.max(reported,out.maxFootError);
   minimumHipDistance=Math.min(minimumHipDistance,...['l','r'].map((s,j)=>local(rig,`thigh_${s}`).distanceTo(popupTargets(1.85).feet[j])));
   validSkeleton(rig);
  }
  t.diagnostic(JSON.stringify({actual,reported,minimumHipDistance}));
  assert.ok(actual<.003,`live ankle drift ${actual}m`);
  assert.ok(reported<.003,`reported ankle drift ${reported}m`);
 }finally{rig.dispose();}
});

for(const side of [-1,1])test(`partial grab above .95 guarantees palm contact and smooth reach/release, rail=${side}`,async t=>{
 const rig=await fixture(),ride=createHumanoidRide(rig),parent=new T.Group();
 parent.add(rig.root);parent.position.set(-3,2,4);parent.rotation.set(.4,.3,-.2);
 let palm=0,foot=0,jointStep=0,pointStep=0,contactSamples=0;
 try{
  // Seek across the complete authored cycle at near-contact weights, including
  // the old diagnostic's worst case where the underlying free arm has recovered.
  for(const grab of [.950001,.951,.97,.99,1])for(let f=0;f<=192;f++){
   const time=f/120,envelope=Math.sin(Math.PI*time/1.6);
   const out=ride.update({lean:-side*.48*envelope,compression:.25+.36*envelope,rearLoad:.5+.12*envelope,reference:sampleReferenceTurn('grab',time,-side),grab,grabRail:side});
   assert.notEqual(out.grabError,null,'retain the existing >.95 diagnostic threshold');
   const error=palmError(rig,side);palm=Math.max(palm,error);foot=Math.max(foot,ankleError(rig));contactSamples++;
   assert.ok(Math.abs(out.grabError!-error)<1e-6,'diagnostic reports actual palm distance');
   validSkeleton(rig);
  }
  for(const gravityUp of [undefined,[.588,.087,.157] as const]){
   let previous:T.Quaternion[]|undefined,previousPoints:T.Vector3[]|undefined;
   const input:HumanoidRideInput={lean:-side*.65,compression:.65,rearLoad:.7,grabRail:side,gravityUp,reference:sampleReferenceTurn('grab',.8,-side)};
   for(let frame=0;frame<=2400;frame++){
    const grab=frame<=1200?frame/1200:(2400-frame)/1200;
    const out=ride.update({...input,grab});
    assert.equal(out.grabError!==null,grab>.95);
    if(out.grabError!==null){palm=Math.max(palm,palmError(rig,side));contactSamples++;}
    foot=Math.max(foot,ankleError(rig));validSkeleton(rig);
    const rotations=[...rig.rests.values()].map(r=>r.bone.quaternion.clone());
    const points=['pelvis','hand_l','hand_r'].map(name=>local(rig,name));
    if(previous)rotations.forEach((q,i)=>jointStep=Math.max(jointStep,q.angleTo(previous![i])));
    if(previousPoints)points.forEach((p,i)=>pointStep=Math.max(pointStep,p.distanceTo(previousPoints![i])));
    previous=rotations;previousPoints=points;
   }
  }
  t.diagnostic(JSON.stringify({palm,foot,jointStepDegrees:T.MathUtils.radToDeg(jointStep),pointStep,contactSamples}));
  assert.ok(palm<.025,`partial-contact palm drift ${palm}m`);
  assert.ok(foot<.003,`grab ankle drift ${foot}m`);
  assert.ok(jointStep<T.MathUtils.degToRad(15),`reach/release joint jump ${T.MathUtils.radToDeg(jointStep)}deg`);
  assert.ok(pointStep<.01,`reach/release point jump ${pointStep}m`);
 }finally{rig.dispose();}
});
