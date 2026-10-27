import * as T from 'three';
import {applySurferAppearance} from './surfer-appearance';
import {dressRiderInFit} from './skate-wear';
import {fitsDevOpen,readSkateFit} from './skate-fits';
import {boardDeck} from './surf-board';

// Animation-lab proof only. No imports from the gameplay rider or wave system.
export const POPUP_DURATION=2.4;
/** Reference-informed support/draw in .30 s, release by .39 s, then settle. */
export const TAKEOFF_DURATION=.55;
export const PADDLE_DURATION=1.2;
export const POPUP_STAGES=[
 {time:0,label:'Palms planted'}, {time:.34,label:'Press'},
 {time:.64,label:'Feet draw'}, {time:.94,label:'Pivot / plant'},
 {time:1.24,label:'Release'}, {time:1.85,label:'Ride stance'},
] as const;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const X=V(1),Y=V(0,1),Z=V(0,0,1);
const ease=(t:number)=>{t=T.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
const ramp=(t:number,a:number,b:number)=>ease((t-a)/(b-a));
function key(t:number,keys:number[][]){
 for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){
  const [a,v]=keys[i-1],[b,w]=keys[i];return T.MathUtils.lerp(v,w,ramp(t,a,b));
 }
 return keys.at(-1)![1];
}
/** Stable orthonormal frame, including poles parallel to a limb. */
export function limbFrame(direction:T.Vector3,normal:T.Vector3){
 const y=direction.clone().normalize();
 const z=normal.clone().addScaledVector(y,-normal.dot(y));
 if(z.lengthSq()<1e-8){z.copy(Math.abs(y.y)<.9?Y:Z);z.addScaledVector(y,-z.dot(y));}
 z.normalize();const x=V().crossVectors(y,z).normalize();
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
/** Analytic hinge with an explicit bend side. It never stretches bone lengths. */
export function solveHinge(start:T.Vector3,target:T.Vector3,pole:T.Vector3,a:number,b:number,maxFlexion=150){
 const axis=target.clone().sub(start);const wanted=axis.length();
 if(wanted<1e-8)axis.copy(Y);else axis.multiplyScalar(1/wanted);
 // 150 degree maximum flexion (unless told otherwise); avoid straight-chain/pole singularities.
 const minimum=Math.sqrt(a*a+b*b+2*a*b*Math.cos(maxFlexion*Math.PI/180));
 const length=T.MathUtils.clamp(wanted,minimum,a+b-.0001);
 const bend=pole.clone().addScaledVector(axis,-pole.dot(axis));
 if(bend.lengthSq()<1e-8){bend.copy(Math.abs(axis.z)<.9?Z:X);bend.addScaledVector(axis,-bend.dot(axis));}
 bend.normalize();const along=(a*a-b*b+length*length)/(2*length);
 const joint=start.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
 const end=start.clone().addScaledVector(axis,length);
 return {joint,end,normal:V().crossVectors(joint.clone().sub(start),end.clone().sub(joint)).normalize(),unreachable:Math.abs(wanted-length)};
}
export function popupPhase(t:number){
 return t<.28?'Palms support / chest presses':t<.76?'Both feet draw / front foot drags':t<1.05?'Rear foot plants / front foot pivots':t<1.38?'Hands release / low stance':'Rise into balanced riding stance';
}
export function popupTargets(t:number){
 t=T.MathUtils.clamp(t,0,POPUP_DURATION);
 const draw=ramp(t,.28,.82),pivot=ramp(t,.66,1.08),release=ramp(t,1.02,1.38);
 // Deliberately synchronized travel, with a separate orientation/plant phase.
 const feet=[V(T.MathUtils.lerp(-1.04,.20,draw),0,T.MathUtils.lerp(-.09,-.015,draw)),
  V(T.MathUtils.lerp(-1.04,-.70,draw),0,T.MathUtils.lerp(.09,.015,draw))];
 const footRotations=feet.map((foot,i)=>{
  const roll=Math.PI*ramp(t,.26,.76);
  const dir=V(-1,0,0).applyAxisAngle(Z,roll),up=V(0,-1,0).applyAxisAngle(Z,roll);
  const yaw=-(i===0?1.10:1.48)*pivot;
  dir.applyAxisAngle(Y,yaw);up.applyAxisAngle(Y,yaw);
  const right=V().crossVectors(up,dir).normalize();
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,dir));
  // Ankle-to-deck offset plus clearance while the toes are pointing downward.
  foot.y=boardDeck(foot.x,foot.z)+.085+.17*Math.max(0,-dir.y);
  return q;
 });
 const hands=[V(.14,boardDeck(.14,-.19)+.035,-.19),V(.14,boardDeck(.14,.19)+.035,.19)];
 hands[0].lerp(V(.22,.89,.30),release);hands[1].lerp(V(-.49,.84,.31),release);
 const pelvis=V(key(t,[[0,-.24],[.28,-.24],[.64,-.34],[1.08,-.25],[2.4,-.25]]),
  key(t,[[0,.22],[.28,.30],[.62,.50],[.92,.51],[1.2,.57],[1.85,.66],[2.4,.66]]),
  key(t,[[0,0],[.6,0],[1.1,-.04],[2.4,-.04]]));
 return {feet,hands,footRotations,pelvis,draw,pivot,release};
}

/** The fit the rider wears on the wave: the player's (skate-fits.ts). */
function riderFit(){
 let storage:Storage|undefined,query:URLSearchParams|undefined;try{storage=localStorage;query=new URLSearchParams(location.search);}catch{/* no browser: boardshorts */}
 return readSkateFit(storage,fitsDevOpen(query));
}
type BoneRest={bone:T.Bone;q:T.Quaternion;p:T.Vector3;localQ:T.Quaternion;localP:T.Vector3};
export function createHumanoidPopup(model:T.Group){
 const root=new T.Group();root.name='humanoid-popup-study';root.add(model);
 model.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(model);
 model.scale.multiplyScalar(1.78/(bounds.max.y-bounds.min.y));
 model.updateMatrixWorld(true);
 const rests=new Map<string,BoneRest>();
 model.traverse(o=>{if(o instanceof T.Bone)rests.set(o.name,{bone:o,q:o.getWorldQuaternion(new T.Quaternion()),p:o.getWorldPosition(V()),localQ:o.quaternion.clone(),localP:o.position.clone()});});
 const get=(name:string)=>{const r=rests.get(name);if(!r)throw new Error(`Humanoid missing required joint: ${name}`);return r;};
 for(const s of ['l','r'])for(const n of ['clavicle','upperarm','lowerarm','hand','thigh','calf','foot','ball'])get(`${n}_${s}`);
 for(const n of ['pelvis','spine_01','spine_02','spine_03','neck_01','Head'])get(n);
 const requiredChains=[['thigh_l','calf_l','foot_l'],['thigh_r','calf_r','foot_r'],['upperarm_l','lowerarm_l','hand_l'],['upperarm_r','lowerarm_r','hand_r']];
 for(const chain of requiredChains)for(let i=1;i<chain.length;i++)if(get(chain[i]).bone.parent!==get(chain[i-1]).bone)throw new Error(`Invalid humanoid hierarchy: ${chain.join(' → ')}`);
 const appearance=applySurferAppearance(model);
 const worldQ=(name:string,q:T.Quaternion)=>{
  const b=get(name).bone,pq=b.parent!.getWorldQuaternion(new T.Quaternion()).invert();
  b.quaternion.copy(pq.multiply(q)).normalize();b.updateWorldMatrix(false,true);
 };
 const orient=(name:string,delta:T.Quaternion)=>worldQ(name,delta.clone().multiply(get(name).q));
 const point=(name:string)=>get(name).bone.getWorldPosition(V());
 const bodyProne=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,0,-1),X,V(0,-1,0)));
 const bodyRide=new T.Quaternion().setFromAxisAngle(X,.13);
 const frameCache=new Map<string,T.Quaternion>();
 function aim(name:string,child:string,target:T.Vector3,normal:T.Vector3,restNormal:T.Vector3){
  const r=get(name),c=get(child),cacheKey=`${name}:${restNormal.toArray()}`;let correction=frameCache.get(cacheKey);
  if(!correction){correction=limbFrame(c.p.clone().sub(r.p),restNormal).invert().multiply(r.q);frameCache.set(cacheKey,correction);}
  worldQ(name,limbFrame(target.clone().sub(point(name)),normal).multiply(correction));
 }
 let maxReachError=0;
 type EntryPose={targets:ReturnType<typeof popupTargets>;body:T.Quaternion;chest:T.Quaternion;rise:number;paddlePhase?:number};
 function pose(t:number,entry?:EntryPose){
  for(const r of rests.values()){r.bone.quaternion.copy(r.localQ).normalize();r.bone.position.copy(r.localP);}
  root.updateMatrixWorld(true);
  const targets=entry?.targets??popupTargets(t);
  const body=entry?.body??bodyProne.clone().slerp(bodyRide,ramp(t,.30,1.22));
  const pelvis=get('pelvis').bone;
  pelvis.position.copy(pelvis.parent!.worldToLocal(targets.pelvis.clone()));
  orient('pelvis',body);
  // The torso stays over the palms while the pelvis clears the advancing feet.
  const chestPitch=key(t,[[0,.08],[.28,.23],[.64,-.50],[1.0,-.50],[2.4,-.50]]);
  const chest=entry?.chest??bodyProne.clone().premultiply(new T.Quaternion().setFromAxisAngle(Z,chestPitch)).slerp(bodyRide,ramp(t,1.00,1.65));
  for(const name of ['spine_01','spine_02','spine_03'])orient(name,chest);
  // Look along the board, not down at the deck; turn the neck after standing.
  const proneGaze=chest.clone().premultiply(new T.Quaternion().setFromAxisAngle(Z,.50));
  const rideGaze=new T.Quaternion().setFromAxisAngle(Y,.72).multiply(bodyRide);
  const head=proneGaze.slerp(rideGaze,entry?.rise??ramp(t,1.00,1.65));
  for(const name of ['neck_01','Head'])orient(name,head);
  for(let i=0;i<2;i++){
   const s=i===0?'l':'r',sign=i===0?-1:1;
   const thigh=`thigh_${s}`,calf=`calf_${s}`,foot=`foot_${s}`,ball=`ball_${s}`;
   const start=point(thigh);
   const a=get(thigh).p.distanceTo(get(calf).p),b=get(calf).p.distanceTo(get(foot).p);
   const pole=entry?V(.35,-.65,1).lerp(V(i===0?.38:-.08,.05,1),targets.pivot).normalize():V(0,-1,sign*.25).lerp(V(1,.12,sign*.30),ramp(t,.28,.64)).lerp(V(i===0?.38:-.08,.05,1),targets.pivot).normalize();
   const leg=solveHinge(start,targets.feet[i],pole,a,b);
   maxReachError=Math.max(maxReachError,leg.unreachable);
   aim(thigh,calf,leg.joint,leg.normal,X);aim(calf,foot,leg.end,leg.normal,X);
   worldQ(foot,targets.footRotations[i].clone().multiply(get(foot).q));
   // Ball/toe retains its authored local rest offset, so it follows the foot.
   get(ball).bone.quaternion.copy(get(ball).localQ);
   const upper=`upperarm_${s}`,lower=`lowerarm_${s}`,hand=`hand_${s}`;
   const shoulder=point(upper);
   // Alternating catch/pull below the rail, then low lateral recovery forward.
   // The torso stays prone; these are genuine independent arm trajectories.
   const phase=entry?.paddlePhase===undefined?undefined:entry.paddlePhase+i*Math.PI;
   if(phase!==undefined)targets.hands[i].copy(shoulder).add(V(.34*Math.cos(phase),-.22-.16*Math.sin(phase),sign*(.20-.025*Math.sin(phase))));
   // Down/back keeps the elbow below the chest throughout recovery. The
   // aft bias separates the bend pole from the deepest downward pull.
   const armPole=phase!==undefined?V(-.45,-1,sign*.25):entry?V(-.65,.22,sign*.8).lerp(V(i===0?1:-1,-.5,-.25).applyQuaternion(chest),targets.release).normalize():V(-1,.15,sign*.45).lerp(V(0,-1,.2),targets.release).normalize();
   const arm=solveHinge(shoulder,targets.hands[i],armPole,get(upper).p.distanceTo(get(lower).p),get(lower).p.distanceTo(get(hand).p));
   maxReachError=Math.max(maxReachError,arm.unreachable);
   // In the T pose, both elbows hinge about the body's vertical axis.
   const armNormal=entry&&i===0?Y.clone().negate():Y;
   aim(upper,lower,arm.joint,arm.normal,armNormal);aim(lower,hand,arm.end,arm.normal,armNormal);
   const restDir=get(`middle_01_${s}`).p.clone().sub(get(hand).p);
   const handCorrection=limbFrame(restDir,Y).invert().multiply(get(hand).q);
   const handDir=X.clone().lerp(V(.5,-.3,.8),targets.release).normalize();
   worldQ(hand,limbFrame(handDir,Y).multiply(handCorrection));
  }
  root.updateMatrixWorld(true);
 }
 function takeoffPose(time:number){
  // Feet, support release and torso rise have separately authored clocks.
  // This deliberately does not uniformly accelerate the legacy 2.4 s study.
  const t=T.MathUtils.clamp(time,0,TAKEOFF_DURATION);
  const legTime=key(t,[[0,0],[.075,.28],[.245,.82],[.30,1.08],[.55,1.08]]);
  const targets=popupTargets(legTime);
  // Direct spatial curves avoid double-easing the legacy clock into a burst
  // of foot velocity halfway through this much shorter draw.
  targets.draw=ramp(t,.075,.27);targets.pivot=ramp(t,.20,.30);
  targets.feet.forEach((foot,i)=>{
   foot.set(T.MathUtils.lerp(-1.04,i===0?.20:-.70,targets.draw),0,T.MathUtils.lerp(i===0?-.09:.09,i===0?-.015:.015,targets.draw));
   const roll=Math.PI*ramp(t,.075,.25),yaw=-(i===0?1.10:1.48)*targets.pivot;
   const dir=V(-1,0,0).applyAxisAngle(Z,roll).applyAxisAngle(Y,yaw);
   const up=V(0,-1,0).applyAxisAngle(Z,roll).applyAxisAngle(Y,yaw);
   targets.footRotations[i].setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(up,dir).normalize(),up,dir));
   foot.y=boardDeck(foot.x,foot.z)+.085+.17*Math.max(0,-dir.y);
  });
  targets.release=ramp(t,.30,.39);
  targets.hands=popupTargets(0).hands;
  targets.hands[0].lerp(V(.22,.89,.30),targets.release);
  targets.hands[1].lerp(V(-.49,.84,.31),targets.release);
  targets.pelvis.set(key(t,[[0,-.24],[.075,-.24],[.19,-.34],[.30,-.25],[.55,-.25]]),
   key(t,[[0,.22],[.075,.30],[.19,.50],[.30,.51],[.40,.66],[.55,.63]]),
   -.04*ramp(t,.16,.30));
  const body=bodyProne.clone().slerp(bodyRide,ramp(t,.08,.31));
  const pitch=key(t,[[0,.08],[.075,.23],[.19,-.50],[.30,-.50],[.55,-.50]]);
  const rise=ramp(t,.30,.44);
  const chest=bodyProne.clone().premultiply(new T.Quaternion().setFromAxisAngle(Z,pitch)).slerp(bodyRide,rise);
  // Supply the leg-pole clock separately from the body and hand clocks.
  pose(legTime,{targets,body,chest,rise});
 }
 function paddlePose(time:number){
  const phase=time/PADDLE_DURATION*Math.PI*2;
  const targets=popupTargets(0);
  targets.pelvis.set(-.24,.22,0);
  // Flexed lower legs, with a small opposite kick; no fabricated foot contact.
  targets.feet.forEach((foot,i)=>{foot.x=-.96;foot.y+=.13+.035*Math.sin(phase+i*Math.PI);});
  const body=bodyProne.clone();
  const chest=bodyProne.clone().premultiply(new T.Quaternion().setFromAxisAngle(Z,.10))
   .premultiply(new T.Quaternion().setFromAxisAngle(X,.035*Math.sin(phase)));
  pose(0,{targets,body,chest,rise:0,paddlePhase:phase});
 }
 // Bake once; runtime uses standard local quaternion tracks on the imported rig.
 const names=[...rests.keys()],times:number[]=[],values=names.map(()=>[] as number[]),positions:number[]=[];
 const samples=Math.round(POPUP_DURATION*120);
 for(let f=0;f<=samples;f++){
  const t=f/120;pose(t);times.push(t);
  names.forEach((n,i)=>values[i].push(...get(n).bone.quaternion.toArray()));
  positions.push(...get('pelvis').bone.position.toArray());
 }
 const clip=new T.AnimationClip('Surfer pop-up — contact study',POPUP_DURATION,[
  ...names.map((n,i)=>new T.QuaternionKeyframeTrack(`${n}.quaternion`,times,values[i])),
  new T.VectorKeyframeTrack('pelvis.position',times,positions),
 ]);
 if(!clip.validate())throw new Error('Invalid authored pop-up clip');
 // Bake while root is detached and identity. Playback writes only local tracks,
 // including when the caller later places the rig under a banked/moving board.
 function bakeEntry(name:string,duration:number,author:(t:number)=>void){
  const count=Math.round(duration*240),ts:number[]=[],qs=names.map(()=>[] as number[]),ps:number[]=[];
  for(let f=0;f<=count;f++){
   const t=f*duration/count;author(t);ts.push(t);
   names.forEach((n,i)=>qs[i].push(...get(n).bone.quaternion.toArray()));
   ps.push(...get('pelvis').bone.position.toArray());
  }
  const result=new T.AnimationClip(name,duration,[...names.map((n,i)=>new T.QuaternionKeyframeTrack(`${n}.quaternion`,ts,qs[i])),new T.VectorKeyframeTrack('pelvis.position',ts,ps)]);
  if(!result.validate())throw new Error(`Invalid entry clip: ${name}`);
  return result;
 }
 const legacyMaxReachError=maxReachError;
 const paddleClip=bakeEntry('Surfer alternating prone paddle',PADDLE_DURATION,paddlePose);
 const takeoffClip=bakeEntry('Surfer quick support draw plant release',TAKEOFF_DURATION,takeoffPose);
 const mixer=new T.AnimationMixer(model),action=mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();
 const paddleAction=mixer.clipAction(paddleClip),takeoffAction=mixer.clipAction(takeoffClip);
 for(const a of [paddleAction,takeoffAction]){a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;}
 const samplers=new Map([clip,paddleClip,takeoffClip].map(c=>[c,c.tracks.map(track=>({
  bone:get(track.name.split('.')[0]).bone,position:track.name.endsWith('.position'),interpolant:track instanceof T.QuaternionKeyframeTrack?new T.QuaternionLinearInterpolant(track.times,track.values,4):new T.LinearInterpolant(track.times,track.values,3),
 }))]));
 function sampleAction(selected:T.AnimationAction,t:number){
  // Explicit evaluation also rewrites identical values after a procedural pose;
  // AnimationMixer's binding cache can otherwise skip those unchanged tracks.
  for(const r of rests.values()){r.bone.position.copy(r.localP);r.bone.quaternion.copy(r.localQ).normalize();}
  for(const s of samplers.get(selected.getClip())!){
   const value=s.interpolant.evaluate(t);
   if(s.position)s.bone.position.fromArray(value);else s.bone.quaternion.fromArray(value).normalize();
  }
  root.updateWorldMatrix(true,true);
 }
 const meshes:T.SkinnedMesh[]=[];model.traverse(o=>{if(o instanceof T.SkinnedMesh){meshes.push(o);o.frustumCulled=false;}});
 const stats={bones:rests.size,triangles:meshes.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.getAttribute('position').count)/3,0),duration:clip.duration,tracks:clip.tracks.length,maxReachError:legacyMaxReachError};
 return {root,model,clip,stats,rests,paddleClip,takeoffClip,clothing:appearance&&dressRiderInFit(appearance,riderFit),
  sample(t:number){sampleAction(action,T.MathUtils.clamp(t,0,POPUP_DURATION));},
  samplePaddle(time:number){const t=Number.isFinite(time)?time:0;sampleAction(paddleAction,((t%PADDLE_DURATION)+PADDLE_DURATION)%PADDLE_DURATION);},
  sampleTakeoff(time:number){sampleAction(takeoffAction,T.MathUtils.clamp(Number.isFinite(time)?time:0,0,TAKEOFF_DURATION));},
  contacts(){return ['hand_l','hand_r','foot_l','foot_r'].map(point);},
  dispose(){mixer.stopAllAction();mixer.uncacheRoot(model);root.removeFromParent();
   const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>(),skeletons=new Set<T.Skeleton>();
   model.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}if(o instanceof T.SkinnedMesh)skeletons.add(o.skeleton);});
   materials.forEach(m=>{Object.values(m).forEach(v=>{if(v instanceof T.Texture)textures.add(v);});m.dispose();});textures.forEach(t=>t.dispose());geometries.forEach(g=>g.dispose());skeletons.forEach(s=>s.dispose());
  }};
}
