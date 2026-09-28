import * as T from 'three';
import {limbFrame,solveHinge} from './humanoid-popup';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=V(0,1),X=V(1);
/** An in-place ready stance. Feet are IK anchors; the chest, gaze and arms
 * have separate curves rather than translating a portrait or a whole rig. */
export function createSelectPose(model:T.Group){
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
 function sample(time:number,variant=0,confirm=0){
  for(const r of rests.values()){r.bone.position.copy(r.localP);r.bone.quaternion.copy(r.localQ);}
  model.updateWorldMatrix(true,true);reachError=0;
  const phase=time*(3.5+(variant%3)*.22),sway=Math.sin(phase),breath=Math.sin(time*2.2),pulse=(1-Math.cos(phase*2))*.5;
  // A brief, readable salute on confirmation, then cut to the VS intro.
  const salute=Math.sin(Math.min(1,confirm)*Math.PI*.5);
  const pelvis=get('pelvis').bone;
  pelvis.position.copy(pelvis.parent!.worldToLocal(pelvisRest.clone().add(V(sway*.035,-.16-pulse*.025,.012))));
  orient('pelvis',.02,.10+sway*.038,-sway*.025);
  orient('spine_01',.035,.03+sway*.04,-sway*.018);
  orient('spine_02',.045,.07+sway*.065,-sway*.02);
  orient('spine_03',.075,.28+sway*.10,-sway*.025);
  orient('neck_01',-.015,.03+sway*.02,.018*breath);
  orient('Head',-.025-salute*.08,-.02+.035*Math.sin(time*1.1),.025*breath);
  for(const [i,side] of ['l','r'].entries()){
   const thigh=`thigh_${side}`,calf=`calf_${side}`,foot=`foot_${side}`;
   const leg=solveHinge(point(thigh),feet[i],V(i===0?.15:-.15,.03,1),get(thigh).p.distanceTo(get(calf).p),get(calf).p.distanceTo(get(foot).p));
   aim(thigh,calf,leg.joint,leg.normal,X);aim(calf,foot,leg.end,leg.normal,X);worldQ(foot,get(foot).q);
   reachError=Math.max(reachError,leg.unreachable);
   const upper=`upperarm_${side}`,lower=`lowerarm_${side}`,hand=`hand_${side}`,sign=i===0?1:-1;
   const guard=(variant%3)*.018;
   const wrist=i===0?V(.24+sway*.035,1.28+breath*.025+guard+salute*.18,.32-salute*.07):V(-.24+sway*.04,1.13+Math.sin(phase+.8)*.04+guard,.34);
   const arm=solveHinge(point(upper),wrist,V(sign*.8,-1,.12),get(upper).p.distanceTo(get(lower).p),get(lower).p.distanceTo(get(hand).p));
   aim(upper,lower,arm.joint,arm.normal,Y);aim(lower,hand,arm.end,arm.normal,Y);reachError=Math.max(reachError,arm.unreachable);
   const restDirection=get(`middle_01_${side}`).p.clone().sub(get(hand).p);
   const handFrame=limbFrame(restDirection,Y).invert().multiply(get(hand).q);
   worldQ(hand,limbFrame(V(sign*.13,.8,.35),V(sign,.1,.25)).multiply(handFrame));
   // Loose hands, not rigid paddles; leave index/thumb open on the salute.
   for(const finger of ['index','middle','ring','pinky'])for(const joint of ['01','02','03']){
    const r=rests.get(`${finger}_${joint}_${side}`);if(!r)continue;
    const curl=(joint==='01'?1.0:joint==='02'?1.3:.9)-(i===0&&finger==='index'?salute*.9:0);
    const axis=Y.clone().applyQuaternion(r.q).cross(V(0,-1,0)).normalize().applyQuaternion(r.q.clone().invert());
    r.bone.quaternion.copy(r.localQ).multiply(new T.Quaternion().setFromAxisAngle(axis,curl));
   }
  }
  model.updateWorldMatrix(true,true);
 }
 return {sample,get reachError(){return reachError;},get feet(){return feet.map(p=>p.clone());},rests};
}
