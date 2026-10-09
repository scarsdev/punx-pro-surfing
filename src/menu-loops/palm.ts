import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rng} from './waves';
import {canvasTexture} from './kit';

/**
 * Hero coconut palms for the menu loops: a ringed, curving trunk and a crown
 * of arching fronds built leaflet by leaflet (each leaflet a drooping, keeled
 * strip), so close-ups hold up. Fronds sway on the loop clock; shadows sway
 * with them (shared vertex code in the depth material).
 */
export type PalmOptions={
 seed:number;height:number;
 /** Lean direction (radians, around y) and how far the top sits off the base (m). */
 leanDir?:number;lean?:number;
 /** Extra mid-trunk bow (m) for the classic beach curve. */
 bow?:number;
 fronds?:number;frondLength?:number;droop?:number;
 trunkRadius?:number;
 /** Leaf colours: base (dark) and tip/highlight. */
 leafDark?:T.Color;leafLight?:T.Color;
 /** Some old fronds go gold/brown. */
 oldFronds?:number;
 trunkColor?:T.Color;
 coconuts?:boolean;
 /** Sway amplitude (m at frond tips). */
 sway?:number;
};

export type SwayUniforms={uTime:{value:number};uLoop:{value:number};uWind:{value:T.Vector3};uSway:{value:number}};

/** GLSL shared by the colour and depth materials: displaces by aSway =
 * (along-frond 0..1, phase, flutter weight). */
const SWAY_VERTEX=/* glsl */`
 {
  float ph=6.2831853*uTime/uLoop;
  float s=aSway.x;
  float bend=s*s;
  vec3 wind=uWind*uSway;
  transformed+=wind*bend*(.65*sin(ph+aSway.y)+.35*sin(2.*ph+aSway.y*1.7));
  transformed.y+=-abs(uSway)*bend*.25*(.5+.5*sin(ph*2.+aSway.y));
  transformed+=normal*aSway.z*uSway*.12*sin(ph*3.+aSway.y*5.+position.x*3.);
 }
`;
export function swayPatch(material:T.Material,uniforms:SwayUniforms,extraKey=''){
 const prior=material.onBeforeCompile;
 material.onBeforeCompile=(shader,r)=>{
  prior?.call(material,shader,r);
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aSway;uniform float uTime,uLoop,uSway;uniform vec3 uWind;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\n'+SWAY_VERTEX);
 };
 const key='ml-sway|'+extraKey+(prior?prior.toString():'');
 material.customProgramCacheKey=()=>key;
 return material;
}

/** Backlit leaves glow: light passing through thin leaves. */
export function translucentPatch(material:T.MeshStandardMaterial,sunDir:T.Vector3,sunColor:T.Color,amount=.6){
 const prior=material.onBeforeCompile;
 material.onBeforeCompile=(shader,r)=>{
  prior?.call(material,shader,r);
  shader.uniforms.uTransDir={value:sunDir};shader.uniforms.uTransColor={value:sunColor};shader.uniforms.uTransAmt={value:amount};
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uTransDir,uTransColor;uniform float uTransAmt;')
   .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    {vec3 Lv=normalize((viewMatrix*vec4(uTransDir,0.)).xyz);
     float back=max(dot(-normal,Lv),0.)*(.4+.6*pow(max(dot(normalize(vViewPosition),-Lv),0.),2.));
     reflectedLight.directDiffuse+=diffuseColor.rgb*uTransColor*back*uTransAmt;}`);
 };
 const key='ml-trans|'+(prior?prior.toString():'');
 material.customProgramCacheKey=()=>key;
 return material;
}

let barkTex:T.Texture|undefined;
export function barkTexture(){
 if(barkTex)return barkTex;
 barkTex=canvasTexture(256,1024,g=>{
  const r=rng(77);
  g.fillStyle='#9a8a74';g.fillRect(0,0,256,1024);
  for(let i=0;i<4000;i++){const x=r()*256,y=r()*1024,l=8+r()*40,c=110+r()*80|0;g.strokeStyle=`rgba(${c},${c*.9|0},${c*.75|0},.35)`;g.lineWidth=1+r()*2;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*3,y+l);g.stroke();}
  for(let y=0;y<1024;y+=26+r()*10){
   const grad=g.createLinearGradient(0,y,0,y+12);grad.addColorStop(0,'rgba(40,30,22,.85)');grad.addColorStop(.5,'rgba(60,48,36,.5)');grad.addColorStop(1,'rgba(200,185,160,.25)');
   g.fillStyle=grad;g.beginPath();g.moveTo(0,y);for(let x=0;x<=256;x+=16)g.lineTo(x,y+Math.sin(x*.05+y)*3+(r()-.5)*2);g.lineTo(256,y+12);g.lineTo(0,y+12);g.fill();
  }
 });
 return barkTex;
}

export function createPalm(o:PalmOptions,sway:SwayUniforms,sun:{dir:T.Vector3;color:T.Color}){
 const r=rng(o.seed*7919+13);
 const H=o.height,leanDir=o.leanDir??r()*Math.PI*2,lean=o.lean??H*.18,bow=o.bow??H*.06;
 const dir=new T.Vector3(Math.cos(leanDir),0,Math.sin(leanDir));
 const pts=[0,.25,.5,.75,1].map(t=>new T.Vector3().addScaledVector(dir,lean*Math.pow(t,1.6)+bow*Math.sin(t*Math.PI)).setY(H*t));
 const curve=new T.CatmullRomCurve3(pts);
 const r0=o.trunkRadius??.17;
 // Trunk: tapered tube with a flared base.
 const segs=48,rad=14,tp:number[]=[],tn:number[]=[],tu:number[]=[],ti:number[]=[];
 const frames=curve.computeFrenetFrames(segs,false);
 for(let i=0;i<=segs;i++){
  const t=i/segs,p=curve.getPointAt(t),N=frames.normals[i],B=frames.binormals[i];
  const radius=r0*(1-.38*t)*(1+.55*Math.exp(-t*30))*(1+.04*Math.sin(t*90));
  for(let j=0;j<=rad;j++){
   const a=j/rad*Math.PI*2,nx=Math.cos(a),ny=Math.sin(a);
   const n=new T.Vector3().addScaledVector(N,nx).addScaledVector(B,ny);
   tp.push(p.x+n.x*radius,p.y+n.y*radius,p.z+n.z*radius);tn.push(n.x,n.y,n.z);tu.push(j/rad,t*H/1.2);
  }
 }
 for(let i=0;i<segs;i++)for(let j=0;j<rad;j++){const a=i*(rad+1)+j,b=a+rad+1;ti.push(a,b,a+1,b,b+1,a+1);}
 const trunkGeo=new T.BufferGeometry();trunkGeo.setAttribute('position',new T.Float32BufferAttribute(tp,3));trunkGeo.setAttribute('normal',new T.Float32BufferAttribute(tn,3));trunkGeo.setAttribute('uv',new T.Float32BufferAttribute(tu,2));trunkGeo.setIndex(ti);
 const trunkSway=new Float32Array(tp.length);for(let i=0;i<tp.length/3;i++){trunkSway[i*3]=Math.pow(tp[i*3+1]/H,2)*.18;trunkSway[i*3+1]=o.seed;}
 trunkGeo.setAttribute('aSway',new T.BufferAttribute(trunkSway,3));

 // Crown.
 const top=curve.getPointAt(1),tangent=curve.getTangentAt(1);
 const count=o.fronds??16,L=o.frondLength??H*.42,droop=o.droop??1;
 const dark=o.leafDark??new T.Color(.05,.16,.04),light=o.leafLight??new T.Color(.2,.42,.1),old=new T.Color(.42,.33,.12);
 const pos:number[]=[],nor:number[]=[],col:number[]=[],sw:number[]=[],idx:number[]=[];
 const tmpA=new T.Vector3(),tmpB=new T.Vector3();
 for(let f=0;f<count;f++){
  const whorl=f%3,az=f*2.39996+r()*.3;
  // Upper fronds rise, lower ones droop.
  const elev=[.75,.3,-.15][whorl]+(r()-.5)*.25;
  const len=L*(whorl===0?.78:1)*(.9+.2*r());
  const isOld=r()<(o.oldFronds??.08)&&whorl===2;
  const h=new T.Vector3(Math.cos(az),0,Math.sin(az)),side=new T.Vector3(-h.z,0,h.x);
  const phase=r()*6.28;
  const sag=(whorl===2?1.35:whorl===1?1:.6)*droop;
  const rachis=(s:number)=>{const x=len*s*Math.cos(elev),y=len*s*Math.sin(elev)-sag*len*.55*s*s;return top.clone().addScaledVector(h,x).add(new T.Vector3(0,y,0)).addScaledVector(tangent,.1);};
  const rachisDir=(s:number)=>rachis(Math.min(1,s+.01)).sub(rachis(Math.max(0,s-.01))).normalize();
  const leaflets=Math.round(60+r()*16);
  const twist=(r()-.5)*.6;
  for(let side2=-1;side2<=1;side2+=2){
   for(let k=0;k<leaflets;k++){
    const s=.07+.93*k/leaflets+(r()-.5)*.008;
    const base=rachis(s),rd=rachisDir(s);
    const up=new T.Vector3().crossVectors(rd,side).normalize().multiplyScalar(-1);
    const sideRot=side.clone().applyAxisAngle(rd,twist*s);
    const ll=len*.36*Math.pow(Math.sin(Math.PI*(.12+.82*s)),.8)*(.85+.3*r())*(1-.55*s*s);
    const out=sideRot.clone().multiplyScalar(side2).multiplyScalar(Math.cos(.55)).addScaledVector(rd,Math.sin(.55)+.15).addScaledVector(up,.28).normalize();
    const w=Math.max(.012,ll*.07);
    const c=isOld?old.clone().lerp(new T.Color(.25,.18,.06),r()*.5):dark.clone().lerp(light,Math.pow(s,.8)*.6+r()*.35);
    const n0=pos.length/3,SEG=4;
    for(let q=0;q<=SEG;q++){
     const u=q/SEG;
     const p=base.clone().addScaledVector(out,ll*u).add(new T.Vector3(0,-ll*.45*u*u*(.6+.6*s)*droop,0));
     const width=w*Math.sin(Math.PI*(.15+.8*u))*(1-u*.6);
     const wdir=tmpA.crossVectors(out,up).normalize();
     const keel=up.clone().multiplyScalar(width*.35);
     const a=p.clone().addScaledVector(wdir,-width).add(keel),b=p.clone().addScaledVector(wdir,width).add(keel);
     const nn=tmpB.crossVectors(wdir,out).normalize();if(nn.y<0)nn.negate();
     pos.push(a.x,a.y,a.z,b.x,b.y,b.z,p.x,p.y,p.z);
     for(let z=0;z<3;z++){nor.push(nn.x,nn.y,nn.z);const sh=z===2?.8:1;col.push(c.r*sh,c.g*sh,c.b*sh);sw.push(Math.min(1,s*.85+u*.25),phase+s*1.2,u);}
    }
    for(let q=0;q<SEG;q++){const a=n0+q*3,b=a+3;idx.push(a,b,a+2,b,b+2,a+2,a+1,a+2,b+1,b+1,a+2,b+2);}
   }
  }
  // Rachis as a thin strip.
  const n0=pos.length/3,RS=12;
  for(let q=0;q<=RS;q++){const s=q/RS,p=rachis(s),w=.035*(1-s*.8),rd=rachisDir(s),wd=tmpA.crossVectors(rd,new T.Vector3(0,1,0)).normalize();
   pos.push(p.x-wd.x*w,p.y-wd.y*w,p.z-wd.z*w,p.x+wd.x*w,p.y+wd.y*w,p.z+wd.z*w);for(let z=0;z<2;z++){nor.push(0,1,0);col.push(.32,.3,.14);sw.push(s*.85,phase+s*1.2,0);}}
  for(let q=0;q<RS;q++){const a=n0+q*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}
 }
 const leafGeo=new T.BufferGeometry();leafGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3));leafGeo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
 leafGeo.setAttribute('color',new T.Float32BufferAttribute(col,3));leafGeo.setAttribute('aSway',new T.Float32BufferAttribute(sw,3));leafGeo.setIndex(idx);

 const leafMat=swayPatch(translucentPatch(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.5,metalness:0,envMapIntensity:.8}),sun.dir,sun.color,.55),sway,'leaf');
 const leafDepth=swayPatch(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}),sway,'leafdepth');
 const trunkMat=swayPatch(new T.MeshStandardMaterial({map:barkTexture(),bumpMap:barkTexture(),bumpScale:2.5,color:o.trunkColor??new T.Color(.85,.8,.72),roughness:.9}),sway,'trunk');
 const trunkDepth=swayPatch(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),sway,'trunkdepth');

 const group=new T.Group();
 const trunk=new T.Mesh(trunkGeo,trunkMat);trunk.castShadow=trunk.receiveShadow=true;trunk.customDepthMaterial=trunkDepth;
 const leaves=new T.Mesh(leafGeo,leafMat);leaves.castShadow=leaves.receiveShadow=true;leaves.customDepthMaterial=leafDepth;
 group.add(trunk,leaves);
 if(o.coconuts!==false){
  const parts:T.BufferGeometry[]=[];for(let i=0;i<6;i++){const g=new T.SphereGeometry(.12,10,8);const a=i*1.1+r();g.scale(1,1.15,1);g.translate(top.x+Math.cos(a)*.18,top.y-.12-r()*.12,top.z+Math.sin(a)*.18);parts.push(g);}
  const nuts=mergeGeometries(parts)!;const ns=new Float32Array(nuts.attributes.position.count*3);for(let i=0;i<ns.length/3;i++){ns[i*3]=.18;ns[i*3+1]=o.seed;}nuts.setAttribute('aSway',new T.BufferAttribute(ns,3));
  const nutMesh=new T.Mesh(nuts,swayPatch(new T.MeshStandardMaterial({color:new T.Color(.32,.3,.1),roughness:.6}),sway,'nut'));nutMesh.castShadow=true;nutMesh.customDepthMaterial=trunkDepth;group.add(nutMesh);
 }
 group.userData.top=top;
 return group;
}

export function swayUniforms(time:{value:number},loop:number,wind=new T.Vector3(1,0,.3).normalize(),amount=.25):SwayUniforms{
 return {uTime:time,uLoop:{value:loop},uWind:{value:wind},uSway:{value:amount}};
}
