import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';
import {placeV4Stance} from './surf-v4-stance';
import {createV4AirGrab} from './surf-v4-air-grab';
import {BOARD,RIDER_STANCE,boardWidth,boardRocker,boardDeck,boardRidingSurface} from './surf-board';
import type {AerialGrabId} from './surf-aerial-grabs';
const ids:AerialGrabId[]=['nose','mute','indy','stalefish','tail','judo','melon','method'];
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
async function fixture(){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const source=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const original=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',source),'utf8'));
 original.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,source)).toString('base64'));
 const loader=new GLTFLoader();
 const parse=(j:any)=>{delete j.images;delete j.textures;j.materials=j.materials.map(()=>({}));return loader.parseAsync(JSON.stringify(j),'');};
 const clips=[];
 for(const name of ['surfer-study','surfer-aerials']){
  const bin=readFileSync(new URL(`../public/assets/surfer-v4/${name}.glb`,import.meta.url)),size=bin.readUInt32LE(12);
  const j=JSON.parse(bin.subarray(20,20+size).toString());j.buffers[0].uri='data:application/octet-stream;base64,'+bin.subarray(28+size).toString('base64');clips.push(...(await parse(j)).animations);
 }
 const model=(await parse(original)).scene,rig=createHumanoidPopup(model),board=new T.Group();board.add(rig.root);rig.root.position.y=-.017;
 return {model,rig,board,animation:createV4Animation(model,clips),contact:createV4FootContact(model,board),grab:createV4AirGrab(rig,board)};
}
const railX=(t:number)=>T.MathUtils.lerp(RIDER_STANCE.rearX,RIDER_STANCE.frontX,t);
const targets:Record<AerialGrabId,[string,number,number]>={nose:['l',BOARD.nose-.025,0],mute:['l',railX(.70),1],indy:['r',railX(.40),1],stalefish:['r',railX(.25),-1],tail:['r',BOARD.tail+.025,0],judo:['l',railX(.75),-1],melon:['l',railX(.60),-1],method:['l',railX(.60),-1],benihana:['r',BOARD.tail+.08,1]};

test('eight real-rig aerial grabs contact the correct hand and hull region in both stances',async t=>{
 const {rig,model,board,animation,contact,grab}=await fixture();let worst=0,feetError=0;const samples=[];
 board.position.set(4,3,-2);board.rotation.set(.8,1.1,-.3);board.updateMatrixWorld(true);
 const originalBoard=board.matrixWorld.toArray();
 const point=(n:string)=>model.worldToLocal(model.getObjectByName(n)!.getWorldPosition(V()));
 for(const sign of [1,-1] as const)for(const id of ids){
  grab.restore();animation.reset();rig.root.scale.z=sign;
  animation.update({dt:.2,age:5,lean:0,compression:.25,power:0,grab:0,u:.25,yawRate:0,stanceSign:sign,aerial:{phase:'flight',time:.6,progress:.5,spin:0,impact:.5}});placeV4Stance(rig.root,model,'AirFlight',.5);contact.update('AirFlight',0,.5);
  const planted={l:point('foot_l'),r:point('foot_r')};
  grab.update(id,1,sign,'AirFlight');model.updateMatrixWorld(true);
  assert.equal(grab.activeGrab,id);assert.ok(grab.palmError!==null&&grab.palmError<.008,`${id}/${sign}: palm ${grab.palmError}`);worst=Math.max(worst,grab.palmError!);
  const [hand,x,rail]=targets[id],target=board.localToWorld(V(x,boardRocker(x)+.012,rail*sign*boardWidth((x-BOARD.tail)/BOARD.length)));
  const palm=model.getObjectByName(`hand_${hand}`)!.getWorldPosition(V()).lerp(model.getObjectByName(`middle_01_${hand}`)!.getWorldPosition(V()),.55);
  assert.ok(palm.distanceTo(target)<.008,`${id}: semantic hand/rail target`);
  for(const s of ['l','r']){
   const foot=point(`foot_${s}`),expected=planted[s as 'l'|'r'];
   if(id==='judo'&&s==='l'){assert.ok(foot.z>expected.z+.35&&foot.distanceTo(expected)>.40,'Judo front foot kicks across the toe side rather than dropping beside the nose');const knee=point('calf_l');const bend=180-T.MathUtils.radToDeg(point('thigh_l').sub(knee).angleTo(foot.clone().sub(knee)));assert.ok(bend>8&&bend<35,`Judo kick is extended with a small safe bend: ${bend}`);}
   else{feetError=Math.max(feetError,foot.distanceTo(expected));assert.ok(foot.distanceTo(expected)<.001,`${id}/${s} foot drift ${foot.distanceTo(expected)}`);}
   const knee=point(`calf_${s}`);assert.ok(knee.y>.14,`${id}/${s} reversed or buried knee`);
   const elbow=point(`lowerarm_${s}`),flex=180-T.MathUtils.radToDeg(point(`upperarm_${s}`).sub(elbow).angleTo(point(`hand_${s}`).sub(elbow)));
   assert.ok(flex<151&&flex>1,`${id}/${s} elbow flex ${flex}`);
  }
  board.updateMatrixWorld(true);assert.deepEqual(board.matrixWorld.toArray(),originalBoard,'Grab must not move physics board');
  samples.push({id,sign,palm:grab.palmError,pelvis:point('pelvis').toArray()});
 }
 t.diagnostic(JSON.stringify({worst,feetError,samples}));animation.dispose();rig.dispose();
});

test('grab fades preserve intermediate anatomy and contacts, restore clean animation, and exclude landing or ground',async t=>{
 const {rig,model,board,animation,contact,grab}=await fixture();
 let planted={l:V(),r:V()};
 let stance:1|-1=1,minKneeClearance=Infinity,maxFootError=0,samples=0;
 const frame=(id:AerialGrabId|null,amount:number,clip='AirFlight')=>{
  grab.restore();animation.update({dt:.02,age:6,lean:0,compression:.25,power:0,grab:0,u:.25,yawRate:0,stanceSign:stance,aerial:{phase:'flight',time:.6,progress:.5,spin:0,impact:.5}});placeV4Stance(rig.root,model,'AirFlight',.5);contact.update('AirFlight',0,.5);planted={l:point('foot_l'),r:point('foot_r')};grab.update(id,amount,stance,clip);model.updateMatrixWorld(true);
 };
 const point=(n:string)=>model.worldToLocal(model.getObjectByName(n)!.getWorldPosition(V()));
 const check=(id:AerialGrabId,amount:number,direction:string)=>{
  const context=`${id}/${stance}/${direction}/${amount.toFixed(3)}`;
  for(const side of ['l','r']){
   const knee=board.worldToLocal(model.getObjectByName(`calf_${side}`)!.getWorldPosition(V()));
   const clearance=knee.y-boardDeck(knee.x,knee.z);minKneeClearance=Math.min(minKneeClearance,clearance);
   assert.ok(clearance>.06,`${context}/${side}: knee intersects deck, clearance ${clearance}`);
   const foot=point(`foot_${side}`),target=planted[side as 'l'|'r'];
   if(id!=='judo'||side==='r'||amount===0){const error=foot.distanceTo(target);maxFootError=Math.max(maxFootError,error);assert.ok(Math.hypot(foot.x-target.x,foot.z-target.z)<.001&&Math.abs(foot.y-target.y)<.004,`${context}/${side}: foot drifts beyond the small rocker adjustment ${error}`);}
   else assert.ok(foot.y>=target.y-1e-5,`${context}: releasing Judo foot must remain above the deck`);
  }
  samples++;
 };
 for(const sign of [1,-1] as const){
  grab.restore();stance=sign;rig.root.scale.z=sign;animation.reset();
  for(const id of ids){
   for(let f=0;f<=30;f++){frame(id,f/30);check(id,f/30,'acquire');}
   for(let f=30;f>=0;f--){frame(id,f/30);check(id,f/30,'release');}
  }
 }
 t.diagnostic(JSON.stringify({samples,minKneeClearance,maxFootError}));
 const read=()=>[...rig.rests.values()].flatMap(r=>[...r.bone.position.toArray(),...r.bone.quaternion.toArray()]);
 frame(null,0);const clean=read();
 for(const clip of ['Trim','AirLand','TakeOff','Wipeout']){frame('judo',1,clip);assert.equal(grab.activeGrab,null);assert.ok(read().every((v,i)=>Math.abs(v-clean[i])<2e-5));}
 frame('melon',.6);const partial=read();for(let i=0;i<30;i++)frame('melon',.6);assert.ok(read().every((v,i)=>Math.abs(v-partial[i])<2e-5),'Repeated held pose must not accumulate procedural edits');
 frame(null,0);assert.ok(read().every((v,i)=>Math.abs(v-clean[i])<2e-5));animation.dispose();rig.dispose();
});

test('grab silhouettes keep supported hips, soft free elbows and mirrored visual tucks, then release cleanly',async()=>{
 const {model,rig,board,animation,contact,grab}=await fixture();
 const point=(n:string)=>model.worldToLocal(model.getObjectByName(n)!.getWorldPosition(V()));
 const held=new Map<string,T.Quaternion>();
 for(const stance of [1,-1] as const)for(const id of ids){
  grab.restore();rig.root.scale.z=stance;animation.sample('AirFlight',.5,stance);
  placeV4Stance(rig.root,model,'AirFlight',.5);contact.update('AirFlight',0,.5);
  grab.update(id,1,stance,'AirFlight');model.updateMatrixWorld(true);
  assert.ok(point('pelvis').y>=.259,'Reach solver must not collapse the hip onto the deck');
  const free=targets[id][0]==='l'?'r':'l',elbow=point(`lowerarm_${free}`);
  const flex=180-T.MathUtils.radToDeg(point(`upperarm_${free}`).sub(elbow).angleTo(point(`hand_${free}`).sub(elbow)));
  assert.ok(flex>35&&flex<100,`${id}: free elbow must remain softly bent: ${flex}`);
  for(const side of ['l','r']){
   const knee=point(`calf_${side}`),flex=180-T.MathUtils.radToDeg(point(`thigh_${side}`).sub(knee).angleTo(point(`foot_${side}`).sub(knee)));
   assert.ok(flex<141,`${id}: avoid a heel-sit knee fold: ${flex}`);
  }
  if(stance===1)held.set(id,grab.boardTweak.clone());
  else{
   const q=held.get(id)!;assert.ok(grab.boardTweak.angleTo(new T.Quaternion(-q.x,-q.y,q.z,q.w))<1e-6,`${id}: reflect visual tuck once`);
  }
  assert.ok(grab.boardTweak.angleTo(new T.Quaternion())>.3);
 }
 for(const clip of ['AirLand','AirLaunch','Trim','Wipeout']){
  grab.restore();grab.update('method',1,1,clip);
  assert.equal(grab.activeGrab,null);assert.ok(grab.boardTweak.angleTo(new T.Quaternion())<1e-6,`${clip}: no lingering board tuck`);
 }
 grab.clear();assert.ok(grab.boardTweak.angleTo(new T.Quaternion())<1e-6);
 animation.dispose();rig.dispose();
});


test('limbs retain anatomical hinge axes and the free arms stay outside the head',async()=>{
 const {model,rig,board,animation,contact,grab}=await fixture();
 const point=(n:string)=>model.worldToLocal(model.getObjectByName(n)!.getWorldPosition(V()));
 const qOf=(n:string)=>{
  model.updateWorldMatrix(true,true);
  const m=new T.Matrix4().multiplyMatrices(model.matrixWorld.clone().invert(),model.getObjectByName(n)!.matrixWorld);
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m));
 };
 for(const r of rig.rests.values()){r.bone.position.copy(r.localP);r.bone.quaternion.copy(r.localQ);}
 model.updateMatrixWorld(true);
 const rest=new Map([...rig.rests.keys()].map(n=>[n,{p:point(n),q:qOf(n)}]));
 const chains=['l','r'].flatMap(s=>[['upperarm','lowerarm','hand'],['thigh','calf','foot']].map(names=>{
  const [a,b,c]=names.map(n=>`${n}_${s}`),r=rest.get(a)!,j=rest.get(b)!,end=rest.get(c)!;
  const axis=V().crossVectors(j.p.clone().sub(r.p),end.p.clone().sub(j.p)).normalize();
  return {a,b,c,upperAxis:axis.clone().applyQuaternion(r.q.clone().invert()),lowerAxis:axis.clone().applyQuaternion(j.q.clone().invert())};
 }));
 for(const stance of [1,-1] as const)for(const id of ids){
  grab.restore();rig.root.scale.z=stance;animation.sample('AirFlight',.52,stance);
  placeV4Stance(rig.root,model,'AirFlight',.52);contact.update('AirFlight',0,.52);grab.update(id,1,stance,'AirFlight');
  for(const c of chains){
   const normal=V().crossVectors(point(c.b).sub(point(c.a)),point(c.c).sub(point(c.b))).normalize();
   for(const [name,axis] of [[c.a,c.upperAxis],[c.b,c.lowerAxis]] as const){
    const alignment=axis.clone().applyQuaternion(qOf(name)).dot(normal);
    assert.ok(alignment>.995,`${id}/${stance}/${name}: bone twists away from its hinge: ${alignment}`);
   }
  }
  const free=targets[id][0]==='l'?'r':'l';
  const chest=qOf('spine_03').multiply(rest.get('spine_03')!.q.clone().invert());
  const upper=point(`lowerarm_${free}`).sub(point(`upperarm_${free}`)).applyQuaternion(chest.invert());
  assert.ok(upper.x*(free==='l'?1:-1)>.14,`${id}: free elbow folds inward behind the head`);
  const flex=(s:string)=>180-T.MathUtils.radToDeg(point(`thigh_${s}`).sub(point(`calf_${s}`)).angleTo(point(`foot_${s}`).sub(point(`calf_${s}`))));
  if(id==='melon')assert.ok(flex('l')<85&&flex('r')>110,'Melon extends the front leg and tucks the rear leg');
  if(id==='indy'){
   assert.ok(flex('l')+25<flex('r'),'Indy loads the rear leg while pushing the nose away');
   assert.ok(flex('l')<45&&flex('r')<80,'Indy must extend out of the old two-knee squat');
   assert.ok(point('pelvis').y>.77,'The hand-reach fit must not squash the raised Indy hips back down');
  }
  if(id==='method'){
   const presented=(n:string)=>board.worldToLocal(model.getObjectByName(n)!.getWorldPosition(V())).applyQuaternion(grab.boardTweak);
   const hip=presented('pelvis');
   for(const side of ['l','r']){
    const knee=presented(`calf_${side}`),foot=presented(`foot_${side}`);
    assert.ok(knee.y<hip.y-.12,`Method/${side}: knee must drop below the hip, not rise into the armpit`);
    assert.ok(foot.y>knee.y+.15,`Method/${side}: board must pull up behind the bent knee`);
   }
  }
 }
 animation.dispose();rig.dispose();
});

test('joint orientation blends continuously through grab acquisition and release',async t=>{
 const {model,rig,animation,contact,grab}=await fixture();let maximum=0;
 const names=['thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r','upperarm_l','lowerarm_l','upperarm_r','lowerarm_r'];
 for(const stance of [1,-1] as const)for(const id of ids){
  let previous:T.Quaternion[]|null=null;rig.root.scale.z=stance;
  for(let f=0;f<=120;f++){
   grab.restore();animation.sample('AirFlight',.52,stance);placeV4Stance(rig.root,model,'AirFlight',.52);contact.update('AirFlight',0,.52);
   grab.update(id,Math.min(f,120-f)/60,stance,'AirFlight');
   const current=names.map(n=>model.getObjectByName(n)!.quaternion.clone());
   if(previous)for(let i=0;i<names.length;i++){
    const step=current[i].angleTo(previous[i]);maximum=Math.max(maximum,step);
    assert.ok(step<.12,`${id}/${stance}/${names[i]} snaps by ${T.MathUtils.radToDeg(step)} degrees at ${f}`);
   }
   previous=current;
  }
 }
 t.diagnostic(`Largest orientation step across 1,936 acquisition/release samples: ${T.MathUtils.radToDeg(maximum).toFixed(2)} degrees`);
 animation.dispose();rig.dispose();
});


test('swiveled feet keep the actual skinned soles on the deck throughout the tuck',async()=>{
 const {model,rig,board,animation,contact,grab}=await fixture();
 const soles:{mesh:T.SkinnedMesh;index:number;side:'l'|'r'}[]=[];
 model.traverse(o=>{
  if(!(o instanceof T.SkinnedMesh)||!o.geometry.attributes.skinIndex)return;
  const ix=o.geometry.attributes.skinIndex,wt=o.geometry.attributes.skinWeight;
  for(let i=0;i<ix.count;i++)for(const side of ['l','r'] as const){
   let weight=0;for(let k=0;k<4;k++)if([`foot_${side}`,`ball_${side}`].includes(o.skeleton.bones[ix.getComponent(i,k)].name))weight+=wt.getComponent(i,k);
   if(weight>.9)soles.push({mesh:o,index:i,side});
  }
 });
 for(const stance of [1,-1] as const)for(const id of ids)for(const weight of [0,.15,.5,.85,1]){
  grab.restore();rig.root.scale.z=stance;animation.sample('AirFlight',.52,stance);placeV4Stance(rig.root,model,'AirFlight',.52);contact.update('AirFlight',0,.52);grab.update(id,weight,stance,'AirFlight');
  model.updateMatrixWorld(true);model.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.update();});
  const gap={l:Infinity,r:Infinity};
  for(const {mesh,index,side} of soles){
   if(id==='judo'&&side==='l'&&weight>0)continue;
   const p=board.worldToLocal(mesh.getVertexPosition(index,V()).applyMatrix4(mesh.matrixWorld));
   gap[side]=Math.min(gap[side],p.y-boardRidingSurface(p.x,p.z));
  }
  for(const side of ['l','r'] as const)if(Number.isFinite(gap[side]))assert.ok(gap[side]>-.004&&gap[side]<.008,`${id}/${stance}/${weight}/${side}: visible sole floats or penetrates by ${gap[side]} m`);
 }
 animation.dispose();rig.dispose();
});


test('Benihana keeps the front foot planted, releases the rear leg and grips the tail',async()=>{
 const f=await fixture();const point=(n:string)=>f.model.getObjectByName(n)!.getWorldPosition(V());
 try{for(const stance of [1,-1] as const){
  f.grab.restore();f.rig.root.scale.z=stance;f.animation.sample('AirFlight',.52,stance);placeV4Stance(f.rig.root,f.model,'AirFlight',.52);f.contact.update('AirFlight',0,.52);
  const front=point('foot_l'),rear=point('foot_r');f.grab.update('benihana',1,stance,'AirFlight');
  assert.ok(point('foot_l').distanceTo(front)<.003);assert.ok(point('foot_r').distanceTo(rear)>.3);
  assert.ok(f.grab.palmError!==null&&f.grab.palmError<.008);
  f.grab.restore();assert.ok(point('foot_l').distanceTo(front)<1e-6);assert.ok(point('foot_r').distanceTo(rear)<1e-6);
 }}finally{f.animation.dispose();f.rig.dispose();}
});
