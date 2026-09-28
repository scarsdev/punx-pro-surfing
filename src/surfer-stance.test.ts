import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {selectionStanceSign,surferFacing,surferStanceSign,stanceRideInput,type SurferStance} from './surfer-stance';
import {createHumanoidPopup,popupTargets} from './humanoid-popup';
import {createHumanoidRide,type HumanoidRideInput} from './humanoid-ride';
import {createSelectPose} from './player-select-pose';
import {sampleReferenceTurn} from './reference-turn';
import {BOARD,boardRocker,boardWidth} from './surf-board';
import {createLiveSurfMotion,stepLiveSurfMotion} from './live-surf-motion';

test('live front-hand lead and rear-hand follow-through remain anatomical in either stance',()=>{
 const action={load:0,drive:0,follow:0,look:0,side:0};
 for(const sign of [-1,1] as const){
  const s=createLiveSurfMotion();
  const input={lean:0,compression:.25,speed:10,yawRate:0,power:0,grab:0,stanceSign:sign,action};
  for(let i=0;i<480;i++)stepLiveSurfMotion(s,input,1/120);
  const before=structuredClone(s.pose.hands);
  // A yaw-only onset isolates arm response from changing rail/load targets.
  stepLiveSurfMotion(s,{...input,yawRate:1},1/120);
  const pose=stanceRideInput({...input,rearLoad:.5,reference:s.pose},sign).reference!;
  assert.deepEqual(pose.hands,s.pose.hands,'Stance must not exchange already filtered arm channels');
  const front=Math.abs(pose.hands[0][1]-before[0][1]);
  const rear=Math.abs(pose.hands[1][1]-before[1][1]);
  assert.ok(front>rear*3,`${sign}: leading ${front}, trailing ${rear}`);
  assert.ok(front>0&&rear>0);
 }
});

test('Natural right and Goofy left are frontside; the opposite combinations are backside',()=>{
 for(const [stance,hand,facing,sign] of [['natural',-1,'Frontside',-1],['natural',1,'Backside',1],['goofy',-1,'Backside',1],['goofy',1,'Frontside',-1]] as const){
  assert.equal(surferFacing(stance,hand),facing);assert.equal(surferStanceSign(stance,hand),sign);
 }
});

test('selection pose keeps full anatomy mirrored across neutral resamples',async t=>{
 assert.equal(selectionStanceSign('natural'),1);
 assert.equal(selectionStanceSign('goofy'),-1);
 const rig=await fixture(),display=new T.Group();display.name='selection stance regression';display.add(rig.model);
 const pose=createSelectPose(rig.model),names=[...pose.rests.keys()];
 const links=[['pelvis','spine_01'],['spine_01','spine_02'],['spine_02','spine_03'],['upperarm_l','lowerarm_l'],['lowerarm_l','hand_l'],['upperarm_r','lowerarm_r'],['lowerarm_r','hand_r'],['thigh_l','calf_l'],['calf_l','foot_l'],['thigh_r','calf_r'],['calf_r','foot_r']];
 const capture=()=>new Map(names.map(name=>[name,pose.rests.get(name)!.bone.getWorldPosition(new T.Vector3())]));
 const assertFinite=(points:Map<string,T.Vector3>)=>points.forEach((point,name)=>point.toArray().forEach(value=>assert.ok(Number.isFinite(value),`${name}: non-finite selection pose`)));
 try{
  for(const time of [0,.31,.77,1.46,2.1]){
   // The world-space solver sees a neutral parent; the completed hierarchy is
   // then mirrored as a single display transform for the goofy frame.
   display.scale.z=1;pose.sample(time,2,.2);display.updateWorldMatrix(true,true);
   const natural=capture();assertFinite(natural);
   display.scale.z=selectionStanceSign('goofy');display.updateWorldMatrix(true,true);
   const mirrored=capture();assertFinite(mirrored);
   const pelvisNatural=natural.get('pelvis')!,pelvisMirrored=mirrored.get('pelvis')!;
   for(const name of names){
    const n=natural.get(name)!.clone().sub(pelvisNatural),m=mirrored.get(name)!.clone().sub(pelvisMirrored);
    assert.ok(Math.abs(m.x-n.x)<1e-5&&Math.abs(m.y-n.y)<1e-5&&Math.abs(m.z+n.z)<1e-5,`${name}: goofy mirror must preserve relative anatomy`);
   }
   for(const [a,b] of links){
    const naturalLength=natural.get(a)!.distanceTo(natural.get(b)!);
    const mirroredLength=mirrored.get(a)!.distanceTo(mirrored.get(b)!);
    assert.ok(Math.abs(mirroredLength-naturalLength)<1e-5,`${a}/${b}: mirror changed segment length`);
   }
   // The next frame must re-enter the same neutral solver frame after display
   // mirroring; this is the regression that previously baked reflected rests.
   display.scale.z=1;pose.sample(time+.016,2,.25);display.updateWorldMatrix(true,true);assertFinite(capture());
  }
  t.diagnostic(`sampled ${names.length} bones at five times with next-frame resampling`);
 }finally{display.remove(rig.model);rig.dispose();}
});

function close(a:unknown,b:unknown){
 if(typeof a==='number'&&typeof b==='number'){assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-12);return;}
 if(a&&b&&typeof a==='object'&&typeof b==='object'){
  for(const key of Object.keys(b))close((a as Record<string,unknown>)[key],(b as Record<string,unknown>)[key]);return;
 }assert.equal(a,b);
}
test('stance input reflection is finite, nonmutating and an involution including reference poses',()=>{
 for(const kind of ['normal','power','grab'] as const)for(const side of [-1,1]){
  const input:HumanoidRideInput={lean:side*.7,compression:.85,rearLoad:.72,power:.8,grab:.9,grabRail:side,yawRate:.3,balanceRoll:-.4,gravityUp:[.2,.9,.3],action:{load:.8,drive:.2,follow:.4,look:.6,side},reference:sampleReferenceTurn(kind,.7,side)};
  const original=structuredClone(input);
  for(const sign of [-1,1] as const){const once=stanceRideInput(input,sign);close(stanceRideInput(once,sign),input);}
  assert.deepEqual(input,original);
 }
 const neutral={lean:0,compression:.25,rearLoad:.5};
 const transformed=stanceRideInput(neutral,-1);close(stanceRideInput(transformed,-1),neutral);
 for(const n of [transformed.lean,transformed.yawRate,transformed.balanceRoll])assert.ok(Number.isFinite(n));
});

async function fixture(){
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`);
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class {constructor(public type:string){}}});
 return createHumanoidPopup((await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene);
}

test('actual stance rig preserves reflected ankles and the same physical rear-hand rail on both wave handers',async t=>{
 const rig=await fixture(),ride=createHumanoidRide(rig),wave=new T.Group(),board=new T.Group();wave.add(board);board.add(rig.root);
 board.position.set(2,.4,-1);board.rotation.set(.25,-.3,.4);
 let maxFoot=0,maxPalm=0;
 try{
  for(const stance of ['natural','goofy'] as SurferStance[])for(const handedness of [-1,1])for(const rail of [-1,1]){
   const sign=surferStanceSign(stance,handedness);wave.scale.x=handedness;rig.root.scale.z=sign;wave.updateWorldMatrix(true,true);
   ride.update(stanceRideInput({lean:rail*.7,compression:.85,rearLoad:.72,grab:1,grabRail:rail,balanceRoll:.2},sign));
   const point=(name:string)=>board.worldToLocal(rig.rests.get(name)!.bone.getWorldPosition(new T.Vector3()));
   for(const [i,side] of ['l','r'].entries()){
    const expected=popupTargets(1.85).feet[i].clone();expected.z*=sign;
    const error=point(`foot_${side}`).distanceTo(expected);maxFoot=Math.max(maxFoot,error);
    assert.ok(error<.003,`${stance}/${handedness}: planted foot ${side} error ${error}`);
   }
   const palm=point('hand_r').lerp(point('middle_01_r'),.55);
   const expected=new T.Vector3(-.45,boardRocker(-.45)+.012,rail*boardWidth((-.45-BOARD.tail)/BOARD.length));
   const error=palm.distanceTo(expected);maxPalm=Math.max(maxPalm,error);
   assert.ok(error<.012,`${stance}/${handedness}/rail ${rail}: physical rear palm error ${error}`);
   assert.equal(Math.sign(palm.z),rail,'Reflection must not swap the requested physical rail');
  }
  t.diagnostic(JSON.stringify({maxFoot,maxPalm}));
 }finally{rig.dispose();}
});

test('UI initializes the right-hand world and camera together and publishes stance before pose update',()=>{
 const source=readFileSync(new URL('./main.ts',import.meta.url),'utf8');
 assert.match(source,/let handedness=-1/);assert.match(source,/let stance:SurferStance=surferProfile\(careerSurfer\)\.stance/);
 assert.match(source,/waveWorld\.scale\.x=handedness/);assert.match(source,/value="-1" selected>Right hander/);
 assert.match(source,/camera\.position\.set\(p\[0\]\*handedness/);
 assert.match(source,/orbit\.target\.set\(p\[3\]\*handedness/);
 const update=source.slice(source.indexOf('function updateSurfer(){'));
 assert.ok(update.indexOf('surferLab.stance=stance')<update.indexOf('surferLab.update('));
 assert.ok(update.indexOf('surferLab.handedness=handedness')<update.indexOf('surferLab.update('));
 assert.match(source,/surferFacing\(stance,handedness\)/);assert.match(source,/Applies to the imported rider only/);
});
