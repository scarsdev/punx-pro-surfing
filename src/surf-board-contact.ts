import {MathUtils,Quaternion,Vector3} from 'three';
import {BOARD,RIDER_STANCE,boardBottom,boardWidth} from './surf-board';
import {projectToFace,type FaceContact} from './surf-contact';
import type {WaveSettings} from './wave';

/** Rail bank is already damped by the ride solver. Use that load, not a body
 * clip/hand gesture, so grabbing or changing the pose cannot pop the hull up.
 * Positive rail is the up-face bottom arc; stanceSign +1 makes it heelside.
 */
export function backsideRailLoad(bank:number,u:number,stanceSign:number,grounded=true){
 if(!grounded||stanceSign!==1)return 0;
 return MathUtils.smoothstep(bank,.05,.40)*(1-MathUtils.smoothstep(u,.215,.235));
}

// Support under the feet, biased toward the loaded rear foot. Use the actual
// outline and rocker, not the bounding rectangle's imaginary low corner.
const railX=RIDER_STANCE.rearX*.6+RIDER_STANCE.frontX*.4;
const railZ=-boardWidth((railX-BOARD.tail)/BOARD.length);
const heel=new Vector3(railX,boardBottom(railX,railZ),railZ);
const nose=new Vector3(BOARD.nose-.035,boardBottom(BOARD.nose-.035),0);

/** Keep the fore/aft planing axis near the face tangent during a loaded arc.
 * V4's TopCarve source pitches the nose ~10 degrees into the face; supporting
 * that nose lifts the entire rear rail clear. Correct only that nose-down
 * component, preserving heading and bank around the longitudinal axis. The
 * rider follows rigidly, with exactly the same articulation and planted feet.
 */
export function boardContactOrientation(c:FaceContact,q:Quaternion,load=0){
 const forward=new Vector3(1,0,0).applyQuaternion(q),side=new Vector3(0,0,1).applyQuaternion(q);
 const amount=(Number.isFinite(load)?MathUtils.clamp(load,0,1):0)*MathUtils.smoothstep(c.normal.dot(side),.04,.22);
 const pitch=Math.asin(MathUtils.clamp(c.normal.dot(forward),-1,1));
 if(amount===0||pitch>=-.035)return q.clone();
 const tangent=forward.clone().addScaledVector(c.normal,-forward.dot(c.normal)).normalize();
 const targetPitch=pitch+Math.min(.22,-.035-pitch)*amount;
 const target=tangent.multiplyScalar(Math.cos(targetPitch)).addScaledVector(c.normal,Math.sin(targetPitch));
 return new Quaternion().setFromUnitVectors(forward,target).multiply(q);
}

/** Presentation-only support distance along the contact normal. The caller
 * moves board and rider together; no joint, orientation or force is changed.
 */
export function boardContactLift(c:FaceContact,q:Quaternion,time:number,s:WaveSettings,load=0){
 const forward=new Vector3(1,0,0).applyQuaternion(q),side=new Vector3(0,0,1).applyQuaternion(q);
 const clearance=.04+Math.abs(c.normal.dot(forward))*BOARD.length*.45+Math.abs(c.normal.dot(side))*BOARD.width*.5;
 // A nearly flat / opposite-bank board must not sink to reach a raised heel.
 const bank=c.normal.dot(side);
 const amount=(Number.isFinite(load)?MathUtils.clamp(load,0,1):0)*MathUtils.smoothstep(bank,.04,.22);
 if(amount===0)return clearance;
 const offsetFor=(local:Vector3,gap:number,initial:number)=>{
  const offset=local.clone().applyQuaternion(q).add(c.position);let lift=initial;
  for(let i=0;i<2;i++){
   const point=offset.clone().addScaledVector(c.normal,lift),water=projectToFace(point,c.u,time,s);
   const distance=point.sub(water.position).dot(water.normal);
   lift+=(gap-distance)/Math.max(.5,c.normal.dot(water.normal));
  }
  return lift;
 };
 // 5–9 cm at the working rail, not at the board centre. The outside rail
 // remains raised; the tail/inside fin enter the face instead of hovering.
 const bite=offsetFor(heel,-(.05+.04*MathUtils.clamp(bank,0,1)),clearance);
 // Keep the real rockered nose clear even if authored pitch points it down.
 const noseSupport=offsetFor(nose,.012,bite);
 const engaged=MathUtils.clamp(Math.max(bite,noseSupport),clearance-.35,clearance);
 return MathUtils.lerp(clearance,engaged,amount);
}
