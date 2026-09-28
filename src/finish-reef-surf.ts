import * as T from 'three';
import {createShoreBreakReef} from './shorebreak-reef';
import {reefLine,reefSlope} from './reef-topography';
import type {BreakId} from './break-profile';
import {computeVertexNormalsFast} from './fast-normals';
/** Small authored peeling sets locate the break behind a judging venue. The
 * spectral ocean handles the surrounding surface, not the surfable gameplay. */
export function createFinishReefSurf(id:BreakId,target:T.Vector3){
 if(id==='desert-point'){
  const fallback=new T.MeshStandardMaterial({color:0x277b86,roughness:.18,side:T.DoubleSide});let yaw=0;
  const surf=createShoreBreakReef({xMin:-170,xMax:170,height:2.65,peelSpeed:13,seaLevel:-target.y,material:fallback,
   place:(x,q,set,out)=>{const z=reefLine(id,target.x+x)-set*48+q-target.z,c=Math.cos(yaw),s=Math.sin(yaw);out.set(x*c-z*s,0,x*s+z*c);}});
  return {root:surf.root,setVenueYaw(value:number){yaw=value;surf.invalidate();},setMaterial(material?:T.Material){surf.setMaterial(material??fallback);},update:surf.update,dispose(){surf.dispose();fallback.dispose();}};
 }
 const root=new T.Group();root.name='Peeling reef sets behind the judges';
 const fallback=new T.MeshStandardMaterial({color:0x277b86,roughness:.18,side:T.DoubleSide});
 const geometries:T.BufferGeometry[]=[],meshes:T.Mesh[]=[];const nx=160,nv=18,slope=reefSlope(id);
 for(let set=0;set<2;set++){
  const p=new Float32Array((nx+1)*(nv+1)*3),foam=new Float32Array((nx+1)*(nv+1)),index:number[]=[];
  for(let x=0;x<nx;x++)for(let v=0;v<nv;v++){const a=x*(nv+1)+v,b=a+nv+1;index.push(a,b,a+1,a+1,b,b+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('foamAmount',new T.BufferAttribute(foam,1));g.setIndex(index);geometries.push(g);const mesh=new T.Mesh(g,fallback);mesh.frustumCulled=false;root.add(mesh);meshes.push(mesh);
 }
 let last=-1,yaw=0;
 return {root,setVenueYaw(value:number){yaw=value;last=-1;},setMaterial(material?:T.Material){meshes.forEach(m=>m.material=material??fallback);},update(time:number){
  if(Math.floor(time*30)===last)return;last=Math.floor(time*30);
  geometries.forEach((g,set)=>{const p=g.attributes.position,foam=g.attributes.foamAmount,head=((time*6+set*160)%340)-170;
   for(let i=0;i<=nx;i++){const x=-170+i/nx*340,wx=target.x+x,crest=Math.exp(-(((x-head)/32)**2)),trail=Math.max(0,Math.min(1,(head-x)/24))*Math.exp(-Math.max(0,head-x)/145),edge=Math.sin(i/nx*Math.PI)**.4;
    for(let j=0;j<=nv;j++){const u=j/nv,q=-18+u*32,face=Math.exp(-(((q+1)/4.7)**2)),height=(.28+crest*1.85)*face*edge;
     const wz=reefLine(id,wx)+set*-48+q,idx=i*(nv+1)+j;
     const z=wz-target.z+crest*Math.exp(-(((q-1)/1.8)**2))*1.1,c=Math.cos(yaw),s=Math.sin(yaw);
     p.setXYZ(idx,x*c-z*s,height-target.y,x*s+z*c);
     foam.setX(idx,(Math.exp(-(((q-1.2)/1.6)**2))*crest+Math.exp(-(((q-4)/5)**2))*trail*.8)*edge);
    }
   }
   p.needsUpdate=true;foam.needsUpdate=true;computeVertexNormalsFast(g);
  });
 },dispose(){geometries.forEach(g=>g.dispose());fallback.dispose();root.removeFromParent();}};
}
