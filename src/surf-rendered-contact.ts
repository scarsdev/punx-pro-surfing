import {BufferGeometry,Triangle,Vector3} from 'three';
/** Nearest point on the actual rendered front-face triangles, in wave-local
 * coordinates. A small x/u neighbourhood avoids a whole-wave raycast. */
export function createRenderedFaceProjector(geometry:BufferGeometry,nx:number,nu:number){
 const triangle=new Triangle(),nearest=new Vector3();
 return (point:Vector3,hint:number)=>{
  const positions=geometry.getAttribute('position'),stride=geometry.index!.count===nx*nu*6?1:2,rows=nx/stride;
  const x=(row:number)=>positions.getX(row*stride*(nu+1));if(x(0)===x(rows))return undefined;
  let lo=0,hi=rows;while(hi-lo>1){const mid=(lo+hi)>>1;if(x(mid)<point.x)lo=mid;else hi=mid;}
  const j0=Math.max(0,Math.floor((hint*nu-16)/stride)*stride),j1=Math.min(Math.floor((2/7)*nu/stride)*stride,Math.ceil((hint*nu+16)/stride)*stride);
  let distance=Infinity;const position=new Vector3(),normal=new Vector3();
  const check=(a:number,b:number,c:number)=>{triangle.a.fromBufferAttribute(positions,a);triangle.b.fromBufferAttribute(positions,b);triangle.c.fromBufferAttribute(positions,c);triangle.closestPointToPoint(point,nearest);const d=point.distanceToSquared(nearest);if(d<distance){distance=d;position.copy(nearest);triangle.getNormal(normal);}};
  for(let row=Math.max(0,lo-2);row<=Math.min(rows-1,lo+2);row++)for(let j=j0;j<j1;j+=stride){const a=row*stride*(nu+1)+j,b=a+stride*(nu+1);check(a,b,a+stride);check(b,b+stride,a+stride);}
  return Number.isFinite(distance)?{position,normal}:undefined;
 };
}
