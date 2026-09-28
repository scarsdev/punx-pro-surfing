import {Bone,Matrix4,Quaternion,Vector3} from 'three';
const X=new Vector3(1,0,0),Y=new Vector3(0,1,0);
/** Keep the elbow in one anatomical bend plane and away from full lock/folding. */
export function solveCrowdArm(shoulder:Vector3,requested:Vector3,a:number,b:number,pole:Vector3){
 const axis=requested.clone().sub(shoulder);if(axis.lengthSq()<1e-10)axis.set(0,-1,0);axis.normalize();
 const reach=(degrees:number)=>Math.sqrt(a*a+b*b+2*a*b*Math.cos(degrees*Math.PI/180));
 const distance=Math.max(reach(120),Math.min(reach(12),shoulder.distanceTo(requested)));
 const bend=pole.clone().addScaledVector(axis,-pole.dot(axis));
 if(bend.lengthSq()<1e-8){bend.copy(Math.abs(axis.x)<.8?X:Y);bend.addScaledVector(axis,-bend.dot(axis));}bend.normalize();
 const along=(a*a-b*b+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,a*a-along*along));
 const wrist=shoulder.clone().addScaledVector(axis,distance),elbow=shoulder.clone().addScaledVector(axis,along).addScaledVector(bend,height);
 const normal=elbow.clone().sub(shoulder).cross(wrist.clone().sub(elbow)).normalize();
 return{elbow,wrist,normal};
}
function frame(direction:Vector3,normal:Vector3){const x=direction.clone().normalize(),y=normal.clone().addScaledVector(x,-normal.dot(x)).normalize();return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,x.clone().cross(y)));}
/** Map the complete bone frame, not just its pointing axis, to preserve elbow roll. */
export function orientCrowdBone(bone:Bone,bindDirection:Vector3,bindWorld:Quaternion,actorWorld:Quaternion,target:Vector3,bendNormal:Vector3){
 const direction=bindDirection.clone().applyQuaternion(actorWorld).normalize(),forward=new Vector3(0,0,1).applyQuaternion(actorWorld),bindNormal=direction.clone().cross(forward).normalize();
 const desired=target.clone().sub(bone.getWorldPosition(new Vector3())).normalize();
 const world=frame(desired,bendNormal).multiply(frame(direction,bindNormal).invert()).multiply(actorWorld).multiply(bindWorld);
 bone.quaternion.copy(bone.parent!.getWorldQuaternion(new Quaternion()).invert().multiply(world));bone.updateWorldMatrix(false,true);
}
