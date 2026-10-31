import * as THREE from 'three';
import {cloudFieldGLSL} from './weather-clouds';
import {nameRenderTarget} from './render-pass-stats';

// Cloud shadows on the coast, the water and the rider (after ABYSSAL's cloudShadow() in OceanMesh.js:
// github.com/Token-Gremlin/natural-disasters, MIT: the sky's coverage where the sun's beam crosses the cloud deck).
// Here they fall from the very clouds the sky shows: a small map round the camera is baked from the panorama's own
// cloud field (weather-clouds.ts cloudFieldGLSL), the sun's transmittance through the deck above each point at sea level,
// twice a second. The coast's sun (coast-light.ts), the water's sun (water.ts, clearwater-optics.ts) and the key light
// on the rider read it. Overcast and storm skies already take the sun away (weather.ts), so the shadows fade out as the
// cover closes.

export const CLOUD_SHADOW={
 /** The map: texels a side, and metres a side (centred on the camera). */size:192,extent:12000,
 /** Baked again this often (s), or as soon as the camera is this far from the map's centre (m). */every:.5,recentre:1500,
 /** How much of the direct sun a full shadow takes, and the cover (weatherSky.y) over which shadows fade out. */
 strength:.92,fade:[.6,.92] as readonly number[],
 /** The share of that the water's sun loses: the light the cloud scatters down still fills the water, so shade turns the
  * sea a darker teal, not navy (all of it made the sea in shade read as night). */water:.42,
 /** The lowest sun a shadow is thrown for (sine of its elevation): lower, shadows would swim kilometres off. */lowSun:.15,
 /** Height samples through the deck. */samples:6,
 /** How fast the rider's key light follows the shadow it's in (1/s). */follow:2,
};

/** Shared by every material that reads the shadows (lighting and coast-light uniforms spread these same objects), so one
 * bake reaches them all. */
export const CLOUD_SHADOW_UNIFORMS={
 cloudShadowMap:{value:null as THREE.Texture|null},
 /** The map's corner (min x, min z), 1/extent, and the strength (0: off). */cloudShadowBox:{value:new THREE.Vector4(0,0,1,0)},
 /** How far the sun's beam moves across per metre up (x, z). */cloudShadowSun:{value:new THREE.Vector2()},
 /** What the key light is scaled by this frame (the shadow at the rider): the coast shades per pixel, so it undoes it. */
 cloudShadowKey:{value:1},
};

export const cloudShadowGLSL=`
uniform sampler2D cloudShadowMap;uniform vec4 cloudShadowBox;uniform vec2 cloudShadowSun;uniform float cloudShadowKey;
// The share of the direct sun reaching world point w through the clouds (1 in the clear, or off the map). A point up a
// hill takes the shadow from the sea-level point on its sun beam.
float cloudShadowAt(vec3 w){
 if(cloudShadowBox.w<=0.)return 1.;
 vec2 uv=(w.xz-cloudShadowSun*w.y-cloudShadowBox.xy)*cloudShadowBox.z;
 float inside=smoothstep(0.,.06,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
 return mix(1.,texture2D(cloudShadowMap,uv).r,cloudShadowBox.w*inside);
}
float cloudShadowWater(vec3 w){return 1.-(1.-cloudShadowAt(w))*${CLOUD_SHADOW.water.toFixed(3)};}
`;

const bakeGLSL=`
precision highp float;
precision highp sampler3D;
uniform sampler3D cloudNoise;
uniform vec4 weatherSky;uniform vec2 weatherWind;uniform float weatherTime;
uniform vec3 bakeBox; // corner x, z; extent
uniform vec2 bakeSun;
varying vec2 vUv;
${cloudFieldGLSL}
void main(){
 cloudLayer(weatherSky.y,weatherSky.z);
 vec2 g=bakeBox.xy+vUv*bakeBox.z;
 float dh=thick/${CLOUD_SHADOW.samples}.,slant=length(vec3(bakeSun.x,1.,bakeSun.y)),od=0.;
 for(int i=0;i<${CLOUD_SHADOW.samples};i++){
  float h=base+dh*(float(i)+.5);vec2 xz=g+bakeSun*h;
  od+=density(vec3(xz.x,h,xz.y),h,2); // (with the fine erosion, as the sky draws its near clouds: crisp edges)
 }
 gl_FragColor=vec4(exp(-sigma*od*dh*slant),0.,0.,1.);
}`;

/** The strength of the shadows under a sky: none with the weather off, fading out as the cover closes. */
export function cloudShadowStrength(weatherOn:boolean,cover:number,o=CLOUD_SHADOW){
 return weatherOn?o.strength*(1-THREE.MathUtils.smoothstep(cover,o.fade[0],o.fade[1])):0;
}

type Lighting={weatherSky:{value:THREE.Vector4};weatherWind:{value:THREE.Vector2};weatherTime:{value:number};skySun:{value:THREE.Vector3}};

/** Bakes the map and keeps CLOUD_SHADOW_UNIFORMS current; `noise` is the cloud panorama's noise volume. */
export function createCloudShadow(lighting:Lighting,noise:THREE.Data3DTexture){
 const {size,extent}=CLOUD_SHADOW,u=CLOUD_SHADOW_UNIFORMS;
 // (RGBA bytes: the one format the rider's texel can always be read back in.)
 const target=nameRenderTarget(new THREE.WebGLRenderTarget(size,size,{type:THREE.UnsignedByteType,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false}),'Cloud shadows');
 const material=new THREE.ShaderMaterial({uniforms:{cloudNoise:{value:noise},weatherSky:lighting.weatherSky,weatherWind:lighting.weatherWind,weatherTime:lighting.weatherTime,bakeBox:{value:new THREE.Vector3()},bakeSun:{value:new THREE.Vector2()}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:bakeGLSL,depthTest:false,depthWrite:false});
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);quad.frustumCulled=false;
 const scene=new THREE.Scene();scene.add(quad);const camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 const texel=new Uint8Array(4);
 let since=Infinity,baked=false,reading=false,shade=1,key=1;
 function bake(renderer:THREE.WebGLRenderer,x:number,z:number){
  const step=extent/size,cx=Math.round(x/step)*step,cz=Math.round(z/step)*step,s=lighting.skySun.value,up=Math.max(s.y,CLOUD_SHADOW.lowSun);
  material.uniforms.bakeBox.value.set(cx-extent/2,cz-extent/2,extent);material.uniforms.bakeSun.value.set(s.x/up,s.z/up);
  const saved=renderer.getRenderTarget(),autoClear=renderer.autoClear;
  renderer.autoClear=false;renderer.setRenderTarget(target);renderer.render(scene,camera);
  renderer.autoClear=autoClear;renderer.setRenderTarget(saved);
  u.cloudShadowMap.value=target.texture;u.cloudShadowBox.value.set(cx-extent/2,cz-extent/2,1/extent,u.cloudShadowBox.value.w);
  u.cloudShadowSun.value.copy(material.uniforms.bakeSun.value);
  since=0;baked=true;
 }
 /** Where `p` reads from on the map (texel x, y), or undefined off it. */
 function texelOf(p:THREE.Vector3){
  const b=u.cloudShadowBox.value,sun=u.cloudShadowSun.value;
  const x=Math.floor(((p.x-sun.x*p.y)-b.x)*b.z*size),y=Math.floor(((p.z-sun.y*p.y)-b.y)*b.z*size);
  return x>=0&&y>=0&&x<size&&y<size?[x,y]:undefined;
 }
 return {
  /** The shadow at the rider (1 in the clear), eased; the key light is scaled by it. */
  get key(){return key;},
  /** Each frame: bake when due, read the shadow under `focus` (the rider) back without stalling, ease the key light. */
  update(renderer:THREE.WebGLRenderer,view:THREE.Vector3,focus:THREE.Vector3,dt:number){
   const strength=cloudShadowStrength(lighting.weatherSky.value.x>.5,lighting.weatherSky.value.y);
   u.cloudShadowBox.value.w=strength;
   if(strength<=0){shade=1;}
   else{
    since+=dt;
    const b=u.cloudShadowBox.value,far=!baked||Math.hypot(view.x-(b.x+extent/2),view.z-(b.y+extent/2))>CLOUD_SHADOW.recentre;
    if(far||since>=CLOUD_SHADOW.every){
     bake(renderer,view.x,view.z);
     const at=texelOf(focus);
     if(at&&!reading){reading=true;renderer.readRenderTargetPixelsAsync(target,at[0],at[1],1,1,texel).then(()=>{shade=texel[0]/255;},()=>{shade=1;}).finally(()=>{reading=false;});}
     else if(!at)shade=1;
    }
   }
   const want=1+(shade-1)*strength;
   key+=(want-key)*Math.min(1,dt*CLOUD_SHADOW.follow);
   u.cloudShadowKey.value=key;
  },
  /** Bake now (a weather or time-of-day change). */
  invalidate(){since=Infinity;},
  dispose(){target.dispose();material.dispose();quad.geometry.dispose();},
 };
}
