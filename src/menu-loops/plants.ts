import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rng} from './waves';
import {swayPatch,translucentPatch,type SwayUniforms} from './palm';

/**
 * Shrubs (glossy tropical leaves, optional hibiscus flowers), grass tufts and
 * fern clumps, all real geometry with per-vertex sway weights so they rustle
 * on the loop clock.
 */
type Buf={pos:number[];nor:number[];col:number[];sw:number[];idx:number[]};
const buf=():Buf=>({pos:[],nor:[],col:[],sw:[],idx:[]});
function toGeometry(b:Buf){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.nor,3));
 g.setAttribute('color',new T.Float32BufferAttribute(b.col,3));g.setAttribute('aSway',new T.Float32BufferAttribute(b.sw,3));g.setIndex(b.idx);return g;
}

/** One leaf: an ellipse folded along its midrib, curling down at the tip. */
function addLeaf(b:Buf,base:T.Vector3,dir:T.Vector3,up:T.Vector3,len:number,wid:number,color:T.Color,sway:number,phase:number,curl=.35,fold=.25){
 const side=new T.Vector3().crossVectors(dir,up).normalize(),n0=b.pos.length/3,SEG=5;
 const realUp=new T.Vector3().crossVectors(side,dir).normalize();
 for(let q=0;q<=SEG;q++){
  const u=q/SEG,w=wid*Math.sin(Math.PI*Math.min(1,u*1.05))*(u<.1?u*10*.6+.4:1);
  const p=base.clone().addScaledVector(dir,len*u).addScaledVector(realUp,-len*curl*u*u);
  const edgeDrop=realUp.clone().multiplyScalar(-w*fold);
  const a=p.clone().addScaledVector(side,-w).add(edgeDrop),c=p.clone().addScaledVector(side,w).add(edgeDrop);
  const n=realUp.clone().addScaledVector(dir,curl*u*1.6).normalize();
  b.pos.push(a.x,a.y,a.z,p.x,p.y,p.z,c.x,c.y,c.z);
  for(let z=0;z<3;z++){const k=z===1?1.08:.92;b.nor.push(n.x,n.y,n.z);b.col.push(color.r*k,color.g*k,color.b*k);b.sw.push(sway*(.6+.4*u),phase,u*.8);}
 }
 for(let q=0;q<SEG;q++){const a=n0+q*3,c=a+3;b.idx.push(a,c,a+1,a+1,c,c+1,a+1,c+1,a+2,a+2,c+1,c+2);}
}

/** Five-petal hibiscus facing `dir`. */
function addFlower(b:Buf,center:T.Vector3,dir:T.Vector3,size:number,petal:T.Color,throat:T.Color,phase:number,sway:number){
 const up=Math.abs(dir.y)>.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0);
 const s1=new T.Vector3().crossVectors(dir,up).normalize(),s2=new T.Vector3().crossVectors(s1,dir).normalize();
 for(let k=0;k<5;k++){
  const a=k/5*Math.PI*2,out=s1.clone().multiplyScalar(Math.cos(a)).addScaledVector(s2,Math.sin(a));
  const side=new T.Vector3().crossVectors(dir,out).normalize(),n0=b.pos.length/3,SEG=4;
  for(let q=0;q<=SEG;q++){
   const u=q/SEG,w=size*.55*Math.sin(Math.PI*(.2+.75*u)),cup=size*.45*(1-u)*(1-u);
   const p=center.clone().addScaledVector(out,size*u).addScaledVector(dir,size*.15*u*u-cup*.4);
   const pa=p.clone().addScaledVector(side,-w),pc=p.clone().addScaledVector(side,w);
   const col=throat.clone().lerp(petal,Math.min(1,u*2.2));
   b.pos.push(pa.x,pa.y,pa.z,p.x,p.y,p.z,pc.x,pc.y,pc.z);
   for(let z=0;z<3;z++){b.nor.push(dir.x,dir.y,dir.z);b.col.push(col.r,col.g,col.b);b.sw.push(sway,phase,.2);}
  }
  for(let q=0;q<SEG;q++){const a=n0+q*3,c=a+3;b.idx.push(a,c,a+1,a+1,c,c+1,a+1,c+1,a+2,a+2,c+1,c+2);}
 }
 // Stamen.
 const n0=b.pos.length/3,tip=center.clone().addScaledVector(dir,size*.9),s=size*.05;
 b.pos.push(center.x+s1.x*s,center.y+s1.y*s,center.z+s1.z*s,center.x-s1.x*s,center.y-s1.y*s,center.z-s1.z*s,tip.x,tip.y,tip.z);
 for(let z=0;z<3;z++){b.nor.push(dir.x,dir.y,dir.z);b.col.push(1,.8,.2);b.sw.push(sway,phase,0);}
 b.idx.push(n0,n0+1,n0+2);
}

export type ShrubOptions={seed:number;radius:number;height:number;leaves?:number;leafSize?:number;flowers?:number;flowerSize?:number;
 dark?:T.Color;light?:T.Color;petal?:T.Color;throat?:T.Color;sway?:number;
 /** Squash toward the ground (mounding) 0..1. */
 mound?:number;};

/** A mounded shrub: leaves on the outer shell of an ellipsoid, facing out. */
export function shrubGeometry(o:ShrubOptions){
 const r=rng(o.seed*31+7),b=buf(),fb=buf();
 const dark=o.dark??new T.Color(.03,.11,.03),light=o.light??new T.Color(.14,.32,.07);
 const n=o.leaves??900,ls=o.leafSize??.22;
 for(let i=0;i<n;i++){
  const u=r()*Math.PI*2,v=Math.acos(1-r()*1.15),k=Math.pow(.55+.45*r(),.5);
  const nrm=new T.Vector3(Math.sin(v)*Math.cos(u),Math.cos(v),Math.sin(v)*Math.sin(u));
  const p=new T.Vector3(nrm.x*o.radius*k,nrm.y*o.height*k,nrm.z*o.radius*k);
  const dir=nrm.clone().add(new T.Vector3((r()-.5)*1.2,.35+(r()-.5)*.6,(r()-.5)*1.2)).normalize();
  const up=nrm.clone().add(new T.Vector3(0,1.2,0)).normalize();
  const shade=Math.pow(k,1.5)*(.55+.45*Math.max(0,nrm.y));
  const c=dark.clone().lerp(light,Math.min(1,shade*.9+r()*.25));
  addLeaf(b,p,dir,up,ls*(.75+.5*r()),ls*.28*(.8+.4*r()),c,(o.sway??.25)*(.4+.6*k)*(.5+.5*nrm.y+.3),r()*6.28,.25+r()*.25);
 }
 const petal=o.petal??new T.Color(1,.42,.52),throat=o.throat??new T.Color(.85,.12,.25);
 for(let i=0;i<(o.flowers??0);i++){
  const u=r()*Math.PI*2,v=Math.acos(1-r()*.95);
  const nrm=new T.Vector3(Math.sin(v)*Math.cos(u),Math.cos(v),Math.sin(v)*Math.sin(u));
  const p=new T.Vector3(nrm.x*o.radius*1.01,nrm.y*o.height*1.01,nrm.z*o.radius*1.01);
  const pc=petal.clone().offsetHSL((r()-.5)*.03,0,(r()-.5)*.1);
  addFlower(fb,p,nrm.clone().add(new T.Vector3((r()-.5)*.6,.3,(r()-.5)*.6)).normalize(),(o.flowerSize??.09)*(.8+.4*r()),pc,throat,r()*6.28,(o.sway??.25)*.8);
 }
 return {leaves:toGeometry(b),flowers:fb.pos.length?toGeometry(fb):undefined};
}

/** Grass tufts scattered over a set of points; blades bend in the wind. */
export function grassGeometry(points:T.Vector3[],o:{seed:number;bladesPerTuft?:number;height?:number;width?:number;dark?:T.Color;light?:T.Color;sway?:number}){
 const r=rng(o.seed),b=buf(),dark=o.dark??new T.Color(.05,.16,.03),light=o.light??new T.Color(.25,.45,.09),h0=o.height??.35,w0=o.width??.012;
 for(const p of points){
  const n=o.bladesPerTuft??12;
  for(let i=0;i<n;i++){
   const a=r()*Math.PI*2,lean=.15+r()*.5,h=h0*(.6+.8*r()),w=w0*(.7+.6*r());
   const dir=new T.Vector3(Math.cos(a)*lean,1,Math.sin(a)*lean).normalize(),side=new T.Vector3(-Math.sin(a),0,Math.cos(a));
   const base=p.clone().add(new T.Vector3((r()-.5)*.12,0,(r()-.5)*.12));const n0=b.pos.length/3,SEG=3;
   const c=dark.clone().lerp(light,.3+r()*.7);
   for(let q=0;q<=SEG;q++){const u=q/SEG,pp=base.clone().addScaledVector(dir,h*u).add(new T.Vector3(Math.cos(a),0,Math.sin(a)).multiplyScalar(h*lean*u*u*.8)),ww=w*(1-u*.9);
    b.pos.push(pp.x-side.x*ww,pp.y,pp.z-side.z*ww,pp.x+side.x*ww,pp.y,pp.z+side.z*ww);
    for(let z=0;z<2;z++){b.nor.push(dir.x*.3,1,dir.z*.3);const k=.45+.55*u;b.col.push(c.r*k,c.g*k,c.b*k);b.sw.push((o.sway??.3)*u,r()*0+a*3,0);}}
   for(let q=0;q<SEG;q++){const a2=n0+q*2;b.idx.push(a2,a2+2,a2+1,a2+1,a2+2,a2+3);}
  }
 }
 return toGeometry(b);
}

/** A fern / bird's-nest clump: long arching leaves from one crown. */
export function fernGeometry(o:{seed:number;leaves?:number;length?:number;width?:number;dark?:T.Color;light?:T.Color;sway?:number}){
 const r=rng(o.seed),b=buf(),dark=o.dark??new T.Color(.04,.14,.03),light=o.light??new T.Color(.18,.4,.08);
 for(let i=0;i<(o.leaves??14);i++){
  const a=i*2.4+r()*.4,el=.5+r()*.6,dir=new T.Vector3(Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el)).normalize();
  addLeaf(b,new T.Vector3(),dir,new T.Vector3(0,1,0),(o.length??.9)*(.7+.5*r()),(o.width??.12)*(.8+.4*r()),dark.clone().lerp(light,r()),o.sway??.35,r()*6.28,.7,.15);
 }
 return toGeometry(b);
}

export function plantMaterials(sway:SwayUniforms,sun:{dir:T.Vector3;color:T.Color},o:{roughness?:number;translucency?:number;key?:string}={}){
 const color=swayPatch(translucentPatch(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:o.roughness??.45,metalness:0}),sun.dir,sun.color,o.translucency??.45),sway,'plant'+(o.key??''));
 const depth=swayPatch(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}),sway,'plantdepth');
 return {color,depth};
}

/** Merge many placed copies of a geometry (positions/rotations/scales). */
export function scatter(geo:T.BufferGeometry,placements:{p:T.Vector3;ry?:number;s?:number}[]){
 const parts=placements.map(({p,ry=0,s=1})=>geo.clone().applyMatrix4(new T.Matrix4().compose(p,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),ry),new T.Vector3(s,s,s))));
 return mergeGeometries(parts)!;
}

export function plantMesh(geo:T.BufferGeometry,mats:{color:T.Material;depth:T.Material}){
 const m=new T.Mesh(geo,mats.color);m.castShadow=m.receiveShadow=true;m.customDepthMaterial=mats.depth;return m;
}
