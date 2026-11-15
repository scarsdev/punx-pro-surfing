import * as THREE from 'three';

/** Under the water: the reef view, or an orbit or Fly Around camera taken below the surface (game cameras stay above
 * it). After Ultra-Water's underwater rendering (MIT, THIRD_PARTY_NOTICES/ultra-water.md), in Breakwater's own form:
 *  - from below, the surface shows Snell's window: the sky squeezed into a cone 97° across, and past its edge total
 *    internal reflection of the water's own blue (water.ts, UNDERSIDE_GLSL);
 *  - light dies along every ray through the water (Beer-Lambert, red first) toward the water's in-scatter colour, and
 *    the sun comes down in shafts through the moving surface (single scattering, Henyey-Greenstein; the glare
 *    composite, UNDERWATER_GLSL);
 *  - what lies under the water is lit through it: dimmer and bluer the deeper it lies, caustics playing on it (and the
 *    seabed dressed with what grows and lies there, seabed-dressing.ts);
 *  - where the lens straddles the surface the frame splits at the waterline, with a meniscus line.
 * Where the camera is: a ray straight up from it counts the water's surfaces it crosses (odd: in the water). Inside
 * the barrel it crosses the lip and the back of the wave, even: air. The wave's sheet lies over the sea's plane where
 * it is drawn, so the first surface (in precedence) the ray meets decides alone. In the thrown lip itself, a thin sheet
 * of water, it is in the air too (`thinWater`). From in the water every surface is seen from its water side, whatever
 * its height (water.ts): inside the wave's body its face below eye level too. */
export const UNDERWATER={
 /** Extinction (1/m) per channel: red goes first. */
 extinction:[.11,.045,.032] as [number,number,number],
 /** Forward scattering of the shafts (Henyey-Greenstein g) and their brightness. */
 phase:.75,shafts:.6,
 /** The shafts' march: steps, and how far along the view (m). */
 steps:10,reach:30,
 /** Only looked for with the camera this close to sea level or below (m). */
 checkBelow:3,
 /** Water thinner than this across (m) round the lens doesn't put it under: the thrown lip and its falling curtain
  * (35-65 cm), flown through or grazed in Fly Around. Under the water there, the frame cut in two at eye height, teal
  * above (the user, Nov 2 2026, in Snapper's barrel). */
 thinWater:1,
 /** Churned water (a wipeout's hold-down, under the whitewater): extinction this many times over, and its light this
  * far toward the pale blue-white of the bubbles. */
 churn:{extinction:2,white:.12,colour:0xcfe6ee},
 /** The water's own light by where a ray looks: this much of it looking straight down, this much straight up (a body
  * between the lens and the surface shows dark against it). */
 down:.22,up:2,
 /** Caustics on what lies under the water (the bed, the reef, a body): their brightness, out to this far (m). */
 caustics:.7,causticReach:40,
 /** The baked caustic texture (underwater-caustics.ts) laid over the world: one tile across this many metres on the bed
  * and through the shafts, and their brightness (scaled to the value-noise folds they replaced: the bed's mean ~.3, the
  * shafts' ~.25). */
 causticTile:{bed:3.6,shafts:15},causticGain:{bed:1.5,shafts:1.3},
};

/** Shared by the water's materials and the glare composite. */
/** The ridden wave's body, seen from under the water. The sea's sheet lies at sea level straight through it, so from below
 * its underside was the surface overhead and hid the wave (the user, Nov 2 2026, under Snapper's barrel: "you can't
 * tell because our barrel is unlike real waves where they don't have that flat water plane that the wave runs atop
 * of"). While the lens is under, the sea draws nothing over the wave's footprint: the wave's section from `front` to
 * `back` (just in front of its trough to its back, where it stands above the sea), sampled at `columns` across the
 * sheet. The wave's own surface is then the one overhead: its face, lip and back seen from below. */
export const UNDER_WAVE={front:.1,back:.9,columns:24};

export const underwaterUniforms={
 uwOn:{value:0},uwLevel:{value:0},uwNear:{value:.1},uwTime:{value:0},
 /** UNDER_WAVE's footprint: each column's z from and to; the first column's x, the step between them, and 1 while laid. */
 uwWave:{value:Array.from({length:UNDER_WAVE.columns},()=>new THREE.Vector2())},uwWaveSpan:{value:new THREE.Vector3()},
 uwColor:{value:new THREE.Color(0x0d4a5c)},uwSigma:{value:new THREE.Vector3(...UNDERWATER.extinction)},
 uwSun:{value:new THREE.Vector3(0,1,0)},uwSunColor:{value:new THREE.Color(1,1,1)},uwCam:{value:new THREE.Vector3()},
 uwCamWorld:{value:new THREE.Matrix4()},uwProjInv:{value:new THREE.Matrix4()},
 /** The surface's light baked into a tiling texture each frame under the water (underwater-caustics.ts). */
 uwCaustics:{value:null as THREE.Texture|null},uwCausticTex:{value:1},
 /** The water's life drawn round the lens (underwater-life.ts: bubbles, drifting specks), premultiplied, laid over the
  * water's volume; on while it was drawn this frame. */
 uwLife:{value:null as THREE.Texture|null},uwLifeOn:{value:0},
};

const ray=new THREE.Raycaster(),up=new THREE.Vector3(0,1,0),hits:THREE.Intersection[]=[];
const across=new THREE.Vector3(),toFirst=new THREE.Vector3(),normalMatrix=new THREE.Matrix3();
/** The water above `at`: whether `at` is in it (an odd count of crossings up through a surface) and the nearest
 * crossing's height (where the waterline splits the lens). `surfaces` in precedence (the wave's sheet before the sea
 * under it): the first the ray crosses at all decides. In a thin sheet of water (UNDERWATER.thinWater) it's in the air. */
export function waterAbove(at:THREE.Vector3,surfaces:THREE.Mesh[]):{under:boolean;level:number}{
 ray.set(at,up);ray.near=0;ray.far=500;
 for(const s of surfaces){
  if(!s.visible)continue;
  hits.length=0;s.geometry.computeBoundingSphere();s.raycast(ray,hits);
  if(!hits.length)continue;
  hits.sort((a,b)=>a.distance-b.distance);
  // (A ray through a shared edge hits both triangles: count a crossing once.)
  let n=0,last=-1;for(const h of hits){if(h.distance-last>1e-3)n++;last=h.distance;}
  const level=hits[0].point.y;
  return {under:n%2===1&&!inThinWater(at,s,hits[0]),level};
 }
 return {under:false,level:-Infinity};
}
/** Whether the water round `at`, under `first` (the surface over it), is thinner than UNDERWATER.thinWater across: that
 * surface's plane closer than that, and the sheet's other side within the rest, straight away from it. */
function inThinWater(at:THREE.Vector3,s:THREE.Mesh,first:THREE.Intersection){
 if(!first.face)return false;
 across.copy(first.face.normal).applyMatrix3(normalMatrix.getNormalMatrix(s.matrixWorld)).normalize();
 const near=across.dot(toFirst.subVectors(first.point,at));
 if(!(Math.abs(near)<UNDERWATER.thinWater))return false;
 // (Away from it, whichever way the sheet's triangles face.)
 ray.set(at,across.multiplyScalar(near>0?-1:1));ray.far=UNDERWATER.thinWater-Math.abs(near);
 hits.length=0;s.raycast(ray,hits);
 return hits.length>0;
}

const refracted=new THREE.Vector3();
/** This frame's underwater state: `at` from waterAbove (undefined: not looked for, so not under). */
const churned=new THREE.Color();
/** `churn` 0-1: the water thick with bubbles (a wipeout's hold-down, holddown-camera.ts). */
export function updateUnderwater(camera:THREE.PerspectiveCamera,at:{under:boolean;level:number}|undefined,time:number,
 sun:THREE.Vector3,colour:THREE.ColorRepresentation,daylight:number,churn=0){
 const u=underwaterUniforms,on=!!at?.under;
 u.uwOn.value=on?1:0;if(!on)return false;
 u.uwLevel.value=at!.level;u.uwNear.value=camera.near;u.uwTime.value=time;
 u.uwColor.value.set(colour).lerp(churned.set(UNDERWATER.churn.colour),UNDERWATER.churn.white*churn);u.uwSunColor.value.setScalar(daylight);
 u.uwSigma.value.set(...UNDERWATER.extinction).multiplyScalar(1+(UNDERWATER.churn.extinction-1)*churn);
 // The sun's light comes down steeper under the surface: refracted, and pointed back up toward it.
 refracted.copy(sun).negate();const cosI=Math.max(.05,sun.y),eta=1/1.333,k=1-eta*eta*(1-cosI*cosI);
 refracted.multiplyScalar(eta).addScaledVector(up,eta*cosI-Math.sqrt(Math.max(0,k)));
 u.uwSun.value.copy(refracted).negate().normalize();
 u.uwCam.value.copy(camera.position);u.uwCamWorld.value.copy(camera.matrixWorld);u.uwProjInv.value.copy(camera.projectionMatrixInverse);
 return true;
}

/** Lays the wave's footprint for the sea (UNDER_WAVE), or takes it away (`on` false). The sheet runs `from` to `to`
 * (its own x, mirrored into the world by `hand`); `sample(x,u)` is its surface there. */
export function layWaveFootprint(on:boolean,from:number,to:number,hand:number,sample:(x:number,u:number)=>ArrayLike<number>){
 const u=underwaterUniforms,n=UNDER_WAVE.columns;
 if(!on||!(to!==from)){u.uwWaveSpan.value.z=0;return;}
 const a=Math.min(from*hand,to*hand),step=Math.abs(to-from)/(n-1);
 u.uwWaveSpan.value.set(a,step,1);
 for(let i=0;i<n;i++){const x=(a+step*i)*hand,f=sample(x,UNDER_WAVE.front)[2],b=sample(x,UNDER_WAVE.back)[2];u.uwWave.value[i].set(Math.min(f,b),Math.max(f,b));}
}
/** The sea's (water.ts): whether a point lies over the wave's footprint, with the lens under the water. */
export const UNDER_WAVE_GLSL=`
uniform vec2 uwWave[${UNDER_WAVE.columns}];uniform vec3 uwWaveSpan;
bool uwOverWave(vec3 p){
 if(uwWaveSpan.z<.5)return false;
 float f=(p.x-uwWaveSpan.x)/uwWaveSpan.y;
 if(f<0.||f>${(UNDER_WAVE.columns-1).toFixed(1)})return false;
 int i=int(min(floor(f),${(UNDER_WAVE.columns-2).toFixed(1)}));vec2 z=mix(uwWave[i],uwWave[i+1],f-float(i));
 return p.z>z.x&&p.z<z.y;
}
`;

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
uniform float uwOn,uwLevel,uwNear,uwTime,uwLifeOn,uwCausticTex;uniform vec3 uwColor,uwSigma,uwSun,uwSunColor,uwCam;uniform mat4 uwCamWorld,uwProjInv;
uniform sampler2D uwCaustics,uwLife;
float uwHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float uwNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(uwHash(i),uwHash(i+vec2(1,0)),f.x),mix(uwHash(i+vec2(0,1)),uwHash(i+vec2(1,1)),f.x),f.y);}
// The surface's light where the sun ray through x came in: the shafts. The baked texture's broad soft net
// (underwater-caustics.ts), or (uwCausticTex 0, the look before it) thin bright folds where two drifting noises meet.
float uwCaustic(vec3 x){
 vec2 s=x.xz+uwSun.xz/max(uwSun.y,.2)*(uwLevel-x.y);
 if(uwCausticTex>.5){
  float a=textureLod(uwCaustics,s/${UNDERWATER.causticTile.shafts.toFixed(1)},1.5).g,b=textureLod(uwCaustics,s.yx/${(UNDERWATER.causticTile.shafts*1.7).toFixed(1)}+.37,2.).r;
  return a*(.55+b)*${UNDERWATER.causticGain.shafts.toFixed(2)};
 }
 float a=uwNoise(s*.35+uwTime*vec2(.13,.07)),b=uwNoise(s*.61-uwTime*vec2(.05,.11));
 return pow(1.-abs(a-b),6.);
}
// The same light where it lands on something: the fine net of bright lines on a sandy bottom, split a little by colour
// (red bent least), broken up by the broad net so its tile doesn't show. (Or the noises' finer, sharper folds.)
vec3 uwCausticBed(vec3 x){
 vec2 s=x.xz+uwSun.xz/max(uwSun.y,.2)*(uwLevel-x.y);
 if(uwCausticTex>.5){
  vec2 q=s/${UNDERWATER.causticTile.bed.toFixed(1)},o=vec2(.0035,.002);
  vec3 a=vec3(texture2D(uwCaustics,q+o).r,texture2D(uwCaustics,q).r,texture2D(uwCaustics,q-o).r);
  float b=texture2D(uwCaustics,vec2(q.y,-q.x)*.43+.19).g;
  return a*(.45+b*1.6)*${UNDERWATER.causticGain.bed.toFixed(2)};
 }
 float a=uwNoise(s*1.25+uwTime*vec2(.23,.11)),b=uwNoise(s*1.9-uwTime*vec2(.09,.19));
 return vec3(pow(1.-abs(a-b),9.)*1.6);
}
vec3 underwaterVolume(vec3 c,vec2 uv,float receiver){
 if(uwOn<.5)return c;
 vec4 v=uwProjInv*vec4(uv*2.-1.,.5,1.);
 vec3 dir=normalize((uwCamWorld*vec4(normalize(v.xyz/v.w),0.)).xyz),fwd=normalize((uwCamWorld*vec4(0.,0.,-1.,0.)).xyz);
 float along=max(dot(dir,fwd),.05);
 // The waterline at the lens: where this pixel's ray starts (on the near plane) above the water, it's in the air.
 float start=uwCam.y+dir.y*uwNear/along-uwLevel,wet=1.-smoothstep(-.002,.002,start);
 float len=min(receiver/along,1e4);
 // What this pixel sees under the water was lit through the water over it (the scene lights it as if in air): the light
 // dies on its way down, red first, so a deep bed is dimmer and bluer than a shallow one. And the moving surface's light
 // plays on it, dimmed by that water too and faded out with distance (and off the surface's own underside, just under it).
 vec3 hit=uwCam+dir*len;float below=max(uwLevel-hit.y,0.);
 if(len<1e3)c*=exp(-uwSigma*below/max(uwSun.y,.35));
 if(len<${UNDERWATER.causticReach.toFixed(1)}&&below>.2)c*=1.+${UNDERWATER.caustics.toFixed(2)}*uwSunColor*uwCausticBed(hit)*exp(-uwSigma.g*below/max(uwSun.y,.2))
  *smoothstep(.2,.8,below)*(1.-smoothstep(${(UNDERWATER.causticReach*.45).toFixed(1)},${UNDERWATER.causticReach.toFixed(1)},len));
 vec3 T=exp(-uwSigma*len);
 float reach=min(len,${UNDERWATER.reach.toFixed(1)}),shaft=0.;
 for(int i=0;i<${UNDERWATER.steps};i++){
  float t=(float(i)+.5)/${UNDERWATER.steps.toFixed(1)}*reach;vec3 x=uwCam+dir*t;
  shaft+=uwCaustic(x)*exp(-uwSigma.g*(t+max(uwLevel-x.y,0.)/max(uwSun.y,.2)));
 }
 shaft*=reach/${UNDERWATER.steps.toFixed(1)};
 float g=${UNDERWATER.phase.toFixed(2)},mu=dot(dir,uwSun),hg=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)/12.566;
 // (The water's light comes from above: bright looking up toward the surface, deep blue looking down.)
 vec3 inScatter=uwColor*mix(${UNDERWATER.down.toFixed(2)},${UNDERWATER.up.toFixed(2)},smoothstep(-.45,.75,dir.y));
 vec3 water=c*T+inScatter*(1.-T)+uwSunColor*${UNDERWATER.shafts.toFixed(2)}*hg*shaft*uwSigma.g*8.;
 // The bubbles and specks round the lens (underwater-life.ts), already lit and faded by their own water, laid over.
 if(uwLifeOn>.5){vec4 l=texture2D(uwLife,uv);water=water*(1.-l.a)+l.rgb;}
 float meniscus=1.-smoothstep(0.,.004,abs(start));
 return mix(c,water,wet)+meniscus*.25*(uwSunColor+uwColor);
}
`;
