import {snapperMapLength,snapperMapToWorld,snapperWorldToMap,snapperMapDistances,snapperMapPark,SNAPPER_COAST_ROAD,SNAPPER_BEACH_BACK,SNAPPER_FEATURES,type MapPoint} from './snapper-map';
import * as THREE from 'three';
import {createBeachDressing} from './beach-dressing';
import {palmGeometry} from './coastal-palms';
import {createCoastalLandmarks} from './coastal-landmarks';
import {coastalShoreOffset, coastalReserved, teahupooPassCenter, teahupooCreekX, reefBounds, reefLine, reefNoise, sampleReef} from './reef-topography';

type NewBreakId = 'snapper'|'hts'|'desert-point'|'teahupoo';
type Item = {p:THREE.Vector3;s:THREE.Vector3;rot?:THREE.Euler;c?:THREE.Color};
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp;
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};

/** Authored geography in ride coordinates, fitted to reference silhouettes.
 * These landmarks establish place; they are not surveyed terrain or collisions.
 * Everything allocated here belongs to this scenery instance, including palms.
 */
export function createNewBreakScenery(id:NewBreakId,length:number,natural=false){
 const REEF_BOUNDS=reefBounds(id,length);
 const root=new THREE.Group();const landmarks=createCoastalLandmarks(id,length);root.add(landmarks.root);root.name=`${id}: coastal landmarks and inland geography`;
 const photoReplaced:THREE.Object3D[]=[];
 const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
 const rng=mulberry({snapper:4317,hts:7612,'desert-point':2951,teahupoo:9173}[id]);
 const geo=<T extends THREE.BufferGeometry>(g:T)=>{geometries.add(g);return g;};
 const mat=(color:number,vertexColors=false)=>{const m=new THREE.MeshStandardMaterial({color,roughness:.94,vertexColors});materials.add(m);return m;};
 const cube=geo(new THREE.BoxGeometry(1,1,1)),round=geo(new THREE.IcosahedronGeometry(1,1));
 const neutral=mat(0xffffff),foliage=mat(0xffffff),timber=mat(0x796f53),glass=mat(0x395762),roofMaterial=mat(0xffffff);
 const ground=(x:number,v:number)=>{const z=reefLine(id,x)+v;return V(x,sampleReef(id,x,z,length).height,z);};
 const shore=(x:number)=>coastalShoreOffset(id,x,length);
 function group(name:string){const g=new THREE.Group();g.name=name;root.add(g);return g;}
 function instances(name:string,g:THREE.BufferGeometry,m:THREE.Material,items:Item[],parent:THREE.Group=root){
  if(!items.length)return;
  const mesh=new THREE.InstancedMesh(g,m,items.length),dummy=new THREE.Object3D();mesh.name=name;
  items.forEach((item,i)=>{dummy.position.copy(item.p);dummy.scale.copy(item.s);dummy.rotation.copy(item.rot??new THREE.Euler());dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(item.c)mesh.setColorAt(i,item.c);});
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();parent.add(mesh);return mesh;
 }
 const item=(p:THREE.Vector3,s:THREE.Vector3,color?:number):Item=>({p,s,c:color===undefined?undefined:new THREE.Color(color)});
 const lots:Item[]=[],boxes:Item[]=[],windows:Item[]=[],wood:Item[]=[],roofs:Item[]=[],leaves:Item[]=[],palms:Item[]=[],pineTrunks:Item[]=[],pineCrowns:Item[]=[];
 const architecture=group(id==='snapper'?'Rainbow Bay apartments, promenade and Point Danger memorial':'Small coastal village, verandahs and beach shelters');
 const vegetation=group(id==='snapper'?'Norfolk pines and pandanus headland vegetation':'Coconut fringe and coastal forest');
 const roof=geo(pitchedRoofGeometry());

 function addPalm(x:number,v:number,scale:number){if(coastalReserved(id,x,v,length))return;const p=ground(x,v);if(p.y<.35)return;palms.push({p,s:V(scale,scale*(.9+rng()*.23),scale),rot:new THREE.Euler(0,rng()*Math.PI*2,0)});}
 function shrub(x:number,v:number,r:number,color:number){if(coastalReserved(id,x,v,length))return;const p=ground(x,v);if(p.y<.4)return;leaves.push({...item(p.add(V(0,r*.45,0)),V(r,r*.7,r*.9),color),rot:new THREE.Euler(0,rng()*6.28,0)});}
 function hut(x:number,v:number,w:number,d:number,h:number,index:number){
  const p=ground(x,v);if(p.y<.5||coastalReserved(id,x,v,length))return;
  const palette=id==='desert-point'?[0x9c8a64,0xb2a184,0xc0b798]:[0xd4cec0,0xd9d8c7,0xa8a08a,0xadbca9];
  boxes.push(item(p.clone().add(V(0,h/2,0)),V(w,h,d),palette[index%palette.length]));
  roofs.push(item(p.clone().add(V(0,h+.6,0)),V(w+1.3,1.8,d+1.6),id==='desert-point'?0x695e43:[0x786657,0x738889,0x746455][index%3]));
  wood.push(item(p.clone().add(V(0,.25,-d/2-1.2)),V(w+1.1,.22,2.8)));
  for(const sign of [-1,1])wood.push(item(p.clone().add(V(sign*w*.43,h*.44,-d/2-2.0)),V(.15,h*.88,.15)));
  roofs.push(item(p.clone().add(V(0,h*.8,-d/2-1.1)),V(w+1.1,.55,2.8),0x807565));
  for(const sign of [-1,1])windows.push(item(p.clone().add(V(sign*w*.25,h*.6,-d/2-.025)),V(w*.18,h*.28,.06)));
  windows.push(item(p.clone().add(V(0,h*.35,-d/2-.04)),V(.9,h*.7,.07)));
 }

 if(id==='snapper'){
  const mappedGround=(px:number,py:number)=>{const p=snapperMapToWorld(px,py,length);return ground(p.x,p.z-reefLine(id,p.x));};
  // Tree belts follow the back of the beach and the three green headlands in the supplied map.
  for(let i=0;i<(natural?4200:1500);i++){
   const px=80+rng()*1840,py=285+rng()*610,d=snapperMapDistances(px,py,length);
   if(d.green<1||d.coast<2||(!snapperMapPark(px,py)&&d.green>10))continue;
   const p=snapperMapToWorld(px,py,length);shrub(p.x,p.z-reefLine(id,p.x),.85+rng()*2.3,[0x3e5835,0x56623a,0x5b693d][i%3]);
  }
  for(let i=0;i<24;i++){
   const px=480+i*54,py=SNAPPER_COAST_ROAD[Math.min(15,5+Math.floor(i/2))][1],p=mappedGround(px,py),h=6+rng()*6;if(p.y<1)continue;
   pineTrunks.push(item(p.clone().add(V(0,h*.44,0)),V(.23,h*.88,.23)));
   for(let tier=0;tier<6;tier++){const f=tier/6,r=(1-f)*1.8+.2;pineCrowns.push({...item(p.clone().add(V(0,h*(.35+f*.65),0)),V(r,1.1+r*.22,r),0x314d35),rot:new THREE.Euler(0,tier*.42,0)});}
  }
  const townSites:number[][]=[];
  for(let row=0;row<6;row++)for(let col=0;col<12;col++)townSites.push([1264+col*43+row*25,646-col*19+row*49]);
  for(let i=5;i<13;i++){const [px,py]=SNAPPER_COAST_ROAD[i];townSites.push([px,py+43],[px+45,py+86]);}
  for(let i=0;i<townSites.length;i++){
   const [px,py]=townSites[i],p=mappedGround(px,py);
   if(p.y<1||snapperMapDistances(px,py,length).green<6||snapperMapPark(px,py))continue;
   const floors=i<72?(i%17===0?5:1+i%2):3+i%3,w=(6+rng()*3)*(snapperMapLength(length)/420),d=(7+rng()*4)*(snapperMapLength(length)/420),h=floors*2.85;
   const wall=(natural?[0xb6b7ac,0xc8c3b4,0xacaeaa,0xbcb09d,0xd4cfc0,0x999d94]:[0xdeddd1,0xe6e2d3,0xc7c6ba,0xe2d3bb])[i%(natural?6:4)];
   const boxStart=boxes.length,windowStart=windows.length,roofStart=roofs.length;
   boxes.push(item(p.clone().add(V(0,h*.5,0)),V(w,h,d),wall));
   if(!natural||floors>2){
    boxes.push(item(p.clone().add(V(w*.09,h+1.3,d*.08)),V(w*.68,2.6,d*.69),wall));
    boxes.push(item(p.clone().add(V(-w*.17,h+2.9,d*.17)),V(w*.24,.7,d*.28),natural?0x8d928d:0xb8b6a8));
   }else if(i%3!==0){
    roofs.push(item(p.clone().add(V(0,h+.55,0)),V(w+.6,1.1,d+.7),[0x687174,0x8f7661,0xa4a69b,0x777d73][i%4]));
   }else boxes.push(item(p.clone().add(V(0,h+.12,0)),V(w+.3,.24,d+.3),0x969b93));
   for(let f=0;f<floors;f++){
    const y=f*2.85+.8;
    boxes.push(item(p.clone().add(V(0,y,-d/2-.85)),V(w+1.1,.23,2.2),0xeae4d6));
    boxes.push(item(p.clone().add(V(0,y+.75,-d/2-1.82)),V(w+.7,.8,.13),0xc8d1cd));
    for(const sign of [-1,1])boxes.push(item(p.clone().add(V(sign*w*.47,y+.8,-d/2-.8)),V(.19,1.7,2.1),wall));
    for(let k=0;k<3;k++)windows.push(item(p.clone().add(V((k-1)*w*.29,y+1,-d/2-.025)),V(w*.21,1.65,.07)));
   }
   if(natural){
    // Keep the mapped lots; align each complete building with its street and
    // vary roof types instead of repeating a white stepped apartment block.
    const yaw=-.635,turn=new THREE.Matrix4().makeRotationY(yaw);
    lots.push({...item(p.clone().add(V(0,.055,0)),V(w+2.2,.1,d+3.6),[0x95978a,0xaba99b,0xa1a595,0xb1ac9b][i%4]),rot:new THREE.Euler(0,yaw,0)});
    const garden=V(w*.64,0,d*.53).applyMatrix4(turn).add(p);
    shrub(garden.x,garden.z-reefLine(id,garden.x),1.1+(i%3)*.3,0x4d603c);
    for(const a of [...boxes.slice(boxStart),...windows.slice(windowStart),...roofs.slice(roofStart)]){
     a.p.sub(p).applyMatrix4(turn).add(p);a.rot=new THREE.Euler(0,yaw,0);
    }
   }
  }
  const promenade=group('Map-traced Marine Parade, Rainbow Bay streets and coastal paths');
  type Ribbon={positions:number[];colors:number[];indices:number[]};
  const paving:Ribbon={positions:[],colors:[],indices:[]},roads:Ribbon={positions:[],colors:[],indices:[]};
  function route(points:readonly MapPoint[],width:number,color:number,out:Ribbon,city=false){
   const c=new THREE.Color(color);
   for(let i=1;i<points.length;i++){
    const a=snapperMapToWorld(...points[i-1],length),b=snapperMapToWorld(...points[i],length),dx=b.x-a.x,dz=b.z-a.z,span=Math.hypot(dx,dz),steps=Math.ceil(span/1.6),nx=-dz/span,nz=dx/span;
    let previous=-1;
    for(let j=0;j<=steps;j++){
     const t=j/steps,x=a.x+dx*t,z=a.z+dz*t,mp=snapperWorldToMap(x,z,length);
     if(sampleReef(id,x,z,length).height<.3||(city&&(snapperMapPark(mp.x,mp.y)||snapperMapDistances(mp.x,mp.y,length).green<3))){previous=-1;continue;}
     const base=out.positions.length/3;
     for(const sign of [-1,1]){const px=x+nx*width*.5*sign,pz=z+nz*width*.5*sign;out.positions.push(px,sampleReef(id,px,pz,length).height+.28,pz);out.colors.push(c.r,c.g,c.b);}
     if(previous>=0)out.indices.push(previous,base,previous+1,previous+1,base,base+1);previous=base;
    }
   }
  }
  route(SNAPPER_COAST_ROAD,4,0x686e68,roads);
  route(SNAPPER_BEACH_BACK.slice(4,-4),1.3,0xc5bfa8,paving);
  for(let row=0;row<7;row++)route([[1240+row*25,620+row*49],[1800+row*25,373+row*49]],2.8,0x747a70,roads,true);
  for(let col=0;col<12;col++)route([[1240+col*43,620-col*19],[1390+col*43,914-col*19]],2.8,0x747a70,roads,true);
  function ribbon(name:string,data:Ribbon){const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(data.colors,3));g.setIndex(data.indices);g.computeVertexNormals();const m=mat(0xffffff,true);m.side=THREE.DoubleSide;const mesh=new THREE.Mesh(g,m);mesh.name=name;promenade.add(mesh);}
  ribbon('Marine Parade and Rainbow Bay street grid',roads);
  ribbon('Back-beach promenade following the supplied map',paving);
  const monument=group('Point Danger Captain Cook memorial: four columns and central light');
  const origin=mappedGround(...SNAPPER_FEATURES.pointDanger),memorial:Item[]=[];
  memorial.push(item(origin.clone().add(V(0,.45,0)),V(10,.9,10),0xd3cab1));
  for(const x of [-2.1,2.1])for(const z of [-2.1,2.1])memorial.push(item(origin.clone().add(V(x,6.5,z)),V(1.15,12,1.15),0xd7cfb7));
  memorial.push(item(origin.clone().add(V(0,11.8,0)),V(6.8,.9,6.8),0xe3dbc6));
  memorial.push(item(origin.clone().add(V(0,13,0)),V(1.4,1.6,1.4),0x687f86));
  memorial.push(item(origin.clone().add(V(0,14,0)),V(2,.38,2),0xeeeecc));
  instances('Memorial platform columns and lamp',cube,neutral,memorial,monument);
 }else{
  const palmCount=id==='hts'?192:id==='desert-point'?72:142;
  const x0=id==='teahupoo'?-490:-190,xSpan=id==='teahupoo'?1120:length+370;
  for(let i=0;i<palmCount;i++){
   const x=x0+rng()*xSpan,v=shore(x)+14+rng()*(id==='hts'?72:58);
   addPalm(x,v,(id==='teahupoo'?1.25:1.15)+rng()*.9);
  }
  const bushCount=(id==='hts'?450:id==='desert-point'?170:300)*(natural?1.6:1);
  for(let i=0;i<bushCount;i++){
   const x=x0+rng()*xSpan,v=shore(x)+25+rng()*125;
   shrub(x,v,2+rng()*(id==='hts'?5:4),id==='desert-point'?[0x6c7248,0x8a8050,0x626c43][i%3]:[0x30583a,0x416849,0x496441][i%3]);
  }
  const hutCount=id==='hts'?16:id==='desert-point'?9:23;
  for(let i=0;i<hutCount;i++){
   const x=(id==='teahupoo'?-360:-95)+i*(id==='teahupoo'?890:length+170)/hutCount+(rng()-.5)*9;
   hut(x,shore(x)+24+rng()*24,5+rng()*4,5+rng()*4,2.5+rng()*1.1,i);
  }
 }

 instances('Coastal property courtyards and driveways',cube,neutral,lots,architecture);
 instances('Walls, slabs, balconies and roof setbacks',cube,neutral,boxes,architecture);
 instances('Shaded doors and windows',cube,glass,windows,architecture);
 instances('Verandah decks and posts',cube,timber,wood,architecture);
 instances('Pitched roofs and verandah canopies',roof,roofMaterial,roofs,architecture);
 instances('Coastal shrubs and broken forest canopy',round,foliage,leaves,vegetation);
 instances('Norfolk pine trunks',cube,timber,pineTrunks,vegetation);
 instances('Norfolk pine branch tiers',geo(new THREE.ConeGeometry(1,1,9,1)),foliage,pineCrowns,vegetation);
 if(palms.length){const palm=palmGeometry(),leafMaterial=mat(0x47763d);leafMaterial.side=THREE.DoubleSide;
  instances('Swept coconut palm trunks',geo(palm.trunk),timber,palms,vegetation);
  instances('Pinnate coconut palm crowns',geo(palm.fronds),leafMaterial,palms,vegetation);
  // Fruit is subpixel from the wave; dispose the unused generator resource now.
  palm.coconuts.dispose();
 }

 // Continue the real shoreline field past the near reef map. The long diagonal
 // riding camera must see a coast disappearing into distance, not an island
 // that abruptly ends at the simulation's finite map boundary.
 const coastWings=group('Continuous distant coastline beyond the near reef map');
 addCoastWing(-2400,REEF_BOUNDS.x0,false);addCoastWing(REEF_BOUNDS.x1,3000,true);
 function addCoastWing(x0:number,x1:number,denseFirst:boolean){
  const nx=Math.ceil((x1-x0)/40),nv=id==='snapper'?128:Math.ceil((REEF_BOUNDS.v1-REEF_BOUNDS.v0)/14.54),positions:number[]=[],colors:number[]=[],indices:number[]=[],columns:number[][]=[];
  for(let i=0;i<=nx;i++){
   const dense=denseFirst?i===0:i===nx,rows=dense?nv*2:nv,column:number[]=[],x=x0+(x1-x0)*i/nx;
   for(let j=0;j<=rows;j++){
    const v=REEF_BOUNDS.v0+(REEF_BOUNDS.v1-REEF_BOUNDS.v0)*j/rows,z=reefLine(id,x)+v,s=sampleReef(id,x,z,length);
    column.push(positions.length/3);positions.push(x,s.height,z);colors.push(s.r,s.g,s.b);
   }
   columns.push(column);
  }
  for(let i=0;i<nx;i++){
   const a=columns[i],b=columns[i+1];
   for(let j=0;j<nv;j++){
    if(a.length>b.length){const a0=a[j*2],a1=a[j*2+1],a2=a[j*2+2],b0=b[j],b1=b[j+1];indices.push(a0,a1,b0,b0,a1,b1,b1,a1,a2);}
    else if(b.length>a.length){const a0=a[j],a1=a[j+1],b0=b[j*2],b1=b[j*2+1],b2=b[j*2+2];indices.push(a0,b1,b0,a0,a1,b1,a1,b2,b1);}
    else indices.push(a[j],a[j+1],b[j],b[j],a[j+1],b[j+1]);
   }
  }
  const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new THREE.Mesh(g,mat(0xffffff,true));mesh.name=`${denseFirst?'Downstream':'Upstream'} continuous coastal terrain`;coastWings.add(mesh);
 }
 const distantVegetation=group('Distant continuous coastal vegetation'),distantCanopy:Item[]=[],distantPalms:Item[]=[];
 const farBushCount=id==='hts'?300:id==='teahupoo'?240:150;
 for(let i=0;i<farBushCount;i++){
  const x=i%2===0?-440-rng()*1930:1060+rng()*1900,v=shore(x)+25+rng()*94,p=ground(x,v),r=3+rng()*5;
  if(p.y<.5)continue;distantCanopy.push(item(p.add(V(0,r*.5,0)),V(r,r*.85,r),id==='desert-point'?[0x7d7948,0x687045][i%2]:[0x36553a,0x416244][i%2]));
 }
 instances('Distant scrub and forest clumps',geo(new THREE.IcosahedronGeometry(1,0)),foliage,distantCanopy,distantVegetation);
 if(id!=='snapper'){
  const count=id==='hts'?175:id==='teahupoo'?130:42;
  for(let i=0;i<count;i++){
   const x=i%2===0?-450-rng()*1900:1070+rng()*1850,p=ground(x,shore(x)+18+rng()*55),s=1+rng()*.9;
   if(p.y>.5)distantPalms.push({p,s:V(s,s,s),rot:new THREE.Euler(0,rng()*6.28,0)});
  }
  const trunk=geo(new THREE.CylinderGeometry(.09,.15,8,5,1));trunk.translate(0,4,0);
  const frondPositions:number[]=[],frondIndices:number[]=[];
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4,f=V(Math.cos(a),0,Math.sin(a)),side=V(-f.z,0,f.x),base=V(0,8,0),mid=base.clone().addScaledVector(f,1.7).add(V(0,.8,0)),tip=base.clone().addScaledVector(f,3.5).add(V(0,-.65,0)),k=frondPositions.length/3;
   frondPositions.push(...base,...mid.clone().addScaledVector(side,.36),...tip,...mid.clone().addScaledVector(side,-.36));frondIndices.push(k,k+1,k+2,k,k+2,k+3);
  }
  const fronds=geo(new THREE.BufferGeometry());fronds.setAttribute('position',new THREE.Float32BufferAttribute(frondPositions,3));fronds.setIndex(frondIndices);fronds.computeVertexNormals();const frondMaterial=mat(0x476b3b);frondMaterial.side=THREE.DoubleSide;
  instances('Distant coconut trunks',trunk,timber,distantPalms,distantVegetation);instances('Distant coconut crowns',fronds,frondMaterial,distantPalms,distantVegetation);
 }

 if(id==='desert-point'){
  addMassif('Bangko-Bangko rolling dry tropical headland',-490,length+700,400,1370,160,80,
   [{x:-150,v:720,h:95,rx:260,rv:290},{x:250,v:890,h:154,rx:325,rv:340},{x:750,v:940,h:115,rx:330,rv:290}],false);
  addMassif('Bangko-Bangko upstream coastal hills',-2500,-320,400,1370,80,40,
   [{x:-2020,v:850,h:145,rx:680,rv:410},{x:-1220,v:930,h:180,rx:750,rv:400},{x:-530,v:820,h:95,rx:430,rv:370}],false);
  addMassif('Bangko-Bangko downstream coastal hills',900,3100,400,1370,80,40,
   [{x:1280,v:860,h:110,rx:600,rv:400},{x:2180,v:970,h:175,rx:820,rv:430},{x:2820,v:860,h:140,rx:500,rv:380}],false);
 }else if(id==='teahupoo'){
  addMassif('Tahiti Iti serrated volcanic interior and incised valleys',-790,length+950,575,1560,220,100,
   [{x:-420,v:1060,h:350,rx:230,rv:340},{x:-180,v:1200,h:475,rx:270,rv:345},{x:145,v:1100,h:405,rx:215,rv:330},{x:480,v:1150,h:530,rx:245,rv:320},{x:775,v:1080,h:340,rx:260,rv:300}],true);
  addMassif('Tahiti Iti upstream receding connected ridges',-2500,-480,575,1560,96,48,
   [{x:-2140,v:1140,h:385,rx:460,rv:360},{x:-1550,v:1190,h:465,rx:430,rv:390},{x:-980,v:1100,h:420,rx:420,rv:360},{x:-620,v:1160,h:340,rx:350,rv:350}],true);
  addMassif('Tahiti Iti downstream receding connected ridges',840,3080,575,1560,96,48,
   [{x:1140,v:1120,h:350,rx:400,rv:360},{x:1700,v:1220,h:440,rx:500,rv:380},{x:2360,v:1170,h:390,rx:480,rv:390},{x:2810,v:1110,h:320,rx:430,rv:340}],true);
 }else if(id==='hts'){
  addMassif('Low forested Sipora cove hinterland',-410,length+540,365,1110,68,38,
   [{x:-100,v:620,h:35,rx:370,rv:270},{x:310,v:780,h:48,rx:420,rv:320}],false);
  addMassif('Sipora upstream low forested coastline',-2500,-300,365,1110,70,32,
   [{x:-2070,v:690,h:38,rx:640,rv:330},{x:-1330,v:730,h:50,rx:680,rv:340},{x:-580,v:660,h:36,rx:600,rv:300}],false);
  addMassif('Sipora downstream low forested coastline',900,3100,365,1110,70,32,
   [{x:1340,v:710,h:43,rx:660,rv:340},{x:2150,v:740,h:50,rx:700,rv:340},{x:2840,v:680,h:35,rx:530,rv:320}],false);
 }

 function addMassif(name:string,x0:number,x1:number,v0:number,v1:number,nx:number,nv:number,peaks:{x:number;v:number;h:number;rx:number;rv:number}[],volcanic:boolean){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  // A single irregular spine joins the summits through elevated saddles.
  // Unlike independent radial peaks, it produces one connected mountain wall
  // with broad front slopes and continuous valleys all the way to its foothills.
  const spine=[{x:x0,v:1020,h:85}];
  peaks.forEach((p,i)=>{spine.push({x:p.x,v:p.v,h:p.h});const next=peaks[i+1];if(next)spine.push({x:p.x+(next.x-p.x)*.53,v:Math.max(p.v,next.v)+48,h:Math.min(p.h,next.h)*.61});});
  spine.push({x:x1,v:1080,h:70});
  for(let i=0;i<=nx;i++)for(let j=0;j<=nv;j++){
   const x=x0+(x1-x0)*i/nx,v=v0+(v1-v0)*j/nv,z=reefLine(id,x)+v;
   const edge=smooth(x0,x0+150,x)*(1-smooth(x1-150,x1,x))*smooth(v0,v0+100,v)*(1-smooth(v1-150,v1,v));
   const n=reefNoise(x*.013+21,v*.014),fine=reefNoise(x*.042,v*.039+17);
   let high=0;
   if(volcanic){
    let k=0;while(k<spine.length-2&&x>spine[k+1].x)k++;
    const a=spine[k],b=spine[k+1],t=clamp((x-a.x)/(b.x-a.x),0,1);
    const crestV=THREE.MathUtils.lerp(a.v,b.v,t),crestHeight=THREE.MathUtils.lerp(a.h,b.h,t);
    const fore=clamp((v-v0)/(crestV-v0),0,1),back=clamp((v-crestV)/(v1-crestV),0,1);
    high=crestHeight*(v<crestV?Math.pow(fore,1.16):Math.pow(1-back,.83));
    const shoulder=78*Math.exp(-(((v-(785+45*Math.sin(x*.007)))/175)**2))*(.65+.35*reefNoise(x*.006,4));
    high+=shoulder*(1-smooth(.75,1,fore));
   }else for(const peak of peaks){
    const dx=(x-peak.x)/peak.rx,dv=(v-peak.v)/peak.rv,r=Math.sqrt(dx*dx+dv*dv),form=Math.cos(Math.min(1,r)*Math.PI/2)**2;
    // A little shared relief softens the valleys between rolling dry hills.
    high=Math.max(high,peak.h*form)+peak.h*form*.12;
   }
   // Curving drainage cuts persist from summit to foothill and expose ridges
   // through the normal field instead of painting a flat mountain silhouette.
   const drainage=Math.pow(.5+.5*Math.sin(x*.049+v*.011+Math.sin(v*.008)*1.3),7);
   const tributary=Math.pow(.5+.5*Math.sin(x*.112-v*.024+Math.sin(v*.019)*.8),10);
   const relief=high*(.89+n*.19)*(1-drainage*(volcanic?.19:.10)-tributary*(volcanic?.085:.06));
   const base=sampleReef(id,x,z,length).height;
   let y=THREE.MathUtils.lerp(Math.min(base-1,4),Math.max(4,base)+relief,edge);
   if(id==='teahupoo'&&v<800){const valley=(1-smooth(35,95,Math.abs(x-teahupooCreekX(v,length))))*(1-smooth(720,800,v));y=THREE.MathUtils.lerp(y,base-1.5,valley);}
   positions.push(x,y,z);
   const color=new THREE.Color();
   if(id==='desert-point'){
    // Bangko-Bangko is dry and tawny in the inspected aerial: broad exposed
    // slopes, with rounded green scrub gathered in folds of the headland.
    color.setRGB(.26+n*.15,.205+n*.12,.10+fine*.07);
    const scrub=smooth(.58,.77,reefNoise(x*.027+9,v*.032))* .64;
    color.lerp(new THREE.Color(.16,.225,.095),scrub);
   }
   else if(id==='hts')color.setRGB(.07+n*.035,.17+n*.055,.075+fine*.035);
   else color.setRGB(.035+n*.045,.135+n*.095,.05+fine*.055);
   const exposed=volcanic?smooth(.65,.95,drainage)*smooth(260,490,y):0;color.lerp(new THREE.Color(.16,.19,.14),exposed*.28);
   const haze=volcanic?.06+smooth(700,1450,v)*.22:.08+smooth(650,1300,v)*.18;color.lerp(new THREE.Color(.43,.59,.62),haze);colors.push(color.r,color.g,color.b);
   if(i<nx&&j<nv){const a=i*(nv+1)+j,b=a+nv+1;indices.push(a,a+1,b,b,a+1,b+1);}
  }
  // The perimeter falls under the water/ground instead of ending in a floating
  // triangular backdrop; all four walls are part of this resource.
  const boundary:number[]=[];for(let i=0;i<=nx;i++)boundary.push(i*(nv+1));for(let j=1;j<=nv;j++)boundary.push(nx*(nv+1)+j);for(let i=nx-1;i>=0;i--)boundary.push(i*(nv+1)+nv);for(let j=nv-1;j>0;j--)boundary.push(j);
  const baseStart=positions.length/3;boundary.forEach(k=>{positions.push(positions[k*3],-16,positions[k*3+2]);colors.push(colors[k*3],colors[k*3+1],colors[k*3+2]);});
  boundary.forEach((a,i)=>{const j=(i+1)%boundary.length,b=boundary[j],c=baseStart+i,d=baseStart+j;indices.push(a,c,b,b,c,d);});
  const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  const m=mat(0xffffff,true);
  if(id!=='hts'){
   // World-scale canopy clumps / scrub patches remain legible between terrain
   // vertices. No image assets or extra draw calls are required for this detail.
   m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 massifP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmassifP=position;');
    shader.fragmentShader=`varying vec3 massifP;
     float massifHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
     float massifNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(massifHash(i),massifHash(i+vec2(1,0)),f.x),mix(massifHash(i+vec2(0,1)),massifHash(i+vec2(1,1)),f.x),f.y);}
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float grove=massifNoise(massifP.xz*.045);
     float crowns=massifNoise(massifP.xz*.19+massifP.y*.07);
     float grain=massifNoise(massifP.xz*.44);
     diffuseColor.rgb*=.75+.31*grove+.18*crowns+.075*grain;
    `);
   };m.customProgramCacheKey=()=>`coastal-massif-canopy-${id}-v2`;
  }
  const mesh=new THREE.Mesh(g,m);mesh.name=name;root.add(mesh);photoReplaced.push(mesh);
 }

 const boats: {root:THREE.Group;phase:number}[]=[];
 if(id!=='snapper'){
  const harbor=group(id==='teahupoo'?"Hava'e pass channel spectator boats":'Anchored channel fishing and surf boats');
  harbor.userData.waterProps=true;
  const count=id==='hts'?5:id==='teahupoo'?8:2;
  const hullGeo=geo(new THREE.SphereGeometry(1,10,6)),hullMat=mat(0xe5e5d4),shadeMat=mat(0x557c86);
  for(let i=0;i<count;i++){
   const v=48+Math.floor(i/3)*35+i*3,channel=length+(id==='hts'?105:200),x=(id==='teahupoo'?teahupooPassCenter(v,length):channel+v*.10)+((i%3)-1)*13;
   const boat=new THREE.Group();boat.name=`Channel boat ${i+1}`;boat.position.set(x,.25,reefLine(id,x)+v);boat.rotation.y=.8+i*.57;harbor.add(boat);boats.push({root:boat,phase:i*1.3});
   const hull=new THREE.Mesh(hullGeo,hullMat);hull.scale.set(1.05,.49,3.5);boat.add(hull);
   instances('Deck and sun canopy',cube,shadeMat,[item(V(0,.36,0),V(1.5,.14,4.4)),item(V(0,1.9,-.1),V(1.95,.12,2.8))],boat);
   instances('Canopy supports',cube,neutral,[-.79,.79].flatMap(x=>[-1.15,1.15].map(z=>item(V(x,1.1,z),V(.06,1.55,.06),0xc4cbc4))),boat);
   instances('Outboard motor',cube,timber,[item(V(0,.22,-3),V(.55,.8,.58))],boat);
  }
 }
 // A grounded beach-detail patch gives each stop its own strandline and
 // water-safety equipment without altering reef/collision geometry.
 const detailX=length*.42,detailZ=reefLine(id,detailX)+shore(detailX)+12;
 const beachDetails=createBeachDressing(id,(x,z)=>sampleReef(id,detailX+x,detailZ+z,length).height);
 beachDetails.root.position.set(detailX,0,detailZ);root.add(beachDetails.root);
 let disposed=false;
 return {root,setPhotographic(active:boolean){for(const object of root.children)object.visible=!active||object.userData.waterProps===true;},update(time:number){landmarks.update(time);for(const boat of boats){boat.root.position.y=.24+Math.sin(time*.62+boat.phase)*.10;boat.root.rotation.z=Math.sin(time*.45+boat.phase)*.02;}},dispose(){if(disposed)return;disposed=true;beachDetails.dispose();landmarks.dispose();root.clear();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());geometries.clear();materials.clear();boats.length=0;}};
}

function pitchedRoofGeometry(){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,-.5,.5,-.5,-.5,0,.5,-.5,-.5,-.5,.5,.5,-.5,.5,0,.5,.5],3));
 g.setIndex([0,2,1,3,4,5,0,3,5,0,5,2,2,5,4,2,4,1,0,1,4,0,4,3]);g.computeVertexNormals();return g;
}
function mulberry(seed:number){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
