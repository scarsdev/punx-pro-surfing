import * as T from 'three';
import {createMulletGeometry,stubbleAt,type HeadFit,type SurferLook} from './surfer-looks';

/** The punk / hillbilly parts of a surfer's look (user, 24 Nov 2026: "weird haircuts, tattoos, scars, jean shorts,
 * hillbilly clothing, goatees, beards, and character"), all drawn by the game on its own body: nobody's likeness, no
 * band's or brand's mark. Each is built for a body from its skin at rest and rides its skeleton, so it is the same at
 * player select and on the wave. */
export type HairCut='crop'|'none'|'mohawk'|'bihawk'|'spikes';
export type HairBack='rat-tail'|'skullet';
export type Beard='goatee'|'full'|'chops'|'handlebar'|'chinstrap'|'long';
export type Ink='sleeve-l'|'sleeve-r'|'bands-l'|'bands-r'|'shins'|'chest'|'back-web'|'neck'|'bolts'|'belly-star';
export type Scar='brow'|'cheek'|'chest'|'bite';
export type Top='singlet'|'flannel'|'overalls';
export interface LookParts {
 /** The hair on top (a crop, as modelled, when there is hair and nothing is said). */cut?:HairCut;
 /** Dyed ends of a mohawk or spikes (their roots are the hair's colour). */tips?:number;
 /** Long at the back, other than the mullet. */back?:HairBack;
 /** A shaved scalp's shadow (its colour), dyed spots over it. */buzz?:{color:number;spots?:number};
 /** The colour he was born with, where the hair is dyed: brows, beard, stubble. */roots?:number;
 beard?:Beard;ink?:readonly Ink[];scars?:readonly Scar[];
 /** Sunburnt: nose, cheekbones, the back of the neck and the tops of the shoulders. */burn?:boolean;
 /** His skin beside the body's own (a tint: 0xffffff as it is). */skin?:number;
 /** A trucker cap: its front panel and its mesh back and brim. No mark on it. */cap?:{front:number;back:number};
 /** Worn over the chest. */top?:{style:Top;color:number;color2:number};
}

const step=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp;
const hash=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
type Points=T.BufferAttribute|T.InterleavedBufferAttribute;
/** A joint of the body at rest, in its skin's own space (whatever pose it is in now). */
function restJoint(body:T.SkinnedMesh,name:string){
 const i=body.skeleton.bones.findIndex(b=>b.name===name);if(i<0)return undefined;
 return new T.Vector3().setFromMatrixPosition(new T.Matrix4().copy(body.skeleton.boneInverses[i]).invert()).applyMatrix4(new T.Matrix4().copy(body.bindMatrix).invert());
}
/** The middle of the head: between the ears, a little above the eyes. */
const headCentre=(head:HeadFit)=>new T.Vector3(0,head.eyes[0]+.015*head.scale,head.eyes[1]-.081*head.scale);
/** How far the scalp reaches from the head's middle, by direction (unit, +z the face): from the skin at rest. */
export function scalpReach(points:Points,head:HeadFit){
 const k=head.scale,c=headCentre(head),NE=14,NA=36,map=new Float32Array(NE*NA);
 const cell=(d:T.Vector3)=>[clamp(Math.floor((Math.asin(clamp(d.y,-1,1))+.6)/(Math.PI/2+.6)*NE),0,NE-1),(Math.floor((Math.atan2(d.x,d.z)/(Math.PI*2)+.5)*NA)%NA+NA)%NA];
 const v=new T.Vector3();
 for(let i=0;i<points.count;i++){
  v.fromBufferAttribute(points,i).sub(c);const r=v.length();if(r>.14*k||r<.03*k)continue;
  v.divideScalar(r);if(v.y<-.5)continue;const [e,a]=cell(v);if(r>map[e*NA+a])map[e*NA+a]=r;
 }
 // (Low-poly skin leaves cells empty: each takes the fullest of its neighbours.)
 const wide=map.map((_,i)=>{const e=Math.floor(i/NA),a=i%NA;let r=0;for(let de=-1;de<=1;de++)for(let da=-2;da<=2;da++)r=Math.max(r,map[clamp(e+de,0,NE-1)*NA+(a+da+NA)%NA]);return r||.092*k;});
 return (d:T.Vector3)=>{const [e,a]=cell(d);return wide[e*NA+a];};
}
/** Bind a part made in the body's rest space to one of its bones, whole. */
function ride(geometry:T.BufferGeometry,material:T.Material,body:T.SkinnedMesh,bone:string,name:string){
 const count=geometry.getAttribute('position').count,joint=Math.max(0,body.skeleton.bones.findIndex(b=>b.name===bone));
 if(!geometry.getAttribute('skinIndex')){
  const indices=new Uint16Array(count*4),weights=new Float32Array(count*4);
  for(let i=0;i<count;i++){indices[i*4]=joint;weights[i*4]=1;}
  geometry.setAttribute('skinIndex',new T.BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
 }
 const mesh=new T.SkinnedMesh(geometry,material);mesh.name=name;mesh.frustumCulled=false;mesh.castShadow=true;
 mesh.position.copy(body.position);mesh.quaternion.copy(body.quaternion);mesh.scale.copy(body.scale);
 body.parent!.add(mesh);mesh.bind(body.skeleton,body.bindMatrix);
 return mesh;
}
class Builder {
 pos:number[]=[];uv:number[]=[];color:number[]=[];index:number[]=[];
 get count(){return this.pos.length/3;}
 add(p:T.Vector3,c:T.Color,u=.3,v=.6){this.pos.push(p.x,p.y,p.z);this.color.push(c.r,c.g,c.b);this.uv.push(u,v);return this.count-1;}
 quad(a:number,b:number,c:number,d:number){this.index.push(a,b,c,a,c,d);}
 build(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));g.setAttribute('color',new T.Float32BufferAttribute(this.color,3));
  g.setIndex(this.index);g.computeVertexNormals();return g;
 }
}
/** A mohawk: a crest of hair stood up along the middle of the scalp from the hairline over the crown to the nape, its
 * top edge cut to points. `offset` (m) and `lean` (rad) set it off the middle: one each side is a bihawk. */
export function createCrestGeometry(points:Points,head:HeadFit,root:T.Color,tip:T.Color,{height=.11,offset=0,lean=0,points:teeth=9,from=.5,to=3.25}={}){
 const k=head.scale,c=headCentre(head),reach=scalpReach(points,head),b=new Builder(),N=72,dir=new T.Vector3(),out=new T.Vector3(),across=new T.Vector3(1,0,0);
 for(let s=0;s<=N;s++){
  const t=s/N,a=from+(to-from)*t;
  dir.set(offset/(.09*k),Math.sin(a),Math.cos(a)).normalize();
  const base=c.clone().addScaledVector(dir,reach(dir)-.004*k);
  // Tall over the crown, down to the scalp at the hairline and the nape; cut to points along its edge.
  const tooth=1-Math.abs(2*((t*teeth)%1)-1),rise=height*k*Math.pow(Math.sin(Math.PI*clamp(t*1.04,0,1)),.5)*(.42+.58*Math.pow(tooth,.8));
  out.set(Math.sin(lean)*Math.sign(offset||1),Math.sin(a)*Math.cos(lean),Math.cos(a)*Math.cos(lean)).normalize();
  const top=base.clone().addScaledVector(out,rise),thick=.013*k,u=.2+hash(s)*.4,shade=.85+.3*hash(s+40);
  const r=root.clone().multiplyScalar(shade),e=tip.clone().multiplyScalar(shade);
  const i=b.add(base.clone().addScaledVector(across,-thick),r,u,.5);b.add(top.clone().addScaledVector(across,-.0025*k),e,u,.5+rise*4);
  b.add(top.clone().addScaledVector(across,.0025*k),e,u+.05,.5+rise*4);b.add(base.clone().addScaledVector(across,thick),r,u+.05,.5);
  if(s){const p=i-4;b.quad(p,p+1,i+1,i);b.quad(p+1,p+2,i+2,i+1);b.quad(p+2,p+3,i+3,i+2);}
 }
 return b.build();
}
/** Liberty spikes: cones of hair stood straight off the scalp, all over. */
export function createSpikesGeometry(points:Points,head:HeadFit,root:T.Color,tip:T.Color,length=.115){
 const k=head.scale,c=headCentre(head),reach=scalpReach(points,head),b=new Builder(),dir=new T.Vector3(),SIDES=7;
 // Rows over the head: along the middle, then down each side.
 const rows:[number,number,number,number][]=[[0,6,.55,3.0],[.55,5,.7,2.85],[-.55,5,.7,2.85],[1.05,4,.95,2.6],[-1.05,4,.95,2.6]];
 let seed=0;
 for(const [side,count,from,to] of rows)for(let i=0;i<count;i++){
  const a=from+(to-from)*(i+.5+(hash(seed+3)-.5)*.3)/count,tilt=side+(hash(seed+9)-.5)*.16;seed++;
  dir.set(Math.sin(tilt),Math.sin(a)*Math.cos(tilt),Math.cos(a)*Math.cos(tilt)).normalize();
  const base=c.clone().addScaledVector(dir,reach(dir)-.006*k),len=length*k*(.8+.4*hash(seed)),top=base.clone().addScaledVector(dir,len);
  const x=new T.Vector3(0,1,0).cross(dir);if(x.lengthSq()<1e-4)x.set(1,0,0);x.normalize();const y=dir.clone().cross(x),first=b.count,shade=.85+.3*hash(seed+20);
  for(let j=0;j<=SIDES;j++){const p=j/SIDES*Math.PI*2;b.add(base.clone().addScaledVector(x,Math.cos(p)*.021*k).addScaledVector(y,Math.sin(p)*.021*k),root.clone().multiplyScalar(shade),.2+j*.03,.5);b.add(top,tip.clone().multiplyScalar(shade),.2+j*.03,.9);}
  for(let j=0;j<SIDES;j++){const q=first+j*2;b.index.push(q,q+2,q+1);}
 }
 return b.build();
}
/** A long beard: locks hung from the jaw and chin down onto the chest. */
export function createBeardLocksGeometry(head:HeadFit,color:T.Color,length=.15){
 const k=head.scale,[eyeY,eyeZ]=head.eyes,b=new Builder(),SEG=7,SIDES=5;
 for(let layer=0;layer<2;layer++)for(let i=0;i<9;i++){
  const f=(i+.5)/9*2-1,seed=layer*50+i,len=length*k*(1-.5*f*f)*(.8+.4*hash(seed))*(layer?.75:1),wide=(.017-.004*layer)*k;
  const rootX=f*.05*k,rootY=eyeY-(.112-.022*f*f)*k,rootZ=eyeZ+(.012-.058*f*f+.008*layer)*k,first=b.count,shade=.75+.4*hash(seed+7);
  for(let s=0;s<=SEG;s++){
   const t=s/SEG,girth=(t<.15?.6+2.6*t:1-.75*Math.pow((t-.15)/.85,1.6))*wide;
   const centre=new T.Vector3(rootX*(1-.25*t)+Math.sin(t*5+seed)*.004*k,rootY-len*t,rootZ+(.016*Math.sin(t*Math.PI)-.012*t)*k);
   for(let j=0;j<=SIDES;j++){const p=j/SIDES*Math.PI*2;b.add(centre.clone().add(new T.Vector3(Math.cos(p)*girth,0,Math.sin(p)*girth*.8)),color.clone().multiplyScalar(shade*(.8+.35*t)),.2+hash(seed)*.4+j*.02,.5+t*.3);}
  }
  for(let s=0;s<SEG;s++)for(let j=0;j<SIDES;j++){const a=first+s*(SIDES+1)+j,c=a+SIDES+1;b.quad(a,c,c+1,a+1);}
 }
 return b.build();
}
/** A trucker cap: a tall front panel, a mesh back and a flat brim, sat back on the head. Plain: no mark on it. */
export function createCapGeometry(head:HeadFit,front:T.Color,back:T.Color){
 const k=head.scale,b=new Builder(),ROWS=8,NA=28,centre=new T.Vector3(0,head.eyes[0]+.042*k,head.eyes[1]-.08*k),tilt=new T.Euler(-.12,0,0);
 const place=(p:T.Vector3)=>p.applyEuler(tilt).add(centre);
 for(let r=0;r<=ROWS;r++)for(let a=0;a<=NA;a++){
  const el=r/ROWS*Math.PI/2,az=a/NA*Math.PI*2,forward=Math.max(0,Math.cos(az));
  // The front panel stands taller and squarer than the back.
  const square=1+.1*Math.pow(forward,2)*Math.sin(el*2),p=new T.Vector3(Math.sin(az)*Math.cos(el)*.101*k*square,Math.pow(Math.sin(el),.85)*(.076+.014*forward)*k,Math.cos(az)*Math.cos(el)*.123*k*square);
  const panel=Math.cos(az)>.55,mesh=!panel&&(Math.floor(a*2)+Math.floor(r*2))%2===0;
  b.add(place(p),(panel?front:back).clone().multiplyScalar(panel?1:mesh?.82:1),.5,.5);
 }
 for(let r=0;r<ROWS;r++)for(let a=0;a<NA;a++){const i=r*(NA+1)+a,j=i+NA+1;b.quad(i,i+1,j+1,j);}
 // The brim: out from the front of the band, rounded, dipping a little.
 const BR=6,BA=12,first=b.count;
 for(let r=0;r<=BR;r++)for(let a=0;a<=BA;a++){
  const f=a/BA*2-1,az=f*.95,out=r/BR,edge=.12*k*Math.pow(1-f*f*.5,.8);
  b.add(place(new T.Vector3(Math.sin(az)*(.101*k+out*.016*k),.004*k-.004*k*out*out,Math.cos(az)*.123*k+out*edge)),back.clone().multiplyScalar(1.15-.2*out),.5,.5);
 }
 for(let r=0;r<BR;r++)for(let a=0;a<BA;a++){const i=first+r*(BA+1)+a,j=i+BA+1;b.quad(i,j,j+1,i+1);}
 return b.build();
}

/** Where a shaved scalp's shadow shows (0-1), the body at rest: above the hairline, round to the nape. */
export function scalpAt(x:number,y:number,z:number,head:HeadFit){
 const k=head.scale,dy=(y-head.eyes[0])/k,dz=(z-head.eyes[1])/k;
 if(dy>.2||Math.hypot(x/k,dy-.02,dz+.08)>.14)return 0;
 const line:[number,number][]=[[-.2,-.06],[-.13,-.055],[-.1,.02],[-.06,.032],[-.02,.068],[.08,.078]];
 let edge=line[0][1];for(let i=1;i<line.length;i++)if(dz>line[i-1][0])edge=T.MathUtils.lerp(line[i-1][1],line[i][1],clamp((dz-line[i-1][0])/(line[i][0]-line[i-1][0]),0,1));
 return step(dy,edge-.004,edge+.012);
}
/** How much beard grows at a point of the face (0-1), by its cut. */
export function beardAt(cut:Beard,x:number,y:number,z:number,head:HeadFit){
 const k=head.scale,dy=(y-head.eyes[0])/k,dz=(z-head.eyes[1])/k,ax=Math.abs(x)/k,all=stubbleAt(x,y,z,head);
 if(cut==='full'||cut==='long')return all;
 if(cut==='goatee')return all*(1-step(ax,.026,.036))*(1-step(dy,-.052,-.046));
 if(cut==='chops')return all*step(ax,.036,.046)*(1-step(dz,-.012,.004));
 if(cut==='chinstrap')return all*Math.max(1-step(dy,-.116,-.104),step(ax,.05,.058)*(1-step(dz,-.03,-.02)));
 // A handlebar: across the top lip and down both sides of the mouth to the jaw.
 return all*Math.max((1-step(ax,.034,.042))*step(dy,-.078,-.07)*(1-step(dy,-.05,-.044)),step(ax,.02,.026)*(1-step(ax,.036,.042))*(1-step(dy,-.06,-.05)));
}
const BEARD_DEPTH:Record<Beard,number>={goatee:.009,full:.013,long:.014,chops:.012,chinstrap:.004,handlebar:.008};

/** A layer over the body's own skin, riding the same bones: the skin again (its attributes shared), with what each
 * point carries (`layer`, four numbers) and a shader that turns it into hair, ink or cloth. */
function skinLayer(body:T.SkinnedMesh,name:string,layer:Float32Array,material:T.MeshStandardMaterial,code:{uniforms?:Record<string,T.IUniform>;lift:string;head?:string;paint:string},key:string){
 const source=body.geometry,pos=source.getAttribute('position'),index=source.index,kept:number[]=[],corners=index?index.count:pos.count,at=(i:number)=>index?index.getX(i):i;
 const any=(i:number)=>layer[i*4]||layer[i*4+1]||layer[i*4+2]||layer[i*4+3];
 for(let i=0;i<corners;i+=3){const a=at(i),b=at(i+1),c=at(i+2);if(any(a)||any(b)||any(c))kept.push(a,b,c);}
 const geometry=new T.BufferGeometry();
 for(const n of ['position','normal','skinIndex','skinWeight'])geometry.setAttribute(n,source.getAttribute(n));
 geometry.setAttribute('layer',new T.BufferAttribute(layer,4));geometry.setIndex(kept);
 // (Stood off the skin along its normal at rest: by here three's own `objectNormal` is already posed, the point not yet.)
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,code.uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 layer;varying vec4 vLayer;varying vec3 vRest;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>\nvLayer=layer;vRest=position;transformed+=normalize(normal)*(${code.lift});`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec4 vLayer;varying vec3 vRest;
float lookHash(vec3 p){return fract(sin(dot(floor(p),vec3(127.1,311.7,74.7)))*43758.5453);}
float lookSeg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
${code.head??''}`).replace('#include <color_fragment>',`#include <color_fragment>\n{${code.paint}}`);
 };
 material.customProgramCacheKey=()=>'look-layer-'+key;
 const mesh=new T.SkinnedMesh(geometry,material);mesh.name=name;mesh.frustumCulled=false;mesh.renderOrder=1;
 mesh.position.copy(body.position);mesh.quaternion.copy(body.quaternion);mesh.scale.copy(body.scale);
 body.parent!.add(mesh);mesh.bind(body.skeleton,body.bindMatrix);
 return mesh;
}
const overSkin=(color:T.ColorRepresentation)=>new T.MeshStandardMaterial({color,roughness:.9,metalness:0,transparent:true,depthWrite:false});
const eachPoint=(body:T.SkinnedMesh,fill:(x:number,y:number,z:number,i:number,out:Float32Array)=>void)=>{
 const pos=body.geometry.getAttribute('position'),layer=new Float32Array(pos.count*4);
 for(let i=0;i<pos.count;i++)fill(pos.getX(i),pos.getY(i),pos.getZ(i),i,layer);
 return layer;
};
/** A shaved scalp: the shadow of hair cut to the skin, with dyed spots if he has them. */
function createBuzz(body:T.SkinnedMesh,head:HeadFit,color:number,spots?:number){
 const layer=eachPoint(body,(x,y,z,i,out)=>{out[i*4]=scalpAt(x,y,z,head);});
 return skinLayer(body,'Look buzz',layer,overSkin(color),{lift:'.0012',uniforms:{buzzSpots:{value:new T.Color(spots??color)},buzzSpotted:{value:spots===undefined?0:1}},
  head:'uniform vec3 buzzSpots;uniform float buzzSpotted;',
  paint:`vec3 cell=vRest*2600.;float fine=clamp(1.-length(fwidth(cell))*.45,0.,1.),speck=step(.22,lookHash(cell));
 vec3 q=vRest*52.;float blot=sin(q.x*1.7+sin(q.y*2.3+q.z))*sin(q.y*1.9+sin(q.z*2.1+q.x))*sin(q.z*1.6+q.x*.7);
 diffuseColor.rgb=mix(diffuseColor.rgb,buzzSpots,buzzSpotted*smoothstep(.18,.26,blot));
 diffuseColor.a*=vLayer.x*mix(.8,speck,fine)*.92;`},`buzz`);
}
function createBeard(body:T.SkinnedMesh,head:HeadFit,cut:Beard,color:T.Color){
 const layer=eachPoint(body,(x,y,z,i,out)=>{out[i*4]=beardAt(cut,x,y,z,head);});
 const material=new T.MeshStandardMaterial({color,roughness:.85,metalness:0});
 const mesh=skinLayer(body,'Look beard',layer,material,{lift:`layer.x*${BEARD_DEPTH[cut].toFixed(4)}*${head.scale.toFixed(3)}`,
  paint:`float strand=lookHash(vec3(vRest.x*900.+vRest.z*700.,vRest.y*110.,7.)),edge=lookHash(vRest*1500.);
 if(vLayer.x+(edge-.5)*.22<.42)discard;
 diffuseColor.rgb*=.62+.7*strand;`},'beard');
 mesh.castShadow=true;return mesh;
}
/** Ink, scars and sunburn, in one layer over the whole skin. Stamps are flat designs pressed on from the front, the
 * back or a side: drawn by the game, none of them anybody's mark. */
const STAMPS=10;
type Stamp={at:T.Vector3;size:number;kind:number;turn?:number;plane?:number;scar?:boolean};
function createMarks(body:T.SkinnedMesh,head:HeadFit,look:LookParts){
 const ink=new Set(look.ink??[]),scars=new Set(look.scars??[]),bones=body.skeleton.bones,g=body.geometry,pos=g.getAttribute('position'),normal=g.getAttribute('normal'),si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight');
 const neck=restJoint(body,'neck_01'),pelvis=restJoint(body,'pelvis'),shoulder=restJoint(body,'upperarm_l');
 if(!neck||!pelvis||!shoulder)return undefined;
 const k=head.scale,[eyeY,eyeZ]=head.eyes,tall=neck.y-pelvis.y,middleZ=(neck.z+pelvis.z)/2;
 // Each limb's line at rest: shoulder to elbow to wrist, knee to ankle.
 const limb=(names:string[])=>names.map(n=>({index:bones.findIndex(b=>b.name===n),at:restJoint(body,n)}));
 const limbs={l:limb(['upperarm_l','lowerarm_l','hand_l']),r:limb(['upperarm_r','lowerarm_r','hand_r']),cl:limb(['calf_l','foot_l']),cr:limb(['calf_r','foot_r'])};
 const p=new T.Vector3();
 /** [share of this point on the limb, metres along it from its first joint]. */
 const along=(i:number,chain:{index:number;at?:T.Vector3}[]):[number,number]=>{
  let share=0,best=-1,bestW=0;
  for(let c=0;c<4;c++){const j=si.getComponent(i,c),w=sw.getComponent(i,c),name=bones[j]?.name??'',at=chain.findIndex(b=>b.index===j);
   const side=chain[0].index>=0?bones[chain[0].index].name.slice(-2):'';
   if(at>=0||(/hand|thumb|index|middle|ring|pinky/.test(name)&&name.endsWith(side)&&chain.length===3)){share+=w;if(w>bestW){bestW=w;best=at<0?2:at;}}}
  if(best<0||!chain[0].at)return [0,0];
  let d=0;for(let s=0;s<Math.min(best,chain.length-1);s++)d+=chain[s].at!.distanceTo(chain[s+1].at!);
  const from=chain[Math.min(best,chain.length-1)].at!,to=chain[Math.min(best+1,chain.length-1)].at!;
  if(to!==from)d+=p.fromBufferAttribute(pos,i).sub(from).dot(to.clone().sub(from).normalize());
  return [share,d];
 };
 const layer=eachPoint(body,(x,y,z,i,out)=>{
  let sleeve=0,band=0,bandAt=0;
  for(const [side,chain] of [['l',limbs.l],['r',limbs.r]] as const){
   const [share,d]=along(i,chain);if(!share)continue;
   if(ink.has(`sleeve-${side}`))sleeve=Math.max(sleeve,share*step(d,.0,.05)*(1-step(d,.47,.5)));
   if(ink.has(`bands-${side}`)&&share>band){band=share;bandAt=d;}
  }
  if(ink.has('shins'))for(const chain of [limbs.cl,limbs.cr]){const [share,d]=along(i,chain);if(share>band){band=share;bandAt=d-.1;}}
  let burn=0;
  if(look.burn){
   const dy=(y-eyeY)/k,dz=(z-eyeZ)/k,ax=Math.abs(x)/k,v=(y-pelvis.y)/tall;
   // The nose and cheekbones; the back of the neck; the tops of the shoulders.
   burn=Math.max((1-step(Math.hypot(ax/.03,(dy+.03)/.03),.6,1.1))*step(dz,-.01,.02),(1-step(Math.hypot((ax-.045)/.028,(dy+.03)/.018),.5,1.2))*step(dz,-.04,-.01)*.8,
    step(v,.93,.99)*(1-step(v,1.1,1.16))*(1-step(z,middleZ-.03,middleZ+.01)),step(normal.getY(i),.45,.85)*step(v,.8,.9)*(1-step(v,1.,1.04))*.9);
  }
  out[i*4]=sleeve;out[i*4+1]=bandAt;out[i*4+2]=band;out[i*4+3]=burn;
 });
 // Where a flat design lands on the skin: the furthest skin that way near its place (not an arm's).
 const arm=bones.map(b=>/arm|hand|thumb|index|middle|ring|pinky/.test(b.name));
 const land=(x:number,y:number,plane:number)=>{
  let best=plane===0?-9:9,found=false;
  for(let i=0;i<pos.count;i++){
   if(Math.hypot(pos.getX(i)-x,pos.getY(i)-y)>.035*k||arm[si.getX(i)])continue;
   const z=pos.getZ(i);if(plane===0?z>best:z<best){best=z;found=true;}
  }
  return new T.Vector3(x,y,found?best:middleZ);
 };
 const torso=(u:number,v:number,plane:number)=>land(u*shoulder.x,pelvis.y+v*tall,plane),face=(x:number,dy:number)=>land(x*k,eyeY+dy*k,0);
 const stamps:Stamp[]=[];
 if(ink.has('chest'))stamps.push({at:torso(0,.78,0),size:.15*k,kind:6});
 if(ink.has('back-web'))stamps.push({at:torso(0,.74,1),size:.17*k,kind:4,plane:1});
 if(ink.has('bolts'))stamps.push({at:torso(.52,.52,0),size:.055*k,kind:1,turn:.25},{at:torso(-.5,.86,0),size:.03*k,kind:3});
 if(ink.has('belly-star'))stamps.push({at:torso(0,.3,0),size:.06*k,kind:2},{at:torso(.42,.82,0),size:.028*k,kind:2},{at:torso(-.42,.82,0),size:.028*k,kind:2});
 if(ink.has('neck'))stamps.push({at:new T.Vector3(.05*k,neck.y+.03*k,neck.z+.01*k),size:.026*k,kind:3,plane:2},{at:new T.Vector3(-.05*k,neck.y+.03*k,neck.z+.01*k),size:.024*k,kind:2,plane:2});
 if(scars.has('brow'))stamps.push({at:face(.036,.024),size:.02*k,kind:0,turn:1.25,scar:true});
 if(scars.has('cheek'))stamps.push({at:face(-.04,-.045),size:.03*k,kind:0,turn:.5,scar:true});
 if(scars.has('chest'))stamps.push({at:torso(.3,.66,0),size:.085*k,kind:0,turn:-.55,scar:true});
 if(scars.has('bite'))stamps.push({at:torso(-.62,.42,0),size:.085*k,kind:5,turn:.3,scar:true});
 const a=Array.from({length:STAMPS},(_,i)=>{const s=stamps[i];return s?new T.Vector4(s.at.x,s.at.y,s.at.z,s.size):new T.Vector4();});
 const b=Array.from({length:STAMPS},(_,i)=>{const s=stamps[i];return s?new T.Vector4(s.kind,s.turn??0,s.plane??0,s.scar?1:0):new T.Vector4();});
 if(!stamps.length&&!look.burn&&![...ink].some(n=>/sleeve|bands|shins/.test(n)))return undefined;
 // (The whole skin carries it: a design may land anywhere.)
 if(stamps.length)for(let i=0;i<pos.count;i++)layer[i*4+1]=layer[i*4+1]||1e-6;
 return skinLayer(body,'Look marks',layer,overSkin(0xffffff),{lift:'.0012',uniforms:{stampA:{value:a},stampB:{value:b}},
  head:`uniform vec4 stampA[${STAMPS}],stampB[${STAMPS}];`,
  paint:`float ink=0.,scar=0.;
 vec3 q=vRest*34.;float flame=sin(q.x*1.3+1.7*sin(q.y*1.1+q.z))*sin(q.y*1.5+1.9*sin(q.z*1.3+q.x*.7))+.35*sin(q.z*3.1+q.x*2.3);
 ink=max(ink,vLayer.x*smoothstep(-.08,.06,flame));
 float d=vLayer.y,rings=max(1.-smoothstep(.009,.011,abs(d-.105)),max(1.-smoothstep(.003,.005,abs(d-.128)),1.-smoothstep(.003,.005,abs(d-.082))));
 ink=max(ink,step(.5,vLayer.z)*rings);
 for(int i=0;i<${STAMPS};i++){
  vec4 a=stampA[i],b=stampB[i];if(a.w<=0.)continue;
  vec3 o=vRest-a.xyz;int plane=int(b.z+.5);vec2 p=plane<2?o.xy:o.zy;float depth=plane<2?o.z:o.x;
  if(abs(depth)>.06||(plane==2&&abs(o.x)>.03))continue;
  float c=cos(b.y),s=sin(b.y);p=vec2(c*p.x+s*p.y,-s*p.x+c*p.y)/a.w;
  float r=length(p),m=0.;int kind=int(b.x+.5);
  if(r>1.6)continue;
  if(kind==0)m=max(1.-smoothstep(.05,.09,lookSeg(p,vec2(-1.,0.),vec2(1.,0.))),(1.-smoothstep(.04,.07,abs(fract(p.x*2.2)-.5)/2.2))*step(abs(p.y),.2)*step(abs(p.x),.95));
  else if(kind==1)m=1.-smoothstep(.1,.14,min(lookSeg(p,vec2(.3,1.),vec2(-.25,.08)),min(lookSeg(p,vec2(-.25,.08),vec2(.25,-.08)),lookSeg(p,vec2(.25,-.08),vec2(-.3,-1.)))));
  else if(kind==2){float an=atan(p.x,p.y),w=abs(mod(an+.6283,1.2566)-.6283);m=1.-smoothstep(.92,1.,r*(cos(w)+sin(w)*3.1));}
  else if(kind==3)m=1.-smoothstep(.13,.18,min(lookSeg(p,vec2(-.8,-.8),vec2(.8,.8)),lookSeg(p,vec2(-.8,.8),vec2(.8,-.8))));
  else if(kind==4){float an=atan(p.x,p.y),spoke=abs(fract(an*1.2732+.5)-.5)*r/1.2732,web=r*(1.+.1*cos(an*8.));m=step(r,1.)*max(1.-smoothstep(.012,.022,spoke),1.-smoothstep(.03,.05,abs(fract(web*3.6)-.5)/3.6*2.));}
  else if(kind==5){float an=atan(p.x,p.y);m=(1.-smoothstep(.07,.11,abs(r-.8)))*step(abs(an),1.9)*step(fract(an*2.4),.62);}
  else if(kind==6){vec2 w=vec2(abs(p.x),p.y);float an=atan(w.y+.25,w.x),rr=length(vec2(w.x,w.y+.25));m=max(step(.12,rr)*step(rr,1.-.35*an)*step(-.15,an)*step(an,1.05)*step(fract(an*5.2+rr*.6),.68),step(w.x+abs(p.y)*.6,.12));}
  if(b.w>.5)scar=max(scar,m);else ink=max(ink,m);
 }
 float burn=vLayer.w*.3*(1.-ink);
 vec3 col=mix(vec3(.78,.13,.08),vec3(.035,.06,.085),step(.001,ink));float al=max(burn,ink*.86);
 col=mix(col,vec3(.93,.66,.62),scar);al=max(al,scar*.8);
 if(al<.01)discard;diffuseColor=vec4(col,al);`},'marks');
}
/** Hillbilly clothing, as a layer cut from the torso's own skin and stood off it: a singlet, a sleeveless flannel
 * left open, or the bib and straps of overalls (one strap undone). */
function createTop(body:T.SkinnedMesh,top:NonNullable<LookParts['top']>){
 const neck=restJoint(body,'neck_01'),pelvis=restJoint(body,'pelvis'),shoulder=restJoint(body,'upperarm_l');if(!neck||!pelvis||!shoulder)return undefined;
 const bones=body.skeleton.bones,g=body.geometry,si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight'),limb=bones.map(b=>/arm|hand|thumb|index|middle|ring|pinky/.test(b.name));
 const tall=neck.y-pelvis.y,layer=eachPoint(body,(x,y,z,i,out)=>{
  const v=(y-pelvis.y)/tall;if(v<-.3||v>1.25)return;
  let arm=0;for(let c=0;c<4;c++)if(limb[si.getComponent(i,c)])arm+=sw.getComponent(i,c);
  out[i*4]=1;out[i*4+1]=arm;
 });
 const style=['singlet','flannel','overalls'].indexOf(top.style),material=new T.MeshStandardMaterial({color:0xffffff,roughness:.95,metalness:0,side:T.DoubleSide});
 const mesh=skinLayer(body,'Look top',layer,material,{lift:'.008',
  uniforms:{topFrame:{value:new T.Vector4(shoulder.x,pelvis.y,neck.y,(neck.z+pelvis.z)/2)},topColor:{value:new T.Color(top.color)},topColor2:{value:new T.Color(top.color2)}},
  head:'uniform vec4 topFrame;uniform vec3 topColor,topColor2;',
  paint:`float u=vRest.x/topFrame.x,v=(vRest.y-topFrame.y)/(topFrame.z-topFrame.y),au=abs(u);bool front=vRest.z>topFrame.w;bool keep=false;vec3 col=topColor;
 if(vLayer.y>.62)discard;
 ${style===0?`float outer=mix(1.3,.72,smoothstep(.6,.92,v)),scoop=front?.42*sqrt(clamp((v-.7)/.3,0.,1.)):.32*sqrt(clamp((v-.86)/.16,0.,1.));
 keep=au<outer&&au>scoop&&v<1.07&&vLayer.y<.4;col=topColor*(.9+.1*step(.5,fract(vRest.x*240.)));
 if((scoop>.04&&abs(au-scoop)<.03)||abs(au-outer)<.03)col=topColor2;`
 :style===1?`float ragged=.06*lookHash(vec3(vRest.y*160.,3.,1.));
 keep=v<1.04&&!(front&&au<.12+.1*v)&&!(au<.3&&v>.93)&&vLayer.y<.5-ragged;
 vec2 gq=vRest.xy/.085;float sx=step(.5,fract(gq.x)),sy=step(.5,fract(gq.y));col=mix(topColor,topColor2,(sx+sy)*.5);
 col*=1.-.35*max(step(fract(gq.x*2.+.25),.08),step(fract(gq.y*2.+.25),.08));`
 :`float cross=mix(.07,.36,smoothstep(.45,1.,v));
 bool bib=front&&au<.46&&v>.15&&v<.74,strap=front&&v>=.74&&u>.24&&u<.44,back=!front&&((v>.45&&abs(au-cross)<.09)||(v<=.5&&au<.52));
 keep=(bib||strap||back||v<.2)&&v<1.05&&vLayer.y<.35;
 float weave=lookHash(vRest*900.);col=topColor*(.85+.3*weave);
 if(bib&&(au>.43||v>.715||(au<.2&&v>.42&&v<.62&&(au>.185||v>.605||v<.435))))col=topColor2;
 if(front&&distance(vec2(au,v),vec2(.36,.7))<.035)col=vec3(.75,.68,.45);`}
 if(!keep)discard;diffuseColor.rgb=col;`},'top-'+style);
 mesh.castShadow=true;return mesh;
}

const ROSTER_FIT:HeadFit={eyes:[1.699,.066],scale:1};
/** Dress a body in a look's parts (called with its crop: tintLookHair). Each part is made the first time a look asks
 * for it and kept, so going back to a surfer costs nothing. */
export function dressLookParts(hair:T.Mesh,look:SurferLook){
 const body=hair.userData.body as T.SkinnedMesh|undefined,head=(hair.userData.head as HeadFit|undefined)??ROSTER_FIT;
 if(!body?.parent)return;
 const parts=(hair.userData.parts??=new Map<string,T.Object3D|undefined>()) as Map<string,T.Object3D|undefined>;
 for(const part of parts.values())if(part)part.visible=false;
 // His skin's own tone, over the body's.
 const skins=(Array.isArray(body.material)?body.material:[body.material]) as T.MeshStandardMaterial[];
 for(const m of skins){const own=(m.userData.lookSkin??=m.color.clone()) as T.Color;m.color.copy(own).multiply(new T.Color(look.skin??0xffffff));}
 const want=(key:string,make:()=>T.Object3D|undefined)=>{if(!parts.has(key))parts.set(key,make());const part=parts.get(key);if(part)part.visible=true;};
 const points=body.geometry.getAttribute('position'),source=hair.material as T.MeshStandardMaterial;
 const strands=()=>{const m=source.clone();m.color.set(0xffffff);m.vertexColors=true;m.side=T.DoubleSide;m.roughness=.6;return m;};
 if(look.hair!==undefined){
  const root=new T.Color(look.hair).multiplyScalar(1.5),tip=new T.Color(look.tips??look.hair).multiplyScalar(1.5),natural=new T.Color(look.roots??look.hair),tag=`${look.hair}|${look.tips}`;
  if(look.cut==='mohawk')want(`mohawk|${tag}`,()=>ride(createCrestGeometry(points,head,root.clone().multiplyScalar(.55),tip),strands(),body,'Head','Look mohawk'));
  if(look.cut==='bihawk')want(`bihawk|${tag}`,()=>{const g=new T.Group();g.name='Look bihawk';body.parent!.add(g);
   for(const side of [1,-1])g.add(ride(createCrestGeometry(points,head,root.clone().multiplyScalar(.55),tip,{offset:side*.036*head.scale,lean:.42,height:.085,points:7}),strands(),body,'Head','Look bihawk crest'));return g;});
  if(look.cut==='spikes')want(`spikes|${tag}`,()=>ride(createSpikesGeometry(points,head,root.clone().multiplyScalar(.5),tip),strands(),body,'Head','Look spikes'));
  if(look.back)want(`${look.back}|${look.hair}`,()=>{
   const shape=look.back==='rat-tail'?{layers:[[1,.5,.012,.03],[2,.4,.02,.02]],spread:.12}:{layers:[[9,.44,0,.07],[12,.4,.01,.05],[11,.33,.02,.046]],spread:1.25,crown:.035};
   const g=createMulletGeometry(points,head,shape),weight=g.getAttribute('weight'),bones=body.skeleton.bones,joint=(n:string)=>Math.max(0,bones.findIndex(b=>b.name===n)),chain=[joint('Head'),joint('neck_01'),joint('spine_03')];
   const indices:number[]=[],weights:number[]=[];
   for(let i=0;i<weight.count;i++){const w=weight.getX(i),a=Math.min(1,Math.floor(w)),f=Math.min(1,w-a);indices.push(chain[a],chain[a+1],0,0);weights.push(1-f,f,0,0);}
   g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
   const m=source.clone();m.vertexColors=true;m.color.copy(root);return ride(g,m,body,'Head',`Look ${look.back}`);
  });
  if(look.beard){
   want(`beard|${look.beard}|${natural.getHex()}`,()=>createBeard(body,head,look.beard!,natural.clone().multiplyScalar(.75)));
   if(look.beard==='long')want(`beard-locks|${natural.getHex()}`,()=>ride(createBeardLocksGeometry(head,natural.clone().multiplyScalar(1.1)),strands(),body,'Head','Look beard locks'));
  }
 }
 if(look.buzz)want(`buzz|${look.buzz.color}|${look.buzz.spots}`,()=>createBuzz(body,head,look.buzz!.color,look.buzz!.spots));
 if(look.cap)want(`cap|${look.cap.front}|${look.cap.back}`,()=>ride(createCapGeometry(head,new T.Color(look.cap!.front),new T.Color(look.cap!.back)),new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.85,side:T.DoubleSide}),body,'Head','Look cap'));
 if(look.ink?.length||look.scars?.length||look.burn)want(`marks|${look.ink}|${look.scars}|${look.burn}`,()=>createMarks(body,head,look));
 if(look.top)want(`top|${look.top.style}|${look.top.color}|${look.top.color2}`,()=>createTop(body,look.top!));
}
