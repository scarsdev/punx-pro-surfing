import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createSurferLab} from './surfer-lab';
import {defaults} from './wave';
import {BOARD,boardRidingSurface,boardWidth,RIDER_STANCE} from './surf-board';
import {REAR_ANKLE_X} from './surf-v4-stance';
import {startDynamicRide} from './surf-dynamics';
import {createHumanoidPopup,TAKEOFF_DURATION} from './humanoid-popup';
import {createHumanoidRide} from './humanoid-ride';
import {createV4FootContact} from './surf-v4-contact';

async function readAsset(path:string){
 const url=new URL('../public'+path,import.meta.url),data=readFileSync(url);
 let json;
 if(path.endsWith('.glb')){
  const size=data.readUInt32LE(12);json=JSON.parse(data.subarray(20,20+size).toString());
  json.buffers[0].uri='data:application/octet-stream;base64,'+data.subarray(28+size).toString('base64');
 }else{
  json=JSON.parse(data.toString());
  json.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,url)).toString('base64'));
 }
 // Test the actual skinned geometry and animation, without a browser image decoder.
 delete json.images;delete json.textures;json.materials=(json.materials??[]).map(()=>({}));
 return new GLTFLoader().parseAsync(JSON.stringify(json),'');
}

test('asynchronous V4 loading applies the tail placement before the first paused preview',async t=>{
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
 // createElementNS: the wake's rail-curl atlas (wake-rail-exit, 27 Sep) now loads through THREE.TextureLoader.
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})}),createElementNS:()=>({addEventListener(){},removeEventListener(){}})}});
 t.after(()=>{if(oldDocument)Object.defineProperty(globalThis,'document',oldDocument);else Reflect.deleteProperty(globalThis,'document');});
 const requests=new Map<string,number>();
 t.mock.method(GLTFLoader.prototype,'loadAsync',async (path:string)=>{
  const attempt=(requests.get(path)??0)+1;requests.set(path,attempt);
  if(attempt===1&&(path.endsWith('.gltf')||path.endsWith('surfer-study.glb')))throw Object.assign(new Error('Tunnel 502'),{response:{status:502}});
  return readAsset(path);
 });
 const lab=createSurferLab();t.after(()=>lab.dispose());
 lab.visual='authored';lab.enabled=true;
 lab.update(26,defaults,6,.175,0,false); // The UI pauses before its assets arrive.
 for(let i=0;i<200&&!lab.animationReady;i++)await new Promise(resolve=>setTimeout(resolve,5));
 assert.equal(lab.animationReady,true,lab.modelStatus);
 assert.equal(requests.get('/assets/surfer-prototype/Superhero_Male_FullBody.gltf'),2);
 assert.equal(requests.get('/assets/surfer-v4/surfer-study.glb'),2);
 const rig=lab.root.getObjectByName('humanoid-popup-study')!,board=rig.parent!,model=rig.children[0];
 const ankle=(side:string)=>board.worldToLocal(rig.getObjectByName(`foot_${side}`)!.getWorldPosition(new T.Vector3()));
 const loaded=[ankle('l'),ankle('r')],rootX=rig.position.x;
 lab.update(26,defaults,6,.175,0,false);
 const refreshed=[ankle('l'),ankle('r')];
 const body=model.getObjectByName('SuperHero_Male') as T.SkinnedMesh;
 for(const visual of ['imported','authored'] as const)for(const stance of ['natural','goofy'] as const)for(const handedness of [-1,1]){
  lab.visual=visual;lab.stance=stance;lab.handedness=handedness;
  lab.update(26,defaults,6,.175,0,false);lab.root.updateMatrixWorld(true);body.skeleton.update();
  const skin=body.geometry.attributes.skinIndex,weights=body.geometry.attributes.skinWeight;
  for(const side of ['l','r']){
   let clearance=Infinity,minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity,railMargin=Infinity;
   for(let i=0;i<skin.count;i++){
    let weight=0;for(let k=0;k<4;k++)if([`foot_${side}`,`ball_${side}`].includes(body.skeleton.bones[skin.getComponent(i,k)].name))weight+=weights.getComponent(i,k);
    if(weight>.8){const p=board.worldToLocal(body.localToWorld(body.getVertexPosition(i,new T.Vector3())));clearance=Math.min(clearance,p.y-boardRidingSurface(p.x,p.z));minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);railMargin=Math.min(railMargin,boardWidth((p.x-BOARD.tail)/BOARD.length)-Math.abs(p.z));}
   }
   assert.ok(clearance>=-.002&&clearance<.009,`${stance}/${handedness}/${side}: sole/deck gap ${clearance}m`);
   assert.ok(minX>BOARD.tail+.02&&maxX<BOARD.nose,'Entire foot stays on the board longitudinally');
   assert.ok(railMargin>.01,`${visual}/${stance}/${side}: toes or heel overhang the rail: ${railMargin}m`);
   // (The front foot lies square across the board, Nov 9 2026: its cached sole doesn't follow the toes' bend at the
   // ball, which across the board puts its footprint a few millimetres off the stringer.)
   assert.ok(Math.abs((minZ+maxZ)/2)<(side==='l'?.008:.004),`${visual}/${stance}/${side}: footprint is not centred: ${minZ},${maxZ}`);
   t.diagnostic(JSON.stringify({visual,stance,handedness,side,clearance,minX,maxX,minZ,maxZ,railMargin}));
  }
  assert.ok(Math.abs(ankle('l').x-ankle('r').x-RIDER_STANCE.gap)<1e-5,'Both versions use the same narrower stance');
 }
 t.diagnostic(JSON.stringify({scale:model.scale.x,rootBefore:rootX,rootAfter:rig.position.x,loaded:loaded.map(p=>p.toArray()),refreshed:refreshed.map(p=>p.toArray()),tail:BOARD.tail}));
 assert.ok(Math.abs(loaded[1].x-REAR_ANKLE_X)<1e-5,'Paused initial V4 must already place the rear ankle over the tail pad');
 for(let i=0;i<2;i++)assert.ok(loaded[i].distanceTo(refreshed[i])<1e-5,'An unrelated UI refresh must not move either foot');
 assert.ok(Math.abs(RIDER_STANCE.rearX-(BOARD.tail+.24)+2*.0254)<1e-10,'Rear foot moves two inches tailward');
 assert.ok(Math.abs(RIDER_STANCE.frontX-(BOARD.tail+.90)-2*.0254)<1e-10,'Front foot moves two inches noseward');
 assert.ok(Math.abs(RIDER_STANCE.gap-(.66+4*.0254))<1e-10,'Stance is four inches wider overall');
 assert.ok(rootX<-.18,'The complete authored body follows the aft stance centre');
 lab.visual='imported';lab.update(26,defaults,6,.175,0,false);
 assert.equal(rig.position.x,0,'V4 placement must not leak into V3');
 lab.visual='authored';lab.update(26,defaults,6,.175,0,false);
 assert.ok(Math.abs(ankle('r').x-REAR_ANKLE_X)<1e-5,'Switching back to V4 restores its rear placement');
 lab.resetAnimation();lab.update(26,defaults,6,.175,0,false);
 assert.ok(Math.abs(ankle('r').x-REAR_ANKLE_X)<1e-5,'Restart must not leave the rider noseward');
 for(const visual of ['imported','authored'] as const)for(const sign of [-1,1])for(const grab of [0,1]){
  lab.visual=visual;
  lab.resetAnimation();const motion=startDynamicRide(26,defaults);
  for(let f=1;f<=100;f++){
   Object.assign(motion,{age:f/60,lean:sign*.8,compression:.65,yawRate:sign*.4,grab,power:sign>0?1:0});
   lab.update(26+motion.age,defaults,6,.2,0,false,motion,undefined,sign);
   assert.ok(Math.abs(ankle('r').x-REAR_ANKLE_X)<1e-5,'Rear foot must not drift forward through a turn or rail grab');
   assert.ok(Math.abs(rig.position.x-(visual==='authored'?rootX:0))<1e-8,'Keep the correct body alignment for each source pose');
   if(f%20===0){
    lab.root.updateMatrixWorld(true);body.skeleton.update();
    const skin=body.geometry.attributes.skinIndex,weights=body.geometry.attributes.skinWeight;
    let clearance=Infinity,railMargin=Infinity;
    for(let i=0;i<skin.count;i++){
     let footWeight=0;for(let k=0;k<4;k++)if(/^(foot|ball)_[lr]$/.test(body.skeleton.bones[skin.getComponent(i,k)].name))footWeight+=weights.getComponent(i,k);
     if(footWeight>.8){
      const p=board.worldToLocal(body.localToWorld(body.getVertexPosition(i,new T.Vector3())));
      clearance=Math.min(clearance,p.y-boardRidingSurface(p.x,p.z));
      railMargin=Math.min(railMargin,boardWidth((p.x-BOARD.tail)/BOARD.length)-Math.abs(p.z));
      assert.ok(p.x>BOARD.tail+.02&&p.x<BOARD.nose,`${visual}: foot passes the board tips during turn`);
     }
    }
    assert.ok(railMargin>.001,`${visual}/${sign}/${grab}: turning foot crosses the rail: ${railMargin}m`);
    assert.ok(clearance>-.004&&clearance<.01,`${visual}/${sign}/${grab}: turning sole clearance ${clearance}m`);
   }
   if(grab)assert.ok((lab.grabContactError??0)<.008,'Tail placement must preserve rail grip');
  }
 }
 lab.visual='authored';lab.resetAnimation(true);
 const entry=startDynamicRide(26,defaults);lab.update(26,defaults,6,.2,0,false,entry);
 assert.ok(Math.abs(rig.position.x)<1e-8,'Paddling keeps its original position');
 for(let f=1;f<=240;f++){
  entry.age=f/60;lab.update(26+entry.age,defaults,6,.2,0,false,entry);
 }
 assert.ok(Math.abs(ankle('r').x-REAR_ANKLE_X)<1e-5,'Completed pop-up settles into the same tail stance');
});

test('V3 takeoff settles into the shared narrow stance without a clip-boundary foot jump',async()=>{
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const rig=createHumanoidPopup((await readAsset('/assets/surfer-prototype/Superhero_Male_FullBody.gltf')).scene);
 const board=new T.Group();board.add(rig.root);const ride=createHumanoidRide(rig),contact=createV4FootContact(rig.model,board);
 const feet=()=>['l','r'].map(s=>board.worldToLocal(rig.model.getObjectByName(`foot_${s}`)!.getWorldPosition(new T.Vector3())));
 let previous:T.Vector3[]|undefined,maxStep=0;
 try{
  for(let f=0;f<=120;f++){
   const time=f/120;
   if(time<=TAKEOFF_DURATION)rig.sampleTakeoff(time);else ride.update({lean:0,compression:.25,rearLoad:.5});
   contact.update('PopUp',0,.55+.30*(time-.30)/(TAKEOFF_DURATION-.30));
   const current=feet();if(previous&&time>.31)current.forEach((p,i)=>maxStep=Math.max(maxStep,p.distanceTo(previous![i])));previous=current;
  }
  assert.ok(maxStep<.025,`Takeoff/release ankle step ${maxStep}m`);
  assert.ok(Math.abs(previous![0].x-previous![1].x-RIDER_STANCE.gap)<1e-5);
 }finally{rig.dispose();}
});
