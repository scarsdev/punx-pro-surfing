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
 /** Its trees (the user, Oct 2026: "add low cost tropical vegetation ... so the island doesnt look so computer
  * generated and dull"): the coast's own grown palms and trees as impostor cards (coast-impostors.ts), only on
  * ground the break can see (farIslandSightline), per cell: `plain` on the coastal plain under `plainTop` m (palms
  * `plainPalms` of them, among the town's houses), `slope` up to `slopeTop` m (palms `slopePalms`); above, the
  * canopy shader. Heights (m), at most `max` in all. */
 plants:{plain:9,plainTop:60,plainPalms:.55,slope:3,slopeTop:420,slopePalms:.15,palm:[15,24] as const,tree:[11,19] as const,max:60000,eye:4},
 /** The cloud cap over its high ground (every one of the user's photos has it): puffs over cells above
  * `above` m, how many, their width range (m) and how far above the ground (m). Each stands `clear` m in front of
  * all the land behind it as seen from the break (cloudStandoff): flat billboards kilometres wide stood in the
  * mountains, which cut them into jagged, flickering white patches (the user, Oct 2026). (Well clear: 25 km out,
  * with the cameras' 0.1 m near plane, the depth buffer tells apart only ~250-300 m.) Raised so they sit on the
  * high ground under them, overlapping it by `overlap` of their height (a cap on the summits, not a band across
  * the slopes, which the land hid before). */
 clouds:{above:900,count:16,width:[2200,4800] as const,lift:[350,900] as const,opacity:.82,clear:1500,overlap:.45},
 /** The towns' buildings (the user's long-lens photos of Papeete from Temae): blocks per fully built
  * cell, at most `max`; footprints and storeys (m) for houses and for the waterfront blocks (the most built
  * cells below `tall.below` m, `tall.share` of them), all `scale`d; their walls (white: they read as pale
  * specks against the dark hills through the haze). Since Oct 14 (the user: the little white houses "look weird
  * and fake"): along the waterfront only, fewer, their roofs muted, among the trees (farIslandPlants). */
 buildings:{perCell:1.6,max:20000,scale:1,house:{width:[6,11] as const,height:[3,5.5] as const},
  /** Hotels and apartment blocks (flat roofs, balconies) on the most built low ground: footprint, depth, height. */
  tall:{below:30,built:.6,share:.18,width:[14,40] as const,depth:[10,16] as const,height:[9,24] as const},
  /** Up the hills (above `plain` m) houses only to `top` m, in clusters (`clusters` of the ground, at
   * ~`cluster` cells across), and none on slopes steeper than `steep` (rise per metre, as drawn). */
  hills:{plain:40,top:40,cluster:3,clusters:.3,steep:.9},
  walls:[0xf7f5ef,0xefebe2,0xe6e3dc,0xdfe5e8,0xeee4d2,0xd6d8d2,0xc9cdc8,0xe2d6c4,0xf0e2b8,0xd8e4ec,0xf0d8d0].map(c=>new THREE.Color(c)),
  /** Tin roofs (red, rust, green, grey, blue) and the blocks' concrete. */
  roofs:[0x8c2f24,0x6e2a22,0x9a4b32,0x3f5a48,0x5a6068,0x37506b,0x7d3a2a].map(c=>new THREE.Color(c).lerp(new THREE.Color(0x5a5f58),.45)),slab:new THREE.Color(0x8a8a84),
  /** Storey height (m), window spacing along a wall (m), and the windows' and glass's colour. */
  storey:3,bay:2.8,glass:new THREE.Color(0x1d2328)},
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
/** Where a cloud puff centred at `p` (w m across, h tall, facing the viewer at `from`, on the sea at height 0) must
 * stand so its whole face is in front of the land it covers: `p` brought toward the viewer until every cell of
 * ground within its outline (seen from there) is at least FAR_ISLAND.clouds.clear m behind it. The viewer is a
 * kilometre or two from the break at most and the island tens of kilometres off, so it holds for every camera. */
export function cloudStandoff(meta:FarIslandGrid,heights:Float32Array,presence:FarIslandPresence,from:[number,number],p:THREE.Vector3,w:number,h:number){
 const v=new THREE.Vector3(p.x-from[0],0,p.z-from[1]),d0=v.length();if(d0<1)return p.clone();v.divideScalar(d0);
 // Across the line of sight, level: the puff's half width; up it, its half height. The land seen within its
 // width, in its plane (scaled by depth, from the viewer at sea level).
 const side=new THREE.Vector3(-v.z,0,v.x),centre=(p.x-from[0])*side.x+(p.z-from[1])*side.z,land:[number,number][]=[];
 for(let k=0;k<heights.length;k++){
  if(heights[k]<=FAR_ISLAND.sea)continue;
  const x=meta.x0+presence.shift[0]+(k%meta.nx)*meta.step-from[0],z=meta.z0+presence.shift[1]+Math.floor(k/meta.nx)*meta.step-from[1];
  const along=x*v.x+z*v.z;if(along<=0)continue;
  const scale=d0/along;if(Math.abs((x*side.x+z*side.z)*scale-centre)<=w/2+meta.step)land.push([along,heights[k]*presence.lift*scale]);
 }
 // On the high ground under it: its foot overlapping the summits by `overlap` of its height, never lower than placed.
 let top=-Infinity;for(const [,y] of land)top=Math.max(top,y);
 const y=Math.max(p.y,top+h*(.5-FAR_ISLAND.clouds.overlap));
 // In front of all the land its face covers.
 let nearest=Infinity;for(const [along,ly] of land)if(ly>=y-h/2-meta.step)nearest=Math.min(nearest,along);
 const k=Math.min(d0,nearest-FAR_ISLAND.clouds.clear)/d0;
 // (Brought nearer along the sight line, it keeps its place on the screen: x, z and height all scale.)
 return new THREE.Vector3(from[0]+(p.x-from[0])*k,y*k,from[1]+(p.z-from[1])*k);
}
/** The cloud cap: puffs over the island's high ground, spread so they don't stack, each in front of the land
 * behind it as seen from the break at `from` (cloudStandoff). */
export function farIslandClouds(meta:FarIslandGrid,heights:Float32Array,presence:FarIslandPresence={lift:1,shift:[0,0]},seed=5,from?:[number,number]){
 const C=FAR_ISLAND.clouds,group=new THREE.Group();group.name='Cloud cap over the distant island';
 if(typeof document==='undefined')return group;
 const highs:number[]=[];for(let k=0;k<heights.length;k++)if(heights[k]>C.above)highs.push(k);
 if(!highs.length)return group;
 const texture=puffTexture(),material=new THREE.SpriteMaterial({map:texture,transparent:true,opacity:C.opacity,depthWrite:false,fog:false});
 group.userData.dispose=()=>{texture.dispose();material.dispose();};group.userData.material=material;
 let s=seed;const rng=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 const placed:THREE.Vector3[]=[];
 for(let tries=0;placed.length<C.count&&tries<C.count*20;tries++){
  const k=highs[Math.floor(rng()*highs.length)],i=k%meta.nx,j=Math.floor(k/meta.nx);
  const p=new THREE.Vector3(meta.x0+presence.shift[0]+i*meta.step,heights[k]*presence.lift+C.lift[0]+rng()*(C.lift[1]-C.lift[0]),meta.z0+presence.shift[1]+j*meta.step);
  if(placed.some(o=>o.distanceTo(p)<C.width[0]*.7))continue;placed.push(p);
  const w=C.width[0]+rng()*(C.width[1]-C.width[0]),h=w*(.38+.14*rng()),sprite=new THREE.Sprite(material);
  // (Brought nearer, it shrinks by the same share, so it covers what it would have.)
  const at=from?cloudStandoff(meta,heights,presence,from,p,w,h):p,shrink=from?Math.hypot(at.x-from[0],at.z-from[1])/Math.max(1,Math.hypot(p.x-from[0],p.z-from[1])):1;
  sprite.position.copy(at);sprite.scale.set(w*shrink,h*shrink,1);group.add(sprite);
 }
 return group;
}

/** Which cells of land the break at `from` (an eye FAR_ISLAND.plants.eye m up) can see over the land in front of
 * them: near to far, each cell's angle of elevation against the highest yet in the bearings it spans (bins of ~0.03
 * degrees). (Nothing is planted out of sight: the cards stand a hair in front of their slope, and behind a ridge
 * that would show them through it.) */
export function farIslandSightline(meta:FarIslandGrid,heights:Float32Array,presence:FarIslandPresence,from:[number,number]){
 const {nx,step}=meta,eye=FAR_ISLAND.plants.eye,cells:number[]=[],dist=new Float32Array(heights.length),bear=new Float32Array(heights.length);
 let lo=Infinity,hi=-Infinity;
 for(let k=0;k<heights.length;k++){
  if(heights[k]<=FAR_ISLAND.sea)continue;
  const x=meta.x0+presence.shift[0]+(k%nx)*step-from[0],z=meta.z0+presence.shift[1]+Math.floor(k/nx)*step-from[1];
  dist[k]=Math.hypot(x,z);bear[k]=Math.atan2(z,x);lo=Math.min(lo,bear[k]);hi=Math.max(hi,bear[k]);cells.push(k);
 }
 const visible=new Uint8Array(heights.length);if(!cells.length)return visible;
 const bin=.0005,n=Math.ceil((hi-lo)/bin)+2,top=new Float32Array(n).fill(-Infinity);
 cells.sort((a,b)=>dist[a]-dist[b]);
 for(const k of cells){
  const d=dist[k],e=(heights[k]*presence.lift-eye)/d,half=step*.5/d,b0=Math.max(0,Math.floor((bear[k]-half-lo)/bin)),b1=Math.min(n-1,Math.ceil((bear[k]+half-lo)/bin));
  // Seen if it clears the land in front in any bearing it spans (a tree's height of slack: its crown shows).
  const crown=(heights[k]*presence.lift+15-eye)/d;let seen=false;for(let b=b0;b<=b1;b++)if(crown>=top[b]){seen=true;break;}
  if(seen)visible[k]=1;
  for(let b=b0;b<=b1;b++)if(e>top[b])top[b]=e;
 }
 return visible;
}
/** The island's trees (FAR_ISLAND.plants): feet on the drawn ground, scattered in the cells the break can see, a
 * few metres sunk; palms and trees with their own tints. (Positions in the coast's frame, as the island's mesh.) */
export function farIslandPlants(meta:FarIslandGrid,heights:Float32Array,presence:FarIslandPresence,from:[number,number],seed=23){
 const P=FAR_ISLAND.plants,{nx,nz,step}=meta,visible=farIslandSightline(meta,heights,presence,from);
 let s=seed;const rng=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 const h=(i:number,j:number)=>heights[Math.min(nz-1,Math.max(0,j))*nx+Math.min(nx-1,Math.max(0,i))];
 const ground=(x:number,z:number)=>{
  const fx=(x-meta.x0-presence.shift[0])/step,fz=(z-meta.z0-presence.shift[1])/step,i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,L=presence.lift;
  const a=h(i,j),b=h(i+1,j),d=h(i,j+1),e=h(i+1,j+1),raw=u+v<=1?a+(b-a)*u+(d-a)*v:e+(d-e)*(1-u)+(b-e)*(1-v);
  return {y:raw*L,raw};
 };
 const palms:{x:number;y:number;z:number;h:number;rot:number;tint:number}[]=[],trees:typeof palms=[];
 for(let k=0;k<heights.length&&palms.length+trees.length<P.max;k++){
  if(!visible[k])continue;const y=heights[k];
  const plain=y<P.plainTop,count=plain?P.plain:y<P.slopeTop?P.slope*(1-.5*(y-P.plainTop)/(P.slopeTop-P.plainTop)):0;
  const cx=meta.x0+presence.shift[0]+(k%nx)*step,cz=meta.z0+presence.shift[1]+Math.floor(k/nx)*step;
  for(let n=Math.floor(count+rng());n>0;n--){
   const x=cx+(rng()-.5)*step,z=cz+(rng()-.5)*step,g=ground(x,z);if(g.raw<=FAR_ISLAND.sea+.5)continue;
   const palm=rng()<(plain?P.plainPalms:P.slopePalms),range=palm?P.palm:P.tree,ht=range[0]+rng()*(range[1]-range[0]);
   (palm?palms:trees).push({x,y:g.y-1,z,h:ht,rot:rng()*Math.PI*2,tint:rng()});
  }
 }
 return {palms,trees,visible};
}
/** The towns as buildings (unit boxes, instanced) on the built-up cells: ~perCell per fully built cell,
 * scattered within it, set into the ground at their lowest corner so none floats; tall white blocks on
 * the most built low ground (Papeete's waterfront), houses elsewhere and up the hills. Only on ground
 * that faces the break (the far side of the island is never seen). */
export function farIslandBuildings(meta:FarIslandGrid,heights:Float32Array,built:Float32Array,presence:FarIslandPresence,from:[number,number],seed=11){
 const B=FAR_ISLAND.buildings,{nx,nz,step}=meta;
 let s=seed;const rng=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 const h=(i:number,j:number)=>heights[Math.min(nz-1,Math.max(0,j))*nx+Math.min(nx-1,Math.max(0,i))];
 // The drawn ground at (x, z): the height on the mesh's own triangle (a d b | b d e, as farIslandGeometry
 // indexes it), lifted, and its slope (rise per metre).
 const ground=(x:number,z:number)=>{
  const fx=(x-meta.x0)/step,fz=(z-meta.z0)/step,i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,L=presence.lift;
  const a=h(i,j)*L,b=h(i+1,j)*L,d=h(i,j+1)*L,e=h(i+1,j+1)*L;
  const [y,gx,gz]=u+v<=1?[a+(b-a)*u+(d-a)*v,b-a,d-a]:[e+(d-e)*(1-u)+(b-e)*(1-v),e-d,e-b];
  return {y,slope:Math.hypot(gx,gz)/step,raw:y/L};
 };
 // Houses up the hills come in clusters (value noise over cells).
 const cell=(i:number,j:number)=>{const q=Math.sin(i*127.1+j*311.7)*43758.5453;return q-Math.floor(q);};
 const cluster=(i:number,j:number)=>{const c=B.hills.cluster,fi=i/c,fj=j/c,a=Math.floor(fi),b=Math.floor(fj),u=fi-a,v=fj-b,su=u*u*(3-2*u),sv=v*v*(3-2*v);
  return (cell(a,b)*(1-su)+cell(a+1,b)*su)*(1-sv)+(cell(a,b+1)*(1-su)+cell(a+1,b+1)*su)*sv;};
 const list:{x:number;z:number;y:number;sink:number;w:number;d:number;t:number;yaw:number;c:number;roof:number;block:boolean}[]=[];
 for(let j=1;j<nz-1&&list.length<B.max;j++)for(let i=1;i<nx-1&&list.length<B.max;i++){
  const k=j*nx+i,b=built[k],y=heights[k];if(b<=0||y<=FAR_ISLAND.sea)continue;
  const cx=meta.x0+i*step,cz=meta.z0+j*step;
  // Facing the break: the slope (rise per metre, downhill toward it is positive) not turned away.
  const tx=from[0]-(cx+presence.shift[0]),tz=from[1]-(cz+presence.shift[1]),tl=Math.hypot(tx,tz)||1;
  const facing=-((h(i+1,j)-h(i-1,j))*tx/tl+(h(i,j+1)-h(i,j-1))*tz/tl)/(2*step);
  if(facing<-.08)continue;
  if(y>B.hills.plain&&(y>B.hills.top||cluster(i,j)<1-B.hills.clusters))continue;
  for(let n=Math.floor(b*B.perCell+rng());n>0;n--){
   const x=cx+(rng()-.5)*step,z=cz+(rng()-.5)*step,g=ground(x,z);if(g.raw<=FAR_ISLAND.sea||g.slope>B.hills.steep)continue;
   const block=y<B.tall.below&&b>B.tall.built&&rng()<B.tall.share,size=block?B.tall:B.house,pick=(r:readonly [number,number])=>r[0]+rng()*(r[1]-r[0]);
   const w=pick(size.width)*B.scale,d=(block?pick(B.tall.depth):w*(.6+.4*rng()))*B.scale,t=pick(size.height)*B.scale;
   // Its foot reaches the ground on the downhill side: sunk by the slope across half its footprint.
   list.push({x,z,y:g.y,sink:g.slope*Math.hypot(w,d)/2+.5,w,d,t,yaw:rng()*Math.PI,c:Math.floor(rng()*B.walls.length),roof:Math.floor(rng()*B.roofs.length),block});
  }
 }
 // Two kinds: houses (pitched tin roofs) and blocks (hotels and flats: flat roofs, balconies).
 const group=new THREE.Group();group.name='Distant island towns';
 for(const block of [false,true]){
  const items=list.filter(o=>o.block===block),geometry=block?blockGeometry():houseGeometry();
  // (A little of their own light: white walls in the shade still read pale across the channel, as in the photos.)
  const material=new THREE.MeshStandardMaterial({roughness:.85,metalness:0,fog:false,emissive:0xffffff,emissiveIntensity:.07});
  // Held a couple of depth steps in front of the hillside they stand on: 20 km off, a wall and the slope a few
  // metres behind it otherwise fight for the same depth and stripe (with the filmed views' near plane, game-camera.ts).
  material.polygonOffset=true;material.polygonOffsetFactor=-1;material.polygonOffsetUnits=-2;
  material.userData.townShader=farIslandTownShader;
  const mesh=new THREE.InstancedMesh(geometry,material,Math.max(1,items.length));mesh.count=items.length;
  mesh.name=block?'Distant island towns: hotels and flats':'Distant island towns: houses';mesh.frustumCulled=false;
  // Per building: its size (m: width, wall height, depth, how far its foot reaches below the ground) and roof colour.
  const info=new Float32Array(Math.max(1,items.length)*4),roof=new Float32Array(Math.max(1,items.length)*3);
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),p=new THREE.Vector3(),sc=new THREE.Vector3();
  items.forEach((o,n)=>{
   p.set(o.x+presence.shift[0],o.y,o.z+presence.shift[1]);q.setFromAxisAngle(up,o.yaw);sc.set(o.w,o.t,o.d);
   mesh.setMatrixAt(n,m.compose(p,q,sc));mesh.setColorAt(n,B.walls[o.c]);
   info.set([o.w,o.t,o.d,o.sink],n*4);(block?B.slab:B.roofs[o.roof]).toArray(roof,n*3);
  });
  geometry.setAttribute('townInfo',new THREE.InstancedBufferAttribute(info,4));geometry.setAttribute('townRoof',new THREE.InstancedBufferAttribute(roof,3));
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  group.add(mesh);
 }
 return group;
}

/** A house as a unit: walls 0-1 high over a unit footprint, a gable roof half as high again along x with a
 * little overhang; `townPart` 1 on the roof. (No floor: it stands in the ground.) */
function houseGeometry(){
 const pos:number[]=[],part:number[]=[];
 const tri=(a:number[],b:number[],c:number[],k:number)=>{pos.push(...a,...b,...c);part.push(k,k,k);};
 const quad=(a:number[],b:number[],c:number[],d:number[],k:number)=>{tri(a,b,c,k);tri(a,c,d,k);};
 const h=.5,r=1.5,ex=.56,ez=.6,eave=.94;
 quad([-h,0,h],[h,0,h],[h,1,h],[-h,1,h],0);quad([h,0,-h],[-h,0,-h],[-h,1,-h],[h,1,-h],0);
 quad([h,0,h],[h,0,-h],[h,1,-h],[h,1,h],0);quad([-h,0,-h],[-h,0,h],[-h,1,h],[-h,1,-h],0);
 tri([h,1,h],[h,1,-h],[h,r,0],0);tri([-h,1,-h],[-h,1,h],[-h,r,0],0);
 quad([-ex,eave,ez],[ex,eave,ez],[ex,r,0],[-ex,r,0],1);quad([ex,eave,-ez],[-ex,eave,-ez],[-ex,r,0],[ex,r,0],1);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('townPart',new THREE.Float32BufferAttribute(part,1));
 g.computeVertexNormals();return g;
}
/** A block (hotel, flats) as a unit box, its flat roof `townPart` 1. */
function blockGeometry(){
 const g=new THREE.BoxGeometry(1,1,1).translate(0,.5,0).toNonIndexed(),n=g.getAttribute('normal'),part=new Float32Array(n.count);
 for(let i=0;i<n.count;i++)part[i]=n.getY(i)>.5?1:0;
 g.setAttribute('townPart',new THREE.BufferAttribute(part,1));return g;
}
/** The buildings' look (a shader patch, with real-coast.ts addHaze's `extra`): tin roofs; on houses rows of
 * windows, on blocks a white balcony slab and dark glass every storey, with the columns between. Box-filtered
 * against the pixel's footprint, so across the channel they settle to their average tone instead of shimmering.
 * Their feet reach `townInfo.w` m below the ground (down a slope) without the roofs growing. */
export function farIslandTownShader(shader:{vertexShader:string;fragmentShader:string},block:boolean){
 const B=FAR_ISLAND.buildings,g=B.glass,f=(v:number)=>v.toFixed(4);
 shader.vertexShader='attribute vec4 townInfo;attribute vec3 townRoof;attribute float townPart;varying vec3 tLocal,tNormal,tRoof;varying vec4 tInfo;varying float tPart;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 if(transformed.y<.001)transformed.y-=townInfo.w/max(townInfo.y,.1);
 tLocal=transformed;tNormal=normal;tRoof=townRoof;tInfo=townInfo;tPart=townPart;`);
 shader.fragmentShader=`varying vec3 tLocal,tNormal,tRoof;varying vec4 tInfo;varying float tPart;
// The share of [x-w/2, x+w/2] inside the periodic (period 1) band [a, b].
float tBand(float x,float a,float b,float w){w=max(w,1e-4);float x0=x-w*.5,x1=x+w*.5;
 return ((floor(x1)*(b-a)+clamp(fract(x1),a,b)-a)-(floor(x0)*(b-a)+clamp(fract(x0),a,b)-a))/w;}
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 if(tPart>.5)diffuseColor.rgb=tRoof;
 else if(abs(tNormal.y)<.5){
  float along=(abs(tNormal.x)>.5?tLocal.z*tInfo.z:tLocal.x*tInfo.x)/${f(block?3.6:B.bay)},up=tLocal.y*tInfo.y/${f(B.storey)};
  float wa=fwidth(along),wu=fwidth(up);
  vec3 glass=vec3(${f(g.r)},${f(g.g)},${f(g.b)});
  ${block?`// Balcony slab, then the glass behind it, between the columns; the top storey's parapet stays white.
  float open=tBand(up,.22,.86,wu)*(1.-tBand(along,0.,.1,wa))*step(.5,tInfo.y/${f(B.storey)}-up);
  diffuseColor.rgb=mix(diffuseColor.rgb,glass,open*.85);`:`// Windows: one row a storey, one a bay, clear of the ground.
  float win=tBand(up,.38,.78,wu)*tBand(along,.3,.7,wa)*step(.2,up);
  diffuseColor.rgb=mix(diffuseColor.rgb,glass,win*.8);`}
 }`);
}

/** Canopy mottling for the island's material (a shader patch, with real-coast.ts addHaze's `extra`): the
 * coarse grid's smooth colours broken into tree crowns and clearings at 4-30 m, so a long lens doesn't show
 * flat slopes. (Its hash has no sin: tens of kilometres from the origin, sin's large arguments lose their
 * precision on the GPU and the mottling vanished.) */
export function farIslandCanopy(shader:{vertexShader:string;fragmentShader:string}){
 shader.vertexShader='varying vec3 fiPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfiPos=position;');
 shader.fragmentShader=`varying vec3 fiPos;
float fiHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float fiNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fiHash(i),fiHash(i+vec2(1,0)),f.x),mix(fiHash(i+vec2(0,1)),fiHash(i+vec2(1,1)),f.x),f.y);}
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 // (Each octave settles to its mean once its blotches are under ~2 px: finer ones sparkle as the camera sways.)
 float fiPx=length(fwidth(fiPos.xz));
 float fiCanopy=.55*mix(fiNoise(fiPos.xz/30.),.5,smoothstep(7.,15.,fiPx))+.3*mix(fiNoise(fiPos.xz/11.),.5,smoothstep(2.5,5.5,fiPx))+.15*mix(fiNoise(fiPos.xz/4.),.5,smoothstep(1.,2.,fiPx));
 diffuseColor.rgb*=.55+.9*fiCanopy;`);
}
