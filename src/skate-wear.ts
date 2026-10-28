import * as T from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {SKATE_FIT_EVENT,type Fabric,type FabricPattern,type SkateFit} from './skate-fits';

/**
 * The skate wear (skate-fits.ts) on the game's own body. Hoodie and trousers are cut from the body's skin as the tee
 * and boardshorts are (surfer-clothing.ts, surfer-appearance.ts): its triangles reshaped into a roomy garment and
 * bound to the same skeleton, so any pose the rider takes, the clothes take. Hats, hood, shades and backpack are shaped
 * to the head and back and ride their bones. Each piece is built once; a fit only shows pieces and sets their colours.
 * Prints (denim twill, camo, marl, fur, ribbing, pockets, seams) are drawn in the shader from each garment's rest
 * shape, so they stay crisp however coarse the body's mesh.
 */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const lerp=T.MathUtils.lerp;
const smooth=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b);
type Vertex={p:T.Vector3;w:Map<number,number>};
/** Which part of a garment a vertex is on (the shader's details: ribs, pockets, seams). */
const PART={torso:0,sleeve:1,leg:2,hat:3,hood:4,trim:5} as const;
const PATTERN:Record<FabricPattern,number>={solid:0,heather:1,denim:2,camo:3,fur:4};

/** Garment fit (m). Hoodie: the body plus `ease`, longer than the tee, falling straight from the chest (over the
 * waist, never out past it: a fixed barrel read as a beer gut) a little narrower by the hem (`hang`); sleeves the arm's
 * own full shape `sleeveEase` over it, wrist to shoulder, its muscles' ridges relaxed `relax` rounds, `cuffEase` at the
 * ribbed cuff. Trousers: relaxed straight legs, `radius` at the thigh and the hem unless the leg is bigger (`ease`
 * over it), stacked at the ankle, the seat dropped by `crotch`. */
export const SKATE_CUT={
 hoodie:{ease:.025,drop:.06,hang:.94,sleeveEase:.016,cuffEase:.007,relax:12,cuff:.05},
 trousers:{radius:[.104,.08] as const,ease:.014,hip:[1.07,1.09] as const,stack:.18,drop:.03,crotch:.045},
 /** Over the scalp, for the hair under it. */
 hair:.022,
} as const;

const GLSL_NOISE=`
float wearHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float wearNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(wearHash(i),wearHash(i+vec3(1,0,0)),f.x),mix(wearHash(i+vec3(0,1,0)),wearHash(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(wearHash(i+vec3(0,0,1)),wearHash(i+vec3(1,0,1)),f.x),mix(wearHash(i+vec3(0,1,1)),wearHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float wearFbm(vec3 p){return .5*wearNoise(p)+.25*wearNoise(p*2.03)+.125*wearNoise(p*4.01)+.0625*wearNoise(p*8.07);}
`;
/** The fabric of one piece: its pattern drawn from the rest position (`wearRest`), its details from `wearPart` and
 * `wearUv` (round the piece and along it, m). */
function fabricMaterial(name:string,{gloss=0,fur=false}={}){
 const uniforms={wearA:{value:new T.Color()},wearB:{value:new T.Color()},wearC:{value:new T.Color()},wearD:{value:new T.Color()},
  wearPattern:{value:0},wearHem:{value:0},wearCuff:{value:0},wearKnee:{value:0},wearPockets:{value:0}};
 const material=new T.MeshPhysicalMaterial({color:0xffffff,roughness:fur?1:.9-gloss,sheen:fur?.9:.3,sheenRoughness:.8,sheenColor:new T.Color(0x6a6a6a),envMapIntensity:.45,side:T.DoubleSide});
 material.name=name;
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 wearRest;attribute vec3 wearInfo;varying vec3 vWearRest;varying vec3 vWearInfo;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvWearRest=wearRest;vWearInfo=wearInfo;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform vec3 wearA,wearB,wearC,wearD;uniform float wearPattern,wearHem,wearCuff,wearKnee,wearPockets;varying vec3 vWearRest;varying vec3 vWearInfo;${GLSL_NOISE}
vec3 wearColour(vec3 p,float part,vec2 uv){
 vec3 c=wearA;
 if(wearPattern<.5)c*=.95+.07*wearNoise(p*190.);
 // Marl: the main colour flecked a little toward the second, finely, in short vertical slubs.
 else if(wearPattern<1.5)c=mix(wearA,wearB,.3*smoothstep(.45,.85,wearNoise(p*vec3(520.,120.,520.))))*(.96+.05*wearNoise(p*30.));
 else if(wearPattern<2.5){
  // Denim: a dark indigo worn lighter over the thighs and knees, in a fine diagonal twill.
  float wear=clamp(wearFbm(p*5.)*1.1-.25+.35*smoothstep(.12,0.,abs(p.y-wearKnee))*step(0.,p.z),0.,1.);
  c=mix(wearB,wearA,wear)*(.9+.12*(.5+.5*sin((uv.x*1.2+p.y)*520.)));
 }else if(wearPattern<3.5){
  // Woodland camo: blotches of three colours over the base, crisp edged.
  float a=wearFbm(p*6.5+3.1),b=wearFbm(p*7.7+11.7),d=wearFbm(p*9.5+23.9);
  c=mix(c,wearB,smoothstep(.52,.535,a));c=mix(c,wearC,smoothstep(.56,.575,b));c=mix(c,wearD,smoothstep(.6,.615,d));
  c*=.95+.07*wearNoise(p*190.);
 }else{
  // Fur: long fibres, darker at their roots.
  c=mix(wearB,wearA,smoothstep(.2,.85,wearFbm(p*vec3(90.,26.,90.))))*(.8+.35*wearNoise(p*vec3(400.,90.,400.)));
 }
 float stitch=0.;bool denim=wearPattern>1.5&&wearPattern<2.5;
 if(part<.5){
  // Hoodie body: ribbed waistband and a kangaroo pocket across the front.
  if(p.y<wearHem+.055)c*=.86+.09*sin(uv.x*420.);
  float lift=p.y-wearHem-.07,span=.13-lift*.22;
  if(wearPockets>.5&&p.z>0.&&lift>0.&&lift<.15&&abs(p.x)<span){c*=.93;stitch=max(stitch,1.-smoothstep(.002,.005,min(min(lift,.15-lift),span-abs(p.x))));}
 }else if(part<1.5){
  if(uv.x>wearCuff-.05)c*=.86+.09*sin(uv.y*60.);
 }else if(part<2.5){
  // Trousers: the outer seam's double stitch, the waistband, and cargo pockets on the outer thigh.
  float seam=abs(uv.x);stitch=max(stitch,1.-smoothstep(.0015,.004,abs(seam-.006)));
  if(p.y>wearHem)c*=.92;stitch=max(stitch,1.-smoothstep(.0015,.004,abs(p.y-wearHem)));
  if(wearPockets>.5){float k=p.y-wearKnee-.05,u=abs(uv.x);
   if(k>0.&&k<.19&&u<.09){c*=.9;stitch=max(stitch,1.-smoothstep(.002,.005,min(min(k,.19-k),.09-u)));stitch=max(stitch,1.-smoothstep(.002,.005,abs(k-.15)));}}
 }else if(part<3.5){
  if(uv.y>.72)c*=.84+.1*sin(uv.x*70.);
 }else if(part>4.5)c=wearA;
 // The thread: denim's copper, otherwise the trim colour, a little sunk into the cloth.
 return mix(c,denim?wearC:mix(c*.7,wearC,.6),stitch);
}`).replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=wearColour(vWearRest,vWearInfo.z,vWearInfo.xy);');
 };
 material.customProgramCacheKey=()=>'skate-wear-fabric-v1';
 return {material,uniforms};
}
type FabricHandle=ReturnType<typeof fabricMaterial>;
function dye(handle:FabricHandle,fabric:Fabric,trim?:number){
 const u=handle.uniforms;u.wearPattern.value=PATTERN[fabric.pattern];u.wearA.value.set(fabric.color);
 u.wearB.value.set(fabric.color2??fabric.color);u.wearD.value.set(fabric.color4??fabric.color2??fabric.color);
 // The thread: denim's own, or the trim colour.
 u.wearC.value.set(fabric.pattern==='denim'?fabric.color3??0xc8913f:fabric.pattern==='camo'?fabric.color3??fabric.color:trim??fabric.color3??0x202020);
}

type Builder={positions:number[];rest:number[];info:number[];joints:number[];weights:number[]};
const builder=():Builder=>({positions:[],rest:[],info:[],joints:[],weights:[]});
function push(b:Builder,p:T.Vector3,w:Map<number,number>,part:number,u:number,v:number,rest=p){
 b.positions.push(p.x,p.y,p.z);b.rest.push(rest.x,rest.y,rest.z);b.info.push(u,v,part);
 const ranked=[...w].filter(([,n])=>n>1e-6).sort((a,c)=>c[1]-a[1]).slice(0,4),sum=ranked.reduce((n,[,x])=>n+x,0)||1;
 while(ranked.length<4)ranked.push([0,0]);b.joints.push(...ranked.map(([j])=>j));b.weights.push(...ranked.map(([,x])=>x/sum));
}
function skinned(b:Builder,body:T.SkinnedMesh,material:T.Material,name:string,{merge=true,index}:{merge?:boolean;index?:number[]}={}){
 const raw=new T.BufferGeometry();
 raw.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));raw.setAttribute('wearRest',new T.Float32BufferAttribute(b.rest,3));
 raw.setAttribute('wearInfo',new T.Float32BufferAttribute(b.info,3));
 raw.setAttribute('skinIndex',new T.Uint16BufferAttribute(b.joints,4));raw.setAttribute('skinWeight',new T.Float32BufferAttribute(b.weights,4));
 if(index)raw.setIndex(index);
 const geometry=merge?mergeVertices(raw,1e-5):raw;if(merge)raw.dispose();
 geometry.computeVertexNormals();geometry.computeBoundingSphere();
 const mesh=new T.SkinnedMesh(geometry,material);mesh.name=name;
 mesh.position.copy(body.position);mesh.quaternion.copy(body.quaternion);mesh.scale.copy(body.scale);
 body.parent!.add(mesh);mesh.bind(body.skeleton,body.bindMatrix);mesh.frustumCulled=false;mesh.visible=false;mesh.castShadow=body.castShadow;mesh.receiveShadow=body.receiveShadow;
 return mesh;
}
/** A shaped (not cut) piece: a three geometry already in the body's rest space, every vertex on `weigh`'s bones. */
function shaped(geometry:T.BufferGeometry,part:number,weigh:(p:T.Vector3)=>Map<number,number>,uv:(p:T.Vector3,i:number)=>[number,number]=()=>[0,0]){
 const b=builder(),p=geometry.getAttribute('position'),q=V();
 for(let i=0;i<p.count;i++){q.fromBufferAttribute(p,i);const [u,v]=uv(q,i);push(b,q,weigh(q),part,u,v);}
 return {b,index:geometry.index?Array.from(geometry.index.array):undefined};
}

/** The body at rest, measured once: joints, the chest a top hangs from, the skull and where the eyes are. */
function measure(body:T.SkinnedMesh){
 const bones=body.skeleton.bones;
 const bone=(name:string)=>{const i=bones.findIndex(b=>b.name===name);if(i<0)throw new Error(`Skate wear needs the ${name} bone`);return i;};
 const joint=(name:string)=>body.worldToLocal(bones[bone(name)].getWorldPosition(V()));
 const geometry=body.geometry,pos=geometry.getAttribute('position'),si=geometry.getAttribute('skinIndex'),sw=geometry.getAttribute('skinWeight');
 const head=bone('Head'),q=V();
 const weightOf=(i:number,j:number)=>{let w=0;for(let k=0;k<4;k++)if(si.getComponent(i,k)===j)w+=sw.getComponent(i,k);return w;};
 let top=-Infinity,back=Infinity,width=0,brow=-Infinity;
 for(let i=0;i<pos.count;i++){if(weightOf(i,head)<.5)continue;q.fromBufferAttribute(pos,i);top=Math.max(top,q.y);back=Math.min(back,q.z);}
 for(let i=0;i<pos.count;i++){
  if(weightOf(i,head)<.5)continue;q.fromBufferAttribute(pos,i);
  if(q.y>top-.12)width=Math.max(width,Math.abs(q.x));
  // The forehead (brow to hairline): the front of the skull, clear of the nose.
  if(q.y>top-.11&&q.y<top-.07&&Math.abs(q.x)<.04)brow=Math.max(brow,q.z);
 }
 const rz=(brow-back)/2,skull={x:0,y:top-rz,z:(brow+back)/2,rx:width,ry:rz,rz};
 // The chest: across the pecs and shoulder blades, the arms left out, measured down from the shoulders (the spine's
 // bones sit at different heights in different bodies).
 const shoulders=(joint('upperarm_l').y+joint('upperarm_r').y)/2,chest={y:shoulders-.104,halfW:0,front:-Infinity,back:Infinity};
 for(let i=0;i<pos.count;i++){
  q.fromBufferAttribute(pos,i);if(q.y<shoulders-.164||q.y>shoulders-.044)continue;
  let arm=0;for(let k=0;k<4;k++)if(ARM_BONES.test(bones[si.getComponent(i,k)].name))arm+=sw.getComponent(i,k);
  if(arm>.3)continue;chest.halfW=Math.max(chest.halfW,Math.abs(q.x));chest.front=Math.max(chest.front,q.z);chest.back=Math.min(chest.back,q.z);
 }
 return {bones,bone,joint,skull,brow,weightOf,shoulders,chest,
  eyes:{y:skull.y-.011,z:brow-.013,x:width*.35}};
}
type Body=ReturnType<typeof measure>;
const only=(j:number)=>new Map([[j,1]]);
const blend=(...pairs:[number,number][])=>{const w=new Map<number,number>();for(const [j,n] of pairs)if(n>0)w.set(j,(w.get(j)??0)+n);return w;};

/** The body's triangles (and any `under` it: skin a garment of its own was cut over, Kelly's shorts) clipped by
 * `keep`, in the body's rest space, weights on the body's bones (matched by name). Each vertex is read once. */
function cutTriangles(body:T.SkinnedMesh,under:readonly T.SkinnedMesh[],keep:(poly:Vertex[])=>Vertex[]){
 const out:Vertex[][]=[],toBody=new T.Matrix4();
 body.updateWorldMatrix(true,false);const fromWorld=body.matrixWorld.clone().invert();
 for(const mesh of [body,...under]){
  const geometry=mesh.geometry,p=geometry.getAttribute('position'),si=geometry.getAttribute('skinIndex'),sw=geometry.getAttribute('skinWeight'),index=geometry.index;
  if(!index)continue;
  mesh.updateWorldMatrix(true,false);toBody.multiplyMatrices(fromWorld,mesh.matrixWorld);
  const remap=mesh.skeleton.bones.map(b=>body.skeleton.bones.findIndex(o=>o.name===b.name));
  const seen=new Map<number,Vertex>();
  const read=(i:number)=>{let v=seen.get(i);if(!v){const w=new Map<number,number>();for(let k=0;k<4;k++){const j=remap[si.getComponent(i,k)],n=sw.getComponent(i,k);if(j>=0&&n>0)w.set(j,(w.get(j)??0)+n);}
   v={p:V().fromBufferAttribute(p,i).applyMatrix4(toBody),w};seen.set(i,v);}return v;};
  for(let f=0;f<index.count;f+=3){const poly=keep([read(index.getX(f)),read(index.getX(f+1)),read(index.getX(f+2))]);if(poly.length>=3)out.push(poly);}
 }
 return out;
}
/** Keep the part of a polygon where `side` (a signed distance, roughly linear across one triangle) is not negative. */
function clip(poly:Vertex[],side:(p:T.Vector3)=>number){
 const out:Vertex[]=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],da=side(a.p),db=side(b.p),ina=da>=0,inb=db>=0;
  if(ina)out.push(a);
  if(ina!==inb){const t=da/(da-db),w=new Map<number,number>();for(const [j,n] of a.w)w.set(j,n*(1-t));for(const [j,n] of b.w)w.set(j,(w.get(j)??0)+n*t);out.push({p:a.p.clone().lerp(b.p,t),w});}
 }
 return out;
}
const ARM_BONES=/^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)_/;
const armWeight=(m:Body,v:Vertex)=>{let w=0;for(const [j,n] of v.w)if(ARM_BONES.test(m.bones[j].name))w+=n;return w;};

/** Skin pushed out evenly, `ease` along its normals (softened first, so the cloth doesn't fan out of the grooves
 * between muscles), then relaxed over the surface where `weight` says, `rounds` times: Taubin smoothing, which keeps
 * the volume, so the muscles stay full and only their ridges and creases soften, as under cloth. Corners are matched
 * by position (clipped corners and the mesh's seams too). */
function relaxedOffset(tris:readonly Vertex[][],weight:(v:Vertex)=>number,ease:(v:Vertex)=>number,rounds:number){
 const key=(p:T.Vector3)=>`${Math.round(p.x*1e5)},${Math.round(p.y*1e5)},${Math.round(p.z*1e5)}`;
 const ids=new Map<string,number>(),verts:Vertex[]=[];
 const id=(v:Vertex)=>{const k=key(v.p);let i=ids.get(k);if(i===undefined){i=verts.length;ids.set(k,i);verts.push(v);}return i;};
 const faces=tris.map(t=>t.map(id)),normals=verts.map(()=>V()),near=verts.map(()=>new Set<number>()),edges=new Map<string,number>(),e1=V(),e2=V();
 for(const [a,b,c] of faces){
  if(a===b||b===c||c===a)continue;
  const area=e1.subVectors(verts[b].p,verts[a].p).cross(e2.subVectors(verts[c].p,verts[a].p));
  for(const i of [a,b,c])normals[i].add(area);
  near[a].add(b).add(c);near[b].add(a).add(c);near[c].add(a).add(b);
  for(const [x,y] of [[a,b],[b,c],[c,a]]){const k=x<y?`${x},${y}`:`${y},${x}`;edges.set(k,(edges.get(k)??0)+1);}
 }
 // The cut edges (a cuff, the hem) stay put; only the inside relaxes.
 const edge=new Set<number>();for(const [k,n] of edges)if(n===1)for(const i of k.split(','))edge.add(+i);
 let soft=normals.map(n=>n.clone().normalize());
 for(let r=0;r<3;r++)soft=soft.map((n,i)=>{const s=n.clone();for(const j of near[i])s.add(soft[j]);return s.normalize();});
 const amount=verts.map((v,i)=>edge.has(i)?0:weight(v));
 let s=verts.map((v,i)=>v.p.clone().addScaledVector(soft[i],ease(v)));
 for(let r=0;r<rounds;r++)for(const f of [.5,-.53]){
  const last=s;s=last.map((p,i)=>{if(!amount[i]||!near[i].size)return p;const mean=V();for(const j of near[i])mean.add(last[j]);mean.divideScalar(near[i].size);return p.clone().lerp(mean,f*amount[i]);});
 }
 return (v:Vertex)=>s[ids.get(key(v.p))!];
}

/** A pullover hoodie: the body eased, hanging from the chest, longer than the tee (over the hips, a ribbed
 * waistband), sleeves to the wrist with ribbed cuffs, and a kangaroo pocket. The sleeves follow each arm's own line, out (a T pose) or down (Kelly's
 * A pose). */
function cutHoodie(body:T.SkinnedMesh,m:Body,under:readonly T.SkinnedMesh[]){
 const C=SKATE_CUT.hoodie,pelvis=m.joint('pelvis'),neck=m.joint('neck_01'),chest=m.chest,b=builder();
 const arms=(['l','r'] as const).map(s=>{const shoulder=m.joint('upperarm_'+s),hand=m.joint('hand_'+s),axis=hand.clone().sub(shoulder),length=axis.length();axis.normalize();
  return {shoulder,axis,cuff:length-.03,out:Math.sign(shoulder.x)};});
 const armOf=(p:T.Vector3)=>Math.sign(p.x)===arms[0].out?arms[0]:arms[1];
 const along=(p:T.Vector3)=>{const a=armOf(p);return p.clone().sub(a.shoulder).dot(a.axis);};
 const hem=pelvis.y+.015,collar=neck.y+.006,cuff=(arms[0].cuff+arms[1].cuff)/2;
 // The neckline rises away from the neck over the tops of the shoulders (as the tee's does).
 const neckline=(p:T.Vector3)=>collar+.06*smooth(.05,.11,Math.abs(p.x));
 const polys=cutTriangles(body,under,poly=>clip(clip(clip(poly,p=>p.y-hem),p=>neckline(p)-p.y),p=>armOf(p).cuff-along(p)));
 // How much of the sleeve a point is: past the shoulder along the arm's line, and moved by the arm's bones (not the
 // ribs under a lowered arm).
 const armShare=(v:Vertex)=>smooth(-.045,.065,along(v.p))*smooth(.05,.3,armWeight(m,v));
 const ribOf=(v:Vertex)=>{const a=armOf(v.p);return smooth(a.cuff-C.cuff,a.cuff-.01,along(v.p));};
 // Sleeves: the arm itself, full, wrist to shoulder, the cloth `sleeveEase` over it all round (a round tube over the
 // arm's line left a big deltoid over a thin arm), its muscles' ridges and creases relaxed away (cast exactly, the
 // superhero arms came out lumpy and jagged), gathered into a ribbed cuff at the wrist.
 const sleeveOf=relaxedOffset(polys.flatMap(poly=>poly.slice(2).map((_,k)=>[poly[0],poly[k+1],poly[k+2]])),armShare,v=>lerp(C.sleeveEase,C.cuffEase,ribOf(v)),C.relax);
 /** How far from the middle the cloth hangs, in a direction (x, z) round the body: the chest's oval, eased, its front
  * and back each their own depth. */
 const fall=(x:number,z:number,centerZ:number)=>1/Math.hypot(x/(chest.halfW+C.ease),z/(z>=0?chest.front+C.ease-centerZ:centerZ-chest.back+C.ease));
 // Where the front lies, for the drawstrings: the furthest forward of the cloth by height (1 cm rows), and the
 // vertices down the middle of it (the strings move as the cloth under them does).
 const fronts=new Map<number,number>(),middle:number[]=[];
 function emit(v:Vertex){
  const q=v.p.clone(),ax=Math.abs(q.x),a=armOf(v.p),d=v.p.clone().sub(a.shoulder),run=d.dot(a.axis);
  const armDir=d.addScaledVector(a.axis,-run).normalize(),arm=armShare(v);
  const centerZ=lerp(pelvis.z,neck.z,smooth(hem,collar,q.y));
  const torsoDir=V(q.x,0,q.z-centerZ).normalize();
  const dir=torsoDir.clone().lerp(armDir,arm).normalize();
  const collarPin=smooth(collar-.05,collar,q.y)*(1-smooth(.06,.13,ax));
  q.addScaledVector(dir,C.ease*(1-arm)*(1-collarPin)+.012*collarPin);
  // Below the chest the cloth falls straight from it, over the waist, a little narrower by the hem, where the ribbed
  // band gathers it some way in to the hips.
  const dx=q.x,dz=q.z-centerZ,r=Math.hypot(dx,dz)||1,band=1-smooth(hem,hem+.07,v.p.y);
  const hang=lerp(C.hang,1,smooth(hem,chest.y,v.p.y))*fall(dx/r,dz/r,centerZ);
  const reach=lerp(r,Math.max(r,lerp(hang,r,band*.5)),(1-arm)*(1-smooth(chest.y-.02,chest.y+.05,v.p.y)))/r;
  q.x=dx*reach;q.z=centerZ+dz*reach;
  q.lerp(sleeveOf(v),arm);
  // Longer than the cut: the hem hangs over the hips.
  q.y-=C.drop*(1-smooth(hem,hem+.1,v.p.y))*(1-arm);
  const part=arm>.5?PART.sleeve:PART.torso;
  push(b,q,v.w,part,part===PART.sleeve?run:Math.atan2(q.x,q.z-centerZ)*.2,part===PART.sleeve?Math.atan2(armDir.z,armDir.y):q.y);
  if(part===PART.torso&&Math.abs(q.x)<.06&&q.z>centerZ){const row=Math.round(q.y*100);fronts.set(row,Math.max(fronts.get(row)??-Infinity,q.z));middle.push(b.positions.length/3-1);}
 }
 for(const poly of polys)for(let k=1;k<poly.length-1;k++)[poly[0],poly[k],poly[k+1]].forEach(emit);
 const front=(y:number)=>{for(let d=0;d<6;d++)for(const row of [Math.round(y*100)-d,Math.round(y*100)+d]){const z=fronts.get(row);if(z!==undefined)return z;}return chest.front+C.ease;};
 /** The weights of the cloth nearest a point down the middle of the front. */
 const weightsAt=(p:T.Vector3)=>{
  let best=0,far=Infinity;for(const i of middle){const d=(b.positions[i*3]-p.x)**2+(b.positions[i*3+1]-p.y)**2+(b.positions[i*3+2]-p.z)**2;if(d<far){far=d;best=i;}}
  const w=new Map<number,number>();for(let k=0;k<4;k++){const n=b.weights[best*4+k];if(n>0)w.set(b.joints[best*4+k],(w.get(b.joints[best*4+k])??0)+n);}return w;
 };
 return {b,hem:hem-C.drop,collar,cuff,front,weightsAt,covers:(p:T.Vector3)=>p.y>hem+.012&&p.y<neckline(p)-.006&&along(p)<armOf(p).cuff-.015};
}

/** Baggy trousers to the ankle: relaxed straight legs (down each leg's own line) from a dropped seat, stacking over
 * the feet. */
function cutTrousers(body:T.SkinnedMesh,m:Body,under:readonly T.SkinnedMesh[],cargo:boolean){
 const C=SKATE_CUT.trousers,pelvis=m.joint('pelvis'),b=builder();
 const legs=(['l','r'] as const).map(s=>({thigh:m.joint('thigh_'+s),knee:m.joint('calf_'+s),ankle:m.joint('foot_'+s)}));
 const thigh=legs[0].thigh,knee=legs[0].knee,ankle=legs[0].ankle,waist=pelvis.y+.12,hem=ankle.y+.045,hipZ=pelvis.z;
 /** The leg's line at a height: hip, knee, ankle. */
 const legLine=(side:number,y:number)=>{const l=Math.sign(legs[0].thigh.x)===side?legs[0]:legs[1];
  return y>l.knee.y?l.knee.clone().lerp(l.thigh,smooth(l.knee.y,l.thigh.y,y)):l.ankle.clone().lerp(l.knee,smooth(l.ankle.y,l.knee.y,y));};
 function emit(v:Vertex){
  const p=v.p.clone(),side=p.x>=0?1:-1,join=smooth(thigh.y-.16,thigh.y,p.y),line=legLine(side,p.y),cx=line.x,cz=line.z;
  const angle=Math.atan2(p.z-cz,p.x-cx),out=Math.atan2((p.z-cz),(p.x-cx)*side);
  const stack=1-smooth(hem,hem+C.stack,p.y);
  let radius=Math.max(Math.hypot(p.x-cx,p.z-cz)+C.ease,lerp(C.radius[1],C.radius[0],smooth(hem,thigh.y,p.y)))+.007*stack*Math.sin(p.y*90+angle*2);
  // Cargo pockets stand out from the outer thigh.
  if(cargo)radius+=.012*smooth(.6,.3,Math.abs(out))*smooth(knee.y+.04,knee.y+.07,p.y)*(1-smooth(knee.y+.21,knee.y+.25,p.y));
  const leg=V(cx+Math.cos(angle)*radius*.97,p.y,cz+Math.sin(angle)*radius),hip=V(p.x*C.hip[0],p.y,hipZ+(p.z-hipZ)*C.hip[1]);
  // Each leg keeps to its own side (crossed at the inseam, the two crumpled into specks of light).
  p.copy(leg.lerp(hip,join));if(p.x*side<0)p.x=0;
  const crotch=(1-smooth(.045,.17,Math.abs(p.x)))*smooth(thigh.y-.3,thigh.y-.13,p.y)*(1-smooth(waist-.12,waist,p.y));
  // (The seat hangs back; the front stays flat, never a pouch.)
  p.y-=C.crotch*crotch;if(p.z<hipZ)p.z-=.02*crotch;
  p.y-=C.drop*(1-smooth(hem,hem+.08,v.p.y));
  // Loose at the knee: the leg bends at the joint, the cloth over a longer stretch.
  const w=new Map<number,number>(),soft=1-smooth(.02,.09,Math.abs(v.p.y-knee.y));
  for(const [j,n] of v.w){
   const name=m.bones[j].name;
   if(name.startsWith('calf_')&&v.p.y>knee.y){const t=m.bone(name.replace('calf','thigh'));w.set(t,(w.get(t)??0)+n*.5*soft);w.set(j,(w.get(j)??0)+n*(1-.5*soft));}
   else w.set(j,(w.get(j)??0)+n);
  }
  push(b,p,w,PART.leg,out*C.radius[0],0);
 }
 // (Not the hands and forearms: hanging at the sides, as Kelly's do, they reach below the waistband.)
 for(const poly of cutTriangles(body,under,poly=>poly.some(v=>armWeight(m,v)>.5)?[]:clip(clip(poly,p=>p.y-hem),p=>waist-p.y)))
  for(let k=1;k<poly.length-1;k++)[poly[0],poly[k],poly[k+1]].forEach(emit);
 return {b,hem:hem-C.drop,waist,knee:knee.y,covers:(p:T.Vector3,arm:boolean)=>!arm&&p.y>hem+.02&&p.y<waist-.008};
}

/** A dome over the skull (hair room included) whose rim runs from `front` above the brow round to `back` (m from the
 * skull's middle); `lift` puts out the turned-up band nearest the rim (a beanie's cuff). Vertices: a ring per row. */
function dome(m:Body,{room,front,back,lift=0,band=.72,rows=16,columns=40}:{room:number;front:number;back:number;lift?:number;band?:number;rows?:number;columns?:number}){
 const s=m.skull,rx=s.rx+room,ry=s.ry+room,rz=s.rz+room,positions:number[]=[],uvs:number[]=[],index:number[]=[];
 for(let r=0;r<=rows;r++)for(let c=0;c<=columns;c++){
  const phi=c/columns*Math.PI*2,t=r/rows,toward=Math.cos(phi);
  // The rim's height round the head, then how far down the dome the row is.
  const rim=lerp(back,front,.5+.5*toward),theta=t*Math.acos(T.MathUtils.clamp(rim/ry,-1,1));
  const out=1+(t>band?lift/rx:0);
  positions.push(Math.sin(theta)*Math.sin(phi)*rx*out,s.y+Math.cos(theta)*ry,s.z+Math.sin(theta)*Math.cos(phi)*rz*out);uvs.push(phi*.08,t);
 }
 for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const a=r*(columns+1)+c,d=a+columns+1;index.push(a,d,a+1,a+1,d,d+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(index);
 return g;
}
const uvOf=(g:T.BufferGeometry)=>{const uv=g.getAttribute('uv');return (_:T.Vector3,i:number):[number,number]=>uv?[uv.getX(i),uv.getY(i)]:[0,0];};

/** A hood: up, a shell round the head open at the face, its lower edge gathered into the collar; down, a thick roll
 * round the back of the neck over a soft fold on the upper back. */
function hood(m:Body,up:boolean,collar:number){
 const s=m.skull,head=m.bone('Head'),neck=m.bone('neck_01'),chest=m.bone('spine_03'),neckJoint=m.joint('neck_01');
 if(up){
  const rows=28,columns=48,bottom=collar-.035,crown=s.y+s.ry+.045,positions:number[]=[],uvs:number[]=[],index:number[]=[];
  const face=(y:number)=>Math.max(0,1-((y-(s.y-.02))/.105)**2);
  for(let r=0;r<=rows;r++){
   const t=r/rows,y=lerp(bottom,crown,Math.sin(t*Math.PI/2)),top=Math.cos(t*Math.PI/2)**.5;
   // Sewn into the collar round the neck, opening out round the skull, peaked a little forward at the crown.
   const neckward=smooth(bottom,s.y-.07,y),close=r===rows?0:Math.min(1,top*1.15);
   const rx=lerp(.1,s.rx+.025,neckward)*close,rz=lerp(.1,s.rz+.03,neckward)*close;
   const cz=lerp(neckJoint.z-.01,s.z,smooth(bottom,s.y-.06,y))+.02*smooth(s.y,crown,y);
   // The face's opening: each row runs round the back from one edge of it to the other (from the chin to the brow,
   // widest at the eyes), so the edge is smooth however few the rows; above and below it the row closes in front.
   const open=1.05*face(y);
   for(let c=0;c<=columns;c++){const phi=lerp(open,Math.PI*2-open,c/columns);positions.push(Math.sin(phi)*rx,y,cz+Math.cos(phi)*rz);uvs.push(phi,t);}
  }
  for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const a=r*(columns+1)+c,d=a+columns+1;index.push(a,d,a+1,a+1,d,d+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(index);
  const weigh=(p:T.Vector3)=>{const h=smooth(s.y-.12,s.y-.03,p.y),n=(1-h)*smooth(collar-.04,collar+.03,p.y);return blend([head,h],[neck,n],[chest,1-h-n]);};
  return shaped(g,PART.hood,weigh,uvOf(g));
 }
 // Down: the roll, round the back and sides of the neck (open in front), on a soft fold over the hoodie's back.
 // (The torus's arc, centred on the back once it's laid flat: angle a lies along (cos a, 0, sin a).)
 const arc=Math.PI*1.25,roll=new T.TorusGeometry(1,.3,10,40,arc),rp=roll.getAttribute('position');
 // Its ends pinched shut (left open, the tube's dark inside showed either side of the neck).
 for(let i=0;i<rp.count;i++){
  const x=rp.getX(i),y=rp.getY(i);let u=Math.atan2(y,x);if(u<-.01)u+=Math.PI*2;
  const pinch=smooth(0,.4,Math.min(u,arc-u)),cx=Math.cos(u),cy=Math.sin(u);rp.setXYZ(i,cx+(x-cx)*pinch,cy+(y-cy)*pinch,rp.getZ(i)*pinch);
 }
 roll.rotateZ(Math.PI*.875);roll.rotateX(Math.PI/2);
 roll.scale(.115,.09,.105).translate(0,collar-.012,neckJoint.z-.012);
 const fold=new T.SphereGeometry(1,24,12,Math.PI,Math.PI,0,Math.PI);fold.scale(.13,.11,.035).translate(0,collar-.11,torsoBack(m)+.005);
 const g=mergeGeometries([roll,fold]);
 const weigh=(p:T.Vector3)=>{const n=smooth(collar-.04,collar+.02,p.y)*.5;return blend([neck,n],[chest,1-n]);};
 return shaped(g,PART.hood,weigh);
}
/** The hoodie's back over the shoulder blades (cutHoodie), where the hood's fold and the backpack sit. */
const torsoBack=(m:Body)=>m.chest.back-SKATE_CUT.hoodie.ease;
function mergeGeometries(list:T.BufferGeometry[]){
 const positions:number[]=[],index:number[]=[];let base=0;
 for(const g of list){const p=g.getAttribute('position');for(let i=0;i<p.count;i++)positions.push(p.getX(i),p.getY(i),p.getZ(i));
  if(g.index)for(const i of g.index.array)index.push(i+base);else for(let i=0;i<p.count;i++)index.push(i+base);base+=p.count;g.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(index);return g;
}
/** Drawstrings from the collar (or the hood's chin), lying down the chest on the hoodie (its front by height, and the
 * cloth's own weights, so they move with it). */
function drawstrings(collar:number,up:boolean,hoodie:{front:(y:number)=>number;weightsAt:(p:T.Vector3)=>Map<number,number>}){
 const parts:T.BufferGeometry[]=[];
 for(const side of [-1,1]){
  const top=up?collar-.005:collar-.02,points=[];
  for(let k=0;k<=8;k++){const y=top-k*.025;points.push(V(side*lerp(.032,.04,k/8),y,hoodie.front(y)+.0045));}
  parts.push(new T.TubeGeometry(new T.CatmullRomCurve3(points),24,.0035,5,false));
 }
 return shaped(mergeGeometries(parts),PART.trim,hoodie.weightsAt);
}
/** Wayfarer-style shades: a thick black frame across the brow, dark lenses, arms back to the ears. */
function shades(m:Body){
 const e=m.eyes,head=m.bone('Head'),cx=.038,w=.026,h=.02,y=e.y+.002;
 // Each lens wider at the top than the bottom, its outer corner lifted; the frame round both, a bridge between.
 const lens=(o:number)=>{const p=new T.Path(),x=o*cx;p.moveTo(x-o*w,y+h*.62);p.lineTo(x+o*w*1.04,y+h*.72);
  p.quadraticCurveTo(x+o*w*1.12,y-h*.5,x+o*w*.5,y-h*.86);p.quadraticCurveTo(x-o*w*.62,y-h*.96,x-o*w,y-h*.25);p.closePath();return p;};
 const frame=new T.Shape();frame.moveTo(-.075,y+.023);frame.lineTo(.075,y+.023);frame.quadraticCurveTo(.08,y-.012,.062,y-.026);
 frame.quadraticCurveTo(.035,y-.034,.012,y-.016);frame.quadraticCurveTo(0,y-.009,-.012,y-.016);frame.quadraticCurveTo(-.035,y-.034,-.062,y-.026);
 frame.quadraticCurveTo(-.08,y-.012,-.075,y+.023);
 const holes=[-1,1].map(lens);frame.holes.push(...holes);
 // Wrapped round the face (the ends further back), clear of the brow.
 const z=m.brow+.014,bend=(g:T.BufferGeometry,depth:number)=>{const p=g.getAttribute('position');for(let i=0;i<p.count;i++){const x=p.getX(i);p.setZ(i,z+p.getZ(i)*depth-x*x*3.2);}return g;};
 const rims=bend(new T.ExtrudeGeometry(frame,{depth:1,bevelEnabled:false,curveSegments:8}),.008);
 const lenses=mergeGeometries(holes.map(hole=>bend(new T.ShapeGeometry(new T.Shape(hole.getPoints(10)),10),0).translate(0,0,.003)));
 // Arms from the hinges back past the temples to the ears, splayed to clear the sides of the head.
 const ends=z-.075*.075*3.2;
 const arms=mergeGeometries([-1,1].map(o=>new T.TubeGeometry(new T.CatmullRomCurve3([V(o*.075,y+.016,ends+.004),V(o*(m.skull.rx+.003),y+.016,ends-.06),V(o*(m.skull.rx+.007),y+.01,m.skull.z+.005)]),10,.0032,5,false)));
 return {frame:shaped(mergeGeometries([rims,arms]),PART.trim,()=>only(head)),lenses:shaped(lenses,PART.trim,()=>only(head))};
}
/** A rucksack on the upper back, straps over the shoulders and back under the arms (placed down from the shoulders). */
function backpack(m:Body){
 const chest=m.bone('spine_03'),mid=m.bone('spine_02'),spine=V(0,m.shoulders-.144,m.joint('spine_03').z),back=torsoBack(m),front=m.chest.front+SKATE_CUT.hoodie.ease;
 const sack=new RoundedBoxGeometry(.3,.4,.13,4,.05).translate(0,spine.y-.1,back-.06);
 const pocket=new RoundedBoxGeometry(.22,.16,.05,3,.022).translate(0,spine.y-.2,back-.13);
 const straps:T.BufferGeometry[]=[];
 for(const side of [-1,1]){
  // Off the top of the pack, over the shoulder, down the chest, under the arm and back to the pack's foot.
  const s=(x:number,y:number,z:number)=>V(side*x,y,z);
  const path=new T.CatmullRomCurve3([s(.08,spine.y+.08,back-.01),s(.1,spine.y+.225,spine.z-.08),s(.108,spine.y+.16,front-.005),s(.12,spine.y-.03,front+.008),s(m.chest.halfW+SKATE_CUT.hoodie.ease*.6,spine.y-.19,spine.z-.03),s(.13,spine.y-.28,back-.01)]);
  straps.push(new T.TubeGeometry(path,24,.013,6,false));
 }
 const weigh=(p:T.Vector3)=>{const low=smooth(spine.y-.1,spine.y-.3,p.y);return blend([chest,1-low*.5],[mid,low*.5]);};
 return {sack:shaped(mergeGeometries([sack,pocket]),PART.trim,weigh),straps:shaped(mergeGeometries(straps),PART.trim,weigh)};
}

export interface SkateWear {
 /** Every piece (only the fit's are shown). */
 readonly pieces:readonly T.SkinnedMesh[];
 readonly fit:SkateFit|undefined;
 /** What the fit covers: the tee, the boardshorts and the hair are put away under it. */
 readonly covers:{torso:boolean;legs:boolean;hair:boolean};
 wear(fit:SkateFit|undefined):void;
 /** The skin still to draw under the fit, from an index of the body's (triangles the fit hides are left out). */
 skin(index:T.BufferAttribute):T.BufferAttribute;
 dispose():void;
}
/** Cut and shape every piece for a body at rest (the full skin: call before any of it is cut away; `under`, skin
 * already cut away under a garment of the body's own, as Kelly's under his shorts, is cut from that garment). */
export function createSkateWear(body:T.SkinnedMesh,under:readonly T.SkinnedMesh[]=[]):SkateWear{
 const m=measure(body),head=m.bones[m.bone('Head')];
 const hoodie=cutHoodie(body,m,under),jeans=cutTrousers(body,m,under,false),cargos=cutTrousers(body,m,under,true);
 const fabrics={hoodie:fabricMaterial('Skate hoodie'),trousers:fabricMaterial('Skate trousers'),hood:fabricMaterial('Skate hood'),hat:fabricMaterial('Skate hat'),
  fur:fabricMaterial('Skate trapper',{fur:true}),cap:fabricMaterial('Skate cap'),brim:fabricMaterial('Skate cap brim'),strings:fabricMaterial('Skate drawstrings'),
  pack:fabricMaterial('Skate backpack',{gloss:.25}),straps:fabricMaterial('Skate backpack straps',{gloss:.2})};
 for(const f of [fabrics.hoodie,fabrics.hood]){f.uniforms.wearHem.value=hoodie.hem;f.uniforms.wearCuff.value=hoodie.cuff;}
 fabrics.hoodie.uniforms.wearPockets.value=1;
 // (The trousers' wearHem: the waistband's lower edge.)
 fabrics.trousers.uniforms.wearHem.value=jeans.waist-.035;fabrics.trousers.uniforms.wearKnee.value=jeans.knee;
 const frameMaterial=new T.MeshPhysicalMaterial({color:0x0b0b0c,roughness:.28,clearcoat:.6,clearcoatRoughness:.2});frameMaterial.name='Skate shades frame';
 const lensMaterial=new T.MeshPhysicalMaterial({color:0x0a120e,roughness:.04,metalness:.3,clearcoat:1,envMapIntensity:1.4,side:T.DoubleSide});lensMaterial.name='Skate shades lenses';
 const hatBone=only(m.bone('Head'));
 const piece=(built:{b:Builder;index?:number[]},material:T.Material,name:string,merge=false)=>skinned(built.b,body,material,name,{merge,index:built.index});
 // Cut pieces were emitted as triangle soup: weld them so they shade smooth.
 const meshes={
  hoodie:skinned(hoodie.b,body,fabrics.hoodie.material,'Skate hoodie'),
  jeans:skinned(jeans.b,body,fabrics.trousers.material,'Skate jeans'),
  cargos:skinned(cargos.b,body,fabrics.trousers.material,'Skate cargos'),
  hoodUp:piece(hood(m,true,hoodie.collar),fabrics.hood.material,'Skate hood up'),
  hoodDown:piece(hood(m,false,hoodie.collar),fabrics.hood.material,'Skate hood down'),
  stringsUp:piece(drawstrings(hoodie.collar,true,hoodie),fabrics.strings.material,'Skate drawstrings up'),
  stringsDown:piece(drawstrings(hoodie.collar,false,hoodie),fabrics.strings.material,'Skate drawstrings'),
  beanie:(()=>{const g=dome(m,{room:SKATE_CUT.hair,front:.03,back:-.055,lift:.007});return piece(shaped(g,PART.hat,()=>hatBone,uvOf(g)),fabrics.hat.material,'Skate beanie');})(),
  ushanka:(()=>{
   const crown=dome(m,{room:SKATE_CUT.hair+.02,front:.04,back:-.03,band:2});
   const s=m.skull,flaps=[-1,1].map(o=>new T.SphereGeometry(1,16,10).scale(.022,.075,.062).translate(o*(s.rx+.032),s.y-.055,s.z+.005));
   const peak=new T.SphereGeometry(1,24,8).scale(s.rx+.04,.032,.03).translate(0,s.y+.05,m.brow+.03);
   const back=new T.SphereGeometry(1,24,8).scale(s.rx+.035,.04,.03).translate(0,s.y-.03,s.z-s.rz-.04);
   const g=mergeGeometries([crown,...flaps,peak,back]);return piece(shaped(g,PART.hat,()=>hatBone),fabrics.fur.material,'Skate trapper hat');
  })(),
  cap:(()=>{const g=dome(m,{room:SKATE_CUT.hair-.004,front:.035,back:-.02,band:2});return piece(shaped(g,PART.hat,()=>hatBone,uvOf(g)),fabrics.cap.material,'Skate cap');})(),
  brim:(()=>{
   // The brim flipped up off the front of the crown: from each point of the rim, out and steeply up.
   const s=m.skull,positions:number[]=[],index:number[]=[],rows=4,columns=20,room=SKATE_CUT.hair-.004,rimY=s.y+.035,tilt=1.2;
   for(let r=0;r<=rows;r++)for(let c=0;c<=columns;c++){
    const phi=lerp(-1,1,c/columns),out=r/rows*.075*(1-.4*phi*phi),nx=Math.sin(phi),nz=Math.cos(phi);
    positions.push(nx*(s.rx+room+out*Math.cos(tilt)),rimY+out*Math.sin(tilt)-.006*phi*phi,s.z+nz*(s.rz+room+out*Math.cos(tilt)));
   }
   for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const a=r*(columns+1)+c,d=a+columns+1;index.push(a,d,a+1,a+1,d,d+1);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(index);
   return piece(shaped(g,PART.trim,()=>hatBone),fabrics.brim.material,'Skate cap brim');
  })(),
  ...(()=>{const s=shades(m);return {frame:piece(s.frame,frameMaterial,'Skate shades'),lenses:piece(s.lenses,lensMaterial,'Skate shades lenses')};})(),
  ...(()=>{const p=backpack(m);return {sack:piece(p.sack,fabrics.pack.material,'Skate backpack'),straps:piece(p.straps,fabrics.straps.material,'Skate backpack straps')};})(),
 };
 const pieces=Object.values(meshes);
 // Which of the body's vertices the arms move (the trousers never hide a hand that hangs past the waistband).
 const onArm=(()=>{const g=body.geometry,si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight'),flags:boolean[]=[];
  for(let i=0;i<si.count;i++){let w=0;for(let k=0;k<4;k++)if(ARM_BONES.test(m.bones[si.getComponent(i,k)].name))w+=sw.getComponent(i,k);flags.push(w>.5);}return flags;})();
 let current:SkateFit|undefined;const covers={torso:false,legs:false,hair:false};
 /** The hair under a hat or hood (surfer-looks.ts hangs it off the Head bone; it may arrive after the fit). */
 function hideHair(){for(const c of head.children)if(c.name==='Look hair'&&c instanceof T.Mesh)for(const material of Array.isArray(c.material)?c.material:[c.material])if(material.visible===covers.hair)material.visible=!covers.hair;}
 for(const mesh of [meshes.beanie,meshes.ushanka,meshes.cap,meshes.hoodUp])mesh.onBeforeRender=hideHair;
 return {
  pieces,get fit(){return current;},covers,
  wear(fit){
   current=fit?.top||fit?.bottom||fit?.hat||fit?.shades||fit?.backpack?fit:undefined;
   const top=current?.top,bottom=current?.bottom,hat=current?.hat;
   for(const mesh of pieces)mesh.visible=false;
   if(top){
    meshes.hoodie.visible=true;const up=top.piece==='hoodie-up';
    meshes.hoodUp.visible=up;meshes.hoodDown.visible=!up;meshes.stringsUp.visible=up;meshes.stringsDown.visible=!up;
    dye(fabrics.hoodie,top.fabric,top.trim);dye(fabrics.hood,top.fabric,top.trim);dye(fabrics.strings,{pattern:'solid',color:top.trim});
   }
   if(bottom){
    (bottom.piece==='cargos'?meshes.cargos:meshes.jeans).visible=true;dye(fabrics.trousers,bottom.fabric);
    fabrics.trousers.uniforms.wearPockets.value=bottom.piece==='cargos'?1:0;
   }
   if(hat){
    const mesh=hat.piece==='beanie'?meshes.beanie:hat.piece==='ushanka'?meshes.ushanka:meshes.cap;mesh.visible=true;
    dye(hat.piece==='beanie'?fabrics.hat:hat.piece==='ushanka'?fabrics.fur:fabrics.cap,hat.fabric);
    if(hat.piece==='cap'){meshes.brim.visible=true;dye(fabrics.brim,{pattern:'solid',color:hat.fabric.color2??hat.fabric.color});}
   }
   if(current?.shades){meshes.frame.visible=true;meshes.lenses.visible=true;}
   if(current?.backpack){meshes.sack.visible=meshes.straps.visible=true;dye(fabrics.pack,{pattern:'solid',color:current.backpack.color});dye(fabrics.straps,{pattern:'solid',color:current.backpack.trim});}
   covers.torso=!!top;covers.legs=!!bottom;covers.hair=!!hat||top?.piece==='hoodie-up';hideHair();
  },
  skin(index){
   if(!covers.torso&&!covers.legs)return index;
   const p=body.geometry.getAttribute('position'),q=V(),kept:number[]=[];
   const hidden=(i:number)=>{q.fromBufferAttribute(p,i);return covers.torso&&hoodie.covers(q)||covers.legs&&jeans.covers(q,onArm[i]);};
   for(let f=0;f<index.count;f+=3){const a=index.getX(f),b=index.getX(f+1),c=index.getX(f+2);if(!hidden(a)||!hidden(b)||!hidden(c))kept.push(a,b,c);}
   return new T.Uint32BufferAttribute(kept,1);
  },
  dispose(){
   const materials=new Set<T.Material>();for(const mesh of pieces){mesh.removeFromParent();mesh.geometry.dispose();materials.add(mesh.material as T.Material);}
   materials.forEach(material=>material.dispose());
  },
 };
}

type Clothing={shirt:T.SkinnedMesh;shorts:T.SkinnedMesh;reset():void;outfit:'boardshorts'|'tee';update(time:number,speed:number,flutter:number,flowX?:number,flowZ?:number):void};
const riders=new Set<WeakRef<()=>void>>();
let listening=false;
/** The rider on the wave in a fit: the tee and boardshorts put away under its top and trousers, the skin under them
 * left out. Returns the rider's clothing as surfer-clothing.ts made it, outfit and all, so nothing else changes; a new
 * fit (skate-fits.ts saveSkateFit) is put on as it's chosen. */
export function dressRiderInFit<C extends Clothing>(appearance:{body:T.SkinnedMesh;clothing:C;wear:SkateWear},readFit:()=>SkateFit|undefined):C{
 const {body,clothing,wear}=appearance;
 // The outfit as chosen (the tee hides under a hoodie: its own getter would then read boardshorts).
 let outfit=clothing.outfit;
 function apply(){
  // The outfit's own skin first, then what the fit hides taken out of it. A fit is the whole look: its own top, or
  // none (DENIM is bare-chested), never the tee under it.
  clothing.outfit=wear.fit?'boardshorts':outfit;
  clothing.shorts.visible=!wear.covers.legs;
  const index=body.geometry.index;if(index)body.geometry.setIndex(wear.skin(index));
 }
 function change(){wear.wear(readFit());apply();}
 change();
 // (Held by the clothing, so the rider's fit lives as long as the rider; the window's list only weakly.)
 riders.add(new WeakRef(change));(clothing as {skateFit?:()=>void}).skateFit=change;
 if(!listening&&typeof window!=='undefined'){listening=true;window.addEventListener(SKATE_FIT_EVENT,()=>{for(const r of riders){const f=r.deref();if(f)f();else riders.delete(r);}});}
 return new Proxy(clothing,{
  get(target,key,receiver){return key==='outfit'?outfit:Reflect.get(target,key,receiver);},
  set(target,key,value,receiver){if(key==='outfit'){outfit=value;apply();return true;}return Reflect.set(target,key,value,receiver);},
 });
}
