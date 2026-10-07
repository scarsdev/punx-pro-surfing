import * as THREE from 'three';

/** A distant island seen from a break (tools/terrain/build_far.py: Tahiti
 * across the channel from Temae, user's photos Oct 2026), as one coarse mesh
 * in the coast's own frame: only the land and the slopes running into the
 * sea; dark rainforest up the valleys, rockier ridges up top, and the towns
 * (Papeete to Mahina in the photos) as white blocks along the waterfront and
 * houses climbing the hills behind (farIslandBuildings, from the grid's
 * built-up share). Hazed by the coast's aerial perspective (real-coast.ts addHaze). */
export const FAR_ISLAND={
 /** Below this (m) a cell is sea: no triangle unless a corner stands above it. */
 sea:.5,
 /** Coastal plain (m) where the towns are, and the share of its cells that read as buildings. */
 town:55,townShare:.38,
 forest:new THREE.Color(0x2b4630),valley:new THREE.Color(0x203826),ridge:new THREE.Color(0x4d5d4c),plain:new THREE.Color(0x56704b),roofs:new THREE.Color(0xe4e0d4),
 /** The cloud cap over its high ground (every one of the user's photos has it): puffs over cells above
  * `above` m, how many, their width range (m) and how far above the ground (m). */
 clouds:{above:900,count:16,width:[2200,4800] as const,lift:[350,900] as const,opacity:.82},
 /** The towns' buildings (the user's long-lens photos of Papeete from Temae): blocks per fully built
  * cell, at most `max`; footprints and storeys (m) for houses and for the waterfront blocks (the most built
  * cells below `tall.below` m, `tall.share` of them), all `scale`d; their walls (white: they read as pale
  * specks against the dark hills through the haze). */
 buildings:{perCell:3.5,max:20000,scale:1,house:{width:[7,15] as const,height:[4,8] as const},
  tall:{below:30,built:.6,share:.12,width:[14,26] as const,height:[12,26] as const},
  walls:[0xfbfaf6,0xf5f2ea,0xefece4,0xe8eef0,0xf4ecdc,0xe2e4de].map(c=>new THREE.Color(c))},
};
export interface FarIslandGrid {x0:number;z0:number;step:number;nx:number;nz:number}
/** How the island is drawn: relief raised by `lift`, the whole island moved by `shift` (m, x and z). */
export interface FarIslandPresence {lift:number;shift:[number,number]}
/** Raise the relief and bring the island `nearer` metres toward `from` (the break, in the same frame),
 * along the line to its land's centre: it looms larger without changing its shape or bearing. */
export function farIslandPresence(meta:FarIslandGrid,heights:Float32Array,from:[number,number],lift:number,nearer:number):FarIslandPresence{
 let x=0,z=0,n=0;
 for(let k=0;k<heights.length;k++)if(heights[k]>FAR_ISLAND.sea){x+=meta.x0+(k%meta.nx)*meta.step;z+=meta.z0+Math.floor(k/meta.nx)*meta.step;n++;}
 if(!n)return {lift,shift:[0,0]};
 const dx=x/n-from[0],dz=z/n-from[1],d=Math.hypot(dx,dz)||1;
 return {lift,shift:[-dx/d*nearer,-dz/d*nearer]};
}
const hash=(i:number,j:number)=>{const s=Math.sin(i*127.1+j*311.7)*43758.5453;return s-Math.floor(s);};
export function farIslandGeometry(meta:FarIslandGrid,heights:Float32Array,presence:FarIslandPresence={lift:1,shift:[0,0]},built?:Float32Array){
 const {nx,nz,step}=meta,F=FAR_ISLAND,x0=meta.x0+presence.shift[0],z0=meta.z0+presence.shift[1];
 const positions=new Float32Array(nx*nz*3),colors=new Float32Array(nx*nz*3),c=new THREE.Color();
 const h=(i:number,j:number)=>heights[Math.min(nz-1,Math.max(0,j))*nx+Math.min(nx-1,Math.max(0,i))];
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const k=j*nx+i,y=h(i,j);
  positions[k*3]=x0+i*step;positions[k*3+1]=Math.max(y*presence.lift,-1);positions[k*3+2]=z0+j*step;
  // Valleys sit below their neighbours, ridges above them.
  const relief=y-(h(i-2,j)+h(i+2,j)+h(i,j-2)+h(i,j+2))/4,noise=.88+.24*hash(i,j);
  if(!built&&y<F.town&&y>F.sea&&hash(i+911,j+37)<F.townShare*(1-y/F.town))c.copy(F.roofs);
  else if(y<F.town)c.copy(F.plain);
  else c.copy(F.forest).lerp(relief<0?F.valley:F.ridge,Math.min(1,Math.abs(relief)/60)).lerp(F.ridge,THREE.MathUtils.smoothstep(y,1200,2000)*.6);
  // Built-up ground (the buildings stand on it): a touch greyer, the streets between the gardens' trees.
  if(built&&built[k]>0)c.lerp(F.ridge,built[k]*.25);
  // (Colour from the true heights: the towns stay on the real coastal plain whatever the lift.)
  c.multiplyScalar(noise);colors[k*3]=c.r;colors[k*3+1]=c.g;colors[k*3+2]=c.b;
 }
 const index:number[]=[];
 for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
  const a=j*nx+i,b=a+1,d=a+nx,e=d+1;
  if(Math.max(heights[a],heights[b],heights[d],heights[e])<=F.sea)continue;
  index.push(a,d,b,b,d,e);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(positions,3));g.setAttribute('color',new THREE.BufferAttribute(colors,3));
 g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
 return g;
}

/** Soft round puff, drawn once. */
function puffTexture(){
 const size=128,canvas=document.createElement('canvas');canvas.width=canvas.height=size;const c=canvas.getContext('2d')!;
 for(let k=0;k<7;k++){
  const x=size*(.25+.5*Math.sin(k*2.4)**2),y=size*(.42+.16*Math.cos(k*1.7)),r=size*(.22+.08*Math.sin(k*3.1)**2);
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,size,size);
 }
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;return t;
}
/** The cloud cap: puffs over the island's high ground, spread so they don't stack. */
export function farIslandClouds(meta:FarIslandGrid,heights:Float32Array,presence:FarIslandPresence={lift:1,shift:[0,0]},seed=5){
 const C=FAR_ISLAND.clouds,group=new THREE.Group();group.name='Cloud cap over the distant island';
 if(typeof document==='undefined')return group;
 const highs:number[]=[];for(let k=0;k<heights.length;k++)if(heights[k]>C.above)highs.push(k);
 if(!highs.length)return group;
 const texture=puffTexture(),material=new THREE.SpriteMaterial({map:texture,transparent:true,opacity:C.opacity,depthWrite:false,fog:false});
 group.userData.dispose=()=>{texture.dispose();material.dispose();};
 let s=seed;const rng=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 const placed:THREE.Vector3[]=[];
 for(let tries=0;placed.length<C.count&&tries<C.count*20;tries++){
  const k=highs[Math.floor(rng()*highs.length)],i=k%meta.nx,j=Math.floor(k/meta.nx);
  const p=new THREE.Vector3(meta.x0+presence.shift[0]+i*meta.step,heights[k]*presence.lift+C.lift[0]+rng()*(C.lift[1]-C.lift[0]),meta.z0+presence.shift[1]+j*meta.step);
  if(placed.some(o=>o.distanceTo(p)<C.width[0]*.7))continue;placed.push(p);
  const w=C.width[0]+rng()*(C.width[1]-C.width[0]),sprite=new THREE.Sprite(material);
  sprite.position.copy(p);sprite.scale.set(w,w*(.38+.14*rng()),1);group.add(sprite);
 }
 return group;
}

/** The towns as buildings (unit boxes, instanced) on the built-up cells: ~perCell per fully built cell,
 * scattered within it, set into the ground at their lowest corner so none floats; tall white blocks on
 * the most built low ground (Papeete's waterfront), houses elsewhere and up the hills. Only on ground
 * that faces the break (the far side of the island is never seen). */
export function farIslandBuildings(meta:FarIslandGrid,heights:Float32Array,built:Float32Array,presence:FarIslandPresence,from:[number,number],seed=11){
 const B=FAR_ISLAND.buildings,{nx,nz,step}=meta;
 let s=seed;const rng=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 const h=(i:number,j:number)=>heights[Math.min(nz-1,Math.max(0,j))*nx+Math.min(nx-1,Math.max(0,i))];
 const ground=(x:number,z:number)=>{const fx=(x-meta.x0)/step,fz=(z-meta.z0)/step,i=Math.floor(fx),j=Math.floor(fz);return Math.min(h(i,j),h(i+1,j),h(i,j+1),h(i+1,j+1));};
 const list:{x:number;z:number;y:number;w:number;d:number;t:number;yaw:number;c:number}[]=[];
 for(let j=1;j<nz-1&&list.length<B.max;j++)for(let i=1;i<nx-1&&list.length<B.max;i++){
  const k=j*nx+i,b=built[k],y=heights[k];if(b<=0||y<=FAR_ISLAND.sea)continue;
  const cx=meta.x0+i*step,cz=meta.z0+j*step;
  // Facing the break: the slope (rise per metre, downhill toward it is positive) not turned away.
  const tx=from[0]-(cx+presence.shift[0]),tz=from[1]-(cz+presence.shift[1]),tl=Math.hypot(tx,tz)||1;
  const facing=-((h(i+1,j)-h(i-1,j))*tx/tl+(h(i,j+1)-h(i,j-1))*tz/tl)/(2*step);
  if(facing<-.08)continue;
  for(let n=Math.floor(b*B.perCell+rng());n>0;n--){
   const x=cx+(rng()-.5)*step,z=cz+(rng()-.5)*step,g=ground(x,z);if(g<=FAR_ISLAND.sea)continue;
   const tall=y<B.tall.below&&b>B.tall.built&&rng()<B.tall.share,size=tall?B.tall:B.house;
   const w=size.width[0]+rng()*(size.width[1]-size.width[0]),t=size.height[0]+rng()*(size.height[1]-size.height[0]);
   list.push({x,z,y:g*presence.lift,w,d:w*(.6+.4*rng()),t,yaw:rng()*Math.PI,c:Math.floor(rng()*B.walls.length)});
  }
 }
 const geometry=new THREE.BoxGeometry(1,1,1).translate(0,.5,0);
 // (A little of their own light: white walls in the shade still read pale across the channel, as in the photos.)
 const material=new THREE.MeshStandardMaterial({roughness:.85,metalness:0,fog:false,emissive:0xffffff,emissiveIntensity:.16});
 const mesh=new THREE.InstancedMesh(geometry,material,Math.max(1,list.length));mesh.count=list.length;
 mesh.name='Distant island towns';mesh.frustumCulled=false;
 const m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),p=new THREE.Vector3(),sc=new THREE.Vector3();
 list.forEach((o,n)=>{
  // Sunk 3 m (x scale) so a building on a slope keeps its base in the hill.
  p.set(o.x+presence.shift[0],o.y-3*B.scale,o.z+presence.shift[1]);q.setFromAxisAngle(up,o.yaw);sc.set(o.w*B.scale,(o.t+3)*B.scale,o.d*B.scale);
  mesh.setMatrixAt(n,m.compose(p,q,sc));mesh.setColorAt(n,B.walls[o.c]);
 });
 mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 return mesh;
}

/** Canopy mottling for the island's material (a shader patch, with real-coast.ts addHaze's `extra`): the
 * coarse grid's smooth colours broken into tree crowns and clearings at ~25 m, so a long lens doesn't show
 * flat slopes. */
export function farIslandCanopy(shader:{vertexShader:string;fragmentShader:string}){
 shader.vertexShader='varying vec3 fiPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfiPos=position;');
 shader.fragmentShader=`varying vec3 fiPos;
float fiHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fiNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fiHash(i),fiHash(i+vec2(1,0)),f.x),mix(fiHash(i+vec2(0,1)),fiHash(i+vec2(1,1)),f.x),f.y);}
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float fiCanopy=.6*fiNoise(fiPos.xz/26.)+.4*fiNoise(fiPos.xz/9.);
 diffuseColor.rgb*=.72+.56*fiCanopy;`);
}
