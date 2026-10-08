import * as T from 'three';
import {solveHinge,type createHumanoidPopup} from './humanoid-popup';
import {nearestWater,handWetness} from './surf-water-contact';
import {breakDistance,waveLifecycle,sampleTravellingWave,type WaveSettings} from './wave';

type Wall='inside'|'curtain';
type Side='l'|'r';
const V=()=>new T.Vector3();
/** Buttons describe the walls seen looking along travel, not anatomical hands.
 * Reflecting the wave OR turning back reverses the sides; stance does not. */
export function wallDragInputs(left:number,right:number,handedness:number,heading=0){
 const direction=handedness*(Math.cos(heading)<0?-1:1);
 return direction<0?{inside:right,curtain:left}:{inside:left,curtain:right};
}
export function dragWallBounds(wall:Wall):[number,number]{
 return wall==='inside'?[1/7+.004,2/7-.012]:[2/7+.05,3/7];
}
export function dragWallTarget(shoulder:T.Vector3,time:number,s:WaveSettings,wall:Wall){
 // Intersect a shoulder-height slice, rather than the shortest diagonal down
 // to the face. The gesture stays wide instead of dropping the hand to a knee.
 let [lo,hi]=dragWallBounds(wall);
 const sample=(u:number)=>new T.Vector3(...sampleTravellingWave(shoulder.x,u,time,s));
 const a=sample(lo),b=sample(hi),ascending=b.y>a.y;
 const y=T.MathUtils.clamp(shoulder.y-.10,Math.min(a.y,b.y),Math.max(a.y,b.y));
 for(let i=0;i<18;i++){
  const mid=(lo+hi)/2,p=sample(mid);
  if((p.y<y)===ascending)lo=mid;else hi=mid;
 }
 return sample((lo+hi)/2);
}

/** Upper-body-only overlay on the current pose. Never resets the rig to a
 * crouch or moves the pelvis/legs; reachable fingers, not button state, brake.
 * Water is queried in wave-space so mirrored worlds use identical geometry. */
export function createSurfArmDrag(rig:ReturnType<typeof createHumanoidPopup>,waveRoot:T.Object3D){
 const bone=(name:string)=>{const b=rig.model.getObjectByName(name);if(!b)throw Error(`Arm drag rig missing ${name}`);return b;};
 const saved=new Map<T.Object3D,T.Quaternion>();
 const inverse=new T.Matrix4(),toWave=new T.Matrix4(),fromWave=new T.Matrix4(),matrix=new T.Matrix4(),rotation=new T.Matrix4();
 const point=(b:T.Object3D)=>b.getWorldPosition(V()).applyMatrix4(inverse);
 const qOf=(b:T.Object3D)=>{b.updateWorldMatrix(true,false);matrix.multiplyMatrices(inverse,b.matrixWorld);rotation.extractRotation(matrix);return new T.Quaternion().setFromRotationMatrix(rotation).normalize();};
 function setQ(b:T.Object3D,q:T.Quaternion){
  if(!saved.has(b))saved.set(b,b.quaternion.clone());
  b.quaternion.copy(qOf(b.parent!).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);
 }
 function restore(){for(const [b,q]of saved)b.quaternion.copy(q);saved.clear();}
 function refresh(){
  rig.root.updateWorldMatrix(true,true);waveRoot.updateWorldMatrix(true,false);
  inverse.copy(rig.root.matrixWorld).invert();
  toWave.copy(waveRoot.matrixWorld).invert().multiply(rig.root.matrixWorld);
  fromWave.copy(toWave).invert();
 }
 function aim(b:T.Object3D,child:T.Object3D,target:T.Vector3){
  const p=point(b),from=point(child).sub(p).normalize(),to=target.clone().sub(p).normalize();
  setQ(b,new T.Quaternion().setFromUnitVectors(from,to).multiply(qOf(b)));
 }
 const lengths=(['l','r'] as const).map(side=>{
  const rest=(name:string)=>rig.rests.get(`${name}_${side}`)!.p;
  return [rest('upperarm').distanceTo(rest('lowerarm')),rest('lowerarm').distanceTo(rest('hand'))];
 });
 function fingertip(side:Side){
  const end=point(bone(`middle_03_${side}`));
  return end.addScaledVector(end.clone().sub(point(bone(`middle_02_${side}`))).normalize(),.02);
 }
 let insideHand:Side|null=null;
 const result={insideGap:Infinity,curtainGap:Infinity,insideContact:0,curtainContact:0,insideHand:null as Side|null};
 function reset(){insideHand=null;result.insideHand=null;result.insideGap=result.curtainGap=Infinity;result.insideContact=result.curtainContact=0;}
 return {restore,clear(){restore();reset();},get result(){return result;},
  update(inside:number,curtain:number,time:number,s:WaveSettings,eligible=true,pigdog=false){
   inside=T.MathUtils.clamp(inside,0,1);curtain=T.MathUtils.clamp(curtain,0,1);
   if(pigdog)curtain=0; // Rear arm is reserved for rail contact.
   result.insideGap=result.curtainGap=Infinity;result.insideContact=result.curtainContact=0;
   if(!eligible||Math.max(inside,curtain)<.002){reset();return result;}
   refresh();
   // A modest chest turn opens the shoulders across the tube. Feet and hips
   // retain their authored stance and height, even when both walls are distant.
   const up=new T.Vector3(0,1,0).transformDirection(fromWave);
   const shoulders=point(bone('upperarm_l')).sub(point(bone('upperarm_r'))).projectOnPlane(up).normalize();
   const across=new T.Vector3(0,0,1).transformDirection(fromWave).projectOnPlane(up).normalize();
   if(across.dot(shoulders)<0)across.negate();
   const angle=Math.atan2(V().crossVectors(shoulders,across).dot(up),shoulders.dot(across));
   const twist=T.MathUtils.clamp(angle,-1.45,1.45)*Math.max(inside,curtain);
   const spines=['spine_01','spine_02','spine_03'].map(n=>bone(n)),base=spines.map(qOf);
   if(!pigdog)spines.forEach((b,i)=>setQ(b,new T.Quaternion().setFromAxisAngle(up,twist*(i+1)/3).multiply(base[i])));
   // Select by lateral shoulder position every pose, not distance-to-water
   // cached on button-down. That cache let a turn pull an arm across the body.
   const left=point(bone('upperarm_l')).applyMatrix4(toWave);
   const right=point(bone('upperarm_r')).applyMatrix4(toWave);
   insideHand=pigdog?'l':left.z<=right.z?'l':'r';
   result.insideHand=insideHand;
   // Reach from the ribs, not by sitting the pelvis down. Lean only as far as
   // the near wall requires; opening both arms limits the lean toward one wall.
   if(inside>.002&&!pigdog){
    const shoulder=point(bone(`upperarm_${insideHand}`));
    const opposite=point(bone(`upperarm_${insideHand==='l'?'r':'l'}`));
    const outward=shoulder.clone().sub(opposite).projectOnPlane(up).normalize();
    const target=dragWallTarget(shoulder.clone().applyMatrix4(toWave),time,s,'inside').applyMatrix4(fromWave);
    const [a,b]=lengths[insideHand==='l'?0:1];
    // Above the shoulder / before the tube forms, the sampled "wall" may
    // actually lie across the chest. Never lean inward to chase that target.
    const waterIsOutside=target.clone().sub(shoulder).dot(outward)>0;
    const missing=waterIsOutside?Math.max(0,shoulder.distanceTo(target)-(a+b)*.985-.08):0;
    const trunk=Math.max(.25,point(bone('spine_03')).distanceTo(point(bone('spine_01'))));
    // A two-arm hold opens symmetrically; do not pull the whole chest toward
    // one sampled wall while the opposite hand is also being held wide.
    const lean=Math.min(.98,Math.asin(Math.min(.9,missing/trunk)))*inside*(1-curtain);
    const toward=target.sub(shoulder).projectOnPlane(up).normalize();
    const axis=V().crossVectors(up,toward).normalize(),opened=spines.map(qOf);
    spines.forEach((b,i)=>setQ(b,new T.Quaternion().setFromAxisAngle(axis,lean*(i+1)/3).multiply(opened[i])));
   }
   for(const wall of ['inside','curtain'] as const){
    const amount=wall==='inside'?inside:curtain;if(amount<.002)continue;
    const side=wall==='inside'?insideHand:insideHand==='l'?'r':'l';
    const upper=bone(`upperarm_${side}`),lower=bone(`lowerarm_${side}`),hand=bone(`hand_${side}`);
    const shoulder=point(upper),shoulderWave=shoulder.clone().applyMatrix4(toWave);
    const waterTarget=dragWallTarget(shoulderWave,time,s,wall),target=waterTarget.clone().applyMatrix4(fromWave);
    // Relax/open the fingers; the last finger joint supplies contact feedback.
    for(const r of rig.rests.values())if(/^(index|middle|ring|pinky|thumb)_/.test(r.bone.name)&&r.bone.name.endsWith(`_${side}`)){
     saved.set(r.bone,r.bone.quaternion.clone());r.bone.quaternion.slerp(r.localQ,amount).normalize();
    }
    rig.root.updateWorldMatrix(true,true);
    // Christ-air silhouette: each active arm opens sideways at shoulder height.
    // Constrain the target in the CHEST frame, not just water-space Z: a valid
    // water sample can be behind the shoulder or across the torso on a high line.
    // Keep a wide, soft-elbow reach even when the requested wall is not reachable.
    const [a,b]=lengths[side==='l'?0:1];
    const opposite=point(bone(`upperarm_${side==='l'?'r':'l'}`));
    const outward=shoulder.clone().sub(opposite).projectOnPlane(up).normalize();
    const waterOffset=target.clone().sub(shoulder);
    const sideways=waterOffset.dot(outward);
    // With no wall on this side, extend the whole arm plus the open hand.
    // Omitting the hand length leaves the wrist too close and folds the elbow.
    const wideReach=(a+b)*.96+fingertip(side).distanceTo(point(hand));
    const singleReach=T.MathUtils.lerp(wideReach,(a+b)*.86+.05,T.MathUtils.smoothstep(sideways,0,.12));
    const minimumReach=T.MathUtils.lerp(singleReach,wideReach,Math.min(inside,curtain));
    // Small fore/aft correction can meet a nearby curved wall, but cannot
    // turn the reach into a forward punch or carry it through the chest.
    const correction=waterOffset.clone().projectOnPlane(up).addScaledVector(outward,-sideways).clampLength(0,.12);
    if(!pigdog)target.copy(shoulder).addScaledVector(outward,Math.max(minimumReach,sideways))
     .add(correction)
     .addScaledVector(up,T.MathUtils.clamp(waterOffset.dot(up),-.12,.08));
    // In pigdog the front arm alone follows the real inside wall. Do not
    // rotate the torso: that would pull the rear palm off the board rail.
    const desired=fingertip(side).lerp(target,amount);
    const reach=desired.clone().sub(shoulder).normalize();
    const pole=up.clone().negate().addScaledVector(new T.Vector3(side==='l'?1:-1,0,0),.25);
    const handDirection=point(bone(`middle_01_${side}`)).sub(point(hand)).normalize();
    const handQ=new T.Quaternion().setFromUnitVectors(handDirection,reach).multiply(qOf(hand));
    setQ(hand,handQ);
    for(let pass=0;pass<4;pass++){
     const wrist=desired.clone().sub(fingertip(side).sub(point(hand)));
     const offset=wrist.clone().sub(shoulder),limit=(a+b)*.985;
     if(offset.length()>limit)wrist.copy(shoulder).add(offset.setLength(limit));
     const solved=solveHinge(shoulder,wrist,pole,a,b);
     aim(upper,lower,solved.joint);aim(lower,hand,solved.end);setQ(hand,handQ);
    }
    const tip=fingertip(side).applyMatrix4(toWave),[lo,hi]=dragWallBounds(wall);
    const gap=nearestWater(tip,time,s,lo,hi).distance;
    const formed=waveLifecycle(time,s).breaking>.96;
    const d=breakDistance(tip.x,waveLifecycle(time,s).peelTime,s);
    // No phantom contact against a future curtain on an unbroken shoulder.
    const wet=wall==='inside'||formed&&s.hollow>.15&&d>=0;
    result[wall==='inside'?'insideGap':'curtainGap']=gap;
    result[wall==='inside'?'insideContact':'curtainContact']=wet?handWetness(gap):0;
   }
   return result;
  }
 };
}
