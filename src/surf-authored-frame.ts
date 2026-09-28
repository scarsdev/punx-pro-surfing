import {Matrix4,Quaternion,Vector3} from 'three';

/** The authored bank is gravity-referenced, as in the motion study. Keep the
 * nose's climb/descent tangent, but do not add the wave's cross-slope to a bank
 * that already expresses the rider's lean. That double roll can invert a carve. */
export function authoredRideOrientation(forward:Vector3,faceNormal:Vector3,tilt:Quaternion){
 const nose=forward.clone();
 const authoredUp=new Vector3(0,1,0).applyQuaternion(tilt);
 const radius=Math.hypot(authoredUp.x,authoredUp.y);
 const pitch=Math.asin(Math.max(-1,Math.min(1,nose.y)));
 // A nearvertical face plus authored pitch can still overturn the rider.
 // Limit only that base pitch, retaining authored inclination and heading.
 if(radius>.3){
  const centre=Math.atan2(authoredUp.x,authoredUp.y),limit=Math.acos(.3/radius);
  const guarded=Math.max(centre-limit,Math.min(centre+limit,pitch));
  if(Math.abs(guarded-pitch)>1e-8){
   const horizontal=new Vector3(nose.x,0,nose.z);
   if(horizontal.lengthSq()<1e-8)horizontal.set(-Math.sign(nose.y)*faceNormal.x,0,-Math.sign(nose.y)*faceNormal.z);
   if(horizontal.lengthSq()<1e-8)horizontal.set(1,0,0);
   nose.copy(horizontal.normalize().multiplyScalar(Math.cos(guarded)));nose.y=Math.sin(guarded);
  }
 }
 const up=new Vector3(0,1,0).addScaledVector(nose,-nose.y);
 if(up.lengthSq()<1e-8)up.copy(faceNormal);
 up.normalize();
 const side=new Vector3().crossVectors(nose,up).normalize();
 return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(nose,up,side)).multiply(tilt);
}
