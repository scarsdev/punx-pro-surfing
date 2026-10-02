import {Matrix4,Quaternion,Vector3} from 'three';
import {sampleTravellingWave,type WaveSettings} from './wave';
import {boardBottom} from './surf-board';
import type {TailFlairState} from './surf-tail-flair';

/** The front-face tangent reverses as the roof curls. Establish shoreward
 * from the apron instead, so +local X is ALWAYS the nose over the face.
 * The board centre rests on the crown; the negative-X tail is offshore. */
export function tailFlairFrame(x:number,time:number,s:WaveSettings,f:TailFlairState){
 const crest=new Vector3(...sampleTravellingWave(x,2/7,time,s));
 const along=new Vector3(...sampleTravellingWave(x+.02,2/7,time,s)).sub(new Vector3(...sampleTravellingWave(x-.02,2/7,time,s)));along.y=0;along.normalize();
 const face=new Vector3(...sampleTravellingWave(x,1/7,time,s)).sub(crest);face.y=0;face.addScaledVector(along,-face.dot(along)).normalize();
 const up=new Vector3(0,1,0);
 // A tail blast keeps rotating: point the nose along its heading (0 along the
 // wave, -pi/2 down the face) instead of straight down the face.
 const nose=(f.mode==='blast'||f.mode==='snap'||f.mode==='carve360')&&f.heading!==undefined?along.clone().multiplyScalar(Math.cos(f.heading)).addScaledVector(face,-Math.sin(f.heading)).normalize():face;
 const side=new Vector3().crossVectors(nose,up).normalize();
 const orientation=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(nose,up,side));
 // Signed nose/tail rocking about the lip: positive balance drops the nose,
 // negative eases the nose pressure. Keep the tail above the nose throughout
 // the slide, including the edge of the balance range.
 orientation.multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),f.pitch-Math.max(-1.1,Math.min(1.1,f.balance))*.18));
 orientation.multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-.08));
 const position=crest.clone().sub(new Vector3(0,boardBottom(0),0).applyQuaternion(orientation));
 return {position,orientation,face,along,crest};
}
export function tailFlairFollow(position:Vector3,along:Vector3,face:Vector3,handedness:number){
 const camera=position.clone().addScaledVector(along,-6.5).addScaledVector(face,3);camera.y+=3.2;
 const target=position.clone().addScaledVector(along,.7);target.y+=.65;
 camera.x*=handedness;target.x*=handedness;
 return {position:camera,target};
}
