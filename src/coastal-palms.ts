import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
/** Coconut silhouette: swept trunk, drooping pinnate fronds and fruit crown. */
export function palmGeometry(){
 const trunk=new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0,0,0),new T.Vector3(.12,2,0),new T.Vector3(.45,4.4,.1),new T.Vector3(.9,6.7,.24)]),10,.10,6,false);
 const vertices:number[]=[],indices:number[]=[];
 const top=new T.Vector3(.9,6.7,.24);
 function triangle(a:T.Vector3,b:T.Vector3,c:T.Vector3){const n=vertices.length/3;vertices.push(...a,...b,...c);indices.push(n,n+1,n+2);}
 for(let leaf=0;leaf<9;leaf++){
  const angle=leaf*Math.PI*2/9,forward=new T.Vector3(Math.cos(angle),0,Math.sin(angle)),side=new T.Vector3(-forward.z,0,forward.x);
  const at=(t:number)=>top.clone().addScaledVector(forward,t*3.15).add(new T.Vector3(0,1.15*Math.sin(t*Math.PI)-1.35*t*t,0));
  for(let j=0;j<10;j++){const t=j/10,next=(j+1)/10,a=at(t),b=at(next),width=.12*Math.sin((t+.1)*Math.PI);triangle(a.clone().addScaledVector(side,-width),b,a.clone().addScaledVector(side,width));
   if(j>0&&j<9)for(const sign of [-1,1]){const tip=at(t+.15).addScaledVector(side,sign*.70*Math.sin(t*Math.PI)).add(new T.Vector3(0,-.23,0));triangle(a,b,tip);}
  }
 }
 const fronds=new T.BufferGeometry();fronds.setAttribute('position',new T.Float32BufferAttribute(vertices,3));fronds.setIndex(indices);fronds.computeVertexNormals();
 const parts:T.BufferGeometry[]=[];for(let i=0;i<4;i++){const fruit=new T.SphereGeometry(.13,6,4);fruit.translate(.9+Math.sin(i*2)*.16,6.55,.24+Math.cos(i*2)*.16);parts.push(fruit);}const coconuts=mergeGeometries(parts)!;parts.forEach(g=>g.dispose());
 return {trunk,fronds,coconuts};
}
