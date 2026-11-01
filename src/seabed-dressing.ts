import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import type {SeabedCoral} from './seabed-coral';

/** What lies on the seabed, seen from under the water (the user, Nov 1 2026, after a jet ski game's dives: "can we add
 * some coral and other items? relevant to the location obviously eg sandy bottom at snapper and dbah, boulders at
 * angourie"). The break's own bottom (reef-topography seabedKind, seabed-coral.ts) picks its habitat:
 *  - sand (Snapper, D-Bah, Skeleton Bay): a bare surf-zone floor, rippled (break-environment's seabed, under the water),
 *    shells, the odd stone, a little drift weed;
 *  - rock (Angourie): a boulder field, kelp (Ecklonia) and turf on the boulders, black urchins between them;
 *  - cobble (Lowers): rounded cobbles packed close, a little kelp and weed;
 *  - mixed (J-Bay): flat rock slabs in kelp and weed, sand gutters with shells;
 *  - coral: heads, table plates, branching coral, sea fans, sponges, urchins, sand pockets with shells;
 *  - lava (Oʻahu): black basalt boulders in limu, rock-boring urchins, coral heads here and there;
 *  - dead (Nias's lifted platform): pale dead heads and rubble, a few live colonies.
 * Only round the lens (tiles filled as it moves, each kind out as far as it reads through the water) and only while it
 * is under the water: nothing is drawn from above. The seabed mesh's own colours say where its sand is (pale) and its
 * reef (dark), and each item keeps to its own. */
export type Habitat='sand'|'rock'|'cobble'|'mixed'|'coral'|'lava'|'dead';
export const PROP_KINDS=['stone','kelp','weed','shell','urchin','head','plate','branch','fan','sponge'] as const;
export type PropKind=typeof PROP_KINDS[number];
type Recipe={kind:PropKind;
 /** Where it goes: on the dark reef, the pale sand or either (`density` per m²), or on top of the habitat's stones or
  * round their feet (`density` per stone). */
 on:'reef'|'sand'|'any'|'top'|'foot';density:number;
 /** metres (the unit item's scale), small ones commoner */size:[number,number];colors:number[];/** 0 even .. 1 all in patches */clump?:number;
 /** its height squashed to this share at most (stones: rounder to flatter) */flat?:number};
const KELP=[0x6a5424,0x7a6028,0x5e4a20],TURF=[0x5a6a2a,0x7a4a38,0x6a7230,0x8a4a48],URCHIN=[0x141018,0x1c1420];
export const HABITATS:Record<Habitat,Recipe[]>={
 sand:[
  {kind:'shell',density:.3,on:'sand',size:[.035,.09],colors:[0xe8dcc4,0xd8c8a8,0xb8a080,0x9a8a78,0x8a7a68,0x5e5e6a,0xc8b090]},
  {kind:'stone',density:.02,on:'any',size:[.05,.2],colors:[0x6a6458,0x55504a,0x4a4440],flat:.6},
  {kind:'weed',density:.006,on:'any',size:[.15,.3],colors:[0x6a5a2a,0x5a4a28],clump:.6},
 ],
 // Angourie: a boulder field, kelp on the boulders' tops, turf, black urchins round their feet.
 rock:[
  {kind:'stone',density:.4,on:'any',size:[.4,2],colors:[0x4a4640,0x3c3a36,0x5a5248,0x625a50,0x34322e],clump:.5,flat:.8},
  {kind:'kelp',density:1.4,on:'top',size:[.7,1.3],colors:KELP},
  {kind:'kelp',density:.04,on:'reef',size:[.6,1.1],colors:KELP,clump:.8},
  {kind:'weed',density:.8,on:'top',size:[.15,.35],colors:TURF},
  {kind:'weed',density:.08,on:'reef',size:[.12,.3],colors:TURF,clump:.5},
  {kind:'urchin',density:.7,on:'foot',size:[.08,.13],colors:URCHIN},
  {kind:'sponge',density:.05,on:'foot',size:[.15,.3],colors:[0xc06a2a,0xb8902a,0x7a3a6a]},
  {kind:'shell',density:.05,on:'sand',size:[.025,.05],colors:[0xe8dcc4,0xb8a080]},
 ],
 cobble:[
  {kind:'stone',density:.9,on:'any',size:[.08,.35],colors:[0x5a5650,0x6e6a62,0x48443e,0x7a7266],clump:.2,flat:.65},
  {kind:'kelp',density:.03,on:'top',size:[.5,.9],colors:KELP},
  {kind:'weed',density:.1,on:'top',size:[.12,.3],colors:TURF},
  {kind:'shell',density:.05,on:'sand',size:[.025,.05],colors:[0xe8dcc4,0xb8a080]},
 ],
 mixed:[
  {kind:'stone',density:.1,on:'reef',size:[.4,1.4],colors:[0x4c4842,0x5e574c],clump:.5,flat:.45},
  {kind:'kelp',density:1,on:'top',size:[.5,1],colors:KELP},
  {kind:'weed',density:.8,on:'top',size:[.15,.35],colors:TURF},
  {kind:'weed',density:.1,on:'reef',size:[.15,.3],colors:TURF,clump:.5},
  {kind:'urchin',density:.4,on:'foot',size:[.08,.12],colors:URCHIN},
  {kind:'shell',density:.2,on:'sand',size:[.025,.06],colors:[0xe8dcc4,0xd8c8a8,0xb8a080]},
 ],
 coral:[
  {kind:'head',density:.14,on:'reef',size:[.3,1.3],colors:[0x6b6040,0x7a6a48,0x5a5a3a,0x8a7050,0x6a5a6a,0x8a8a60],clump:.4},
  {kind:'plate',density:.03,on:'reef',size:[.4,1.1],colors:[0x7a7a58,0x6a8070,0x8a7a5a],clump:.4},
  {kind:'branch',density:.07,on:'reef',size:[.25,.6],colors:[0x9a8a5a,0xb09878,0x7a6a8a,0xa07a70],clump:.6},
  {kind:'fan',density:.02,on:'reef',size:[.4,.9],colors:[0x6a3a6a,0x8a4a3a,0xb0803a]},
  {kind:'sponge',density:.02,on:'reef',size:[.15,.35],colors:[0xb05a2a,0x7a3a7a,0xc0a030]},
  {kind:'urchin',density:.04,on:'reef',size:[.08,.12],colors:URCHIN,clump:.7},
  {kind:'weed',density:.05,on:'reef',size:[.1,.2],colors:[0x4a5a2a]},
  {kind:'stone',density:.01,on:'any',size:[.1,.3],colors:[0x9a9080,0x8a8270],flat:.6},
  {kind:'shell',density:.1,on:'sand',size:[.025,.06],colors:[0xf0e8d8,0xe8dcc4,0xd8c8a8]},
  // Bommies out on the lagoon's sand too: lone heads, tables and branching clumps.
  {kind:'head',density:.03,on:'sand',size:[.4,1.4],colors:[0x6b6040,0x7a6a48,0x8a7050,0x6a5a6a],clump:.7},
  {kind:'branch',density:.02,on:'sand',size:[.25,.55],colors:[0x9a8a5a,0x7a6a8a,0xa07a70],clump:.7},
  {kind:'plate',density:.008,on:'sand',size:[.4,1],colors:[0x7a7a58,0x6a8070],clump:.7},
 ],
 // Oʻahu: black basalt in limu, rock-boring urchins.
 lava:[
  {kind:'stone',density:.18,on:'any',size:[.3,1.4],colors:[0x1e1e20,0x262628,0x2c2a28],clump:.5,flat:.7},
  {kind:'weed',density:1.2,on:'top',size:[.15,.35],colors:[0x4a7a2a,0x5a8a34,0x7a6a2a]},
  {kind:'weed',density:.1,on:'reef',size:[.1,.25],colors:[0x3a5a24,0x4a6a2a],clump:.5},
  {kind:'urchin',density:.6,on:'foot',size:[.08,.12],colors:[0x2a1a14,0x141018]},
  {kind:'head',density:.04,on:'reef',size:[.3,.9],colors:[0x6b6040,0x7a6a48,0x5a5a3a],clump:.5},
  {kind:'shell',density:.05,on:'sand',size:[.025,.05],colors:[0xe8dcc4,0xb8a080]},
 ],
 dead:[
  {kind:'head',density:.1,on:'reef',size:[.3,1.1],colors:[0xa8a090,0x9a9282,0xb8ae9a,0x8a8476],clump:.4},
  {kind:'branch',density:.04,on:'reef',size:[.2,.45],colors:[0xb0a898,0x9a9488]},
  {kind:'stone',density:.15,on:'any',size:[.08,.3],colors:[0xb0a898,0x9a9488],flat:.6},
  {kind:'head',density:.02,on:'reef',size:[.3,.8],colors:[0x6b6040,0x7a6a48]},
  {kind:'weed',density:.06,on:'reef',size:[.1,.2],colors:[0x5a6030]},
  {kind:'urchin',density:.03,on:'reef',size:[.08,.12],colors:URCHIN},
  {kind:'shell',density:.05,on:'sand',size:[.025,.05],colors:[0xf0e8d8,0xd8c8a8]},
 ],
};
/** The share of a break's wet bed that is sand (its palest), the rest reef: where the habitat's items go. */
export const SAND_SHARE:Record<Habitat,number>={sand:1,rock:.15,cobble:.1,mixed:.55,coral:.25,lava:.2,dead:.3};
/** Per kind: how far out it is drawn (m: it fades into the water's blue well before), the top of its unit item and how
 * far it sinks into the bed (shares of its size), and how far it may lean off upright (rad). */
const KIND:Record<PropKind,{reach:number;height:number;sink:number;lean:number}>={
 stone:{reach:50,height:1.04,sink:.3,lean:.25},kelp:{reach:45,height:.85,sink:0,lean:.15},weed:{reach:32,height:.95,sink:0,lean:.2},
 shell:{reach:16,height:.4,sink:.05,lean:.5},urchin:{reach:22,height:1.2,sink:.45,lean:.2},head:{reach:60,height:.8,sink:.35,lean:.1},
 plate:{reach:55,height:.75,sink:0,lean:.08},branch:{reach:45,height:.95,sink:0,lean:.12},fan:{reach:45,height:.7,sink:0,lean:.1},
 sponge:{reach:40,height:.65,sink:0,lean:.1},
};
export const DRESSING={
 /** Tiles (m) the bed is dressed in, round the lens. */
 tile:12,
 /** No item where the bed is shallower than this (m below sea level), and none standing higher than `clear` below it. */
 minDepth:.8,clear:.3,
 /** Marine snow: specks hanging in the water round the lens, in a box this wide (m), this many. */
 snow:{box:14,count:900},
};

export function habitatOf(kind:number,coral:SeabedCoral):Habitat{
 if(kind<.35)return 'sand';
 if(kind<.85)return 'cobble';
 if(kind<1.15)return 'rock';
 if(kind<1.65)return 'mixed';
 return coral[2]>.5?'lava':coral[3]>.5?'dead':'coral';
}

/** The bed under a point in the coast's frame: its height (m) and how pale it is (0 reef .. 1 sand); undefined off it. */
export type Bed=(x:number,z:number)=>{y:number;pale:number}|undefined;
/** One tile's items of one kind: matrices (16 each, in the coast's frame), linear colours (3 each), and where each
 * one's top is (x, top, z, its size: what grows on a stone stands there). */
export type TileItems={matrices:Float32Array;colors:Float32Array;tops:Float32Array;count:number};

function mulberry(seed:number){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
const hash=(...n:number[])=>{let h=2166136261;for(const v of n){h=Math.imul(h^(v|0),16777619);h^=h>>>13;}return h>>>0;};
/** Smooth 0-1 patches about 9 m across: where a clumping kind gathers. */
function patches(x:number,z:number,seed:number){
 const fx=x/9,fz=z/9,ix=Math.floor(fx),iz=Math.floor(fz),u=fx-ix,v=fz-iz,s=(t:number)=>t*t*(3-2*t);
 const r=(a:number,b:number)=>hash(a,b,seed)/4294967296;
 return (r(ix,iz)*(1-s(u))+r(ix+1,iz)*s(u))*(1-s(v))+(r(ix,iz+1)*(1-s(u))+r(ix+1,iz+1)*s(u))*s(v);
}
const m4=new THREE.Matrix4(),rot=new THREE.Matrix4(),scale=new THREE.Matrix4(),euler=new THREE.Euler(),colour=new THREE.Color(),at=new THREE.Vector3();
/** One tile's items of one of a habitat's recipes, the same every time for the same break, tile and recipe. Placed in
 * the coast's frame (its beds) and stood through `stretch`, that frame's own scale and shear (the ride's fit): the
 * dressing's group undoes it, so a boulder stays round and its light falls true (three can't carry an instance's
 * normals through a shear). */
export function dressTile(recipes:readonly Recipe[],index:number,tx:number,tz:number,seed:number,bed:Bed,stretch:THREE.Matrix4):TileItems{
 const recipe=recipes[index],rng=mulberry(hash(seed,tx,tz,index)),t=DRESSING.tile,clump=recipe.clump??0,k=KIND[recipe.kind];
 // Where each goes (x, the height it stands on, z): on the bed, or on and round this tile's stones.
 const spots:number[]=[];
 if(recipe.on==='top'||recipe.on==='foot'){
  const host=recipes.findIndex(r=>r.kind==='stone'),stones=host<0?undefined:dressTile(recipes,host,tx,tz,seed,bed,stretch);
  for(let j=0;j<(stones?.count??0);j++){const x=stones!.tops[j*4],top=stones!.tops[j*4+1],z=stones!.tops[j*4+2],r=stones!.tops[j*4+3];
   for(let n=Math.floor(recipe.density+rng());n>0;n--){const a=rng()*Math.PI*2;
    if(recipe.on==='top'){const d=Math.sqrt(rng())*.35*r;spots.push(x+Math.cos(a)*d,top-.12*r,z+Math.sin(a)*d);}
    else{const px=x+Math.cos(a)*r*.95,pz=z+Math.sin(a)*r*.95,b=bed(px,pz);if(b)spots.push(px,b.y,pz);}}}
 }else{
  for(let i=Math.floor(recipe.density*t*t*(1+clump)+rng());i>0;i--){
   const x=(tx+rng())*t,z=(tz+rng())*t,keep=rng(),r=rng();
   // (Clumping: as many on average, gathered in the patches.)
   if(clump>0&&keep>((1-clump)+2*clump*THREE.MathUtils.smoothstep(patches(x,z,seed+index),.3,.75))/(1+clump))continue;
   const b=bed(x,z);if(!b||(recipe.on==='sand'?r>b.pale:recipe.on==='reef'?r<b.pale:false))continue;
   spots.push(x,b.y,z);
  }
 }
 const most=spots.length/3,matrices=new Float32Array(most*16),colors=new Float32Array(most*3),tops=new Float32Array(most*4);let n=0;
 for(let i=0;i<most;i++){
  const x=spots[i*3],y=spots[i*3+1],z=spots[i*3+2],r2=rng(),r3=rng(),r4=rng(),r5=rng(),r6=rng(),r7=rng();
  if(y>-DRESSING.minDepth)continue;
  const flat=recipe.flat===undefined?1:recipe.flat+(1-recipe.flat)*r6;
  let size=recipe.size[0]+(recipe.size[1]-recipe.size[0])*r2*r2;
  // (Below the surface by `clear` at least: smaller, or not at all.)
  const room=(-DRESSING.clear-y)/((k.height-k.sink)*flat);if(size>room){if(room<recipe.size[0]*.5)continue;size=room;}
  euler.set((r4-.5)*2*k.lean,r3*Math.PI*2,(r5-.5)*2*k.lean);rot.makeRotationFromEuler(euler);
  scale.makeScale(size,size*flat,size);
  m4.makeTranslation(at.set(x,y-k.sink*size*flat,z).applyMatrix4(stretch)).multiply(rot).multiply(scale);
  m4.toArray(matrices,n*16);
  colour.setHex(recipe.colors[Math.floor(r7*recipe.colors.length)]).multiplyScalar(.88+.24*r5);
  colour.toArray(colors,n*3);
  tops[n*4]=x;tops[n*4+1]=y+(k.height-k.sink)*size*flat;tops[n*4+2]=z;tops[n*4+3]=size;n++;
 }
 return {matrices,colors,tops,count:n};
}

/** The items of a habitat, built round the lens as it moves, shown only under the water. */
export function createSeabedDressing(){
 const group=new THREE.Group();group.name='Seabed dressing';group.visible=false;group.matrixAutoUpdate=false;
 const time={value:0},geometries=new Map<PropKind,THREE.BufferGeometry>(),materials=new Map<PropKind,THREE.Material>();
 const meshes=new Map<PropKind,{mesh:THREE.InstancedMesh;recipes:number[]}>();
 let habitat:Habitat|undefined,seed=0,bed:Bed|undefined,tileKey='',stretchKey='',snow:ReturnType<typeof marineSnow>|undefined;
 const stretch=new THREE.Matrix4(),cache=new Map<string,TileItems>(),camera=new THREE.Vector3();
 // (All a break's dressing holds goes with it, as a location's own resources do: break-environment's lifecycle.)
 function clearMeshes(){
  for(const {mesh} of meshes.values()){group.remove(mesh);mesh.dispose();}meshes.clear();cache.clear();tileKey='';
  for(const g of geometries.values())g.dispose();for(const m of materials.values())m.dispose();geometries.clear();materials.clear();
  if(snow){group.remove(snow.points);snow.dispose();snow=undefined;}
 }
 function fill(cx:number,cz:number){
  const recipes=HABITATS[habitat!],t=DRESSING.tile;
  for(const [kind,part] of meshes){
   const reach=KIND[kind].reach,items:TileItems[]=[];let total=0;
   const r=Math.ceil(reach/t)+1,ctx=Math.floor(cx/t),ctz=Math.floor(cz/t);
   for(let a=ctx-r;a<=ctx+r;a++)for(let b=ctz-r;b<=ctz+r;b++){
    if(Math.hypot((a+.5)*t-cx,(b+.5)*t-cz)>reach+t*.75)continue;
    for(const i of part.recipes){const key=`${i}:${a}:${b}`;let tile=cache.get(key);
     if(!tile){tile=dressTile(recipes,i,a,b,seed,bed!,stretch);cache.set(key,tile);}
     if(tile.count){items.push(tile);total+=tile.count;}}
   }
   let mesh=part.mesh;
   if(total>mesh.instanceMatrix.count){group.remove(mesh);mesh.dispose();mesh=part.mesh=instanced(kind,Math.ceil(total*1.5));group.add(mesh);}
   const m=mesh.instanceMatrix.array as Float32Array,c=mesh.instanceColor!.array as Float32Array;let o=0;
   for(const tile of items){m.set(tile.matrices.subarray(0,tile.count*16),o*16);c.set(tile.colors.subarray(0,tile.count*3),o*3);o+=tile.count;}
   mesh.count=total;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true;
  }
  // (Keep the cache to the tiles round the lens and a margin: a long swim leaves none behind.)
  if(cache.size>4000)cache.clear();
 }
 function instanced(kind:PropKind,capacity:number){
  if(!geometries.has(kind))geometries.set(kind,propGeometry(kind));
  if(!materials.has(kind))materials.set(kind,propMaterial(kind,time));
  const mesh=new THREE.InstancedMesh(geometries.get(kind)!,materials.get(kind)!,Math.max(16,capacity));
  mesh.name=`Seabed ${kind}`;mesh.frustumCulled=false;mesh.count=0;mesh.setColorAt(0,colour.setRGB(1,1,1));
  return mesh;
 }
 return {
  group,
  get habitat(){return habitat;},
  /** A break's bed to dress (undefined: none): its habitat, a seed for its own layout, the bed under a point. */
  configure(next:{habitat:Habitat;seed:number;bed:Bed}|undefined){
   clearMeshes();habitat=next?.habitat;seed=next?.seed??0;bed=next?.bed;if(!habitat)return;
   snow=marineSnow(time);group.add(snow.points);
   const recipes=HABITATS[habitat];
   recipes.forEach((recipe,i)=>{let part=meshes.get(recipe.kind);if(!part){part={mesh:instanced(recipe.kind,64),recipes:[]};meshes.set(recipe.kind,part);group.add(part.mesh);}part.recipes.push(i);});
  },
  /** The bed under it changed (a real coast's sea bed laid in): dress it again. */
  invalidate(){cache.clear();tileKey='';},
  /** Each frame: the lens (world), the coast's frame (the object the dressing's group is in: its beds' frame), whether
   * the lens is under the water. */
  update(lens:THREE.Vector3,coast:THREE.Object3D,under:boolean,t:number){
   group.visible=under&&!!habitat;time.value=t;if(!group.visible)return;
   snow?.follow(lens);
   // (Only its stretch: its slide (the coast's parallax) moves the items with it, as it is.)
   const s=coast.matrix.elements,sk=[s[0],s[1],s[2],s[4],s[5],s[6],s[8],s[9],s[10]].map(v=>v.toFixed(4)).join(',');
   if(sk!==stretchKey){stretchKey=sk;stretch.copy(coast.matrix).setPosition(0,0,0);group.matrix.copy(stretch).invert();group.matrixWorldNeedsUpdate=true;cache.clear();tileKey='';}
   camera.copy(lens).applyMatrix4(m4.copy(coast.matrixWorld).invert());
   const t2=DRESSING.tile/2,key=`${Math.round(camera.x/t2)}:${Math.round(camera.z/t2)}`;
   if(key!==tileKey){tileKey=key;fill(camera.x,camera.z);}
  },
  /** Items drawn now, per kind (for the tests and the dev readout). */
  get counts(){const out:Partial<Record<PropKind,number>>={};for(const [kind,{mesh}] of meshes)out[kind]=mesh.count;return out;},
  dispose(){clearMeshes();},
 };
}

/** Specks of marine snow hanging in the water round the lens: drawn in the world, whatever frame holds them, wrapped
 * through a box that moves with the lens, drifting slowly. Opaque and depth-written (tiny), so the water's own
 * extinction (underwater.ts) treats each by its own distance. */
function marineSnow(time:{value:number}){
 const {box,count}=DRESSING.snow,rng=mulberry(9001),p=new Float32Array(count*3);for(let i=0;i<p.length;i++)p[i]=rng();
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
 const lens={value:new THREE.Vector3()};
 const m=new THREE.ShaderMaterial({uniforms:{snowTime:time,snowLens:lens},
  vertexShader:`uniform float snowTime;uniform vec3 snowLens;varying float snowFade;
void main(){
 vec3 drift=vec3(.013,-.006,.02)*snowTime+vec3(sin(snowTime*.3+position.y*9.)*.03,0.,cos(snowTime*.23+position.x*7.)*.03);
 vec3 w=snowLens+(fract(position+(drift-snowLens)/${box.toFixed(1)})-.5)*${box.toFixed(1)};
 vec4 mv=viewMatrix*vec4(w,1.);float d=-mv.z;
 snowFade=smoothstep(.2,.6,d)*(1.-smoothstep(${(box*.25).toFixed(1)},${(box*.5).toFixed(1)},d));
 gl_Position=projectionMatrix*mv;gl_PointSize=clamp(1.2+2.4/max(d,.1),1.,4.);
}`,
  fragmentShader:`varying float snowFade;
void main(){vec2 q=gl_PointCoord-.5;if(dot(q,q)>.25||snowFade<.02)discard;gl_FragColor=vec4(vec3(.75,.86,.85)*snowFade,1.);}`});
 const points=new THREE.Points(g,m);points.name='Marine snow';points.frustumCulled=false;
 return {points,follow(at:THREE.Vector3){lens.value.copy(at);},dispose(){g.dispose();m.dispose();}};
}

/** A frond, a blade: a strap from `base` out along `dir` (bending down by `droop` toward its tip), `width` wide
 * across `side`, tapering. */
function strap(base:THREE.Vector3,dir:THREE.Vector3,side:THREE.Vector3,length:number,width:number,droop:number,taper=.7,segments=4){
 const p:number[]=[],idx:number[]=[];
 for(let s=0;s<=segments;s++){const t=s/segments,w=width*(1-taper*t)/2,c=base.clone().addScaledVector(dir,t*length).add(new THREE.Vector3(0,-droop*t*t,0));
  p.push(...c.clone().addScaledVector(side,-w).toArray(),...c.clone().addScaledVector(side,w).toArray());
  if(s<segments){const a=s*2;idx.push(a,a+1,a+2,a+2,a+1,a+3);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);return g;
}
function merged(parts:THREE.BufferGeometry[]){
 const flat=parts.map(g=>{const n=g.index?g.toNonIndexed():g;n.deleteAttribute('uv');n.deleteAttribute('normal');if(n!==g)g.dispose();return n;});
 const out=mergeGeometries(flat)!;for(const g of flat)g.dispose();out.computeVertexNormals();return out;
}
/** Each kind's unit item, standing on y = 0. */
export function propGeometry(kind:PropKind):THREE.BufferGeometry{
 const rng=mulberry(hash(PROP_KINDS.indexOf(kind),77)),V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
 switch(kind){
  case 'stone':{
   // A water-worn rock: a lumpy rounded mass, its flat side down.
   // (Its vertices welded first: smooth, not faceted.)
   const ico=new THREE.IcosahedronGeometry(1,2);ico.deleteAttribute('uv');ico.deleteAttribute('normal');
   const g=mergeVertices(ico),p=g.attributes.position;ico.dispose();
   for(let i=0;i<p.count;i++){const v=V(p.getX(i),p.getY(i),p.getZ(i)),n=1+.12*Math.sin(v.x*3.1+v.z*2.3)*Math.cos(v.y*2.7)+.06*Math.sin(v.x*7+v.y*5+v.z*6);
    v.multiplyScalar(n);if(v.y<-.2)v.y=-.2+(v.y+.2)*.3;p.setXYZ(i,v.x,(v.y+.26)*.75,v.z);}
   g.computeVertexNormals();return g;}
  case 'kelp':{
   // Ecklonia: a short stalk and a crown of broad straps, arching out and down.
   const parts:THREE.BufferGeometry[]=[new THREE.CylinderGeometry(.012,.02,.35,5,1).translate(0,.175,0)];
   for(let i=0;i<10;i++){const a=i/10*Math.PI*2+rng()*.4,out=.25+rng()*.3,dir=V(Math.cos(a)*out,1,Math.sin(a)*out).normalize();
    parts.push(strap(V(0,.34,0),dir,V(-Math.sin(a),0,Math.cos(a)),.55+rng()*.2,.1,.12,.25));}
   return merged(parts);}
  case 'weed':{
   // A tuft of blades (turf, seagrass, limu).
   const parts:THREE.BufferGeometry[]=[];
   for(let i=0;i<9;i++){const a=rng()*Math.PI*2,lean=.15+rng()*.35,dir=V(Math.cos(a)*lean,1,Math.sin(a)*lean).normalize();
    parts.push(strap(V(Math.cos(a)*.03,0,Math.sin(a)*.03),dir,V(-Math.sin(a),0,Math.cos(a)),.6+rng()*.4,.05,.12,.9,3));}
   return merged(parts);}
  case 'shell':{
   // A ribbed half shell, open side down.
   const g=new THREE.SphereGeometry(1,12,4,0,Math.PI*2,0,Math.PI/2),p=g.attributes.position;
   for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),rib=1+.06*Math.cos(a*14);p.setXYZ(i,x*rib,p.getY(i)*.4,z*rib*.8);}
   g.deleteAttribute('uv');g.computeVertexNormals();return g;}
  case 'urchin':{
   const parts:THREE.BufferGeometry[]=[new THREE.IcosahedronGeometry(.35,1)];
   for(let i=0;i<26;i++){const y=1-(i+.5)/26*1.3,r=Math.sqrt(Math.max(0,1-y*y)),a=i*2.39996,d=V(Math.cos(a)*r,y,Math.sin(a)*r).normalize();
    const spine=new THREE.ConeGeometry(.03,.62,3).translate(0,.31,0);spine.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d));spine.translate(d.x*.28,d.y*.28,d.z*.28);parts.push(spine);}
   return merged(parts).translate(0,.3,0);}
  case 'head':return coralGeometry().scale(1,.7,.9);
  case 'plate':{
   // Table coral: a stalk and a broad flat top, its rim turned up a little.
   const top=new THREE.CylinderGeometry(1,.88,.09,18,1).translate(0,.62,0),p=top.attributes.position;
   for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getZ(i));p.setY(i,p.getY(i)+.08*r*r);}
   return merged([new THREE.CylinderGeometry(.09,.14,.62,6,1).translate(0,.31,0),top]);}
  case 'branch':return branchGeometry();
  case 'fan':{
   // A sea fan: a flat lattice (its lace cut in the shader) on a short stalk, face on to the surge.
   const fan=new THREE.CircleGeometry(.6,22,Math.PI*.12,Math.PI*.76).translate(0,.1,0);
   return merged([fan,new THREE.CylinderGeometry(.012,.02,.12,4,1).translate(0,.06,0)]);}
  case 'sponge':{
   const parts:THREE.BufferGeometry[]=[];
   for(let i=0;i<3;i++){const h=.35+rng()*.3,a=i*2.1+rng(),r=i?.13:0;parts.push(new THREE.CylinderGeometry(.11,.08,h,10,1,true).translate(Math.cos(a)*r,h/2,Math.sin(a)*r));}
   return merged(parts);}
 }
}

/** Plants and fans sway with the surge (back and forth toward the beach, the coast frame's z, a little along it),
 * more toward their tips; a fan's lattice is cut out of its disc; coral gets its polyps and ridges. */
function propMaterial(kind:PropKind,time:{value:number}):THREE.Material{
 const plant=kind==='kelp'||kind==='weed'||kind==='fan';
 const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:kind==='shell'?.6:.92,metalness:0,side:plant||kind==='sponge'?THREE.DoubleSide:THREE.FrontSide});
 if(kind==='head'||kind==='plate'||kind==='branch'){coralMaterial(m);return m;}
 if(kind==='stone'){stoneMaterial(m);return m;}
 if(!plant)return m;
 m.onBeforeCompile=shader=>{
  shader.uniforms.dressTime=time;
  shader.vertexShader='uniform float dressTime;varying vec3 dressLocal;\n'+shader.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\ndressLocal=position;')
   // (three's project_vertex, the sway added in the item's parent frame once it is placed.)
   .replace('#include <project_vertex>',`vec4 mvPosition=vec4(transformed,1.);
    #ifdef USE_INSTANCING
    mvPosition=instanceMatrix*mvPosition;
    {vec3 root=instanceMatrix[3].xyz;float tall=length(instanceMatrix[1].xyz),bend=transformed.y*transformed.y*tall,ph=dot(root.xz,vec2(.37,.21));
     mvPosition.z+=bend*(.22*sin(dressTime*.9+ph)+.05*sin(dressTime*2.3+ph*1.7));mvPosition.x+=bend*.07*sin(dressTime*1.3+ph+1.7);}
    #endif
    mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);
  if(kind==='fan')shader.fragmentShader='varying vec3 dressLocal;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
   {vec2 q=dressLocal.xy-vec2(0.,.1);float r=length(q),a=atan(q.y,q.x);
    float spoke=abs(fract(a*16./3.14159+.3*sin(r*9.))-.5),ring=abs(fract(r*15.+.2*sin(a*11.))-.5);
    if(min(spoke*(.4+1.6*r),ring*.8)>.07&&r>.08||r>.58-.04*sin(a*9.))discard;}`);
 };
 m.customProgramCacheKey=()=>`seabed-${kind==='fan'?'fan':'plant'}-v1`;
 return m;
}

/** A rock under the sea: pitted, a dark olive film of algae over its top (a bare top in the sun reads as pale as the
 * sand round it), its surface broken up so it never reads as a smooth blob. */
function stoneMaterial(m:THREE.MeshStandardMaterial){
 m.roughness=1;
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 stoneP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstoneP=position;');
  shader.fragmentShader='varying vec3 stoneP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float pits=sin(stoneP.x*23.+sin(stoneP.z*17.))*sin(stoneP.z*29.+sin(stoneP.y*13.))*sin(stoneP.y*31.+stoneP.x*7.);
   float crust=smoothstep(.15,.6,sin(stoneP.x*5.3+stoneP.z*3.1)*sin(stoneP.z*4.7-stoneP.y*2.)+.35)*smoothstep(.35,.9,stoneP.y);
   diffuseColor.rgb*=.8+.3*pits;
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.72,.48),.35+.45*crust);
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   normal=normalize(normal+vec3(sin(stoneP.x*41.)*cos(stoneP.z*37.),sin(stoneP.y*43.)*.5,cos(stoneP.z*47.)*sin(stoneP.x*19.))*.16);
  `);
 };m.customProgramCacheKey=()=> 'seabed-stone-v1';
}
/** A coral head: a ruffled unit sphere (finer for one seen up close: Nias's bared heads, suck-shelf-visual.ts). */
export function coralGeometry(width=12,height=8){
 const g=new THREE.SphereGeometry(1,width,height),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ruffle=1+.045*Math.sin(x*19+z*13)*Math.sin(y*22-z*11)+.13*Math.cos(x*5+z*7)*Math.sin(y*6);p.setXYZ(i,x*ruffle,y*ruffle,z*ruffle);}
 g.computeVertexNormals();return g;
}
function branchGeometry(){
 const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z),parts:THREE.BufferGeometry[]=[];
 function branch(a:THREE.Vector3,b:THREE.Vector3,r:number){const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r*.32,r,d.length(),5,1);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));g.translate(...a.clone().add(b).multiplyScalar(.5).toArray());parts.push(g);}
 for(let i=0;i<7;i++){const a=i*Math.PI*2/7,base=V(0,0,0),fork=V(Math.cos(a)*.28,.38+(.08*(i%3)),Math.sin(a)*.28);branch(base,fork,.09);
  for(let j=0;j<3;j++){const aa=a+(j-1)*.55;branch(fork,V(fork.x+Math.cos(aa)*.23,fork.y+.30+j*.06,fork.z+Math.sin(aa)*.23),.042);}
 }
 const out=mergeGeometries(parts)!;for(const g of parts)g.dispose();return out;
}
function coralMaterial(m:THREE.MeshStandardMaterial){
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 coralP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoralP=position;');
  shader.fragmentShader='varying vec3 coralP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float ridges=sin(coralP.x*38.+sin(coralP.z*24.))*sin(coralP.y*43.+sin(coralP.x*21.));
   float polyps=smoothstep(.44,.90,ridges);
   float variation=.73+.14*sin(coralP.x*11.+coralP.y*16.)+.12*sin(coralP.z*21.);
   diffuseColor.rgb*=variation+polyps*.30;
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.32,smoothstep(.50,.97,coralP.y));
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   normal=normalize(normal+vec3(sin(coralP.x*57.)*cos(coralP.z*31.),sin(coralP.y*51.),cos(coralP.z*61.))*.09);
  `);
 };m.customProgramCacheKey=()=> 'reef-coral-surface-v1';
}
