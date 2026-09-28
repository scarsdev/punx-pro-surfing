import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup,popupTargets} from './humanoid-popup';
import {createHumanoidRide} from './humanoid-ride';
import {createLiveSurfMotion,stepLiveSurfMotion} from './live-surf-motion';
const action={load:.8,drive:0,follow:0,look:.8,side:1};
const loaded={lean:.85,compression:.65,speed:10,yawRate:1,power:0,grab:0,action};
function run(input=loaded,frames=480){const s=createLiveSurfMotion();for(let i=0;i<frames;i++)stepLiveSurfMotion(s,input,1/120);return s;}
test('a held carve stays low and committed beyond the old 1.6-second clip',()=>{
 const s=run();assert.ok(s.pose.pelvis[1]<.38);assert.ok(s.pose.fold>.62);
 assert.ok(s.pose.pelvis[2]<-.28);assert.equal(s.pose.weight,1);
 const snapshot=structuredClone(s);stepLiveSurfMotion(s,loaded,0);assert.deepEqual(s,snapshot);
});
test('speed and yaw drive asymmetric arm follow-through, without idle flapping',()=>{
 const slow=run({...loaded,speed:3,yawRate:0}),fast=run({...loaded,speed:12,yawRate:2});
 assert.ok(Math.hypot(...fast.pose.hands[1].map((x,i)=>x-slow.pose.hands[1][i]))>.025);
 const s=run();const before=structuredClone(s.pose);
 stepLiveSurfMotion(s,{...loaded,lean:-.85,action:{...action,look:-.8,side:-1}},1/120);
 assert.ok(s.turn<s.trail,'leading turn changes before trailing arm');
 assert.ok(Math.abs(s.pose.hands[0][1]-before.hands[0][1])<.02);
 const idle={...loaded,lean:0,compression:.25,yawRate:0,action:{load:0,drive:0,follow:0,look:0,side:0}};
 const still=run(idle,2000),p=structuredClone(still.pose);for(let i=0;i<240;i++)stepLiveSurfMotion(still,idle,1/120);
 assert.ok(Math.abs(still.pose.hands[1][0]-p.hands[1][0])<1e-7);
});
test('release extends smoothly and a reversing rail never jumps the arm targets',()=>{
 const s=run();let last=structuredClone(s.pose),maxStep=0;
 for(let i=0;i<240;i++){
  stepLiveSurfMotion(s,{...loaded,lean:-.85,action:{...action,look:-.8,side:-1}},1/120);
  maxStep=Math.max(maxStep,...s.pose.hands.map((h,j)=>Math.hypot(...h.map((x,k)=>x-last.hands[j][k]))));last=structuredClone(s.pose);
 }
 assert.ok(maxStep<.015,`target step ${maxStep}`);assert.ok(s.pose.pelvis[2]>.08);
 const low=s.pose.pelvis[1];for(let i=0;i<120;i++)stepLiveSurfMotion(s,{...loaded,lean:0,compression:.25,action:{...action,load:0,drive:.8}},1/120);
 assert.ok(s.pose.pelvis[1]>low+.18);
});

async function fixture(){
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>{b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`;});
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{constructor(public type:string){}}});
 return createHumanoidPopup((await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene);
}

test('extra compression retains the .65 hold and adds bounded actual-rig travel up to .95',async t=>{
 const rig=await fixture(),ride=createHumanoidRide(rig),parent=new T.Group();
 parent.position.set(2,3,-4);parent.rotation.set(.4,-.3,.2);parent.scale.z=-1;parent.add(rig.root);
 const point=(name:string)=>rig.root.worldToLocal(rig.rests.get(name)!.bone.getWorldPosition(new T.Vector3()));
 const feet=popupTargets(1.85).feet;
 let foot=0,flexion=0,jointStep=0,pointStep=0,minSupportHeight=Infinity;
 try{
  for(const side of [-1,1]){
   const input={...loaded,lean:side*.85,action:{...action,load:1,look:side*.8,side}};
   const hold=run(input),deep=run({...input,compression:.95}),beyond=run({...input,compression:1});
   assert.ok(Math.abs(hold.pose.pelvis[1]-(.64-.25-.035*hold.load))<1e-12,'existing .65 hold is unchanged');
   assert.ok(Math.abs(hold.pose.pelvis[1]-deep.pose.pelvis[1]-.04)<1e-12,'extra travel is exactly 4cm');
   assert.deepEqual(deep.pose,beyond.pose,'extra compression saturates at .95');
   assert.deepEqual(deep.pose.hands,hold.pose.hands,'no extra arm motion');
   assert.equal(deep.pose.fold,hold.pose.fold,'do not deepen the torso fold');
   const pose=(compression:number,reference=hold.pose,gravityUp:readonly [number,number,number]=[0,1,0])=>
    ride.update({lean:input.lean,compression,rearLoad:.7,gravityUp,action:input.action,reference});
   pose(.65);const holdPelvis=point('pelvis'),holdHead=point('Head');
   pose(.95,deep.pose);const pelvisDrop=holdPelvis.y-point('pelvis').y,headDrop=holdHead.y-point('Head').y;
   t.diagnostic(JSON.stringify({side,pelvisDrop,headDrop}));
   assert.ok(pelvisDrop>.025&&pelvisDrop<=.040001,'extra crouch reaches the actual pelvis');
   assert.ok(headDrop>.025&&headDrop<=.040001,'extra crouch reaches the actual head without collapsing');
   for(const gravityUp of [[0,1,0],[.3478357,-.1781158,-.9204809]] as const){
    let previous:T.Quaternion[]|undefined,last:T.Vector3[]|undefined;
    const live=run(input);
    for(let f=0;f<=240;f++){
     const compression=.65+.30*Math.sin(Math.PI*f/240);
     stepLiveSurfMotion(live,{...input,compression},1/120);
     const out=pose(compression,live.pose,gravityUp);foot=Math.max(foot,out.maxFootError);
     const ps=['pelvis','Head','hand_l','hand_r'].map(point);
     const qs=[...rig.rests.values()].map(r=>r.bone.quaternion.clone().normalize());
     if(previous)qs.forEach((q,i)=>jointStep=Math.max(jointStep,q.angleTo(previous![i])));
     if(last)ps.forEach((p,i)=>pointStep=Math.max(pointStep,p.distanceTo(last![i])));
     previous=qs;last=ps;
     const stance=point('foot_l').add(point('foot_r')).multiplyScalar(.5);
     minSupportHeight=Math.min(minSupportHeight,point('Head').sub(stance).dot(new T.Vector3(...gravityUp).normalize()));
     for(const [i,s] of ['l','r'].entries()){
      foot=Math.max(foot,point(`foot_${s}`).distanceTo(feet[i]));
      const knee=point(`calf_${s}`);
      flexion=Math.max(flexion,Math.PI-point(`thigh_${s}`).sub(knee).angleTo(point(`foot_${s}`).sub(knee)));
     }
     for(const r of rig.rests.values()){
      assert.ok(r.bone.matrixWorld.elements.every(Number.isFinite));
      assert.ok(Math.abs(r.bone.quaternion.length()-1)<1e-6);
      if(r.bone.name!=='pelvis')assert.ok(r.bone.position.distanceTo(r.localP)<1e-9,'no bone stretch');
     }
    }
   }
   pose(.65);assert.ok(point('Head').distanceTo(holdHead)<1e-9,'release returns to the same held pose');
  }
  t.diagnostic(JSON.stringify({foot,kneeFlexDegrees:T.MathUtils.radToDeg(flexion),jointStepDegrees:T.MathUtils.radToDeg(jointStep),pointStep,minSupportHeight}));
  assert.ok(foot<.003);assert.ok(flexion<T.MathUtils.degToRad(150.01));
  assert.ok(minSupportHeight>.20);assert.ok(jointStep<T.MathUtils.degToRad(15));assert.ok(pointStep<.01);
 }finally{rig.dispose();}
});
