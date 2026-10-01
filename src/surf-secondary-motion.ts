import * as T from 'three';
import {motionSpring,stepMotionSpring,resetMotionSpring} from './surfer-motion-spring';

export interface SecondaryMotionInput {
 time:number;enabled:boolean;stanceSign:number;lean:number;compression:number;
 extension:number;speed:number;yawRate:number;power:number;airborne:boolean;
 windup:number;
}
const clamp=T.MathUtils.clamp;
/** Overlapping response to the rider's real load and turn changes. No idle
 * sine wobble: a steady line settles, a rail change travels through the body. */
export function createSecondaryMotionState(){
 const load=motionSpring(),loadLag=motionSpring(),bank=motionSpring(),bankLag=motionSpring();
 const yaw=motionSpring(),yawLag=motionSpring(),speed=motionSpring(),speedLag=motionSpring(),weight=motionSpring();
 let time=NaN;
 const result={sink:0,sway:0,chest:0,twist:0,leadArm:0,trailArm:0,wrist:0};
 function clear(){time=NaN;for(const s of [load,loadLag,bank,bankLag,yaw,yawLag,speed,speedLag,weight])resetMotionSpring(s);for(const k of Object.keys(result) as (keyof typeof result)[])result[k]=0;}
 return {result,clear,update(input:SecondaryMotionInput){
  const t=Number.isFinite(input.time)?input.time:0;
  const finite=(n:number,a:number,b:number)=>clamp(Number.isFinite(n)?n:0,a,b);
  const c=finite(input.compression,0,1)-finite(input.extension,0,1)*.32,b=finite(input.lean,-1,1),y=finite(input.yawRate,-5,5),v=finite(input.speed,0,30);
  if(!Number.isFinite(time)||t<time||t-time>.25){
   clear();resetMotionSpring(load,c);resetMotionSpring(loadLag,c);resetMotionSpring(bank,b);resetMotionSpring(bankLag,b);resetMotionSpring(yaw,y);resetMotionSpring(yawLag,y);resetMotionSpring(speed,v);resetMotionSpring(speedLag,v);time=t;
  }
  const dt=t-time;time=t;if(dt<=0)return result;
  stepMotionSpring(load,c,dt,.09);stepMotionSpring(loadLag,c,dt,.29);
  stepMotionSpring(bank,b,dt,.10);stepMotionSpring(bankLag,b,dt,.34);
  stepMotionSpring(yaw,y,dt,.11);stepMotionSpring(yawLag,y,dt,.30);
  stepMotionSpring(speed,v,dt,.10);stepMotionSpring(speedLag,v,dt,.36);
  const w=stepMotionSpring(weight,input.enabled?1:0,dt,.16)*(1-.85*Math.abs(finite(input.windup,-1,1)));
  const power=1-finite(input.power,0,1)*.85,ground=input.airborne?0:1;
  const compression=load.value-loadLag.value,roll=bank.value-bankLag.value,turn=yaw.value-yawLag.value,accel=speed.value-speedLag.value;
  // The existing authored carve still owns its silhouette. Pelvis travel is
  // capped below 3cm, and the final sole IK resolves the knees around the deck.
  result.sink=clamp(-compression*.12,-.028,.020)*w*ground*power;
  result.sway=clamp(-roll*.045,-.020,.020)*w*ground*power;
  result.chest=clamp(compression*.21-accel*.012,-.075,.075)*w*power;
  result.twist=clamp(-turn*.055,-.09,.09)*w*power;
  result.leadArm=clamp(-roll*.31-turn*.033-accel*.016,-.19,.19)*w;
  result.trailArm=clamp(roll*.46+turn*.047-accel*.024,-.26,.26)*w;
  result.wrist=clamp((bankLag.value-b)*.22,-.14,.14)*w;
  return result;
 }};
}

/** Apply before foot/hand contacts and before natural/goofy reflection.
 * Position is model-space; the overlay never owns heading or board rotation. */
export function createSurferSecondaryPose(model:T.Object3D){
 const state=createSecondaryMotionState();
 const names=['pelvis','spine_01','spine_02','spine_03','upperarm_l','upperarm_r','hand_l','hand_r'];
 const bones=names.map(n=>model.getObjectByName(n));
 const saved=bones.map(b=>({b,q:new T.Quaternion(),p:new T.Vector3()}));let applied=false;
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4(),world=new T.Vector3();
 const q=new T.Quaternion(),parent=new T.Quaternion(),delta=new T.Quaternion();
 const up=new T.Vector3(0,1,0),along=new T.Vector3(1,0,0),across=new T.Vector3(0,0,1);
 function restore(){if(!applied)return;for(const s of saved)if(s.b){s.b.quaternion.copy(s.q);s.b.position.copy(s.p);}applied=false;}
 function orientation(b:T.Object3D,out:T.Quaternion){b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);rotation.extractRotation(relative);out.setFromRotationMatrix(rotation).normalize();}
 function turn(b:T.Object3D|undefined,axis:T.Vector3,angle:number){if(!b||Math.abs(angle)<1e-8)return;orientation(b,q);orientation(b.parent!,parent);delta.setFromAxisAngle(axis,angle);b.quaternion.copy(parent.invert().multiply(q.premultiply(delta)));b.updateWorldMatrix(false,true);}
 return {restore,clear(){restore();state.clear();},get state(){return state.result;},update(input:SecondaryMotionInput){
  const r=state.update(input);
  // A grab/paddle/flair has its own contact choreography. Track its inputs but
  // yield all bone ownership immediately, including at zero simulation dt.
  if(!input.enabled)return;
  for(const s of saved)if(s.b){s.q.copy(s.b.quaternion);s.p.copy(s.b.position);}applied=true;
  model.updateWorldMatrix(true,true);inverse.copy(model.matrixWorld).invert();
  const sign=input.stanceSign;
  const hips=bones[0];
  if(hips){hips.getWorldPosition(world);world.applyMatrix4(inverse);world.y+=r.sink;world.z+=r.sway*sign;model.localToWorld(world);hips.parent!.worldToLocal(world);hips.position.copy(world);hips.updateWorldMatrix(false,true);}
  for(let i=1;i<=3;i++){turn(bones[i],across,r.chest/3);turn(bones[i],up,r.twist*sign/3);}
  turn(bones[4],along,r.leadArm*sign);turn(bones[5],along,r.trailArm*sign);
  turn(bones[4],up,r.twist*.6*sign);turn(bones[5],up,-r.twist*.8*sign);
  turn(bones[6],along,r.wrist*sign);turn(bones[7],along,-r.wrist*.7*sign);
 }};
}
