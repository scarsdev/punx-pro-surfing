import test from 'node:test';
import assert from 'node:assert/strict';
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
import {createSurfBacksideTurn,type BacksideTurnInput} from './surf-backside-turn';
import {createSurfTurnGaze} from './surf-turn-gaze';

const input:BacksideTurnInput={dt:1/60,enabled:true,grounded:true,stanceSign:1,bottomTurn:1,compression:.8,extension:0,grab:0};
async function fixture(){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const base=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',base),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,base)).toString('base64'));
 delete json.images;delete json.textures;json.materials=json.materials.map(()=>({}));
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 const rig=createHumanoidPopup(model),ride=createHumanoidRide(rig),overlay=createSurfBacksideTurn(rig);
 const board=new T.Group(),wave=new T.Group();wave.add(board);board.add(rig.root);
 const point=(name:string)=>rig.root.worldToLocal(model.getObjectByName(name)!.getWorldPosition(new T.Vector3()));
 const basePose=()=>ride.update({lean:.65,compression:.72,rearLoad:.62,action:{load:1,drive:0,follow:0,look:.3,side:1}});
 const snapshot=()=>[...rig.rests].map(([name,r])=>({name,p:r.bone.position.toArray(),q:r.bone.quaternion.toArray(),s:r.bone.scale.toArray()}));
 // Pelvis translation relative to the locomotion root is the seat motion,
 // not an anatomical segment. All actual bone-to-bone lengths stay fixed.
 const lengths=()=>[...rig.rests].filter(([name,r])=>name!=='pelvis'&&r.bone.parent instanceof T.Bone).map(([name,r])=>[name,point(name).distanceTo(rig.root.worldToLocal(r.bone.parent!.getWorldPosition(new T.Vector3())))] as const);
 basePose();
 return {rig,model,ride,overlay,point,basePose,snapshot,lengths,board,wave};
}

test('real rig: supported heelside crouch, distinct knees, open chest and independently led arms',async t=>{
 const f=await fixture();
 try{
  f.ride.update({lean:0,compression:.25,rearLoad:.5});const trimHip=f.point('pelvis');
  f.basePose();const before=f.snapshot(),lengths=f.lengths(),feet=['l','r'].map(s=>f.point(`foot_${s}`));
  let maxError=0;
  for(let i=0;i<120;i++)maxError=Math.max(maxError,f.overlay.update(input).maxFootError);
  const hip=f.point('pelvis'),chest=f.point('spine_03').sub(hip),head=f.point('Head');
  assert.ok(hip.y<trimHip.y-.02,`modest compression below already-flexed trim: ${hip.y} vs ${trimHip.y}`);
  assert.ok(hip.y-(feet[0].y+feet[1].y)/2>.40,'pelvis remains supported above the feet');
  const heelOffset=hip.z-(feet[0].z+feet[1].z)/2;
  assert.ok(heelOffset<-.03&&heelOffset>-.16,`hips loaded slightly toward heels, within support: ${heelOffset}`);
  assert.ok(chest.y>.20&&chest.y>Math.abs(chest.z)*1.5,'chest remains above hips rather than diving across the deck');
  assert.ok(head.y>hip.y+.40,'head above the seated torso');
  const front=f.point('hand_l'),rear=f.point('hand_r');
  assert.ok(front.y<f.point('upperarm_l').y-.35,'front hand stays low beside torso');
  assert.ok(Math.abs(front.x-f.point('upperarm_l').x)<.15,'front arm no longer reaches forward high');
  assert.ok(rear.z>f.point('upperarm_r').z+.25,'rear sweep reverses toward toe side');
  assert.ok(Math.abs(rear.x-f.point('upperarm_r').x)<.10,'rear arm extends perpendicular to board travel');
  assert.ok(rear.distanceTo(hip)>.30,'rear hand stays away from the hip');
  assert.ok(f.point('middle_01_l').y<front.y,'leading fingers point down rather than palm-up presentation');
  const flex=['l','r'].map(s=>{
   const knee=f.point(`calf_${s}`);return Math.PI-f.point(`thigh_${s}`).sub(knee).angleTo(f.point(`foot_${s}`).sub(knee));
  });
  assert.ok(flex[1]>flex[0]+.05,`rear knee compresses more without an exaggerated split: ${flex}`);
  assert.ok(Math.max(...flex)<135*Math.PI/180,'knees do not collapse to the hinge limit');
  for(const [i,s] of ['l','r'].entries())assert.ok(f.point(`foot_${s}`).distanceTo(feet[i])<1e-5);
  f.lengths().forEach(([name,length],i)=>assert.ok(Math.abs(length-lengths[i][1])<2e-6,`${name} length changed`));
  assert.ok(maxError<1e-5,`ankle error ${maxError}`);
  f.overlay.restore();assert.deepEqual(f.snapshot(),before,'restore returns every touched transform exactly');
  t.diagnostic(`120 real-rig frames; max ankle error ${maxError}m; knee flexion ${flex.map(T.MathUtils.radToDeg)} degrees`);
 }finally{f.rig.dispose();}
});

test('backside elbows hinge without axial counter-twist through load and release',async t=>{
 const f=await fixture();let maxTwist=0,worst='',held='';
 try{
  for(let i=0;i<180;i++){
   f.overlay.update({...input,bottomTurn:i<120?1:0,extension:i<90?0:1});
   for(const side of ['l','r']){
    const rest=f.rig.rests.get(`lowerarm_${side}`)!,axis=f.rig.rests.get(`hand_${side}`)!.localP.clone().normalize();
    const delta=rest.localQ.clone().normalize().invert().multiply(rest.bone.quaternion).normalize();
    const angle=2*Math.atan2(new T.Vector3(delta.x,delta.y,delta.z).dot(axis),delta.w);
    const twist=Math.abs(T.MathUtils.radToDeg(T.MathUtils.euclideanModulo(angle+Math.PI,2*Math.PI)-Math.PI));
    if(twist>maxTwist){maxTwist=twist;worst=`frame ${i}/${side}/weight ${f.overlay.metrics.weight}`;}
    if(i===80)held+=`${side}:${twist} `;
   }
  }
  t.diagnostic(`maximum bind-relative forearm twist ${maxTwist} degrees (${worst}); held ${held}`);
  assert.ok(maxTwist<8,'forearms must not counter-twist as the elbow bends');
 }finally{f.rig.dispose();}
});

test('backside elbows flex in the anatomical direction, not a reversed hinge with zero twist',async t=>{
 const f=await fixture();let minFlex=Infinity,maxFlex=-Infinity;
 try{
  for(let i=0;i<180;i++){
   f.overlay.update({...input,bottomTurn:i<120?1:0,extension:i<90?0:1});
   for(const side of ['l','r']){
    const upper=f.rig.rests.get(`upperarm_${side}`)!,lower=f.rig.rests.get(`lowerarm_${side}`)!,hand=f.rig.rests.get(`hand_${side}`)!;
    const axis=lower.p.clone().sub(upper.p).cross(hand.p.clone().sub(lower.p)).normalize().applyQuaternion(lower.q.clone().invert());
    const delta=lower.localQ.clone().normalize().invert().multiply(lower.bone.quaternion).normalize();
    const a=2*Math.atan2(new T.Vector3(delta.x,delta.y,delta.z).dot(axis),delta.w);
    const flex=T.MathUtils.radToDeg(T.MathUtils.euclideanModulo(a+Math.PI,2*Math.PI)-Math.PI);
    minFlex=Math.min(minFlex,flex);maxFlex=Math.max(maxFlex,flex);
   }
  }
  t.diagnostic(`signed elbow flexion ${minFlex} to ${maxFlex} degrees`);
  assert.ok(minFlex>=-5&&maxFlex<=145,'elbows bend toward the biceps, never backward');
 }finally{f.rig.dispose();}
});

test('frontside and backside gaze leads up to a lip target on mirrored, banked waves; only head/neck change',async t=>{
 const f=await fixture(),gaze=createSurfTurnGaze(f.rig,f.wave),target=new T.Vector3(2,2.4,-3);
 let worstAlignment=1;
 try{for(const mirror of [1,-1])for(const sign of [1,-1] as const){
  gaze.clear();f.overlay.clear();f.wave.scale.x=mirror;f.wave.rotation.set(.1,.4,-.1);f.wave.position.set(5,2,-4);
  f.rig.root.scale.z=sign;f.board.rotation.set(sign===1?-.8:.6,0,0);f.basePose();
  for(let i=0;i<60;i++)f.overlay.update({...input,stanceSign:sign,boardBank:sign===1?-.8:.6});
  const before=f.snapshot();let previous=f.rig.rests.get('Head')!.bone.quaternion.clone();
  for(let i=0;i<60;i++){
   gaze.update(1/60,1,target);
   const current=f.rig.rests.get('Head')!.bone.quaternion;
   assert.ok(previous.angleTo(current)<.35,'gaze turns smoothly, without snapping');previous=current.clone();
  }
  const head=f.rig.rests.get('Head')!,relative=f.rig.root.matrixWorld.clone().invert().multiply(head.bone.matrixWorld);
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(relative)).multiply(head.q.clone().invert());
  const forward=new T.Vector3(0,0,1).applyQuaternion(q).transformDirection(f.rig.root.matrixWorld).transformDirection(f.wave.matrixWorld.clone().invert());
  const origin=f.wave.worldToLocal(head.bone.getWorldPosition(new T.Vector3()));
  const alignment=forward.dot(target.clone().sub(origin).normalize());worstAlignment=Math.min(worstAlignment,alignment);
  assert.ok(alignment>.90,`lip alignment ${alignment}, sign ${sign}`);assert.ok(forward.y>.05,'gaze rises toward the lip');
  const after=f.snapshot();for(let i=0;i<before.length;i++)if(!['Head','neck_01'].includes(before[i].name))assert.deepEqual(after[i],before[i]);
  const paused=f.snapshot();gaze.update(0,0,target);assert.deepEqual(f.snapshot(),paused);
  gaze.update(1/60,1,target,false);assert.equal(gaze.weight,0);assert.deepEqual(f.snapshot(),before);
 }}finally{gaze.clear();f.rig.dispose();}
 t.diagnostic(`minimum lip-target alignment ${worstAlignment}`);
});

test('both waves and stances: backside is identical in anatomy space; frontside is untouched',async()=>{
 const f=await fixture();let reference:number[]|undefined;
 try{for(const handedness of [1,-1])for(const stance of ['natural','goofy'] as const){
  f.overlay.clear();f.wave.scale.x=handedness;f.wave.position.set(13,4,-7);f.wave.rotation.set(.2,.6,-.1);
  f.board.rotation.set(.35,-.5,.1);const sign=surferStanceSign(stance,handedness);f.rig.root.scale.z=sign;
  f.basePose();const before=f.snapshot(),feet=['l','r'].map(s=>f.point(`foot_${s}`));
  for(let i=0;i<90;i++)f.overlay.update({...input,stanceSign:sign});
  if(sign===-1){assert.equal(f.overlay.metrics.weight,0);assert.deepEqual(f.snapshot(),before);}
  else{
   assert.ok(f.overlay.metrics.weight>.99);
   const p=['pelvis','hand_l','hand_r'].flatMap(n=>f.point(n).toArray());if(reference)p.forEach((n,i)=>assert.ok(Math.abs(n-reference![i])<1e-6));else reference=p;
   ['l','r'].forEach((s,i)=>assert.ok(f.point(`foot_${s}`).distanceTo(feet[i])<1e-5));
  }
 }}finally{f.rig.dispose();}
});

test('envelopes lead shoulder/head before seat before trailing hand, freeze at dt0, release and clear',async()=>{
 const f=await fixture();
 try{
  const base=f.snapshot();f.overlay.update(input);
  assert.ok(f.overlay.metrics.lead>f.overlay.metrics.weight&&f.overlay.metrics.weight>f.overlay.metrics.trail);
  for(let i=0;i<80;i++)f.overlay.update(input);
  const held=f.snapshot(),metrics={...f.overlay.metrics},hip=f.point('pelvis');
  f.overlay.restore();f.overlay.update({...input,dt:0,bottomTurn:0,compression:0,extension:1,boardBank:1.2});
  assert.deepEqual(f.snapshot(),held,'paused render restores then reapplies the identical pose');
  assert.deepEqual(f.overlay.metrics,metrics);
  for(let i=0;i<30;i++)f.overlay.update({...input,extension:1});
  assert.ok(f.point('pelvis').y>hip.y+.06,'drive extension rises out of the seat');
  let previous=f.point('hand_r');
  for(let i=0;i<260;i++){
   f.overlay.update({...input,bottomTurn:0,extension:1});
   const hand=f.point('hand_r');assert.ok(hand.distanceTo(previous)<.09,'no release snap');previous=hand;
   if(i===5)assert.ok(f.overlay.metrics.lead>=f.overlay.metrics.weight,'chest direction persists while hips extend');
  }
  assert.equal(f.overlay.metrics.weight,0);assert.deepEqual(f.snapshot(),base);
  f.overlay.update(input);f.overlay.clear();assert.deepEqual(f.snapshot(),base);
  assert.equal(f.overlay.metrics.lead,0);f.overlay.update({...input,dt:0});assert.deepEqual(f.snapshot(),base);
 }finally{f.rig.dispose();}
});

test('grab, entry, paddle, air, wipeout and disable restore immediately without touching their base pose',async()=>{
 const f=await fixture();
 try{for(const gate of [
  {grab:.01},{grounded:false},{enabled:false},{stanceSign:-1 as const},
  ...['Paddle','PaddleToStand','PopUp','TakeOff','AirLaunch','AirFlight','AirLand','Wipeout'].map(clip=>({clip})),
 ]){
  f.overlay.clear();f.basePose();const before=f.snapshot();
  for(let i=0;i<30;i++)f.overlay.update(input);
  f.overlay.update({...input,...gate});assert.deepEqual(f.snapshot(),before);assert.equal(f.overlay.metrics.weight,0);
 }}finally{f.rig.dispose();}
});

test('V4 source bank routing remains intact; overlay preserves final ankle contact through blends',async t=>{
 const f=await fixture();
 const bin=readFileSync(new URL('../public/assets/surfer-v4/surfer-study.glb',import.meta.url)),size=bin.readUInt32LE(12);
 const json=JSON.parse(bin.subarray(20,20+size).toString());json.buffers[0].uri='data:application/octet-stream;base64,'+bin.subarray(28+size).toString('base64');
 delete json.images;delete json.textures;json.materials=json.materials.map(()=>({}));
 const clips=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).animations;
 const animation=createV4Animation(f.model,clips),contact=createV4FootContact(f.model,f.board);
 let maxError=0;
 try{for(const lean of [.7,-.7]){
  f.overlay.clear();animation.reset();
  for(let i=0;i<90;i++){
   f.overlay.restore();
   animation.update({dt:1/60,age:i/60,lean,compression:.8,power:0,grab:0,u:.18,yawRate:.4,stanceSign:1,
    flow:{bank:-lean*.6,releasing:false,extension:0,push:.5}});
   placeV4Stance(f.rig.root,f.model,animation.clipName,animation.poseTime);
   contact.update(animation.clipName,0,animation.poseTime);
   const planted=['l','r'].map(s=>f.point(`foot_${s}`));
   const tilt=animation.boardTilt.clone(),rootTransform=f.rig.root.matrix.clone();
   f.overlay.update({...input,clip:animation.clipName,boardBank:new T.Euler().setFromQuaternion(tilt,'YXZ').x});contact.update(animation.clipName,0,animation.poseTime);
   for(const [index,s] of ['l','r'].entries()){
    const actual=f.board.worldToLocal(f.model.getObjectByName(`foot_${s}`)!.getWorldPosition(new T.Vector3()));
    maxError=Math.max(maxError,Math.abs(actual.x-(s==='l'?RIDER_STANCE.frontX:RIDER_STANCE.rearX)),f.point(`foot_${s}`).distanceTo(planted[index]));
   }
   assert.ok(tilt.equals(animation.boardTilt));assert.ok(rootTransform.equals(f.rig.root.matrix));
  }
 }
 assert.ok(maxError<1e-5,`final contact error ${maxError}`);
 t.diagnostic(`180 V4 blend samples; max final ankle error ${maxError}m`);
 }finally{f.overlay.clear();animation.dispose();f.rig.dispose();}
});

test('V4 review sequence: loaded backside is supported over the rails and rises into release',async t=>{
 const f=await fixture();
 const bin=readFileSync(new URL('../public/assets/surfer-v4/surfer-study.glb',import.meta.url)),size=bin.readUInt32LE(12);
 const json=JSON.parse(bin.subarray(20,20+size).toString());json.buffers[0].uri='data:application/octet-stream;base64,'+bin.subarray(28+size).toString('base64');
 delete json.images;delete json.textures;json.materials=json.materials.map(()=>({}));
 const animation=createV4Animation(f.model,(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).animations);
 const contact=createV4FootContact(f.model,f.board);
 const samples:{time:number;height:number;heelOffset:number;kneeRise:number;bank:number}[]=[];
 const arms:{time:number;side:string;offset:number[];flex:number;twist:number}[]=[];
 let maxArmStep=0,maxShoulderStep=0,worstStep='';
 const previousHands=new Map<string,T.Vector3>(),previousShoulders=new Map<string,T.Quaternion>();
 try{
  for(let i=0;i<=384;i++){
   const time=i/120,weight=Math.sin(Math.PI*T.MathUtils.clamp((time-.2)/2.7,0,1)),extension=Math.max(0,Math.sin((time-1.6)*2));
   f.overlay.restore();
   animation.update({dt:1/120,age:time,lean:.65*weight,compression:.25+.6*weight,power:0,grab:0,u:.16,yawRate:.4,stanceSign:1,flow:{bank:.55*weight,releasing:time>1.6,extension,push:0}});
   placeV4Stance(f.rig.root,f.model,animation.clipName,animation.poseTime);contact.update(animation.clipName,0,animation.poseTime);
   const bank=new T.Euler().setFromQuaternion(animation.boardTilt,'YXZ').x;
   f.overlay.update({...input,dt:1/120,bottomTurn:weight,compression:.25+.6*weight,extension,clip:animation.clipName,boardBank:bank});contact.update(animation.clipName,0,animation.poseTime);
   for(const side of ['l','r']){
    const hand=f.point(`hand_${side}`),q=f.rig.rests.get(`upperarm_${side}`)!.bone.quaternion;
    if(previousHands.has(side)){
     const step=hand.distanceTo(previousHands.get(side)!);if(step>maxArmStep){maxArmStep=step;worstStep=`${time}/${side}`;}
     maxShoulderStep=Math.max(maxShoulderStep,T.MathUtils.radToDeg(q.angleTo(previousShoulders.get(side)!)));
    }
    previousHands.set(side,hand);previousShoulders.set(side,q.clone());
   }
   if([112,174,264].includes(i))for(const side of ['l','r']){
    const shoulder=f.point(`upperarm_${side}`),elbow=f.point(`lowerarm_${side}`),hand=f.point(`hand_${side}`);
    const rest=f.rig.rests.get(`upperarm_${side}`)!,axis=f.rig.rests.get(`lowerarm_${side}`)!.localP.clone().normalize();
    const delta=rest.localQ.clone().normalize().invert().multiply(rest.bone.quaternion).normalize();
    const a=2*Math.atan2(new T.Vector3(delta.x,delta.y,delta.z).dot(axis),delta.w);
    arms.push({time,side,offset:hand.clone().sub(shoulder).applyAxisAngle(new T.Vector3(1,0,0),bank).toArray(),
     flex:180-T.MathUtils.radToDeg(shoulder.sub(elbow).angleTo(hand.sub(elbow))),
     twist:T.MathUtils.radToDeg(T.MathUtils.euclideanModulo(a+Math.PI,2*Math.PI)-Math.PI)});
   }
   if([120,174,264].includes(i)){
    const feet=['l','r'].map(s=>f.point(`foot_${s}`)),support=feet[0].clone().lerp(feet[1],.5),hip=f.point('pelvis');
    samples.push({time,height:hip.y-support.y,heelOffset:hip.z-support.z,kneeRise:Math.min(...['l','r'].map((s,k)=>f.point(`calf_${s}`).y-feet[k].y)),bank});
   }
  }
  t.diagnostic(JSON.stringify(samples));
  t.diagnostic(JSON.stringify(arms));
  t.diagnostic(`max arm step ${maxArmStep}m at ${worstStep}; shoulder step ${maxShoulderStep}deg at 120Hz`);
  assert.ok(maxArmStep<.06,'no hand pop through load or release');
  assert.ok(maxShoulderStep<30,'no shoulder-plane flip through load or release');
  for(const a of arms.filter(a=>a.time<2)){
   assert.ok(Math.abs(a.twist)<65,`${a.time}/${a.side} shoulder must not twist inside out: ${a.twist}`);
   if(a.side==='l'){
    assert.ok(a.offset[1]<-.43,`front arm hangs below shoulder: ${a.offset}`);
    assert.ok(a.flex<45,`front elbow is relaxed, not held in a right angle: ${a.flex}`);
   }else{
    assert.ok(a.offset[2]>.43&&Math.abs(a.offset[0])<.10,`rear arm reaches perpendicular to board travel: ${a.offset}`);
    assert.ok(a.flex<55,`rear elbow softly extended: ${a.flex}`);
   }
  }
  const loaded=arms.filter(a=>a.time===1.45),exit=arms.filter(a=>a.time===2.2);
  const frontLift=exit[0].offset[1]-loaded[0].offset[1],rearDrop=loaded[1].offset[1]-exit[1].offset[1];
  assert.ok(frontLift>.06&&frontLift<.18,`front hand lifts a little on exit, not overhead: ${frontLift}`);
  assert.ok(rearDrop>.25,`rear arm lowers as the surfer extends: ${rearDrop}`);
  assert.ok(Math.abs(exit[1].offset[0])<.10,'lowering rear arm stays out across the rail, not noseward');
  for(const a of exit){
   assert.ok(a.flex<55,'exit keeps a soft elbow, not a folded forearm');
   assert.ok(Math.abs(a.twist)<65,'exit preserves anatomical shoulder roll');
  }
  for(const s of samples.slice(0,2)){
   assert.ok(s.height>=.40,`loaded hips above the shins, not a low chair: ${s.height}`);
   assert.ok(s.heelOffset>=-.16,`hips stay supported near the heel rail, not behind it: ${s.heelOffset}`);
   assert.ok(s.kneeRise>=.16,`both shins rise into the crouch: ${s.kneeRise}`);
  }
  assert.ok(samples[2].height>samples[1].height+.06,'hips extend into the release');
 }finally{f.overlay.clear();animation.dispose();f.rig.dispose();}
});
