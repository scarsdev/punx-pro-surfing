import * as T from 'three';
import {limbFrame,solveHinge,type createHumanoidPopup} from './humanoid-popup';
import {TAKEOFF_DURATION,takeoffRush,type PaddleEntry} from './surf-takeoff';

/** Arms stream behind and above the chest during the crest drop. Runs after
 * the authored pop-up, before the final sole fit, on the unmirrored rig. */
export function createTakeoffPose(rig:Pick<ReturnType<typeof createHumanoidPopup>,'root'|'rests'>){
 const {root,rests}=rig,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const get=(n:string)=>{const r=rests.get(n);if(!r)throw new Error(`Missing takeoff bone ${n}`);return r;};
 const core=['pelvis','spine_01','spine_02','spine_03','neck_01'].map(n=>get(n).bone);
 const arms=(['l','r'] as const).map(side=>{
  const a=get(`upperarm_${side}`),b=get(`lowerarm_${side}`),c=get(`hand_${side}`),normal=V(0,side==='l'?-1:1);
  return {side,a:a.bone,b:b.bone,c:c.bone,frames:[limbFrame(b.p.clone().sub(a.p),normal).invert().multiply(a.q),limbFrame(c.p.clone().sub(b.p),normal).invert().multiply(b.q)]};
 });
 const saved=[...core,...arms.flatMap(a=>[a.a,a.b,a.c])].map(b=>({b,p:V(),q:new T.Quaternion()}));
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const point=(b:T.Object3D)=>b.getWorldPosition(V()).applyMatrix4(inverse);
 const orientation=(b:T.Object3D)=>{b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);return new T.Quaternion().setFromRotationMatrix(rotation.extractRotation(relative)).normalize();};
 const orient=(b:T.Object3D,q:T.Quaternion)=>{b.quaternion.copy(orientation(b.parent!).invert().multiply(q));b.updateWorldMatrix(false,true);};
 let applied=false;const metrics={weight:0};
 function restore(){if(applied){for(const s of saved){s.b.position.copy(s.p);s.b.quaternion.copy(s.q);}root.updateWorldMatrix(true,true);}applied=false;metrics.weight=0;}
 return {restore,clear:restore,metrics,update(entry:PaddleEntry|undefined,age:number,enabled=true){
  restore();if(!enabled||!entry||!['popup','riding'].includes(entry.phase))return;
  const time=entry.phase==='popup'?entry.popupTime:TAKEOFF_DURATION+Math.max(0,age-entry.plantedAge);
  const weight=T.MathUtils.smoothstep(time,.58,.92)*(1-T.MathUtils.smoothstep(time,1.65,2.2));
  if(weight<1e-6)return;metrics.weight=weight;
  for(const s of saved){s.p.copy(s.b.position);s.q.copy(s.b.quaternion);}applied=true;
  root.updateWorldMatrix(true,true);inverse.copy(root.matrixWorld).invert();
  const lateral=point(arms[0].a).sub(point(arms[1].a)).normalize();
  // Head stays lifted towards the line while the chest braces against the drop.
  const hips=core[0],seat=point(hips).add(V(-.025,-.065,0).multiplyScalar(weight));
  hips.position.copy(hips.parent!.worldToLocal(root.localToWorld(seat)));hips.updateWorldMatrix(false,true);
  for(const [i,b]of core.entries())if(i>0)orient(b,orientation(b).premultiply(new T.Quaternion().setFromAxisAngle(lateral,(i===4?-.1:.14/3)*weight)));
  const up=point(core[4]).sub(point(core[1])).normalize(),back=V().crossVectors(up,lateral).normalize();
  for(const arm of arms){
   const start=point(arm.a),elbow=point(arm.b),hand=point(arm.c),lengths=[start.distanceTo(elbow),elbow.distanceTo(hand)];
   const source=[arm.a,arm.b,arm.c].map(b=>b.quaternion.clone());
   const wrist=orientation(arm.b).invert().multiply(orientation(arm.c));
   const side=arm.side==='l'?1:-1;
   const stream=back.clone().multiplyScalar(.65).addScaledVector(lateral,side*.74).addScaledVector(up,.42+.16*takeoffRush(time)).normalize();
   const end=start.clone().addScaledVector(stream,(lengths[0]+lengths[1])*.95);
   const pole=back.clone().addScaledVector(lateral,side*.45).addScaledVector(up,-.2);
   const hinge=solveHinge(start,end,pole,lengths[0],lengths[1]);
   orient(arm.a,limbFrame(hinge.joint.clone().sub(start),hinge.normal).multiply(arm.frames[0]));
   orient(arm.b,limbFrame(hinge.end.clone().sub(hinge.joint),hinge.normal).multiply(arm.frames[1]));
   orient(arm.c,orientation(arm.b).multiply(wrist));
   [arm.a,arm.b,arm.c].forEach((b,i)=>b.quaternion.slerpQuaternions(source[i],b.quaternion.clone(),weight));arm.a.updateWorldMatrix(false,true);
  }
 }};
}
