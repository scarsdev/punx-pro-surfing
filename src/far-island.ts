import * as THREE from 'three';

/** A distant island seen from a break (tools/terrain/build_far.py: Tahiti
 * across the channel from Temae, user's photos Oct 2026), as one coarse mesh
 * in the coast's own frame: only the land and the slopes running into the
 * sea; dark rainforest up the valleys, rockier ridges up top, and the towns
 * along its coastal plain as pale speckles (Papeete to Mahina in the photos).
 * Hazed by the coast's aerial perspective (real-coast.ts addHaze). */
export const FAR_ISLAND={
 /** Below this (m) a cell is sea: no triangle unless a corner stands above it. */
 sea:.5,
 /** Coastal plain (m) where the towns are, and the share of its cells that read as buildings. */
 town:55,townShare:.38,
 forest:new THREE.Color(0x2b4630),valley:new THREE.Color(0x203826),ridge:new THREE.Color(0x4d5d4c),plain:new THREE.Color(0x56704b),roofs:new THREE.Color(0xe4e0d4),
 /** The cloud cap over its high ground (every one of the user's photos has it): puffs over cells above
  * `above` m, how many, their width range (m) and how far above the ground (m). */
 clouds:{above:900,count:16,width:[2200,4800] as const,lift:[350,900] as const,opacity:.82},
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
export function farIslandGeometry(meta:FarIslandGrid,heights:Float32Array,presence:FarIslandPresence={lift:1,shift:[0,0]}){
 const {nx,nz,step}=meta,F=FAR_ISLAND,x0=meta.x0+presence.shift[0],z0=meta.z0+presence.shift[1];
 const positions=new Float32Array(nx*nz*3),colors=new Float32Array(nx*nz*3),c=new THREE.Color();
 const h=(i:number,j:number)=>heights[Math.min(nz-1,Math.max(0,j))*nx+Math.min(nx-1,Math.max(0,i))];
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const k=j*nx+i,y=h(i,j);
  positions[k*3]=x0+i*step;positions[k*3+1]=Math.max(y*presence.lift,-1);positions[k*3+2]=z0+j*step;
  // Valleys sit below their neighbours, ridges above them.
  const relief=y-(h(i-2,j)+h(i+2,j)+h(i,j-2)+h(i,j+2))/4,noise=.88+.24*hash(i,j);
  if(y<F.town&&y>F.sea&&hash(i+911,j+37)<F.townShare*(1-y/F.town))c.copy(F.roofs);
  else if(y<F.town)c.copy(F.plain);
  else c.copy(F.forest).lerp(relief<0?F.valley:F.ridge,Math.min(1,Math.abs(relief)/60)).lerp(F.ridge,THREE.MathUtils.smoothstep(y,1200,2000)*.6);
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
