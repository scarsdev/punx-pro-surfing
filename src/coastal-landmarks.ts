import {snapperMapLength,snapperMapToWorld,SNAPPER_GROYNE,SNAPPER_FEATURES} from './snapper-map';
import * as THREE from 'three';
import {roughDiffuse} from './rough-diffuse';
import type {BreakId} from './break-profile';
import {reefLine,reefNoise,sampleReef,coastalShoreOffset,snapperLayout,teahupooVillage,teahupooCreekX} from './reef-topography';
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
type Instance={p:THREE.Vector3;s:THREE.Vector3;rot?:number;color?:number};
/** Small place-specific landmarks, sharing the bathymetry's coordinate helpers.
 * Visual geometry only. Own and release every allocated resource. */
export function createCoastalLandmarks(id:BreakId,length:number){
 const root=new THREE.Group();root.name=`${id}: second-pass coastal landmarks`;
 const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
 const geo=<T extends THREE.BufferGeometry>(g:T)=>{geometries.add(g);return g;};
 const mat=(color:number)=>{const m=new THREE.MeshStandardMaterial({color,roughness:.87});materials.add(m);return m;};
 const box=geo(new THREE.BoxGeometry(1,1,1)),neutral=mat(0xffffff);
 // The groyne's stone, its crest and the contour path (not the cars and boats): EON rough diffuse on HIGH.
 const stone=roughDiffuse(new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.87}),'rock');materials.add(stone);
 const ground=(x:number,v:number)=>V(x,sampleReef(id,x,reefLine(id,x)+v,length).height,reefLine(id,x)+v);
 function batch(name:string,g:THREE.BufferGeometry,m:THREE.Material,items:Instance[],parent:THREE.Group=root){
  if(!items.length)return;const mesh=new THREE.InstancedMesh(g,m,items.length),o=new THREE.Object3D();mesh.name=name;
  items.forEach((a,i)=>{o.position.copy(a.p);o.scale.copy(a.s);o.rotation.set(0,a.rot??0,0);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);if(a.color!==undefined)mesh.setColorAt(i,new THREE.Color(a.color));});
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();parent.add(mesh);return mesh;
 }
 function slab(name:string,outline:number[][],top:number,color:number,rock=false){
  // Jagged layered extrusion in x/v, with different sunlit and weathered faces.
  const points=outline.map(([x,v])=>new THREE.Vector2(x,reefLine(id,x)+v));
  const triangles=THREE.ShapeUtils.triangulateShape(points,[]),positions:number[]=[],colors:number[]=[],base=-1.8;
  const c=new THREE.Color(color),put=(x:number,y:number,z:number,light:number)=>{positions.push(x,y,z);colors.push(c.r*light,c.g*light,c.b*light);};
  const height=(p:THREE.Vector2)=>top+(rock? .6*reefNoise(p.x*.19,p.y*.12)+.18*Math.sin(p.x*1.8+p.y*.24):.1*reefNoise(p.x*.7,p.y*.3));
  const y=(i:number)=>height(points[i]);
  function face(a:THREE.Vector2,b:THREE.Vector2,c:THREE.Vector2,level:number){
   if(level){const ab=a.clone().lerp(b,.5),bc=b.clone().lerp(c,.5),ca=c.clone().lerp(a,.5);face(a,ab,ca,level-1);face(ab,b,bc,level-1);face(ca,bc,c,level-1);face(ab,bc,ca,level-1);return;}
   for(const p of [c,b,a])put(p.x,height(p),p.y,rock?.7+.38*reefNoise(p.x*.7,p.y*.6):1);
  }
  for(const f of triangles)face(points[f[0]],points[f[1]],points[f[2]],rock?4:0);
  for(let i=0;i<points.length;i++){
   const j=(i+1)%points.length,a=points[i],b=points[j];
   for(const layer of [0,1,2]){
    const ya=base+(y(i)-base)*layer/3,yb=base+(y(j)-base)*layer/3,ta=base+(y(i)-base)*(layer+1)/3,tb=base+(y(j)-base)*(layer+1)/3;
    const light=layer===1?.68:.92;
    [[a.x,ya,a.y],[b.x,yb,b.y],[b.x,tb,b.y],[a.x,ya,a.y],[b.x,tb,b.y],[a.x,ta,a.y]].forEach(p=>put(p[0],p[1],p[2],light));
   }
  }
  const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const m=mat(0xffffff);m.vertexColors=true;m.side=THREE.DoubleSide;const mesh=new THREE.Mesh(g,m);mesh.name=name;root.add(mesh);
 }
 const boats:{group:THREE.Group;phase:number}[]=[];
 if(id==='snapper'){
  const mapped=(points:number[][])=>points.map(([px,py])=>{const p=snapperMapToWorld(px,py,length);return [p.x,p.z-reefLine(id,p.x)];});
  slab('Snapper land-connected layered rock platform',mapped([[1697,304],[1715,278],[1739,283],[1750,270],[1772,291],[1791,330],[1755,350],[1720,331]]),1.1,0x4f4c43,true);
  const fingers=[[[1713,313],[1698,277],[1707,259],[1711,233],[1720,241],[1733,279],[1742,319]],[[1739,319],[1721,276],[1724,260],[1717,223],[1729,216],[1745,255],[1755,287],[1760,325]],[[1760,319],[1744,272],[1747,256],[1737,208],[1748,179],[1758,193],[1771,246],[1782,297],[1780,327]]];
  fingers.forEach((outline,i)=>{
   slab(`Snapper basalt finger ${i+1} · takeoff cleft`,mapped(outline),.38+i*.13,[0x525248,0x5e594b,0x474d48][i],true);
   for(let j=0;j<4;j++){const px=1711+i*18+j*3,py=250-i*17+j*4;slab(`Weathered fracture ledge ${i+1}.${j+1}`,mapped([[px,py],[px+2,py-6],[px+18,py+53],[px+14,py+58]]),.5+i*.13,0x66614f,true);}
  });
  const layout=snapperLayout(length),groyne=new THREE.Group();groyne.name='Kirra Point Big Groyne · armoured breakwall';root.add(groyne);
  const stones:Instance[]=[],path:Instance[]=[],g=geo(new THREE.IcosahedronGeometry(1,1));
  const p=g.attributes.position;for(let i=0;i<p.count;i++){const f=.86+.28*reefNoise(p.getX(i)*6+10,p.getZ(i)*5+p.getY(i));p.setXYZ(i,p.getX(i)*f,p.getY(i)*f,p.getZ(i)*f);}g.computeVertexNormals();
  const start=snapperMapToWorld(...SNAPPER_GROYNE.root,length),end=snapperMapToWorld(...SNAPPER_GROYNE.tip,length),dx=end.x-start.x,dz=end.z-start.z,span=Math.hypot(dx,dz),nx=-dz/span,nz=dx/span,yaw=Math.atan2(dx,dz),step=span/31;
  for(let i=-3;i<32;i++){
   const t=i/31,x=start.x+dx*t,z=start.z+dz*t;
   for(let j=-2;j<=2;j++){
    const r=(.8+reefNoise(i*.8,j+6)*.5)*(snapperMapLength(length)/420),offset=j*1.0*(snapperMapLength(length)/420);
    stones.push({p:V(x+nx*offset,j===0?1.1:.45,z+nz*offset),s:V(r,r*.9,r*1.35),rot:i*1.79+j,color:[0x59554c,0x746a57,0x454d4a][(i+j+9)%3]});
   }
   if(i<30)path.push({p:V(x,1.75,z),s:V(1.5,.18,step+1),rot:yaw,color:0x9a8f77});
  }
  batch('Interlocking armour stone and wider groyne toe',g,stone,stones,groyne);batch('Big Groyne narrow crest',box,stone,path,groyne);
  const greenmount=new THREE.Group();greenmount.name='Greenmount rounded grassy headland between Rainbow and Coolangatta bays';root.add(greenmount);
  // Low coastal walk traces the shoulder instead of a seawall through the bay.
  const walk:Instance[]=[];for(let i=0;i<35;i++){const x=layout.greenmount-16+i*32/34,v=coastalShoreOffset(id,x,length)+7,p=ground(x,v);walk.push({p:p.add(V(0,.07,0)),s:V(3,.14,2.2),color:0xb3ab8b});}batch('Greenmount contour path',box,stone,walk,greenmount);
 }
 if(id==='teahupoo'){
  const village=teahupooVillage(length),x= village.carparkX,v=village.carparkV;
  const precinct=new THREE.Group();precinct.name='Teahupoo PK0 road-end carpark and creek footbridge';root.add(precinct);
  // Informal surfaced parking beside the black-pebble river mouth.
  slab('PK0 informal surfaced carpark',[[x-33,v-18],[x+33,v-18],[x+33,v+18],[x-33,v+18]],1.55,0x777b73);
  const bodies:Instance[]=[],glass:Instance[]=[],wheels:Instance[]=[],tyre=geo(new THREE.CylinderGeometry(1,1,1,8).rotateZ(Math.PI/2));
  for(let i=0;i<8;i++){
   const cx=x-24+i*6.5,cv=v+(i%3===0?-8:7),p=V(cx,2.15,reefLine(id,cx)+cv),yaw=i%3===0?.1:Math.PI;
   bodies.push({p,s:V(1.8,.7,4.1),rot:yaw,color:[0xc6d3d1,0x4a666c,0xc9c2ad,0x9d5b46][i%4]});
   glass.push({p:p.clone().add(V(0,.64,-.15)),s:V(1.6,.62,2.0),rot:yaw,color:0x253b40});
   for(const side of [-1,1])for(const axle of [-1,1])wheels.push({p:p.clone().add(V(side*.91,-.3,axle*1.23)),s:V(.33,.21,.33),color:0x262c2b});
  }
  batch('Parked surf cars and pickups',box,neutral,bodies,precinct);batch('Car cabins and dark windows',box,neutral,glass,precinct);batch('Car tyres',tyre,neutral,wheels,precinct);
  const road:Instance[]=[];for(let i=0;i<32;i++){const cx=x+24+i*7,cv=coastalShoreOffset(id,cx,length)+27,p=ground(cx,cv);road.push({p:p.add(V(0,.04,0)),s:V(8,.12,6),rot:-Math.atan(.46),color:0x6f756f});}batch('Coastal road arriving at PK0 from the west',box,neutral,road,precinct);
  const bridgeV=v+25,bridgeX=teahupooCreekX(bridgeV,length),bridgeZ=reefLine(id,bridgeX)+bridgeV,bridge:Instance[]=[];
  bridge.push({p:V(bridgeX,3.3,bridgeZ),s:V(38,.4,3),rot:-Math.atan(.46),color:0xa9aaa1});
  for(let i=0;i<13;i++){const dx=-18+i*3;for(const sign of [-1,1])bridge.push({p:V(bridgeX+dx,3.95,bridgeZ+.46*dx+sign*1.5),s:V(.1,1.3,.1),color:0xd0d6d1});}
  for(const sign of [-1,1])bridge.push({p:V(bridgeX,4.5,bridgeZ+sign*1.5),s:V(40,.1,.1),rot:-Math.atan(.46),color:0xd0d6d1});
  batch('Creek pedestrian bridge deck and railings',box,neutral,bridge,precinct);
  // Creek water is the shared ocean surface over the carved bed, so the mouth has no separate rectangular water patch.

 }
 if(id==='hts'){
  const lineup=new THREE.Group();lineup.name='HTs boats scattered outside the surf lineup';root.add(lineup);
  const hull=geo(new THREE.SphereGeometry(1,12,8)),white=mat(0xe0ded0),shade=mat(0x3d6775);
  const placements=[[32,-102,1.0,.5],[100,-148,1.4,-.3],[182,-116,.85,.9],[length+18,-76,1.1,-.6]];
  placements.forEach(([x,v,scale,yaw],i)=>{
   const boat=new THREE.Group();boat.name=`HTs lineup boat ${i+1}`;boat.position.set(x,.24,reefLine(id,x)+v);boat.scale.setScalar(scale);boat.rotation.y=yaw;lineup.add(boat);boats.push({group:boat,phase:i*1.37});
   const body=new THREE.Mesh(hull,white);body.scale.set(1.1,.52,3.8);boat.add(body);
   batch('Cockpit and canopy',box,shade,[{p:V(0,.44,0),s:V(1.6,.1,4.6)},{p:V(0,2,.1),s:V(2.1,.14,3.1)}],boat);
   batch('Stanchions and outboard',box,neutral,[...[-.84,.84].flatMap(x=>[-1.2,1.2].map(z=>({p:V(x,1.2,z),s:V(.06,1.6,.06),color:0xc2cbc7}))),{p:V(0,.2,-3.5),s:V(.6,.9,.6),color:0x2c393b}],boat);
  });
 }
 let disposed=false;
 return {root,update(time:number){for(const boat of boats){boat.group.position.y=.24+.09*Math.sin(time*.65+boat.phase);boat.group.rotation.z=.016*Math.sin(time*.5+boat.phase);}},dispose(){if(disposed)return;disposed=true;root.clear();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}};
}
