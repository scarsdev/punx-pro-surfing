import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {BreakId} from './break-profile';
import {reefBounds,reefLine,sampleReef} from './reef-topography';

const noiseGLSL=`
 float apHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float apNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(apHash(i),apHash(i+vec2(1,0)),f.x),mix(apHash(i+vec2(0,1)),apHash(i+vec2(1,1)),f.x),f.y);}
 float apFbm(vec2 p){return .55*apNoise(p)+.28*apNoise(p*2.03+17.)+.17*apNoise(p*4.11-9.);}
`;

/** A small shared broadleaf crown, with overlapping asymmetric lobes rather
 * than the original single smooth pebble. Only the Atlas owns this geometry. */
function canopyGeometry(){
 const parts:THREE.BufferGeometry[]=[];
 for(const [x,y,z,s] of [[-.32,.03,-.1,.68],[.34,-.10,.16,.65],[.02,.32,-.12,.72],[.08,-.18,.42,.52]]){
  const g=new THREE.SphereGeometry(1,8,5),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   const a=p.getX(i),b=p.getY(i),c=p.getZ(i);
   const r=1+.12*Math.sin(a*8+c*5)*Math.sin(b*7-c*3);
   p.setXYZ(i,x+a*s*r,y+b*s*r,z+c*s*r);
  }
  g.computeVertexNormals();parts.push(g);
 }
 const result=mergeGeometries(parts)!;parts.forEach(g=>g.dispose());return result;
}

/** Atlas-only material kit. Wrap existing hooks, share each material/role pair,
 * and restore borrowed meshes before the environment replaces its resources. */
export function createAtlasPresentation(root:THREE.Group,location?:{id:BreakId;length:number}){
 const materials=new Map<string,THREE.MeshStandardMaterial>();
 const replacements:{mesh:THREE.Mesh;material:THREE.Material|THREE.Material[];geometry:THREE.BufferGeometry;cast:boolean;receive:boolean}[]=[];
 const canopy=canopyGeometry();
 let inland:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
 if(location&&location.id!=='cloudbreak'){
  const {id,length}=location,bounds=reefBounds(id),nx=96,nz=40,positions:number[]=[],colors:number[]=[],indices:number[]=[];
  // Continue the existing terrain field behind the modeled coast. This does
  // not move the shoreline, reef, landmarks or wave route.
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
   const x=bounds.x0-2200+(bounds.x1-bounds.x0+4400)*i/nx;
   const v=bounds.v1-2+2600*j/nz,z=reefLine(id,x)+v,s=sampleReef(id,x,z,length);
   positions.push(x,s.height-.15,z);colors.push(s.r,s.g,s.b);
   if(i<nx&&j<nz){const a=i*(nz+1)+j,b=a+nz+1;indices.push(a,a+1,b,b,a+1,b+1);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  inland=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));inland.name='Atlas continuous inland terrain';root.add(inland);
 }
 const detail={value:1};
 root.traverse(object=>{
  if(!(object instanceof THREE.Mesh)||!(object.material instanceof THREE.MeshStandardMaterial))return;
  const base=object.material,name=object.name.toLowerCase();
  const terrain=!!object.geometry.attributes.color&&!(object instanceof THREE.InstancedMesh)&&/seabed|terrain|hinterland|mountain|massif|coastline/.test(name);
  const foliage=/shrubs|canopy|crowns|branch tiers/.test(name)||((object instanceof THREE.InstancedMesh)&&object.geometry.type==='IcosahedronGeometry');
  const palm=/pinnate|palm/.test(name);
  const role=terrain?'terrain':foliage?'foliage':palm?'palm':'built';
  const key=base.uuid+role;
  let material=materials.get(key);
  if(!material){
   material=base.clone();materials.set(key,material);
   material.roughness=role==='built'?.82:.97;
   const inherited=base.onBeforeCompile.bind(base);
   material.onBeforeCompile=(shader,renderer)=>{
    inherited(shader,renderer);shader.uniforms.atlasDetail=detail;
    shader.vertexShader='varying vec3 apPosition;varying vec3 apLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     apLocal=position;vec4 ap=vec4(position,1.);
     #ifdef USE_INSTANCING
      ap=instanceMatrix*ap;
     #endif
     apPosition=(modelMatrix*ap).xyz;
    `);
    shader.fragmentShader='varying vec3 apPosition;varying vec3 apLocal;uniform float atlasDetail;\n'+noiseGLSL+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb*=.91+.18*grit;','');
    const surface=role==='terrain'?`
      float green=smoothstep(1.04,1.35,diffuseColor.g/max(.015,diffuseColor.r))*smoothstep(.1,2.,apPosition.y);
      float macro=apFbm(apPosition.xz*.026),apPatch=apFbm(apPosition.xz*.21);
      float crowns=apNoise(apPosition.xz*.75);
      vec3 cover=diffuseColor.rgb*(.60+.67*macro+.24*apPatch);
      cover=mix(cover,cover*vec3(1.19,1.01,.77),smoothstep(.48,.7,macro)*.65);
      cover*=.78+.35*apPatch+.13*crowns;
      vec3 sand=diffuseColor.rgb*(.82+.29*apFbm(apPosition.xz*.11));
      float wet=1.-smoothstep(.1,2.8,apPosition.y);
      sand*=1.-wet*.23;
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(sand,cover,green),atlasDetail);
    `:role==='foliage'||role==='palm'?`
      float clusters=apFbm(apPosition.xz*.65+apPosition.y*.18);
      float leaves=apNoise(apPosition.xz*3.1+apPosition.y);
      float baseShade=smoothstep(-.6,.7,apLocal.y);
      diffuseColor.rgb*=mix(1.,(.58+.51*clusters+.20*leaves)*(.78+.22*baseShade),atlasDetail);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,1.,.86),atlasDetail*.35);
    `:`
      float weather=apFbm(apPosition.xz*.7+apPosition.y*.3);
      diffuseColor.rgb*=mix(1.,.83+.20*weather,atlasDetail);
    `;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{'+surface+'}');
    // Derivative-filtered relief gives turf, sand and stone a surface at both
    // drone and close-up scales without a screen-space grain overlay.
    if(role==='terrain'||role==='foliage')shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     float apRelief=apFbm(apPosition.xz*${role==='terrain'?'.34':'1.2'});
     vec3 apDx=dFdx(vViewPosition),apDy=dFdy(vViewPosition);
     vec3 apBump=dFdx(apRelief)*normalize(apDx)+dFdy(apRelief)*normalize(apDy);
     normal=normalize(normal+apBump*atlasDetail*${role==='terrain'?'1.4':'2.5'});
    `);
   };
   material.customProgramCacheKey=()=>`atlas-natural-v1-${role}-${base.customProgramCacheKey()}`;
  }
  replacements.push({mesh:object,material:base,geometry:object.geometry,cast:object.castShadow,receive:object.receiveShadow});
  object.material=material;object.receiveShadow=true;
  // Large ground patches receive shadows; coral below the sea isn't a caster.
  object.castShadow=!terrain&&!object.parent?.parent?.name.includes('Submerged coral');
  if(foliage&&(object instanceof THREE.InstancedMesh)&&object.geometry.type==='IcosahedronGeometry')object.geometry=canopy;
 });
 let disposed=false;
 return {setRelief(value:boolean){detail.value=value?0:1;},dispose(){if(disposed)return;disposed=true;
  for(const r of replacements){r.mesh.material=r.material;r.mesh.geometry=r.geometry;r.mesh.castShadow=r.cast;r.mesh.receiveShadow=r.receive;}
  materials.forEach(m=>m.dispose());canopy.dispose();
  if(inland){root.remove(inland);inland.geometry.dispose();inland.material.dispose();}
 }};
}

/** Refine the existing depth/refraction optics only in the Atlas. The shared
 * game water and the authored swell's travel, timing and power are untouched. */
export function refineAtlasWater(material:THREE.MeshPhysicalMaterial){
 const original=material.onBeforeCompile.bind(material);
 material.onBeforeCompile=(shader,renderer)=>{
  original(shader,renderer);
  shader.fragmentShader=noiseGLSL+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('vec3 bottomLight=bed.rgb*reefTexture*',`
    float reefPatches=apFbm(bedXZ*.085+apFbm(bedXZ*.017)*4.);
    float reefColonies=apFbm(bedXZ*.38);
    float sandChannels=smoothstep(.51,.65,reefPatches);
    vec3 aerialBed=bed.rgb*mix(.83+.25*reefColonies,1.045,sandChannels);
    aerialBed=mix(aerialBed,aerialBed*vec3(.69,.90,.79),(1.-sandChannels)*clearWater*.25);
    vec3 bottomLight=aerialBed*reefTexture*`);
  shader.fragmentShader=shader.fragmentShader.replace('foam=max(foam,wash*smoothstep(.40,.70,cells+washPulse*.13)*.40);',`
    float shorePatch=apFbm(localXZ*.18+vec2(waveTime*.015,0.));
    foam=max(foam,wash*smoothstep(.48,.77,cells+washPulse*.12)*(.13+.20*shorePatch));
   `);
 };
 material.customProgramCacheKey=()=> 'atlas-water-natural-v1';
}
