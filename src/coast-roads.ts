import * as THREE from 'three';

// Roads from the coast's OpenStreetMap ways (osm.json: polyline, width, class) as their own surface laid on the
// terrain. Until now they were only painted into the 2 m-per-texel ground texture, which on the 12 m terrain read as
// a dark smear: Waimea's Kamehameha Highway, its bridge over the river, the North Shore's lanes. Highways get a double
// yellow centre line and white edge lines (as Hawaiʻi's are marked); smaller roads plain asphalt. Where a road crosses
// mapped water it rides on a deck clear of the bed, with railings and piers (OSM splits a road at its bridge; the
// water polygon tells where).

/** Classes drawn (trails, footways and steps stay painted only: thinner than the terrain's texels). */
export const ROAD_DRAWN=new Set(['motorway','trunk','primary','secondary','tertiary','motorway_link','trunk_link','primary_link',
 'residential','unclassified','living_street','service','pedestrian']);
/** Classes marked as highways: double yellow centre, white edges. */
export const ROAD_MARKED=new Set(['motorway','trunk','primary','secondary','tertiary','motorway_link','trunk_link','primary_link']);
export const ROADS={
 /** Spacing of cross-sections along a road (m). */step:4,
 /** Height of the surface above the ground it's laid on (m), with a depth offset against the terrain. */lift:.25,
 /** A deck clears the bed below by at least this (m). */deckClearance:2.2,
 /** Railing height on a deck (m) and pier spacing (m). */railing:1.05,pierEvery:18,
 /** Verge kept clear of plants and houses beyond each edge (m): highways (marked), other roads. */verge:[5,2] as const,
 /** Width of the strips the roads are cut into along the shore, for culling (m; coast-tiles.ts uses the same). */tile:220,
};
/** The verge beyond each edge of a drawn road (m); 0 for the classes left painted only. */
export const roadVerge=(kind:string)=>!ROAD_DRAWN.has(kind)?0:ROAD_MARKED.has(kind)?ROADS.verge[0]:ROADS.verge[1];

type Road=[number[],number,string];
export interface RoadGround {height(x:number,z:number):number;water?(x:number,z:number):boolean}

function pointInPolygon(p:number[],x:number,z:number){
 let inside=false;
 for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){const xi=p[i],zi=p[i+1],xj=p[j],zj=p[j+1];
  if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;}
 return inside;
}
/** Whether (x, z) lies in any of the coast's mapped water (rivers, ponds), checked against each polygon's bounds first. */
export function waterTest(areas:readonly [number[],string][]){
 const polys=areas.filter(a=>a[1]==='water').map(([p])=>{let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(let i=0;i<p.length;i+=2){x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);z0=Math.min(z0,p[i+1]);z1=Math.max(z1,p[i+1]);}return {p,x0,x1,z0,z1};});
 return (x:number,z:number)=>polys.some(q=>x>=q.x0&&x<=q.x1&&z>=q.z0&&z<=q.z1&&pointInPolygon(q.p,x,z));
}

/** Whether (x, z) is on a drawn road or its verge (for planting): a grid of `cell`-metre cells over the roads. */
export function roadCorridor(roads:readonly Road[],cell=3){
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
 for(const [p,,kind] of roads){if(!roadVerge(kind))continue;for(let i=0;i<p.length;i+=2){x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);z0=Math.min(z0,p[i+1]);z1=Math.max(z1,p[i+1]);}}
 if(x0>x1)return ()=>false;
 x0-=40;z0-=40;const W=Math.ceil((x1+40-x0)/cell),H=Math.ceil((z1+40-z0)/cell),grid=new Uint8Array(W*H);
 for(const [p,w,kind] of roads){
  const v=roadVerge(kind);if(!v)continue;const r=w/2+v;
  for(let i=2;i<p.length;i+=2){
   const ax=p[i-2],az=p[i-1],bx=p[i],bz=p[i+1],dx=bx-ax,dz=bz-az,L2=dx*dx+dz*dz||1;
   const i0=Math.max(0,Math.floor((Math.min(ax,bx)-r-x0)/cell)),i1=Math.min(W-1,Math.floor((Math.max(ax,bx)+r-x0)/cell));
   const j0=Math.max(0,Math.floor((Math.min(az,bz)-r-z0)/cell)),j1=Math.min(H-1,Math.floor((Math.max(az,bz)+r-z0)/cell));
   for(let j=j0;j<=j1;j++)for(let k=i0;k<=i1;k++){const x=x0+(k+.5)*cell,z=z0+(j+.5)*cell,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/L2));
    if(Math.hypot(x-ax-dx*t,z-az-dz*t)<=r)grid[j*W+k]=1;}
  }
 }
 return (x:number,z:number)=>{const k=Math.floor((x-x0)/cell),j=Math.floor((z-z0)/cell);return k>=0&&j>=0&&k<W&&j<H&&grid[j*W+k]===1;};
}

/** Ways of one class and width that meet end to end, joined into one road: OSM splits a road at every bridge and
 * junction, and separate strips overlapped at each split (the centre line jumped there). */
export function stitchRoads(roads:readonly Road[],tol=.6):Road[]{
 const groups=new Map<string,number[][]>();
 for(const [p,w,kind] of roads){const key=kind+'|'+w;if(!groups.has(key))groups.set(key,[]);groups.get(key)!.push([...p]);}
 const out:Road[]=[],near=(a:number[],i:number,b:number[],j:number)=>Math.abs(a[i]-b[j])<tol&&Math.abs(a[i+1]-b[j+1])<tol;
 for(const [key,list] of groups){
  const [kind,w]=[key.slice(0,key.lastIndexOf('|')),Number(key.slice(key.lastIndexOf('|')+1))];
  while(list.length){
   let line=list.pop()!,grew=true;
   while(grew){grew=false;
    for(let k=0;k<list.length;k++){const o=list[k],e=line.length-2,oe=o.length-2;
     if(near(line,e,o,0))line=line.concat(o.slice(2));
     else if(near(line,e,o,oe))line=line.concat(reverse(o).slice(2));
     else if(near(line,0,o,oe))line=o.concat(line.slice(2));
     else if(near(line,0,o,0))line=reverse(o).concat(line.slice(2));
     else continue;
     list.splice(k,1);grew=true;break;}
   }
   out.push([line,w,kind]);
  }
 }
 return out;
}
function reverse(p:readonly number[]){const r:number[]=[];for(let i=p.length-2;i>=0;i-=2)r.push(p[i],p[i+1]);return r;}

/** A road's centreline resampled about every `step` m (its own vertices kept, for the corners). */
export function resample(p:readonly number[],step:number){
 const out:number[]=[p[0],p[1]];
 for(let i=2;i<p.length;i+=2){
  const x0=p[i-2],z0=p[i-1],x1=p[i],z1=p[i+1],L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(L/step));
  for(let k=1;k<=n;k++)out.push(x0+(x1-x0)*k/n,z0+(z1-z0)*k/n);
 }
 return out;
}

/** The surface heights along a resampled road: the ground smoothed along it, and over water a deck from bank to bank. */
export function roadProfile(c:readonly number[],ground:RoadGround){
 const n=c.length/2,raw=new Float64Array(n),wet=new Uint8Array(n);
 for(let i=0;i<n;i++){raw[i]=ground.height(c[i*2],c[i*2+1]);wet[i]=ground.water?.(c[i*2],c[i*2+1])?1:0;}
 const y=new Float64Array(n);
 // (A symmetric window, shrinking at the ends: a lopsided one would lift or sink the road's ends on a slope.)
 for(let i=0;i<n;i++){const K=Math.min(2,i,n-1-i);let s=0,w=0;for(let k=-K;k<=K;k++){const j=i+k;if(wet[j])continue;const wk=3-Math.abs(k);s+=raw[j]*wk;w+=wk;}y[i]=w?s/w:raw[i];}
 // Decks: each run of wet samples spans from the last dry sample before it to the first after, never nearer the bed
 // than the clearance.
 const deck=new Uint8Array(n);
 for(let i=0;i<n;){
  if(!wet[i]){i++;continue;}
  let j=i;while(j<n&&wet[j])j++;
  const a=Math.max(0,i-1),b=Math.min(n-1,j);
  for(let k=i;k<j;k++){const t=b>a?(k-a)/(b-a):0;y[k]=Math.max(y[a]+(y[b]-y[a])*t,raw[k]+ROADS.deckClearance);deck[k]=1;}
  if(a<i)deck[a]=1;if(b>=j)deck[b]=1;
  i=j;
 }
 return {y,raw,deck};
}

/** Every drawn road as surfaces in strips along the shore (`tile` m wide, so three leaves out the strips off camera):
 * positions, normals, and per vertex the offset across the road (m, signed), the distance along it (m), its half
 * width and whether it's marked. Marked roads have a centreline of vertices too (wide, on cambered ground); small
 * roads are edge to edge. Railings and piers for the decks come separately. */
export function buildRoadGeometry(roads:readonly Road[],ground:RoadGround,tile=ROADS.tile){
 const tiles=new Map<number,{pos:number[];across:number[];idx:number[]}>(),rails:{a:[number,number,number];b:[number,number,number]}[]=[],piers:[number,number,number,number][]=[];
 const bucket=(k:number)=>{let t=tiles.get(k);if(!t){t={pos:[],across:[],idx:[]};tiles.set(k,t);}return t;};
 const emit=(t:{pos:number[];across:number[]},sec:number[],nc:number)=>{const base=t.pos.length/3;for(let c=0;c<nc;c++){t.pos.push(sec[c*7],sec[c*7+1],sec[c*7+2]);t.across.push(sec[c*7+3],sec[c*7+4],sec[c*7+5],sec[c*7+6]);}return base;};
 for(const [p,width,kind] of stitchRoads(roads.filter(r=>ROAD_DRAWN.has(r[2])))){
  if(p.length<4)continue;
  const c=resample(p,ROADS.step),n=c.length/2;if(n<2)continue;
  const {y,raw,deck}=roadProfile(c,ground),hw=width/2,marked=ROAD_MARKED.has(kind)?1:0,cols=marked?[-1,0,1]:[-1,1],nc=cols.length;
  let along=0,prev:number[]=[],prevTile=NaN,prevBase=0;
  for(let i=0;i<n;i++){
   const i0=Math.max(0,i-1),i1=Math.min(n-1,i+1),tx=c[i1*2]-c[i0*2],tz=c[i1*2+1]-c[i0*2+1],tl=Math.hypot(tx,tz)||1;
   const nx=-tz/tl,nz=tx/tl,x=c[i*2],z=c[i*2+1];
   if(i)along+=Math.hypot(x-c[i*2-2],z-c[i*2-1]);
   // Edges (and a highway's centreline): on the ground each edge sits on its own ground (the road keeps the land's
   // cross-fall, within reason), the centre on the road's profile; on a deck, level. Highways a touch higher: they
   // win where roads meet.
   const sec:number[]=[];
   for(const side of cols){
    const ex=x+nx*hw*side,ez=z+nz*hw*side;
    const ey=deck[i]||!side?y[i]:Math.max(y[i]-hw*.12,Math.min(y[i]+hw*.12,ground.height(ex,ez)));
    sec.push(ex,ey+ROADS.lift+marked*.04,ez,hw*side,along,hw,marked);
   }
   const k=Math.floor(x/tile),t=bucket(k);
   if(i&&k!==prevTile)prevBase=emit(t,prev,nc); // (a road entering another strip starts there from its last section)
   const base=emit(t,sec,nc);
   if(i)for(let q=0;q<nc-1;q++){const a=prevBase+q,b=a+1,a2=base+q,b2=a2+1;t.idx.push(a,b,a2,b,b2,a2);} // (counter-clockwise from above: facing up)
   prev=sec;prevTile=k;prevBase=base;
   if(deck[i]&&i){
    for(const side of [-1,1])rails.push({a:[c[i*2-2]+nx*hw*side,y[i-1]+ROADS.lift,c[i*2-1]+nz*hw*side],b:[x+nx*hw*side,y[i]+ROADS.lift,z+nz*hw*side]});
    if(Math.floor(along/ROADS.pierEvery)!==Math.floor((along-Math.hypot(x-c[i*2-2],z-c[i*2-1]))/ROADS.pierEvery))piers.push([x,y[i]+ROADS.lift,z,raw[i]-1]);
   }
  }
 }
 const geometries=[...tiles.values()].filter(t=>t.idx.length).map(t=>{
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(t.pos,3));g.setAttribute('road',new THREE.Float32BufferAttribute(t.across,4));
  g.setIndex(t.idx);g.computeVertexNormals();g.computeBoundingSphere();return g;});
 return {geometries,rails,piers};
}

const ROAD_NOISE=`
float rHash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float rNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rHash(i),rHash(i+vec2(1,0)),f.x),mix(rHash(i+vec2(0,1)),rHash(i+1.),f.x),f.y);}
`;
const ROAD_GLSL=`
 // Asphalt: worn grey with grain and darker wheel tracks; highways marked (double yellow centre, white edges).
 float rA=abs(vRoad.x),rHw=vRoad.z,rAlong=vRoad.y,rAa=fwidth(rA)+.004;
 // (Fine grain that averages out with distance, and broad patches of wear: value noise, two scales.)
 float rGrain=.6*rNoise(vec2(vRoad.x,rAlong)*24.)+.4*rNoise(vec2(vRoad.x*.35,rAlong*.12));
 float rTrack=smoothstep(.55,0.,abs(rA-rHw*.5));
 // (Linear albedo: aged asphalt about .1; the sun and sky light it up from there.)
 vec3 rCol=vec3(.095,.095,.1)*(.88+.24*rGrain)*(1.-.15*rTrack);
 rCol=mix(rCol,vec3(.15,.145,.13),smoothstep(rHw-.6,rHw,rA)); // dusty edges
 if(vRoad.w>.5){
  float rLine=(smoothstep(.06-rAa,.06,rA)-smoothstep(.17,.17+rAa,rA));
  rCol=mix(rCol,vec3(.62,.42,.06),rLine*.95);
  float rEdge=(smoothstep(rHw-.48-rAa,rHw-.48,rA)-smoothstep(rHw-.34,rHw-.34+rAa,rA));
  rCol=mix(rCol,vec3(.62,.62,.6),rEdge*.9);
 }
 diffuseColor.rgb=rCol;
`;

/** The road surface's material: standard asphalt with the markings drawn from the per-vertex road attribute. */
export function roadMaterial(){
 const m=new THREE.MeshStandardMaterial({roughness:.92,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
 m.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 road;varying vec4 vRoad;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRoad=road;');
  shader.fragmentShader='varying vec4 vRoad;\n'+ROAD_NOISE+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+ROAD_GLSL);
 };
 m.customProgramCacheKey=()=>'coast-road-v3';
 return m;
}

/** Railings (a concrete parapet on each edge) and piers for every deck. */
export function buildDeckGeometry(rails:{a:[number,number,number];b:[number,number,number]}[],piers:[number,number,number,number][]){
 const parts:THREE.BufferGeometry[]=[],box=new THREE.BoxGeometry(1,1,1),m=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(),t=new THREE.Vector3();
 for(const {a,b} of rails){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=Math.hypot(dx,dz);if(L<.01)continue;
  q.setFromEuler(new THREE.Euler(0,Math.atan2(-dz,dx),Math.atan2(dy,L)));t.set((a[0]+b[0])/2,(a[1]+b[1])/2+ROADS.railing/2,(a[2]+b[2])/2);s.set(L+.05,ROADS.railing,.3);
  parts.push(box.clone().applyMatrix4(m.compose(t,q,s)));
 }
 for(const [x,top,z,bottom] of piers){const h=Math.max(.5,top-bottom);parts.push(box.clone().applyMatrix4(m.compose(t.set(x,top-h/2-.1,z),q.identity(),s.set(1.2,h,1.2))));}
 if(!parts.length)return undefined;
 const g=new THREE.BufferGeometry(),merged=parts.map(p=>p.toNonIndexed());let n=0;for(const p of merged)n+=p.attributes.position.count;
 const P=new Float32Array(n*3),N=new Float32Array(n*3);let o=0;for(const p of merged){P.set(p.attributes.position.array as Float32Array,o*3);N.set(p.attributes.normal.array as Float32Array,o*3);o+=p.attributes.position.count;p.dispose();}
 box.dispose();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.computeBoundingSphere();
 return g;
}
