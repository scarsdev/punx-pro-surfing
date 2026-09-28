import * as T from 'three';
import {createHumanoidPopup,limbFrame,solveHinge} from '../../src/humanoid-popup';
import {BOARD,boardWidth,boardRocker} from '../../src/surf-board';
import type {AerialGrabId} from '../../src/surf-aerial-grabs';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=V(0,1),clamp=T.MathUtils.clamp;
type Side='l'|'r';
type Pose={hand:Side;x:number;rail:-1|0|1;hip:T.Vector3;hips:T.Euler;chest:T.Euler;freeLift:number};
const e=(x:number,y=0,z=0)=>new T.Euler(x,y,z,'YXZ');
// Toe/heel are semantic model sides; only the board-space target is reflected.
// Front/rear hand roles do not change with stance or wave direction.
const POSES:Record<AerialGrabId,Pose>={
 nose:{hand:'l',x:BOARD.nose-.025,rail:0,hip:V(.035,.50,.01),hips:e(.12,.05,-.27),chest:e(.18,.12,-1.43),freeLift:.21},
 mute:{hand:'l',x:.055,rail:1,hip:V(-.18,.46,-.26),hips:e(.82,.10),chest:e(1.52,.32,-.12),freeLift:.29},
 indy:{hand:'r',x:-.24,rail:1,hip:V(-.24,.46,-.26),hips:e(.82,-.12),chest:e(1.52,-.27,.08),freeLift:.35},
 stalefish:{hand:'r',x:-.43,rail:-1,hip:V(-.30,.51,-.56),hips:e(1.12,-.28),chest:e(1.52,-.58,.14),freeLift:.22},
 tail:{hand:'r',x:BOARD.tail+.025,rail:0,hip:V(-.40,.50,-.01),hips:e(.08,-.08,.22),chest:e(.15,-.15,1.43),freeLift:.31},
 judo:{hand:'l',x:.23,rail:-1,hip:V(-.27,.51,-.57),hips:e(1.15,.25),chest:e(1.58,.45,-.10),freeLift:.36},
 melon:{hand:'l',x:.045,rail:-1,hip:V(-.18,.51,-.61),hips:e(1.15,.18),chest:e(1.56,.37,-.05),freeLift:.26},
 method:{hand:'l',x:.29,rail:-1,hip:V(-.24,.51,.42),hips:e(-1.04,.52,-.20),chest:e(-1.55,.90,-.38),freeLift:.42},
};

/** Optional aerial contact layer. The shared board remains entirely physics-owned.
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
 const legLengths=Object.fromEntries((['l','r'] as const).map(s=>[s,[rest.get(`thigh_${s}`)!.p.distanceTo(rest.get(`calf_${s}`)!.p),rest.get(`calf_${s}`)!.p.distanceTo(rest.get(`foot_${s}`)!.p)]]));
 function arm(s:Side,target:T.Vector3,pole:T.Vector3,q?:T.Quaternion){
  const up=bone(`upperarm_${s}`),lo=bone(`lowerarm_${s}`),hand=bone(`hand_${s}`),lengths=hands[s].lengths;
  const h=solveHinge(point(up),target,pole,lengths[0],lengths[1]);aim(up,lo,h.joint);aim(lo,hand,h.end);
  setQ(hand,q??qOf(lo).multiply(rest.get(`lowerarm_${s}`)!.q.clone().invert()).multiply(rest.get(`hand_${s}`)!.q));
 }
 function leg(s:Side,target:T.Vector3,q:T.Quaternion){
  const up=bone(`thigh_${s}`),lo=bone(`calf_${s}`),foot=bone(`foot_${s}`),lengths=legLengths[s];
  const h=solveHinge(point(up),target,V(s==='l'?.18:.35,.65,1),lengths[0],lengths[1]);aim(up,lo,h.joint);aim(lo,foot,h.end);setQ(foot,q);
 }
 let saved=false,palmError:number|null=null,activeGrab:AerialGrabId|null=null;
 return {
  restore(){if(saved)bones.forEach((b,i)=>{b.position.copy(base[i].p);b.quaternion.copy(base[i].q);b.scale.copy(base[i].s);});saved=false;},
  clear(){saved=false;palmError=null;activeGrab=null;},
  update(id:AerialGrabId|null,amount:number,stance:1|-1,clip:string){
   snapshot();saved=true;palmError=null;activeGrab=null;
   if(!id||!Number.isFinite(amount)||amount<=.001||clip!=='AirFlight')return;
   const p=POSES[id];if(!p)return;
   activeGrab=id;const weight=T.MathUtils.smoothstep(clamp(amount,0,1),0,1),s=p.hand,free:Side=s==='l'?'r':'l';
   refresh();const footQ={l:qOf(bone('foot_l')),r:qOf(bone('foot_r'))};
   const footTargets={l:point(bone('foot_l')),r:point(bone('foot_r'))};
   move(bone('pelvis'),p.hip);
   const hips=new T.Quaternion().setFromEuler(p.hips),chest=new T.Quaternion().setFromEuler(p.chest);
   orient('pelvis',hips);['spine_01','spine_02','spine_03'].forEach((n,i)=>orient(n,hips.clone().slerp(chest,(i+1)/3)));
   const gaze=chest.clone().rotateTowards(new T.Quaternion().setFromEuler(e(.08,.85,-.05)),T.MathUtils.degToRad(48));
   orient('neck_01',chest.clone().slerp(gaze,.60));orient('Head',gaze);
   for(const side of ['l','r'])for(const part of ['clavicle','upperarm','lowerarm','hand'])orient(`${part}_${side}`,chest);
   const rail=p.rail*stance,boardOut=p.rail?V(0,0,rail):V(id==='nose'?1:-1,0,0);
   const boardTarget=V(p.x,boardRocker(p.x)+.012,rail*boardWidth((p.x-BOARD.tail)/BOARD.length));
   const target=board.localToWorld(boardTarget.clone()).applyMatrix4(inv);
   const out=board.localToWorld(boardTarget.clone().add(boardOut)).applyMatrix4(inv).sub(target).normalize();
   const gripQ=limbFrame(out.clone().multiplyScalar(.72).addScaledVector(Y,-.70),out.clone().multiplyScalar(.70).addScaledVector(Y,.72)).multiply(hands[s].frame);
   const wrist=target.clone().sub(hands[s].palm.clone().applyQuaternion(gripQ));
   const pole=V(s==='l'?.45:-.50,.18,0).addScaledVector(out,.42);
   if(id==='stalefish')pole.x=-.85; // Route the rear elbow outside the rear leg.
   const reach=wrist.clone().sub(point(bone(`upperarm_${s}`))),max=hands[s].lengths[0]+hands[s].lengths[1]-.025;
   if(reach.length()>max)move(bone('pelvis'),point(bone('pelvis')).add(reach.setLength(reach.length()-max)));
   arm(s,wrist,pole,gripQ);
   const shoulder=point(bone(`upperarm_${free}`)),outward=shoulder.clone().sub(point(bone('spine_03')));outward.y=0;outward.normalize();
   arm(free,shoulder.clone().addScaledVector(outward,.40).add(V(0,p.freeLift,.02)),outward.clone().multiplyScalar(.4).add(V(0,-.3,0)));
   for(const finger of ['index','middle','ring','pinky'])for(let i=1;i<=3;i++){
    const n=`${finger}_0${i}_${s}`,r=rest.get(n);if(!r)continue;
    const axis=Y.clone().applyQuaternion(r.q).cross(V(0,-1,0)).normalize().applyQuaternion(r.q.clone().invert());
    bone(n).quaternion.copy(r.local).multiply(new T.Quaternion().setFromAxisAngle(axis,T.MathUtils.degToRad([44,66,46][i-1])));
   }
   for(let i=1;i<=3;i++){const n=`thumb_0${i}_${s}`;bone(n).quaternion.copy(rest.get(n)!.local);}refresh();
   const thumb=bone(`thumb_01_${s}`),mid=bone(`thumb_02_${s}`),end=bone(`thumb_03_${s}`);
   const tangent=V().crossVectors(Y,boardOut).normalize();
   const thumbTarget=board.localToWorld(boardTarget.clone().addScaledVector(boardOut,-.03).addScaledVector(tangent,.025).add(V(0,.024,0))).applyMatrix4(inv);
   const thumbPose=solveHinge(point(thumb),thumbTarget,V(.3,.8,-p.rail*.2),point(thumb).distanceTo(point(mid)),point(mid).distanceTo(point(end)));
   aim(thumb,mid,thumbPose.joint);aim(mid,end,thumbPose.end);
   bones.forEach((b,i)=>{b.position.lerpVectors(base[i].p,b.position,weight);b.quaternion.slerpQuaternions(base[i].q,b.quaternion.clone(),weight).normalize();});refresh();
   // Foot repair follows the torso blend, so planted grabs never slide. Judo
   // eases the front leg out and back using the same contact envelope as its hand.
   if(id==='judo'){
    const reach=(legLengths.l[0]+legLengths.l[1])*.97;
    const kick=point(bone('thigh_l')).add(V(.94,.22,.25).normalize().multiplyScalar(reach));
    footTargets.l.lerp(kick,weight);
   }
   leg('l',footTargets.l,footQ.l);leg('r',footTargets.r,footQ.r);
   if(weight>.999){arm(s,wrist,pole,gripQ);refresh();palmError=point(bone(`hand_${s}`)).lerp(point(bone(`middle_01_${s}`)),.55).distanceTo(target)*Math.abs(model.scale.x);}
  },
  get palmError(){return palmError;},get activeGrab(){return activeGrab;},
 };
}
