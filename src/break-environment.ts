import {seabedCoral} from './seabed-coral';
import {createSeabedDressing,DRESSING,habitatOf,SAND_SHARE} from './seabed-dressing';
import {underwaterUniforms} from './underwater';
import {INITIAL_BREAKS,isInitialBreak} from './initial-breaks';
import {createInitialBreakScenery} from './initial-break-scenery';
import {COAST_PHOTOS} from './photographic-coast-profile';
import * as THREE from 'three';
import {createPhotographicCoast} from './photographic-coast';
import {createRealCoast,REAL_COASTS} from './real-coast';
import type {CoastScenery} from './photographic-coast-profile';
import {palmGeometry} from './coastal-palms';
import {BREAK_CONFIG,BREAK_ORIGIN,CREST_REFRACTION,breakPosition,breakVariant,breakProgress,hasBreakScenery,isAFrameBreak,setBreakLandEnd,setBreakShoreline,type BreakId} from './break-profile';
import {SWELL_FRONTS,solveSwellFronts,type SwellFronts} from './swell-fronts';
import {breakShoals,shoalExtent,shoalReachAt} from './line-sections';
import {BREAK_GEOGRAPHY} from './break-geography';
import {createNewBreakScenery} from './new-break-scenery';
import {reefBounds,reefEdgeOffset,reefLine,reefNoise,reefShoreOffset,reefSlope,sampleReef,seabedKind,seabedSandColor} from './reef-topography';
import {createReefUniforms} from './reef-optics';
import {fitRideGeography,geographyShift,geographyReferenceZ,pocketZ,REFERENCE_GEOGRAPHY,type RideGeography} from './ride-geography';
import {entryZone} from './surf-entry-zones';
import {suckShelf,suckShelfHeight} from './suck-shelf';
import {COAST_PARALLAX} from './coast-parallax';
import {rockTableAt,type LandmarkSolid} from './coast-landmarks';
import type {WaveSettings} from './wave';

export {coralGeometry} from './seabed-dressing';
type WaterReef=ReturnType<typeof createReefUniforms>;
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
export function createBreakEnvironment(options:{atlas?:boolean;onPhotoChange?:()=>void}={}){
 const root=new THREE.Group();root.name='Reference reef and coastline';root.matrixAutoUpdate=false;
 // The ride fit's placement; root.matrix adds the false-travel offset (setParallax) on top.
 const baseMatrix=new THREE.Matrix4(),parallax=new THREE.Vector2(),mirror=new THREE.Matrix4();
 // On an A-frame's other shoulder the whole wave world is mirrored (handedness), which
 // would mirror the coast too (Duranbah's breakwall north of Point Danger). Mirror it
 // back about the peak, so the coast is the real one whichever way the wave runs.
 let mirrorAt:number|undefined;
 /** The shown real coast's ground height at a wave-local point, the parallax's slide undone (groundAt, groundSeenAt). */
 function groundSeen(px:number,pz:number){
  if(!real||real.status!=='ready'||!real.root.visible)return undefined;
  const x=px-parallax.x,z=pz-parallax.y;
  if(realInverseKey!==landMarked||!landMarked){realInverse.copy(real.root.matrix).invert();realInverseKey=landMarked;}
  const xr=mirrorAt===undefined?x:2*mirrorAt-x;
  const e=realInverse.elements,zr=geographyReferenceZ(fit,xr,z),h=real.heightAt(e[0]*xr+e[8]*zr+e[12],e[2]*xr+e[10]*zr+e[14]),top=solidTop(x,z);
  return top!==undefined?Math.max(h??-Infinity,top):h;
 }
 function applyParallax(){
  root.matrix.copy(baseMatrix);
  if(mirrorAt!==undefined)root.matrix.premultiply(mirror.set(-1,0,0,2*mirrorAt, 0,1,0,0, 0,0,1,0, 0,0,0,1));
  root.matrix.elements[12]+=parallax.x;root.matrix.elements[14]+=parallax.y;root.matrixWorldNeedsUpdate=true;
  // (The water reads the seabed in the coast's own frame: undo the mirror and the offset.)
  uniforms.reefParallax.value.set(mirrorAt===undefined?parallax.x:-(2*mirrorAt+parallax.x),parallax.y);
 }
 let fitKey='',fit:RideGeography={...REFERENCE_GEOGRAPHY},peakX:number|undefined,breakRide:WaveSettings|undefined;
 const uniforms=createReefUniforms(),fallbackMap=uniforms.reefMap.value;
 let key='',id:BreakId|undefined,length=480,texture:THREE.DataTexture|undefined;
 // The reef map as built from the game's reef (its own straight beach and land past the surf zone), and the
 // fit the real coast's sea bed was last written into it for.
 let reefBase:{bytes:Uint8Array;w:number;h:number;x0:number;x1:number;v0:number;v1:number;id:BreakId}|undefined,reefPatched='';
 // The seabed mesh as built from the game's own reef, to lay it on a real sea bed (patchReefFromCoast) and back.
 let seabed:{g:THREE.BufferGeometry;xs:number[];nv:number;v0:number;v1:number;positions:Float32Array;colors:Float32Array;real:boolean}|undefined;
 let counts={triangles:0,instances:0,drawCalls:0};
 let scenery:CoastScenery='3d',photo:ReturnType<typeof createPhotographicCoast>|undefined,photoDark=0,shallowsOn=false,firelight=0;
 let real:ReturnType<typeof createRealCoast>|undefined,haze=new THREE.Color(.62,.72,.8);
 const photoReplaced:THREE.Object3D[]=[];
 let coastalScenery:ReturnType<typeof createNewBreakScenery>|undefined;
 // What lies on the bed (seabed-dressing.ts), shown only from under the water, and how pale the bed must be to be its
 // sand (shadeBed: a threshold on the seabed's own colours and its soft band).
 const dressing=createSeabedDressing(),bedPale={value:new THREE.Vector2(-1,.01)},lens=new THREE.Vector3();
 const photoLandHidden={value:0};
 const time={value:0},boats:{root:THREE.Group;x:number;z:number;phase:number}[]=[];
 const allocatedGeometries=new Set<THREE.BufferGeometry>(),allocatedMaterials=new Set<THREE.Material>();
 function geo<T extends THREE.BufferGeometry>(g:T){allocatedGeometries.add(g);return g;}
 function mat(color:number){const m=new THREE.MeshStandardMaterial({color,roughness:.87});allocatedMaterials.add(m);return m;}
 function addMesh(g:THREE.BufferGeometry,m:THREE.Material,parent:THREE.Group=root){const mesh=new THREE.Mesh(g,m);parent.add(mesh);return mesh;}
 function clear(){photo?.dispose();photo=undefined;real?.dispose();real=undefined;photoReplaced.length=0;coastalScenery?.dispose();coastalScenery=undefined;root.clear();dressing.configure(undefined);for(const g of allocatedGeometries)g.dispose();for(const m of allocatedMaterials)m.dispose();allocatedGeometries.clear();allocatedMaterials.clear();texture?.dispose();texture=undefined;uniforms.reefMap.value=fallbackMap;boats.length=0;counts={triangles:0,instances:0,drawCalls:0};}
 function instances(g:THREE.BufferGeometry,m:THREE.Material,items:{p:THREE.Vector3;s:THREE.Vector3;rot?:THREE.Euler;c?:THREE.Color}[],parent:THREE.Group=root){
  if(!items.length)return;
  const mesh=new THREE.InstancedMesh(g,m,items.length),dummy=new THREE.Object3D();
  items.forEach((item,i)=>{dummy.position.copy(item.p);dummy.scale.copy(item.s);dummy.rotation.copy(item.rot??new THREE.Euler());dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(item.c)mesh.setColorAt(i,item.c);});
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();parent.add(mesh);
 }
 // Separate coastal cells give the renderer useful bounds instead of drawing
 // the entire shoreline whenever one distant bush or rock enters the view.
 function coastalInstances(g:THREE.BufferGeometry,m:THREE.Material,items:Parameters<typeof instances>[2]){
  const cells=new Map<string,typeof items>();
  for(const item of items){const k=`${Math.floor(item.p.x/80)}:${Math.floor(item.p.z/80)}`;if(!cells.has(k))cells.set(k,[]);cells.get(k)!.push(item);}
  for(const list of cells.values()){const cell=new THREE.Group();root.add(cell);instances(g,m,list,cell);}
 }
 function buildTerrain(breakId:BreakId){
  const {x0,x1,v0,v1}=reefBounds(breakId,length);
  const xs:number[]=[];if(breakId==='snapper'){for(let x=x0;x<x1;x+=x>-110&&x<length+110?2.8:15)xs.push(x);xs.push(x1);}
  else {const count=Math.ceil((x1-x0)/7.6);for(let i=0;i<=count;i++)xs.push(x0+(x1-x0)*i/count);}
  const nx=xs.length-1,nv=breakId==='snapper'?256:2*Math.ceil((v1-v0)/14.54);
  const positions=new Float32Array((nx+1)*(nv+1)*3),colors=new Float32Array(positions.length),indices:number[]=[];
  for(let i=0;i<=nx;i++)for(let j=0;j<=nv;j++){
   const x=xs[i],z=v0+(v1-v0)*j/nv+reefLine(breakId,x),s=sampleReef(breakId,x,z,length),k=(i*(nv+1)+j)*3;
   positions.set([x,s.height,z],k);colors.set([s.r,s.g,s.b],k);
   if(i<nx&&j<nv){const a=i*(nv+1)+j,b=a+nv+1;indices.push(a,a+1,b,b,a+1,b+1);}
  }
  const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.BufferAttribute(positions,3));g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  seabed={g,xs,nv,v0,v1,positions:positions.slice(),colors:colors.slice(),real:false};
  const m=mat(0xffffff);m.vertexColors=true;
  m.onBeforeCompile=shader=>{
   shader.uniforms.reefTime=time;shader.uniforms.photoLandHidden=photoLandHidden;shader.uniforms.uwOn=underwaterUniforms.uwOn;shader.uniforms.bedPale=bedPale;
   shader.vertexShader='varying vec3 reefPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nreefPosition=position;');
   shader.fragmentShader='uniform float reefTime,photoLandHidden,uwOn;uniform vec2 bedPale;varying vec3 reefPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    if(photoLandHidden>.5&&reefPosition.y> -1.2)discard;
    float grit=fract(sin(dot(floor(reefPosition.xz*24.),vec2(127.1,311.7)))*43758.5453);
    diffuseColor.rgb*=.91+.18*mix(grit,.5,uwOn); // (its 4 cm squares a checkerboard seen up close, under the water)
    float wet=1.-smoothstep(-.4,1.,reefPosition.y);
    diffuseColor.rgb*=1.-wet*.04;
    // Seen from under the water (underwater.ts), its sand up close in ripples (crests along the beach, wandering, in
    // patches; the reef left as it is), faded out with distance before they shimmer.
    float bedRipple=0.;
    if(uwOn>.5){
     // (Sand from the bed's own smooth colours, softly: a hard edge would put the bump's derivatives in dotted lines.)
     float band=max(bedPale.y,.015),sand=smoothstep(bedPale.x-band,bedPale.x+band,dot(vColor.rgb,vec3(.3,.55,.15)));
     vec2 q=reefPosition.xz,w=q+vec2(sin(q.y*.13+2.*sin(q.x*.07)),sin(q.x*.11+q.y*.05))*1.6;
     float crest=.5+.5*sin(w.y*7.6+.9*sin(w.x*.45)),field=.55+.45*sin(q.x*.05+q.y*.031)*sin(q.y*.043-q.x*.02);
     bedRipple=crest*crest*(3.-2.*crest)*field*sand*(1.-smoothstep(12.,30.,length(vViewPosition)));
     diffuseColor.rgb*=1.+.45*(bedRipple-.4*sand);
    }
   `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    // (The ripples' relief, ~9 cm: a bump on the bed's own surface.)
    if(uwOn>.5){vec3 bp=-vViewPosition,dpx=dFdx(bp),dpy=dFdy(bp);float h=bedRipple*.09,hx=dFdx(h),hy=dFdy(h);
     vec3 r1=cross(dpy,normal),r2=cross(normal,dpx);float det=dot(dpx,r1);normal=normalize(abs(det)*normal-sign(det)*(hx*r1+hy*r2));}
   `);
  };m.customProgramCacheKey=()=> 'reef-terrain-photo-cut-v3';
  addMesh(g,m).name=`${breakId}: seabed and shoreline`;
  // Same field supplies both real geometry and the refracted surface map.
  // (Snapper's ride runs on down the Superbank to Kirra: its map keeps ~1.45 m texels along it. Coarser ones show the
  // map's height steps as blocky facets in the caustics over the Superbank's shallow sand.)
  const w=breakId==='snapper'?Math.max(1024,Math.ceil((x1-x0)/1.45)):1024,h=640,bytes=new Uint8Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=x0+(x1-x0)*i/(w-1),z=v0+(v1-v0)*j/(h-1)+reefLine(breakId,x),s=sampleReef(breakId,x,z,length),k=(j*w+i)*4;
   const shade=.88+.12*reefNoise(x*.65,z*.65);
   bytes[k]=Math.round(s.r*shade*255);bytes[k+1]=Math.round(s.g*shade*255);bytes[k+2]=Math.round(s.b*shade*255);bytes[k+3]=Math.round(THREE.MathUtils.clamp((s.height+40)/56,0,1)*255);
  }
  reefBase={bytes:bytes.slice(),w,h,x0,x1,v0,v1,id:breakId};reefPatched='';
  texture=new THREE.DataTexture(bytes,w,h,THREE.RGBAFormat);texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
  uniforms.reefMap.value=texture;uniforms.reefBounds.value.set(x0,v0,1/(x1-x0),1/(v1-v0));
 }
 function buildCoral(breakId:BreakId='cloudbreak'){
  const rng=mulberry(87624);
  if(breakId!=='cloudbreak')return;
  const islandStart=root.children.length;
  // A distant island silhouette, not an invented beachfront at the break.
  const sand=mat(0xcfc3a0),green=mat(0x465946);
  const island=addMesh(geo(new THREE.SphereGeometry(1,32,12)),sand);island.position.set(-350,-5,1110);island.scale.set(175,10,97);
  const canopy=addMesh(geo(new THREE.SphereGeometry(1,24,10)),green);canopy.position.set(-353,-1,1114);canopy.scale.set(153,8,77);
  const palms:Parameters<typeof instances>[2]=[];
  for(let i=0;i<210;i++){const angle=i*2.39996,r=Math.sqrt(rng());const x=-353+Math.cos(angle)*140*r,z=1114+Math.sin(angle)*60*r;const scale=.88+rng()*.45;palms.push({p:V(x,-1+8*Math.sqrt(Math.max(.08,1-((x+353)/153)**2-((z-1114)/77)**2)),z),s:V(scale,scale,scale),rot:new THREE.Euler(0,rng()*6.28,0)});}
  // A second, narrower island gives the two nearby resort islands distinct silhouettes.
  const second=addMesh(geo(new THREE.SphereGeometry(1,32,12)),sand);second.position.set(470,-4.6,1500);second.scale.set(100,8.4,43);
  const secondGreen=addMesh(geo(new THREE.SphereGeometry(1,24,10)),green);secondGreen.position.set(470,-2.6,1501);secondGreen.scale.set(88,7,33);
  for(let i=0;i<95;i++){const angle=i*2.39996,r=Math.sqrt(rng()),scale=.85+rng()*.4;palms.push({p:V(470+Math.cos(angle)*83*r,3.2,1500+Math.sin(angle)*27*r),s:V(scale,scale,scale),rot:new THREE.Euler(0,rng()*6.28,0)});}
  const undergrowth:Parameters<typeof instances>[2]=[];
  for(const island of [{x:-353,z:1114,rx:147,rz:68},{x:470,z:1501,rx:85,rz:30}])for(let i=0;i<260;i++){const a=rng()*6.28,r=Math.sqrt(rng()),x=island.x+Math.cos(a)*island.rx*r,z=island.z+Math.sin(a)*island.rz*r;undergrowth.push({p:V(x,4.2+rng()*1.7,z),s:V(2.4+rng()*3,1.3+rng()*2.2,2.3+rng()*2),c:new THREE.Color().setRGB(.06+rng()*.04,.15+rng()*.07,.032+rng()*.025)});}
  instances(geo(new THREE.IcosahedronGeometry(1,1)),mat(0xffffff),undergrowth);
  const palm=palmGeometry(),leafMaterial=mat(0x426b37);leafMaterial.side=THREE.DoubleSide;
  instances(geo(palm.trunk),mat(0x8b775b),palms);instances(geo(palm.fronds),leafMaterial,palms);instances(geo(palm.coconuts),mat(0x7e8750),palms);
  // Preserve the complete original island scenery for the 3D backup.
  photoReplaced.push(...root.children.slice(islandStart));
  for(let i=0;i<6;i++)makeBoat(length+62+i*26,-55-i*12,i);
 }
 function makeBoat(x:number,v:number,phase:number){
  const z=v+reefLine('cloudbreak',x),group=new THREE.Group();group.position.set(x,0,z);group.rotation.y=.55+phase*.21;root.add(group);boats.push({root:group,x,z,phase});
  const hull=addMesh(geo(new THREE.SphereGeometry(1,10,6)),mat(0xe5e3d4),group);hull.scale.set(1.0,.46,3.1);hull.position.y=.35;
  const inside=addMesh(geo(new THREE.BoxGeometry(1.3,.12,3.5)),mat(0x567175),group);inside.position.y=.65;
  const cabin=addMesh(geo(new THREE.BoxGeometry(1.7,.11,2.4)),mat(phase%2?0xd7d4c2:0x315d6a),group);cabin.position.set(0,1.8,-.1);
  const poles=geo(new THREE.CylinderGeometry(.035,.035,1.25,4)),steel=mat(0xb1babe);
  for(const xx of [-.72,.72])for(const zz of [-1,1])addMesh(poles,steel,group).position.set(xx,1.17,zz);
  const motor=addMesh(geo(new THREE.BoxGeometry(.48,.7,.45)),mat(0x26323a),group);motor.position.set(0,.5,-2.8);
 }
 function buildCoast(){
  const coastStart=root.children.length;
  const rng=mulberry(96111),slabs:Parameters<typeof instances>[2]=[],bushes:Parameters<typeof instances>[2]=[];
  const coastEnd=Math.max(935,length+340),coastSpan=coastEnd+365;
  for(let i=0;i<Math.ceil(coastSpan/1300*1500);i++){
   const x=-365+rng()*coastSpan,v=10+rng()*116,z=v+reefLine('jbay',x),s=sampleReef('jbay',x,z,length);
   if(s.hard<.28||s.height>.6)continue;
   slabs.push({p:V(x,s.height-.08,z),s:V(1.4+rng()*3,.18+rng()*.26,.55+rng()*1.6),rot:new THREE.Euler(.02,-.19+rng()*.14,(rng()-.5)*.09),c:new THREE.Color().setRGB(.09+rng()*.05,.11+rng()*.04,.09+rng()*.04)});
  }
  coastalInstances(geo(new THREE.BoxGeometry(1,1,1)),mat(0xffffff),slabs);
  for(let i=0;i<Math.ceil(coastSpan/1300*1400);i++){
   const x=-365+rng()*coastSpan,v=reefShoreOffset(x)+37+rng()*123,z=v+reefLine('jbay',x),s=sampleReef('jbay',x,z,length);
   if(s.height<3)continue;const r=1.6+rng()*3.5;
   bushes.push({p:V(x,s.height,z),s:V(r,.9+r*.4,r*.8),rot:new THREE.Euler(0,rng()*6.28,0),c:new THREE.Color().setRGB(.04+rng()*.035,.07+rng()*.045,.018+rng()*.025)});
  }
  coastalInstances(geo(new THREE.IcosahedronGeometry(1,1)),mat(0xffffff),bushes);
  // Low-rise beachfront settlement behind the dune, with varied pitched roofs,
  // balconies and a few beach-access boardwalks. No invented landmark buildings.
  const walls:Parameters<typeof instances>[2]=[],roofs:Parameters<typeof instances>[2]=[],windows:Parameters<typeof instances>[2]=[],decks:Parameters<typeof instances>[2]=[],posts:Parameters<typeof instances>[2]=[];
  const wallPalette=[0xe2dfca,0xcfc4a5,0xbfbfb3,0xc1b298,0xf0ecd9];
  for(let i=0;i<Math.ceil((coastEnd+290)/20);i++){
   const x=-290+i*20+rng()*5,v=reefShoreOffset(x)+73+(i%3===0?38:0),z=v+reefLine('jbay',x),y=sampleReef('jbay',x,z,length).height;
   const w=8+rng()*4,d=8+rng()*6,h=4.1+rng()*2.8;
   walls.push({p:V(x,y+h/2,z),s:V(w,h,d),c:new THREE.Color(wallPalette[i%wallPalette.length])});
   roofs.push({p:V(x,y+h+.9,z),s:V(w+1,2.8,d+1),c:new THREE.Color(i%4===0?0x805d48:0x485256)});
   for(let row=0;row<2;row++)for(let k=0;k<3;k++)windows.push({p:V(x+(k-1)*w*.28,y+1.4+row*h*.48,z-d/2-.02),s:V(w*.17,h*.22,.08)});
   decks.push({p:V(x,y+h*.52,z-d*.5-.9),s:V(w+1,.2,2.2)});
   for(const sign of [-1,1])posts.push({p:V(x+sign*w*.46,y+h*.25,z-d*.5-1.6),s:V(.18,h*.5,.18)});
  }
  coastalInstances(geo(new THREE.BoxGeometry(1,1,1)),mat(0xffffff),walls);
  const roofG=geo(new THREE.BufferGeometry());
  roofG.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,-.5,.5,-.5,-.5,0,.5,-.5, -.5,-.5,.5,0,.5,.5,.5,-.5,.5, -.5,-.5,-.5,0,.5,-.5,0,.5,.5, -.5,-.5,-.5,0,.5,.5,-.5,-.5,.5, 0,.5,-.5,.5,-.5,-.5,.5,-.5,.5, 0,.5,-.5,.5,-.5,.5,0,.5,.5],3));roofG.setIndex(Array.from({length:roofG.attributes.position.count},(_,i)=>Math.floor(i/3)*3+[0,2,1][i%3]));roofG.computeVertexNormals();
  coastalInstances(roofG,mat(0xffffff),roofs);
  coastalInstances(geo(new THREE.BoxGeometry(1,1,1)),mat(0x324a51),windows);
  coastalInstances(geo(new THREE.BoxGeometry(1,1,1)),mat(0xcac6b0),decks);
  coastalInstances(geo(new THREE.BoxGeometry(1,1,1)),mat(0xcac6b0),posts);
  const planks:Parameters<typeof instances>[2]=[],rails:Parameters<typeof instances>[2]=[];
  for(const x of [65,240,465,710])for(let j=0;j<25;j++){
   const v=reefShoreOffset(x)+10+j*1.7,z=v+reefLine('jbay',x),y=sampleReef('jbay',x,z,length).height+.3;
   planks.push({p:V(x,y,z),s:V(2.1,.12,1.6)});
   if(j%3===0)for(const side of [-1,1])rails.push({p:V(x+side,y+.5,z),s:V(.1,1.1,.1)});
  }
  coastalInstances(geo(new THREE.BoxGeometry(1,1,1)),mat(0x847356),planks);instances(geo(new THREE.BoxGeometry(1,1,1)),mat(0x847356),rails);
  photoReplaced.push(...root.children.slice(coastStart));
 }
 // 'real' (open elevation data) where a break has it, else the photograph.
 // 'toon' is the stylized build of the same real-terrain location.
 const view=()=>(scenery==='real'||scenery==='toon')&&!(id&&REAL_COASTS[id])?'photo':scenery==='toon'?'real':scenery;
 const realStyle=()=>scenery==='toon'?'toon' as const:'real' as const;
 /** Where a real coast placed by its peak (Waimea, Snapper, Duranbah) has water over the game's own beach
  * terrace or land (its straight shoreline means nothing there), the water's optics read the real sea
  * bed: the game's beach showed through as pale shallows across Duranbah's river mouth. Only deepens,
  * and only from 45 m shoreward of the reef line, so the surf zone's own bed (Snapper's shallow
  * Superbank) is the game's. */
 function patchReefFromCoast(){
  if(!texture||!reefBase||reefBase.id!==id)return;
  const coast=!!real&&real.status==='ready'&&(!!real.alignPeak||real.reefBed);
  // (A suck's shelf lies along each wave's own pocket line: patchSuckShelf, again for each wave.)
  const shelf=breakRide?.profile&&suckShelf(breakRide.profile)?breakVariant(breakRide.profile):'';
  const k=fitKey+'|'+(coast?real!.root.matrix.elements.map(v=>v.toFixed(3)).join(',')+(real!.reefBed?'|reef':''):'')+'|'+shelf;if(reefPatched===k)return;reefPatched=k;
  const {bytes:base,w,h,x0,x1,v0,v1}=reefBase,out=texture.image.data as Uint8Array;out.set(base);
  if(coast)patchCoastBed(out);
  patchShoals(out);
  patchSuckShelf(out);
  texture.needsUpdate=true;
  laySeabed(coast&&real!.reefBed?out:undefined);
  rebed();
 }
 /** The real sea bed (look.reefRim, real-coast.ts: Teahupoʻo's reef, its pass and the reef across it, from Sentinel-2)
  * as the seabed the water shows: everywhere but along the ride, where the game's own reef that the wave and the ride
  * read (sampleReef: reef-draw.ts, ride-geography.ts) stays, from the rim the waves break on (where the face draws the
  * water down off the reef in front of it) to past the whitewater's carry, up the reef from the takeoff to the ride's
  * end, eased into the real bed over ~20-50 m; outside the rim, behind the wave, the real outer slope. The real
  * bottom's colours throughout: dark coral, pale coral sand (the water's coral bed reads the map's brightness). Off the
  * real reef's grid the game's own stays. */
 function patchRealReef(out:Uint8Array){
  const {bytes:base,w,h,x0,x1,v0,v1}=reefBase!,real_=real!,e=real_.root.matrix.clone().invert().elements,ss=THREE.MathUtils.smoothstep;
  // (The sand mid-bright: the coral bed (clearwater-optics.ts) swells pale sand pockets on a pale map, white blobs over
  // the lagoon's floor.)
  const start=20,end=20+length,pale=[.27,.28,.24],coral=[.1,.105,.075];
  for(let i=0;i<w;i++){const x=x0+(x1-x0)*i/(w-1),line=reefLine(id!,x),rim=reefEdgeOffset(id!,x,length),along=ss(x,start-300,start-220)*(1-ss(x,end+10,end+50));
   for(let j=0;j<h;j++){const v=v0+(v1-v0)*j/(h-1),z=v+line,fx=e[0]*x+e[8]*z+e[12],fz=e[2]*x+e[10]*z+e[14],r=real_.reefAt(fx,fz);if(!r)continue;
    // (The sea at least a metre deep over the reef's flats (some read 0.3 m): the game never bares its reef. Land from
    // the coast's own heights, its mapped waterline.)
    const q=(j*w+i)*4,ground=real_.heightAt(fx,fz),land=ground!==undefined&&ground>0?ground:Math.min(r[0],-1);
    // Metres shoreward of the game's own rim (in the world: the fit stretches the break across the reef).
    const m=(v-rim)*fit.across,ride=along>0?along*ss(m,5,25)*(1-ss(m,110,160)):0;
    const n=reefNoise(x*.13+3,z*.13),k=THREE.MathUtils.clamp((r[1]*(.85+.3*n)-.1)/.5,0,1),hg=base[q+3]/255*56-40,bed=hg+(THREE.MathUtils.clamp(land,-40,16)-hg)*(1-ride);
    out[q+3]=Math.round(THREE.MathUtils.clamp((bed+40)/56,0,1)*255);
    // (Off the fore-reef the floor falls away into the dark: no coral or sand showing through 40 m of sea, where the
    // map's floor ends.)
    const dark=1-.85*ss(-bed,15,40);
    for(let c=0;c<3;c++)out[q+c]=Math.round(THREE.MathUtils.clamp((pale[c]*(.84+.16*n)+(coral[c]-pale[c])*k)*dark,0,1)*255);}}
 }
 /** The bed under a point in the coast's frame, as drawn: the seabed mesh (each cell's two triangles), or a shown real
  * coast's own ground where that stands over it; and how pale the mesh's bottom is there (0 reef .. 1 sand). What the
  * dressing stands on. */
 const coastInverse=new THREE.Matrix4();let coastShown=false;
 const bedAt=(x:number,z:number)=>{
  const sb=seabed;if(!sb||id===undefined)return undefined;
  const xs=sb.xs,last=xs.length-1;if(!(x>=xs[0]&&x<xs[last]))return undefined;
  let lo=0,hi=last;while(hi-lo>1){const m=(lo+hi)>>1;if(xs[m]<=x)lo=m;else hi=m;}
  const fj=(z-reefLine(id,x)-sb.v0)/(sb.v1-sb.v0)*sb.nv;if(!(fj>=0&&fj<sb.nv))return undefined;
  const j=Math.floor(fj),u=(x-xs[lo])/(xs[lo+1]-xs[lo]),w=fj-j,n=sb.nv+1,p=sb.g.attributes.position.array as Float32Array,c=sb.g.attributes.color.array as Float32Array;
  // (Corners a (i,j), b (i,j+1), d (i+1,j), e (i+1,j+1); the triangles a,b,d and d,b,e.)
  const a=(lo*n+j)*3,b=a+3,d=a+n*3,e=d+3,lower=u+w<=1;
  const at=(v:Float32Array,o:number)=>lower?v[a+o]+u*(v[d+o]-v[a+o])+w*(v[b+o]-v[a+o]):v[e+o]+(1-u)*(v[b+o]-v[e+o])+(1-w)*(v[d+o]-v[e+o]);
  let y=at(p,1);
  // (Its ground is drawn only above -0.6 m (real-coast.ts): its rocks and land, where nothing goes.)
  if(coastShown){const m=coastInverse.elements,g=real!.heightAt(m[0]*x+m[8]*z+m[12],m[2]*x+m[10]*z+m[14]);if(g!==undefined&&g> -.6&&g>y)y=g;}
  const t=bedPale.value;return {y,pale:THREE.MathUtils.smoothstep(at(c,0)*.3+at(c,1)*.55+at(c,2)*.15,t.x-t.y,t.x+t.y)};
 };
 /** Where the bed is sand: the palest share of the wet bed that the habitat has as sand (seabed-dressing.ts SAND_SHARE). */
 function shadeBed(){
  const sb=seabed,habitat=dressing.habitat;if(!sb||!habitat)return;
  const share=SAND_SHARE[habitat];if(share>=1){bedPale.value.set(-1,.01);return;}
  const p=sb.g.attributes.position.array as Float32Array,c=sb.g.attributes.color.array as Float32Array,lum:number[]=[];
  // (Over the bed it dresses, not the deep sea floor's dark beyond the reef.)
  for(let k=0;k<p.length;k+=12)if(p[k+1]< -DRESSING.minDepth&&p[k+1]> -12)lum.push(c[k]*.3+c[k+1]*.55+c[k+2]*.15);
  if(lum.length<16){bedPale.value.set(2,.01);return;}
  lum.sort((a,b)=>a-b);const q=(f:number)=>lum[Math.round(THREE.MathUtils.clamp(f,0,1)*(lum.length-1))];
  bedPale.value.set(q(1-share),Math.max(.004,(q(1-share+.05)-q(1-share-.05))/2));
 }
 /** The bed changed (a new break, a real coast shown or hidden, laid on or refitted): dress it again. */
 function rebed(){
  coastShown=!!real&&real.status==='ready'&&real.root.visible;if(coastShown)coastInverse.copy(real!.root.matrix).invert();
  shadeBed();dressing.invalidate();
 }
 /** The seabed mesh on the real sea bed (patchRealReef's map: its heights and colours), or back on the game's own: under
  * the water it shows through, and laid on the game's own reef it showed that reef's pass and lagoon under the real one. */
 function laySeabed(map?:Uint8Array){
  const sb=seabed;if(!sb||!reefBase||(!map&&!sb.real))return;
  const p=sb.g.attributes.position as THREE.BufferAttribute,c=sb.g.attributes.color as THREE.BufferAttribute;
  if(!map){(p.array as Float32Array).set(sb.positions);(c.array as Float32Array).set(sb.colors);sb.real=false;}
  else{const {w,h,x0,x1,v0,v1}=reefBase;sb.real=true;
   const texel=(x:number,v:number,k:number)=>{const fi=THREE.MathUtils.clamp((x-x0)/(x1-x0)*(w-1),0,w-1.001),fj=THREE.MathUtils.clamp((v-v0)/(v1-v0)*(h-1),0,h-1.001),i=Math.floor(fi),j=Math.floor(fj),u=fi-i,t=fj-j,q=(j*w+i)*4+k;
    return (map[q]*(1-u)+map[q+4]*u)*(1-t)+(map[q+w*4]*(1-u)+map[q+w*4+4]*u)*t;};
   for(let i=0;i<sb.xs.length;i++)for(let j=0;j<=sb.nv;j++){const k=i*(sb.nv+1)+j,x=sb.xs[i],v=sb.v0+(sb.v1-sb.v0)*j/sb.nv;
    p.setY(k,texel(x,v,3)/255*56-40);c.setXYZ(k,texel(x,v,0)/255,texel(x,v,1)/255,texel(x,v,2)/255);}}
  p.needsUpdate=c.needsUpdate=true;sb.g.computeVertexNormals();sb.g.computeBoundingSphere();
 }
 function patchCoastBed(out:Uint8Array){
  if(real!.reefBed){patchRealReef(out);return;}
  const {bytes:base,w,h,x0,x1,v0,v1}=reefBase!,real_=real!,e=real_.root.matrix.clone().invert().elements;
  // Snapper's Superbank (look.superbank): a shallow sandbank along the point, bank.depth m deep, from just
  // outside the line the waves break along in to the beach, the length of the ride; deep, blue water outside it.
  // Its edge runs parallel to that line (the ride's pocket path: parent z = -48 + the travel speed x the time the
  // peel reaches x), bank.outside m out from it, widening at the point to take in the takeoff by the rocks. (The
  // ride fit puts the break frame's own reef line ~190 m inshore of the waves at Snapper, and on a diagonal, so
  // the bank is laid in the parent space.) It only raises deeper water.
  const bank=breakRide?.profile?real_.superbank:undefined,takeoffX=real_.takeoff?.[0]??20,breakZ=new Float32Array(w),flat=real_.reefFlat;
  if(bank&&breakRide?.profile)for(let i=0;i<w;i++)breakZ[i]=pocketZ(breakRide.profile,x0+(x1-x0)*i/(w-1),breakRide);
  for(let j=0;j<h;j++){const v=v0+(v1-v0)*j/(h-1),take=THREE.MathUtils.smoothstep(v,20,60);if(take<=0&&!bank)continue;
   for(let i=0;i<w;i++){const x=x0+(x1-x0)*i/(w-1),z=v+reefLine(id!,x),q=(j*w+i)*4+3,hg=base[q]/255*56-40;let bed=hg;
    // Past the surf zone the real sea bed is the bed (shallower or deeper: the game's straight beach line
    // left a straight edge), blended in from 20 to 60 m shoreward of the reef line; toward the map's edges
    // it falls away to the open sea's, as it is outside the map (no seam).
    if(take>0){const hr=real_.heightAt(e[0]*x+e[8]*z+e[12],e[2]*x+e[10]*z+e[14]);
     // (look.reefFlat, Sunset's: the game's own reef flat on in to the real beach; the real bed where it is shallower,
     // the beach, or the game's own deeper, off the reef's end.)
     if(hr!==undefined&&hr<-.6){const edge=THREE.MathUtils.smoothstep(Math.min(x-x0,x1-x,v1-v),0,180),r=Math.max(hr,-14),bedR=flat!==undefined?Math.max(r,Math.min(hg,-flat)):r,real_=-40+(bedR+40)*edge;bed=hg+(real_-hg)*take;}}
    if(bank){const d=fit.across*z+fit.offset+fit.shear*(x-20)-breakZ[i],ss=THREE.MathUtils.smoothstep;
     // (Flat, with a short slope at its edge, steeper than one of the reef map's 22 cm height steps per 1.45 m
     // texel: shallow water shows the steps as blocky facets in the caustics wherever the depth drifts slowly.)
     // (The edge wanders along the line and shelves off over ~35 m: a sandbank's edge, not a ruled line.)
     const n=reefNoise(x*.011+5,3.1),m=reefNoise(x*.0045+11,7.3),edge=bank.outside+32*(1-ss(x-takeoffX,20,120))-8*n-16*(m-.5);
     const wb=ss(d,-edge-35,-edge)*ss(x,-70+30*n,0)*(1-ss(x,length+60,length+200));
     bed+=(Math.max(bed,-bank.depth)-bed)*wb;}
    if(bed!==hg)out[q]=Math.round(THREE.MathUtils.clamp((bed+40)/56,0,1)*255);}}
 }
 /** The break's shoals down the line (line-sections.ts): shallower than where the waves break around them
  * (that is why they break early), out to sea of the line the waves break along as far as each pushes the
  * break (its reach), cresting SHOAL_RISE m above that line's depth, then falling away down their seaward
  * face. Pale: a sandbank's sand, a reef's flat. They only raise the bed. */
 // A shelf a suck bares (suck-shelf.ts, Nias's), laid in the ride's own coordinates: the water reads it as the bed,
 // shallow over it and thin at the line the drained water meets it, not the deeper reef the map has under it.
 function patchSuckShelf(out:Uint8Array){
  const p=breakRide?.profile,c=suckShelf(p);if(!p||!c||!reefBase)return;
  const {w,h,x0,x1,v0,v1}=reefBase,from=BREAK_ORIGIN+c.from*p.length-c.ease,to=BREAK_ORIGIN+c.to*p.length+c.ease;
  for(let i=Math.max(0,Math.floor((from-x0)/(x1-x0)*(w-1)));i<=Math.min(w-1,Math.ceil((to-x0)/(x1-x0)*(w-1)));i++){
   const x=x0+(x1-x0)*i/(w-1);
   for(let j=0;j<h;j++){
    // (The shelf proper, not the skirt it sinks away into: over the deep water seaward of the reef that left a ruled edge.)
    const v=v0+(v1-v0)*j/(h-1),y=suckShelfHeight(p,x,geographyShift(fit,x)+fit.across*(v+reefLine(p.id,x)));if(y<-4)continue;
    const q=(j*w+i)*4+3,a=Math.round(THREE.MathUtils.clamp((y+40)/56,0,1)*255);if(a>out[q])out[q]=a;
   }
  }
 }
 function patchShoals(out:Uint8Array){
  const ride=breakRide,p=ride?.profile;if(!p||!reefBase)return;
  const {w,h,x0,x1,v0,v1}=reefBase,swell=ride.waveSpeed/3.6;
  const shoals=breakShoals(p,ride.speed,swell);if(!shoals.length)return;
  const across=(z:number,x:number)=>geographyReferenceZ(fit,x,z)-reefLine(p.id,x);
  const texel=(x:number,v:number)=>{const i=Math.round((x-x0)/(x1-x0)*(w-1)),j=Math.round((v-v0)/(v1-v0)*(h-1));return i>=0&&i<w&&j>=0&&j<h?j*w+i:-1;};
  const height=(q:number)=>out[q*4+3]/255*56-40;
  const SHOAL_RISE=2;
  for(const sh of shoals){
   const [a,b]=shoalExtent(sh);
   const i0=Math.max(0,Math.floor((a-4-x0)/(x1-x0)*(w-1))),i1=Math.min(w-1,Math.ceil((b+4-x0)/(x1-x0)*(w-1)));
   for(let i=i0;i<=i1;i++){
    // (Drawn a little broader along the line than its reach falls off, so its top reads as one patch.)
    const x=x0+(x1-x0)*i/(w-1),reach=Math.max(shoalReachAt(sh,x),.6*shoalReachAt(sh,x+(sh.x-x)*.35));if(reach<=.5)continue;
    // The break line here: where the pocket is as the curl reaches x (ride-geography.ts), and its depth.
    const lineZ=pocketZ(p,x,ride),lineQ=texel(x,across(lineZ,x));if(lineQ<0)continue;
    const lineBed=height(lineQ),c=lineQ*4,fall=Math.max(.04,sh.face);
    for(let j=0;j<h;j++){
     const v=v0+(v1-v0)*j/(h-1),z=geographyShift(fit,x)+fit.across*(v+reefLine(p.id,x)),out_=lineZ-z;
     if(out_<-2||out_>reach+40)continue;
     // Its crest over the whole reach (rounded over its top), then its face falling away to the sea.
     const top=Math.min(1,Math.sin(Math.PI*THREE.MathUtils.clamp(out_/reach,0,1))*2.5),crest=lineBed+SHOAL_RISE*(.55+.45*top)*Math.min(1,reach/6);
     const shoal=out_<=reach?crest:crest-fall*(out_-reach);
     const q=(j*w+i)*4,bed=out[q+3]/255*56-40,inside=THREE.MathUtils.smoothstep(out_,-3,3);if(shoal<=bed||inside<=0)continue;
     const k=THREE.MathUtils.clamp((shoal-bed)/1.2,0,1)*inside;
     out[q+3]=Math.round(THREE.MathUtils.clamp((bed+(shoal-bed)*inside+40)/56,0,1)*255);
     for(let ch=0;ch<3;ch++)out[q+ch]=Math.round(out[q+ch]+(Math.min(255,out[c+ch]*1.12+28)-out[q+ch])*k*.85);
    }
   }
  }
 }
 /** Height (m above the sea) of the real coast's ground that counts as dry sand. */
 const DRY_SAND=.3;let landMarked='';
 /** Landmarks standing in the surf (the Rock), wave-local and unmirrored: outline (x, z pairs), the
  * root and unit axis of its length, its top along it. The wave meets them as it meets the sand. */
 interface SurfSolid {poly:Float32Array;root:[number,number];axis:[number,number];length:number;crest:LandmarkSolid['crest'];bounds:[number,number,number,number];
  /** The root in the real coast's own frame, where its shore clock times the beach's waves (shore-water.ts). */shoreP:[number,number]}
 let solids:SurfSolid[]=[];
 const solidPoint=new THREE.Vector3(),toWave=new THREE.Matrix4();
 function collectSolids(){
  solids=[];if(!real||real.status!=='ready'||!real.root.visible||!root.parent)return;
  root.parent.updateWorldMatrix(true,true);real.root.updateWorldMatrix(false,true);toWave.copy(root.parent.matrixWorld).invert();
  const coast=real;
  coast.root.traverse(o=>{
   const sd=o.userData.solid as LandmarkSolid|undefined;if(!sd)return;
   const at=(x:number,z:number):[number,number]=>{solidPoint.set(x,0,z).applyMatrix4(o.matrixWorld).applyMatrix4(toWave);return [solidPoint.x,solidPoint.z];};
   const S=32,pts:[number,number][]=[];
   for(let i=0;i<=S;i++)pts.push(at(i/S*sd.length,rockTableAt(sd.lo,i/S)));
   for(let i=S;i>=0;i--)pts.push(at(i/S*sd.length,rockTableAt(sd.hi,i/S)));
   const root_=at(0,0),tip=at(sd.length,0),len=Math.hypot(tip[0]-root_[0],tip[1]-root_[1])||1;
   const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),shoreP=coast.root.worldToLocal(o.localToWorld(solidPoint.set(0,0,0)));
   solids.push({poly:Float32Array.from(pts.flat()),root:root_,axis:[(tip[0]-root_[0])/len,(tip[1]-root_[1])/len],length:len,crest:sd.crest,
    bounds:[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)],shoreP:[shoreP.x,shoreP.z]});
  });
 }
 /** A surf solid's top (m above the sea) at a wave-local point inside it, else undefined. */
 function solidTop(x:number,z:number){
  for(const s of solids){
   const [x0,x1,z0,z1]=s.bounds;if(x<x0||x>x1||z<z0||z>z1)continue;
   let inside=false;const p=s.poly,n=p.length/2;
   for(let i=0,j=n-1;i<n;j=i++){const xi=p[2*i],zi=p[2*i+1],xj=p[2*j],zj=p[2*j+1];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;}
   if(inside)return rockTableAt(s.crest,Math.min(1,Math.max(0,((x-s.root[0])*s.axis[0]+(z-s.root[1])*s.axis[1])/s.length)));
  }
  return undefined;
 }
 const realInverse=new THREE.Matrix4();let realInverseKey='';
 /** Where the shown real coast's dry sand begins along the ride, every few metres (break-profile.ts
  * setBreakShoreline: the wave dies as it reaches it), and where the ride's breaking line (the pocket's
  * path) first runs onto it (setBreakLandEnd: a shorebreak dumps just before it). The player at Waimea,
  * Oct 2026: the wave broke on across the dry sand. Cleared without a real coast shown. */
 // The last swell fronts solved (swell-fronts.ts), kept while the traced shoreline and the period stay the same.
 let lastFronts:{line:Float32Array;period:number;fronts:SwellFronts}|undefined;
 function markLandEnd(){
  const p=breakRide?.profile;if(!p||!breakRide)return;
  // (Not where the coast moves during the ride: Duranbah's false travel distance. An A-frame's coast is mirrored
  // about the peak for its other shoulder (applyParallax), so it is read through the mirror: the player at Lowers,
  // Oct 2026, rode on up the cobble beach.)
  if(!real||real.status!=='ready'||!real.root.visible||COAST_PARALLAX[p.id]){if(landMarked){landMarked='';solids=[];setBreakLandEnd(p,undefined);setBreakShoreline(p,undefined);}return;}
  const k=fitKey+'|'+mirrorAt+'|'+real.root.matrix.elements.map(v=>v.toFixed(3)).join(',');if(landMarked===k)return;landMarked=k;
  // Measured on the wave's own timing: the dump the land end moves earlier quickens the peel there,
  // which would move where the line meets the sand.
  setBreakLandEnd(p,undefined);collectSolids();
  const e=real.root.matrix.clone().invert().elements,travel=breakRide.waveSpeed/3.6,ride={...breakRide},coast=real;
  // Dry sand, or a solid standing in the surf (the Rock): the wave meets both.
  const dry=(x:number,zParent:number)=>{
   if(solidTop(x,zParent)!==undefined)return true;
   const xr=mirrorAt===undefined?x:2*mirrorAt-x,z=geographyReferenceZ(fit,xr,zParent),h=coast.heightAt(e[0]*xr+e[8]*z+e[12],e[2]*xr+e[10]*z+e[14]);
   return h!==undefined&&h>DRY_SAND;
  };
  const ground=(x:number,z:number)=>dry(x,z)&&(solidTop(x,z)!==undefined||dry(x,z+3)&&dry(x,z+6));
  // From the open sea in, the first ground that stays dry (a lone hump of the bed does not stop the wave;
  // a mapped solid does): coarse steps, then to half a metre.
  // (At Snapper, in as far as the ride's breaking line reaches and well past it: down the Superbank, Kirra Beach lies
  // ~1.5 km in.)
  const step=2,x0=Math.floor(breakPosition(p,0))-80,x1=Math.ceil(breakPosition(p,1))+160,n=Math.ceil((x1-x0)/step)+1,line=new Float32Array(n).fill(Infinity);
  const zFar=p.id==='snapper'?Math.max(1200,pocketZ(p,x1,ride)+400):1200;
  for(let i=0;i<n;i++){const x=x0+i*step;for(let z=-60;z<=zFar;z+=4)if(ground(x,z)){let zz=z-4;while(zz<z&&!ground(x,zz))zz+=.5;line[i]=zz;break;}}
  // The swell's fronts over this coast's seabed, where the break has them (CREST_REFRACTION fronts): from the Back Beach
  // side, well up the line, to past the ride's end, and from the open sea in to the sand.
  const refraction=CREST_REFRACTION[p.id]?.fronts;let fronts:SwellFronts|undefined;
  if(refraction){
   const same=lastFronts&&lastFronts.period===refraction.period&&lastFronts.line.length===line.length&&lastFronts.line.every((v,i)=>v===line[i]);
   if(same)fronts=lastFronts!.fronts;
   else{
    let zMin=Infinity,zMax=-Infinity;for(const v of line)if(Number.isFinite(v)){zMin=Math.min(zMin,v);zMax=Math.max(zMax,v);}
    if(Number.isFinite(zMin)){
     const depth=(x:number,zParent:number)=>{
      if(solidTop(x,zParent)!==undefined)return 0;
      const xr=mirrorAt===undefined?x:2*mirrorAt-x,z=geographyReferenceZ(fit,xr,zParent),h=coast.heightAt(e[0]*xr+e[8]*z+e[12],e[2]*xr+e[10]*z+e[14]);
      return h===undefined?undefined:-h;
     };
     fronts=solveSwellFronts(depth,{x0:x0-1400,x1:x1+150,z0:zMin-SWELL_FRONTS.seaward,z1:zMax+20},refraction.period);
     lastFronts={line:line.slice(),period:refraction.period,fronts};
    }
   }
  }
  setBreakShoreline(p,{x0,step,z:line,fronts,peelRatio:fronts?travel/breakRide.speed:undefined});
  let land:number|undefined;
  for(let x=entryZone(p,'peak').x;x<=breakPosition(p,1)+40;x+=2)if(dry(x,pocketZ(p,x,ride))){land=breakProgress(p,x);break;}
  setBreakLandEnd(p,land);
 }
 function syncPhoto(){
  const realActive=view()==='real'&&real?.status==='ready',photoActive=view()==='photo'&&photo?.status==='ready',active=realActive||photoActive;
  photoLandHidden.value=active?1:0;
  if(photo)photo.root.visible=!!photoActive;
  if(real)real.root.visible=!!realActive;
  photoReplaced.forEach(o=>o.visible=!active);coastalScenery?.setPhotographic(!!active);
  if(realActive)patchReefFromCoast();
  rebed();
  markLandEnd();
  // Snapper's Superbank: sandy, disturbed water fixed in place by the rocks at the takeoff, reaching 40 m in.
  const takeoff=realActive?real?.takeoff:undefined,sand=takeoff?real!.sandyFace:0;
  uniforms.reefSand.value.set(takeoff?takeoff[0]:0,takeoff?takeoff[1]:0,40,sand);
  // Water that carries fine sand (Snapper's): blue-green, the bed hidden past a few metres.
  uniforms.reefSilt.value=realActive?real?.silt??0:0;uniforms.reefTurquoise.value=realActive?real?.turquoise??0:0;uniforms.reefOcean.value=realActive?real?.ocean??0:0;uniforms.reefCoastal.value=realActive?real?.coastal??0:0;
  options.onPhotoChange?.();
 }
 function ensurePhoto(){
  if(!options.atlas&&id&&view()==='photo'&&!photo&&COAST_PHOTOS[id]){photo=createPhotographicCoast(id,length,syncPhoto);photo.setLighting(photoDark);root.add(photo.root);}
  if(real&&real.style!==realStyle()){root.remove(real.root);real.dispose();real=undefined;}
  if(!options.atlas&&id&&view()==='real'&&!real){real=createRealCoast(id,syncPhoto,undefined,realStyle());real.fitTo(fit,baseMatrix,peakX,length);real.setLighting(photoDark);real.setFirelight(firelight);real.setHaze(haze);real.setShallows(shallowsOn);root.add(real.root);}
  syncPhoto();
 }
 function configure(next:BreakId|undefined,rideLength=480,handedness=-1,ride?:WaveSettings){
  if(!hasBreakScenery(next))next=undefined;
  const active=!options.atlas&&next&&ride?.profile?.id===next?ride:undefined;
  const nextFitKey=active?`${next}:${rideLength}:${active.profile!.seed}:${active.profile!.start}:${active.speed}:${active.waveSpeed}:${active.height}:${active.throw}:${active.steepness}:${active.incomingSteepness}:${active.hollow}:${active.thickness}:${active.barrelRoundness}:${active.wallVariance}`:'';
  if(nextFitKey!==fitKey){
   fitKey=nextFitKey;fit=active?fitRideGeography(active):{...REFERENCE_GEOGRAPHY};
   // (Where the ride's wave first breaks: a real coast placed by its peak puts the real peak there.)
   peakX=active?.profile?entryZone(active.profile,'peak').x:undefined;breakRide=active?{...active,secret:undefined}:undefined;
   baseMatrix.set(1,0,0,0, 0,1,0,0, fit.shear,0,fit.across,fit.offset-20*fit.shear, 0,0,0,1);applyParallax();
   uniforms.reefDrift.value.set(fit.shear,fit.offset,fit.across);real?.fitTo(fit,baseMatrix,peakX,rideLength);patchReefFromCoast();markLandEnd();
  }
  const nextKey=next?`${next}:${rideLength}`:'';
  uniforms.reefBottom.value.set(next?seabedKind(next):0,0);
  uniforms.reefSandColor.value.fromArray(seabedSandColor(next));
  uniforms.reefCoral.value.fromArray(seabedCoral(next));
  uniforms.reefSediment.value=next==='skeleton-bay'?1:0;
  // (A-frames only: elsewhere a flipped hand is the lab's mirror-image break.)
  const flip=next&&isAFrameBreak(next)&&handedness!==BREAK_CONFIG[next].hand&&peakX!==undefined?peakX:undefined;
  if(flip!==mirrorAt){mirrorAt=flip;applyParallax();markLandEnd();}
  uniforms.reefShape.value.set(next?1:0,next?reefSlope(next):0,mirrorAt===undefined?handedness:-handedness,next?BREAK_GEOGRAPHY[next].clarity:0);
  // (A suck's shelf moves with each wave's pocket line: its patch follows the wave, patchSuckShelf.)
  if(nextKey===key){if(breakRide?.profile&&suckShelf(breakRide.profile))patchReefFromCoast();root.visible=!!next;return;}clear();key=nextKey;id=next;length=rideLength;root.visible=!!id;
  if(!id)return;buildTerrain(id);
  root.add(dressing.group);dressing.configure({habitat:habitatOf(seabedKind(id),seabedCoral(id)),seed:[...id].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),2166136261),bed:bedAt,
   // (A reef's fingers run out across its line, the way its depths fall.)
   run:[-reefSlope(id)/Math.hypot(reefSlope(id),1),1/Math.hypot(reefSlope(id),1)]});rebed();
  // (Its shoals, and a real coast's bed once that is in: the fit was set before this terrain existed.)
  patchReefFromCoast();
  if(id==='cloudbreak')buildCoral();else if(id==='jbay')buildCoast();
  else if(isInitialBreak(id)){if(INITIAL_BREAKS[id].substrate==='coral')buildCoral(id);coastalScenery=createInitialBreakScenery(id,length);root.add(coastalScenery.root);}
  else {if(id!=='snapper')buildCoral(id);coastalScenery=createNewBreakScenery(id,length,options.atlas);root.add(coastalScenery.root);}
  ensurePhoto();
  counts={triangles:0,instances:0,drawCalls:0};
  root.traverse(o=>{if(o instanceof THREE.Mesh){const n=o instanceof THREE.InstancedMesh?o.count:1;counts.triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*n;counts.instances+=n;counts.drawCalls++;}});
 }
 function bind(target:WaterReef){if(target.reefMap.value!==uniforms.reefMap.value)target.reefMap.value.dispose();target.reefMap=uniforms.reefMap;target.reefBounds=uniforms.reefBounds;target.reefShape=uniforms.reefShape;target.reefDrift=uniforms.reefDrift;target.reefBottom=uniforms.reefBottom;target.reefSandColor=uniforms.reefSandColor;target.reefCoral=uniforms.reefCoral;target.reefParallax=uniforms.reefParallax;target.reefSediment=uniforms.reefSediment;target.reefSand=uniforms.reefSand;target.reefSilt=uniforms.reefSilt;target.reefTurquoise=uniforms.reefTurquoise;target.reefOcean=uniforms.reefOcean;target.reefCoastal=uniforms.reefCoastal;target.reefCrumble=uniforms.reefCrumble;target.reefPoolInverse=uniforms.reefPoolInverse;}
 return {root,uniforms,bind,configure,
  setScenery(next:CoastScenery){scenery=next;ensurePhoto();},get scenery(){return scenery;},
  get photoStatus(){return photo?.status??'off';},get photoSource(){return photo?.photo;},
  setPhotoLighting(dark:number){photoDark=dark;photo?.setLighting(dark);real?.setLighting(dark);},
  /** Firelight in the real coast's trees: 0 by day, 1 by moonlight. */
  setFirelight(k:number){firelight=k;real?.setFirelight(k);},setHaze(color:THREE.Color){haze.copy(color);real?.setHaze(color);},setShallows(on:boolean){shallowsOn=on;real?.setShallows(on);},get realStatus(){return real?.status??'off';},worldZ:(x:number,z:number)=>z*fit.across+geographyShift(fit,x),get geography(){return {...fit};},get viewDistance(){return (view()==='real'?(id==='temae'?46000:22000):view()==='photo'?16000:id==='temae'?10000:2000)*fit.across;},get id(){return id;},get stats(){return {...counts};},
  /** Each frame before the render: the coast's level of detail follows the camera. */
  followCamera(camera:THREE.Camera){real?.followCamera(camera);},
  /** False travel distance (coast-parallax.ts): shift the coast and its seabed, wave-local metres. */
  setParallax(dx:number,dz:number){if(parallax.x===dx&&parallax.y===dz)return;parallax.set(dx,dz);applyParallax();},
  /** The coast's slide now (setParallax), wave-local x and z: what stands on it moves with it. */
  get parallax():readonly [number,number]{return [parallax.x,parallax.y];},
  /** A landmark's top (world) for the cameras to frame, at a location that has one. */
  frameLandmark(out:THREE.Vector3){return real?.root.visible?real.frameLandmark(out):undefined;},
  /** The Carpark view's spot on the shown real coast (wave-local, before the ride's mirroring), at a location that has
   * one (Angourie's main car park): through an A-frame's mirror and the coast's slide, as the land is shown. */
  get carpark():[number,number,number]|undefined{const c=real?.root.visible?real.carpark:undefined;if(!c)return undefined;
   return [(mirrorAt===undefined?c[0]:2*mirrorAt-c[0])+parallax.x,c[1],c[2]+parallax.y];},
  /** The shown real coast's beach for the shoreline cameras, when it has one (laid along the reef: its sand,
   * the rider's sightline over the water, how far down the line to film from; beach-film.ts). */
  /** The shown real coast's ground height (m) at a wave-local point (read through an A-frame's mirror), where it
   * has one: the beach for a wipeout thrown up onto the sand to land on, the water's edge a closeout carries to. */
  groundAt(x:number,z:number){return parallax.x!==0||parallax.y!==0?undefined:groundSeen(x,z);},
  /** The seabed's height the water draws at a wave-local point (the reef map's: undefined off it). */
  seabedAt(x:number,z:number){
   if(!texture||!reefBase||reefBase.id!==id)return undefined;
   const {w,h,x0,x1,v0,v1}=reefBase,v=(z-geographyShift(fit,x))/fit.across-reefLine(id,x),i=Math.round((x-x0)/(x1-x0)*(w-1)),j=Math.round((v-v0)/(v1-v0)*(h-1));
   return i<0||j<0||i>=w||j>=h?undefined:(texture.image.data as Uint8Array)[(j*w+i)*4+3]/255*56-40;
  },
  /** The same ground as it is shown, where the coast parallax has slid it along (Duranbah, coast-parallax.ts): for the
   * beach cameras, which stand on the beach the player sees (shoreline-spot.ts). */
  groundSeenAt(x:number,z:number){return groundSeen(x,z);},
  /** Landmarks standing in the surf (the Rock), wave-local: for the water's play round them (rock-surge.ts). */
  get solids(){return solids as readonly {poly:Float32Array;root:[number,number];axis:[number,number];length:number;bounds:[number,number,number,number];shoreP:[number,number]}[];},
  get realFilm(){const r=real;if(!r?.root.visible||r.filmFrom===undefined)return undefined;
   return {ahead:r.filmFrom,lens:r.filmLens,blur:r.filmBlur,toward:r.filmToward,filmer:r.filmer,beach:(x:number,z:number,eye?:number)=>r.beach(x,z,-3,eye),sees:(a:[number,number,number],b:[number,number,number])=>r.sees(a,b)};},
  update(t:number,cameraHeight=1,relief=false,cameraXZ?:{x:number;z:number}){time.value=t;coastalScenery?.update(t);real?.update(t);
   for(const boat of boats){boat.root.position.y=.08+Math.sin(t*.65+boat.phase)*.11;boat.root.rotation.z=Math.sin(t*.48+boat.phase)*.025;}},
  /** After the underwater check each frame: the bed's dressing round the lens while it is under the water. */
  dressSeabed(camera:THREE.Camera,under:boolean,t:number){root.updateWorldMatrix(true,false);dressing.update(camera.getWorldPosition(lens),root,under&&root.visible,t);},
  /** The bed's habitat and the items drawn round the lens now (seabed-dressing.ts). */
  get seabedItems(){return {habitat:dressing.habitat,laying:dressing.laying,...dressing.counts};},
  dispose(){clear();dressing.dispose();fallbackMap.dispose();}};
}
function mulberry(seed:number){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}

