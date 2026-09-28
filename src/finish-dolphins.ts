import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** A three-dolphin pod breaches in staggered arcs beyond the beach arrival. */
export function dolphinFlight(t:number,index:number){
 const phase=((t-2-index*1.9)%9.4+9.4)%9.4,u=phase/2.6,visible=u<=1;
 return {visible,u,x:-1+index*2+(u-.5)*9,y:visible?Math.sin(u*Math.PI)*3.3-.65:-2,z:-20-index*2,pitch:Math.atan2(3.3*Math.PI*Math.cos(u*Math.PI),9)};
}
export function createFinishDolphins(waterLocalY:number){
 const root=new T.Group();root.name='Dolphins celebrating offshore';const parts:T.BufferGeometry[]=[];
 const skin=new T.MeshStandardMaterial({color:0xffffff,roughness:.29,metalness:.04,vertexColors:true}),eyeMat=new T.MeshBasicMaterial({color:0x122d36});
 const body=new T.SphereGeometry(1,22,14),p=body.attributes.position,colors:number[]=[];
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),t=(x+1)/2,taper=.50+.50*Math.sin(t*Math.PI*.86);p.setXYZ(i,x*1.03,y*.31*taper,z*.32*taper);const c=new T.Color(y<-.1?0xd8e8dc:0x67919e);colors.push(c.r,c.g,c.b);}
 body.setAttribute('color',new T.Float32BufferAttribute(colors,3));body.computeVertexNormals();parts.push(body);
 function ellipsoid(size:number[],at:number[],color:number){const g=new T.SphereGeometry(1,14,8);g.scale(...size as [number,number,number]);g.translate(...at as [number,number,number]);const c=new T.Color(color),a=[];for(let i=0;i<g.attributes.position.count;i++)a.push(c.r,c.g,c.b);g.setAttribute('color',new T.Float32BufferAttribute(a,3));parts.push(g);}
 ellipsoid([.43,.095,.13],[1.0,-.035,0],0x90b9be);ellipsoid([.39,.23,.24],[.69,.055,0],0x83aeb7);
 function fin(vertices:number[],color:number){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex([0,1,2,2,1,0]);const c=new T.Color(color);g.setAttribute('color',new T.Float32BufferAttribute([...c,...c,...c],3));g.computeVertexNormals();parts.push(g);}
 fin([-.32,.19,0,.08,.73,0,.38,.23,0],0x567d88);
 for(const side of [-1,1])fin([.23,-.06,side*.21,-.43,-.23,side*.69,-.22,-.15,side*.21],0x668f99);
 const unindexed=parts.map(g=>{const n=g.index?g.toNonIndexed():g.clone();n.deleteAttribute('uv');return n;});const bodyGeo=mergeGeometries(unindexed,false)!;[...parts,...unindexed].forEach(g=>g.dispose());
 const tailGeo=new T.BufferGeometry();tailGeo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.45,.05,-.55,-.55,.01,-.16,0,0,0,-.55,.01,.16,-.45,.05,.55],3));tailGeo.computeVertexNormals();const tailMat=new T.MeshStandardMaterial({color:0x69949f,roughness:.3,side:T.DoubleSide});
 const eyeGeo=new T.SphereGeometry(.029,7,5),pod:T.Group[]=[],tails:T.Mesh[]=[];
 for(let i=0;i<3;i++){const d=new T.Group();d.add(new T.Mesh(bodyGeo,skin));const tail=new T.Mesh(tailGeo,tailMat);tail.position.x=-.99;d.add(tail);tails.push(tail);
  for(const side of [-1,1]){const eye=new T.Mesh(eyeGeo,eyeMat);eye.position.set(.84,.10,side*.22);d.add(eye);}root.add(d);pod.push(d);}
 const splashGeo=new T.TorusGeometry(1,.018,4,32),splashMat=new T.MeshBasicMaterial({color:0xd6fff8,transparent:true,opacity:.65,depthWrite:false});
 const rings=pod.map(()=>{const ring=new T.Mesh(splashGeo,splashMat.clone());ring.rotation.x=-Math.PI/2;root.add(ring);return ring;});
 return {root,update(t:number){pod.forEach((d,i)=>{const f=dolphinFlight(t,i);d.visible=f.visible;d.position.set(f.x,waterLocalY+f.y,f.z);d.rotation.z=f.pitch;tails[i].rotation.z=Math.sin(t*7+i)*.20;
  const ring=rings[i],fade=f.u<.2?1-f.u/.2:f.u>.8&&f.u<1.3?1-(f.u-.8)/.5:0;ring.visible=fade>0;ring.position.set(f.u<.2?-1+i*2-4.5:-1+i*2+4.5,waterLocalY+.04,f.z);ring.scale.setScalar(.6+(1-fade)*1.6);(ring.material as T.MeshBasicMaterial).opacity=fade*.65;});},dispose(){bodyGeo.dispose();tailGeo.dispose();eyeGeo.dispose();splashGeo.dispose();skin.dispose();tailMat.dispose();eyeMat.dispose();splashMat.dispose();rings.forEach(r=>(r.material as T.Material).dispose());root.removeFromParent();}};
}
