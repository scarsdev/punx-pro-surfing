import {Ray,Vector3} from 'three';
import type {SurfCameraInput} from './surf-camera';

/** A temporary view: the chosen open-face camera is never overwritten. */
export class BarrelCameraRig {
 readonly position=new Vector3();readonly target=new Vector3();
 fov=68;
 private readonly sight=new Ray();
 private readonly a=new Vector3();private readonly b=new Vector3();private readonly c=new Vector3();private readonly hit=new Vector3();
 update({rider,handedness,aspect,forward,depth=0}:Pick<SurfCameraInput,'rider'|'handedness'|'aspect'>&{forward?:Vector3;depth?:number}){
  // Stay about 2.8 m behind the board, below the roof, with just enough
  // shoulder offset to see the opening beside the surfer. No entry easing.
  const deep=Math.max(0,Math.min(1,(depth-.7)/.25)),distance=2.8-deep*1.0;
  const direction=forward?.clone().setY(0).normalize()??new Vector3(1,0,0);
  // Stay on the open side of the back wall while looking along the actual
  // beachward board line. Deep cover pulls the lens closer to the rider.
  this.position.set((rider.x-direction.x*distance)*handedness,rider.y+1.15,rider.z+Math.max(.28,-direction.z*distance+.28));
  this.target.set((rider.x+direction.x*3.2)*handedness,rider.y+.95,rider.z+direction.z*3.2+.18);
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
