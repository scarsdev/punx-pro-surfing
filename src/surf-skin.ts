import * as T from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {surferPose} from './surf-pose';
type Pose=ReturnType<typeof surferPose>;
type Part={a:T.Vector3;b:T.Vector3;r:number;end?:number;bulge?:number;depthAxis?:T.Vector3;depth?:number;cloth?:boolean};
const up=new T.Vector3(0,1,0);
function parts(p:Pose):Part[]{
 const chest=p.hip.clone().addScaledVector(p.torsoUp,.32);
 const result:Part[]=[
  {a:p.hip,b:chest,r:.12,end:.175,depthAxis:p.chestFacing,depth:.60},
  {a:chest,b:p.neck.clone().addScaledVector(p.torsoUp,-.12),r:.175,end:.115,depthAxis:p.chestFacing,depth:.60},
  {a:p.neck.clone().addScaledVector(p.torsoUp,-.09),b:p.head,r:.046,end:.043},
  {a:p.head.clone().addScaledVector(p.torsoUp,-.045),b:p.head.clone().addScaledVector(p.torsoUp,.045),r:.077,end:.088,depthAxis:p.chestFacing,depth:1.10},
  {a:p.head.clone().addScaledVector(p.torsoUp,-.045).addScaledVector(p.chestFacing,-.05),b:p.head.clone().addScaledVector(p.chestFacing,-.09),r:.036,end:.021},
 ];
 for(let i=0;i<2;i++)result.push(
  {a:p.hip,b:p.sockets[i],r:.115,cloth:true},
  {a:p.sockets[i],b:p.knees[i],r:.095,end:.052,bulge:.012,cloth:true},
  {a:p.knees[i],b:p.feet[i],r:.047,end:.029,bulge:.025},
  {a:p.neck.clone().addScaledVector(p.torsoUp,-.15),b:p.shoulders[i],r:.054,end:.064},
  {a:p.shoulders[i],b:p.elbows[i],r:.061,end:.034,bulge:.010},
  {a:p.elbows[i],b:p.hands[i],r:.036,end:.023,bulge:.011},
  {a:p.hands[i],b:p.hands[i].clone().addScaledVector(p.handDirections[i],.095),r:.033,end:.027,depthAxis:p.handNormals[i],depth:.55},
  {a:p.hands[i],b:p.hands[i].clone().addScaledVector(new T.Vector3().crossVectors(p.handDirections[i],p.handNormals[i]).normalize(),i===0?.045:-.045).addScaledVector(p.handDirections[i],.025),r:.019,end:.014},
  {a:p.feet[i],b:p.feet[i].clone().addScaledVector(p.footDirections[i],.13),r:.035,end:.041,depthAxis:p.footNormals[i],depth:.65});
 return result;
}
function distance(v:T.Vector3,p:Part){
 const x=p.b.x-p.a.x,y=p.b.y-p.a.y,z=p.b.z-p.a.z;
 const t=T.MathUtils.clamp(((v.x-p.a.x)*x+(v.y-p.a.y)*y+(v.z-p.a.z)*z)/Math.max(1e-9,x*x+y*y+z*z),0,1);
 const dx=v.x-p.a.x-x*t,dy=v.y-p.a.y-y*t,dz=v.z-p.a.z-z*t;
 const axial=p.depthAxis?dx*p.depthAxis.x+dy*p.depthAxis.y+dz*p.depthAxis.z:0;
 const scale=p.depth??1;
 const radius=p.r+((p.end??p.r)-p.r)*t+(p.bulge??0)*Math.sin(Math.PI*t);
 return Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz+axial*axial*(1/(scale*scale)-1)))-radius;
}
/** A fused implicit surface, welded before skinning: no separate joint balls. */
export function createSkinnedSurfer(){
 const bind=surferPose(new T.Vector3(),new T.Vector3(1,0,0),up,new T.Vector3(0,0,1),0,.15,0,.5);
 // Generate and bind with arms clear of the rib cage. A riding pose can put
 // the forearms inside the torso's implicit field, welding a web of skin
 // across the armpit that no animation can subsequently bend correctly.
 for(let i=0;i<2;i++){
  const outward=bind.shoulderAxis.clone().multiplyScalar(i===0?-1:1);
  const direction=outward.multiplyScalar(.82).addScaledVector(bind.torsoUp,-.57).normalize();
  bind.elbows[i].copy(bind.shoulders[i]).addScaledVector(direction,.29);
  bind.hands[i].copy(bind.elbows[i]).addScaledVector(direction,.29);
  bind.handDirections[i].copy(direction);
 }
 const rest=parts(bind),bones=rest.map((_,i)=>{const b=new T.Bone();b.name=`surf-joint-${i}`;return b;});
 const root=new T.Group();bones.forEach(b=>root.add(b));
 const face=new T.Group(),details:T.BufferGeometry[]=[],eyeMaterial=new T.MeshStandardMaterial({color:0x352820,roughness:.8});root.add(face);
 for(const sign of [-1,1]){
  const g=new T.SphereGeometry(1,10,8);details.push(g);
  const eye=new T.Mesh(g,eyeMaterial);eye.scale.set(.008,.004,.003);eye.position.set(sign*.029,.009,-.083);face.add(eye);
 }
 function poseBones(p:Pose){parts(p).forEach((part,i)=>{bones[i].position.copy(part.a);const d=part.b.clone().sub(part.a).normalize();const depthAxis=part.depthAxis??p.chestFacing;let depth=depthAxis.clone().addScaledVector(d,-depthAxis.dot(d));if(depth.lengthSq()<.001)depth=p.shoulderAxis.clone().addScaledVector(d,-p.shoulderAxis.dot(d));depth.normalize();const width=new T.Vector3().crossVectors(d,depth).normalize();bones[i].quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(width,d,depth));});root.updateMatrixWorld(true);}
 poseBones(bind);
 const field=(v:T.Vector3)=>rest.reduce((a,p)=>{const b=distance(v,p),h=Math.max(.04-Math.abs(a-b),0)/.04;return Math.min(a,b)-h*h*.01;},100);
 const positions:number[]=[],step=.025;
 const bounds=new T.Box3();rest.forEach(p=>{bounds.expandByPoint(p.a);bounds.expandByPoint(p.b);});bounds.expandByScalar(.22);
 const corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
 const tets=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
 const edges=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
 for(let x=bounds.min.x;x<bounds.max.x;x+=step)for(let y=bounds.min.y;y<bounds.max.y;y+=step)for(let z=bounds.min.z;z<bounds.max.z;z+=step){
  const vs=corners.map(c=>new T.Vector3(x+c[0]*step,y+c[1]*step,z+c[2]*step)),ds=vs.map(field);
  for(const tet of tets){
   const hits:T.Vector3[]=[];
   for(const [a,b] of edges){const i=tet[a],j=tet[b];if((ds[i]<0)!==(ds[j]<0))hits.push(vs[i].clone().lerp(vs[j],ds[i]/(ds[i]-ds[j])));}
   if(hits.length<3)continue;
   const center=hits.reduce((a,b)=>a.add(b),new T.Vector3()).multiplyScalar(1/hits.length),e=.001;
   const normal=new T.Vector3(...([0,1,2].map(axis=>{const d=new T.Vector3().setComponent(axis,e);return field(center.clone().add(d))-field(center.clone().sub(d));}) as [number,number,number])).normalize();
   const axis=hits[0].clone().sub(center).normalize(),cross=new T.Vector3().crossVectors(normal,axis);
   hits.sort((a,b)=>Math.atan2(a.clone().sub(center).dot(cross),a.clone().sub(center).dot(axis))-Math.atan2(b.clone().sub(center).dot(cross),b.clone().sub(center).dot(axis)));
   for(let i=1;i<hits.length-1;i++)for(const v of [hits[0],hits[i],hits[i+1]])positions.push(v.x,v.y,v.z);
  }
 }
 const raw=new T.BufferGeometry();raw.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 const geometry=mergeVertices(raw,1e-5);raw.dispose();geometry.computeVertexNormals();
 const indices:number[]=[],weights:number[]=[],colors:number[]=[],v=new T.Vector3(),skin=new T.Color(0xc8916c),shorts=new T.Color(0x203d4b);
 const attr=geometry.getAttribute('position');
 for(let i=0;i<attr.count;i++){
  v.fromBufferAttribute(attr,i);
  const ranked=rest.map((p,j)=>({j,d:distance(v,p)})).sort((a,b)=>a.d-b.d);
  // Only adjacent anatomical segments may share weights; proximity alone
  // must not let a wrist pull the ribs or an elbow drag the opposite arm.
  const links=[[1,5,14],[0,2,8,17],[1,3],[2,4],[3],
   [0,6],[5,7],[6,13],[1,9],[8,10],[9,11,12],[10,12],[10,11],[7],
   [0,15],[14,16],[15,22],[1,18],[17,19],[18,20,21],[19,21],[19,20],[16]];
  const primary=ranked[0].j;
  const near=ranked.filter(n=>n.j===primary||links[primary].includes(n.j)).slice(0,4);
  while(near.length<4)near.push({...near[0],d:near[0].d+10});
  const w=near.map(n=>Math.exp(-(n.d-near[0].d)*65)),sum=w.reduce((a,b)=>a+b,0);
  indices.push(...near.map(n=>n.j));weights.push(...w.map(n=>n/sum));
  const clothed=rest[near[0].j].cloth&&v.y>bind.hip.y-.26||near[0].j===0&&v.y<bind.hip.y+.025;
  const c=clothed?shorts:skin;colors.push(c.r,c.g,c.b);
 }
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.68});
 const mesh=new T.SkinnedMesh(geometry,material);root.add(mesh);mesh.bind(new T.Skeleton(bones));mesh.frustumCulled=false;
 return {root,mesh,update(p:Pose,_q:T.Quaternion,headYaw=0){poseBones(p);const turn=new T.Quaternion().setFromAxisAngle(p.torsoUp,headYaw);for(const i of [3,4]){bones[i].position.sub(p.head).applyQuaternion(turn).add(p.head);bones[i].quaternion.premultiply(turn);}face.position.copy(p.head);face.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(p.shoulderAxis,p.torsoUp,p.chestFacing)).premultiply(turn);root.updateMatrixWorld(true);},dispose(){root.removeFromParent();geometry.dispose();material.dispose();mesh.skeleton.dispose();details.forEach(g=>g.dispose());eyeMaterial.dispose();}};
}
