import {Vector3} from 'three';

// Upper-arm and forearm directions: forward, up, outboard. Forward solving
// prevents wrist targets from flipping the elbow over the back.
const keys=[
 [0,[.85,-.43,.30],[.8,-.6,.05]],
 [.18,[.35,-.75,.56],[.1,-.99,.02]],
 [.38,[-.25,-.75,.61],[-.7,-.7,-.05]],
 [.55,[-.6,-.28,.75],[-.5,.25,.4]],
 [.67,[-.22,.25,.94],[.5,-.1,.86]],
 [.82,[.48,.2,.85],[.92,-.35,-.1]],
 [.94,[.8,.05,.55],[.85,-.5,-.05]],
 [1,[.85,-.43,.30],[.8,-.6,.05]],
] as const;

export function paddleArmPose(shoulder:Vector3,side:number,cycle:number){
 const phase=((cycle%1)+1)%1;
 let segment=1;
 while(phase>keys[segment][0])segment++;
 const a=keys[segment-1],b=keys[segment];
 const u=(phase-a[0])/(b[0]-a[0]),w=u*u*(3-2*u);
 const direction=(j:1|2)=>new Vector3(a[j][0]+(b[j][0]-a[j][0])*w,a[j][1]+(b[j][1]-a[j][1])*w,side*(a[j][2]+(b[j][2]-a[j][2])*w)).normalize();
 const elbow=shoulder.clone().addScaledVector(direction(1),.29);
 const hand=elbow.clone().addScaledVector(direction(2),.29);
 return {hand,elbow};
}
