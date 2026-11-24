import * as T from 'three';
import {limbFrame,solveHinge,type createHumanoidPopup} from './humanoid-popup';
import type {TrackFrame} from './kimodo-carve-track';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const ramp=T.MathUtils.smoothstep;
/** The same gesture held fully loaded and extended through a tail blast, with
 * the recoil (knee drawn back, arms in) as the rider re-enters. */
export function blastGesture(f:{phase:string;time:number}){
 const reentry=f.phase==='reentry'?Math.min(1,f.time/.5):0;
 return {weight:1,extension:f.phase==='pivot'?Math.min(1,.5+f.time/.2*.5):1-.6*reentry,recoil:reentry};
}
/** How far the hips move toward the engaged rail at the drive (m). */
export const DRIVE_HIP_SHIFT=.22;
export function powerCarveGesture(clip:string,time:number){
 const exit=clip==='PowerCarveExit';
 return {weight:exit?1-ramp(time,.32,.72):clip==='PowerCarve'?ramp(time,.08,.36):0,
  extension:exit?1-ramp(time,0,.44):clip==='PowerCarve'?ramp(time,.24,.80):0,
  recoil:exit?ramp(time,0,.30)*(1-ramp(time,.32,.72)):0};
}

/** Original reference-informed Square gesture, in the unmirrored rider frame.
 * Load -> extend against the rail -> draw the front knee back on release.
 * Run after sampling/stance fit, before final foot IK and the display mirror.
 * Owns body articulation only: no trajectory, scoring or board rotation. */
export function createPowerCarvePose(rig:Pick<ReturnType<typeof createHumanoidPopup>,'root'|'rests'>){
 const {root,rests}=rig;
 const get=(n:string)=>{const r=rests.get(n);if(!r)throw new Error(`Missing power-carve joint ${n}`);return r;};
 const core=['pelvis','spine_01','spine_02','spine_03','neck_01','Head','clavicle_l','clavicle_r'];
 const limbs=['l','r'].map(side=>({side,thigh:get(`thigh_${side}`).bone,calf:get(`calf_${side}`).bone,foot:get(`foot_${side}`).bone,
  upper:get(`upperarm_${side}`).bone,lower:get(`lowerarm_${side}`).bone,hand:get(`hand_${side}`).bone}));
 const bones=[...core.map(n=>get(n).bone),...limbs.flatMap(l=>[l.thigh,l.calf,l.foot,l.upper,l.lower,l.hand])];
 const saved=new Map<T.Object3D,{p:T.Vector3;q:T.Quaternion}>(),frames=new Map<string,T.Quaternion>();
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 for(const {side}of limbs)for(const [a,b,normal]of [
  [`thigh_${side}`,`calf_${side}`,V(1)],[`calf_${side}`,`foot_${side}`,V(1)],
  [`upperarm_${side}`,`lowerarm_${side}`,V(0,side==='l'?-1:1)],
  [`lowerarm_${side}`,`hand_${side}`,V(0,side==='l'?-1:1)],
 ] as const)frames.set(a,limbFrame(get(b).p.clone().sub(get(a).p),normal).invert().multiply(get(a).q));
 const point=(b:T.Object3D)=>b.getWorldPosition(V()).applyMatrix4(inverse);
 const orientation=(b:T.Object3D)=>{b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);rotation.extractRotation(relative);return new T.Quaternion().setFromRotationMatrix(rotation).normalize();};
 const orient=(b:T.Object3D,q:T.Quaternion)=>{b.quaternion.copy(orientation(b.parent!).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);};
 const position=(b:T.Object3D,p:T.Vector3)=>{b.position.copy(b.parent!.worldToLocal(root.localToWorld(p.clone())));b.updateWorldMatrix(false,true);};
 const aim=(b:T.Object3D,target:T.Vector3,normal:T.Vector3)=>orient(b,limbFrame(target.clone().sub(point(b)),normal).multiply(frames.get(b.name)!));
 // Rest torso frame (shoulder line back->front, chest up) and toe direction, root space.
 const restUp=get('neck_01').p.clone().sub(get('pelvis').p).normalize();
 const restX=get('upperarm_l').p.clone().sub(get('upperarm_r').p);restX.addScaledVector(restUp,-restX.dot(restUp)).normalize();
 const restTorso=new T.Matrix4().makeBasis(restX,restUp,new T.Vector3().crossVectors(restX,restUp));
 const toeRest=rests.has('ball_l')?get('ball_l').p.clone().sub(get('foot_l').p):V(0,0,1);toeRest.y=0;
 let weight=0,extension=0,recoil=0;
 const metrics={weight:0,extension:0,recoil:0,maxFootError:0};
 function restore(){for(const [b,s]of saved){b.position.copy(s.p);b.quaternion.copy(s.q);}saved.clear();root.updateWorldMatrix(true,true);}
 function clear(){restore();weight=extension=recoil=0;Object.assign(metrics,{weight:0,extension:0,recoil:0,maxFootError:0});}
 return {restore,clear,metrics,update(dt:number,clip:string,time:number,enabled:boolean,override?:{weight:number;extension:number;recoil:number},track?:TrackFrame){
  restore();if(!enabled){clear();return metrics;}
  const wanted=override??powerCarveGesture(clip,time);
  if(dt>0&&Number.isFinite(dt)){
   const blend=1-Math.exp(-Math.min(dt,.1)/.075);
   weight+=(wanted.weight-weight)*blend;extension+=(wanted.extension-extension)*blend;recoil+=(wanted.recoil-recoil)*blend;
   if(wanted.weight===0&&weight<1e-5)weight=0;
  }
  Object.assign(metrics,{weight,extension,recoil,maxFootError:0});if(weight===0)return metrics;
  root.updateWorldMatrix(true,true);inverse.copy(root.matrixWorld).invert();
  // Gravity across the board only (its rail roll); ignoring nose/tail pitch keeps
  // both displayed stances (a mirrored board) anatomically identical.
  const worldUp=V(0,1,0).transformDirection(inverse);worldUp.x=0;if(worldUp.lengthSq()<1e-6)worldUp.set(0,1,0);worldUp.normalize();
  for(const b of bones)saved.set(b,{p:b.position.clone(),q:b.quaternion.clone()});
  const base=new Map(bones.map(b=>[b,orientation(b)]));
  const chains=limbs.map(l=>({...l,ankle:point(l.foot),knee:point(l.calf),hip:point(l.thigh),shoulder:point(l.upper),elbow:point(l.lower),wrist:point(l.hand)}));
  const hips=get('pelvis').bone;
  // Rearward pelvis extends the front leg while the rear knee stays loaded.
  // A low, centred seat returns only during recoil, not throughout the carve.
  // Low and loaded like the arcade carves: the seat sits deep, rising only a little on extension.
  // At the drive the legs extend and push the board out from under the body,
  // and the hips drop toward the engaged (lower) rail: the body is the pivot,
  // the board swings around it (the classic console surf game power turn).
  const lowRail=-Math.sign(worldUp.z||1);
  // A Kimodo body track (kimodo-carve-track.ts) is stance-relative: map its
  // x (back->front foot), y (up) and z (toes) onto this rider and its limbs.
  const front=chains.find(c=>c.side==='l')!,back=chains.find(c=>c.side==='r')!;
  const sx=front.ankle.clone().sub(back.ankle);sx.addScaledVector(worldUp,-sx.dot(worldUp)).normalize();
  const sz=new T.Vector3().crossVectors(sx,worldUp).normalize();if(sz.dot(toeRest)<0)sz.negate();
  // The take leans toward the toes; on a heelside turn (engaged rail on the
  // heel side) mirror it across the stance so the body leans into that rail.
  const toward=Math.sign(sz.z||1)===lowRail?1:-1;
  const stance=(v:number[])=>sx.clone().multiplyScalar(v[0]).addScaledVector(worldUp,v[1]).addScaledVector(sz,v[2]*toward);
  const legLength=front.hip.distanceTo(front.knee)+front.knee.distanceTo(front.ankle);
  const seat=track?front.ankle.clone().add(back.ankle).multiplyScalar(.5).addScaledVector(stance(track[0]),legLength):V(-.24-.16*extension+.20*recoil,.54+.22*extension-.08*recoil,-.08-.16*extension+.09*recoil+lowRail*DRIVE_HIP_SHIFT*extension);
  // The body always stays on the deck side: hips at least half a leg above the
  // deck (local +y), whatever the generated/gravity-referenced pose asks for.
  {const mid=front.ankle.clone().add(back.ankle).multiplyScalar(.5),lift=seat.y-mid.y,min=.5*legLength;if(lift<min)seat.y=mid.y+min;
   // ...and never further than ~0.4 leg lengths out over a rail.
   const side=seat.z-mid.z,max=.4*legLength;if(Math.abs(side)>max)seat.z=mid.z+Math.sign(side)*max;}
  position(hips,point(hips).lerp(seat,weight));
  let hipQ=new T.Quaternion().setFromEuler(new T.Euler(.08,.25+.12*extension,-.04,'YXZ'));
  let chestQ=new T.Quaternion().setFromEuler(new T.Euler(.08+.38*recoil,.58+.30*extension,.12*extension-.16*recoil,'YXZ'));
  if(track){
   // Torso: rotate the rest torso frame (chest up, shoulder line) onto the track's.
   const ty=stance(track[1]).normalize();
   // Torso within 65 deg of the deck normal: never folded flat onto or under the board.
   {const up=V(0,1,0),a=ty.angleTo(up),max=65*Math.PI/180;if(a>max){const axis=new T.Vector3().crossVectors(up,ty).normalize();if(axis.lengthSq()>1e-6)ty.copy(up).applyAxisAngle(axis,max);}}
   const tx=stance(track[2]);tx.addScaledVector(ty,-tx.dot(ty)).normalize();
   const target=new T.Matrix4().makeBasis(tx,ty,new T.Vector3().crossVectors(tx,ty));
   chestQ=new T.Quaternion().setFromRotationMatrix(target.multiply(restTorso.clone().invert()));
   hipQ=new T.Quaternion().slerp(chestQ,.45);
  }
  const pose=(n:string,q:T.Quaternion)=>orient(get(n).bone,base.get(get(n).bone)!.clone().slerp(q.clone().multiply(get(n).q),weight));
  pose('pelvis',hipQ);
  ['spine_01','spine_02','spine_03'].forEach((n,i)=>pose(n,hipQ.clone().slerp(chestQ,(i+1)/3)));
  pose('neck_01',chestQ);pose('Head',chestQ);pose('clavicle_l',chestQ);pose('clavicle_r',chestQ);
  // Fit the pelvis inside both leg reach shells; no bone scaling or ankle slide.
  for(let pass=0;pass<12;pass++){
   let error=0;
   for(const c of chains){const a=c.hip.distanceTo(c.knee),b=c.knee.distanceTo(c.ankle),d=point(c.thigh).sub(c.ankle),length=d.length();
    const limit=Math.sqrt(a*a+b*b+2*a*b*Math.cos(12*Math.PI/180));
    const delta=T.MathUtils.clamp(length,Math.sqrt(a*a+b*b+2*a*b*Math.cos(135*Math.PI/180)),limit)-length;
    if(Math.abs(delta)>1e-7){position(hips,point(hips).addScaledVector(d.normalize(),delta));error=Math.max(error,Math.abs(delta));}}
   if(error<1e-7)break;
  }
  for(const c of chains){
   const front=c.side==='l',a=c.hip.distanceTo(c.knee),b=c.knee.distanceTo(c.ankle);
   const pole=c.knee.clone().sub(c.hip).normalize().lerp(V(front?.18:.8,.12,1).normalize(),weight);
   const leg=solveHinge(point(c.thigh),c.ankle,pole,a,b);
   // Preserve the source axial roll while the leg target blends in.
   const solveAim=(bone:T.Object3D,child:T.Object3D,target:T.Vector3,normal:T.Vector3)=>{
    const from=point(child).sub(point(bone)).normalize(),to=target.clone().sub(point(bone)).normalize();
    const swung=new T.Quaternion().setFromUnitVectors(from,to).multiply(orientation(bone));
    aim(bone,target,normal);orient(bone,swung.slerp(orientation(bone),weight));
   };
   solveAim(c.thigh,c.calf,leg.joint,leg.normal);solveAim(c.calf,c.foot,leg.end,leg.normal);orient(c.foot,base.get(c.foot)!);
   metrics.maxFootError=Math.max(metrics.maxFootError,point(c.foot).distanceTo(c.ankle));
   // Open the arms on separate paths, then draw them in as the knee recovers.
   // The inside hand can skim the actual water through the existing contact pass.
   // the classic console surf game drive: the back arm goes straight up above the
   // head, the front arm reaches out to the side and down toward the water.
   const shoulder=point(c.upper),offset=front?V(.28+.06*extension,.04-.30*extension,.14+.12*extension):V(-.20+.12*extension,-.20+.68*extension,-.22+.16*extension);
   // Release/trim: the reference's wide 'W' - hands out at about shoulder height, elbows bent.
   offset.lerp(front?V(.30,-.04,.26):V(-.30,-.04,.26),recoil);
   // These read in the real world (back arm to the sky, the W at shoulder
   // height), so express them in a gravity frame, not the railed board's frame.
   const gUp=worldUp,gNose=V(1,0,0).addScaledVector(gUp,-gUp.x);if(gNose.lengthSq()<1e-6)gNose.set(0,0,1);gNose.normalize();
   const gSide=new T.Vector3().crossVectors(gNose,gUp).normalize();if(gSide.z<0)gSide.negate();
   const gravityOffset=gNose.multiplyScalar(offset.x).addScaledVector(gUp,offset.y).addScaledVector(gSide,offset.z);
   const armLength=c.shoulder.distanceTo(c.elbow)+c.elbow.distanceTo(c.wrist);
   const reachTo=track?shoulder.clone().addScaledVector(stance(front?track[3]:track[4]),armLength):shoulder.clone().add(gravityOffset.setLength(.56-.06*recoil));
   const target=c.wrist.clone().lerp(reachTo,weight);
   const lengthA=c.shoulder.distanceTo(c.elbow),lengthB=c.elbow.distanceTo(c.wrist),reach=target.clone().sub(shoulder);
   if(reach.length()>(lengthA+lengthB)*.97)target.copy(shoulder).add(reach.setLength((lengthA+lengthB)*.97));
   const armPole=c.elbow.clone().sub(c.shoulder).normalize().lerp(front?V(.2,-.5,.6):V(-.25,-.5,.6),weight);
   // Solve one common elbow plane with a continuous shoulder roll. Independent
   // upper/lower quaternion blending would twist the forearm against the elbow.
   const reachAxis=target.clone().sub(shoulder).normalize(),upperRest=get(c.upper.name);
   const armAxis=get(c.lower.name).localP.clone().normalize(),parentInverse=orientation(c.upper.parent!).invert();
   const wrap=(a:number)=>T.MathUtils.euclideanModulo(a+Math.PI,2*Math.PI)-Math.PI;
   const candidate=(angle:number)=>{
    const solution=solveHinge(shoulder,target,armPole.clone().applyAxisAngle(reachAxis,angle),lengthA,lengthB);
    const q=limbFrame(solution.joint.clone().sub(shoulder),solution.normal).multiply(frames.get(c.upper.name)!);
    const delta=upperRest.localQ.clone().normalize().invert().multiply(parentInverse.clone().multiply(q)).normalize();
    return {solution,twist:wrap(2*Math.atan2(V(delta.x,delta.y,delta.z).dot(armAxis),delta.w))};
   };
   const sourceDelta=upperRest.localQ.clone().normalize().invert().multiply(saved.get(c.upper)!.q).normalize();
   const sourceRoll=wrap(2*Math.atan2(V(sourceDelta.x,sourceDelta.y,sourceDelta.z).dot(armAxis),sourceDelta.w));
   const desired=wrap(sourceRoll+wrap((front?20:30)*Math.PI/180-sourceRoll)*weight);
   let plane=0,result=candidate(plane);
   for(let pass=0;pass<8&&Math.abs(wrap(result.twist-desired))>1e-5;pass++){
    const derivative=wrap(candidate(plane+.001).twist-result.twist)/.001;if(Math.abs(derivative)<.05)break;
    plane-=T.MathUtils.clamp(wrap(result.twist-desired)/derivative,-.6,.6);result=candidate(plane);
   }
   const arm=result.solution;
   aim(c.upper,arm.joint,arm.normal);aim(c.lower,arm.end,arm.normal);
   // Preserve the relaxed wrist relative to its forearm, including fingers.
   orient(c.hand,orientation(c.lower).multiply(base.get(c.lower)!.clone().invert().multiply(base.get(c.hand)!)));
  }
  return metrics;
 }};
}
