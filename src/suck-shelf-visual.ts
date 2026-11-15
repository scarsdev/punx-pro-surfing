/** The very shallow reef in front of a suck (suck-shelf.ts) and its coral heads, drawn in wave coordinates beside the
 * wave (main.ts adds it to the wave's world): barnacled reef rock and coral just under the surface, seen through the
 * thin water the suck leaves on it. */
import * as THREE from 'three';
import {BREAK_ORIGIN,breakShapeVersion,breakVariant,type BreakProfile} from './break-profile';
import {reefNoise} from './reef-topography';
import {suckShelf,suckShelfHeads,suckShelfHeight,suckShelfLine} from './suck-shelf';
import {seabedCoral} from './seabed-coral';
import {coralGeometry} from './break-environment';

/** Grid spacing (m) of the shelf's surface: fine enough for its relief and the lip. */
const STEP=.75;
/** Below this the shelf has sunk away into the reef around it: no surface drawn there. */
const SUNK=-6.5;

const GLSL_NOISE=`
float shH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float shN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(shH(i),shH(i+vec2(1,0)),f.x),mix(shH(i+vec2(0,1)),shH(i+vec2(1,1)),f.x),f.y);}
float shF(vec2 p){return shN(p)*.55+shN(p*2.13+7.1)*.3+shN(p*4.37+3.3)*.15;}
`;
/** One texture layer's lookups, re-offset over a few metres by noise (the way the water tiles its seabed photos,
 * clearwater-optics.ts cwCoralLayer) so it never shows a grid; and the rock's height as relief in the lighting. */
const GLSL_LAYERS=`
struct ShelfRock{vec3 c;float ao;float r;float h;};
vec3 shelfCoralLayer(vec2 q,float scale){
 vec2 uv=q/scale,dx=dFdx(uv),dy=dFdy(uv);
 float l=shN(q*1.3/scale)*6.,ia=floor(l),f=fract(l);
 vec3 a=textureGrad(shelfCoral,uv+sin(vec2(3.,7.)*ia),dx,dy).rgb,b=textureGrad(shelfCoral,uv+sin(vec2(3.,7.)*(ia+1.)),dx,dy).rgb;
 return mix(a,b,smoothstep(.25,.75,f));
}
ShelfRock shelfRockAt(vec2 uv,vec2 dx,vec2 dy){
 return ShelfRock(textureGrad(seaRock,uv,dx,dy).rgb,textureGrad(seaRockAO,uv,dx,dy).r,textureGrad(seaRockRough,uv,dx,dy).r,textureGrad(seaRockHeight,uv,dx,dy).r);
}
ShelfRock shelfRockMix(ShelfRock a,ShelfRock b,float t){return ShelfRock(mix(a.c,b.c,t),mix(a.ao,b.ao,t),mix(a.r,b.r,t),mix(a.h,b.h,t));}
ShelfRock shelfRockLayer(vec2 q,float scale){
 vec2 uv=q/scale,dx=dFdx(uv),dy=dFdy(uv);
 float l=shN(q*1.3/scale)*6.,ia=floor(l),f=fract(l);
 return shelfRockMix(shelfRockAt(uv+sin(vec2(3.,7.)*ia),dx,dy),shelfRockAt(uv+sin(vec2(3.,7.)*(ia+1.)),dx,dy),smoothstep(.25,.75,f));
}
// (three's bump mapping, perturbNormalArb, on the rock's height.)
vec3 shelfBump(vec3 pos,vec3 n,float h,float strength){
 vec3 dpx=dFdx(pos),dpy=dFdy(pos);float dhx=dFdx(h)*strength,dhy=dFdy(h)*strength;
 vec3 r1=cross(dpy,n),r2=cross(n,dpx);float det=dot(dpx,r1);
 return normalize(abs(det)*n-sign(det)*(dhx*r1+dhy*r2));
}
`;
/** The shallow reef, by part: the shelf and its coral heads.
 * - Shelf: barnacled reef rock (sea-rock-*.jpg, 3dtextures.me "Sea Rock 001", the user's pick) over metre-scale tiles,
 *   its colour, crevice shadow (AO), roughness and height (bump), with the coral photo the water draws the reef with
 *   (coral-reef-bed.jpg, from the user's reef photo; clearwater-optics.ts cwCoralBed) in patches, graded to the break's
 *   reef (seabed-coral.ts: Nias's mostly dead, bleached platform).
 * - Heads: the reef's coral heads (break-environment.ts coralGeometry), the same rock wrapped round them (mapped onto
 *   each side), tinted by the reef's coral colours.
 * Wet: darker and glossier than the same reef dry. */
type ReefPart='shelf'|'heads';
type ShelfUniforms={shelfCoral:{value:THREE.Texture};shelfBleach:{value:number};
 seaRock:{value:THREE.Texture};seaRockAO:{value:THREE.Texture};seaRockRough:{value:THREE.Texture};seaRockHeight:{value:THREE.Texture}};
function wetReef(m:THREE.MeshStandardMaterial,part:ReefPart,u:ShelfUniforms){
 const instanced=part!=='shelf';
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,u);
  shader.vertexShader='varying vec3 shelfP;\nvarying vec3 shelfN;\n'+shader.vertexShader
   .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nshelfP=(modelMatrix*'+(instanced?'instanceMatrix*':'')+'vec4(transformed,1.)).xyz;shelfN=normalize(mat3(modelMatrix)*'+(instanced?'mat3(instanceMatrix)*':'')+'objectNormal);');
  shader.fragmentShader='uniform float shelfBleach;\nuniform sampler2D shelfCoral,seaRock,seaRockAO,seaRockRough,seaRockHeight;\nvarying vec3 shelfP;\nvarying vec3 shelfN;\n'+GLSL_NOISE+GLSL_LAYERS
   +shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   ShelfRock rock=ShelfRock(vec3(1.),1.,.5,.5);
   ${part==='shelf'?`
   rock=shelfRockMix(shelfRockLayer(shelfP.xz,2.4),shelfRockLayer(shelfP.zx*vec2(-1.,1.)+11.,5.5),smoothstep(.45,.7,shF(shelfP.xz*.09+5.))*.6);
   vec3 coral=mix(shelfCoralLayer(shelfP.xz,4.6),shelfCoralLayer(shelfP.zx*vec2(-1.,1.)+17.,11.3),smoothstep(.40,.66,shF(shelfP.xz*.06+21.)));
   vec3 reef=mix(rock.c,coral*1.5,smoothstep(.5,.68,shF(shelfP.xz*.07+13.))*.85);
   // Broad tones across it: darker wet hollows, paler dried crowns.
   reef*=.75+.5*shF(shelfP.xz*.11+31.);
   reef=mix(reef,vec3(dot(reef,vec3(.3,.55,.15)))*vec3(1.1,1.,.84)*1.2,shelfBleach*.35);
   // Wet: darker and a touch richer than the same reef dry; its crevices shadowed.
   diffuseColor.rgb*=reef*rock.ao*.6;`:`
   {vec3 n=pow(abs(shelfN),vec3(4.));n/=n.x+n.y+n.z;vec2 q=shelfP.xz/1.8,qx=shelfP.zy/1.8+3.,qz=shelfP.xy/1.8+7.;
    rock=shelfRockMix(shelfRockMix(shelfRockAt(qx,dFdx(qx),dFdy(qx)),shelfRockAt(qz,dFdx(qz),dFdy(qz)),n.z/max(1e-4,n.x+n.z)),shelfRockAt(q,dFdx(q),dFdy(q)),n.y);}
   // The reef's coral colours on the instances, as a tint.
   diffuseColor.rgb=rock.c*rock.ao*mix(vec3(1.),diffuseColor.rgb/max(1e-3,dot(diffuseColor.rgb,vec3(.3,.55,.15))),.35)*.6;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15)))*vec3(1.1,1.,.84)*1.2,shelfBleach*.35);`}
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   // Wet rock: its own roughness pulled well down.
   roughnessFactor=.12+.55*rock.r;
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   normal=shelfBump(-vViewPosition,normal,rock.h,${part==='shelf'?'.09':'.06'});
  `);
 };m.customProgramCacheKey=()=>'suck-shelf-'+part+'-v5';
}

export function createSuckShelfVisual(){
 const root=new THREE.Group();root.name='Suck shelf: the very shallow reef in front of the suck';
 const loader=new THREE.TextureLoader(),map=(url:string,color=false)=>{const t=loader.load(url);if(color)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;};
 const uniforms:ShelfUniforms={shelfCoral:{value:map('/assets/water/coral-reef-bed.jpg',true)},shelfBleach:{value:0},
  seaRock:{value:map('/assets/water/sea-rock-color.jpg',true)},seaRockAO:{value:map('/assets/water/sea-rock-ao.jpg')},seaRockRough:{value:map('/assets/water/sea-rock-roughness.jpg')},seaRockHeight:{value:map('/assets/water/sea-rock-height.jpg')}};
 const shelfMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:0});wetReef(shelfMaterial,'shelf',uniforms);
 const headMaterial=new THREE.MeshStandardMaterial({roughness:.4,metalness:0});wetReef(headMaterial,'heads',uniforms);
 const baseHead=coralGeometry(36,22);
 let key='';
 function clear(){for(const o of [...root.children]){root.remove(o);if(o instanceof THREE.Mesh)o.geometry.dispose();}}
 function build(p:BreakProfile){
  const c=suckShelf(p)!;
  const x0=BREAK_ORIGIN+c.from*p.length-c.ease-6,x1=BREAK_ORIGIN+c.to*p.length+c.ease+6,b0=c.edge-c.lip-4,b1=c.edge+c.width+16;
  const nx=Math.ceil((x1-x0)/STEP),nb=Math.ceil((b1-b0)/STEP);
  const positions=new Float32Array((nx+1)*(nb+1)*3),colors=new Float32Array(positions.length),indices:number[]=[];
  const heights=new Float32Array((nx+1)*(nb+1));
  for(let i=0;i<=nx;i++){
   const x=x0+i*STEP;
   for(let j=0;j<=nb;j++){
    const bank=b0+j*STEP,z=suckShelfLine(p,x)+bank,k=i*(nb+1)+j,y=Math.max(SUNK-1,suckShelfHeight(p,x,z));
    heights[k]=y;positions.set([x,y,z],k*3);
    // Tints over the coral photo: green algae in patches, a pale crust here and there, pink coralline on the lip.
    const n=reefNoise(x*.21,bank*.21),algae=THREE.MathUtils.smoothstep(reefNoise(x*.09+31,bank*.11+7),.46,.68),crust=THREE.MathUtils.smoothstep(reefNoise(x*.33+5,bank*.29+19),.6,.82);
    const lip=1-THREE.MathUtils.smoothstep(bank,c.edge,c.edge+5),v=.85+.3*n;
    colors.set([v*(1-.25*algae+.2*crust+.12*lip),v*(1+.02*algae+.16*crust-.1*lip),v*(1-.3*algae+.08*crust-.1*lip)],k*3);
   }
  }
  for(let i=0;i<nx;i++)for(let j=0;j<nb;j++){
   const a=i*(nb+1)+j,b=a+nb+1;
   if(Math.max(heights[a],heights[a+1],heights[b],heights[b+1])<SUNK)continue;
   indices.push(a,a+1,b,b,a+1,b+1);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const shelf=new THREE.Mesh(geometry,shelfMaterial);shelf.name='Suck shelf: reef flat';root.add(shelf);
  const list=suckShelfHeads(p);
  if(list.length){
   const mesh=new THREE.InstancedMesh(baseHead.clone(),headMaterial,list.length),m=new THREE.Matrix4(),q=new THREE.Quaternion(),color=new THREE.Color(),up=new THREE.Vector3(0,1,0);
   list.forEach((h,i)=>{
    // A ruffled head sunk into the flat, its top where suck-shelf.ts has it.
    const sink=.25,tall=h.top-h.base+sink,yaw=reefNoise(h.x*.7,h.z*.7)*6.28;
    m.compose(new THREE.Vector3(h.x,h.top-tall,h.z),q.setFromAxisAngle(up,yaw),new THREE.Vector3(h.r,tall,h.r*(.75+.35*reefNoise(h.z,h.x))));
    mesh.setMatrixAt(i,m);
    // The reef's coral colours (break-environment.ts buildCoral).
    const a=reefNoise(h.x*.5+3,h.z*.5),b=reefNoise(h.x*.27+9,h.z*.31),d=reefNoise(h.z*.4+5,h.x*.4);
    color.setRGB(.15+a*.12,.17+b*.12,.065+d*.08);mesh.setColorAt(i,color);
   });
   mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();mesh.name='Suck shelf: coral heads';root.add(mesh);
  }
 }
 return {root,
  /** The break's shelf, built once per wave (it lies along the wave's own pocket line; none at a break without one). */
  configure(p:BreakProfile|undefined){
   const next=p&&suckShelf(p)?`${p.id}:${p.length}:${breakVariant(p)}:${breakShapeVersion(p)}`:'';if(next===key)return;key=next;clear();
   if(p&&next){uniforms.shelfBleach.value=seabedCoral(p.id)[3];build(p);}
  },
  dispose(){clear();baseHead.dispose();shelfMaterial.dispose();headMaterial.dispose();for(const k of ['shelfCoral','seaRock','seaRockAO','seaRockRough','seaRockHeight'] as const)uniforms[k].value.dispose();}};
}
