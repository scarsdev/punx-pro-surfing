import * as THREE from 'three';
import {ROAD_MARKED,resample,stitchRoads,type RoadGround} from './coast-roads';

// Wooden power poles and their lines along a coast's highways (coast profile powerLines): the North Shore's
// Kamehameha Highway is lined with them on its inland side. Weathered poles about every 40 m, a crossarm with two
// conductors and a pin on top, a communications cable lower down, a grey transformer on some; the lines sag between
// them. Kept light (open-ended shafts, four-sided insulators): there are hundreds along a coast. A pole never stands in mapped water: the line breaks there (it crosses a bridge on the bridge).

export const POWER_LINES={
 /** Between poles along the road (m), give or take `jitter`. */spacing:42,jitter:4,
 /** Beyond the road's edge (m), on its inland side. */offset:2.6,
 /** Pole height above the ground (m), and how deep it's set. */height:11,buried:.6,
 /** A transformer on about one pole in this many. */transformerEvery:6,
 /** Sag at mid-span, as a share of the span. */sag:.028,
 /** Segments per span of line, and the line's radius (m). */segments:5,radius:.022,
};
/** Where the lines meet a pole, in its own frame (x across the road, y up): the two conductors on the crossarm and the
 * communications cable below (the pin on top carries none: three lines a span read as the real ones). */
export const POLE_ATTACH:[number,number][]=[[-1.05,-.42],[1.05,-.42],[.2,-3.4]].map(([x,dy])=>[x,POWER_LINES.height+dy]);

type Road=[number[],number,string];
export interface Pole {x:number;y:number;z:number;yaw:number;lean:number;transformer:boolean}

/** Poles along every marked road, on the side away from the sea (`inland` grows away from it), and the spans between
 * neighbours. */
export function placePoles(roads:readonly Road[],ground:RoadGround,inland:(x:number,z:number)=>number,seed=7){
 const poles:Pole[]=[],spans:[number,number][]=[];
 let s=seed>>>0;const rng=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
 for(const [p,width] of stitchRoads(roads.filter(r=>ROAD_MARKED.has(r[2])))){
  const c=resample(p,2),n=c.length/2;if(n<3)continue;
  const normal=(i:number)=>{const i0=Math.max(0,i-1),i1=Math.min(n-1,i+1),tx=c[i1*2]-c[i0*2],tz=c[i1*2+1]-c[i0*2+1],l=Math.hypot(tx,tz)||1;return [-tz/l,tx/l,tx/l,tz/l];};
  // One side for the whole road: the one further inland on average.
  const off=width/2+POWER_LINES.offset;let lean=0;
  for(let i=0;i<n;i+=5){const [nx,nz]=normal(i);lean+=inland(c[i*2]+nx*off,c[i*2+1]+nz*off)-inland(c[i*2]-nx*off,c[i*2+1]-nz*off);}
  const side=lean>=0?1:-1;
  let along=0,next=POWER_LINES.spacing*(.3+.4*rng()),last=-1;
  for(let i=1;i<n;i++){
   along+=Math.hypot(c[i*2]-c[i*2-2],c[i*2+1]-c[i*2-1]);if(along<next)continue;
   next=along+POWER_LINES.spacing+(rng()*2-1)*POWER_LINES.jitter;
   const [nx,nz,tx,tz]=normal(i),x=c[i*2]+nx*off*side,z=c[i*2+1]+nz*off*side;
   if(ground.water?.(x,z)||ground.water?.(c[i*2],c[i*2+1])){last=-1;continue;} // (no pole in the river: the line breaks)
   const k=poles.length;
   poles.push({x,y:ground.height(x,z),z,yaw:Math.atan2(tx,tz),lean:(rng()*2-1)*.02,transformer:rng()<1/POWER_LINES.transformerEvery});
   if(last>=0&&Math.hypot(x-poles[last].x,z-poles[last].z)<POWER_LINES.spacing*1.8)spans.push([last,k]);
   last=k;
  }
 }
 return {poles,spans};
}

/** A point of the pole's frame (x across, y up) in the coast's frame. */
function attach(p:Pole,[x,y]:[number,number]):[number,number,number]{const c=Math.cos(p.yaw),s=Math.sin(p.yaw);return [p.x+x*c,p.y+y,p.z-x*s];}

/** The lines between poles as thin sagging tubes, in strips along the shore (`tile` m) for culling. */
export function buildLineGeometry(poles:readonly Pole[],spans:readonly [number,number][],tile=220){
 const tiles=new Map<number,{pos:number[];idx:number[]}>(),{segments:S,radius:r,sag}=POWER_LINES;
 for(const [a,b] of spans){
  const A=poles[a],B=poles[b],k=Math.floor((A.x+B.x)/2/tile);
  let t=tiles.get(k);if(!t){t={pos:[],idx:[]};tiles.set(k,t);}
  for(const pin of POLE_ATTACH){
   const p0=attach(A,pin),p1=attach(B,pin),span=Math.hypot(p1[0]-p0[0],p1[2]-p0[2]);
   const dx=p1[0]-p0[0],dz=p1[2]-p0[2],l=Math.hypot(dx,dz)||1,sx=-dz/l*r,sz=dx/l*r; // (across the line, level)
   const base=t.pos.length/3;
   for(let q=0;q<=S;q++){const u=q/S,x=p0[0]+dx*u,z=p0[2]+dz*u,y=p0[1]+(p1[1]-p0[1])*u-4*sag*span*u*(1-u);
    t.pos.push(x+sx,y-r*.5,z+sz,x-sx,y-r*.5,z-sz,x,y+r,z);} // a thin three-sided tube
   for(let q=0;q<S;q++)for(let e=0;e<3;e++){const a0=base+q*3+e,a1=base+q*3+(e+1)%3,b0=a0+3,b1=a1+3;t.idx.push(a0,b0,a1,a1,b0,b1);}
  }
 }
 return [...tiles.values()].map(t=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(t.pos,3));g.setIndex(t.idx);g.computeVertexNormals();g.computeBoundingSphere();return g;});
}

/** A weathered wooden pole in its own frame (x across the road, y up from the ground): shaft, crossarm, insulators,
 * the pin on top and the cable bracket, vertex-coloured. `transformer` adds the grey can on its side. */
export function poleGeometry(transformer:boolean){
 const {height:H,buried}=POWER_LINES,parts:THREE.BufferGeometry[]=[];
 const add=(g:THREE.BufferGeometry,color:number,x:number,y:number,z=0)=>{g.translate(x,y,z);const c=new THREE.Color(color),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(a,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));parts.push(g.index?g.toNonIndexed():g);};
 const wood=0x6a5d4f,porcelain=0xb9b7ae;
 add(new THREE.CylinderGeometry(.12,.17,H+buried,6,1,true),wood,0,(H-buried)/2);
 add(new THREE.BoxGeometry(2.5,.1,.1),wood,0,H-.55);
 for(const x of [-1.05,1.05])add(new THREE.CylinderGeometry(.04,.055,.22,4,1,true),porcelain,x,H-.42+.02);
 add(new THREE.CylinderGeometry(.04,.055,.26,4,1,true),porcelain,0,H+.2);
 add(new THREE.BoxGeometry(.22,.12,.12),0x3c3c3c,.14,H-3.4);
 if(transformer)add(new THREE.CylinderGeometry(.27,.27,.85,8),0x7f8483,.36,H-2.3);
 const n=parts.reduce((a,g)=>a+g.attributes.position.count,0),P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3);let o=0;
 for(const g of parts){g.computeVertexNormals();P.set(g.attributes.position.array as Float32Array,o*3);N.set(g.attributes.normal.array as Float32Array,o*3);C.set(g.attributes.color.array as Float32Array,o*3);o+=g.attributes.position.count;g.dispose();}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('color',new THREE.BufferAttribute(C,3));
 return g;
}

/** Each pole's placement as an instance matrix (yaw about the road, a slight lean). */
export function poleMatrix(p:Pole,out=new THREE.Matrix4()){
 return out.compose(new THREE.Vector3(p.x,p.y,p.z),new THREE.Quaternion().setFromEuler(new THREE.Euler(p.lean,p.yaw,p.lean*.6,'YXZ')),new THREE.Vector3(1,1,1));
}
