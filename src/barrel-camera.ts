import {Ray,Vector3} from 'three';
import type {SurfCameraInput} from './surf-camera';

/** The drone into the barrel, face-on: `ahead` m down the tube toward the exit (`closer` nearer in deep cover), `eye` m
 * over the rider's feet and `out` m seaward of their line, a `fov`-degree lens (wider in deep cover). */
export const BARREL_DRONE={ahead:3,closer:.6,eye:.85,out:.35,fov:66};
/** A temporary view: the chosen open-face camera is never overwritten. */
export class BarrelCameraRig {
 readonly position=new Vector3();readonly target=new Vector3();
 fov=68;
 private readonly sight=new Ray();
 private readonly a=new Vector3();private readonly b=new Vector3();private readonly c=new Vector3();private readonly hit=new Vector3();
 update({rider,handedness,aspect,forward,depth=0,facing='behind'}:Pick<SurfCameraInput,'rider'|'handedness'|'aspect'>&{forward?:Vector3;depth?:number;
  /** 'ahead': the drone into the barrel (user, Oct 2026, a photo of a rider coming at the lens through the tube): down the
   * tube toward the exit, filming back at the rider's face with the barrel wrapped round him. */facing?:'behind'|'ahead'}){
  // Stay about 2.8 m behind the rider along the tube, below the roof, with just
  // enough shoulder offset to see the opening beside the surfer. No entry easing.
  // Deep cover pulls the lens closer to the rider.
  const deep=Math.max(0,Math.min(1,(depth-.7)/.25)),distance=2.8-deep*1.0;
  const direction=forward?.clone().setY(0).normalize()??new Vector3(1,0,0);
  const along=direction.x<0?-1:1;
  // The surfer is the subject: aim at the chest with a short lead toward the
  // exit. Aiming 3.2 m down the board heading swung the rider out of frame
  // whenever the board angled across the face, because the lens is held on the
  // open side of the back wall and cannot follow that heading shoreward.
  if(facing==='ahead'){
   // A little low and a little seaward of the rider's line, looking back up the tube at the chest: the rider comes
   // at the lens, the lip and the back wall framing him (BARREL_DRONE).
   const ahead=BARREL_DRONE.ahead-deep*BARREL_DRONE.closer;
   this.position.set((rider.x+along*ahead)*handedness,rider.y+BARREL_DRONE.eye,rider.z+BARREL_DRONE.out);
   this.target.set((rider.x-along*.4)*handedness,rider.y+1.05,rider.z+.1);
   this.fov=Math.min(100,2*Math.atan(Math.tan((BARREL_DRONE.fov+deep*10)*Math.PI/360)/Math.min(1,Math.max(.5,aspect)))*180/Math.PI);
   return;
  }
  this.position.set((rider.x-along*distance)*handedness,rider.y+1.15,rider.z+.28);
  this.target.set((rider.x+along*.9)*handedness,rider.y+.95,rider.z+.18+direction.z*.35);
  // Widen the lens on portrait screens instead of moving outside the tube.
  this.fov=Math.min(95,2*Math.atan(Math.tan((68+deep*16)*Math.PI/360)/Math.min(1,Math.max(.5,aspect)))*180/Math.PI);
 }
 /** Test only the nearby columns of the same grid the player sees. The
  * closing foam can bow between the rider and a fixed chase position. Move
  * the lens into the opening first, then shorten it if the corridor closes. */
 clearWave(positions:Float32Array,nx:number,nu:number,stride:number,rider:Vector3,handedness:number){
  const origin=new Vector3(rider.x,rider.y+1.05,rider.z+.25);
  const desired=this.position.clone();desired.x*=handedness;
  const nearest=(eye:Vector3)=>{
   const length=origin.distanceTo(eye);this.sight.set(origin,eye.clone().sub(origin).normalize());
   const lo=Math.min(origin.x,eye.x)-.01,hi=Math.max(origin.x,eye.x)+.01;
   let limit=length;
   const vertex=(out:Vector3,i:number,j:number)=>out.fromArray(positions,(i*(nu+1)+j)*3);
   const triangle=()=>{if(this.sight.intersectTriangle(this.a,this.b,this.c,false,this.hit)){const distance=this.hit.distanceTo(origin);if(distance>.025&&distance<limit)limit=distance;}};
   for(let i=0;i<nx;i+=stride){
    const x0=positions[i*(nu+1)*3],x1=positions[(i+stride)*(nu+1)*3];
    if(Math.max(x0,x1)<lo||Math.min(x0,x1)>hi)continue;
    for(let j=0;j<nu;j+=stride){
     vertex(this.a,i,j);vertex(this.b,i+stride,j);vertex(this.c,i,j+stride);triangle();
     vertex(this.a,i+stride,j);vertex(this.b,i+stride,j+stride);vertex(this.c,i,j+stride);triangle();
    }
   }
   return {length,limit};
  };
  // A modest shoreward shoulder offset clears the back wall without leaving
  // the tube or jumping ahead of the surfer.
  for(let offset=0;offset<=1.501;offset+=.25){
   const eye=desired.clone();eye.z+=offset;
   const {length,limit}=nearest(eye);
   if(limit>=length-.001){this.position.copy(eye);this.position.x*=handedness;return;}
  }
  const {length,limit}=nearest(desired);
  this.position.copy(origin).lerp(desired,Math.max(0,limit-.18)/Math.max(.001,length));
  this.position.x*=handedness;
 }
}
