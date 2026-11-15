import * as T from 'three';
import {createHumanoidPopup,limbFrame,solveHinge} from './humanoid-popup';
import {BOARD,RIDER_STANCE,boardWidth,boardRocker,boardRidingSurface,framePadded} from './surf-board';
import type {AerialGrabId} from './surf-aerial-grabs';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=V(0,1),clamp=T.MathUtils.clamp;
type Side='l'|'r';
export type AirGrabPoseId=AerialGrabId|'madonna'|'sean-penn'|'andrecht'|'cannonball'|'truckdriver'|'rocket'|'air-reverse';
type Pose={hand:Side;x:number;rail:-1|0|1;hip:T.Vector3;hips:T.Euler;chest:T.Euler;free:T.Vector3;footYaw?:[number,number];tweak:T.Euler;knees:[T.Vector3,T.Vector3];double?:boolean;secondX?:number;secondRail?:-1|0|1;kick?:Side;kickDirection?:T.Vector3;feetTogether?:boolean};
const e=(x:number,y=0,z=0)=>new T.Euler(x,y,z,'YXZ');
// Toe/heel are semantic model sides; only the board-space target is reflected.
// Front/rear hand roles do not change with stance or wave direction.
// Grip side and tuck direction are independent: Stalefish/Melon reach behind
// the knee with the deck in front; Method pulls the deck up behind the hips.
const railX=(t:number)=>T.MathUtils.lerp(RIDER_STANCE.rearX,RIDER_STANCE.frontX,t);
const POSES:Record<AirGrabPoseId,Pose>={
 nose:{hand:'l',x:BOARD.nose-.025,rail:0,hip:V(.08,.52,-.18),hips:e(.12,.08,-.55),chest:e(.22,.12,-1.08),free:V(-.43,.05,-.08),tweak:e(0,0,.52),knees:[V(.35,.55,.8),V(-.2,.15,1)]},
 mute:{hand:'l',x:railX(.70),rail:1,hip:V(-.18,.51,-.43),hips:e(.78,.18,-.30),chest:e(1.20,.30,-.60),free:V(-.38,.18,-.10),tweak:e(-.55,0,.18),knees:[V(.4,.3,1),V(.15,.6,1)]},
 // Let the legs extend while the rear shoulder reaches the toe rail. Merely
 // lifting the pelvis with the old torso makes reach fitting squash it again.
 indy:{footYaw:[.65,0],hand:'r',x:railX(.40),rail:1,hip:V(-.30,.85,-.50),hips:e(2.00,-.12,-.10),chest:e(2.10,-.12,-.65),free:V(.39,.18,-.07),tweak:e(-.90,0,-.18),knees:[V(.25,.08,1),V(-.15,.25,1)]},
 stalefish:{footYaw:[.45,.55],hand:'r',x:railX(.25),rail:-1,hip:V(-.28,.50,-.45),hips:e(.65,-.18,.20),chest:e(1.05,-.35,.48),free:V(.42,-.10,-.15),tweak:e(-.72,0,-.18),knees:[V(.25,.08,1),V(.30,.1,1)]},
 tail:{hand:'r',x:BOARD.tail+.025,rail:0,hip:V(-.40,.52,-.08),hips:e(.10,-.10,.46),chest:e(.25,-.18,1.12),free:V(.43,.06,-.08),tweak:e(0,0,-.52),knees:[V(.3,.1,1),V(-.5,.4,.75)]},
 judo:{hand:'l',x:railX(.75),rail:-1,hip:V(-.15,.50,-.43),hips:e(.60,.12,-.20),chest:e(.90,.20,-.65),free:V(-.30,-.30,-.14),tweak:e(-.55,0,.08),knees:[V(.15,.05,1),V(-.12,.05,1)],kickDirection:V(.6,-.15,1)},
 melon:{footYaw:[.85,0],hand:'l',x:railX(.60),rail:-1,hip:V(-.52,.40,-.43),hips:e(.85,.12,-.20),chest:e(1.10,.20,-.65),free:V(-.40,.16,.02),tweak:e(-.55,0,.12),knees:[V(.28,.05,1),V(.10,.1,1)]},
 // Method (user, Oct 2026: "can we improve method air"): the board kicked tail-up behind him as well as rolled up into
 // the front hand, the chest held a little short of the roll so the back arches over it, the free arm out for balance
 // rather than resting against his head. (The knees stay where they were: drawn higher they rise into the armpit.)
 method:{hand:'l',x:railX(.60),rail:-1,hip:V(-.16,.36,.17),hips:e(-.80,.12,-.10),chest:e(-1.02,.22,-.25),free:V(-.42,.16,.10),tweak:e(1.25,-.08,-.30),knees:[V(.10,.1,1),V(-.10,.1,1)]},
 benihana:{hand:'r',x:BOARD.tail+.08,rail:1,hip:V(-.35,.58,-.21),hips:e(.55,-.18,.38),chest:e(.85,-.35,.80),free:V(.47,-.10,-.22),tweak:e(-.30,0,-.24),knees:[V(.4,.2,1),V(-.3,.6,.8)],kick:'r',kickDirection:V(-.45,-.85,-.25)},
 madonna:{hand:'l',x:railX(.64),rail:-1,hip:V(-.18,.50,-.36),hips:e(.60,.18,-.25),chest:e(.92,.30,-.65),free:V(-.45,.18,.03),tweak:e(-.45,0,.22),knees:[V(.2,.1,1),V(-.1,.1,1)],kick:'l',kickDirection:V(.45,-.6,-.75)},
 'sean-penn':{hand:'l',x:railX(.58),rail:-1,hip:V(-.2,.53,-.35),hips:e(.8,-.18,0),chest:e(1.05,-.35,-.3),free:V(-.38,.25,.10),tweak:e(-.40,0,-.16),knees:[V(.2,.1,1),V(-.1,.1,1)],kick:'l',kickDirection:V(-.60,.10,-1)},
 andrecht:{hand:'r',x:railX(.3),rail:-1,hip:V(-.25,.42,-.08),hips:e(-.95,-.2,.18),chest:e(-1.35,-.4,.3),free:V(.45,.10,.20),tweak:e(0),knees:[V(.05,.2,1),V(-.05,.25,1)]},
 // (The back hand behind the back foot, toward the tail, not between the feet; a ball, not a beetle: the back rounded
 // over knees drawn up under the chest, where a flat back pitched over spread knees read as a beetle. QA, Oct 2026.)
 cannonball:{hand:'l',x:BOARD.nose-.68,rail:1,hip:V(-.2,.28,-.1),hips:e(.85,.03,0),chest:e(1.65,.05,-.3),free:V(),tweak:e(0,0,.2),knees:[V(-.05,.55,.85),V(.05,.55,.85)],double:true,secondX:BOARD.tail+.14,secondRail:1},
 truckdriver:{hand:'r',x:railX(.52),rail:1,hip:V(-.25,.56,-.40),hips:e(1.05,0,-.12),chest:e(1.35,0,-.25),free:V(),tweak:e(-.35),knees:[V(.25,.3,1),V(-.15,.3,1)],double:true,secondX:railX(.52),secondRail:-1},
 // The air reverse (the user's references, Oct 2026: Dane Reynolds, John John Florence, Filipe Toledo): tucked deep,
 // the rear hand on the toe rail between the feet as in an indy, the front arm up and out ahead, leading the spin
 // (free is in the chest's frame: folded this far forward, (.24,-.01,-.45) is up and out toward the nose).
 'air-reverse':{hand:'r',x:railX(.42),rail:1,hip:V(-.40,.46,-.44),hips:e(1.30,-.12,-.12),chest:e(1.65,-.12,-.40),free:V(.24,-.01,-.45),tweak:e(-.62,0,-.18),knees:[V(.25,.08,1),V(-.15,.25,1)]},
 rocket:{hand:'l',x:BOARD.nose-.08,rail:1,hip:V(.14,.51,-.18),hips:e(.4,.08,-1.2),chest:e(.65,.12,-1.5),free:V(),tweak:e(0,0,1.1),knees:[V(.3,.4,.8),V(-.2,.4,1)],double:true,secondX:BOARD.nose-.08,secondRail:-1,feetTogether:true},

};
// Separate from the one-handed Indy: Dane's reference brings both rails into
// a compact tuck before inversion. This is an original fitted pose, not mocap.
const RODEO:Pose={...POSES.indy,hip:V(-.42,.40,-.42),hips:e(1.15,-.12,-.12),chest:e(1.50,-.12,-.35),free:V(.37,.22,-.06),tweak:e(-.68,0,-.18)};

/** Aerial contact layer. Exposes a visual board tuck; never changes physics pose.
 * Each frame starts from the clean mixer/contact result and ends with leg repair.
 * Judo alone deliberately lifts the front foot; its weight also returns that foot. */
export function createV4AirGrab(rig:ReturnType<typeof createHumanoidPopup>,board:T.Object3D){
 const model=rig.model,bones=[...rig.rests.values()].map(r=>r.bone);
 const base=bones.map(b=>({p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
 const inv=new T.Matrix4(),matrix=new T.Matrix4(),rotation=new T.Matrix4();
 const bone=(name:string)=>{const b=model.getObjectByName(name);if(!b)throw Error(`Aerial grab rig missing ${name}`);return b;};
 const refresh=()=>{model.updateWorldMatrix(true,true);inv.copy(model.matrixWorld).invert();};
 const point=(b:T.Object3D)=>b.getWorldPosition(V()).applyMatrix4(inv);
 const qOf=(b:T.Object3D)=>{b.updateWorldMatrix(true,false);matrix.multiplyMatrices(inv,b.matrixWorld);rotation.extractRotation(matrix);return new T.Quaternion().setFromRotationMatrix(rotation).normalize();};
 const setQ=(b:T.Object3D,q:T.Quaternion)=>{b.quaternion.copy(qOf(b.parent!).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);};
 const snapshot=()=>bones.forEach((b,i)=>{base[i].p.copy(b.position);base[i].q.copy(b.quaternion);base[i].s.copy(b.scale);});
 snapshot();for(const r of rig.rests.values()){r.bone.position.copy(r.localP);r.bone.quaternion.copy(r.localQ);}refresh();
 const rest=new Map(bones.map(b=>[b.name,{p:point(b),q:qOf(b),local:b.quaternion.clone()}]));
 bones.forEach((b,i)=>{b.position.copy(base[i].p);b.quaternion.copy(base[i].q);});refresh();
 const orient=(name:string,q:T.Quaternion)=>setQ(bone(name),q.clone().multiply(rest.get(name)!.q));
 const move=(b:T.Object3D,p:T.Vector3)=>{b.position.copy(b.parent!.worldToLocal(model.localToWorld(p.clone())));b.updateWorldMatrix(false,true);};
 const aim=(b:T.Object3D,child:T.Object3D,target:T.Vector3)=>{const p=point(b);setQ(b,new T.Quaternion().setFromUnitVectors(point(child).sub(p).normalize(),target.clone().sub(p).normalize()).multiply(qOf(b)));};
 const hands=Object.fromEntries((['l','r'] as const).map(s=>{
  const r=rest.get(`hand_${s}`)!,f=rest.get(`middle_01_${s}`)!,up=rest.get(`upperarm_${s}`)!,lo=rest.get(`lowerarm_${s}`)!;
  return [s,{palm:f.p.clone().sub(r.p).multiplyScalar(.55).applyQuaternion(r.q.clone().invert()),frame:limbFrame(f.p.clone().sub(r.p),Y).invert().multiply(r.q),lengths:[up.p.distanceTo(lo.p),lo.p.distanceTo(r.p)]}];
 }));
 // A direction alone leaves the bone's axial roll unconstrained. Calibrate
 // both segments to the anatomical rest hinge, then carry the same hinge
 // normal through the solve; this keeps elbows and kneecaps facing the bend.
 const chains=Object.fromEntries((['l','r'] as const).flatMap(s=>[
  [`arm_${s}`,['upperarm','lowerarm','hand']], [`leg_${s}`,['thigh','calf','foot']],
 ].map(([key,parts])=>{
  const [a,b,c]=(parts as string[]).map(n=>rest.get(`${n}_${s}`)!);
  const d0=b.p.clone().sub(a.p),d1=c.p.clone().sub(b.p),normal=V().crossVectors(d0,d1).normalize();
  return [key,{lengths:[d0.length(),d1.length()],corrections:[limbFrame(d0,normal).invert().multiply(a.q),limbFrame(d1,normal).invert().multiply(b.q)]}];
 })));
 const legLengths={l:chains.leg_l.lengths,r:chains.leg_r.lengths};
 // Cache sole vertices in each ankle's frame. A nosebone can swivel the foot
 // toward the nose, but the resulting sole must still meet the curved deck.
 const soles:{l:T.Vector3[];r:T.Vector3[]}={l:[],r:[]};
 model.traverse(o=>{
  if(!(o instanceof T.SkinnedMesh)||!o.geometry.attributes.skinIndex)return;
  o.skeleton.update();const indices=o.geometry.attributes.skinIndex,weights=o.geometry.attributes.skinWeight;
  for(const side of ['l','r'] as const){
   const inverseFoot=bone(`foot_${side}`).matrixWorld.clone().invert();
   for(let i=0;i<indices.count;i++){
    let w=0;for(let k=0;k<4;k++)if([`foot_${side}`,`ball_${side}`].includes(o.skeleton.bones[indices.getComponent(i,k)].name))w+=weights.getComponent(i,k);
    if(w>.8)soles[side].push(o.getVertexPosition(i,V()).applyMatrix4(o.matrixWorld).applyMatrix4(inverseFoot));
   }
  }
 });
 const soleOffset=V();
 function fitSwivel(side:Side,q:T.Quaternion,target:T.Vector3){
  const foot=bone(`foot_${side}`),before=qOf(foot);setQ(foot,q);
  const m=new T.Matrix4().multiplyMatrices(board.matrixWorld.clone().invert(),foot.matrixWorld);
  const ankle=V().setFromMatrixPosition(m),deckTarget=board.worldToLocal(model.localToWorld(target.clone()));
  let support=-Infinity;
  for(const p of soles[side]){
   const offset=soleOffset.copy(p).applyMatrix4(m).sub(ankle);
   support=Math.max(support,boardRidingSurface(deckTarget.x+offset.x,deckTarget.z+offset.z,framePadded(board))-offset.y);
  }
  if(Number.isFinite(support)){
   deckTarget.y=support+.001;target.copy(board.localToWorld(deckTarget).applyMatrix4(inv));
  }
  setQ(foot,before);
 }

 function hinge(key:string,up:T.Object3D,lo:T.Object3D,end:T.Object3D,target:T.Vector3,pole:T.Vector3,rollWeight=1){
  const chain=chains[key],start=point(up),h=solveHinge(start,target,pole,chain.lengths[0],chain.lengths[1]);
  const rotate=(b:T.Object3D,child:T.Object3D,t:T.Vector3,correction:T.Quaternion)=>{
   const origin=point(b),dir=t.clone().sub(origin).normalize();
   const anatomical=limbFrame(dir,h.normal).multiply(correction);
   if(rollWeight<1){
    const swing=new T.Quaternion().setFromUnitVectors(point(child).sub(origin).normalize(),dir).multiply(qOf(b));
    anatomical.copy(swing.slerp(anatomical,rollWeight));
   }
   setQ(b,anatomical);
  };
  rotate(up,lo,h.joint,chain.corrections[0]);rotate(lo,end,h.end,chain.corrections[1]);
 }
 function arm(s:Side,target:T.Vector3,pole:T.Vector3,q?:T.Quaternion){
  const up=bone(`upperarm_${s}`),lo=bone(`lowerarm_${s}`),hand=bone(`hand_${s}`);
  hinge(`arm_${s}`,up,lo,hand,target,pole);
  setQ(hand,q??qOf(lo).multiply(rest.get(`lowerarm_${s}`)!.q.clone().invert()).multiply(rest.get(`hand_${s}`)!.q));
 }
 function leg(s:Side,target:T.Vector3,q:T.Quaternion,pole:T.Vector3,weight:number){
  const up=bone(`thigh_${s}`),lo=bone(`calf_${s}`),foot=bone(`foot_${s}`);
  hinge(`leg_${s}`,up,lo,foot,target,pole,weight);setQ(foot,q);
 }
 const boardTweak=new T.Quaternion();
 let saved=false,palmError:number|null=null,activeGrab:AirGrabPoseId|null=null;
 return {
  restore(){if(saved)bones.forEach((b,i)=>{b.position.copy(base[i].p);b.quaternion.copy(base[i].q);b.scale.copy(base[i].s);});saved=false;},
  clear(){boardTweak.identity();saved=false;palmError=null;activeGrab=null;},
  update(id:AirGrabPoseId|null,amount:number,stance:1|-1,clip:string,doubleRail=false){
   snapshot();saved=true;palmError=null;activeGrab=null;boardTweak.identity();
   if(!id||!Number.isFinite(amount)||amount<=.001||clip!=='AirFlight')return;
   const p=doubleRail&&id==='indy'?RODEO:POSES[id];if(!p)return;
   doubleRail ||= !!p.double;
   activeGrab=id;const weight=T.MathUtils.smoothstep(clamp(amount,0,1),0,1),s=p.hand,free:Side=s==='l'?'r':'l';
   // Reflect rotations about the board's longitudinal/vertical axes for goofy.
   boardTweak.slerp(new T.Quaternion().setFromEuler(e(p.tweak.x*stance,p.tweak.y*stance,p.tweak.z)),weight);
   refresh();const footQ={l:qOf(bone('foot_l')),r:qOf(bone('foot_r'))};
   const footTargets={l:point(bone('foot_l')),r:point(bone('foot_r'))};
   const originalFeet={l:footTargets.l.clone(),r:footTargets.r.clone()};
   for(const [i,side] of (['l','r'] as const).entries())if(p.footYaw?.[i]){
    footQ[side].premultiply(new T.Quaternion().setFromAxisAngle(Y,p.footYaw[i]*weight));
    fitSwivel(side,footQ[side],footTargets[side]);
   }
   if(p.feetTogether){
    for(const side of ['l','r'] as const){
     const at=board.worldToLocal(model.localToWorld(footTargets[side].clone()));
     at.x=BOARD.tail+.25;at.z=(side==='l'?-.09:.09)*stance;at.y=boardRidingSurface(at.x,at.z,framePadded(board))+.075;
     footTargets[side].copy(board.localToWorld(at).applyMatrix4(inv));
     fitSwivel(side,footQ[side],footTargets[side]);
    }
   }
   const kneePoles={l:point(bone('calf_l')).sub(point(bone('thigh_l'))).normalize(),r:point(bone('calf_r')).sub(point(bone('thigh_r'))).normalize()};
   move(bone('pelvis'),p.hip);
   const hips=new T.Quaternion().setFromEuler(p.hips),chest=new T.Quaternion().setFromEuler(p.chest);
   orient('pelvis',hips);['spine_01','spine_02','spine_03'].forEach((n,i)=>orient(n,hips.clone().slerp(chest,(i+1)/3)));
   // Keep the gaze forward after the board tuck, rather than tipping the face
   // back into the knees with the deck's presentation rotation.
   const gaze=chest.clone().rotateTowards(new T.Quaternion().setFromEuler(e(-p.tweak.x,.78,-p.tweak.z*.7)),T.MathUtils.degToRad(42));
   orient('neck_01',chest.clone().slerp(gaze,.60));orient('Head',gaze);
   for(const side of ['l','r'])for(const part of ['clavicle','upperarm','lowerarm','hand'])orient(`${part}_${side}`,chest);
   const rail=p.rail*stance,boardOut=p.rail?V(0,0,rail):V(p.x>0?1:-1,0,0);
   const boardTarget=V(p.x,boardRocker(p.x)+.012,rail*boardWidth((p.x-BOARD.tail)/BOARD.length));
   const target=board.localToWorld(boardTarget.clone()).applyMatrix4(inv);
   const out=board.localToWorld(boardTarget.clone().add(boardOut)).applyMatrix4(inv).sub(target).normalize();
   const gripQ=limbFrame(out.clone().multiplyScalar(.72).addScaledVector(Y,-.70),out.clone().multiplyScalar(.70).addScaledVector(Y,.72)).multiply(hands[s].frame);
   const wrist=target.clone().sub(hands[s].palm.clone().applyQuaternion(gripQ));
   const secondX=p.secondX??railX(.64),secondRail=(p.secondRail??-1)*stance;
   const secondBoardTarget=V(secondX,boardRocker(secondX)+.012,secondRail*boardWidth((secondX-BOARD.tail)/BOARD.length));
   const secondTarget=board.localToWorld(secondBoardTarget.clone()).applyMatrix4(inv);
   const secondOut=board.localToWorld(secondBoardTarget.clone().add(secondRail?V(0,0,secondRail):V(secondX>0?1:-1,0,0))).applyMatrix4(inv).sub(secondTarget).normalize();
   const secondQ=limbFrame(secondOut.clone().multiplyScalar(.72).addScaledVector(Y,-.70),secondOut.clone().multiplyScalar(.70).addScaledVector(Y,.72)).multiply(hands[free].frame);
   const secondWrist=secondTarget.clone().sub(hands[free].palm.clone().applyQuaternion(secondQ));
   const pole=V(s==='l'?.45:-.50,.18,0).addScaledVector(out,.42);
   if(id==='stalefish')pole.x=-.85; // Route the rear elbow outside the rear leg.
   // Fit the hip to all three contacts together. Moving it only toward the
   // grabbing wrist used to collapse a knee (or drive the hip into the deck).
   const hip=point(bone('pelvis'));
   const shoulderOffset=point(bone(`upperarm_${s}`)).sub(hip);
   const armCentre=wrist.clone().sub(shoulderOffset);
   const secondCentre=secondWrist.clone().sub(point(bone(`upperarm_${free}`)).sub(hip));
   const footCentres={l:footTargets.l.clone().sub(point(bone('thigh_l')).sub(hip)),r:footTargets.r.clone().sub(point(bone('thigh_r')).sub(hip))};
   const delta=V();
   const limit=(centre:T.Vector3,min:number,max:number)=>{
    delta.copy(hip).sub(centre);const distance=delta.length(),bounded=clamp(distance,min,max);
    if(Math.abs(distance-bounded)>1e-7)hip.copy(centre).addScaledVector(delta,bounded/Math.max(distance,1e-7));
   };
   for(let i=0;i<32;i++){
    limit(armCentre,0,(hands[s].lengths[0]+hands[s].lengths[1])*.985);
    if(doubleRail)limit(secondCentre,0,(hands[free].lengths[0]+hands[free].lengths[1])*.985);
    for(const side of ['l','r'] as const){
     if((id==='judo'&&side==='l')||p.kick===side)continue;
     const [a,b]=legLengths[side];
     limit(footCentres[side],Math.sqrt(a*a+b*b+2*a*b*Math.cos(135*Math.PI/180)),(a+b)*.985);
    }
    hip.y=Math.max(.26,hip.y);
   }
   move(bone('pelvis'),hip);
   arm(s,wrist,pole,gripQ);
   const shoulder=point(bone(`upperarm_${free}`));
   const freeReach=p.free.clone().applyQuaternion(chest);
   // The free elbow stays outward and slightly forward in the chest frame,
   // never folding behind the head when the trunk tilts toward nose or tail.
   if(doubleRail)arm(free,secondWrist,V(.25,.1,-.7),secondQ);
   else arm(free,shoulder.clone().add(freeReach),V(free==='l'?1:-1,-.55,.45).applyQuaternion(chest));
   for(const gripping of doubleRail?[s,free]:[s])for(const finger of ['index','middle','ring','pinky'])for(let i=1;i<=3;i++){
    const n=`${finger}_0${i}_${gripping}`,r=rest.get(n);if(!r)continue;
    const axis=Y.clone().applyQuaternion(r.q).cross(V(0,-1,0)).normalize().applyQuaternion(r.q.clone().invert());
    bone(n).quaternion.copy(r.local).multiply(new T.Quaternion().setFromAxisAngle(axis,T.MathUtils.degToRad([44,66,46][i-1])));
   }
   const grips:[Side,T.Vector3,T.Vector3,number][]=[[s,boardTarget,boardOut,p.rail]];
   if(doubleRail)grips.push([free,secondBoardTarget,secondRail?V(0,0,secondRail):V(secondX>0?1:-1,0,0),p.secondRail??-p.rail]);
   for(const [side,railPoint,outward,railSide] of grips){
    for(let i=1;i<=3;i++){const n=`thumb_0${i}_${side}`;bone(n).quaternion.copy(rest.get(n)!.local);}refresh();
    const thumb=bone(`thumb_01_${side}`),mid=bone(`thumb_02_${side}`),end=bone(`thumb_03_${side}`);
    const tangent=V().crossVectors(Y,outward).normalize();
    const thumbTarget=board.localToWorld(railPoint.clone().addScaledVector(outward,-.03).addScaledVector(tangent,.025).add(V(0,.024,0))).applyMatrix4(inv);
    const thumbPose=solveHinge(point(thumb),thumbTarget,V(.3,.8,-railSide*.2),point(thumb).distanceTo(point(mid)),point(mid).distanceTo(point(end)));
    aim(thumb,mid,thumbPose.joint);aim(mid,end,thumbPose.end);
   }
   bones.forEach((b,i)=>{b.position.lerpVectors(base[i].p,b.position,weight);b.quaternion.slerpQuaternions(base[i].q,b.quaternion.clone(),weight).normalize();});refresh();
   // Foot repair follows the torso blend, so planted grabs never slide. Judo
   // eases the front leg out and back using the same contact envelope as its hand.
   if(p.feetTogether)for(const side of ['l','r'] as const)footTargets[side].lerpVectors(originalFeet[side],footTargets[side].clone(),weight);
   if(id==='judo'||p.kick){
    const side=p.kick??'l',reach=(legLengths[side][0]+legLengths[side][1])*.97;
    const kick=point(bone(`thigh_${side}`)).add((p.kickDirection??V(.60,.02,1)).clone().normalize().multiplyScalar(reach));
    footTargets[side].lerp(kick,weight);
   }
   for(const [i,side] of (['l','r'] as const).entries()){
    const posePole=['indy','stalefish','melon','method'].includes(id)
     ? footTargets[side].clone().add(V(side==='l'?.05:-.05,id==='method'?.06:.25,.32)).sub(point(bone(`thigh_${side}`))).normalize()
     : p.knees[i].clone().normalize();
    leg(side,footTargets[side],footQ[side],kneePoles[side].lerp(posePole,weight),weight);
   }
   if(weight>.999){
    arm(s,wrist,pole,gripQ);if(doubleRail)arm(free,secondWrist,V(.25,.1,-.7),secondQ);
    refresh();palmError=point(bone(`hand_${s}`)).lerp(point(bone(`middle_01_${s}`)),.55).distanceTo(target)*Math.abs(model.scale.x);
    if(doubleRail)palmError=Math.max(palmError,point(bone(`hand_${free}`)).lerp(point(bone(`middle_01_${free}`)),.55).distanceTo(secondTarget)*Math.abs(model.scale.x));
   }
  },
  get boardTweak(){return boardTweak;},
  get palmError(){return palmError;},get activeGrab(){return activeGrab;},
 };
}
