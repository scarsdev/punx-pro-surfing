import * as THREE from 'three';
import type {BreakId} from './break-profile';
import {coastalShoreOffset,reefLine} from './reef-topography';
import {COAST_PHOTOS,COAST_FRINGES,samplePhotoTrace,type CoastPhoto} from './photographic-coast-profile';

function panelCount(id:BreakId,length:number,photo:CoastPhoto){
 const count=photo.tileWidth?Math.ceil(Math.max(photo.width,length+700)/photo.tileWidth):1;
 // Mirrored pairs put the dune end of the photograph at BOTH outer ends.
 return id==='jbay'&&photo.tileWidth?Math.ceil(count/2)*2:count;
}

export function photoCoastGeometry(id:BreakId,length:number,photo:CoastPhoto=COAST_PHOTOS[id]!,range?:readonly [number,number,boolean],coverage?:number){
 const positions:number[]=[],uvs:number[]=[],edges:number[]=[],indices:number[]=[];
 const nx=photo.tileWidth?64:256,ny=6,width=range?.[1]??Math.max(photo.width,photo.island?0:length+700);
 const requestedSpan=Math.max(photo.width,length+700);
 const fullSpan=coverage??(photo.tileWidth?panelCount(id,length,photo)*photo.tileWidth:requestedSpan);
 const baseline=Math.min(...photo.shoreline.map(point=>point[1]));
 for(let i=0;i<=nx;i++){
  const across=i/nx,u=THREE.MathUtils.lerp(photo.crop[0],photo.crop[1],range?.[2]?1-across:across);
  const top=samplePhotoTrace(photo.skyline,u),bottom=samplePhotoTrace(photo.shoreline,u);
  const x=(range?.[0]??photo.island?.[0]??length*photo.center)+(across-.5)*width;
  // Continue along the shore heading. Curling the ends toward the horizon
  // makes a photographic strip fold into a visible vertical wall at its tangent.
  const center=photo.island?.[0]??length*photo.center;
  const coast=photo.island?.[1]??reefLine(id,x)+coastalShoreOffset(id,photo.tileWidth?x:length*photo.center,length)+photo.inland;
  const ground=-.35;
  const edge=THREE.MathUtils.clamp((x-center)/fullSpan+.5,0,1);
  for(let j=0;j<=ny;j++){
   const t=j/ny,v=THREE.MathUtils.lerp(bottom,top,t);
   // Keep each photographic column upright. Ride geography stretches depth;
   // leaning the top back would turn distant foliage into a floating canopy.
   positions.push(x,ground+((photo.levelShore?bottom:baseline)-v)*photo.height,coast);
   uvs.push(u,1-v);edges.push(edge,t);
   if(i<nx&&j<ny){const a=i*(ny+1)+j,b=a+ny+1;indices.push(a,b,a+1,b,b+1,a+1);}
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setAttribute('coastEdge',new THREE.Float32BufferAttribute(edges,2));g.setIndex(indices);g.computeBoundingSphere();return g;
}

type PhotoLoader=(path:string,ready:(texture:THREE.Texture)=>void,failed:()=>void)=>THREE.Texture;
export function createPhotographicCoast(id:BreakId,length:number,onChange:()=>void,load:PhotoLoader=(path,ready,failed)=>new THREE.TextureLoader().load(path,ready,undefined,failed)){
 const photo=COAST_PHOTOS[id];if(!photo)throw new Error(`No photographic coast for ${id}`);
 const root=new THREE.Group();root.name=`${id}: photographic coastline`;root.visible=false;
 const geometries:THREE.BufferGeometry[]=[],materials:THREE.MeshBasicMaterial[]=[];
 const profiles=[photo,...(COAST_FRINGES[id]?[COAST_FRINGES[id]!]:[])];
 let pending=profiles.length,status:'loading'|'ready'|'failed'='loading',disposed=false;
 const textures=new Set<THREE.Texture>(),released=new Set<THREE.Texture>();
 const release=(t:THREE.Texture)=>{if(!released.has(t)){released.add(t);t.dispose();}};
 for(const profile of profiles){
  const layerGeometries:THREE.BufferGeometry[]=[];
  if(profile.tileWidth){
   const count=panelCount(id,length,profile);
   for(let i=0;i<count;i++)layerGeometries.push(photoCoastGeometry(id,length,profile,[length*profile.center+(i-(count-1)/2)*profile.tileWidth,profile.tileWidth,i%2===1]));
  }else if(profile.island){
   layerGeometries.push(photoCoastGeometry(id,length,profile));
  }else{
   const width=Math.max(profile.width,length+700),wingWidth=width*.16,wingCount=8,coverage=profile.terminal==='both'?width:width+wingWidth*wingCount*2;
   layerGeometries.push(photoCoastGeometry(id,length,profile,undefined,coverage));
   for(const side of (profile.terminal==='both'?[]:profile.terminal==='right'?[-1]:[-1,1]))for(let i=0;i<wingCount;i++){
    const crop:readonly [number,number]=side<0?[profile.crop[0],THREE.MathUtils.lerp(profile.crop[0],profile.crop[1],.16)]:[THREE.MathUtils.lerp(profile.crop[0],profile.crop[1],.84),profile.crop[1]];
    const continuation={...profile,crop};
    layerGeometries.push(photoCoastGeometry(id,length,continuation,[length*profile.center+side*(width*.5+(i+.5)*wingWidth),wingWidth,i%2===0],coverage));
   }
  }
  geometries.push(...layerGeometries);
  // Opaque alpha-tested photographic cutouts participate in the water's
  // refraction capture. Source detail stays intact at connecting panel edges.
  const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,transparent:false,alphaTest:.18,alphaToCoverage:true,depthWrite:true,toneMapped:false,fog:true});
  materials.push(material);
  // A reference-shaped headland already ends naturally; reserve artificial
  // horizon haze for extended/repeated strips, not those authored tips.
  const edgeHaze=profile.terminal==='both'?'0.':profile.terminal==='right'?'1.-smoothstep(0.,.12,photoEdge.x)':'1.-smoothstep(0.,.12,min(photoEdge.x,1.-photoEdge.x))';
  material.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec2 coastEdge;varying vec2 photoEdge;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nphotoEdge=coastEdge;').replace('#include <fog_vertex>',`#include <fog_vertex>\n#ifdef USE_FOG\nvFogDepth=vFogDepth*.45+7000.*(${edgeHaze});\n#endif`);
   shader.fragmentShader='varying vec2 photoEdge;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
    diffuseColor.a*=smoothstep(0.,.012,photoEdge.x)*(1.-smoothstep(.988,1.,photoEdge.x));
    diffuseColor.a*=smoothstep(0.,.001,photoEdge.y)*(1.-smoothstep(.996,1.,photoEdge.y));
    #include <alphatest_fragment>
   `);
  };material.customProgramCacheKey=()=> `photographic-coast-continuous-v3-${profile.terminal??'extended'}`;
  for(const geometry of layerGeometries){const mesh=new THREE.Mesh(geometry,material);mesh.name=profile.label;root.add(mesh);}
  const texture=load(`/assets/coast-photos/${profile.asset}`,loaded=>{
   if(disposed){release(loaded);return;}
   textures.add(loaded);loaded.colorSpace=THREE.SRGBColorSpace;loaded.anisotropy=4;
   material.map=loaded;material.needsUpdate=true;
   if(--pending===0&&status!=='failed'){status='ready';onChange();}
  },()=>{if(disposed)return;status='failed';onChange();});
  textures.add(texture);
 }
 return {root,photo,get status(){return status;},setLighting(dark:number){for(const material of materials)material.color.setScalar(1-THREE.MathUtils.clamp(dark,0,1)*.62);},dispose(){if(disposed)return;disposed=true;root.clear();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(release);textures.clear();}};
}
