import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sampleHeight,addHaze,mulberry,treeGeometry,lightPalmGeometry,type RealCoastHeights} from './real-coast';
import {foliageAtlas,cardTree,cardPalm,foliageMaterial,realPalm} from './foliage';
import {buildHouses,lifeguardTower,type HouseSpec,type HouseStyle} from './coast-buildings';
import {growEzTree,type EzSpecies,type EzTreeModel} from './ez-forest';
import {growPlant,grownPlantMaterial,plantTint,type GrownSpecies,type GrownModel} from './kelingking-plants';
import {foliageFromBounds} from './coast-light';
import type {Impostors} from './coast-impostors';
import type {HazeUniforms} from './real-coast';
import {arcadeToon,addInk,toonTree,toonPalm,toonRock} from './arcade-toon';

/**
 * Location features rebuilt from OpenStreetMap (© OpenStreetMap contributors,
 * ODbL) in the break frame (tools/terrain/build_osm.py): a land-cover map
 * painted onto the terrain (roads, rail ballast, beaches, lawns, scrub,
 * forest), buildings from their real footprints, location-specific planting
 * and, at Lowers, the coastal railway with a running train. One layout, two
 * looks: 'real' (scanned/PBR, matches the realistic water) and 'toon'
 * (flat cel-shaded, saturated; the stylized alternative).
 */
export type CoastStyle='real'|'toon';
export interface CoastOsm {buildings:[number[],number,string][];roads:[number[],number,string][];rail:number[][];areas:[number[],string][];trees:number[];cliffs:number[][]}
export type FeatureProfile='pipeline'|'lowers';

/** Land-cover kinds rasterised into the cover map (R channel codes). */
export const KIND={none:0,grass:10,park:20,residential:30,scrub:40,wood:50,wetland:60,water:70,sand:80,beach:90,paved:100,road:110,rail:120,building:130,farm:140} as const;
type Kind=keyof typeof KIND;
const CODE_TO_KIND=new Map<number,Kind>(Object.entries(KIND).map(([k,v])=>[v,k as Kind]));
/** The cover map's extent in the break frame (metres) and resolution. */
export const COVER={x0:-1600,x1:2600,z0:-300,z1:3300,res:2};

interface Palette {paint:Partial<Record<Kind,[number,number]>>;walls:number[];roofs:number[];flatRoof:number;}
const PALETTES:Record<FeatureProfile,Record<CoastStyle,Palette>>={
 pipeline:{
  real:{paint:{grass:[0x56693e,.55],park:[0x52673c,.6],residential:[0x55663f,.45],farm:[0x7a8a4a,.5],scrub:[0x5d7040,.4],sand:[0xdcb98a,.9],beach:[0xdcb98a,.9],paved:[0x8b8a84,.85],road:[0x46464a,.92],rail:[0x6e6458,.85],water:[0x3a6f86,.8],wetland:[0x4f6e48,.6]},
   // Painted siding (whites, pale greys and blues, sage, tan, butter) and some natural cedar; metal and shingle roofs.
   walls:[0xeeeae2,0xe4e0d6,0xd6d6ce,0xbccacc,0xc4ccb0,0xdccbaa,0xe6dcb6,0xb4a48a],roofs:[0x6e7472,0x575b5c,0x8a8a86,0x6e5c4c,0x6a8a62,0x7a7c7e,0x8a6a52],flatRoof:0x8a8880},
  toon:{paint:{grass:[0x52d85a,1],park:[0x52d85a,1],residential:[0x6ee070,.9],farm:[0xa8e060,.9],scrub:[0x46c04e,.9],wood:[0x22a050,.8],sand:[0xffe49a,1],beach:[0xffe49a,1],paved:[0xd8d2c6,1],road:[0x4a4e66,1],rail:[0x9a6a4a,1],water:[0x2ad8f0,1],wetland:[0x40c0a0,1]},
   walls:[0xffffff,0xfff0b0,0x9ff0d8,0x8fd8ff,0xffc890,0xffa0b8,0xd8b0ff],roofs:[0x00a0a0,0xff5a36,0x2e6cff,0x9a4ae0,0xffb000,0xe0306a],flatRoof:0xe8e4d8},
 },
 lowers:{
  real:{paint:{grass:[0x9a9660,.55],park:[0x88904e,.55],residential:[0x8c8662,.4],farm:[0xa09868,.5],scrub:[0x7b7b55,.45],wood:[0x5a6a3c,.35],sand:[0xcdbc95,.9],beach:[0xb3a78a,.9],paved:[0x9b988f,.85],road:[0x55534f,.92],rail:[0x6c6255,.9],water:[0x4a7a86,.8],wetland:[0x6a7a50,.6]},
   walls:[0xffffff,0xfff8ec,0xfff0dc,0xfffaf0,0xf4ecdc,0xece4d8],roofs:[0xffffff,0xf0e0d8,0xffe8d0,0xe8e8e8],flatRoof:0x9a968c},
  toon:{paint:{grass:[0xd8e050,1],park:[0x9ae050,1],residential:[0xe8d878,.9],farm:[0xf0d060,.9],scrub:[0xa8c848,1],wood:[0x50b848,.9],sand:[0xffd88a,1],beach:[0xffd27a,1],paved:[0xe8e0d0,1],road:[0x4a4e66,1],rail:[0xa06a40,1],water:[0x2ad8f0,1],wetland:[0x50c8a0,1]},
   walls:[0xffffff,0xfff4d8,0xffe0b8,0xfffbe8,0xf0dcff],roofs:[0xff6a30,0xff8848,0xe84a28,0x5a8cff],flatRoof:0xf0e8d8},
 },
};

/** Oriented box of a footprint (PCA axis): centre, size along/across, angle. */
export function footprintBox(p:number[]){
 const n=p.length/2;let mx=0,mz=0;for(let i=0;i<n;i++){mx+=p[i*2];mz+=p[i*2+1];}mx/=n;mz/=n;
 let sxx=0,szz=0,sxz=0;for(let i=0;i<n;i++){const dx=p[i*2]-mx,dz=p[i*2+1]-mz;sxx+=dx*dx;szz+=dz*dz;sxz+=dx*dz;}
 const a=.5*Math.atan2(2*sxz,sxx-szz),c=Math.cos(a),s=Math.sin(a);
 let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
 for(let i=0;i<n;i++){const dx=p[i*2]-mx,dz=p[i*2+1]-mz,u=dx*c+dz*s,v=-dx*s+dz*c;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v);}
 const uc=(u0+u1)/2,vc=(v0+v1)/2;
 return {x:mx+uc*c-vc*s,z:mz+uc*s+vc*c,w:Math.max(2,u1-u0),d:Math.max(2,v1-v0),angle:a};
}
/** One continuous coastal track from the rail ways: points near the shore, ordered along it and resampled. */
export function coastalTrack(rail:number[][],shore:[number,number],maxInland=500,step=5,minInland=-1e9){
 const pts:[number,number][]=[];
 for(const way of rail)for(let i=0;i<way.length;i+=2){const x=way[i],z=way[i+1];const inland=z-(shore[0]+shore[1]*x);if(inland<maxInland&&inland>minInland)pts.push([x,z]);}
 if(pts.length<2)return [];
 pts.sort((a,b)=>a[0]-b[0]);
 // Two parallel tracks: take the middle (average z in 10 m x bins), smoothed.
 const bins=new Map<number,number[]>();for(const [x,z] of pts){const k=Math.round(x/10);(bins.get(k)??bins.set(k,[]).get(k)!).push(z);}
 const keys=[...bins.keys()].sort((a,b)=>a-b),line:[number,number][]=keys.map(k=>{const zs=bins.get(k)!;return [k*10,zs.reduce((s,v)=>s+v,0)/zs.length];});
 const out:[number,number][]=[];
 for(let i=0;i<line.length;i++){let z=0,n=0;for(let j=Math.max(0,i-3);j<=Math.min(line.length-1,i+3);j++){z+=line[j][1];n++;}out.push([line[i][0],z/n]);}
 // Resample by arc length.
 const res:[number,number][]=[out[0]];let carry=0;
 for(let i=1;i<out.length;i++){const [ax,az]=out[i-1],[bx,bz]=out[i],L=Math.hypot(bx-ax,bz-az);let t=step-carry;while(t<=L){res.push([ax+(bx-ax)*t/L,az+(bz-az)*t/L]);t+=step;}carry=(carry+L)%step;}
 return res;
}

function toonGradient(){const d=new Uint8Array([90,160,255]);const t=new THREE.DataTexture(d,3,1,THREE.RedFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t;}

/** Scanned rock meshes (Poly Haven, CC0), loaded by the caller. */
export interface RockAssets {stones:THREE.BufferGeometry[];boulder:THREE.BufferGeometry;stoneMat:THREE.Material;boulderMat:THREE.Material}
interface FeatureCtx {rocks?:RockAssets;tex?:(name:string)=>THREE.Texture;data:RealCoastHeights;osm:CoastOsm;profile:FeatureProfile;style:CoastStyle;shore:[number,number];
 haze:HazeUniforms;geometries:THREE.BufferGeometry[];materials:THREE.Material[];textures:THREE.Texture[];sandTop:number;
 /** Distant plants as impostors of the grown ones (real style, in the browser). */
 impostors?:Impostors}

/** Rasterise areas, roads, rail and buildings: a paint texture for the terrain and a kind grid for planting. */
function coverMaps(ctx:FeatureCtx){
 const W=Math.round((COVER.x1-COVER.x0)/COVER.res),H=Math.round((COVER.z1-COVER.z0)/COVER.res);
 const paintC=document.createElement('canvas');paintC.width=W;paintC.height=H;const paint=paintC.getContext('2d')!;
 const kindC=document.createElement('canvas');kindC.width=W;kindC.height=H;const kind=kindC.getContext('2d',{willReadFrequently:true})!;
 const pal=PALETTES[ctx.profile][ctx.style].paint;
 const path=(g:CanvasRenderingContext2D,p:number[],close:boolean)=>{g.beginPath();for(let i=0;i<p.length;i+=2){const X=(p[i]-COVER.x0)/COVER.res,Z=(p[i+1]-COVER.z0)/COVER.res;i?g.lineTo(X,Z):g.moveTo(X,Z);}if(close)g.closePath();};
 const css=(hex:number,a:number)=>`rgba(${hex>>16&255},${hex>>8&255},${hex&255},${a})`;
 const order:Kind[]=['farm','grass','park','residential','scrub','wood','wetland','water','sand','beach','paved'];
 const areas=[...ctx.osm.areas].sort((a,b)=>order.indexOf(a[1] as Kind)-order.indexOf(b[1] as Kind));
 const shoreAt=(x:number)=>ctx.shore[0]+ctx.shore[1]*x;
 // Lowers' mapped sand/beach spreads over the creek floodplain: paint it only in
 // the real strip by the water (clipped to 45 m behind the game shoreline).
 const beachClip=(g:CanvasRenderingContext2D)=>{g.beginPath();for(const [x,o] of [[COVER.x0,-60],[COVER.x1,-60],[COVER.x1,45],[COVER.x0,45]] as const){const X=(x-COVER.x0)/COVER.res,Z=(shoreAt(x)+o-COVER.z0)/COVER.res;g.lineTo(X,Z);}g.closePath();g.clip();};
 for(const [p,k] of areas){const kk=k as Kind;if(!(kk in KIND))continue;
  const clip=ctx.profile==='lowers'&&(kk==='sand'||kk==='beach');if(clip){kind.save();paint.save();beachClip(kind);beachClip(paint);}
  try{path(kind,p,true);kind.fillStyle=`rgb(${KIND[kk]},0,0)`;kind.fill();const c=pal[kk];if(c){path(paint,p,true);paint.fillStyle=css(c[0],c[1]);paint.fill();}
  }finally{if(clip){kind.restore();paint.restore();}}}
 paint.lineCap=kind.lineCap='round';paint.lineJoin=kind.lineJoin='round';
 const stroke=(p:number[],w:number,k:Kind)=>{const c=pal[k];path(kind,p,false);kind.lineWidth=w/COVER.res;kind.strokeStyle=`rgb(${KIND[k]},0,0)`;kind.stroke();if(c){path(paint,p,false);paint.lineWidth=w/COVER.res;paint.strokeStyle=css(c[0],c[1]);paint.stroke();}};
 // Trails, footpaths and tracks steer the planting but are not painted: thinner than a texel,
 // their overlapping round caps showed as rows of dots across the sand.
 for(const [p,w,t] of ctx.osm.roads){const trail=t==='path'||t==='footway'||t==='track'||t==='steps';
  if(trail){path(kind,p,false);kind.lineWidth=w*.8/COVER.res;kind.strokeStyle=`rgb(${KIND.road},0,0)`;kind.stroke();}else stroke(p,w,'road');}
 for(const p of ctx.osm.rail)stroke(p,7,'rail');
 for(const [p] of ctx.osm.buildings){path(kind,p,true);kind.fillStyle=`rgb(${KIND.building},0,0)`;kind.fill();kind.lineWidth=3/COVER.res;kind.strokeStyle=kind.fillStyle;kind.stroke();}
 const grid=kind.getImageData(0,0,W,H).data;
 const tex=new THREE.CanvasTexture(paintC);tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=false;tex.anisotropy=8;tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;
 ctx.textures.push(tex);
 const kindAt=(x:number,z:number):Kind=>{const X=Math.floor((x-COVER.x0)/COVER.res),Z=Math.floor((z-COVER.z0)/COVER.res);if(X<0||Z<0||X>=W||Z>=H)return 'none';return CODE_TO_KIND.get(grid[(Z*W+X)*4] as number)??'none';};
 return {tex,kindAt,paint};
}

type Species='palm'|'ironwood'|'broadleaf'|'shrub'|'mound'|'sycamore'|'pandanus';
interface Plant {x:number;y:number;z:number;h:number;w:number;rot:number;tint:number}

/** Location planting rules: species and size for a candidate spot, or null. */
function plantRule(profile:FeatureProfile,kind:Kind,y:number,slope:number,r:()=>number,inland=999,sandTop=2.5):[Species,number,number]|null{
 if(['beach','sand','road','rail','paved','building','water'].includes(kind)||y<.8)return null;
 // Open beach stays open: only beach-strand mounds at its back edge.
 if(y<sandTop+.5)return null; // the hedge line is planted separately
 if(profile==='pipeline'){
  if(kind==='wood')return r()<.85?(r()<.86?['broadleaf',9+r()*8,1.1+r()*.5]:['ironwood',14+r()*8,1]):null;
  // Beach strand: naupaka mounds, a few palms and ironwoods; the houses show through.
  // First ~120 m behind the sand: palms, ironwoods and naupaka only (the houses show).
  if(inland<120&&kind==='residential'){const v=r();return v<.1?['palm',10+r()*8,1]:v<.13?['ironwood',12+r()*6,1]:v<.17?['broadleaf',8+r()*5,1.3+r()*.5]:null;}
  if(y<6&&(kind==='none'||kind==='park'||kind==='grass')){const v=r();return v<.04?['ironwood',12+r()*8,1]:v<.24?['palm',11+r()*8,1]:v<.62?['mound',1.2+r()*.8,2+r()*1.5]:null;}
  if(kind==='residential'||kind==='park'||kind==='grass'||kind==='none'){const v=r();if(v>(kind==='none'?.3:.2))return null;const s=r();return s<.42?['palm',9+r()*9,1]:s<.78?['broadleaf',7+r()*6,1.3+r()*.6]:['ironwood',12+r()*6,1];}
  return kind==='scrub'&&r()<.6?['shrub',2+r()*2,1.4+r()]:null;
 }
 // Lowers: Camp Pendleton coastal sage scrub, sycamores in the creek, ornamental trees in San Clemente.
 if(slope>.75)return null;
 if(kind==='wood'||kind==='wetland')return r()<.7?['sycamore',8+r()*7,1.2+r()*.5]:null;
 if(kind==='residential')return r()<.14?(r()<.25?['palm',9+r()*8,1]:['sycamore',6+r()*5,1.1+r()*.4]):null;
 if(kind==='grass'||kind==='park'||kind==='farm')return r()<.08?['shrub',1.2+r(),1.5+r()]:null;
 return r()<.72?['shrub',.9+r()*1.3,1.2+r()*1.6]:null; // scrub and unmapped bluff tops
}

function speciesGeometry(s:Species):THREE.BufferGeometry{
 if(s==='palm')return lightPalmGeometry();
 if(s==='shrub'||s==='mound'){const g=treeGeometry(true);if(s==='mound')g.scale(1,.6,1);return g;}
 if(s==='ironwood'){
  // Casuarina (ironwood): a leaning trunk with loose, drooping grey-green
  // plumes hanging off it at different heights, never a neat cone.
  const tint=(g:THREE.BufferGeometry,c:number)=>{const col=new THREE.Color(c),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3)col.toArray(a,i);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g.index?g.toNonIndexed():g;};
  const parts=[tint(new THREE.CylinderGeometry(.01,.022,.8,5).translate(0,.4,0).rotateZ(.06),0x5a4a3c)];
  const plumes=[[.05,.88,.02,.17],[-.11,.72,.06,.14],[.12,.64,-.08,.13],[-.04,.55,-.1,.12],[.09,.47,.1,.1],[-.1,.4,.02,.09]];
  for(const [x,y,z,r] of plumes){const g=new THREE.IcosahedronGeometry(r,0);g.scale(1,1.6,1);const p=g.attributes.position;
   for(let i=0;i<p.count;i++){const py=p.getY(i);p.setY(i,py-Math.max(0,-py)*.6);p.setX(i,p.getX(i)*(1+.35*Math.sin(i*2.1)));}
   parts.push(tint(g.translate(x,y,z),0xffffff));}
  const g=mergeGeometries(parts)!;g.computeVertexNormals();return g;
 }
 // Broadleaf / sycamore: wide umbrella crown (monkeypod) on a short trunk.
 const g=treeGeometry(false);g.scale(s==='sycamore'?1.15:1.5,s==='sycamore'?1.35:1,s==='sycamore'?1.15:1.5);return g;
}
const SPECIES_COLORS:Record<FeatureProfile,Record<CoastStyle,Record<Species,number[]>>>={
 pipeline:{real:{palm:[0xd8e0c8],ironwood:[0x3d4a36,0x44513a,0x37432f],broadleaf:[0x3f6b2c,0x4a7a32,0x36602a],shrub:[0x4f7038],mound:[0x4f7a36,0x5a843c],sycamore:[0x557a3a],pandanus:[0x55703a]},
  toon:{palm:[0xffffff,0xf0ffe8],ironwood:[0x1fa860,0x28b868],broadleaf:[0x2ec848,0x46d850,0x1fb040],shrub:[0x46d850],mound:[0x5ae060,0x46d850],sycamore:[0x5ae060],pandanus:[0x46d850]}},
 lowers:{real:{palm:[0xd8e0c8],ironwood:[0x44513a],broadleaf:[0x55703a,0x4a6634],shrub:[0x7a7d58,0x6f7350,0x84845e,0x6a6a48],mound:[0x7a7d58],sycamore:[0x6a8a48,0x5e7e40],pandanus:[0x55703a]},
  toon:{palm:[0xffffff],ironwood:[0x28b868],broadleaf:[0x5ad048,0x48c040],shrub:[0x9ad048,0x84c040,0xb0dc58],mound:[0x9ad048],sycamore:[0x60d850],pandanus:[0x46d850]}},
};

export function buildCoastFeatures(ctx:FeatureCtx){
 const group=new THREE.Group();group.name=`Location features (${ctx.style})`;
 const toonMap=ctx.style==='toon'?toonGradient():undefined;if(toonMap)ctx.textures.push(toonMap);
 const material=(opts:THREE.MeshStandardMaterialParameters,key:string)=>{
  const {roughness:_r,metalness:_m,...toonOpts}=opts;void _r;void _m;
  const m=ctx.style==='toon'?arcadeToon({...(toonOpts as THREE.MeshToonMaterialParameters),gradientMap:toonMap},key):new THREE.MeshStandardMaterial({roughness:.88,...opts});
  ctx.materials.push(m);if(m instanceof THREE.MeshStandardMaterial)addHaze(m,ctx.haze,`coast-features-${key}`);return m;
 };
 const {tex,kindAt,paint}=coverMaps(ctx);
 const toon=ctx.style==='toon',ink=(m:THREE.Mesh|undefined,w:number)=>{if(toon&&m)addInk(m,w,ctx.geometries,ctx.materials);};
 // Contact shadows painted into the land-cover map under trees and buildings.
 const shadowAt:{x:number;z:number;r:number;a:number}[]=[];
 const rng=mulberry(ctx.profile==='pipeline'?1906:1909),q=new THREE.Quaternion(),mtx=new THREE.Matrix4(),col=new THREE.Color(),Y=new THREE.Vector3(0,1,0);
 const h=(x:number,z:number)=>sampleHeight(ctx.data,x,z);
 const slopeAt=(x:number,z:number)=>Math.hypot(h(x+3,z)-h(x-3,z),h(x,z+3)-h(x,z-3))/6;

 // Buildings: walls from the footprint's oriented box, hip roof (flat on big blocks).
 const pal=PALETTES[ctx.profile][ctx.style];
 const walls:{m:THREE.Matrix4;c:number}[]=[],roofs:{m:THREE.Matrix4;c:number}[]=[],flats:{m:THREE.Matrix4}[]=[],houses:HouseSpec[]=[];
 for(const [p,height] of ctx.osm.buildings){
  const b=footprintBox(p);if(b.x<COVER.x0||b.x>COVER.x1||b.z<COVER.z0||b.z>COVER.z1)continue;
  const corners=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,c])=>h(b.x+Math.cos(b.angle)*a*b.w/2-Math.sin(b.angle)*c*b.d/2,b.z+Math.sin(b.angle)*a*b.w/2+Math.cos(b.angle)*c*b.d/2));
  const base=Math.min(...corners),top=Math.max(...corners)-base;if(base<.5)continue;
  const big=b.w*b.d>500,wh=height+top;
  q.setFromAxisAngle(Y,-b.angle);
  shadowAt.push({x:b.x,z:b.z,r:Math.max(b.w,b.d)*.75,a:.45});
  if(!toon&&b.w*b.d<2500){houses.push({x:b.x,z:b.z,base,w:b.w,d:b.d,h:ctx.profile==='pipeline'?(b.z-(ctx.shore[0]+ctx.shore[1]*b.x)<80&&rng()<.28?9.3:rng()<.75?6.2:3.4):Math.min(wh,7.5),angle:b.angle,wall:pal.walls[Math.floor(rng()*pal.walls.length)],roof:pal.roofs[Math.floor(rng()*pal.roofs.length)],lanai:ctx.profile==='pipeline'&&b.z-(ctx.shore[0]+ctx.shore[1]*b.x)<160});continue;}
  walls.push({m:new THREE.Matrix4().compose(new THREE.Vector3(b.x,base-.4,b.z),q,new THREE.Vector3(b.w,wh+.4,b.d)),c:pal.walls[Math.floor(rng()*pal.walls.length)]});
  if(big)flats.push({m:new THREE.Matrix4().compose(new THREE.Vector3(b.x,base+wh,b.z),q,new THREE.Vector3(b.w*1.02,.4,b.d*1.02))});
  else roofs.push({m:new THREE.Matrix4().compose(new THREE.Vector3(b.x,base+wh,b.z),q,new THREE.Vector3(b.w*1.12,Math.min(b.w,b.d)*.32,b.d*1.12)),c:pal.roofs[Math.floor(rng()*pal.roofs.length)]});
 }
 const box=new THREE.BoxGeometry(1,1,1).translate(0,.5,0);ctx.geometries.push(box);
 const roofG=new THREE.ConeGeometry(Math.SQRT1_2,1,4,1).rotateY(Math.PI/4).translate(0,.5,0);ctx.geometries.push(roofG);
const inst=(g:THREE.BufferGeometry,m:THREE.Material,list:{m:THREE.Matrix4;c?:number}[],name:string)=>{
  if(!list.length)return undefined;const mesh=new THREE.InstancedMesh(g,m,list.length);mesh.name=name;mesh.frustumCulled=false;
  list.forEach((e,i)=>{mesh.setMatrixAt(i,e.m);if(e.c!==undefined)mesh.setColorAt(i,col.setHex(e.c));});group.add(mesh);return mesh;
 };
 const wallMat=material({color:0xffffff},'walls'+ctx.profile);
 if(wallMat instanceof THREE.MeshStandardMaterial){
  // Window bands per storey on real-style walls.
  const prev=wallMat.onBeforeCompile;wallMat.onBeforeCompile=(shader,r)=>{prev.call(wallMat,shader,r);
   shader.vertexShader='varying vec3 cfP,cfN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncfP=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));cfN=normal;');
   shader.fragmentShader='varying vec3 cfP,cfN;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    if(abs(cfN.y)<.5&&cfP.y>1.){float along=abs(cfN.x)>.5?cfP.z:cfP.x;vec2 cell=fract(vec2(along/4.2,(cfP.y-1.)/3.2));
     float win=step(.3,cell.x)*step(cell.x,.7)*step(.28,cell.y)*step(cell.y,.78);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.17,.2),win*.8);}
    diffuseColor.rgb*=mix(.72,1.,smoothstep(0.,1.2,cfP.y));`);};
 }
 if(houses.length&&ctx.tex){
  // Pipeline (street-level reference): 2-storey stained-timber homes, low
  // hip/gable roofs, upper balconies facing the surf, a few flat-roofed modern
  // ones. Lowers / San Clemente: stucco under clay tile.
  const sets:[HouseSpec[],HouseStyle][]=ctx.profile==='pipeline'?[
   [houses.filter((_,i)=>i%4!==0),{wall:'weathered_plank_siding',roof:'grey_roof_01',roofScale:2.6,wallScale:1.57,pitch:.22,door:'wooden_panels'}],
   [houses.filter((_,i)=>i%4===0),{wall:'painted_plaster_wall',roof:'grey_roof_01',roofScale:3,wallScale:3,pitch:0,door:'wooden_panels'}]]
   :[[houses,{wall:'painted_plaster_wall',roof:'clay_roof_tiles',roofScale:2,wallScale:3,pitch:.28,door:'wooden_panels'}]];
  for(const [list,style] of sets){const hg=buildHouses(list,ctx.tex,style,ctx.geometries,ctx.materials);hg.traverse(o=>{if(o instanceof THREE.Mesh)addHaze(o.material as THREE.MeshStandardMaterial,ctx.haze,'house-'+o.name);});group.add(hg);}
 }
 ink(inst(box,wallMat,walls,'Buildings (OSM footprints)'),.012);
 ink(inst(roofG,material({color:0xffffff},'roofs'),roofs,'Roofs'),.03);
 ink(inst(box,material({color:pal.flatRoof},'flat-roofs'),flats.map(f=>({m:f.m})),'Flat roofs'),.02);

 // Planting on a jittered grid over the cover map.
 const plants=new Map<Species,Plant[]>();
 // Near zone only (card trees are seen up close); the hills behind are the
 // terrain canopy and cheap crowns.
 const spacing=ctx.profile==='lowers'?5:6.5,shoreZ=(x:number)=>ctx.shore[0]+ctx.shore[1]*x;
 for(let z=COVER.z0;z<COVER.z1;z+=spacing)for(let x=-1000;x<1800;x+=spacing){
  const px=x+(rng()-.5)*spacing,pz=z+(rng()-.5)*spacing,inland=pz-shoreZ(px);if(inland<-60||inland>650)continue;const y=h(px,pz);
  const rule=plantRule(ctx.profile,kindAt(px,pz),y,slopeAt(px,pz),rng,inland,ctx.sandTop);if(!rule)continue;
  const [sp,height,width]=rule;if(sp!=='mound')shadowAt.push({x:px,z:pz,r:height*(sp==='palm'?.35:sp==='shrub'?.5*width:.45*width),a:sp==='palm'?.25:.4});(plants.get(sp)??plants.set(sp,[]).get(sp)!).push({x:px,y:y-.3,z:pz,h:height,w:width,rot:rng()*Math.PI*2,tint:rng()});
 }
 // Pipeline: a continuous ~2 m naupaka hedge along the top of the sand, with
 // coconut palms and ironwood clumps leaning out over it (street-view reference).
 if(ctx.profile==='pipeline'){const hr=mulberry(404),add=(sp:Species,p:Plant)=>(plants.get(sp)??plants.set(sp,[]).get(sp)!).push(p);
  for(let x=-700;x<1300;x+=1.9){let z=shoreZ(x)+10;for(let k=0;k<60&&h(x,z)<ctx.sandTop+.35;k++)z+=1.5;
   const y=h(x,z);if(y<ctx.sandTop||kindAt(x,z)==='building')continue;
   add('mound',{x:x+(hr()-.5)*1.2,y:y-.2,z:z+hr()*2,h:1.9+hr()*.7,w:1.5+hr()*.5,rot:hr()*6.28,tint:hr()});
   const v=hr();if(v>.93)add('pandanus',{x,y:y-.2,z:z+1+hr()*4,h:4+hr()*3,w:1,rot:hr()*6.28,tint:hr()});else if(v<.09)add('palm',{x,y:y-.2,z:z+2+hr()*6,h:14+hr()*9,w:1,rot:hr()*6.28,tint:hr()});else if(v<.13)add('ironwood',{x,y:y-.2,z:z+3+hr()*5,h:14+hr()*7,w:1,rot:hr()*6.28,tint:hr()});
  }}
 for(let i=0;i<ctx.osm.trees.length;i+=2){const x=ctx.osm.trees[i],z=ctx.osm.trees[i+1],y=h(x,z);if(y<.8)continue;const sp:Species=ctx.profile==='lowers'?'sycamore':'broadleaf';(plants.get(sp)??plants.set(sp,[]).get(sp)!).push({x,y:y-.3,z,h:9+rng()*6,w:1.3,rot:rng()*6.28,tint:rng()});}
 const palette=SPECIES_COLORS[ctx.profile][ctx.style];
 if(ctx.style==='real'){
  // Realistic: card foliage (textured leaf clusters), three variants per species.
  const atlas=foliageAtlas();ctx.textures.push(atlas);
  const fmats=new Map<Species,THREE.MeshStandardMaterial>();
  const fmatFor=(sp:Species,g:THREE.BufferGeometry)=>{let m=fmats.get(sp);if(!m){m=foliageMaterial(atlas) as THREE.MeshStandardMaterial;m.userData.foliage=foliageFromBounds(g,{density:sp==='palm'?2.:sp==='ironwood'?1.6:2.6,trans:.3,gloss:.45,crownBottom:sp==='palm'?.7:.3});ctx.materials.push(m);addHaze(m,ctx.haze,'coast-features-foliage-'+sp);fmats.set(sp,m);}return m;};
  const tints:Record<FeatureProfile,Record<Species,number[]>>={
   pipeline:{palm:[0x5e7046,0x66784c,0x58683f],ironwood:[0x8e9a82,0x84907a],broadleaf:[0x4e6a42,0x46623c,0x567248],shrub:[0x5e7650],mound:[0x6a8458,0x60784e],sycamore:[0x5e7650],pandanus:[0x6a7a58]},
   lowers:{palm:[0xf0f0e0],ironwood:[0xe0e4d8],broadleaf:[0xa8b490],shrub:[0xe8e8d0,0xd8dcc4,0xf0eedc,0xc8ccb4],mound:[0xe0e0c8],sycamore:[0x9caa84,0x8e9c78],pandanus:[0xf0f0e0]},
  };
  const geomFor=(sp:Species,v:number)=>sp==='palm'||sp==='pandanus'?cardPalm(11+v*7):cardTree(sp==='broadleaf'?(ctx.profile==='pipeline'?'monkeypod':'broadleaf'):sp==='sycamore'?'sycamore':sp==='ironwood'?'ironwood':sp==='mound'?'naupaka':ctx.profile==='lowers'?'scrub':'shrub',3+v*5);
  // Near the beach (where trees are seen up close) grow real ez-tree models;
  // further back the leaf-card trees carry the canopy.
  const ezOf:Partial<Record<Species,EzSpecies>>={broadleaf:ctx.profile==='pipeline'?'monkeypod':'sycamore',sycamore:'sycamore',ironwood:'ironwood',shrub:'scrub',mound:'naupaka'};
  const ezCache=new Map<string,EzTreeModel>();
  const ez=(s:EzSpecies,v:number)=>{const key=s+v;let m=ezCache.get(key);if(!m){m=growEzTree(s,1000+v*317+s.length*13);ezCache.set(key,m);ctx.geometries.push(m.branches,m.leaves);ctx.materials.push(m.bark,m.leaf);
   const fol=foliageFromBounds(m.leaves,{density:s==='ironwood'?1.6:2.4,trans:.3,gloss:.35,crownBottom:.2});m.leaf.userData.foliage=fol;m.bark.userData.foliage={...fol,trans:0};
   addHaze(m.bark,ctx.haze,'ez-bark-'+key);addHaze(m.leaf,ctx.haze,'ez-leaf-'+key);}return m;};
  // Near field (budgeted): the strip behind the ride where trees are seen big.
  const near=(p:Plant)=>{const inland=p.z-shoreZ(p.x);return p.x>-250&&p.x<700&&inland<(p.h<4?40:170);};
  // Grown plants (Kelingking growers): palms, beach naupaka, pandanus and broadleaf trees,
  // leaf by leaf on a painted atlas. Variants are grown once and instanced.
  const grown=typeof document!=='undefined';
  const kMats=new Map<GrownSpecies,THREE.MeshStandardMaterial>();
  const kmatFor=(s:GrownSpecies,m:GrownModel)=>{let k=kMats.get(s);if(!k){k=grownPlantMaterial(m.foliage);ctx.materials.push(k);addHaze(k,ctx.haze,'kelingking-'+s);kMats.set(s,k);}return k;};
  const kCache=new Map<string,GrownModel>();
  const growNear=(s:GrownSpecies,list:Plant[],variants:number,wideOf=(p:Plant)=>.85+.3*((p.tint*5)%1))=>{
   if(!grown||!list.length)return;
   for(let v=0;v<variants;v++){const sub=list.filter((_,i)=>i%variants===v);if(!sub.length)continue;
    const key=s+v;let m=kCache.get(key);if(!m){m=growPlant(s,77+v*131+s.length*7,1);kCache.set(key,m);ctx.geometries.push(m.geometry);}
    const mesh=new THREE.InstancedMesh(m.geometry,kmatFor(s,m),sub.length);mesh.name=`Plants (grown ${s})`;mesh.frustumCulled=false;
    sub.forEach((p,i)=>{q.setFromAxisAngle(Y,p.rot);const w=wideOf(p);mtx.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.h*w,p.h,p.h*w));mesh.setMatrixAt(i,mtx);mesh.setColorAt(i,plantTint(p.tint*2-1,col));if(s==='palm')mesh.instanceColor!.setXYZ(i,col.r*.82,col.g*.88,col.b*.74);});
    group.add(mesh);}
  };
  // Species the growers draw better than ez-tree, near the beach.
  const grownOf:Partial<Record<Species,GrownSpecies>>=grown?{mound:'scaevola',broadleaf:'tree',sycamore:'tree'}:{};
  for(const [sp,gs] of Object.entries(grownOf) as [Species,GrownSpecies][]){const all=plants.get(sp)??[];
   // The naupaka hedge is many small plants: grown only along the ride's stretch of beach.
   const nearK=(p:Plant)=>sp==='mound'?p.x>-150&&p.x<450&&p.z-shoreZ(p.x)<110:near(p);
   plants.set(sp,all.filter(p=>!nearK(p)));growNear(gs,all.filter(nearK),sp==='mound'?3:2,sp==='mound'?(p=>p.w*.55):undefined);}
  // Palms near the beach: the full leaflet coconut palm (two variants).
  {const all=plants.get('palm')??[],nearP=all.filter(near);plants.set('palm',all.filter(p=>!near(p)));
   const trunkMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92}),frondMat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.7});
   ctx.materials.push(trunkMat,frondMat);addHaze(trunkMat,ctx.haze,'palm-trunk-real');addHaze(frondMat,ctx.haze,'palm-fronds-real');
   if(!grown)for(let v=0;v<2;v++){const sub=nearP.filter((_,i)=>i%2===v);if(!sub.length)continue;const pm=realPalm(21+v*9);ctx.geometries.push(pm.trunk,pm.fronds);
    for(const [g,m] of [[pm.trunk,trunkMat],[pm.fronds,frondMat]] as const){const mesh=new THREE.InstancedMesh(g,m,sub.length);mesh.name='Palms (leaflet)';mesh.frustumCulled=false;
     sub.forEach((p,i)=>{q.setFromAxisAngle(Y,p.rot);mtx.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.h,p.h,p.h));mesh.setMatrixAt(i,mtx);mesh.setColorAt(i,col.setScalar(.9+.2*((p.tint*7)%1)));});group.add(mesh);}}
   else growNear('palm',nearP,3);}
  // Pandanus (hala) only near: grown, else leaf cards with the far palms.
  {const all=plants.get('pandanus')??[];plants.set('pandanus',all.filter(p=>!near(p)));growNear('pandanus',all.filter(near),3);}
  for(const [sp,all] of plants){
   const es=ezOf[sp];if(!es)continue;
   const nearList=all.filter(near);plants.set(sp,all.filter(p=>!near(p)));
   for(let v=0;v<2;v++){
    const sub=nearList.filter((_,i)=>i%2===v);if(!sub.length)continue;const model=ez(es,v),cols=tints[ctx.profile][sp];
    for(const [g,m,label] of [[model.branches,model.bark,'bark'],[model.leaves,model.leaf,'leaves']] as const){
     const mesh=new THREE.InstancedMesh(g,m,sub.length);mesh.name=`Trees (ez-tree ${es} ${label})`;mesh.frustumCulled=false;
     sub.forEach((p,i)=>{q.setFromAxisAngle(Y,p.rot);const wide=.85+.3*((p.tint*5)%1);mtx.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.h*wide,p.h,p.h*wide));mesh.setMatrixAt(i,mtx);
      // The scan's own leaf colour, shifted per tree as Kelingking's plants are (the card tints are for the pale card atlas).
      if(label==='leaves')mesh.setColorAt(i,plantTint(p.tint*2-1,col).multiplyScalar(es==='ironwood'?.92:.95));});
     group.add(mesh);
    }
   }
  }
  // Further off: impostors of the grown plants (coast-impostors.ts); leaf cards only for the
  // species without a grown form (ironwood, the Lowers sage scrub).
  const impOf:Partial<Record<Species,[GrownSpecies,number]>>=ctx.impostors?{palm:['palm',2],broadleaf:['tree',2],sycamore:['tree',2],mound:['scaevola',1],pandanus:['pandanus',1],...(ctx.profile==='pipeline'?{shrub:['scaevola',1] as [GrownSpecies,number]}:{})}:{};
  for(const [sp,[gs,n]] of Object.entries(impOf) as [Species,[GrownSpecies,number]][]){const list=plants.get(sp);if(!list?.length)continue;plants.delete(sp);
   for(let v=0;v<n;v++){const sub=list.filter((_,i)=>i%n===v);if(!sub.length)continue;
    const k=ctx.impostors!.kind(gs,v,gs==='palm'?160:128);
    group.add(ctx.impostors!.mesh(k,sub.map(p=>({x:p.x,y:p.y,z:p.z,h:p.h*(sp==='mound'||sp==='shrub'?Math.max(1,p.w*.55):1),rot:p.rot,tint:p.tint})),`Plants (impostor ${gs} ${v})`));}}
  for(const [sp,list] of plants)for(let v=0;v<3;v++){
   const sub=list.filter((_,i)=>i%3===v);if(!sub.length)continue;
   const g=geomFor(sp,v);ctx.geometries.push(g);
   const mesh=new THREE.InstancedMesh(g,fmatFor(sp,g),sub.length);mesh.name=`Plants: ${sp} ${v}`;mesh.frustumCulled=false;const cols=tints[ctx.profile][sp];
   sub.forEach((p,i)=>{q.setFromAxisAngle(Y,p.rot);const wide=sp==='palm'||sp==='ironwood'?1:sp==='shrub'||sp==='mound'?p.w*.6:p.w*.75;
    mtx.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.h*wide,p.h,p.h*wide));mesh.setMatrixAt(i,mtx);
    mesh.setColorAt(i,col.setHex(cols[Math.floor(p.tint*cols.length)%cols.length]).multiplyScalar(.88+.24*((p.tint*7)%1)));});
   group.add(mesh);
  }
 }else{
  // Arcade: chunky blob trees, fat palms, ink outlines.
  const shape:Record<Species,()=>THREE.BufferGeometry>={palm:toonPalm,ironwood:()=>toonTree('plume'),broadleaf:()=>toonTree(ctx.profile==='pipeline'?'umbrella':'round'),
   sycamore:()=>toonTree('round'),shrub:()=>toonTree('bush'),mound:()=>toonTree('mound'),pandanus:()=>toonTree('plume')};
  for(const [sp,list] of plants){
   const g=shape[sp]();ctx.geometries.push(g);
   const mat=material({vertexColors:true},'toon-plants-'+sp);
   const mesh=new THREE.InstancedMesh(g,mat,list.length);mesh.name=`Plants: ${sp}`;mesh.frustumCulled=false;const cols=palette[sp];
   list.forEach((p,i)=>{q.setFromAxisAngle(Y,p.rot);const wide=sp==='palm'||sp==='ironwood'?1:sp==='shrub'||sp==='mound'?p.w*.7:p.w*.8,hh=sp==='shrub'||sp==='mound'?p.h*1.2:p.h;
    mtx.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(hh*wide,hh,hh*wide));mesh.setMatrixAt(i,mtx);
    mesh.setColorAt(i,col.setHex(cols[Math.floor(p.tint*cols.length)%cols.length]).multiplyScalar(.92+.16*((p.tint*7)%1)));});
   group.add(mesh);ink(mesh,sp==='palm'?.006:.012);
  }
 }

 // Lowers: rounded cobbles along the point (the terrain carries the dense bed; these give it relief),
 // and a few washed-up kelp clumps at the waterline.
 if(ctx.profile==='lowers'){
  const rocks:{m:THREE.Matrix4;c:number}[]=[],rr=mulberry(77),top=ctx.sandTop+1.1;
  const tones=toon?[0xc8b8a8,0xb0a8c0,0xd8c8b0]:[0x8a847a,0x6e6a66,0x9a948a,0xb0a898,0x7c7a76,0x5e5a56,0xa8a296,0x94806a,0xc4bcae];
  for(let x=-250;x<750;x+=.5)for(let k=0;k<3;k++){
   const z=ctx.shore[0]+ctx.shore[1]*x-6+rr()*46,y=h(x,z);if(y< -.5||y>top||rr()<.45)continue;
   const s=.1+Math.pow(rr(),2.2)*.32;q.setFromEuler(new THREE.Euler((rr()-.5)*.4,rr()*6.28,(rr()-.5)*.4));
   rocks.push({m:new THREE.Matrix4().compose(new THREE.Vector3(x,y+s*.08,z),q,new THREE.Vector3(s*(1.05+rr()*.35),s*(.5+rr()*.2),s*(.8+rr()*.3))),c:tones[rr()*tones.length|0]});
  }
  // Water-worn stone: a sphere with a little low-frequency wobble, smooth normals.
  const cobble=(seed:number)=>{const g=new THREE.IcosahedronGeometry(1,toon?1:2),p=g.attributes.position,r=mulberry(seed),a=r()*6,b=r()*6;
   for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),w=1+.09*Math.sin(x*2.1+a)*Math.cos(z*1.7+b)+.05*Math.sin(y*3.1+a+b);p.setXYZ(i,x*w,Math.max(y*w,-.35),z*w);}
   g.computeVertexNormals();return g;};
  if(!toon){const mat=material({roughness:.48},'cobbles-real');for(let v=0;v<3;v++){const g=cobble(11+v*7);ctx.geometries.push(g);inst(g,mat,rocks.filter((_,i)=>i%3===v),'Cobbles');}
   const kelp=new THREE.CircleGeometry(1,20).rotateX(-Math.PI/2),kp=kelp.attributes.position,kr=mulberry(5);
   for(let i=1;i<kp.count;i++){const w=.6+kr()*.6;kp.setXYZ(i,kp.getX(i)*w,.05+kr()*.12,kp.getZ(i)*w);}kelp.computeVertexNormals();ctx.geometries.push(kelp);
   const clumps:{m:THREE.Matrix4;c:number}[]=[];for(let i=0;i<400&&clumps.length<45;i++){const x=-150+rr()*800,z=ctx.shore[0]+ctx.shore[1]*x+rr()*20,y=h(x,z);if(y<.15||y>.9)continue;
    const s=.25+rr()*.45;q.setFromAxisAngle(Y,rr()*6.28);clumps.push({m:new THREE.Matrix4().compose(new THREE.Vector3(x,y+.02,z),q,new THREE.Vector3(s*1.6,s*.9,s)),c:[0x3e3214,0x4a3c18,0x34290f][rr()*3|0]});}
   inst(kelp,material({roughness:.4,side:THREE.DoubleSide},'kelp'),clumps,'Kelp');
  }else{const rg=toonRock();ctx.geometries.push(rg);ink(inst(rg,material({color:0xffffff,roughness:.75},'cobbles'),rocks,'Cobblestones'),.03);}
 }

 // Scanned boulders: Pipeline's black lava rock at the waterline, Lowers' sandstone boulders.
 if(!toon&&ctx.rocks&&ctx.profile==='pipeline'){const br=mulberry(53),list:{m:THREE.Matrix4;c:number}[]=[];
  const n=ctx.profile==='pipeline'?70:40;
  for(let i=0;i<n*6&&list.length<n;i++){const x=-500+br()*1600,z=ctx.shore[0]+ctx.shore[1]*x+(br()-.6)*22,y=h(x,z);if(y< -1.2||y>ctx.sandTop)continue;
   const s=(ctx.profile==='pipeline'?6:5)*(.35+Math.pow(br(),2)*1.2);q.setFromEuler(new THREE.Euler(br()*.4,br()*6.28,br()*.4));
   list.push({m:new THREE.Matrix4().compose(new THREE.Vector3(x,y-s*.04,z),q,new THREE.Vector3(s*(1+br()*.5),s*(.6+br()*.5),s)),c:ctx.profile==='pipeline'?[0x3a3634,0x2e2b2a,0x45403c][br()*3|0]:[0xc8b49a,0xb8a488,0xa89880][br()*3|0]});}
  inst(ctx.rocks.boulder,ctx.rocks.boulderMat,list,'Boulders (scanned)');}
 // Lifeguard tower on the beach in front of the peak.
 {const tx=ctx.profile==='pipeline'?120:180,tz=ctx.shore[0]+ctx.shore[1]*tx+(ctx.profile==='pipeline'?28:22),ty=h(tx,tz);
  const t=lifeguardTower(ctx.profile==='pipeline'?0xf2c230:0x2e6fb0,ctx.geometries,ctx.materials);t.position.set(tx,ty,tz);t.rotation.y=-Math.atan(ctx.shore[1]);
  if(!toon)t.traverse(o=>{if(o instanceof THREE.Mesh)addHaze(o.material as THREE.MeshStandardMaterial,ctx.haze,'tower-'+o.id);});group.add(t);shadowAt.push({x:tx,z:tz,r:3,a:.5});}
 // Lowers: the cobble band along the waterline, painted (reads from the lineup).
 if(ctx.profile==='lowers'&&toon){const W2=paint.canvas.width,H2=paint.canvas.height,cr=mulberry(31);
  for(let x=COVER.x0;x<COVER.x1;x+=1.2)for(let k=0;k<6;k++){const z=ctx.shore[0]+ctx.shore[1]*x-4+cr()*30,y=h(x,z);if(y< -.4||y>ctx.sandTop+1.4)continue;
   const X=(x-COVER.x0)/COVER.res,Z=(z-COVER.z0)/COVER.res;if(X<0||Z<0||X>W2||Z>H2)continue;const g=90+cr()*70|0;
   paint.fillStyle=toon?`rgba(${g+60},${g+40},${g+70},.55)`:`rgba(${g+8},${g},${g-10},.55)`;paint.beginPath();paint.ellipse(X,Z,.4+cr()*.6,.3+cr()*.4,cr()*3,0,6.3);paint.fill();}}
 // Paint the contact shadows (soft, offset away from the afternoon sun): the arcade style only;
 // the real style has the sun's own shadows (coast-light.ts).
 {const sx=-.35,sz=.45,W=paint.canvas.width,H=paint.canvas.height;paint.save();
  if(toon)for(const sh of shadowAt){const X=(sh.x+sx*sh.r-COVER.x0)/COVER.res,Z=(sh.z+sz*sh.r-COVER.z0)/COVER.res,R=sh.r*1.15/COVER.res;if(X<-R||Z<-R||X>W+R||Z>H+R)continue;
   const g=paint.createRadialGradient(X,Z,0,X,Z,R);const c=toon?'40,30,110':'12,18,8';g.addColorStop(0,`rgba(${c},${sh.a*(toon?.5:.75)})`);g.addColorStop(1,`rgba(${c},0)`);paint.fillStyle=g;paint.fillRect(X-R,Z-R,R*2,R*2);}
  paint.restore();tex.needsUpdate=true;}

 // Lowers: the coastal line, rails on ballast and a bi-level commuter train running it.
 let update=(_t:number)=>{};let trainHulls:THREE.Mesh[]=[];
 // Keep the run of track that sits on land behind the game's beach (the real
 // line crosses ground the ride zone had to lower into the sea).
 const raw=ctx.profile==='lowers'?coastalTrack(ctx.osm.rail,ctx.shore,500,5,40):[];
 let best:[number,number]=[0,0];{let st=0;for(let i=0;i<=raw.length;i++){const ok=i<raw.length&&h(raw[i][0],raw[i][1])>.8&&(i===0||Math.hypot(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1])<20);if(!ok){if(i-st>best[1]-best[0])best=[st,i];st=i+1;}}}
 const track=raw.slice(best[0],best[1]);
 if(track.length>20){
  // Track bed: follows the ground on land; over the creek mouth and low
  // sand it rides a level trestle (the bridge Trestles is named after).
  const ground=track.map(([x,z])=>h(x,z)),deckY=4.5;
  const bed=ground.map((g,i)=>{let lo=g;for(let k=Math.max(0,i-12);k<=Math.min(ground.length-1,i+12);k++)lo=Math.min(lo,ground[k]);return lo<2.2?Math.max(g,deckY):g;});
  const railPts=track.map(([x,z],i)=>new THREE.Vector3(x,bed[i]+.55,z));
  const piers:{m:THREE.Matrix4}[]=[],deck:{m:THREE.Matrix4}[]=[];
  for(let i=1;i<railPts.length;i++){if(bed[i]-ground[i]<.8)continue;const a=railPts[i-1],b=railPts[i],d=b.clone().sub(a),ang=Math.atan2(d.z,d.x);
   const qq=new THREE.Quaternion().setFromAxisAngle(Y,-ang),mid=a.clone().add(b).multiplyScalar(.5);
   deck.push({m:new THREE.Matrix4().compose(mid.clone().setY(mid.y-.85),qq,new THREE.Vector3(d.length()+.05,.7,5.2))});
   if(i%2===0){const top=bed[i]-.4,bottom=Math.min(ground[i],0)-1.5;for(const off of [-1.8,1.8]){const side=new THREE.Vector3(-Math.sin(ang),0,Math.cos(ang)).multiplyScalar(off);
    piers.push({m:new THREE.Matrix4().compose(new THREE.Vector3(b.x+side.x,(top+bottom)/2,b.z+side.z),qq,new THREE.Vector3(.7,top-bottom,.7))});}}}
  const pierBox=new THREE.BoxGeometry(1,1,1);ctx.geometries.push(pierBox);
  inst(pierBox,material({color:ctx.style==='toon'?0xd8c8a8:0xa89f90},'trestle-piers'),piers,'Trestle piers');
  inst(pierBox,material({color:ctx.style==='toon'?0x8a6a4a:0x5f574c},'trestle-deck'),deck,'Trestle deck');
  const rails:{m:THREE.Matrix4}[]=[];
  for(let i=1;i<railPts.length;i++){const a=railPts[i-1],b=railPts[i],d=b.clone().sub(a),L=d.length(),ang=Math.atan2(d.z,d.x),side=new THREE.Vector3(-Math.sin(ang),0,Math.cos(ang));
   for(const off of [-.72,.72]){const c=a.clone().add(b).multiplyScalar(.5).addScaledVector(side,off);rails.push({m:new THREE.Matrix4().compose(c,new THREE.Quaternion().setFromAxisAngle(Y,-ang),new THREE.Vector3(L,.16,.08))});}}
  const railBox=new THREE.BoxGeometry(1,1,1);ctx.geometries.push(railBox);
  inst(railBox,material({color:0x5a5650,metalness:.4},'rails'),rails,'Rails');
  // Train: locomotive + 5 bi-level cars, built from boxes with livery bands.
  const car=(loco:boolean)=>{
   const body=new THREE.BoxGeometry(loco?18:25.9,loco?4.3:4.9,3.2).translate(0,loco?2.15+.9:2.45+.9,0);
   const band=new THREE.BoxGeometry(loco?18.05:25.95,.55,3.25).translate(0,loco?2.6:1.9,0);
   const win=new THREE.BoxGeometry(loco?4:24,loco?.9:1.1,3.26).translate(loco?6:0,loco?4.1:3.9,0);
   const bogie=new THREE.BoxGeometry(loco?16:22,.9,2.6).translate(0,.45,0);
   const tint=(g:THREE.BufferGeometry,c:number)=>{const cc=new THREE.Color(c),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3)cc.toArray(a,i);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g.toNonIndexed();};
   const livery=ctx.style==='toon'?[0xffffff,0x2a6ae0,0x1a2a3a,0x333340]:[0xe8e8e4,0x2a4f8c,0x1d2a36,0x2e2e30];
   const g=mergeGeometries([tint(body,livery[0]),tint(band,livery[1]),tint(win,livery[2]),tint(bogie,livery[3])])!;g.computeVertexNormals();return g;
  };
  const locoG=car(true),carG=car(false);ctx.geometries.push(locoG,carG);
  const trainMat=material({vertexColors:true,metalness:.25,roughness:.5},'train');
  const consist=[new THREE.Mesh(locoG,trainMat),...Array.from({length:5},()=>new THREE.Mesh(carG,trainMat))];consist.forEach((c,i)=>{c.name=i?'Train car':'Train locomotive';c.frustumCulled=false;c.visible=false;group.add(c);}); // placed by update(); never parked at the origin
  if(toon){const hulls=consist.map(c=>addInk(c,.12,ctx.geometries,ctx.materials));const base=update;void base;trainHulls=hulls;}
  const lens=[0];for(let i=1;i<railPts.length;i++)lens.push(lens[i-1]+railPts[i].distanceTo(railPts[i-1]));const total=lens.at(-1)!;
  const at=(s:number)=>{let lo=0,hi=lens.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;lens[mid]<=s?lo=mid:hi=mid;}const t=(s-lens[lo])/Math.max(1e-6,lens[hi]-lens[lo]);return {p:railPts[lo].clone().lerp(railPts[hi],t),d:railPts[hi].clone().sub(railPts[lo])};};
  const speed=27,period=total/speed+12;
  update=(t:number)=>{
   const run=((t%period)+period)%period,head=run*speed,dir=Math.floor(t/period)%2===0?1:-1;
   consist.forEach((c,i)=>{const s=head-(i===0?0:9+i*26.5);const ss=dir>0?s:total-s;const vis=ss>0&&ss<total;c.visible=vis;if(!vis)return;
    const {p,d}=at(ss);c.position.copy(p);c.rotation.set(0,-Math.atan2(d.z,d.x)+(dir>0?0:Math.PI),0);});
   trainHulls.forEach((h,i)=>{h.visible=consist[i].visible;h.position.copy(consist[i].position);h.rotation.copy(consist[i].rotation);});
  };
 }
 update(0);
 return {group,coverTexture:tex,update};
}
