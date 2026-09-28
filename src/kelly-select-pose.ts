import * as T from 'three';
import {limbFrame,solveHinge} from './humanoid-popup';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=V(0,1),X=V(1);
/** An in-place ready stance. Feet are IK anchors; the chest, gaze and arms
 * have separate curves rather than translating a portrait or a whole rig. */
export function createKellySelectPose(model:T.Group){
 model.updateMatrixWorld(true);
 const rests=new Map<string,{bone:T.Bone;p:T.Vector3;q:T.Quaternion;localP:T.Vector3;localQ:T.Quaternion}>();
 model.traverse(o=>{if(o instanceof T.Bone)rests.set(o.name,{bone:o,p:o.getWorldPosition(V()),q:o.getWorldQuaternion(new T.Quaternion()),localP:o.position.clone(),localQ:o.quaternion.clone()});});
 const get=(n:string)=>{const r=rests.get(n);if(!r)throw new Error(`Selection rig is missing ${n}`);return r;};
 const point=(n:string)=>get(n).bone.getWorldPosition(V());
 const worldQ=(n:string,q:T.Quaternion)=>{const b=get(n).bone;b.quaternion.copy(b.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);};
 const orient=(n:string,x:number,y:number,z:number)=>worldQ(n,new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ')).multiply(get(n).q));
 const frames=new Map<string,T.Quaternion>();
 for(const side of ['l','r'])for(const chain of [['upperarm','lowerarm','hand'],['thigh','calf','foot']]){
  const [a,b,c]=chain.map(n=>`${n}_${side}`),d0=get(b).p.clone().sub(get(a).p),d1=get(c).p.clone().sub(get(b).p),normal=V().crossVectors(d0,d1).normalize();
  frames.set(a,limbFrame(d0,normal).invert().multiply(get(a).q));frames.set(b,limbFrame(d1,normal).invert().multiply(get(b).q));
 }

 function aim(n:string,child:string,target:T.Vector3,normal:T.Vector3,restNormal:T.Vector3){
  let correction=frames.get(n);if(!correction){correction=limbFrame(get(child).p.clone().sub(get(n).p),restNormal).invert().multiply(get(n).q);frames.set(n,correction);}
  worldQ(n,limbFrame(target.clone().sub(point(n)),normal).multiply(correction));
 }
 const feet=['l','r'].map((side,i)=>get(`foot_${side}`).p.clone().setX(i===0?.17:-.17).add(V(0,0,i===0?.22:-.22)));
 const pelvisRest=get('pelvis').p.clone();
 let reachError=0;
 function sample(time:number,variant=0,confirm=0,depth=0){
  for(const r of rests.values()){r.bone.position.copy(r.localP);r.bone.quaternion.copy(r.localQ);}
  model.updateWorldMatrix(true,true);reachError=0;
  const phase=time*(1.8+(variant%3)*.12),sway=Math.sin(phase),breath=Math.sin(time*2.2),pulse=(1-Math.cos(phase*2))*.5;
  // A brief, readable salute on confirmation, then cut to the VS intro.
  const salute=Math.sin(Math.min(1,confirm)*Math.PI*.5);
  const pelvis=get('pelvis').bone;
  pelvis.position.copy(pelvis.parent!.worldToLocal(pelvisRest.clone().add(V(sway*.022,-.08-pulse*.012-depth*.31,.012-depth*.08))));
  orient('pelvis',.02,.10+sway*.038,-sway*.025);
  orient('spine_01',.035,.03+sway*.04,-sway*.018);
  orient('spine_02',.045,.07+sway*.065,-sway*.02);
  orient('spine_03',.065+depth*.18,.22+sway*.065,-sway*.016);
  orient('neck_01',-.015,.03+sway*.02,.018*breath);
  orient('Head',-.025-salute*.08,-.02+.035*Math.sin(time*1.1),.025*breath);
  for(const [i,side] of ['l','r'].entries()){
   const thigh=`thigh_${side}`,calf=`calf_${side}`,foot=`foot_${side}`;
   const leg=solveHinge(point(thigh),feet[i],V(i===0?.15:-.15,.03,1),get(thigh).p.distanceTo(get(calf).p),get(calf).p.distanceTo(get(foot).p));
   aim(thigh,calf,leg.joint,leg.normal,X);aim(calf,foot,leg.end,leg.normal,X);worldQ(foot,get(foot).q);
   reachError=Math.max(reachError,leg.unreachable);
   const upper=`upperarm_${side}`,lower=`lowerarm_${side}`,hand=`hand_${side}`,sign=i===0?1:-1;
   const guard=(variant%3)*.018;
   const wrist=i===0?V(.25+sway*.02,1.17+breath*.013+guard+salute*.18-depth*.13,.26-salute*.07+depth*.12):V(-.25+sway*.022,1.02+Math.sin(phase+.8)*.017+guard-depth*.10,.29+depth*.12);
   const arm=solveHinge(point(upper),wrist,V(sign*.8,-1,.12),get(upper).p.distanceTo(get(lower).p),get(lower).p.distanceTo(get(hand).p));
   aim(upper,lower,arm.joint,arm.normal,Y);aim(lower,hand,arm.end,arm.normal,Y);reachError=Math.max(reachError,arm.unreachable);
   // Preserve the native wrist roll, then make the palm follow its forearm.
   // An absolute world-space palm target produced a sharp wrist kink.
   const restForward=get(`middle_01_${side}`).p.clone().sub(get(hand).p).normalize();
   const across=get(`index_01_${side}`).p.clone().sub(get(`pinky_01_${side}`).p).normalize();
   const palmar=restForward.clone().cross(across).normalize().multiplyScalar(sign);
   const inherited=get(hand).bone.getWorldQuaternion(new T.Quaternion());
   const delta=inherited.clone().multiply(get(hand).q.clone().invert());
   const currentForward=restForward.clone().applyQuaternion(delta);
   const forearm=point(hand).sub(point(lower)).normalize();
   const forward=currentForward.clone().lerp(forearm,.88).normalize();
   const aligned=new T.Quaternion().setFromUnitVectors(currentForward,forward).multiply(inherited);
   const palmNow=palmar.clone().applyQuaternion(aligned.clone().multiply(get(hand).q.clone().invert()));
   const wantedPalm=V(-sign,-.35,.08).addScaledVector(forward,-V(-sign,-.35,.08).dot(forward)).normalize();
   const roll=T.MathUtils.clamp(Math.atan2(forward.dot(palmNow.clone().cross(wantedPalm)),palmNow.dot(wantedPalm)),-.3,.3);
   worldQ(hand,new T.Quaternion().setFromAxisAngle(forward,roll).multiply(aligned));
   // The asset already has relaxed, curved fingers. Add only a small staggered
   // closure around each anatomical hinge, not a world-up-derived curl.
   for(const [f,finger] of ['index','middle','ring','pinky'].entries())for(const [j,joint] of ['01','02','03'].entries()){
    const r=get(`${finger}_${joint}_${side}`);
    const fingerForward=Y.clone().applyQuaternion(r.q);
    const axis=fingerForward.clone().cross(palmar).normalize().applyQuaternion(r.q.clone().invert());
    const flex=[.07,.12,.08][j]*[.50,.75,1,1.08][f]*(1+.12*breath);
    r.bone.quaternion.copy(r.localQ).multiply(new T.Quaternion().setFromAxisAngle(axis,flex));
   }
   // Let the thumb oppose the fingers instead of leaving it flared upright.
   for(const [j,joint] of ['01','02','03'].entries()){
    const r=get(`thumb_${joint}_${side}`),direction=Y.clone().applyQuaternion(r.q);
    const towardIndex=get(`index_02_${side}`).p.clone().sub(r.p).normalize();
    const axis=direction.clone().cross(towardIndex).normalize().applyQuaternion(r.q.clone().invert());
    r.bone.quaternion.copy(r.localQ).multiply(new T.Quaternion().setFromAxisAngle(axis,[.14,.10,.06][j]));
   }
  }
  model.updateWorldMatrix(true,true);
 }
 return {sample,get reachError(){return reachError;},get feet(){return feet.map(p=>p.clone());},rests};
}
