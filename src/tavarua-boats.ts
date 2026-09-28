import * as T from 'three';
import {tavaruaBeachHeight} from './tavarua-island';
import type {FinishVenueKit} from './finish-venue-kit';

/** Moored Fiji skiffs: shaped fibreglass hulls, bench seats and outboards. */
export function buildTavaruaBoats(kit:FinishVenueKit){
 const {part,box,rod}=kit,waterY=-tavaruaBeachHeight(0,0);
 for(const [x,z,yaw,tint] of [[15,-15,-.20,0x309eab],[23,-24,.28,0x356b9b],[-25,-30,-.5,0xc68c62]] as const){
  const v:number[]=[],indices:number[]=[],segments=28;
  for(let i=0;i<=segments;i++){
   const u=i/segments,zz=(u-.5)*5.7,width=.86*Math.sin(Math.PI*u)**.42*(.7+.3*u);
   v.push(-width,.50+u*u*.28,zz,-width*.68,.06,zz,width*.68,.06,zz,width,.50+u*u*.28,zz);
   if(i<segments)for(let j=0;j<3;j++){const a=i*4+j,b=a+4;indices.push(a,b,a+1,b,b+1,a+1);}
  }
  const hull=new T.BufferGeometry();hull.setAttribute('position',new T.Float32BufferAttribute(v,3));hull.setIndex(indices);hull.computeVertexNormals();hull.rotateY(yaw);part(hull,0xf5f0da,[x,waterY,z]);
  const point=(xx:number,yy:number,zz:number)=>[x+xx*Math.cos(yaw)+zz*Math.sin(yaw),waterY+yy,z-xx*Math.sin(yaw)+zz*Math.cos(yaw)];
  function b(size:number[],at:number[],color:number){const g=new T.BoxGeometry(...size as [number,number,number]);g.rotateY(yaw);part(g,color,point(...at as [number,number,number]));}
  b([1.05,.09,3.8],[0,.13,0],0x9db4aa);
  for(const zz of [-1.55,-.10,1.2])b([1.35,.13,.43],[0,.52,zz],0xf5e6ba);
  for(const side of [-1,1])for(let i=0;i<segments;i++){const a=i/segments,b=(i+1)/segments;const width=(u:number)=>side*.86*Math.sin(Math.PI*u)**.42*(.7+.3*u);rod(point(width(a),.51+a*a*.28,(a-.5)*5.7),point(width(b),.51+b*b*.28,(b-.5)*5.7),.038,tint);}
  b([.42,.67,.38],[0,.46,-2.72],0x293c49);b([.12,.78,.16],[0,-.04,-2.78],0x52606a);
  if(x>20){for(const side of [-1,1])for(const zz of [-1.5,.8])rod(point(side*.68,.55,zz),point(side*.68,2.10,zz),.025,0xd4dfd7);b([1.8,.09,2.8],[0,2.12,-.25],tint);}
  const bow=point(0,.72,2.75),anchor=[x-1,tavaruaBeachHeight(x-1,z+8)-tavaruaBeachHeight(0,0)+.10,z+8];
  rod(bow,anchor,.017,0xbca67c);rod([anchor[0],anchor[1]-.2,anchor[2]],[anchor[0],anchor[1]+.38,anchor[2]],.047,0x80694f);
 }
}
