import * as THREE from 'three';

/** Under the water: the reef view, or an orbit or Fly Around camera taken below the surface (game cameras stay above
 * it). After Ultra-Water's underwater rendering (MIT, THIRD_PARTY_NOTICES/ultra-water.md), in Breakwater's own form:
 *  - from below, the surface shows Snell's window: the sky squeezed into a cone 97° across, and past its edge total
 *    internal reflection of the water's own blue (water.ts, UNDERSIDE_GLSL);
 *  - light dies along every ray through the water (Beer-Lambert, red first) toward the water's in-scatter colour, and
 *    the sun comes down in shafts through the moving surface (single scattering, Henyey-Greenstein; the glare
 *    composite, UNDERWATER_GLSL);
 *  - where the lens straddles the surface the frame splits at the waterline, with a meniscus line.
 * Where the camera is: a ray straight up from it counts the water's surfaces it crosses (odd: in the water). Inside
 * the barrel it crosses the lip and the back of the wave, even: air. */
export const UNDERWATER={
 /** Extinction (1/m) per channel: red goes first. */
 extinction:[.11,.045,.032] as [number,number,number],
 /** Forward scattering of the shafts (Henyey-Greenstein g) and their brightness. */
 phase:.75,shafts:.6,
 /** The shafts' march: steps, and how far along the view (m). */
 steps:10,reach:30,
 /** Only looked for with the camera this close to sea level or below (m). */
 checkBelow:3,
};

/** Shared by the water's materials and the glare composite. */
export const underwaterUniforms={
 uwOn:{value:0},uwLevel:{value:0},uwNear:{value:.1},uwTime:{value:0},
 uwColor:{value:new THREE.Color(0x0d4a5c)},uwSigma:{value:new THREE.Vector3(...UNDERWATER.extinction)},
 uwSun:{value:new THREE.Vector3(0,1,0)},uwSunColor:{value:new THREE.Color(1,1,1)},uwCam:{value:new THREE.Vector3()},
 uwCamWorld:{value:new THREE.Matrix4()},uwProjInv:{value:new THREE.Matrix4()},
};

const ray=new THREE.Raycaster(),up=new THREE.Vector3(0,1,0),hits:THREE.Intersection[]=[];
/** The water above `at`: whether `at` is in it (an odd count of crossings up through `surfaces`) and the nearest
 * surface's height there (where the waterline splits the lens). */
export function waterAbove(at:THREE.Vector3,surfaces:THREE.Mesh[]):{under:boolean;level:number}{
 hits.length=0;ray.set(at,up);ray.near=0;ray.far=500;
 for(const s of surfaces){if(!s.visible)continue;s.geometry.computeBoundingSphere();s.raycast(ray,hits);}
 hits.sort((a,b)=>a.distance-b.distance);
 // (A ray through a shared edge hits both triangles: count a crossing once.)
 let n=0,last=-1;for(const h of hits){if(h.distance-last>1e-3)n++;last=h.distance;}
 return {under:n%2===1,level:hits.length?hits[0].point.y:-Infinity};
}

const refracted=new THREE.Vector3();
/** This frame's underwater state: `at` from waterAbove (undefined: not looked for, so not under). */
export function updateUnderwater(camera:THREE.PerspectiveCamera,at:{under:boolean;level:number}|undefined,time:number,
 sun:THREE.Vector3,colour:THREE.ColorRepresentation,daylight:number){
 const u=underwaterUniforms,on=!!at?.under;
 u.uwOn.value=on?1:0;if(!on)return false;
 u.uwLevel.value=at!.level;u.uwNear.value=camera.near;u.uwTime.value=time;
 u.uwColor.value.set(colour);u.uwSunColor.value.setScalar(daylight);
 // The sun's light comes down steeper under the surface: refracted, and pointed back up toward it.
 refracted.copy(sun).negate();const cosI=Math.max(.05,sun.y),eta=1/1.333,k=1-eta*eta*(1-cosI*cosI);
 refracted.multiplyScalar(eta).addScaledVector(up,eta*cosI-Math.sqrt(Math.max(0,k)));
 u.uwSun.value.copy(refracted).negate().normalize();
 u.uwCam.value.copy(camera.position);u.uwCamWorld.value.copy(camera.matrixWorld);u.uwProjInv.value.copy(camera.projectionMatrixInverse);
 return true;
}

/** The water's underside (water.ts): Snell's window and total internal reflection beyond its edge. */
export const UNDERSIDE_GLSL=`
uniform float uwOn;uniform vec3 uwColor;
vec3 cwUnderside(vec3 N,vec3 V){
 vec3 n=dot(N,V)<0.?-N:N; // toward the eye, down into the water
 float cosI=clamp(dot(n,V),0.,1.);
 // The critical angle (48.6°: cos .661), its edge softened a little; inside it the sky, refracted into 97°.
 float window=smoothstep(.62,.70,cosI);
 vec3 inside=uwColor*.9,sky=inside;
 if(window>0.){
  vec3 t=refract(-V,n,1.333);
  float cosT=clamp(-dot(t,n),0.,1.),F=.02+.98*pow(1.-cosT,5.);
  sky=mix(skyRadiance(normalize(t+vec3(0.,1e-4,0.))),inside,F);
 }
 return mix(inside,sky,window);
}
`;

/** The water's volume in the glare composite: extinction, shafts and the waterline at the lens. */
export const UNDERWATER_GLSL=`
uniform float uwOn,uwLevel,uwNear,uwTime;uniform vec3 uwColor,uwSigma,uwSun,uwSunColor,uwCam;uniform mat4 uwCamWorld,uwProjInv;
float uwHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float uwNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(uwHash(i),uwHash(i+vec2(1,0)),f.x),mix(uwHash(i+vec2(0,1)),uwHash(i+vec2(1,1)),f.x),f.y);}
// The surface's light where the sun ray through x came in: thin bright folds where two drifting layers meet.
float uwCaustic(vec3 x){
 vec2 s=x.xz+uwSun.xz/max(uwSun.y,.2)*(uwLevel-x.y);
 float a=uwNoise(s*.35+uwTime*vec2(.13,.07)),b=uwNoise(s*.61-uwTime*vec2(.05,.11));
 return pow(1.-abs(a-b),6.);
}
vec3 underwaterVolume(vec3 c,vec2 uv,float receiver){
 if(uwOn<.5)return c;
 vec4 v=uwProjInv*vec4(uv*2.-1.,.5,1.);
 vec3 dir=normalize((uwCamWorld*vec4(normalize(v.xyz/v.w),0.)).xyz),fwd=normalize((uwCamWorld*vec4(0.,0.,-1.,0.)).xyz);
 float along=max(dot(dir,fwd),.05);
 // The waterline at the lens: where this pixel's ray starts (on the near plane) above the water, it's in the air.
 float start=uwCam.y+dir.y*uwNear/along-uwLevel,wet=1.-smoothstep(-.002,.002,start);
 float len=min(receiver/along,1e4);
 vec3 T=exp(-uwSigma*len);
 float reach=min(len,${UNDERWATER.reach.toFixed(1)}),shaft=0.;
 for(int i=0;i<${UNDERWATER.steps};i++){
  float t=(float(i)+.5)/${UNDERWATER.steps.toFixed(1)}*reach;vec3 x=uwCam+dir*t;
  shaft+=uwCaustic(x)*exp(-uwSigma.g*(t+max(uwLevel-x.y,0.)/max(uwSun.y,.2)));
 }
 shaft*=reach/${UNDERWATER.steps.toFixed(1)};
 float g=${UNDERWATER.phase.toFixed(2)},mu=dot(dir,uwSun),hg=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)/12.566;
 vec3 water=c*T+uwColor*(1.-T)+uwSunColor*${UNDERWATER.shafts.toFixed(2)}*hg*shaft*uwSigma.g*8.;
 float meniscus=1.-smoothstep(0.,.004,abs(start));
 return mix(c,water,wet)+meniscus*.25*(uwSunColor+uwColor);
}
`;
