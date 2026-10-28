import * as THREE from 'three';
import {bakeImpostor,HEMI_OCT_GLSL,type ImpostorBake} from './vendor/kelingking-veg/index.js';
import {growPlant,grownLeafAtlas,grownSeed,type GrownSpecies} from './kelingking-plants';
import type {FoliageLook} from './coast-light';
import {addHaze,FLUTE_HAZE_GLSL,FLUTE_LOOK,type HazeUniforms} from './real-coast';
import {plantsSphere,strips} from './coast-tiles';

/**
 * Plants far off drawn as impostors (Kelingking veg/impostors.js, MIT): each grown plant is
 * baked once, at load, from 8x8 view directions over the upper hemisphere into a colour atlas
 * and a data atlas (normal, depth, how deep in the crown: vendor impostor-bake-rt.js). Each
 * plant is one card turned to the nearest baked view. Lit as the 3D plants are (a standard
 * material and the coast's light, coast-light.ts): the baked normal per pixel, light through
 * the crown from the baked depth, the sky seen from inside it, and the sheen of many leaves.
 * So a tree in the hills is the same tree as the one by the beach, never a painted card.
 */
/** A plant: foot, height, turn, tint (-1..1 as 0..1), and how far it is stretched across (w, 1 as grown). */
export interface ImpostorPlant {x:number;y:number;z:number;h:number;rot:number;tint:number;w?:number}

const blank=new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1);blank.needsUpdate=true;

const VERT_PARS=`attribute vec4 iPosScale;attribute vec4 iYawTint;
uniform vec3 impCenter,impCamLocal;uniform float impRadius,impGrid;
varying vec2 impUv;varying vec3 impCard,impFrameDir,impFoot;varying float impYaw,impScale,impTint,impW;
${HEMI_OCT_GLSL}
vec3 impRotY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
`;
// The card: the plant's bounding sphere, faced toward the camera from the nearest baked view.
// A plant stretched across (a low, wide mound: iYawTint.z) has its view chosen and its card built
// in the plant's own unstretched space, then stretched with it: the same picture as the 3D plant's.
const CARD=`
 float impS=iPosScale.w,impYawV=iYawTint.x;vec3 impA=vec3(iYawTint.z>0.?iYawTint.z:1.);impA.y=1.;
 vec3 impCL=iPosScale.xyz+impRotY(impCenter*impA*impS,impYawV);
 vec3 impViewW=normalize(impCamLocal-impCL);
 vec2 impCell=floor(hemiOctEncode(normalize(impRotY(impViewW,-impYawV)/impA))*(impGrid-1.)+.5);
 vec3 impD=hemiOctDecode(impCell/(impGrid-1.));
 vec3 impUp=abs(impD.y)>.999?vec3(0.,0.,-1.):vec3(0.,1.,0.);
 vec3 impXL=normalize(cross(impUp,impD)),impYL=cross(impD,impXL);
 vec3 impPos=impCL+impRotY(impA*(impXL*position.x+impYL*position.y),impYawV)*impRadius*impS;
 impCard=impPos;impFrameDir=impRotY(impA*impD,impYawV);impFoot=iPosScale.xyz;impYaw=impYawV;impScale=impS;impTint=iYawTint.y;impW=impA.x;
 impUv=(impCell+position.xy*.5+.5)/impGrid;
`;

function impostorMaterial(u:Record<string,THREE.IUniform>,foliage:FoliageLook){
 const m=new THREE.MeshStandardMaterial({roughness:.62,side:THREE.DoubleSide});
 m.userData.foliage={...foliage,impostor:true,shadeAttr:false};
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,u);
  shader.vertexShader=VERT_PARS+'uniform sampler2D tFlute;uniform vec4 fluteRect,fluteK;varying vec3 impVX,impVY,impVZ;varying float impFl;\n'+shader.vertexShader
   .replace('#include <beginnormal_vertex>',CARD+`
 impVX=normalMatrix*vec3(1.,0.,0.);impVY=normalMatrix*vec3(0.,1.,0.);impVZ=normalMatrix*vec3(0.,0.,1.);
 // The ground's erosion flutes under the plant (real-coast.ts), over about its crown: canopy in a gully sits in shade.
 impFl=fluteK.y>0.?(textureLod(tFlute,(iPosScale.xz-fluteRect.xy)/fluteRect.zw,2.).b*255.-128.)/127.*fluteK.y:0.;
 vec3 objectNormal=impFrameDir;
 #ifdef USE_TANGENT
 vec3 objectTangent=vec3(1.,0.,0.);
 #endif`)
   // Nudged toward the viewer, so a slope does not cut through the card's foot.
   .replace('#include <begin_vertex>','vec3 transformed=impPos+impViewW*impRadius*impS*.45;');
  shader.fragmentShader=`uniform sampler2D impColor,impData;uniform float impRadius;uniform vec3 impSunLocal,impCrownC,impCrownR;
uniform vec4 fluteK;uniform vec3 impTintC;uniform float impFarGrey;varying vec2 impUv;varying vec3 impCard,impFrameDir,impFoot,impVX,impVY,impVZ;varying float impYaw,impScale,impTint,impW,impFl;
float impSelf=1.,impAO=1.,impFlS=1.;
${FLUTE_HAZE_GLSL}
#define FOL_SELF impSelf
#define FOL_AO impAO
vec3 impRotY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
vec3 impOct(vec2 e){e=e*2.-1.;vec3 n=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y);if(n.y<0.)n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);return normalize(n);}
`+shader.fragmentShader.replace('#include <map_fragment>',`
 // The mip level, held to where a texel still shapes the crown (frames are 128 to 160 texels):
 // past that a texel averages a whole frame and the card would show as a square.
 vec2 isz=vec2(textureSize(impColor,0)),itdx=dFdx(impUv*isz),itdy=dFdy(impUv*isz);
 float imip=min(max(0.,.5*log2(max(dot(itdx,itdx),dot(itdy,itdy)))),3.);
 vec4 ic=textureLod(impColor,impUv,imip);
 // A crisp edge up close; further off, the averaged leaves and gaps as dithered coverage.
 float ialpha=mix((ic.a-.45)/max(fwidth(ic.a),1e-3)+.5,ic.a*1.25,smoothstep(.5,2.,imip));
 float ithr=mix(.5,.2+.6*fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453),smoothstep(1.,2.5,imip));
 #ifdef IMP_DEBUG
 vec4 impDbg=IMP_DEBUG==2?vec4(ic.a,imip/8.,clamp(ialpha,0.,1.),1.):vec4(fract(impUv*8.),isz.x>2.?1.:0.,1.);if(any(isnan(impUv)))impDbg=vec4(1.,1.,0.,1.);ialpha=1.;
 #endif
 if(ialpha<ithr)discard;
 vec3 ialb=ic.rgb*ic.rgb;
 // Plants vary (Kelingking's tint), and from a way off a canopy is a greyer green: leaves edge on,
 // twigs and dead leaves the atlas does not have.
 ialb*=mix(vec3(.82,.96,.8),vec3(1.16,1.08,.86),clamp(impTint,-1.,1.)*.5+.5)*impTintC;
 impFlS=max(1.+impFl*(impFl<0.?fluteK.z:fluteK.w),.12);ialb*=impFlS; // as the ground: gullies in shade, ribs in the light
 float ifar=smoothstep(60.,260.,length(vViewPosition));
 ialb=mix(ialb,vec3(dot(ialb,vec3(.3,.55,.15)))*vec3(.92,1.04,.84),impFarGrey*ifar);
 diffuseColor.rgb*=ialb;
 vec4 idt=textureLod(impData,impUv,imip);
 impAO=mix(.25,1.,idt.a);
 { // light through the crown to this point, from the baked depth (as the 3D plant does per vertex)
  vec3 P=impCard+impFrameDir*(idt.b*2.-1.)*impRadius*impScale;
  vec3 iA=vec3(impW,1.,impW),q=(impRotY(P-impFoot,-impYaw)/(impScale*iA)-impCrownC)/impCrownR,dd=impRotY(impSunLocal,-impYaw)/iA/impCrownR;
  float a=dot(dd,dd),b=dot(q,dd),c=dot(q,q)-1.,disc=b*b-a*c;
  float t=disc>0.?max((-b+sqrt(disc))/a,0.):0.;
  impSelf=exp(-folLook.x*t);
 }`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 { vec3 iN=impRotY(normalize(impOct(idt.rg)/vec3(impW,1.,impW)),impYaw);vec3 nv=normalize(impVX*iN.x+impVY*iN.y+impVZ*iN.z);
   normal=dot(nv,vViewPosition)<0.?-nv:nv; }`).replace('#include <dithering_fragment>',`gl_FragColor.rgb*=mix(vec3(1.),fluteThroughHaze(impFlS),clamp(rcHaze,0.,.94)*${FLUTE_LOOK.haze.toFixed(2)}); // (as the ground: through part of the haze)\n#include <dithering_fragment>`+'\n #ifdef IMP_DEBUG\n gl_FragColor=IMP_DEBUG>1?impDbg:vec4(1.,0.,0.,1.);\n #endif');
 };
 m.customProgramCacheKey=()=>'coast-impostor-v3';
 return m;
}
function impostorDepth(u:Record<string,THREE.IUniform>){
 // (Its own sampler: a depth material's map uniform is reset to material.map every frame,
 // which aliased onto the shared colour atlas would wipe it.)
 const m=new THREE.MeshDepthMaterial({side:THREE.DoubleSide});
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,u);
  shader.vertexShader=VERT_PARS+shader.vertexShader.replace('#include <begin_vertex>',CARD+'vec3 transformed=impPos+impViewW*impRadius*impS*.45;');
  shader.fragmentShader='uniform sampler2D impColor;varying vec2 impUv;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if(textureLod(impColor,impUv,2.).a<.5)discard;');
 };
 m.customProgramCacheKey=()=>'coast-impostor-depth-v2';
 return m;
}

interface Kind {key:string;geometry:THREE.BufferGeometry;foliage:FoliageLook;frame:number;u:Record<string,THREE.IUniform>;material:THREE.MeshStandardMaterial;bake?:ImpostorBake}

/** The ground's erosion-flute map (real-coast.ts look.flutes): shared uniforms, so the plants shade with it once it loads. */
export interface FluteUniforms {tFlute:THREE.IUniform<THREE.Texture>;fluteRect:THREE.IUniform<THREE.Vector4>;fluteK:THREE.IUniform<THREE.Vector4>}

/** A location's canopy (real-coast.ts look.forest): a tint over the plants' own colours, and how far toward a grey green
 * a canopy far off turns (default .5: leaves edge on, twigs and dead leaves the atlas lacks). */
export interface ForestLook {tint?:number;farGrey?:number}
export function createImpostors(haze:HazeUniforms,flutes:FluteUniforms={tFlute:{value:blank},fluteRect:{value:new THREE.Vector4(0,0,1,1)},fluteK:{value:new THREE.Vector4()}},forest:ForestLook={}){
 const tintC=new THREE.Color(forest.tint??0xffffff),forestU={impTintC:{value:new THREE.Vector3(tintC.r,tintC.g,tintC.b)},impFarGrey:{value:forest.farGrey??.5}};
 const kinds=new Map<string,Kind>(),pending:Kind[]=[],meshes:THREE.Mesh[]=[];
 const kind=(species:GrownSpecies,variant:number,frame=128)=>{
  const key=species+':'+variant;let k=kinds.get(key);if(k)return k;
  // The same plant as the grown variant (coast-features: seed and shape match, lod 0 for the bake),
  // so a plant passing between its 3D form and its card keeps its shape.
  const model=growPlant(species,grownSeed(species,variant),0);
  const u:Record<string,THREE.IUniform>={impColor:{value:blank},impData:{value:blank},impCenter:{value:new THREE.Vector3()},impRadius:{value:1},impGrid:{value:8},
   impCamLocal:{value:new THREE.Vector3()},impSunLocal:{value:new THREE.Vector3(0,1,0)},impCrownC:{value:model.foliage.crownC},impCrownR:{value:model.foliage.crownR},...flutes,...forestU};
  const material=impostorMaterial(u,model.foliage);addHaze(material,haze,'impostor-'+key);
  material.userData.coastDepth=impostorDepth(u);
  k={key,geometry:model.geometry,foliage:model.foliage,frame,u,material};kinds.set(key,k);pending.push(k);return k;
 };
 const quad=new THREE.PlaneGeometry(2,2);
 const inv=new THREE.Matrix4(),v=new THREE.Vector3();
 const card=(k:Kind,g:THREE.InstancedBufferGeometry,name:string)=>{
  const mesh=new THREE.Mesh(g,k.material);mesh.name=name;
  // The camera (and the sun) in the plants' own space, for choosing each card's view.
  mesh.onBeforeRender=(_r,_s,camera)=>{inv.copy(mesh.matrixWorld).invert();k.u.impCamLocal.value.copy(camera.getWorldPosition(v)).applyMatrix4(inv);
   const sun=haze.coastLight?.coastSunDir.value;if(sun)k.u.impSunLocal.value.copy(sun).transformDirection(inv);};
  meshes.push(mesh);return mesh;
 };
 return {
  kind,
  /** Instanced cards for a kind's plants (positions in the parent's space), in strips along the
   * shore with their own bounds, so the strips out of view are left out (coast-tiles.ts). */
  mesh(k:Kind,plants:ImpostorPlant[],name:string){
   const group=new THREE.Group();group.name=name;group.userData.dryLand=true;
   for(const ids of strips(plants.map(p=>p.x))){
    const g=new THREE.InstancedBufferGeometry();g.index=quad.index;g.setAttribute('position',quad.attributes.position);
    const a=new Float32Array(ids.length*4),b=new Float32Array(ids.length*4);
    ids.forEach((id,i)=>{const p=plants[id];a.set([p.x,p.y,p.z,p.h],i*4);b.set([p.rot,p.tint*2-1,p.w??1,0],i*4);});
    g.setAttribute('iPosScale',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('iYawTint',new THREE.InstancedBufferAttribute(b,4));g.instanceCount=ids.length;
    g.boundingSphere=plantsSphere(ids.map(id=>plants[id])); // (the quad's own bounds would cull every card)
    group.add(card(k,g,name));
   }
   return group;
  },
  /** Cards for a changing set of plants (at most capacity, within bounds): the far side of a
   * plant's level of detail (coast-features.ts). */
  dynamic(k:Kind,capacity:number,name:string,bounds:THREE.Sphere){
   const g=new THREE.InstancedBufferGeometry();g.index=quad.index;g.setAttribute('position',quad.attributes.position);
   const a=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage),b=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage);
   g.setAttribute('iPosScale',a);g.setAttribute('iYawTint',b);g.instanceCount=0;g.boundingSphere=bounds;
   const mesh=card(k,g,name);mesh.visible=false;
   return {mesh,set(list:readonly ImpostorPlant[]){
    list.forEach((p,i)=>{a.array[i*4]=p.x;a.array[i*4+1]=p.y;a.array[i*4+2]=p.z;a.array[i*4+3]=p.h;b.array[i*4]=p.rot;b.array[i*4+1]=p.tint*2-1;b.array[i*4+2]=p.w??1;});
    g.instanceCount=list.length;a.clearUpdateRanges();b.clearUpdateRanges();a.addUpdateRange(0,list.length*4);b.addUpdateRange(0,list.length*4);a.needsUpdate=b.needsUpdate=true;mesh.visible=list.length>0;}};
  },
  /** Bake what is waiting (needs the renderer: called from a render hook). */
  bakePending(renderer:THREE.WebGLRenderer){
   if(!pending.length)return false;
   for(const k of pending.splice(0)){
    const bake=bakeImpostor(renderer,k.geometry,grownLeafAtlas(),{grid:8,frame:k.frame});k.bake=bake;
    k.u.impColor.value=bake.color;k.u.impData.value=bake.data;k.u.impCenter.value.fromArray(bake.center);k.u.impRadius.value=bake.radius;k.u.impGrid.value=bake.grid;
    k.geometry.dispose();
   }
   return true;
  },
  get pending(){return pending.length>0;},
  /** (dev) each kind: baked, texture size */
  get status(){return [...kinds.values()].map(k=>({key:k.key,baked:!!k.bake,tex:(k.u.impColor.value as THREE.Texture&{image?:{width:number}})?.image?.width??0}));},
  dispose(){for(const k of kinds.values()){k.bake?.targets.forEach(t=>t.dispose());k.material.dispose();(k.material.userData.coastDepth as THREE.Material).dispose();}for(const m of meshes)m.geometry.dispose();quad.dispose();},
 };
}
export type Impostors=ReturnType<typeof createImpostors>;
