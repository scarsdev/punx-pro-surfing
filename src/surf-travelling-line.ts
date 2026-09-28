import {Vector3} from 'three';
import type {FaceContact} from './surf-contact';
import {sampleTravellingWave,type WaveSettings} from './wave';

/** Ride velocities are relative to the moving face. Include its shoreward
 * transport when aiming a grounded trim, then keep the board tangent to the
 * wet face. This changes the contact frame, never teleports or accelerates it. */
export function travellingBoardForward(c:FaceContact,heading:number,speed:number,x:number,u:number,time:number,s:WaveSettings,weight=1){
 const relative=c.along.clone().multiplyScalar(Math.cos(heading)).addScaledVector(c.across,Math.sin(heading)).normalize();
 if(weight<=0)return relative;
 const before=sampleTravellingWave(x,u,time-.01,s),after=sampleTravellingWave(x,u,time+.01,s);
 const transport=new Vector3(...after).sub(new Vector3(...before)).multiplyScalar(50);
 transport.addScaledVector(c.normal,-transport.dot(c.normal));
 // Keep steering meaningful at a tail stall; the translating surface must not
 // spin a nearly stationary board to point straight down the face.
 const carried=relative.clone().multiplyScalar(Math.max(4.5,speed)).add(transport).normalize();
 return relative.lerp(carried,Math.max(0,Math.min(1,weight))).normalize();
}
