import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

type Locale='cloudbreak'|'jbay'|'snapper'|'hts'|'desert-point'|'teahupoo';
/** Metre-scale beach props. Material batches keep the strandline inexpensive.
 * Placement is art direction, not a surveyed inventory of the real beach. */
export function createBeachDressing(id:Locale,ground:(x:number,z:number)=>number,face=1){
 const root=new T.Group();root.name=`${id} · shells, strandline and beach equipment`;
 const batches=new Map<number,T.BufferGeometry[]>(),owned:T.BufferGeometry[]=[],mats:T.Material[]=[];
 const tropical=!['jbay','snapper'].includes(id);
 let seed=id.split('').reduce((a,c)=>a+c.charCodeAt(0),27);
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
 function add(g:T.BufferGeometry,color:number,x:number,y:number,z:number,rotation=new T.Euler()){
  g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(rotation));g.translate(x,y,z);
  // Normalize mixed primitive/custom buffers before material merging.
  const p=g.index?g.toNonIndexed():g;if(p!==g)g.dispose();p.deleteAttribute('uv');
  if(!batches.has(color))batches.set(color,[]);batches.get(color)!.push(p);
 }
 function ellipsoid(x:number,y:number,z:number,s:number[],c:number){const g=new T.SphereGeometry(1,12,8);g.scale(s[0],s[1],s[2]);add(g,c,x,y,z);}
 function rod(a:T.Vector3,b:T.Vector3,r:number,c:number){const d=b.clone().sub(a),g=new T.CylinderGeometry(r,r,d.length(),7);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));const p=a.clone().add(b).multiplyScalar(.5);add(g,c,p.x,p.y,p.z);}
 function shell(x:number,z:number,size:number,angle:number){
  const vertices:number[]=[],segments=20,rings=6;
  const at=(i:number,j:number)=>{const t=i/segments*Math.PI,rad=j/rings;return new T.Vector3(Math.cos(t)*rad*size,(.18*Math.sin(rad*Math.PI)+.035*Math.cos(t*20)*rad)*size,Math.sin(t)*rad*size);};
  for(let i=0;i<segments;i++)for(let j=0;j<rings;j++){const a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1);vertices.push(...a,...c,...b,...b,...c,...d);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();add(g,[0xead7b2,0xc8ae8f,0xf3e6d0][Math.floor(random()*3)],x,ground(x,z)+.016,z,new T.Euler(0,angle,0));
 }
 // Organic clusters outside the athlete's centre lane; never confetti over it.
 for(let i=0;i<115;i++){
  const side=i%2?1:-1,x=side*(1.65+random()*5.6),z=face*(1.2+random()*5.1);
  shell(x,z,.045+random()*.12,random()*Math.PI*2);
 }
 for(let i=0;i<(tropical?7:9);i++){
  const x=(i%2?1:-1)*(2.1+random()*4.5),z=face*(2.4+random()*3.3),y=ground(x,z);
  if(tropical){
   // Split fibrous shell with exposed white flesh and a missing bite-shaped arc.
   const r=.12+random()*.065,rot=new T.Euler(random()*.5,random()*6,.25);
   const husk=new T.SphereGeometry(r,16,10,.18,Math.PI*1.76,Math.PI/2,Math.PI/2);husk.scale(1,.82,1);add(husk,0x795237,x,y+r*.72,z,rot);
   const flesh=new T.SphereGeometry(r*.87,16,10,.18,Math.PI*1.76,Math.PI/2,Math.PI/2);flesh.scale(1,.76,1);add(flesh,0xf3e6d0,x,y+r*.76,z,rot);

  }else{
   // Dark kelp ribbons and weathered timber suit the temperate tour stops.
   for(let k=0;k<3;k++){const curve=new T.CatmullRomCurve3([new T.Vector3(x,y+.025,z),new T.Vector3(x+.16,y+.035,z+.15*k),new T.Vector3(x+.42,y+.02,z+.13*k)]);add(new T.TubeGeometry(curve,9,.014,4),0x665e38,0,0,0);}
  }
 }
 for(let i=0;i<14;i++){
  const x=(i%2?1:-1)*(2.2+random()*4),z=face*(2+random()*4),y=ground(x,z),len=.22+random()*.62,angle=random()*Math.PI;
  const radius=tropical?.045:.026,g=new T.CylinderGeometry(radius,radius*.82,len,9,1,true,0,Math.PI*1.3);
  g.rotateZ(Math.PI/2);add(g,0xb39465,x,y+radius*.6,z,new T.Euler(0,angle,0));
  if(tropical)for(const offset of [-.3,.3]){const ring=new T.TorusGeometry(radius,.007,4,9,Math.PI*1.3);ring.rotateY(Math.PI/2);ring.translate(offset*len,0,0);add(ring,0x795237,x,y+radius*.6,z,new T.Euler(0,angle,0));}
 }
 // A parked rescue ski: tapered chine hull, recessed footwells, saddle, bars,
 // stern tow eye and foam rescue sled. Built in local coordinates then rotated.
 function ski(x:number,z:number,yaw:number,color:number){
  const y=ground(x,z),transform=new T.Matrix4().compose(new T.Vector3(x,y+.10,z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw),new T.Vector3(1,1,1));
  const local=(g:T.BufferGeometry,c:number)=>{g.applyMatrix4(transform);add(g,c,0,0,0);};
  const hull=(height:number)=>{
   const rings=[[-1.45,.12,.16],[-1.05,.57,0],[-.25,.64,-.03],[.65,.49,.04],[1.4,.05,.28]],v:number[]=[],ix:number[]=[];
   rings.forEach(([zz,w,lift])=>{v.push(-w,.28+lift,zz,-w*.72,lift,zz,w*.72,lift,zz,w,.28+lift,zz,0,height+lift,zz);});
   for(let r=0;r<4;r++)for(let j=0;j<5;j++){const a=r*5+j,b=r*5+(j+1)%5,c=a+5,d=b+5;ix.push(a,b,c,b,d,c);}
   ix.push(0,2,1,0,3,2,0,4,3,20,21,22,20,22,23,20,23,24);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();return g;
  };
  local(hull(.32),0x27383d);const deck=hull(.45);deck.scale(.93,.58,.96);deck.translate(0,.26,0);local(deck,color);
  const shape=(s:number[],p:number[],c:number)=>{const g=new T.SphereGeometry(1,18,10);g.scale(s[0],s[1],s[2]);g.translate(p[0],p[1],p[2]);local(g,c);};
  shape([.26,.18,.67],[0,.63,-.27],0x333b3b);shape([.28,.13,.35],[0,.66,.45],color);
  for(const side of [-1,1]){const well=new T.BoxGeometry(.19,.035,1.34);well.translate(side*.40,.44,-.30);local(well,0x333b3b);for(let i=0;i<7;i++){const grip=new T.BoxGeometry(.18,.018,.024);grip.translate(side*.40,.465,-.85+i*.17);local(grip,0x637270);}}
  const stem=new T.CylinderGeometry(.045,.055,.34,8);stem.rotateX(-.4);stem.translate(0,.86,.48);local(stem,0x27383d);
  const bar=new T.CylinderGeometry(.04,.04,.66,9);bar.rotateZ(Math.PI/2);bar.translate(0,1,.42);local(bar,0x27383d);
  const eye=new T.TorusGeometry(.09,.021,6,12);eye.translate(0,.34,-1.38);local(eye,0xbac4bf);
  const sled=new T.BoxGeometry(.95,.12,1.38,1,1,1);sled.translate(0,.02,-2.37);local(sled,0xe3b052);
  for(const side of [-1,1])for(const zz of [-2.8,-2.3,-1.9]){const h=new T.TorusGeometry(.09,.018,5,10,Math.PI);h.rotateX(Math.PI/2);h.translate(side*.43,.095,zz);local(h,0x27383d);}
 }
 const colors:Record<Locale,number>={cloudbreak:0xd9b55b,jbay:0xd8d7c6,snapper:0xd35736,hts:0x739e91,'desert-point':0x849489,teahupoo:0xc84c35};
 ski(-3.6,face*2.7,-face*1.05,colors[id]);
 if(id==='cloudbreak'||id==='teahupoo')ski(4.4,face*2.7,face*.92,0xc5d3c7);
 // Venue-specific working beach details, kept beyond the presentation lane.
 if(id==='snapper'){
  for(const side of [-1,1]){const x=side*8,z=1,y=ground(x,z);rod(new T.Vector3(x,y,z),new T.Vector3(x,y+2.3,z),.028,0xe3b052);for(let band=0;band<2;band++){const flag=new T.PlaneGeometry(.62,.26);add(flag,band?0xe3b052:0xd35736,x+.31,y+2.05-band*.26,z);}}
 }
 if(id==='hts'||id==='desert-point'){
  const x=-8,z=3,y=ground(x,z),span=id==='hts'?2.8:3.6;
  for(const dx of [-span/2,span/2])rod(new T.Vector3(x+dx,y,z),new T.Vector3(x+dx,y+1.35,z),.045,0xb39465);
  rod(new T.Vector3(x-span/2,y+1.28,z),new T.Vector3(x+span/2,y+1.28,z),.055,0xb39465);
  for(let i=0;i<3;i++){
   if(id==='hts'){const paddle=new T.SphereGeometry(1,12,8);paddle.scale(.14,.43,.024);add(paddle,0x795237,x-.65+i*.6,y+.5,z+.1);rod(new T.Vector3(x-.65+i*.6,y+.65,z+.1),new T.Vector3(x-.65+i*.6,y+1.7,z+.1),.022,0xb39465);}
   else {const mat=new T.PlaneGeometry(.72,1,6,6),pos=mat.attributes.position;for(let v=0;v<pos.count;v++)pos.setZ(v,Math.sin(pos.getX(v)*14)*.025);mat.computeVertexNormals();add(mat,i%2?0x739e91:0xb39465,x-1+i*.92,y+.77,z+.04);}
  }
 }
 if(id==='teahupoo'){
  for(let i=0;i<22;i++){const x=-7+random()*2,z=2+random()*4,y=ground(x,z);ellipsoid(x,y+.04,z,[.11+random()*.1,.055,.08],0x454b49);}
  for(let i=0;i<5;i++){const rope=new T.TorusGeometry(.20+i*.033,.012,5,24);rope.rotateX(Math.PI/2);add(rope,0xb39465,-5,ground(-5,3)+.025,3);}
 }
 for(const [color,parts] of batches){const g=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());if(!g)continue;owned.push(g);const m=new T.MeshStandardMaterial({color,roughness:color===colors[id]?.4:.88,side:T.DoubleSide});mats.push(m);const mesh=new T.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}
 root.userData.detailBatches=root.children.length;
 return {root,dispose(){owned.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());root.removeFromParent();}};
}
