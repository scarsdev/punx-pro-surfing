import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {sampleHeight,terrainSurface,addHaze,mulberry,treeGeometry,lightPalmGeometry,geoToFrame,wallLines,polylineDistance,type RealCoastHeights} from './real-coast';
import {LANDMARKS,LANDMARK_CLEAR,LANDMARK_FOOTPRINT,LANDMARK_TOP} from './coast-landmarks';
import {foliageAtlas,cardTree,cardPalm,foliageMaterial} from './foliage';
import {buildHouses,lifeguardTower,type HouseSpec} from './coast-buildings';
import {FEATURE_PROFILES,type FeatureProfile,type Species} from './coast-profiles';
import {growEzTree,type EzSpecies,type EzTreeModel} from './ez-forest';
import {growPlant,grownPlantMaterial,grownSeed,plantTint,type GrownSpecies,type GrownModel} from './kelingking-plants';
import {plantsSphere,strips} from './coast-tiles';
import {foliageFromBounds} from './coast-light';
import type {Impostors,ImpostorPlant} from './coast-impostors';
import {buildDeckGeometry,buildRoadGeometry,roadMaterial,roadVerge,waterTest} from './coast-roads';
import {buildLineGeometry,placePoles,poleGeometry,poleMatrix} from './coast-power-lines';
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
export type {FeatureProfile} from './coast-profiles';

/** Land-cover kinds rasterised into the cover map (R channel codes). */
export const KIND={none:0,grass:10,park:20,residential:30,scrub:40,wood:50,wetland:60,water:70,sand:80,beach:90,paved:100,road:110,rail:120,building:130,farm:140,rock:150} as const;
export type Kind=keyof typeof KIND;
const CODE_TO_KIND=new Map<number,Kind>(Object.entries(KIND).map(([k,v])=>[v,k as Kind]));
/** The cover map's extent in the break frame (metres) and resolution. */
export const COVER={x0:-1600,x1:2600,z0:-300,z1:3300,res:2};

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
 impostors?:Impostors;
 /** Where the game's takeoff is, from the real peak (m down the line and shoreward): the coast is placed
  * off it by its look (takeoffAlong, takeoffOut), and the rock beside the takeoff is laid out from it. */
 takeoff?:{du:number;dw:number;
  /** The swell's turn from the build's shoreward (radians): the wave's axes in the coast's frame turn with it. */
  turn?:number}}

/** Rasterise areas, roads, rail and buildings: a paint texture for the terrain and a kind grid for planting. */
function coverMaps(ctx:FeatureCtx){
 const W=Math.round((COVER.x1-COVER.x0)/COVER.res),H=Math.round((COVER.z1-COVER.z0)/COVER.res);
 const paintC=document.createElement('canvas');paintC.width=W;paintC.height=H;const paint=paintC.getContext('2d')!;
 const kindC=document.createElement('canvas');kindC.width=W;kindC.height=H;const kind=kindC.getContext('2d',{willReadFrequently:true})!;
 const P=FEATURE_PROFILES[ctx.profile],pal=P.palette[ctx.style].paint;
 const path=(g:CanvasRenderingContext2D,p:number[],close:boolean)=>{g.beginPath();for(let i=0;i<p.length;i+=2){const X=(p[i]-COVER.x0)/COVER.res,Z=(p[i+1]-COVER.z0)/COVER.res;i?g.lineTo(X,Z):g.moveTo(X,Z);}if(close)g.closePath();};
 const css=(hex:number,a:number)=>`rgba(${hex>>16&255},${hex>>8&255},${hex&255},${a})`;
 const order:Kind[]=['farm','grass','park','residential','scrub','wood','wetland','water','sand','beach','rock','paved','road'];
 const areas=[...ctx.osm.areas].sort((a,b)=>order.indexOf(a[1] as Kind)-order.indexOf(b[1] as Kind));
 // (Outcrops of strata, Snapper Rocks: sand between the ridges, which are built as their own rock.)
 const inStrata=(p:number[])=>strataOutcrop(ctx,p);
 const shoreAt=(x:number)=>ctx.shore[0]+ctx.shore[1]*x;
 // Mapped sand/beach can spread over a floodplain (Lowers' creek): paint it only in
 // the real strip by the water (P.beachClip metres behind the game shoreline).
 const beachClip=(g:CanvasRenderingContext2D)=>{g.beginPath();for(const [x,o] of [[COVER.x0,-60],[COVER.x1,-60],[COVER.x1,P.beachClip!],[COVER.x0,P.beachClip!]] as const){const X=(x-COVER.x0)/COVER.res,Z=(shoreAt(x)+o-COVER.z0)/COVER.res;g.lineTo(X,Z);}g.closePath();g.clip();};
 for(const [p,k] of areas){const kk=k as Kind;if(!(kk in KIND))continue;
  const clip=P.beachClip!==undefined&&(kk==='sand'||kk==='beach');if(clip){kind.save();paint.save();beachClip(kind);beachClip(paint);}
  try{path(kind,p,true);kind.fillStyle=`rgb(${KIND[kk]},0,0)`;kind.fill();const c=pal[kk];if(c){path(paint,p,true);paint.fillStyle=kk==='rock'&&inStrata(p)?css((pal.sand??pal.beach??[0xe0d0a8,1])[0],.9):css(c[0],c[1]);paint.fill();}
  }finally{if(clip){kind.restore();paint.restore();}}}
 paint.lineCap=kind.lineCap='round';paint.lineJoin=kind.lineJoin='round';
 const stroke=(p:number[],w:number,k:Kind)=>{const c=pal[k];path(kind,p,false);kind.lineWidth=w/COVER.res;kind.strokeStyle=`rgb(${KIND[k]},0,0)`;kind.stroke();if(c){path(paint,p,false);paint.lineWidth=w/COVER.res;paint.strokeStyle=css(c[0],c[1]);paint.stroke();}};
 // Trails, footpaths and tracks steer the planting but are not painted: thinner than a texel,
 // their overlapping round caps showed as rows of dots across the sand.
 for(const [p,w,t] of ctx.osm.roads){const trail=t==='path'||t==='footway'||t==='track'||t==='steps';
  // (An unsealed road, build_osm.py: the land's gravel, painted; never built as tarmac.)
  if(t==='dirt'){stroke(p,w,'paved');continue;}
  if(trail){path(kind,p,false);kind.lineWidth=w*.8/COVER.res;kind.strokeStyle=`rgb(${KIND.road},0,0)`;kind.stroke();continue;}
  // (Real roads are built as their own surface, coast-roads.ts: their verges are kept clear of plants and houses too.)
  const verge=ctx.style==='real'?roadVerge(t):0;if(verge){path(kind,p,false);kind.lineWidth=(w+2*verge)/COVER.res;kind.strokeStyle=`rgb(${KIND.road},0,0)`;kind.stroke();}
  stroke(p,w,'road');}
 for(const p of ctx.osm.rail)stroke(p,7,'rail');
 for(const [p] of ctx.osm.buildings){path(kind,p,true);kind.fillStyle=`rgb(${KIND.building},0,0)`;kind.fill();kind.lineWidth=3/COVER.res;kind.strokeStyle=kind.fillStyle;kind.stroke();}
 // Breakwalls (the Tweed's training wall): rubble flanks, a concrete path along the crest; nothing grows on them.
 // A seawall's rubble is on its sea side only (the band beside the crest), its land side planted as it is.
 const breakwalls=P.walls?wallLines(ctx.data,P.walls):[];
 const wallStroke=(g:CanvasRenderingContext2D,pts:[number,number][],w:number,style:string)=>{if(w<=0)return;g.beginPath();pts.forEach(([x,z],i)=>{const X=(x-COVER.x0)/COVER.res,Z=(z-COVER.z0)/COVER.res;i?g.lineTo(X,Z):g.moveTo(X,Z);});g.lineWidth=w/COVER.res;g.strokeStyle=style;g.lineCap=g.lineJoin='round';g.stroke();};
 const flankBand=(l:typeof breakwalls[number]):[[number,number][],number]=>{if(!l.landSide)return [l.pts,l.w.top+2*l.w.flank*(l.w.crest+1.5)];
  const w=l.w.bare?0:Math.max(0,l.w.crest-1.5)*l.w.flank+1;return [offsetLine(l.pts,-l.landSide*(l.w.top+w)/2),w];};
 for(const l of breakwalls){const [pts,w]=flankBand(l);wallStroke(kind,pts,l.landSide?w:l.w.top+2*l.w.flank*l.w.crest,`rgb(${KIND.rock},0,0)`);if(l.landSide)wallStroke(kind,l.pts,l.w.top,`rgb(${KIND.paved},0,0)`);}
 // Concrete paths (Snapper Rocks' Oceanway down beside the sea wall).
 const paths=(P.paths??[]).map(q=>({w:q.width,pts:q.path.flatMap(([la,lo])=>{const c=geoToFrame(ctx.data.meta,la,lo);return c?[c]:[];})}));
 for(const q of paths)wallStroke(kind,q.pts,q.w,`rgb(${KIND.paved},0,0)`);
 const grid=kind.getImageData(0,0,W,H).data;
 // Where the ground is rock (mapped bare rock, a rocky shore): its own mask, so the terrain gives it the
 // rock scan's grain (an alpha marker in the paint failed where overlapping strokes add up).
 const rockC=document.createElement('canvas');rockC.width=W;rockC.height=H;const rockG=rockC.getContext('2d',{willReadFrequently:true})!;
 rockG.fillStyle='#000';rockG.fillRect(0,0,W,H);
 for(const [p,k] of areas)if(k==='rock'&&!inStrata(p)){path(rockG,p,true);rockG.fillStyle='#fff';rockG.fill();}
 // (And where the profile asks, P.grassGrain, its painted grass in the blue, for the ground scan's grain: added under
 // a grass area, taken off again under anything painted over it, the red left as it is.)
 if(P.grassGrain){for(const [p,k] of areas){if(!(k in KIND))continue;path(rockG,p,true);
  rockG.globalCompositeOperation=k==='grass'?'lighter':'multiply';rockG.fillStyle=k==='grass'?'#00f':'#ff0';rockG.fill();}
  rockG.globalCompositeOperation='source-over';}
 const rockImg=rockG.getImageData(0,0,W,H),rm=rockImg.data;
 // A rocky shore (Waimea's point): weathered lava over the shore zone of an area, from the tide line up
 // to R.top, wherever no beach is mapped (fading out over the top 1.5 m).
 for(const R of P.rockShore?[P.rockShore].flat():[]){const X0=Math.max(0,Math.floor((R.area.x[0]-COVER.x0)/COVER.res)),X1=Math.min(W,Math.ceil((R.area.x[1]-COVER.x0)/COVER.res)),
  Z0=Math.max(0,Math.floor((R.area.z[0]-COVER.z0)/COVER.res)),Z1=Math.min(H,Math.ceil((R.area.z[1]-COVER.z0)/COVER.res));
  if(X1>X0&&Z1>Z0){const img=paint.getImageData(X0,Z0,X1-X0,Z1-Z0),d=img.data,rc=[R.color>>16&255,R.color>>8&255,R.color&255];
   for(let j=Z0;j<Z1;j++)for(let i=X0;i<X1;i++){const k=grid[(j*W+i)*4];if(!R.overBeach&&(k===KIND.beach||k===KIND.sand)||R.spare?.some(s=>KIND[s]===k))continue;
    const y=sampleHeight(ctx.data,COVER.x0+(i+.5)*COVER.res,COVER.z0+(j+.5)*COVER.res);if(y< -3||y>R.top)continue;
    const f=Math.min(1,(R.top-y)/1.5)*R.alpha,o=((j-Z0)*(X1-X0)+(i-X0))*4,a=d[o+3]/255,na=f+a*(1-f);
    // Blotched: rock faces, cracks and wet hollows (a flat fill read as mud).
    const hsh=(u:number,v:number)=>{const t=Math.sin(u*127.1+v*311.7)*43758.5453;return t-Math.floor(t);},blot=.55+.75*hsh(i>>2,j>>2)*.6+.4*hsh(i,j);
    for(let c=0;c<3;c++)d[o+c]=(Math.min(255,rc[c]*blot)*f+d[o+c]*a*(1-f))/Math.max(na,1e-3);d[o+3]=na*255;
    const q=(j*W+i)*4;rm[q]=Math.max(rm[q],Math.round(f*255));}
   paint.putImageData(img,X0,Z0);}}
 rockG.putImageData(rockImg,0,0);
 for(const l of breakwalls){const [pts,flanks]=flankBand(l);
  wallStroke(paint,pts,flanks,css(0x4a443d,1));wallStroke(rockG,pts,flanks,'#fff');
  wallStroke(paint,l.pts,l.w.walk,css(0xb9b5ab,1));wallStroke(rockG,l.pts,l.w.walk,'#000');}
 for(const q of paths){wallStroke(paint,q.pts,q.w,css(0xbdb6a8,1));wallStroke(rockG,q.pts,q.w,'#000');}
 const rockTex=new THREE.CanvasTexture(rockC);rockTex.flipY=false;rockTex.generateMipmaps=true;rockTex.minFilter=THREE.LinearMipmapLinearFilter;ctx.textures.push(rockTex);
 const tex=new THREE.CanvasTexture(paintC);tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=false;tex.anisotropy=8;tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;
 ctx.textures.push(tex);
 const kindAt=(x:number,z:number):Kind=>{const X=Math.floor((x-COVER.x0)/COVER.res),Z=Math.floor((z-COVER.z0)/COVER.res);if(X<0||Z<0||X>=W||Z>=H)return 'none';return CODE_TO_KIND.get(grid[(Z*W+X)*4] as number)??'none';};
 return {tex,kindAt,paint,rockTex,breakwalls};
}

interface Plant {x:number;y:number;z:number;h:number;w:number;rot:number;tint:number}

/** Mapped bare rock built as strata (strata in coast-profiles.ts): near a strata place and reaching down to
 * the waterline (the seawall's mapped boulders behind the beach stay rubble). */
function strataOutcrop(ctx:FeatureCtx,p:number[]){
 const P=FEATURE_PROFILES[ctx.profile];if(!P.strata?.length)return false;
 const n=p.length/2;let x=0,z=0,lo=Infinity;for(let i=0;i<n;i++){x+=p[2*i];z+=p[2*i+1];lo=Math.min(lo,sampleHeight(ctx.data,p[2*i],p[2*i+1]));}x/=n;z/=n;
 return lo<=1.6&&P.strata.some(S=>{const c=geoToFrame(ctx.data.meta,S.lat,S.lon);return !!c&&Math.hypot(x-c[0],z-c[1])<S.radius;});
}

/** A polyline moved sideways by off (m; + to the side polylineSide calls 1). */
function offsetLine(pts:[number,number][],off:number){
 return pts.map(([x,z],i)=>{const [ax,az]=pts[Math.max(0,i-1)],[bx,bz]=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(bx-ax,bz-az)||1;return [x-(bz-az)/l*off,z+(bx-ax)/l*off] as [number,number];});
}

/** The real waterline along x: the first rise above the sea from the sea side (from 450 m in front
 * of the game's line), every 3 m, smoothed over ~30 m; the line where there is no open water in front. */
function realWaterline(h:(x:number,z:number)=>number,line:(x:number)=>number){
 const step=3,n=Math.ceil((COVER.x1-COVER.x0)/step)+1,raw=new Float32Array(n).fill(NaN),sm=new Float32Array(n);
 for(let i=0;i<n;i++){const x=COVER.x0+i*step;let z=line(x)-450;if(h(x,z)>=0)continue;
  for(let k=0;k<1000;k++){z+=1.2;if(h(x,z)>=0){raw[i]=z;break;}}}
 for(let i=0;i<n;i++){let t=0,c=0;for(let k=-5;k<=5;k++){const v=raw[i+k];if(v===v&&v!==undefined){t+=v;c++;}}sm[i]=c?t/c:NaN;}
 return (x:number)=>{const f=(x-COVER.x0)/step,i=Math.max(0,Math.min(n-2,Math.floor(f))),t=Math.min(Math.max(f-i,0),1),a=sm[i],b=sm[i+1];
  const v=a!==a?b:b!==b?a:a+(b-a)*t;return v===v?v:line(x);};
}

export function buildCoastFeatures(ctx:FeatureCtx){
 const group=new THREE.Group();group.name=`Location features (${ctx.style})`;
 const toonMap=ctx.style==='toon'?toonGradient():undefined;if(toonMap)ctx.textures.push(toonMap);
 const material=(opts:THREE.MeshStandardMaterialParameters,key:string)=>{
  const {roughness:_r,metalness:_m,...toonOpts}=opts;void _r;void _m;
  const m=ctx.style==='toon'?arcadeToon({...(toonOpts as THREE.MeshToonMaterialParameters),gradientMap:toonMap},key):new THREE.MeshStandardMaterial({roughness:.88,...opts});
  ctx.materials.push(m);if(m instanceof THREE.MeshStandardMaterial)addHaze(m,ctx.haze,`coast-features-${key}`);return m;
 };
 const h=(x:number,z:number)=>sampleHeight(ctx.data,x,z);
 const P=FEATURE_PROFILES[ctx.profile];
 // The shoreline the layout is placed by: the game's straight line, or the real waterline in the heights.
 const line=(x:number)=>ctx.shore[0]+ctx.shore[1]*x,shoreZ=P.waterline?realWaterline(h,line):line;
 const {tex,kindAt,paint,rockTex,breakwalls}=coverMaps(ctx);
 // (The mapped rock built as strata, which the scanned boulders keep off.)
 const strataPolys=P.strata?.length?ctx.osm.areas.filter(([p,k])=>k==='rock'&&strataOutcrop(ctx,p)).map(([p])=>p):[];
 const seawalls=breakwalls.filter(l=>l.landSide),groynes=breakwalls.filter(l=>l.w.head);
 const toon=ctx.style==='toon',ink=(m:THREE.Mesh|undefined,w:number)=>{if(toon&&m)addInk(m,w,ctx.geometries,ctx.materials);};
 // Contact shadows painted into the land-cover map under trees and buildings.
 const shadowAt:{x:number;z:number;r:number;a:number}[]=[];
 const rng=mulberry(P.seed),q=new THREE.Quaternion(),mtx=new THREE.Matrix4(),col=new THREE.Color(),Y=new THREE.Vector3(0,1,0);
 // Near plants with a level of detail (growNear below), one per strip of a species' variant.
 const lods:{ps:Plant[];imp:ImpostorPlant[];mats:Float32Array;cols:Float32Array;near:Uint8Array;in2:Float32Array;out2:Float32Array;reach:number;bounds:THREE.Sphere;
  mesh:THREE.InstancedMesh;cards:{mesh:THREE.Mesh;set(list:readonly ImpostorPlant[]):void};any:boolean;fresh:boolean}[]=[];
 const slopeAt=(x:number,z:number)=>Math.hypot(h(x+3,z)-h(x-3,z),h(x,z+3)-h(x,z-3))/6;
 // Landmarks at their mapped place; the mapped buildings they stand on are left out.
 const marks=(P.landmarks??[]).flatMap(l=>{const a=geoToFrame(ctx.data.meta,l.lat,l.lon),k=Math.PI/180,
  b=l.to?geoToFrame(ctx.data.meta,l.to[0],l.to[1]):geoToFrame(ctx.data.meta,l.lat+40*Math.cos(l.bearing*k)/111320,l.lon+40*Math.sin(l.bearing*k)/(111320*Math.cos(l.lat*k)));
  return a&&b?[{kind:l.kind,x:a[0],z:a[1],angle:Math.atan2(b[1]-a[1],b[0]-a[0]),length:l.to?Math.hypot(b[0]-a[0],b[1]-a[1]):0,frame:!!l.frame}]:[];});
 const onMark=(x:number,z:number)=>marks.some(m=>{const dx=x-m.x,dz=z-m.z,u=dx*Math.cos(m.angle)+dz*Math.sin(m.angle),v=-dx*Math.sin(m.angle)+dz*Math.cos(m.angle),f=LANDMARK_FOOTPRINT[m.kind];
  return u>f.x[0]&&u<f.x[1]&&v>f.z[0]&&v<f.z[1];});
 for(const m of marks){
  let base=Infinity,top=-Infinity;for(const [a,c] of [[-4,-4],[4,-4],[-4,4],[4,4],[0,0]]){const y=h(m.x+a,m.z+c);base=Math.min(base,y);top=Math.max(top,y);}
  const g=LANDMARKS[m.kind](material,ctx.geometries,{length:m.length,foot:base-.2,rise:top-base});
  g.position.set(m.x,base-.2,m.z);g.rotation.y=-m.angle;g.userData.frame=m.frame;g.userData.top=LANDMARK_TOP[m.kind];group.add(g);shadowAt.push({x:m.x,z:m.z,r:8,a:.4});}

 // Buildings: walls from the footprint's oriented box, hip roof (flat on big blocks).
 const pal=P.palette[ctx.style];
 const walls:{m:THREE.Matrix4;c:number}[]=[],roofs:{m:THREE.Matrix4;c:number}[]=[],flats:{m:THREE.Matrix4}[]=[],houses:HouseSpec[]=[];
 // Towers the photographs single out: the footprint holding the given point takes their storeys and paint.
 const towerAt=(P.towers??[]).flatMap(t=>{const c=geoToFrame(ctx.data.meta,t.lat,t.lon);return c?[{...t,x:c[0],z:c[1]}]:[];});
 const holds=(p:number[],x:number,z:number)=>{let inside=false;for(let i=0,n=p.length/2,j=n-1;i<n;j=i++){const xi=p[2*i],zi=p[2*i+1],xj=p[2*j],zj=p[2*j+1];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;}return inside;};
 for(const [p,osmHeight] of ctx.osm.buildings){
  const b=footprintBox(p);if(b.x<COVER.x0||b.x>COVER.x1||b.z<COVER.z0||b.z>COVER.z1||onMark(b.x,b.z))continue;
  const corners=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,c])=>h(b.x+Math.cos(b.angle)*a*b.w/2-Math.sin(b.angle)*c*b.d/2,b.z+Math.sin(b.angle)*a*b.w/2+Math.cos(b.angle)*c*b.d/2));
  const base=Math.min(...corners),top=Math.max(...corners)-base;if(base<.5)continue;
  // (A tower's height: the ground floor, a storey of 3.05 m above it for each of the rest, the parapet.)
  const tower=towerAt.find(t=>holds(p,t.x,t.z)),height=tower?3.25+(tower.storeys-1)*3.05+1.6:osmHeight;
  // (The draws as for any building, so the rest of the town keeps its looks.)
  const big=b.w*b.d>500,wh=height+top,paint=()=>{const c=pal.walls[Math.floor(rng()*pal.walls.length)];return tower?.wall??c;};
  q.setFromAxisAngle(Y,-b.angle);
  shadowAt.push({x:b.x,z:b.z,r:Math.max(b.w,b.d)*.75,a:.45});
  if(!toon&&b.w*b.d<P.houses.maxArea){const inland=b.z-shoreZ(b.x),drawn=P.houses.height(rng,inland,osmHeight+top),hh=tower?wh:drawn;
   houses.push({x:b.x,z:b.z,base,w:b.w,d:b.d,h:hh,angle:b.angle,wall:paint(),roof:pal.roofs[Math.floor(rng()*pal.roofs.length)],lanai:P.houses.lanai(inland,hh),crown:tower?.crown});continue;}
  walls.push({m:new THREE.Matrix4().compose(new THREE.Vector3(b.x,base-.4,b.z),q,new THREE.Vector3(b.w,wh+.4,b.d)),c:paint()});
  if(big)flats.push({m:new THREE.Matrix4().compose(new THREE.Vector3(b.x,base+wh,b.z),q,new THREE.Vector3(b.w*1.02,.4,b.d*1.02))});
  else roofs.push({m:new THREE.Matrix4().compose(new THREE.Vector3(b.x,base+wh,b.z),q,new THREE.Vector3(b.w*1.12,Math.min(b.w,b.d)*.32,b.d*1.12)),c:pal.roofs[Math.floor(rng()*pal.roofs.length)]});
 }
 const box=new THREE.BoxGeometry(1,1,1).translate(0,.5,0);ctx.geometries.push(box);
 const roofG=new THREE.ConeGeometry(Math.SQRT1_2,1,4,1).rotateY(Math.PI/4).translate(0,.5,0);ctx.geometries.push(roofG);
const inst=(g:THREE.BufferGeometry,m:THREE.Material,list:{m:THREE.Matrix4;c?:number}[],name:string)=>{
  if(!list.length)return undefined;const mesh=new THREE.InstancedMesh(g,m,list.length);mesh.name=name;mesh.frustumCulled=false;
  list.forEach((e,i)=>{mesh.setMatrixAt(i,e.m);if(e.c!==undefined)mesh.setColorAt(i,col.setHex(e.c));});group.add(mesh);return mesh;
 };
 const wallMat=material({color:0xffffff},'walls-'+ctx.profile);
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
  // Each house takes one of the location's styles (by its height, and a stable draw per house).
  const by=P.houses.styles.map(()=>[] as HouseSpec[]);houses.forEach((hs,i)=>by[P.houses.pick(hs.h,(i*.6180339887)%1)].push(hs));
  for(const [list,style] of P.houses.styles.map((st,k)=>[by[k],st] as const)){if(!list.length)continue;const hg=buildHouses(list,ctx.tex,style,ctx.geometries,ctx.materials);hg.traverse(o=>{if(o instanceof THREE.Mesh)addHaze(o.material as THREE.MeshStandardMaterial,ctx.haze,'house-'+o.name);});group.add(hg);}
 }
 // (Dry land, as the houses: no spray reaches them, and the beach cameras keep clear of them, scenery-clearance.ts.)
 const dry=(m:THREE.InstancedMesh|undefined)=>{if(m)m.userData.dryLand=true;return m;};
 ink(dry(inst(box,wallMat,walls,'Buildings (OSM footprints)')),.012);
 ink(dry(inst(roofG,material({color:0xffffff},'roofs'),roofs,'Roofs')),.03);
 ink(dry(inst(box,material({color:pal.flatRoof},'flat-roofs'),flats.map(f=>({m:f.m})),'Flat roofs')),.02);


 // Strata (Snapper Rocks): beds of greywacke stood on edge and weathered into broad, blocky ridges that run
 // out from the sand into the sea along the beds' strike, crowding into whole outcrops where the beds are
 // thick, with sand and rock pools in the gaps (the drone shots: ridges 3-12 m across and 1-3 m high,
 // chunky, never fins). Each mapped outcrop near a strata place is a height field on a grid along the strike
 // (its own long axis, or the outcrops' common strike where it is compact): bed by bed across it, the top
 // tilted like the beds and broken by joints into blocks of their own height, rough at every scale,
 // falling in steep faces to the sand; lower and awash out in the water, sand on the dry beach above.
 // Flat-shaded: a rock scan's grain over dark weathered grey-brown, darker and wet toward the water.
 if(!toon&&P.strata?.length){const sr=mulberry(P.seed+97),polys:{p:number[];ang:number;elong:boolean;len:number}[]=[];
  for(const S of P.strata){const c=geoToFrame(ctx.data.meta,S.lat,S.lon);if(!c)continue;
   for(const [p,k] of ctx.osm.areas){if(k!=='rock')continue;const n=p.length/2;let cx=0,cz=0;for(let i=0;i<n;i++){cx+=p[2*i];cz+=p[2*i+1];}cx/=n;cz/=n;
    if(Math.hypot(cx-c[0],cz-c[1])>S.radius||!strataOutcrop(ctx,p))continue;
    let sxx=0,sxz=0,szz=0;for(let i=0;i<n;i++){const dx=p[2*i]-cx,dz=p[2*i+1]-cz;sxx+=dx*dx;sxz+=dx*dz;szz+=dz*dz;}
    const ang=.5*Math.atan2(2*sxz,sxx-szz),ax=Math.cos(ang),az=Math.sin(ang);let lo=1e9,hi=-1e9,wl=1e9,wh=-1e9;
    for(let i=0;i<n;i++){const dx=p[2*i]-cx,dz=p[2*i+1]-cz,u=dx*ax+dz*az,v=-dx*az+dz*ax;lo=Math.min(lo,u);hi=Math.max(hi,u);wl=Math.min(wl,v);wh=Math.max(wh,v);}
    polys.push({p,ang,elong:hi-lo>2.2*(wh-wl),len:hi-lo});}}
  let c2=0,s2=0;for(const q of polys)if(q.elong){c2+=Math.cos(2*q.ang)*q.len;s2+=Math.sin(2*q.ang)*q.len;}
  const strike=c2||s2?.5*Math.atan2(s2,c2):0,pos:number[]=[],cols:number[]=[],index:number[]=[];
  const tones=[0x52483d,0x483f36,0x5a4e42,0x413a33,0x62574a],tone=new THREE.Color(),cc=new THREE.Color();
  const hash=(a:number,b:number)=>{const t=Math.sin(a*127.1+b*311.7)*43758.5453;return t-Math.floor(t);};
  const noise=(x:number,y:number)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);
   return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b-.5;};
  const ss=THREE.MathUtils.smoothstep,S=.55;
  // The takeoff sits right beside the rocks, as surfers take off there, and the way to it and the ride from
  // it are clear (the outline of Snapper Rocks takes in the shelf the wave breaks over). In the takeoff's
  // own frame (along the line and shoreward of the game's takeoff): the surfer paddles in on a straight line
  // from 32 m up the line and 27 m out (the peak entry's start) to the takeoff, and no rock comes within
  // 2-3.5 m of that line's inshore side. From 4 m up the line of the takeoff (LANE) down the line, no rock
  // from the takeoff zone in to the shore and on up the beach: the drop carries the surfer 11-22 m down
  // the line, then a stall for the barrel goes straight in. The point's rock stands up the line of that
  // lane, right beside the takeoff.
  const TK=ctx.takeoff??{du:0,dw:0},F=ctx.data.meta.frame,pk=F?.lat0!==undefined&&F.lon0!==undefined?geoToFrame(ctx.data.meta,F.lat0,F.lon0):undefined;
  const ct=Math.cos((F?.th??0)-(TK.turn??0)),st=Math.sin((F?.th??0)-(TK.turn??0)),LANE=4,tk=pk?[pk[0]+TK.du*ct-TK.dw*st,pk[1]+TK.du*st+TK.dw*ct] as const:undefined;
  const toTakeoff=(x:number,z:number)=>{const rx=x-tk![0],rz=z-tk![1];return [rx*ct+rz*st,-rx*st+rz*ct] as const;};
  const clearAt=(x:number,z:number,g:number)=>{if(!tk)return 0;const [du,dw]=toTakeoff(x,z);
   // (Down the line of the lane the clear water runs on up the beach: a ride carried straight in lands on sand.)
   const wet=1-ss(g,.4,.9),beach=1-ss(g,2.6,3.4),side=(du+32)*-.667+(dw+26.7)*.745; // (+: the line's inshore, up-line side, in m)
   return Math.max(ss(du,-48,-40)*(1-ss(side,2,3.5))*wet,ss(du,-LANE-.5,-LANE+1.5)*ss(dw,-45,-30)*beach);};
  let pointBuilt=false;
  for(const q of polys){const a=q.elong?q.ang:strike,dx=Math.cos(a),dz=Math.sin(a),n=q.p.length/2,U:number[]=[],V:number[]=[];
   let ulo=1e9,uhi=-1e9,vlo=1e9,vhi=-1e9;
   for(let i=0;i<n;i++){const x=q.p[2*i],z=q.p[2*i+1],u=x*dx+z*dz,v=-x*dz+z*dx;U.push(u);V.push(v);ulo=Math.min(ulo,u);uhi=Math.max(uhi,u);vlo=Math.min(vlo,v);vhi=Math.max(vhi,v);}
   // (Signed distance to the outline in the strike frame: + inside.)
   const edge=(u:number,v:number)=>{let inside=false,d=1e9;for(let i=0,j=n-1;i<n;j=i++){const ui=U[i],vi=V[i],eu=U[j]-ui,ev=V[j]-vi;
     if((vi>v)!==(V[j]>v)&&u<eu*(v-vi)/ev+ui)inside=!inside;
     const t=Math.max(0,Math.min(1,((u-ui)*eu+(v-vi)*ev)/(eu*eu+ev*ev||1)));d=Math.min(d,Math.hypot(u-ui-t*eu,v-vi-t*ev));}
    return inside?d:-d;};
   // The beds across the outcrop, wide and narrow, crevices and sandy gaps between them (tighter in a big one).
   // Each wanders a little along its length, swells and narrows, rises in humps and dips; where two touch
   // they merge into one mass.
   const beds:{c:number;hw:number;H:number;dip:number;J:number;jp:number;jt:number;wa:number;tone:number;k:number}[]=[],crowd=vhi-vlo>40?.5:1;
   for(let v=vlo-1+sr()*2;v<vhi+1;){const hw=1.2+5*Math.pow(sr(),1.8),c=v+hw;
    beds.push({c,hw,H:Math.min(3.4,.8+.38*hw+sr()*.9),dip:(sr()<.5?-1:1)*(.1+sr()*.3),J:2.8+sr()*3.4,jp:sr()*9,jt:(sr()-.5)*.7,wa:1+sr()*2.4,tone:tones[sr()*tones.length|0],k:sr()*97});
    v=c+hw+(sr()<.3?.15:.5+9*sr()*sr())*crowd;}
   const nu=Math.ceil((uhi-ulo+6)/S)+1,nv=Math.ceil((vhi-vlo+6)/S)+1,o=pos.length/3,rock=new Float32Array(nu*nv);
   // (The point's own rock, below, comes with the outcrop whose grid takes in the peak.)
   const point=!!tk&&!pointBuilt&&(()=>{const u=tk[0]*dx+tk[1]*dz,v=-tk[0]*dz+tk[1]*dx;return u>ulo-1&&u<uhi+1&&v>vlo-1&&v<vhi+1;})();if(point)pointBuilt=true;
   for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
    // (The grid's points nudged about, so its rows never show.)
    const u=ulo-3+(i+(hash(i+.31,j+q.len)-.5)*.4)*S,v=vlo-3+(j+(hash(j+.73,i+q.len)-.5)*.4)*S,x=u*dx-v*dz,z=u*dz+v*dx,g=h(x,z);
    let k=0,f=0,notch=1,tn=tones[1],e=NaN;
    for(const B of beds){if(Math.abs(v-B.c)>B.hw*1.3+B.wa*.5+.8)continue;
     const hw=B.hw*(.7+.6*(noise(u*.07+B.k*1.3,5.1)+.5)),dv=v-B.c-B.wa*noise(u*.045+B.k,B.k*.37)-.5*noise(u*.14,B.k+3.1);if(Math.abs(dv)>=hw)continue;
     // A steep, ragged face down each side; the ends eased into the sand where the outline ends.
     if(e!==e)e=edge(u,v);
     const p=dv/hw+.12*noise(u*.9,v*.9+B.k),side=Math.max(0,Math.min(1,(1-Math.abs(p))*hw/1.1)),fb=side*side*(3-2*side)*ss(e,-1.4-1.6*(noise(u*.2+B.k,B.k)+.5),1.4);
     if(fb<=0)continue;
     // Joints across the bed, a little oblique and irregular: blocks of their own height, a notch at each.
     const jj=(u+2.5*noise(u*.1+B.k,1.7)+v*B.jt+B.jp)/B.J,bi=Math.floor(jj),bf=jj-bi,blk=.8+.3*hash(bi,B.k),hump=.65+.7*(noise(u*.06+B.k,3.3)+.5);
     const nb=1-.22*Math.max(0,1-Math.min(bf,1-bf)*B.J/.4)*(.4+.6*hash(bi+.5,B.k));
     const rough=.5*noise(u*.45+B.k,v*.45)+.28*noise(u*1.1,v*1.1+B.k)+.12*noise(u*2.6+B.k,v*2.6),bedding=-.05*Math.abs(Math.sin(v*8.5+B.k));
     // (Lower out in the water, its top still breaking the surface; up to the path behind.)
     const kb=Math.max(0,(B.H*hump*blk*nb*(1+B.dip*p)+rough+bedding)*fb*(g<0?Math.max(.8,1+g*.08):1)*(1-ss(g,3.6,4.6)));
     if(kb>k){k=kb;f=fb;notch=nb;tn=B.tone;}}
    // The point itself: a mass of rock right beside the takeoff, up the line of the lane, the wave breaking along its edge.
    if(point){const [du,dw]=toTakeoff(x,z),n1=2.5*noise(dw*.12,7.7),n2=4*noise(du*.11,3.9),
      a=ss(-du,LANE,LANE+1.5)*(1-ss(-du,LANE+14+n2,LANE+20+n2))*ss(dw,-14-n2,-9-n2)*(1-ss(dw,10+n1*2,16+n1*2));
     if(a>0){const kp=a*(2.1+.7*noise(du*.3+5,dw*.3)+.4*noise(du*.9,dw*.9+2))*(1-ss(g,1.2,2));if(kp>k){k=kp;f=a;notch=1;tn=tones[3];}}}
    if(k>0)k*=1-clearAt(x,z,g);
    rock[j*nu+i]=k;
    const y=g+(Math.max(g,-.5)-g)*ss(k,0,.4)+k-.3;pos.push(x,y,z);
    // Weathered paler on the dry tops, darker down the faces and in the joints, dark and wet toward the water.
    tone.setHex(tn);const wet=1-ss(y,.15,1.3);
    cc.copy(tone).multiplyScalar((.6+.4*f)*(.78+.22*notch)*(1-.45*wet)*(.86+.28*hash(i*.37,j*.91)));cols.push(cc.r,cc.g,cc.b);}
   for(let j=0;j+1<nv;j++)for(let i=0;i+1<nu;i++){const A=j*nu+i;if(Math.max(rock[A],rock[A+1],rock[A+nu],rock[A+nu+1])<=.02)continue;
    index.push(o+A,o+A+nu,o+A+1,o+A+1,o+A+nu,o+A+nu+1);}}
  if(index.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));g.setIndex(index);g.computeVertexNormals();ctx.geometries.push(g);
   const m=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.88});ctx.materials.push(m);
   const grain=ctx.tex?.('seaside_rock');
   addHaze(m,ctx.haze,'coast-strata-v4',grain?shader=>{shader.uniforms.tGrain={value:grain};
    shader.vertexShader='varying vec3 stP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstP=position;');
    shader.fragmentShader='uniform sampler2D tGrain;varying vec3 stP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     { // the scan's grain across the faces (by height and along), against its own average
      vec3 gA=texture2D(tGrain,vec2(stP.x+stP.z,stP.y*1.6)/3.).rgb,gB=texture2D(tGrain,stP.xz/2.2).rgb;
      float gl=dot(mix(gA,gB,.35),vec3(.333))/max(dot(textureLod(tGrain,stP.xz/3.,9.).rgb,vec3(.333)),.03);diffuseColor.rgb*=clamp(.55+.5*gl*gl,.4,1.6);}`)
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     { // the scan's relief: pits, grain and the bedding's fine steps catch the light
      float hb=dot(texture2D(tGrain,stP.xz/1.3).rgb,vec3(.333))*.05+dot(texture2D(tGrain,vec2(stP.x+stP.z,stP.y*1.6)/2.).rgb,vec3(.333))*.04;
      vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
      vec3 nb=abs(det)*normal-sign(det)*(dFdx(hb)*r1+dFdy(hb)*r2);if(dot(nb,nb)>1e-20)normal=normalize(nb);}`);}:undefined);
   const mesh=new THREE.Mesh(g,m);mesh.name='Rock strata';group.add(mesh);}}
 // A clump (a rule's fourth number): that many bunched within a couple of metres, the middle ones tallest, as one
 // bulky plant (Angourie's pandanus, the user: "put 8-10 all bunched together to make it look like one bulky
 // pandanus"); on a random stream of its own, by place, so the planting round it stays as it was.
 const clumpOf=(sp:Species,x:number,z:number,h0:number,w:number,n:number,rot:number,tint:number):Plant[]=>{if(n<=1)return [{x,y:h(x,z)-.3,z,h:h0,w,rot,tint}];
  const cr=mulberry((Math.round(x*7)*73856093^Math.round(z*7)*19349663)|0),R=.7+.35*Math.sqrt(n),out:Plant[]=[];
  for(let k=0;k<n;k++){const a=cr()*Math.PI*2,d=R*Math.sqrt(cr()),px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;
   out.push({x:px,y:h(px,pz)-.3,z:pz,h:h0*(1.05-.45*d/R)*(.85+.3*cr()),w,rot:a+(cr()-.5),tint:cr()});}
  return out;};
 // Planting on a jittered grid over the cover map (a zone of its own planting by its rule).
 const zones=(P.zones??[]).map(o=>({plant:o.plant,p:o.outline.flatMap(([la,lo])=>geoToFrame(ctx.data.meta,la,lo)??[])}));
 const plants=new Map<Species,Plant[]>();
 // Near zone only (card trees are seen up close); the hills behind are the
 // terrain canopy and cheap crowns.
 const spacing=P.spacing;
 const [gx0,gx1]=P.gridX??[-1000,1800];
 for(let z=COVER.z0;z<COVER.z1;z+=spacing)for(let x=gx0;x<gx1;x+=spacing){
  const px=x+(rng()-.5)*spacing,pz=z+(rng()-.5)*spacing,inland=pz-shoreZ(px);if(inland<-300||inland>650)continue;const y=h(px,pz);
  // Open ground only (never on the beach, roads or buildings, nor the open sand below the strand).
  const kind=kindAt(px,pz);if(['beach','sand','road','rail','paved','building','water','rock'].includes(kind)||y<.8||y<(P.lowPlant?.includes(kind)?1.2:ctx.sandTop+.5))continue;
  // (The cover map's antialiased rim round mapped sand reads as other kinds, mostly none: bush. On Angourie's raised
  // neck it lined every sand track with trees. Only a mapped patch's own planting there.)
  if(kind!=='grass'&&[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>{const k=kindAt(px+a*COVER.res,pz+b*COVER.res);return k==='sand'||k==='beach';}))continue;
  if(onMark(px,pz)||marks.some(m=>Math.hypot(px-m.x,pz-m.z)<LANDMARK_CLEAR[m.kind]))continue; // (the landmark stands clear)
  const zone=zones.find(o=>holds(o.p,px,pz)),rule=(zone?.plant??P.plant)(kind,y,slopeAt(px,pz),rng,inland,ctx.sandTop);if(!rule)continue;
  const [sp,h0,width,clump]=rule,C=P.heightCap,height=C&&px>C.area.x[0]&&px<C.area.x[1]&&pz>C.area.z[0]&&pz<C.area.z[1]?Math.min(h0,C.max*(.75+rng()*.25)):h0;if(sp!=='mound')shadowAt.push({x:px,z:pz,r:height*(sp==='palm'?.35:sp==='shrub'?.5*width:.45*width)*(clump?1.6:1),a:sp==='palm'?.25:.4});
  const rot=rng()*Math.PI*2,tint=rng();(plants.get(sp)??plants.set(sp,[]).get(sp)!).push(...(clump?clumpOf(sp,px,pz,height,width,clump,rot,tint):[{x:px,y:y-.3,z:pz,h:height,w:width,rot,tint}]));
 }
 // The strand along the top of the sand (Pipeline's naupaka hedge, Teahupoo's hibiscus and
 // hala, J-Bay's dune fynbos, Snapper's spinifex): found by walking inland to the berm.
 if(P.strand){const hr=mulberry(P.seed+404),st=P.strand,add=(sp:Species,p:Plant)=>(plants.get(sp)??plants.set(sp,[]).get(sp)!).push(p);
  for(let x=st.x[0];x<st.x[1];x+=st.step){let z=shoreZ(x)+10;for(let k=0;k<60&&h(x,z)<ctx.sandTop+.35;k++)z+=1.5;
   if(st.edge)for(let k=0;k<60&&(kindAt(x,z)==='beach'||kindAt(x,z)==='sand');k++)z+=1.5; // (on to where the bush begins)
   const y=h(x,z);if(y<ctx.sandTop||kindAt(x,z)==='building'||st.kinds&&!st.kinds.includes(kindAt(x,z)))continue;
   for(const sp of st.plants(hr)){const px=x+(hr()-.5)*st.step*.6,pz=z+sp.back;if(kindAt(px,pz)==='building'||kindAt(px,pz)==='road'||marks.some(m=>Math.hypot(px-m.x,pz-m.z)<34))continue;
    // (From the grass line on: nothing on the sand, beside it, or on bare ground below the top of the sand.)
    if(st.edge&&(h(px,pz)<ctx.sandTop+.3||[[0,0],[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>{const k=kindAt(px+a*COVER.res*1.5,pz+b*COVER.res*1.5);return k==='beach'||k==='sand';})))continue;
    const C=P.heightCap,capped=C&&px>C.area.x[0]&&px<C.area.x[1]&&pz>C.area.z[0]&&pz<C.area.z[1]?Math.min(sp.h,C.max):sp.h;
    const rot=hr()*6.28,tint=hr();if(sp.clump)for(const c of clumpOf(sp.sp,px,pz,capped,sp.w,sp.clump,rot,tint))add(sp.sp,c);else add(sp.sp,{x:px,y:h(px,pz)-.2,z:pz,h:capped,w:sp.w,rot,tint});}
  }}
 for(let i=0;i<ctx.osm.trees.length;i+=2){const x=ctx.osm.trees[i],z=ctx.osm.trees[i+1],y=h(x,z);if(y<.8||marks.some(m=>Math.hypot(x-m.x,z-m.z)<34))continue;const sp=P.mappedTree,C=P.heightCap;
  const th=9+rng()*6,capped=C&&x>C.area.x[0]&&x<C.area.x[1]&&z>C.area.z[0]&&z<C.area.z[1]?Math.min(th,C.max):th;
  (plants.get(sp)??plants.set(sp,[]).get(sp)!).push({x,y:y-.3,z,h:capped,w:1.3,rot:rng()*6.28,tint:rng()});}
 // Trees placed one by one (P.placed), on their own random stream so the planting above stays as it was.
 {const pr=mulberry(P.seed+505);for(const t of P.placed??[]){const c=geoToFrame(ctx.data.meta,t.at[0],t.at[1]);if(!c)continue;const y=h(c[0],c[1]);if(y<.8)continue;
  (plants.get(t.sp)??plants.set(t.sp,[]).get(t.sp)!).push(...clumpOf(t.sp,c[0],c[1],t.h,t.sp==='pandanus'?1.1:1.3,t.clump??1,pr()*6.28,pr()));}}
 // Wind-pruned crowns all swept the one way (P.windswept): the model's lean (+x) turned toward the bearing.
 if(P.windswept){const W=P.windswept,f=ctx.data.meta.frame,b=W.bearing*Math.PI/180;
  const a=f?.lat0!==undefined&&f.lon0!==undefined?[geoToFrame(ctx.data.meta,f.lat0,f.lon0),geoToFrame(ctx.data.meta,f.lat0+Math.cos(b)*1e-4,f.lon0+Math.sin(b)*1e-4/Math.cos(f.lat0*Math.PI/180))]:[];
  if(a[0]&&a[1]){const lee=Math.atan2(-(a[1][1]-a[0][1]),a[1][0]-a[0][0]);for(const p of plants.get(W.species)??[])p.rot=lee+(p.rot/(Math.PI*2)-.5)*2*W.spread;}}
 const palette=P.toon;
 if(ctx.style==='real'){
  // Realistic: card foliage (textured leaf clusters), three variants per species.
  const atlas=foliageAtlas();ctx.textures.push(atlas);
  const fmats=new Map<Species,THREE.MeshStandardMaterial>();
  const fmatFor=(sp:Species,g:THREE.BufferGeometry)=>{let m=fmats.get(sp);if(!m){m=foliageMaterial(atlas) as THREE.MeshStandardMaterial;m.userData.foliage=foliageFromBounds(g,{density:sp==='palm'?2.:sp==='ironwood'||sp==='pine'?1.6:2.6,trans:.3,gloss:.45,crownBottom:sp==='palm'?.7:sp==='pine'?.15:.3});ctx.materials.push(m);addHaze(m,ctx.haze,'coast-features-foliage-'+sp);fmats.set(sp,m);}return m;};
  const tints=(sp:Species)=>P.tints[sp]??[0x6a7a58];
  const geomFor=(sp:Species,v:number)=>sp==='palm'||sp==='pandanus'?cardPalm(11+v*7):cardTree(sp==='broadleaf'?P.cards.broadleaf:sp==='sycamore'?'sycamore':sp==='ironwood'?P.cards.ironwood??'ironwood':sp==='mound'?'naupaka':sp==='pine'?'norfolk':P.cards.shrub,3+v*5);
  // Near the beach (where trees are seen up close) grow real ez-tree models;
  // further back the leaf-card trees carry the canopy.
  const ezOf:Partial<Record<Species,EzSpecies>>=P.ez;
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
  const kModel=(s:GrownSpecies,v:number)=>{const key=s+v;let m=kCache.get(key);if(!m){m=growPlant(s,grownSeed(s,v),1);kCache.set(key,m);ctx.geometries.push(m.geometry);}return m;};
  const kVariants=(sp:Species)=>sp==='mound'||sp==='palm'||sp==='pandanus'?3:2;
  // Level of detail: within reach of the camera a near plant is its grown 3D model, beyond it the
  // impostor of the same plant (same seed and shape: coast-impostors.ts). The reach is where the
  // card's texels still match the screen's pixels (about ten plant heights), and a plant comes in
  // closer than it goes out, so one at the edge doesn't flicker. The full 3D set still casts the
  // baked shadows (shadowOnly). Dune grass, small and only by the ride, stays 3D.
  const growNear=(s:GrownSpecies,list:Plant[],variants:number,wideOf=(p:Plant)=>.85+.3*((p.tint*5)%1))=>{
   if(!grown||!list.length)return;
   for(let v=0;v<variants;v++){const sub=list.filter((_,i)=>i%variants===v);if(!sub.length)continue;
    const m=kModel(s,v),mat=kmatFor(s,m),cards=s!=='grass'?ctx.impostors:undefined;
    const mats=new Float32Array(sub.length*16),cols=new Float32Array(sub.length*3);
    sub.forEach((p,i)=>{q.setFromAxisAngle(Y,p.rot);const w=wideOf(p);mtx.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.h*w,p.h,p.h*w)).toArray(mats,i*16);
     plantTint(p.tint*2-1,col);if(s==='palm')col.setRGB(col.r*.82,col.g*.88,col.b*.74);col.toArray(cols,i*3);});
    const mesh=new THREE.InstancedMesh(m.geometry,mat,sub.length);mesh.name=`Plants (grown ${s})`;mesh.frustumCulled=false;mesh.userData.dryLand=true;
    mesh.instanceMatrix.array.set(mats);mesh.instanceColor=new THREE.InstancedBufferAttribute(cols.slice(),3);group.add(mesh);
    if(!cards)continue;
    mesh.name=`Plants (grown ${s}, shadow caster)`;mesh.visible=false;mesh.userData.shadowOnly=true;
    const k=cards.kind(s,v,s==='palm'?160:128);
    for(const ids of strips(sub.map(p=>p.x))){
     const n=ids.length,ps=ids.map(i=>sub[i]),imp=ps.map(p=>({x:p.x,y:p.y,z:p.z,h:p.h,w:wideOf(p),rot:p.rot,tint:p.tint}));
     const bounds=plantsSphere(imp.map(p=>({...p,h:p.h*Math.max(1,p.w)})));
     const near=new THREE.InstancedMesh(m.geometry,mat,n);near.name=`Plants (grown ${s})`;near.count=0;near.visible=false;near.boundingSphere=bounds;
     near.userData.untiled=true;near.userData.noCoastShadow=true;near.userData.dryLand=true;near.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
     near.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage);
     const far=cards.dynamic(k,n,`Plants (impostor ${s} ${v})`,bounds);far.mesh.userData.noCoastShadow=true;far.mesh.userData.dryLand=true;far.set(imp);
     // (A palm's fronds are fine lines a card loses soonest, so palms stay 3D further off.)
     const out=imp.map(p=>s==='palm'?THREE.MathUtils.clamp(14*p.h,60,260):THREE.MathUtils.clamp(10*p.h*Math.max(1,p.w),30,180));
     lods.push({ps,imp,mats:Float32Array.from(ids.flatMap(i=>Array.from(mats.subarray(i*16,i*16+16)))),cols:Float32Array.from(ids.flatMap(i=>Array.from(cols.subarray(i*3,i*3+3)))),
      near:new Uint8Array(n),in2:Float32Array.from(out,r=>(r*.85)**2),out2:Float32Array.from(out,r=>r*r),reach:Math.max(...out),bounds,mesh:near,cards:far,any:false,fresh:true});
     group.add(near,far.mesh);
    }
   }
  };
  // Near the beach, the species the growers draw (palms, naupaka, hala, broadleaf trees, dune grass),
  // and past them the ez-tree models. The near field has a triangle budget: a tropical beach is
  // planted densely and a grown palm is ~10k triangles, so the plants are grown in order of their
  // distance from the ride's stretch of beach, and those past the budget join the impostors and
  // cards further off.
  const NEAR_TRIS=5.5e6,tris=(g:THREE.BufferGeometry)=>(g.index?g.index.count:g.attributes.position.count)/3;
  const reach=(p:Plant)=>Math.hypot(Math.max(0,Math.abs(p.x-150)-300),Math.max(0,p.z-shoreZ(p.x))+120);
  const cands:{p:Plant;sp:Species;ez:boolean;d:number}[]=[],gone=new Set<Plant>();
  for(const [sp,all] of plants){
   const gs=P.grown[sp],es=ezOf[sp];if(!gs&&!es)continue;
   // Strand plants are many and small: grown only along the ride's stretch of beach (further along, ez-tree naupaka).
   const small=sp==='mound'||sp==='grass',nearK=(p:Plant)=>!!gs&&(small?p.x>-150&&p.x<450&&p.z-shoreZ(p.x)<110:near(p));
   for(const p of all){
    if(nearK(p)){if(grown)cands.push({p,sp,ez:false,d:reach(p)});else gone.add(p);} // (no growers outside the browser)
    else if(es&&near(p))cands.push({p,sp,ez:true,d:reach(p)});}
  }
  const costs=new Map<string,number>(),cost=(sp:Species,isEz:boolean)=>{const key=sp+isEz;let c=costs.get(key);if(c===undefined){c=0;
   if(isEz)for(let v=0;v<2;v++){const m=ez(ezOf[sp]!,v);c+=(tris(m.branches)+tris(m.leaves))/2;}
   else{const n=kVariants(sp);for(let v=0;v<n;v++)c+=tris(kModel(P.grown[sp]!,v).geometry)/n;}
   costs.set(key,c);}return c;};
  const taken=new Map<Plant,boolean>();let used=0; // (true: an ez-tree model)
  for(const c of cands.sort((a,b)=>a.d-b.d)){used+=cost(c.sp,c.ez);if(used>NEAR_TRIS)break;taken.set(c.p,c.ez);}
  for(const [sp,all] of plants){
   const gs=P.grown[sp],es=ezOf[sp];if(!gs&&!es)continue;
   if(gs){const near=all.filter(p=>taken.get(p)===false),share=sp==='pandanus'?P.maturePandanus??0:0,old=(p:Plant)=>(p.tint*13)%1<share;
    growNear(gs,share?near.filter(p=>!old(p)):near,kVariants(sp),sp==='mound'||sp==='grass'?(p=>p.w*.55):undefined);
    // (Old pandanus, P.maturePandanus: their own grown form, picked by a stable share of the plants.)
    if(share)growNear('oldPandanus',near.filter(old),2);}
   const nearList=all.filter(p=>taken.get(p)===true);plants.set(sp,all.filter(p=>!taken.has(p)&&!gone.has(p)));
   if(!es)continue;
   for(let v=0;v<2;v++){
    const sub=nearList.filter((_,i)=>i%2===v);if(!sub.length)continue;const model=ez(es,v);
    for(const [g,m,label] of [[model.branches,model.bark,'bark'],[model.leaves,model.leaf,'leaves']] as const){
     const mesh=new THREE.InstancedMesh(g,m,sub.length);mesh.name=`Trees (ez-tree ${es} ${label})`;mesh.frustumCulled=false;mesh.userData.dryLand=true;
     sub.forEach((p,i)=>{q.setFromAxisAngle(Y,p.rot);const wide=.85+.3*((p.tint*5)%1);mtx.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.h*wide,p.h,p.h*wide));mesh.setMatrixAt(i,mtx);
      // The scan's own leaf colour, shifted per tree as Kelingking's plants are (the card tints are for the pale card atlas).
      if(label==='leaves')mesh.setColorAt(i,plantTint(p.tint*2-1,col).multiplyScalar(es==='ironwood'?.92:.95));});
     group.add(mesh);
    }
   }
  }
  // Further off: impostors of the grown plants (coast-impostors.ts); leaf cards only for the
  // species without a grown form (ironwood, the Lowers sage scrub).
  const impOf:Partial<Record<Species,[GrownSpecies,number]>>=ctx.impostors?P.impostor:{};
  for(const [sp,[gs,n]] of Object.entries(impOf) as [Species,[GrownSpecies,number]][]){const list=plants.get(sp);if(!list?.length)continue;plants.delete(sp);
   for(let v=0;v<n;v++){const sub=list.filter((_,i)=>i%n===v);if(!sub.length)continue;
    const k=ctx.impostors!.kind(gs,v,gs==='palm'?160:128);
    group.add(ctx.impostors!.mesh(k,sub.map(p=>({x:p.x,y:p.y,z:p.z,h:p.h,w:sp==='mound'||sp==='shrub'?p.w*.55:1,rot:p.rot,tint:p.tint})),`Plants (impostor ${gs} ${v})`));}}
  for(const [sp,list] of plants)for(let v=0;v<3;v++){
   if(sp==='grass')break; // dune grass is only grown near; far off it is the terrain's paint
   const sub=list.filter((_,i)=>i%3===v);if(!sub.length)continue;
   const g=geomFor(sp,v);ctx.geometries.push(g);
   const mesh=new THREE.InstancedMesh(g,fmatFor(sp,g),sub.length);mesh.name=`Plants: ${sp} ${v}`;mesh.frustumCulled=false;mesh.userData.dryLand=true;const cols=tints(sp);
   sub.forEach((p,i)=>{q.setFromAxisAngle(Y,p.rot);const wide=sp==='palm'||sp==='ironwood'?1:sp==='shrub'||sp==='mound'?p.w*.6:p.w*.75;
    mtx.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.h*wide,p.h,p.h*wide));mesh.setMatrixAt(i,mtx);
    mesh.setColorAt(i,col.setHex(cols[Math.floor(p.tint*cols.length)%cols.length]).multiplyScalar(.88+.24*((p.tint*7)%1)));});
   group.add(mesh);
  }
 }else{
  // Arcade: chunky blob trees, fat palms, ink outlines.
  const shape:Record<Species,()=>THREE.BufferGeometry>={palm:toonPalm,ironwood:()=>toonTree('plume'),broadleaf:()=>toonTree(P.cards.broadleaf==='monkeypod'?'umbrella':'round'),
   sycamore:()=>toonTree('round'),shrub:()=>toonTree('bush'),mound:()=>toonTree('mound'),pandanus:()=>toonTree('plume'),pine:()=>toonTree('tall'),grass:()=>toonTree('mound')};
  for(const [sp,list] of plants){
   const g=shape[sp]();ctx.geometries.push(g);
   const mat=material({vertexColors:true},'toon-plants-'+sp);
   const mesh=new THREE.InstancedMesh(g,mat,list.length);mesh.name=`Plants: ${sp}`;mesh.frustumCulled=false;mesh.userData.dryLand=true;const cols=palette[sp]??[0x46d850];
   list.forEach((p,i)=>{q.setFromAxisAngle(Y,p.rot);const wide=sp==='palm'||sp==='ironwood'?1:sp==='shrub'||sp==='mound'?p.w*.7:p.w*.8,hh=sp==='shrub'||sp==='mound'?p.h*1.2:p.h;
    mtx.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(hh*wide,hh,hh*wide));mesh.setMatrixAt(i,mtx);
    mesh.setColorAt(i,col.setHex(cols[Math.floor(p.tint*cols.length)%cols.length]).multiplyScalar(.92+.16*((p.tint*7)%1)));});
   group.add(mesh);ink(mesh,sp==='palm'?.006:.012);
  }
 }

 // Rounded cobbles along the point (the terrain carries the dense bed; these give it relief),
 // and a few washed-up kelp clumps at the waterline (Lowers).
 if(P.cobbles){
  const rocks:{m:THREE.Matrix4;c:number}[]=[],rr=mulberry(77),top=ctx.sandTop+1.1;
  const tones=toon?[0xc8b8a8,0xb0a8c0,0xd8c8b0]:[0x8a847a,0x6e6a66,0x9a948a,0xb0a898,0x7c7a76,0x5e5a56,0xa8a296,0x94806a,0xc4bcae];
  for(let x=-250;x<750;x+=.5)for(let k=0;k<3;k++){
   const z=shoreZ(x)-6+rr()*46,y=h(x,z);if(y< -.5||y>top||rr()<.45)continue;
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
   const clumps:{m:THREE.Matrix4;c:number}[]=[];for(let i=0;i<400&&clumps.length<45;i++){const x=-150+rr()*800,z=shoreZ(x)+rr()*20,y=h(x,z);if(y<.15||y>.9)continue;
    const s=.25+rr()*.45;q.setFromAxisAngle(Y,rr()*6.28);clumps.push({m:new THREE.Matrix4().compose(new THREE.Vector3(x,y+.02,z),q,new THREE.Vector3(s*1.6,s*.9,s)),c:[0x3e3214,0x4a3c18,0x34290f][rr()*3|0]});}
   inst(kelp,material({roughness:.4,side:THREE.DoubleSide},'kelp'),clumps,'Kelp');
  }else{const rg=toonRock();ctx.geometries.push(rg);ink(inst(rg,material({color:0xffffff,roughness:.75},'cobbles'),rocks,'Cobblestones'),.03);}
 }

 // Scanned boulders at the waterline (Pipeline's lava, Teahupoo's and Snapper's basalt, J-Bay's sandstone).
 // The scan's texture times its baked vertex shading averages (.077,.048,.028) (linear, measured):
 // the instance colour scales that to the surface albedo wanted.
 if(!toon&&ctx.rocks&&P.boulders){const B=P.boulders,br=mulberry(P.seed+53),list:{m:THREE.Matrix4;c:number;a:[number,number,number]}[]=[];
  for(let i=0;i<B.count*(B.area?40:6)&&list.length<B.count;i++){
   // Along the waterline in a band, or (area) anywhere in the shore zone of an area off the mapped beaches.
   const A=B.area,x=A?A.x[0]+br()*(A.x[1]-A.x[0]):B.x[0]+br()*(B.x[1]-B.x[0]),z=A?A.z[0]+br()*(A.z[1]-A.z[0]):shoreZ(x)+B.band[0]+br()*(B.band[1]-B.band[0]),y=h(x,z);
   if(y< -1.2||y>(A?(B.top??(B.kinds?6:2.4)):ctx.sandTop))continue;if(A&&(B.onBeach?['building','road']:['beach','sand','building','road']).includes(kindAt(x,z)))continue;
   if(B.kinds&&!B.kinds.includes(kindAt(x,z)))continue; // (on the mapped rock shelves only)
   if(strataPolys.some(p=>holds(p,x,z)))continue; // (the strata are their own rock)
   if(seawalls.some(l=>polylineDistance(l.pts,x,z)<l.w.top/2+12))continue; // (a seawall's armour is its rubble)
   if(groynes.some(l=>polylineDistance(l.pts,x,z)<l.w.top/2+1))continue; // (nor on a mapped groyne's crest: Kirra's is bare rock in OSM)
   const s=B.size*(.35+Math.pow(br(),2)*1.2);q.setFromEuler(new THREE.Euler(br()*.4,br()*6.28,br()*.4));
   list.push({m:new THREE.Matrix4().compose(new THREE.Vector3(x,y-s*.04,z),q,new THREE.Vector3(s*(1+br()*.5),s*(.6+br()*.5)*(B.flat??1),s)),c:0xffffff,a:B.albedo[br()*B.albedo.length|0]});}
  const bm=inst(ctx.rocks.boulder,ctx.rocks.boulderMat,list,'Boulders (scanned)');
  if(bm)list.forEach((e,i)=>bm.setColorAt(i,col.setRGB(e.a[0]/.077,e.a[1]/.048,e.a[2]/.028)));}
 // Armour stone down both flanks of the breakwalls, from the crest's edge to the water and a little under:
 // angular quarried blocks (low-poly, flat-shaded: thousands of them, ~80 triangles each), dark basalt and
 // weathered brown with the odd pale granite block, as in the photographs of the Tweed's walls.
 if(!toon&&breakwalls.length){const wr=mulberry(P.seed+71),cols=[0x2e2b28,0x3a3530,0x24221f,0x4a3d30,0x5a4e42,0x8c8a84],parts:THREE.BufferGeometry[]=[];
  const base=new THREE.IcosahedronGeometry(1,1),bp=base.attributes.position;
  // (A seawall: smaller rounded boulders, closer, down its sea side only, from the path to the sand.)
  const stone=(x:number,z:number,one:boolean)=>{const y=h(x,z);
   if(y< -2)return;const sz=one?.45+wr()*.35:.9+wr()*.8,g=base.clone(),gp=g.attributes.position,c=col.setHex(cols[wr()<.07?5:wr()*(one?3:5)|0]).multiplyScalar(.85+wr()*.3);
   // (Each block knocked out of round: corners pulled about, flattened a little.)
   for(let i=0;i<gp.count;i++){const n=Math.sin(bp.getX(i)*7.1+bp.getY(i)*5.3+bp.getZ(i)*6.7+wr()*3)*.18;gp.setXYZ(i,bp.getX(i)*(1+n)*(1.1+wr()*.3),bp.getY(i)*(1+n)*.72,bp.getZ(i)*(1+n));}
   g.rotateY(wr()*6.28).rotateX((wr()-.5)*.5).scale(sz,sz,sz).translate(x,y-sz*.2,z);
   const ng=g.index?g.toNonIndexed():g;if(ng!==g)g.dispose();const cc=new Float32Array(ng.attributes.position.count*3);for(let i=0;i<cc.length;i+=3){cc[i]=c.r;cc[i+1]=c.g;cc[i+2]=c.b;}ng.setAttribute('color',new THREE.BufferAttribute(cc,3));parts.push(ng);};
  for(const l of breakwalls)if(!l.w.bare){for(let k=0;k+1<l.pts.length;k++){const [ax,az]=l.pts[k],[bx,bz]=l.pts[k+1],len=Math.hypot(bx-ax,bz-az),tx=(bx-ax)/len,tz=(bz-az)/len,one=!!l.landSide;
    for(let s=0;s<len;s+=one?1:2.1)for(const side of one?[-l.landSide]:[-1,1])for(let row=0;row<4;row++){
     const off=one?l.w.top/2+.3+row*Math.max(.6,l.w.crest-1.5)*l.w.flank/3.4+wr()*.35:l.w.top/2+.2+row*l.w.flank*(l.w.crest+1.5)/3.4+wr()*1.1;
     stone(ax+tx*s-tz*side*off+(wr()-.5),az+tz*s+tx*side*off+(wr()-.5),one);}}
   // A groyne's head: the same rows of armour on round its seaward end, a half ring about the path's last point.
   if(l.w.head&&!l.landSide&&l.pts.length>1){const [ax,az]=l.pts[l.pts.length-2],[bx,bz]=l.pts[l.pts.length-1],len=Math.hypot(bx-ax,bz-az),tx=(bx-ax)/len,tz=(bz-az)/len;
    for(let row=0;row<4;row++){const ring=l.w.top/2+.2+row*l.w.flank*(l.w.crest+1.5)/3.4;
     for(let a=-Math.PI/2+1.05/ring;a<Math.PI/2;a+=2.1/ring){const off=ring+wr()*1.1,c=Math.cos(a),s=Math.sin(a);stone(bx+(tx*c-tz*s)*off+(wr()-.5),bz+(tz*c+tx*s)*off+(wr()-.5),false);}}}}
  base.dispose();
  if(parts.length){const g=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());g.computeVertexNormals();ctx.geometries.push(g);
   const m=new THREE.Mesh(g,material({vertexColors:true,flatShading:true,roughness:.92},'breakwall-rubble'));m.name='Breakwall rubble';group.add(m);}}
 // A packed boulder field (P.boulderField): low-poly rounded stones knocked out of round, one merged mesh.
 if(!toon&&P.boulderField){const B=P.boulderField,fr=mulberry(P.seed+131),raw=new THREE.IcosahedronGeometry(1,1),base=mergeVertices(raw),bp=base.attributes.position,bi=base.index!,nv=bp.count,ni=bi.count;raw.dispose(); // (welded: the polyhedron comes unindexed)
  const W=B.wade,all=B.count+(W?.count??0),pos=new Float32Array(all*nv*3),colr=new Float32Array(all*nv*3),idx=new Uint32Array(all*ni);let n=0;
  // (Wading: under the water within reach of the field's ground, looked for along eight bearings.)
  const nearField=(x:number,z:number,r:number)=>{for(let k=0;k<8;k++){const a=k*Math.PI/4;for(const d of [r*.35,r*.7,r])if(B.kinds.includes(kindAt(x+Math.cos(a)*d,z+Math.sin(a)*d)))return true;}return false;};
  for(let tries=0;tries<all*30&&n<all;tries++){
   const x=B.area.x[0]+fr()*(B.area.x[1]-B.area.x[0]),z=B.area.z[0]+fr()*(B.area.z[1]-B.area.z[0]),y=h(x,z),wading=n>=B.count;
   if(wading?(y>0||y< -W!.depth||!nearField(x,z,W!.reach)):(y< -1||y>B.top||!B.kinds.includes(kindAt(x,z))))continue;
   if(strataPolys.some(p=>holds(p,x,z)))continue;
   // (Those out in the water bigger, so more of them break its surface.)
   const s=(B.size[0]+(B.size[1]-B.size[0])*fr()*fr())*(wading?1.4:1),ry=fr()*6.28,cy=Math.cos(ry),sy=Math.sin(ry),sq=.55+fr()*.3,ph=fr()*9;
   col.setHex(B.colors[fr()*B.colors.length|0]).multiplyScalar((.8+fr()*.35)*(y<.4?.72:1));
   for(let i=0;i<nv;i++){const vx=bp.getX(i),vy=bp.getY(i),vz=bp.getZ(i),k=1+.16*Math.sin(vx*3.1+vy*2.3+vz*2.7+ph)+.08*Math.sin(vx*7+vz*5+ph);
    const lx=vx*k*s*(1.05+.25*Math.sin(ph)),ly=vy*k*s*sq,lz=vz*k*s,o=(n*nv+i)*3;
    pos[o]=x+lx*cy-lz*sy;pos[o+1]=y-s*sq*.35+ly;pos[o+2]=z+lx*sy+lz*cy;colr[o]=col.r;colr[o+1]=col.g;colr[o+2]=col.b;}
   for(let i=0;i<ni;i++)idx[n*ni+i]=n*nv+bi.getX(i);n++;}
  base.dispose();
  if(n){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos.subarray(0,n*nv*3),3));g.setAttribute('color',new THREE.BufferAttribute(colr.subarray(0,n*nv*3),3));
   g.setIndex(new THREE.BufferAttribute(idx.subarray(0,n*ni),1));g.computeVertexNormals();ctx.geometries.push(g);
   const m=new THREE.Mesh(g,material({vertexColors:true,roughness:.9},'boulder-field'));m.name='Boulder field';group.add(m);}}
 // A point's sea cliffs (P.cliffs): a sheer face of jointed rock from under the water up to the ground behind it,
 // along the waterline either way round from the tip. (The terrain alone slopes its edge across a mesh cell.)
 if(!toon&&P.cliffs&&P.headland){const C=P.cliffs,cr=mulberry(P.seed+173);
  const top=P.headland.outline.flatMap(([la,lo])=>{const c=geoToFrame(ctx.data.meta,la,lo);return c?[c]:[];}),tip=geoToFrame(ctx.data.meta,C.tip[0],C.tip[1]);
  if(top.length>2&&tip){let cx=0,cz=0;for(const [x,z] of top){cx+=x/top.length;cz+=z/top.length;}
   // The waterline round the point: out along rays from the top's middle, the last ground before the sea.
   const N=1440,edge:([number,number]|undefined)[]=[];
   for(let k=0;k<N;k++){const a=k/N*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a);let last:[number,number]|undefined,hit:[number,number]|undefined;
    for(let r=0;r<400;r+=.4){const x=cx+dx*r,z=cz+dz*r;if(h(x,z)<.3){hit=last;break;}last=[x,z];}edge.push(hit);}
   const at=(k:number)=>edge[((k%N)+N)%N];
   let k0=0,best=Infinity;edge.forEach((p,k)=>{if(p){const d=Math.hypot(p[0]-tip[0],p[1]-tip[1]);if(d<best){best=d;k0=k;}}});
   // Each side: the way round that heads toward its point, to its length (stopping at a gap in the rays: a cove).
   const side=(S:{toward:[number,number];length:number})=>{const to=geoToFrame(ctx.data.meta,S.toward[0],S.toward[1]);if(!to)return [] as [number,number][];
    const walk=(dir:number)=>{const out:[number,number][]=[at(k0)!];let len=0;
     for(let k=k0+dir;len<S.length;k+=dir){const p=at(k),q=out[out.length-1];if(!p)break;const d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d>6)break;if(d<.6)continue;out.push(p);len+=d;}
     return out;};
    const a=walk(1),b=walk(-1),end=(w:[number,number][])=>{const p=w[Math.min(w.length-1,40)];return Math.hypot(p[0]-to[0],p[1]-to[1]);};
    return end(a)<end(b)?a:b;};
   const [s0,s1]=C.sides.map(side);const line=[...(s0??[]).slice(1).reverse(),...(s1??[at(k0)!])];
   // (Eased along: the rays step in and out round the rocks.)
   const pts=line.map((_,i)=>{let x=0,z=0,c=0;for(let j=-2;j<=2;j++){const p=line[Math.min(line.length-1,Math.max(0,i+j))];x+=p[0];z+=p[1];c++;}return [x/c,z/c] as [number,number];});
   if(pts.length>3){const R=7,cols=pts.length,pos=new Float32Array(cols*R*3),colr=new Float32Array(cols*R*3),idx:number[]=[],base=new THREE.Color(C.color),c=new THREE.Color();
    const hash=(a:number,b:number)=>{const t=Math.sin(a*127.1+b*311.7)*43758.5453;return t-Math.floor(t);};
    const vnoise=(u:number,v:number)=>{const i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,s=f*f*(3-2*f),t=g*g*(3-2*g);return (hash(i,j)*(1-s)+hash(i+1,j)*s)*(1-t)+(hash(i,j+1)*(1-s)+hash(i+1,j+1)*s)*t-.5;};
    let arc=0;const ph=cr()*50;
    for(let i=0;i<cols;i++){const p=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(cols-1,i+1)];if(i)arc+=Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]);
     let tx=b[0]-a[0],tz=b[1]-a[1];const tl=Math.hypot(tx,tz)||1;tx/=tl;tz/=tl;let nx=tz,nz=-tx;if(nx*(p[0]-cx)+nz*(p[1]-cz)<0){nx=-nx;nz=-nz;}
     // Its top: the ground just in from the edge (the platform), eased down into the water at either end.
     const ends=THREE.MathUtils.smoothstep(Math.min(i,cols-1-i),0,14),T=Math.max(.6,h(p[0]-nx*2.2,p[1]-nz*2.2))*ends+.3*(1-ends);
     for(let r=0;r<R;r++){const v=r/(R-2),y=r<R-1?-2.6+(T+.06+2.6)*Math.min(1,v):T+.06;
      // Ragged, jointed and undercut at the waterline; the last row a lip back over the top of the platform.
      const joint=.35*Math.max(0,1-Math.abs(((arc+ph)/3.4)%1-.5)*7),out=r<R-1?.45+.55*vnoise(arc*.35+ph,y*.6)+.3*vnoise(arc*1.3,y*1.7+ph)-joint-.45*Math.exp(-((y-.4)**2)/.5):-2.6;
      const o=(i*R+r)*3;pos[o]=p[0]+nx*out;pos[o+1]=r<R-1?y:Math.max(T,h(p[0]-nx*2.6,p[1]-nz*2.6))+.06;pos[o+2]=p[1]+nz*out;
      // Dark rock: its beds in bands, wet and darker toward the water, the dry top a shade paler.
      // (Lifted to the painted rock's own brightness, ×2.6: at the paint's colour, a linear albedo under 0.04, the face in
      // shade came out pure black; the user, Oct 25 2026: "why are some rocks coming out pure black ?")
      const band=.85+.3*vnoise(arc*.05+ph,y*1.9),wet=y<1.2?.75+.25*THREE.MathUtils.smoothstep(y,-.5,1.2):1;
      c.copy(base).multiplyScalar(2.6*band*wet*(.9+.2*hash(i,r)));colr[o]=c.r;colr[o+1]=c.g;colr[o+2]=c.b;}
     if(i)for(let r=0;r+1<R;r++){const q=(i-1)*R+r,w=i*R+r;idx.push(q,w,q+1,q+1,w,w+1);}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(colr,3));g.setIndex(idx);g.computeVertexNormals();ctx.geometries.push(g);
    const m=new THREE.Mesh(g,material({vertexColors:true,roughness:.92,side:THREE.DoubleSide,flatShading:true},'sea-cliffs'));m.name='Sea cliffs';group.add(m);}}}
 // A quarry pool's own still water (P.pools still): dark and glassy, over the sea's, which would run its swell through.
 // (Spread 4 m past the outline, under the bank: the terrain mesh's cells straddling the edge dip below the sea's surface
 // just outside it, which showed as a band of bright sea along a low rim; where the bank stands over the water it hides.)
 if(!toon)for(const q of P.pools??[]){if(!q.still)continue;const r=q.outline.flatMap(([la,lo])=>{const c=geoToFrame(ctx.data.meta,la,lo);return c?[c]:[];});if(r.length<3)continue;
  let area=0;for(let i=0,j=r.length-1;i<r.length;j=i++)area+=(r[j][0]-r[i][0])*(r[j][1]+r[i][1]);const out=area>0?1:-1,spill=4;
  const wide=r.map(([x,z],i)=>{const [ax,az]=r[(i+r.length-1)%r.length],[bx,bz]=r[(i+1)%r.length];let nx=(z-az)/(Math.hypot(x-ax,z-az)||1)+(bz-z)/(Math.hypot(bx-x,bz-z)||1),nz=-(x-ax)/(Math.hypot(x-ax,z-az)||1)-(bx-x)/(Math.hypot(bx-x,bz-z)||1);
   const l=Math.hypot(nx,nz)||1;return new THREE.Vector2(x+out*nx/l*spill,-(z+out*nz/l*spill));});
  const g=new THREE.ShapeGeometry(new THREE.Shape(wide)).rotateX(-Math.PI/2).translate(0,q.still.level,0);g.deleteAttribute('uv');ctx.geometries.push(g);
  const m=new THREE.Mesh(g,material({color:q.still.color,roughness:.06,metalness:0,envMapIntensity:.7},'pool-still-'+q.still.color));m.name='Pool water';m.renderOrder=5;group.add(m);}
 // Footpaths' timber sleepers for steps (P.steps): one across the path each time the ground has climbed `rise` m along it,
 // where it climbs steeper than `steep` (Angourie Walk up from Point Beach, the user, Oct 25 2026: "its just dirt track
 // with wooden sleepers as steps"; their photos IMG_7951, 7956).
 if(!toon&&P.steps?.length){const sr=mulberry(P.seed+233),at:{x:number;y:number;z:number;a:number;w:number}[]=[];
  for(const S of P.steps){const r=S.path.flatMap(([la,lo])=>{const c=geoToFrame(ctx.data.meta,la,lo);return c?[c]:[];});let last:number|undefined,run=0;
   for(let i=1;i<r.length;i++){const [ax,az]=r[i-1],[bx,bz]=r[i],L=Math.hypot(bx-ax,bz-az);if(L<.01)continue;const ux=(bx-ax)/L,uz=(bz-az)/L;
    for(let s=0;s<L;s+=.2){const x=ax+ux*s,z=az+uz*s,y=h(x,z),grade=Math.abs(h(x+ux*.6,z+uz*.6)-h(x-ux*.6,z-uz*.6))/1.2;run+=.2;
     if(last===undefined||grade<S.steep||y<.5){last=y;run=0;continue;}
     if(Math.abs(y-last)>=S.rise||run>=S.gap){last=y;run=0;at.push({x,y,z,a:Math.atan2(-ux,-uz),w:S.width*(.94+.12*sr())});}}}}
  if(at.length){const g=new THREE.BoxGeometry(1,.13,.2);ctx.geometries.push(g);
   const mesh=new THREE.InstancedMesh(g,material({color:0xffffff,roughness:.9},'path-sleepers'),at.length);mesh.name='Path sleepers';mesh.userData.dryLand=true;
   at.forEach((p,i)=>{q.setFromAxisAngle(Y,p.a+(sr()-.5)*.08);mtx.compose(new THREE.Vector3(p.x,p.y-.03,p.z),q,new THREE.Vector3(p.w,1,1));mesh.setMatrixAt(i,mtx);
    mesh.setColorAt(i,col.setHex([0x8a8278,0x7d756a,0x958c80,0x6f675c][sr()*4|0]));}); // (weathered grey timber)
   group.add(mesh);}}
 // Parked cars and campervans (P.parked): a body, a glasshouse and a dark underside, one merged mesh.
 if(!toon&&P.parked?.length){const vr=mulberry(P.seed+211),paints=[0xf2f2ee,0xd8dadc,0x9aa2a8,0x3c4a5e,0x8a2a24,0x2e3236,0xe8e2d0],glass=new THREE.Color(0x22282e),under=new THREE.Color(0x1c1c1c);
  const parts:THREE.BufferGeometry[]=[];
  for(const v of P.parked){const c=geoToFrame(ctx.data.meta,v.at[0],v.at[1]);if(!c)continue;
   // (The heading as a direction in the frame: a point 10 m along it.)
   const k=Math.PI/180,f=geoToFrame(ctx.data.meta,v.at[0]+10*Math.cos(v.heading*k)/111320,v.at[1]+10*Math.sin(v.heading*k)/(111320*Math.cos(v.at[0]*k)));if(!f)continue;
   const a=Math.atan2(f[1]-c[1],f[0]-c[0]),y=h(c[0],c[1]),paint=new THREE.Color(paints[vr()*paints.length|0]);
   const L=v.van?5.4:4.4,B=v.van?2:1.8,H=v.van?2.1:1.05,cab=v.van?0:.7;
   const piece=(w:number,hh:number,d:number,x:number,yy:number,col:THREE.Color)=>{const g=new THREE.BoxGeometry(w,hh,d).translate(x,yy+hh/2,0);g.deleteAttribute('uv');g.deleteAttribute('normal');
    const n=g.attributes.position.count,cc=new Float32Array(n*3);for(let i=0;i<n;i++)cc.set([col.r,col.g,col.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(cc,3));return g;};
   const car=[piece(L-.3,.32,B-.1,0,.12,under),piece(L,H,B,0,.42,paint)];
   if(cab)car.push(piece(L*.5,cab,B-.15,-L*.08,.42+H,glass));else car.push(piece(.12,.9,B-.2,L/2-.02,.42+H*.45,glass));
   for(const g of car){g.rotateY(-a);g.translate(c[0],y,c[1]);parts.push(mergeVertices(g));}}
  if(parts.length){const g=mergeGeometries(parts);parts.forEach(p=>p.dispose());g.computeVertexNormals();ctx.geometries.push(g);
   const m=new THREE.Mesh(g,material({vertexColors:true,roughness:.45,metalness:.2,flatShading:true},'parked-cars'));m.name='Parked cars';group.add(m);}}
 // A seawall's railing along the land-side edge of its path: posts every 2.4 m, a top rail and a mid rail.
 if(!toon){const rails:{m:THREE.Matrix4}[]=[],dir=new THREE.Quaternion();
  for(const l of breakwalls){if(l.w.rail===undefined||!l.landSide)continue;const line=offsetLine(l.pts,l.landSide*(l.w.walk/2+.15));
   for(let k=0;k+1<line.length;k++){const [ax,az]=line[k],[bx,bz]=line[k+1],len=Math.hypot(bx-ax,bz-az);if(len<.05)continue;
    const tx=(bx-ax)/len,tz=(bz-az)/len;dir.setFromAxisAngle(Y,-Math.atan2(tz,tx));
    for(let s=0;s<len;s+=2.4){const x=ax+tx*s,z=az+tz*s;rails.push({m:new THREE.Matrix4().compose(new THREE.Vector3(x,h(x,z)-.1,z),dir,new THREE.Vector3(.07,1.15,.07))});}
    const mx=(ax+bx)/2,mz=(az+bz)/2,y=h(mx,mz);
    for(const up of [.5,.98])rails.push({m:new THREE.Matrix4().compose(new THREE.Vector3(mx,y+up,mz),dir,new THREE.Vector3(len+.07,.06,.05))});}
   inst(box,material({color:l.w.rail,roughness:.55,metalness:.3},'seawall-rail-'+l.w.rail),rails.splice(0),'Seawall railing');}}
 // Lifeguard tower on the beach in front of the peak.
 if(P.lifeguard){const L=P.lifeguard,tx=L.x;let tz=shoreZ(tx)+L.inland;
  // Where the real beach sits further up than the game's shoreline, walk up to dry sand.
  let k=0;for(;k<200&&h(tx,tz)<.8;k++)tz+=2;const ty=h(tx,tz);if(k<200){
  const t=lifeguardTower(L.color,ctx.geometries,ctx.materials);t.position.set(tx,ty,tz);t.rotation.y=-Math.atan((shoreZ(tx+6)-shoreZ(tx-6))/12);
  if(!toon)t.traverse(o=>{if(o instanceof THREE.Mesh)addHaze(o.material as THREE.MeshStandardMaterial,ctx.haze,'tower-'+o.id);});group.add(t);shadowAt.push({x:tx,z:tz,r:3,a:.5});}} // (no dry sand within 400 m: no tower)
 // The cobble band along the waterline, painted (reads from the lineup).
 if(P.cobbles&&toon){const W2=paint.canvas.width,H2=paint.canvas.height,cr=mulberry(31);
  for(let x=COVER.x0;x<COVER.x1;x+=1.2)for(let k=0;k<6;k++){const z=shoreZ(x)-4+cr()*30,y=h(x,z);if(y< -.4||y>ctx.sandTop+1.4)continue;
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
 const raw=P.train?coastalTrack(ctx.osm.rail,ctx.shore,500,5,40):[];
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
 /** Each frame, with the camera in the features' space: which near plants are 3D, which cards. */
 const lod=(c:THREE.Vector3)=>{
  for(const L of lods){
   if(!L.fresh&&!L.any&&L.bounds.distanceToPoint(c)>L.reach)continue; // all out of reach, all cards already
   let changed=L.fresh;L.fresh=false;
   for(let i=0;i<L.ps.length;i++){const p=L.ps[i],dx=p.x-c.x,dy=p.y+p.h*.5-c.y,dz=p.z-c.z,d2=dx*dx+dy*dy+dz*dz;
    const n=L.near[i]?d2<L.out2[i]:d2<L.in2[i];if(n!==(L.near[i]===1)){L.near[i]=n?1:0;changed=true;}}
   if(!changed)continue;
   const im=L.mesh.instanceMatrix.array as Float32Array,ic=L.mesh.instanceColor!.array as Float32Array,far:ImpostorPlant[]=[];let k=0;
   for(let i=0;i<L.ps.length;i++){if(L.near[i]){im.set(L.mats.subarray(i*16,i*16+16),k*16);ic.set(L.cols.subarray(i*3,i*3+3),k*3);k++;}else far.push(L.imp[i]);}
   L.mesh.count=k;L.mesh.visible=k>0;L.any=k>0;L.mesh.instanceMatrix.needsUpdate=true;L.mesh.instanceColor!.needsUpdate=true;L.cards.set(far);
  }
 };
 // Roads as their own surface on the terrain (coast-roads.ts), over the ground paint that steers the planting.
 if(ctx.style==='real'){
  const ground={height:terrainSurface(ctx.data),water:waterTest(ctx.osm.areas)},r=buildRoadGeometry(ctx.osm.roads,ground);
  if(r.geometries.length){
   const m=roadMaterial();addHaze(m,ctx.haze,'coast-road');ctx.materials.push(m);ctx.geometries.push(...r.geometries);
   const roads=new THREE.Group();roads.name='Roads (OSM)';roads.userData.dryLand=true;group.add(roads);
   for(const g of r.geometries){const strip=new THREE.Mesh(g,m);strip.name='Roads (OSM) strip';strip.receiveShadow=true;roads.add(strip);}
   const deck=buildDeckGeometry(r.rails,r.piers);
   if(deck){ctx.geometries.push(deck);const d=new THREE.Mesh(deck,material({color:0xb4afa3,roughness:.9},'bridge-concrete'));d.name='Bridges (OSM)';d.userData.dryLand=true;group.add(d);}
  }
  // Power poles along the highways, on their inland side, and the lines between them (coast-power-lines.ts).
  if(P.powerLines){
   const {poles,spans}=placePoles(ctx.osm.roads,ground,(x,z)=>z-line(x));
   const wood=material({vertexColors:true,roughness:.93},'power-pole'),m=new THREE.Matrix4();
   for(const transformer of [false,true]){
    const list=poles.filter(p=>p.transformer===transformer);if(!list.length)continue;
    const g=poleGeometry(transformer);ctx.geometries.push(g);
    const mesh=new THREE.InstancedMesh(g,wood,list.length);mesh.name='Power poles';mesh.userData.dryLand=true;
    list.forEach((p,i)=>mesh.setMatrixAt(i,poleMatrix(p,m)));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);
   }
   const wire=material({color:0x1c1c1c,roughness:.6},'power-line');
   for(const g of buildLineGeometry(poles,spans)){ctx.geometries.push(g);const l=new THREE.Mesh(g,wire);l.name='Power lines';l.userData.dryLand=true;group.add(l);}
  }
 }
 return {group,coverTexture:tex,rockTexture:rockTex,update,lod};
}
