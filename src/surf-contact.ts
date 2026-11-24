import {Vector3} from 'three';
import {travellingWaveSampler, type WaveSettings} from './wave';

// Only the ocean apron and front face. Never search the folded roof/lip/back.
export const FACE_MIN=0, FACE_MAX=2/7;
export interface FaceContact {position:Vector3; normal:Vector3; along:Vector3; across:Vector3; u:number; distance:number; valid:boolean}
export function faceContact(x:number,u:number,time:number,s:WaveSettings):FaceContact{
 u=Math.max(FACE_MIN,Math.min(FACE_MAX,u));
 // (Each crest column built once for its points: travellingWaveSampler.)
 const sample=travellingWaveSampler(time,s),at=(xx:number,uu:number)=>new Vector3(...sample(xx,uu));
 const position=at(x,u),along=at(x+.02,u).sub(at(x-.02,u)).normalize();
 const du=at(x,Math.min(FACE_MAX,u+.0001)).sub(at(x,Math.max(FACE_MIN,u-.0001)));
 const normal=new Vector3().crossVectors(along,du).normalize();
 const across=new Vector3().crossVectors(normal,along).normalize();
 return {position,normal,along,across,u,distance:0,valid:normal.lengthSq()>.9};
}
/** Local projection with a previous face parameter: cannot snap across to roof. */
export function projectToFace(point:Vector3,hint:number,time:number,s:WaveSettings):FaceContact{
 hint=Math.max(FACE_MIN,Math.min(FACE_MAX,hint));
 const lo=Math.max(FACE_MIN,hint-.055),hi=Math.min(FACE_MAX,hint+.055);
 const sample=travellingWaveSampler(time,s),error=(u:number)=>{const p=sample(point.x,u);return (p[1]-point.y)**2+(p[2]-point.z)**2;};
 let best=lo,score=Infinity;
 for(let i=0;i<=24;i++){const u=lo+(hi-lo)*i/24,e=error(u);if(e<score){score=e;best=u;}}
 let a=Math.max(lo,best-(hi-lo)/24),b=Math.min(hi,best+(hi-lo)/24);
 for(let i=0;i<18;i++){const l=a+(b-a)/3,r=b-(b-a)/3;if(error(l)<error(r))b=r;else a=l;}
 const contact=faceContact(point.x,(a+b)/2,time,s);
 contact.distance=point.distanceTo(contact.position);contact.valid=contact.valid&&contact.distance<.6;
 return contact;
}
