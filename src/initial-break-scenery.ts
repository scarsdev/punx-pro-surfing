import * as T from 'three';
import {INITIAL_BREAKS,type InitialBreakId} from './initial-breaks';
import {coastalShoreOffset,reefLine,sampleReef,reefNoise} from './reef-topography';
import {palmGeometry} from './coastal-palms';

/** Original scenic blockouts. All meshes use the same static coast as the seabed.
 * Individually owned resources keep map switching and retries bounded. */
export function createInitialBreakScenery(id:InitialBreakId,length:number){
 const d=INITIAL_BREAKS[id],c=d.coast,root=new T.Group();root.name=`${d.name}: initial reference-informed coast`;
 const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();
 const geo=<G extends T.BufferGeometry>(g:G)=>{geometries.add(g);return g;};
 const mat=(color:number)=>{const m=new T.MeshStandardMaterial({color,roughness:.93});materials.add(m);return m;};
 const stone=mat(id==='temae'?0xb3b5a3:id==='lowers'?0x6f7270:0x555b51),wood=mat(0x756c57),wall=mat(0xc2bba5),roof=mat(id==='nias'?0x80716a:0x7c867b),leaf=mat(c.green);
 const sphere=geo(new T.IcosahedronGeometry(1,1)),cube=geo(new T.BoxGeometry(1,1,1)),trunk=geo(new T.CylinderGeometry(.14,.24,1,6));
 const ground=(x:number,across:number)=>{const z=reefLine(id,x)+coastalShoreOffset(id,x,length)+across;return new T.Vector3(x,sampleReef(id,x,z,length).height,z);};
 let seed=c.seed;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 type Item={position:T.Vector3;scale:T.Vector3;angle?:number;color?:T.Color};
 function instances(name:string,g:T.BufferGeometry,m:T.Material,items:Item[]){
  if(!items.length)return;const mesh=new T.InstancedMesh(g,m,items.length),dummy=new T.Object3D();mesh.name=name;
  items.forEach((it,i)=>{dummy.position.copy(it.position);dummy.scale.copy(it.scale);dummy.rotation.set(0,it.angle??0,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(it.color)mesh.setColorAt(i,it.color);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);
 }
 const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
 const trees:Item[]=[],stems:Item[]=[],palms:Item[]=[],shrubs:Item[]=[],rocks:Item[]=[],buildings:Item[]=[],roofs:Item[]=[];
 const span=length+900;
 for(let i=0;i<Math.round(1700*c.vegetation);i++){
  const x=-450+random()*span,across=c.beach+12+random()*330,p=ground(x,across);
  const canopy=4+random()*6,height=6+random()*12;
  if(id==='waimea'&&Math.abs(x-length*.53)<length*.12&&across>90)continue;
  if(id==='lowers'){shrubs.push({position:p.add(V(0,1,0)),scale:V(2.5+random()*3,1.2+random(),2.4)});continue;}
  trees.push({position:p.clone().add(V(0,height*.76,0)),scale:V(canopy,height*.42,canopy*.9),color:new T.Color().setHSL(.23+random()*.06,.25+random()*.18,.19+random()*.08)});
  stems.push({position:p.clone().add(V(0,height*.4,0)),scale:V(1,height*.8,1)});
 }
 for(let i=0;i<Math.round(160*c.palms);i++){
  const p=ground(-250+random()*(length+500),c.beach+4+random()*70),s=.75+random()*.7;
  palms.push({position:p,scale:V(s,s,s),angle:random()*Math.PI*2});
 }
 for(let i=0;i<(id==='skeleton-bay'?0:360);i++){
  const x=-240+random()*(length+480),across=-5+random()*(c.beach+12),p=ground(x,across);
  const size=id==='lowers'?.18+random()*.4:id==='temae'?.2+random()*.65:.4+random()*1.2;
  if(d.substrate==='sand'&&i%4)continue;
  rocks.push({position:p.add(V(0,size*.28,0)),scale:V(size*1.5,size*.6,size),angle:random()*6.28});
 }
 for(let i=0;i<c.houses;i++){
  const x=-80+(length+160)*(i+.5)/c.houses,p=ground(x,c.beach+9+(i%3)*18),w=7+random()*7,h=3+random()*3,depth=6+random()*5;
  buildings.push({position:p.clone().add(V(0,h*.5,0)),scale:V(w,h,depth),angle:0});
  roofs.push({position:p.clone().add(V(0,h+.7,0)),scale:V(w+1,1.5,depth+1),angle:0});
 }
 instances('Coastal canopy',sphere,mat(0xffffff),trees);instances('Tree trunks',trunk,wood,stems);instances('Dry coastal scrub',sphere,leaf,shrubs);
 instances('Coral rubble / coastal stones',sphere,stone,rocks);instances('Small shoreline buildings',cube,wall,buildings);
 const roofGeometry=geo(new T.CylinderGeometry(0,1,1,4,1).rotateY(Math.PI/4));instances('Low pitched roofs',roofGeometry,roof,roofs);
 if(palms.length){const palm=palmGeometry();leaf.side=T.DoubleSide;instances('Coconut trunks',geo(palm.trunk),wood,palms);instances('Coconut fringe',geo(palm.fronds),leaf,palms);instances('Coconuts',geo(palm.coconuts),wood,palms);}
 function box(name:string,size:T.Vector3,p:T.Vector3,color:T.Material=wood){const mesh=new T.Mesh(cube,color);mesh.name=name;mesh.position.copy(p);mesh.scale.copy(size);root.add(mesh);return mesh;}
 if(id==='lowers'){
  const x=length*.55,p=ground(x,c.beach+75),width=length*.95;
  box('Trestles railway deck',V(width,.7,5),p.clone().add(V(0,5.5,0)));
  for(let j=0;j<18;j++){const xx=x-width*.5+j*width/17,base=ground(xx,c.beach+75);box('Railway trestle support',V(.6,5.5,.6),base.add(V(0,2.75,0)));}
  for(const side of [-1,1])box('Railway rail',V(width,.2,.15),p.clone().add(V(0,6,side*1.2)),stone);
 }
 if(id==='duranbah'){
  const items:Item[]=[];const x=length+80;
  for(let j=0;j<100;j++){const across=-125+j*1.6,p=ground(x+Math.sin(j*.7)*2,across);p.y=Math.max(.7,p.y);items.push({position:p,scale:V(2.5+random(),1.5,2.7),angle:random()*6.28});}
  instances('Tweed River northern breakwall',sphere,stone,items);
  const point=ground(-180,30);for(const side of [-1,1])box('Point Danger headland marker',V(1.4,12,1.4),point.clone().add(V(side*3,6,0)),wall);
 }
 if(id==='waimea'){
  const p=ground(length+130,-6);const rock=new T.Mesh(sphere,stone);rock.name='Waimea rocky headland';rock.scale.set(36,13,22);rock.position.copy(p).add(V(0,5,0));root.add(rock);
 }
 if(id==='temae'){
  // Distant Tahiti is a separate horizon ridge, not a mountain growing from Temae's coral beach.
  const nx=180,ny=22,positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const mountains=new T.Color(0x557586);
  for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
   const u=i/nx,v=j/ny,x=length*.5+(u-.5)*8500;
   const peaks=200+520*Math.exp(-(((u-.26)/.16)**2))+390*Math.exp(-(((u-.63)/.19)**2))+160*Math.sin(u*27)**2;
   const h=peaks*Math.sin(v*Math.PI*.5)*( .82+.18*reefNoise(u*37,v*13));
   positions.push(x,-.3+h,reefLine(id,x)+3100+v*440);
   const col=mountains.clone().multiplyScalar(.8+.25*reefNoise(u*45,v*15));colors.push(col.r,col.g,col.b);
   if(i<nx&&j<ny){const a=i*(ny+1)+j,b=a+ny+1;indices.push(a,a+1,b,a+1,b+1,b);}
  }
  const g=geo(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});materials.add(m);const mesh=new T.Mesh(g,m);mesh.name='Tahiti across the channel · reference silhouette';root.add(mesh);
  // Casuarina-like fine crowns use tall branching silhouettes rather than a palm-only shoreline.
  const crowns:Item[]=[];for(let i=0;i<32;i++){const p=ground(-110+i*(length+220)/31,c.beach+8),h=10+random()*7;stems.length=0;box('Coastal ironwood trunk',V(.26,h,.26),p.clone().add(V(0,h*.5,0)));crowns.push({position:p.add(V(0,h*.88,0)),scale:V(5,h*.3,4)});}instances('Temae coastal ironwood crowns',sphere,leaf,crowns);
 }
 // A photograph or the real-terrain rebuild replaces this generic coast entirely.
 return {root,setPhotographic(active:boolean){root.visible=!active;},update(_seconds:number){},dispose(){root.removeFromParent();root.clear();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}};
}
