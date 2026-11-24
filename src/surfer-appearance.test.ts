import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {surferFlutterLevel} from './surfer-clothing';
import {applySurferAppearance} from './surfer-appearance';
import {createHumanoidPopup,PADDLE_DURATION,TAKEOFF_DURATION} from './humanoid-popup';
import {createHumanoidRide} from './humanoid-ride';

async function fixture(){
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`);
 // Actual geometry, hierarchy, inverse binds and skin weights; omit GPU images.
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));
 delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class {constructor(public type:string){}}});
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 model.updateWorldMatrix(true,true);
 return model;
}
function bodyOf(model:T.Group){const body=model.getObjectByName('SuperHero_Male');assert.ok(body instanceof T.SkinnedMesh);return body;}
function cleanup(model:T.Group){
 const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),skeletons=new Set<T.Skeleton>();
 model.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m));}if(o instanceof T.SkinnedMesh)skeletons.add(o.skeleton);});
 geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());skeletons.forEach(s=>s.dispose());
}

test('appearance preserves actual inverse binds, bone lengths and protected head/hand/foot skin vertices',async t=>{
 const model=await fixture(),body=bodyOf(model),skeleton=body.skeleton;
 try{
  const bones=[...skeleton.bones],inverses=skeleton.boneInverses.map(m=>m.clone());
  const transforms=bones.map(b=>({parent:b.parent,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone(),world:b.getWorldPosition(new T.Vector3())}));
  const bind=body.bindMatrix.clone(),inverseBind=body.bindMatrixInverse.clone();
  const position=body.geometry.getAttribute('position'),skinIndex=body.geometry.getAttribute('skinIndex'),skinWeight=body.geometry.getAttribute('skinWeight');
  const protectedRoots=['Head','hand_l','hand_r','foot_l','foot_r'];
  const category=(bone:T.Bone)=>protectedRoots.find(root=>{let o:T.Object3D|null=bone;while(o){if(o.name===root)return true;o=o.parent;}return false;});
  const protectedVertices:{index:number;category:string;p:T.Vector3;skin:T.Vector3}[]=[];
  skeleton.update();
  for(let i=0;i<position.count;i++){
   const groups=new Set<string|undefined>();
   for(let k=0;k<4;k++)if(skinWeight.getComponent(i,k)>1e-8)groups.add(category(bones[skinIndex.getComponent(i,k)]));
   if(groups.size===1&&!groups.has(undefined))protectedVertices.push({index:i,category:[...groups][0]!,p:new T.Vector3().fromBufferAttribute(position,i),skin:body.getVertexPosition(i,new T.Vector3())});
  }
  for(const root of protectedRoots)assert.ok(protectedVertices.some(v=>v.category===root),`No protected skin vertices for ${root}`);
  const result=applySurferAppearance(model);assert.ok(result);
  assert.equal(body.skeleton,skeleton);assert.deepEqual(skeleton.bones,bones);
  assert.ok(body.bindMatrix.equals(bind)&&body.bindMatrixInverse.equals(inverseBind));
  model.updateWorldMatrix(true,true);skeleton.update();
  bones.forEach((b,i)=>{
   assert.ok(skeleton.boneInverses[i].equals(inverses[i]),`Inverse bind changed: ${b.name}`);
   assert.equal(b.parent,transforms[i].parent);
   assert.ok(b.position.equals(transforms[i].p)&&b.quaternion.equals(transforms[i].q)&&b.scale.equals(transforms[i].s),`Bone transform changed: ${b.name}`);
   const world=b.getWorldPosition(new T.Vector3());assert.ok(world.distanceTo(transforms[i].world)<1e-9);
   const parentIndex=bones.indexOf(b.parent as T.Bone);
   if(parentIndex>=0)assert.ok(Math.abs(world.distanceTo(bones[parentIndex].getWorldPosition(new T.Vector3()))-transforms[i].world.distanceTo(transforms[parentIndex].world))<1e-9,`Bone length changed: ${b.name}`);
  });
  const after=body.geometry.getAttribute('position');
  for(const v of protectedVertices){
   assert.ok(new T.Vector3().fromBufferAttribute(after,v.index).distanceTo(v.p)<1e-7,`Protected ${v.category} surface moved`);
   assert.ok(body.getVertexPosition(v.index,new T.Vector3()).distanceTo(v.skin)<1e-7,`Protected ${v.category} skinned surface moved`);
  }
  assert.ok(Array.from({length:position.count},(_,i)=>new T.Vector3().fromBufferAttribute(after,i).distanceTo(new T.Vector3().fromBufferAttribute(position,i))).some(d=>d>.001),'Remodel must actually change the body surface');
  t.diagnostic(`Preserved ${protectedVertices.length} protected skin vertices across head, both hands and both feet`);
 }finally{cleanup(model);}
});

test('boardshorts share the skeleton, have normalized weights, a below-knee hem and plain rough black fabric; application is idempotent',async()=>{
 const model=await fixture();
 try{
  const result=applySurferAppearance(model);assert.ok(result);const {body,shorts}=result;
  assert.equal(shorts.skeleton,body.skeleton);assert.ok(shorts.bindMatrix.equals(body.bindMatrix));
  const positions=shorts.geometry.getAttribute('position'),indices=shorts.geometry.getAttribute('skinIndex'),weights=shorts.geometry.getAttribute('skinWeight');
  assert.ok(positions.count>0);assert.equal(weights.count,positions.count);assert.equal(indices.count,positions.count);
  let minY=Infinity;
  for(let i=0;i<positions.count;i++){
   assert.ok(new T.Vector3().fromBufferAttribute(positions,i).toArray().every(Number.isFinite));minY=Math.min(minY,positions.getY(i));
   let sum=0;for(let k=0;k<4;k++){
    const index=indices.getComponent(i,k),weight=weights.getComponent(i,k);
    assert.ok(Number.isInteger(index)&&index>=0&&index<body.skeleton.bones.length);
    assert.ok(Number.isFinite(weight)&&weight>=0&&weight<=1);sum+=weight;
   }assert.ok(Math.abs(sum-1)<1e-6,`Unnormalized cloth vertex ${i}: ${sum}`);
  }
  const knee=body.worldToLocal(body.skeleton.bones.find(b=>b.name==='calf_l')!.getWorldPosition(new T.Vector3())).y;
  assert.ok(Math.abs(knee-minY-.055)<1e-6,'Actual geometry hem must be 5.5cm below knee in mesh coordinates');
  const material=shorts.material;assert.ok(material instanceof T.MeshStandardMaterial);
  assert.ok(material.roughness>=.9&&material.metalness===0);assert.equal(material.map,null);assert.equal(material.emissive.getHex(),0);
  assert.ok(material instanceof T.MeshPhysicalMaterial&&material.specularIntensity<.5&&material.sheen>0&&material.clearcoat===0,'Cloth, not plastic: little specular, a sheen');
  const colors=shorts.geometry.getAttribute('color');
  for(let i=0;i<positions.count;i++){
   const c=material.color.clone();if(material.vertexColors){assert.ok(colors);c.multiply(new T.Color().fromBufferAttribute(colors,i));}
   assert.ok([c.r,c.g,c.b].every(n=>Number.isFinite(n)&&n>=.01&&n<=.06),'Fabric must remain near-black, a dye\'s black and not a void (surfer-fabric.ts)');
   assert.ok(Math.max(c.r,c.g,c.b)-Math.min(c.r,c.g,c.b)<.015,'Fabric must remain neutral, without colored graphics');
  }
  const bodyGeometry=body.geometry,clothGeometry=shorts.geometry,clothMaterial=shorts.material;
  const before=Array.from(bodyGeometry.getAttribute('position').array),clothBefore=Array.from(positions.array);
  applySurferAppearance(model);
  assert.equal(body.geometry,bodyGeometry);assert.equal(shorts.geometry,clothGeometry);assert.equal(shorts.material,clothMaterial);
  assert.deepEqual(Array.from(body.geometry.getAttribute('position').array),before);assert.deepEqual(Array.from(positions.array),clothBefore);
  const garments:T.Object3D[]=[];model.traverse(o=>{if(o.name==='Surfer_Black_Boardshorts')garments.push(o);});assert.deepEqual(garments,[shorts]);
 }finally{cleanup(model);}
});

test('actual remodeled skin and shorts deform finitely through paddle, quick takeoff and both deep grabs',async t=>{
 const rig=createHumanoidPopup(await fixture()),ride=createHumanoidRide(rig);
 const body=bodyOf(rig.model),shorts=rig.model.getObjectByName('Surfer_Black_Boardshorts');assert.ok(shorts instanceof T.SkinnedMesh);
 let verticesChecked=0,frames=0;
 function check(){
  rig.root.updateWorldMatrix(true,true);body.skeleton.update();
  for(const mesh of [body,shorts as T.SkinnedMesh])for(let i=0;i<mesh.geometry.getAttribute('position').count;i++){
   const p=mesh.getVertexPosition(i,new T.Vector3());
   assert.ok(p.toArray().every(Number.isFinite),`${mesh.name} nonfinite skinned vertex ${i}`);verticesChecked++;
  }frames++;
 }
 try{
  for(let i=0;i<=36;i++){rig.samplePaddle(i*PADDLE_DURATION/36);check();}
  for(let i=0;i<=33;i++){rig.sampleTakeoff(i*TAKEOFF_DURATION/33);check();}
  for(const grabRail of [-1,1])for(let i=0;i<=12;i++){
   ride.update({lean:-grabRail*.7,compression:.85,rearLoad:.72,grab:i/12,grabRail,balanceRoll:.4});check();
  }
  t.diagnostic(JSON.stringify({frames,verticesChecked}));
 }finally{rig.dispose();}
});

test('optional shirt stays attached to the original rig and wind moves free fabric, not anchored collar or waistband',async()=>{
 const model=await fixture();
 try{
  const result=applySurferAppearance(model);assert.ok(result);const {shirt,shorts,body,clothing}=result;
  assert.equal(shirt.skeleton,body.skeleton);assert.ok(shirt.bindMatrix.equals(body.bindMatrix));
  const bareIndices=Array.from(body.geometry.index!.array);
  clothing.outfit='tee';assert.equal(shirt.visible,true);assert.ok(body.geometry.index!.count<bareIndices.length,'Covered skin avoids poke-through');
  for(const garment of [shirt,shorts]){
   const w=garment.geometry.getAttribute('skinWeight');for(let i=0;i<w.count;i++)assert.ok(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<1e-6);
  }
  clothing.update(0,0,0);
  const rest=[shirt,shorts].map(m=>Array.from(m.geometry.getAttribute('position').array));
  clothing.update(1,0,0);clothing.update(2,0,1);
  [shirt,shorts].forEach((m,i)=>assert.deepEqual(Array.from(m.geometry.getAttribute('position').array),rest[i],'No flutter without airflow'));
  for(let f=1;f<=30;f++)clothing.update(2+f/60,14,1);
  const moving=[shirt,shorts].map(m=>Array.from(m.geometry.getAttribute('position').array));
  [shirt,shorts].forEach((m,g)=>{
   const p=m.geometry.getAttribute('position');let changed=0,pinned=0,max=0;
   for(let i=0;i<p.count;i++){
    const n=i*3,d=Math.hypot(p.getX(i)-rest[g][n],p.getY(i)-rest[g][n+1],p.getZ(i)-rest[g][n+2]);max=Math.max(max,d);if(d>.002)changed++;
    const anchor=g===0?m.geometry.getAttribute('clothFreedom').getX(i)===0:rest[g][n+1]>=shorts.userData.waist-.055;
    if(anchor){assert.equal(d,0,'Collar/waist attachment must stay pinned');pinned++;}
   }
   assert.ok(changed>20);assert.ok(pinned>0);assert.ok(max>.015&&max<.15,`Wind displacement bounded: ${max}`);
  });
  clothing.update(2.5,14,1);[shirt,shorts].forEach((m,i)=>assert.deepEqual(Array.from(m.geometry.getAttribute('position').array),moving[i],'Paused simulation freezes fabric'));
  clothing.update(2.517,14,1);assert.notDeepEqual(Array.from(shirt.geometry.getAttribute('position').array),moving[0],'Fabric ripples over time');
  clothing.outfit='boardshorts';assert.equal(shirt.visible,false);assert.equal(body.visible,true);assert.deepEqual(Array.from(body.geometry.index!.array),bareIndices,'Bare chest restores all original visible skin');
 }finally{cleanup(model);}
});

test('shirt and shorts remain finite through existing deep grabs and paddle poses under strong gusts',async()=>{
 const rig=createHumanoidPopup(await fixture()),ride=createHumanoidRide(rig);assert.ok(rig.clothing);rig.clothing.outfit='tee';
 try{
  for(let frame=0;frame<30;frame++){
   if(frame<10)rig.samplePaddle(frame*.2);else ride.update({lean:.7*Math.sin(frame),compression:.95,rearLoad:.72,grab:1,grabRail:frame%2?1:-1});
   rig.clothing.update(frame*.1,22,1,Math.sin(frame),-1);rig.root.updateWorldMatrix(true,true);rig.clothing.shirt.skeleton.update();
   for(const mesh of [rig.clothing.shirt,rig.clothing.shorts])for(let i=0;i<mesh.geometry.getAttribute('position').count;i++)assert.ok(mesh.getVertexPosition(i,new T.Vector3()).toArray().every(Number.isFinite));
  }
 }finally{rig.dispose();}
});


test('gameplay flutter policy distinguishes popup from the wave drop and keeps all requested strengths',()=>{
 for(const clip of ['Paddle','PaddleToStand','PopUp'])assert.equal(surferFlutterLevel(clip),0);
 for(const phase of ['paddling','popup','missed'])assert.equal(surferFlutterLevel('AirFlight',phase,true,true,1),0);
 for(const clip of ['Trim','BottomTurn','BottomTurnExit','TopCarve','TopCarveExit'])assert.equal(surferFlutterLevel(clip),.2);
 assert.equal(surferFlutterLevel('BottomTurn',undefined,false,false,1),.2);
 for(const clip of ['PowerCarve','PowerCarveExit'])assert.equal(surferFlutterLevel(clip),.35);
 assert.equal(surferFlutterLevel('TakeOff'),.5);
 assert.equal(surferFlutterLevel('Trim','riding',false,false,0,true),.5);
 for(const clip of ['AirLaunch','AirFlight','AirLand'])assert.equal(surferFlutterLevel(clip),1);
 assert.equal(surferFlutterLevel('Trim',undefined,false,true),1);
 assert.equal(surferFlutterLevel('Trim',undefined,false,false,0,false,false),0);
});

test('wet shirt obeys gravity under a rotated rider, and flutter amplitude follows the exact stage percentages',async()=>{
 const model=await fixture();
 try{
  const result=applySurferAppearance(model)!;const {shirt,clothing}=result;clothing.outfit='tee';
  assert.ok(shirt.material instanceof T.MeshPhysicalMaterial);assert.ok(shirt.material.roughness>=.9&&shirt.material.clearcoat===0&&shirt.material.specularIntensity<.5&&shirt.material.sheen>0);
  model.rotation.z=Math.PI/2;model.updateWorldMatrix(true,true);shirt.skeleton.update();
  // (The body's fabric: a sleeve keeps within SLEEVE.flutter of the arm, surfer-clothing.test.ts.)
  const freedom=shirt.geometry.getAttribute('clothFreedom'),sleeve=shirt.geometry.getAttribute('clothSleeve');
  const i=Array.from({length:freedom.count},(_,i)=>i).find(i=>freedom.getX(i)>.8&&sleeve.getX(i)===0)!;assert.ok(i!==undefined);
  const before=shirt.getVertexPosition(i,new T.Vector3()).applyMatrix4(shirt.matrixWorld);
  clothing.update(0,22,0);
  const after=shirt.getVertexPosition(i,new T.Vector3()).applyMatrix4(shirt.matrixWorld),delta=after.sub(before);
  assert.ok(delta.y<-.04,`World-down sag ${delta.toArray()}`);assert.ok(Math.hypot(delta.x,delta.z)<.001);
  const rest=Array.from(shirt.geometry.getAttribute('position').array);
  clothing.update(1,22,0);assert.deepEqual(Array.from(shirt.geometry.getAttribute('position').array),rest,'Paddling/standing have no timed flutter even at high speed');
  const movement=(strength:number)=>{clothing.update(1,14,strength);const p=shirt.geometry.getAttribute('position').array;return Math.sqrt(rest.reduce((sum,value,i)=>sleeve.getX(Math.floor(i/3))>0?sum:sum+(p[i]-value)**2,0));};
  const full=movement(1);assert.ok(full>.1);
  for(const strength of [.2,.35,.5])assert.ok(Math.abs(movement(strength)/full-strength)<.00001);
 }finally{cleanup(model);}
});
