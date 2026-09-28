import * as T from 'three';
import {projectToFace} from './surf-contact';
import {solveHinge} from './humanoid-popup';
import type {WaveSettings} from './wave';

/** Finish the authored off-rail push against the actual face. This is a small
 * pose correction, never a board force or a replacement for the authored load.
 * Wave-local space handles the reflected wave; bone solves stay model-local. */
export function createV4CarveContact(model:T.Object3D,waveRoot:T.Object3D){
 const get=(n:string)=>{const b=model.getObjectByName(n);if(!b)throw new Error(`Missing carve joint ${n}`);return b;};
 const hip=get('pelvis'),upper=get('upperarm_r'),elbow=get('lowerarm_r'),hand=get('hand_r');
 const legs=['l','r'].map(s=>[get(`thigh_${s}`),get(`calf_${s}`),get(`foot_${s}`)]);
 const saved=new Map<T.Object3D,{q:T.Quaternion;p:T.Vector3}>();
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const shift=new T.Vector3(),wantedShift=new T.Vector3();
 let armAmount=0;
 const point=(b:T.Object3D)=>b.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);
 const wavePoint=(b:T.Object3D)=>waveRoot.worldToLocal(b.getWorldPosition(new T.Vector3()));
 const toModel=(p:T.Vector3)=>waveRoot.localToWorld(p.clone()).applyMatrix4(inverse);
 const orientation=(b:T.Object3D)=>{
  b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);rotation.extractRotation(relative);
  return new T.Quaternion().setFromRotationMatrix(rotation).normalize();
 };
 const save=(b:T.Object3D)=>{if(!saved.has(b))saved.set(b,{q:b.quaternion.clone(),p:b.position.clone()});};
 const orient=(b:T.Object3D,q:T.Quaternion)=>{save(b);b.quaternion.copy(orientation(b.parent!).invert().multiply(q));b.updateWorldMatrix(false,true);};
 const aim=(b:T.Object3D,child:T.Object3D,target:T.Vector3)=>{
  const from=point(child).sub(point(b)).normalize(),to=target.clone().sub(point(b)).normalize();
  orient(b,new T.Quaternion().setFromUnitVectors(from,to).multiply(orientation(b)));
 };
 const metrics={hipGap:Infinity,handGap:Infinity,shift:0,armReach:0};
 function restore(){for(const [b,s]of saved){b.quaternion.copy(s.q);b.position.copy(s.p);}saved.clear();}
 return {restore,clear(){restore();shift.set(0,0,0);armAmount=0;},metrics,
  update(dt:number,clip:string,clipTime:number,load:number,u:number,time:number,s:WaveSettings,enabled:boolean){
   if(!enabled){shift.set(0,0,0);armAmount=0;metrics.hipGap=metrics.handGap=Infinity;metrics.shift=metrics.armReach=0;return;}
   const phase=clip==='TopCarve'?clipTime*1.1:clipTime;
   const amount=enabled&&['PowerCarve','TopCarve'].includes(clip)
    ?T.MathUtils.smoothstep(phase,.72,1.23)*T.MathUtils.clamp(load,0,1):0;
   model.updateWorldMatrix(true,true);inverse.copy(model.matrixWorld).invert();
   wantedShift.set(0,0,0);metrics.hipGap=metrics.handGap=Infinity;metrics.armReach=0;
   if(amount>0){
    const p=wavePoint(hip),surface=projectToFace(p,u,time,s),gap=p.clone().sub(surface.position).dot(surface.normal);
    // A projection at the edge of the search window is not a nearby face.
    // Target the seat skin (roughly 9 cm below the hip joint), not the hip centre.
    if(surface.distance<.65&&surface.distance-Math.abs(gap)<.09){
     const correction=T.MathUtils.clamp(.065-gap,-.24,.12)*amount;
     wantedShift.copy(toModel(p.clone().addScaledVector(surface.normal,correction))).sub(point(hip));
     // Both planted legs must still reach. Reduce the correction before IK;
     // do not stretch bones or drag the ankles to make surface contact happen.
     for(let attempt=0;attempt<10;attempt++){
      const reachable=legs.every(([th,knee,foot])=>point(th).add(wantedShift).distanceTo(point(foot))
       <(point(th).distanceTo(point(knee))+point(knee).distanceTo(point(foot)))*.97);
      if(reachable)break;wantedShift.multiplyScalar(.72);
     }
    }
   }
   const blend=dt>0?1-Math.exp(-Math.min(dt,.1)/.055):0;
   shift.lerp(wantedShift,blend);armAmount+=(amount-armAmount)*blend;
   if(shift.lengthSq()>1e-10){
    save(hip);const destination=point(hip).add(shift).applyMatrix4(model.matrixWorld);
    hip.position.copy(hip.parent!.worldToLocal(destination));hip.updateWorldMatrix(false,true);
   }
   metrics.shift=shift.length();
   if(armAmount>.001){
    // Sink beside the rear shoulder as the elbow folds into the face. A target
    // directly below an already trailing hand lies beyond the arm's reach.
    const p=wavePoint(upper).lerp(wavePoint(hand),.35),surface=projectToFace(p,u,time,s);
    if(surface.distance<.75){
     const a=point(upper),b=point(elbow),c=point(hand),target=toModel(surface.position.clone().addScaledVector(surface.normal,-.025));
     const upperLength=a.distanceTo(b),lowerLength=b.distanceTo(c),axis=c.clone().sub(a).normalize();
     const pole=b.clone().sub(a).addScaledVector(axis,-b.clone().sub(a).dot(axis));
     const endpoint=c.clone().lerp(target,armAmount),reach=endpoint.clone().sub(a);
     const softReach=Math.sqrt(upperLength**2+lowerLength**2+2*upperLength*lowerLength*Math.cos(T.MathUtils.degToRad(15)));
     if(reach.length()>softReach)endpoint.copy(a).add(reach.setLength(softReach));
     const solution=solveHinge(a,endpoint,pole,upperLength,lowerLength);
     const wrist=orientation(elbow).invert().multiply(orientation(hand));
     aim(upper,elbow,solution.joint);aim(elbow,hand,solution.end);orient(hand,orientation(elbow).multiply(wrist));
     metrics.armReach=solution.unreachable;
    }
   }
   if(amount>0){
    for(const [b,key]of [[hip,'hipGap'],[hand,'handGap']] as const){
     const p=wavePoint(b),surface=projectToFace(p,u,time,s);
     metrics[key]=p.sub(surface.position).dot(surface.normal);
    }
   }
  },
 };
}
