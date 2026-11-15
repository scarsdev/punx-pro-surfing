import * as T from 'three';
import {nameRenderTarget} from './render-pass-stats';
import {depthDistanceGLSL} from './depth-distance';
import {UNDERWATER,underwaterUniforms} from './underwater';
import {createUnderwaterCaustics} from './underwater-caustics';

/** Life in the water round the lens while it's under (the user, Nov 15 2026: abyssal-garden's underwater scene "as a cool
 * feature" for the hold-down after a wipeout at the reef breaks; its ideas in Breakwater's own form, nothing of its code):
 *  - bubbles: the burst the impact drives down with him, the air streaming off his body as he tumbles, the churn the
 *    broken wave punched down round him (rolled over with the whitewater, carried toward the beach, thinning as it
 *    clears), and the churn's bubbles drifting past the lens itself. Each a silver ring (past 48.6° the light can't leave
 *    the water into the air in a bubble: its edge reflects all of it, the bright surface overhead on its top, the dark
 *    below on its underside), see-through in the middle, the sun's glint on top;
 *  - the aerated water itself: faint soft veils of milky water round him glittering with bubbles too small to see one by
 *    one (faint and many, never a clump: no cotton wool in the water's white);
 *  - specks: what hangs in the water (plankton, sand), drifting round the lens, catching the sun's shafts; thick with
 *    stirred-up sand in the hold-down;
 *  - the surface's light baked into a texture a frame (underwater-caustics.ts) for the bed's caustics and the shafts.
 * All drawn on the GPU from the time alone (each bubble's rise in closed form from where his body was as it was born, a
 * few seconds of his path kept), into their own half-size layer, each lit and faded by its own water and tested against
 * the scene's depth, then laid over the water's volume in the glare composite (underwater.ts). Nothing is drawn, baked
 * or allocated but while the lens is under the water; bubbles only during a wipeout's hold-down. */
export const UNDERWATER_LIFE={
 /** The layer's size, a share of the frame's; released this long (s) after the lens last was under. */
 scale:.5,release:3,
 bubbles:{
  /** How many at HIGH (the graphics tier's underwaterLife share of them elsewhere), and the shares of each kind: the
   * impact's burst, the stream off his body, the churn round him, and round the lens. */
  count:1600,kinds:{burst:.3,trail:.25,cloud:.25,lens:.2},
  /** His path kept: a point every `step` s, this many. */
  step:.2,history:26,
  /** The burst: born over the first `born` s after the impact, living up to `life` s. The stream and the churn: born again
   * every `trailLife` / `cloudLife` s. */
  burst:{born:.5,life:5},trailLife:3.4,cloudLife:2.8,
  /** Born within this far of his body (m); the churn this wide (m, either side), from `below` m under his middle to
   * `above` over it (toward the surface). */
  trailSpread:.3,cloudWide:1.8,below:.7,above:1.6,
  /** Radii (m): most small, a share `big` of the body's and the burst's larger, wobbling (about twice a real hold-down's,
   * which a lens 3.4 m off barely sees one by one). */
  trailRadius:[.003,.012] as const,cloudRadius:[.002,.007] as const,big:.1,bigRadius:[.015,.04] as const,
  /** Rise (m/s) by size (a millimetre ~.12, 3 mm and over ~.28: a bubble's terminal speed); the churn's slower, held down. */
  rise:[.1,.28] as const,cloudRise:.55,
  /** The churn: swirl (m, growing as the square root of its age), the churn rolled over with the broken wave (rad/s)
   * about the line, and carried shoreward (m/s), all at full strength right after the impact. */
  swirl:.5,roll:1.1,surge:.5,
  /** Carried along with him, this share of the way: the whitewater that drags him toward the beach drags its bubbles too. */
  advect:.9,
  /** Round the lens: a box this wide (m) wrapped round it as they rise through it, none nearer than `near` (m). */
  lens:{box:2.8,near:.18,radius:[.002,.008] as const},
  /** How many are born, from the impact on: all of them, falling off over `decay` s to `floor` while he's held under, half
   * that as he comes up. */
  decay:1.8,floor:.25,rising:.5,
 },
 /** The aerated water: how many veils (at every tier: there are few), the share born in the impact's burst (over its first
  * `born` s), the rest from the churn; across (m, growing by `grow` a second), how long each lives (s), how solid at most,
  * how fast they rise (m/s); the glitter of bubbles in them. */
 veils:{count:70,burst:.6,born:.8,size:[.35,.9] as const,grow:.35,life:3.6,alpha:.1,rise:.06,glitter:2.4},
 specks:{
  /** How many at HIGH; the box round the lens they fill (m, wrapped as it moves); none nearer than `near` (m). */
  count:2600,box:14,near:.35,
  /** Radii (m), out of focus near the lens. */
  radius:[.003,.011] as const,
  /** The share drawn in clear water, and in a hold-down's churn (sand stirred up). */
  clear:.35,churn:1,
  /** Brightness. */
  gain:.45,
 },
};

const B=UNDERWATER_LIFE.bubbles,V=UNDERWATER_LIFE.veils,S=UNDERWATER_LIFE.specks;

/** How many bubbles are born now, 0-1: after the impact (s), while held under or coming up (`rising`). */
export function bubbleStrength(impactAge:number,rising:boolean){
 if(!(impactAge>=0))return 0;
 const s=B.floor+(1-B.floor)*Math.exp(-impactAge/B.decay);
 return rising?s*B.rising:s;
}

/** Each bubble's kind (0 burst, 1 stream, 2 churn, 3 round the lens) for a draw `0-1`: in the shares B.kinds. */
export function bubbleKind(draw:number){
 const k=B.kinds;
 return draw<k.burst?0:draw<k.burst+k.trail?1:draw<k.burst+k.trail+k.cloud?2:3;
}

/** His path, kept for the bubbles: points every `step` s (xyz, how many were born then), the last one live (moved every
 * frame). In the shader a bubble finds where it was born by its birth time. */
export function createBodyHistory(length=B.history,step=B.step){
 const points=Array.from({length},()=>new T.Vector4()),times=new Float32Array(length);let last=-Infinity,count=0;
 return {
  points,times,step,
  get count(){return count;},
  /** Starts it over at `at`: born at `strength` back to the impact `since` s ago, none before. */
  reset(at:T.Vector3,time:number,strength:number,since=.3){
   for(let i=0;i<length;i++){points[i].set(at.x,at.y,at.z,(length-1-i)*step<=since?strength:0);times[i]=time-(length-1-i)*step;}
   last=time;count=length;
  },
  /** Moves the live point; every `step` s it is kept and a new live one starts. */
  push(at:T.Vector3,time:number,strength:number){
   if(!count){this.reset(at,time,strength);return;}
   if(time-last>=step){
    for(let i=0;i<length-1;i++){points[i].copy(points[i+1]);times[i]=times[i+1];}
    last=time;
   }
   points[length-1].set(at.x,at.y,at.z,strength);times[length-1]=time;
  },
  clear(){count=0;last=-Infinity;for(const p of points)p.set(0,0,0,0);},
  /** CPU twin of the shader's lookup: where (and how strongly) bubbles were born at time t. */
  at(t:number,out:T.Vector4){
   if(!count||t<times[0])return out.set(0,0,0,0);
   for(let i=0;i<length-1;i++)if(t<=times[i+1]){const k=(t-times[i])/Math.max(1e-6,times[i+1]-times[i]);return out.copy(points[i]).lerp(points[i+1],k);}
   return out.copy(points[length-1]);
  },
 };
}

const quad=()=>{
 const g=new T.InstancedBufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);
 return g;
};
const premultiplied={transparent:true,depthTest:false,depthWrite:false,toneMapped:false,blending:T.CustomBlending,
 blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor} as const;

/** Shared by all: the water's light and fading. */
const COMMON=`
uniform float uwLevel,uwTime;uniform vec3 uwColor,uwSigma,uwSun,uwSunColor;uniform sampler2D uwCaustics;
uniform sampler2D tDepth;uniform float near,far;uniform vec2 lifeTexel;
${depthDistanceGLSL('sceneDepth')}
vec3 waterLight(vec3 d){return uwColor*mix(${UNDERWATER.down.toFixed(2)},${UNDERWATER.up.toFixed(2)},smoothstep(-.45,.75,d.y));}
vec3 sunAt(vec3 p){return uwSunColor*exp(-uwSigma*max(uwLevel-p.y,0.)/max(uwSun.y,.35));}
float h1(float x){return fract(sin(x*127.1)*43758.5453);}
`;
/** The billboard: a quad `r` m across round world point p, at least a pixel of the layer (thinner ones fainter instead). */
const BILLBOARD=`
uniform vec2 lifeSize;varying vec2 vUv;varying float vEnergy,vDepth;varying vec3 vWorld;
void billboard(vec3 p,float r){
 vec4 mv=viewMatrix*vec4(p,1.);
 float pixel=2.*max(-mv.z,.01)/(projectionMatrix[1][1]*lifeSize.y),drawn=max(r,pixel*.8);
 vEnergy=(r/drawn)*(r/drawn);vUv=position.xy*1.2;vDepth=-mv.z;vWorld=p;
 mv.xy+=position.xy*drawn*1.2;
 gl_Position=projectionMatrix*mv;
}
const vec4 HIDDEN=vec4(2.,2.,2.,1.);
`;
/** His path and the churn round him (the bubbles' and the veils'). */
const CHURN=`
uniform vec4 hPoints[${B.history}];uniform float hTimes[${B.history}];uniform float hCount,surfaceY,impactTime,sizeScale;uniform vec3 shore;
// Where the water he's in has carried what was born at e since.
vec3 carried(vec4 e){return (hPoints[${B.history-1}].xyz-e.xyz)*${B.advect.toFixed(2)};}
vec4 bornAt(float t){
 if(hCount<.5||t<hTimes[0])return vec4(0.);
 for(int i=0;i<${B.history-1};i++)if(t<=hTimes[i+1])return mix(hPoints[i],hPoints[i+1],(t-hTimes[i])/max(1e-6,hTimes[i+1]-hTimes[i]));
 return hPoints[${B.history-1}];
}
// Somewhere in the churn round his middle at e, born age s ago at strength e.w: rolled over with the broken wave
// about the line through him (over the top toward the beach), swirled apart and carried shoreward.
vec3 inChurn(vec4 e,vec4 seed,float h,float age,float rise){
 float a=seed.y*6.2831853,c=seed.z*2.-1.,s=sqrt(1.-c*c),churn=e.w;
 // (Up to the surface over him at most, however shallow he is: it's the water between him and the whitewater.)
 float top=clamp(surfaceY-e.y-.15,.2,${B.above.toFixed(2)});
 vec3 o=vec3(s*cos(a)*${B.cloudWide.toFixed(2)}*(.4+.6*h),mix(-${B.below.toFixed(2)},top,fract(seed.y*7.31)),s*sin(a)*${B.cloudWide.toFixed(2)}*(.4+.6*h));
 float ang=${B.roll.toFixed(2)}*churn*age,sh=dot(o,shore),up=o.y;
 o+=shore*(sh*cos(ang)+up*sin(ang)-sh)+vec3(0.,1.,0.)*(up*cos(ang)-sh*sin(ang)-up);
 vec3 p=e.xyz+carried(e)+o+vec3(0.,rise*age,0.);
 float sw=${B.swirl.toFixed(2)}*(.2+.8*churn)*sqrt(age);
 return p+sw*vec3(sin(age*1.3+seed.x*40.),.4*sin(age*1.7+seed.y*50.),cos(age*1.1+seed.z*60.))+shore*${B.surge.toFixed(2)}*churn*age;
}
`;
const FRAGMENT_COMMON=`
varying vec2 vUv;varying float vEnergy,vDepth;varying vec3 vWorld;
// Behind the scene's nearest surface here: hidden, softly (it passes through his body and the reef).
float inFront(){return clamp((sceneDepth(texture2D(tDepth,gl_FragCoord.xy*lifeTexel).r)-vDepth)/.08,0.,1.);}
// Lit and seen through its own water (premultiplied).
vec4 throughWater(vec3 c,float a){
 vec3 v=vWorld-cameraPosition;float d=length(v);vec3 Tr=exp(-uwSigma*d);
 return vec4(c*Tr+a*waterLight(v/d)*(1.-Tr),a);
}
`;

const bubbleVertex=`
attribute vec4 seed;attribute float kind;
uniform float lensStrength;uniform vec3 lensDrifted;
varying float vAlpha;
${COMMON}${BILLBOARD}${CHURN}
float riseOf(float r){return mix(${B.rise[0]},${B.rise[1]},smoothstep(.001,.003,r));}
void main(){
 float h=h1(seed.x*91.7+seed.y*13.1),r,k,age;vec3 p;
 if(kind>2.5){
  // Round the lens: rising through a box that moves with it, as many as the churn has now.
  if(seed.w>=lensStrength){gl_Position=HIDDEN;return;}
  r=mix(${B.lens.radius[0]},${B.lens.radius[1]},pow(seed.z,2.));
  float box=${B.lens.box.toFixed(2)};
  p=seed.xyz*box+vec3(0.,riseOf(r)*uwTime,0.)+lensDrifted*(.6+.4*h)+.08*vec3(sin(uwTime*1.9+seed.x*30.),0.,cos(uwTime*1.6+seed.z*30.));
  p=cameraPosition+(fract((p-cameraPosition)/box+.5)-.5)*box;
  float d=length(p-cameraPosition);
  vAlpha=smoothstep(${B.lens.near.toFixed(2)},${(B.lens.near*2).toFixed(2)},d)*smoothstep(box*.5,box*.32,d)*smoothstep(0.,.2,uwLevel-p.y);
 }else{
  float life;
  if(kind<.5){
   // The burst: born once, over the impact's first moments.
   life=${B.burst.life.toFixed(2)};age=uwTime-(impactTime+seed.x*${B.burst.born.toFixed(2)});k=age/life;
   if(k<0.||k>1.){gl_Position=HIDDEN;return;}
  }else{
   life=kind<1.5?${B.trailLife.toFixed(2)}:${B.cloudLife.toFixed(2)};
   k=fract(uwTime/life+seed.x);age=k*life;
  }
  vec4 e=bornAt(uwTime-age);
  float churn=e.w;
  // (How many are born then: the churn thins faster than the stream off his body.)
  if(seed.w>=(kind>1.5?churn*churn:churn)){gl_Position=HIDDEN;return;}
  float big=kind<1.5&&h<${B.big.toFixed(3)}?1.:0.;
  r=big>.5?mix(${B.bigRadius[0]},${B.bigRadius[1]},seed.z)
   :kind>.5&&kind<1.5?mix(${B.trailRadius[0]},${B.trailRadius[1]},pow(seed.z,2.5)):mix(${B.cloudRadius[0]},${B.cloudRadius[1]},pow(seed.z,2.));
  if(kind>.5&&kind<1.5){
   float a=seed.y*6.2831853,c=seed.z*2.-1.,s=sqrt(1.-c*c);
   p=e.xyz+carried(e)+vec3(s*cos(a),c,s*sin(a))*${B.trailSpread.toFixed(2)}*(.3+.7*h)+vec3(0.,riseOf(r)*age,0.);
   float sw=${B.swirl.toFixed(2)}*(.2+.8*churn)*sqrt(age);
   p+=sw*vec3(sin(age*1.3+seed.x*40.),.4*sin(age*1.7+seed.y*50.),cos(age*1.1+seed.z*60.))+shore*${B.surge.toFixed(2)}*churn*age;
  }else p=inChurn(e,seed,h,age,riseOf(r)*(kind<.5?.8:${B.cloudRise.toFixed(2)}));
  // Big ones zigzag and spiral as they rise.
  vec3 along=normalize(cross(vec3(0.,1.,0.),shore));
  float wob=smoothstep(.002,.008,r)*.025;p+=along*wob*sin(age*9.+seed.x*30.)+shore*wob*cos(age*7.+seed.y*30.);
  vAlpha=smoothstep(0.,.05,k)*smoothstep(1.,.85,k)*smoothstep(0.,.25,surfaceY-p.y);
  p.y=min(p.y,surfaceY-.04);
 }
 if(vAlpha<.003){gl_Position=HIDDEN;return;}
 billboard(p,r*sizeScale);
}`;
const bubbleFragment=`
varying float vAlpha;
${COMMON}${FRAGMENT_COMMON}
void main(){
 float rho=length(vUv),aa=fwidth(rho);
 float disc=1.-smoothstep(1.-aa,1.+aa,rho);if(disc<=0.)discard;
 float rr=min(rho,.999);
 // The sphere's normal (the view's frame), into the world.
 vec3 n=normalize(vec3(vUv/max(rho,1.),sqrt(1.-rr*rr))*mat3(viewMatrix));
 vec3 V=normalize(vWorld-cameraPosition),R=reflect(V,n),sun=sunAt(vWorld);
 // Water to air: all the light reflected past the critical angle (sin 1/1.333 of the disc out), a little within.
 float F=mix(.02+.98*pow(rr/.75,12.),1.,smoothstep(.73,.77,rr));
 vec3 env=waterLight(R)+sun*(1.6*smoothstep(.45,.85,R.y)+6.*pow(max(dot(R,uwSun),0.),80.));
 // Through its middle the bright surface, turned over and shrunk to a crescent at its bottom.
 vec3 inside=sun*.35*smoothstep(.1,.55,-vUv.y)*(1.-smoothstep(.5,.72,rr));
 float a=F*.92+(1.-F)*.1;
 float cover=disc*vEnergy*vAlpha*inFront();
 gl_FragColor=throughWater(F*env+(1.-F)*inside,a)*cover;
}`;

const veilVertex=`
attribute vec4 seed;
varying float vAlpha;varying vec4 vSeed;
${COMMON}${BILLBOARD}${CHURN}
void main(){
 float h=h1(seed.x*91.7+seed.y*13.1),life=${V.life.toFixed(2)},k,age;
 bool burst=seed.w<${V.burst.toFixed(2)};
 if(burst){age=uwTime-(impactTime+seed.x*${V.born.toFixed(2)});k=age/life;if(k<0.||k>1.){gl_Position=HIDDEN;return;}}
 else{k=fract(uwTime/life+seed.x);age=k*life;}
 vec4 e=bornAt(uwTime-age);
 if(!burst&&h>=e.w*e.w){gl_Position=HIDDEN;return;}
 vec3 p=inChurn(e,seed,h,age,${V.rise.toFixed(2)});
 vAlpha=e.w*smoothstep(0.,.25,k)*smoothstep(1.,.6,k)*smoothstep(-.1,.4,surfaceY-p.y);
 if(vAlpha<.003){gl_Position=HIDDEN;return;}
 vSeed=seed;
 billboard(p,mix(${V.size[0]},${V.size[1]},seed.z)*(1.+${V.grow.toFixed(2)}*age));
}`;
const veilFragment=`
varying float vAlpha;varying vec4 vSeed;
${COMMON}${FRAGMENT_COMMON}
void main(){
 float rho=length(vUv);if(rho>=1.)discard;
 float soft=1.-rho*rho;soft*=soft;
 // Bubbles too small to see one by one: pinpoints drifting up through it.
 vec2 g=vUv*9.+vec2(vSeed.x*7.,vSeed.y*7.-uwTime*.8),f=fract(g)-.5;float hh=h1(dot(floor(g),vec2(7.13,3.71))+vSeed.z*13.);
 float pin=step(.86,hh)*smoothstep(.22,0.,length(f-(vec2(fract(hh*7.),fract(hh*13.))-.5)*.5));
 vec3 lit=sunAt(vWorld)*(.5+.5*clamp(vUv.y*.5+.5,0.,1.))+waterLight(vec3(0.,1.,0.))*.35;
 float a=soft*${V.alpha.toFixed(2)}*vAlpha;
 gl_FragColor=throughWater(a*lit*(1.+${V.glitter.toFixed(1)}*pin),a)*inFront();
}`;

const speckVertex=`
attribute vec4 seed;
uniform float share,churn;uniform vec3 drifted;
varying vec3 vColour;
${COMMON}${BILLBOARD}
void main(){
 if(seed.w>=share){gl_Position=HIDDEN;return;}
 float box=${S.box.toFixed(1)},h=fract(seed.x*37.3+seed.w*11.7);
 vec3 p=seed.xyz*box+drifted+(.15+.35*churn)*vec3(sin(uwTime*.7+seed.x*40.),.5*sin(uwTime*.5+seed.y*50.),cos(uwTime*.6+seed.z*60.));
 p=cameraPosition+(fract((p-cameraPosition)/box+.5)-.5)*box;
 float d=length(p-cameraPosition);
 float fade=smoothstep(${S.near.toFixed(2)},${(S.near*2.5).toFixed(2)},d)*smoothstep(box*.46,box*.3,d)*smoothstep(0.,.3,uwLevel-p.y);
 if(fade<.003){gl_Position=HIDDEN;return;}
 // Lit through the water over it, brighter in a shaft (the baked caustic's broad net where the sun came in).
 vec2 s=p.xz+uwSun.xz/max(uwSun.y,.2)*(uwLevel-p.y);
 float shaft=textureLod(uwCaustics,s/${UNDERWATER.causticTile.shafts.toFixed(1)},1.5).g*2.;
 vec3 tint=mix(vec3(.9,1.,.95),vec3(1.,.9,.74),churn*step(.4,h));
 vColour=(sunAt(p)*(.35+1.6*shaft)+uwColor*.8)*tint*fade*${S.gain.toFixed(2)}*exp(-uwSigma*d);
 billboard(p,mix(${S.radius[0]},${S.radius[1]},pow(h,3.)));
}`;
const speckFragment=`
varying vec3 vColour;
${COMMON}${FRAGMENT_COMMON}
void main(){
 float r=length(vUv);if(r>=1.)discard;
 float m=1.-smoothstep(.2,1.,r);
 // (Light only: they add to what's behind.)
 gl_FragColor=vec4(vColour*m*m*vEnergy*inFront(),0.);
}`;

export type UnderwaterLifeInput={
 /** The game's time (s: stands still when paused) and the graphics tier's share (0-1). */
 time:number;share:number;
 /** A wipeout's hold-down: his middle (world), the surface over him (world y), toward the beach (world, unit), seconds since
  * the impact, and whether he's on his way up. */
 holdDown?:{body:T.Vector3;surface:number;shore:T.Vector3;impactAge:number;rising:boolean};
};

export function createUnderwaterLife(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,random:()=>number=Math.random){
 const caustics=createUnderwaterCaustics(renderer),u=underwaterUniforms;
 u.uwCaustics.value=caustics.texture;
 const shared={tDepth:{value:null as T.Texture|null},near:{value:camera.near},far:{value:camera.far},
  lifeTexel:{value:new T.Vector2(1,1)},lifeSize:{value:new T.Vector2(1,1)}};
 const history=createBodyHistory();
 const churnUniforms={hPoints:{value:history.points},hTimes:{value:history.times},hCount:{value:0},surfaceY:{value:0},
  impactTime:{value:-1e4},sizeScale:{value:1},shore:{value:new T.Vector3(0,0,1)}};
 const bubbleUniforms={...u,...shared,...churnUniforms,lensStrength:{value:0},lensDrifted:{value:new T.Vector3()}};
 const veilUniforms={...u,...shared,...churnUniforms};
 // (`drifted`: how far the water has carried them, summed frame by frame: a drift that changes mustn't jump them all.)
 const speckUniforms={...u,...shared,share:{value:S.clear},churn:{value:0},drifted:{value:new T.Vector3()}};
 const drift=new T.Vector3();

 const seeds=(n:number)=>{const a=new Float32Array(n*4);for(let i=0;i<a.length;i++)a[i]=random();return new T.InstancedBufferAttribute(a,4);};
 const bubbleGeometry=quad(),kinds=new Float32Array(B.count);
 for(let i=0;i<B.count;i++)kinds[i]=bubbleKind(random());
 bubbleGeometry.setAttribute('seed',seeds(B.count));bubbleGeometry.setAttribute('kind',new T.InstancedBufferAttribute(kinds,1));
 const bubbles=new T.Mesh(bubbleGeometry,new T.ShaderMaterial({uniforms:bubbleUniforms,vertexShader:bubbleVertex,fragmentShader:bubbleFragment,...premultiplied}));
 const veilGeometry=quad();veilGeometry.setAttribute('seed',seeds(V.count));
 const veils=new T.Mesh(veilGeometry,new T.ShaderMaterial({uniforms:veilUniforms,vertexShader:veilVertex,fragmentShader:veilFragment,...premultiplied}));
 const speckGeometry=quad();speckGeometry.setAttribute('seed',seeds(S.count));
 const specks=new T.Mesh(speckGeometry,new T.ShaderMaterial({uniforms:speckUniforms,vertexShader:speckVertex,fragmentShader:speckFragment,...premultiplied}));
 bubbles.frustumCulled=veils.frustumCulled=specks.frustumCulled=false;specks.renderOrder=0;veils.renderOrder=1;bubbles.renderOrder=2;
 const scene=new T.Scene();scene.add(specks,veils,bubbles);
 let target:T.WebGLRenderTarget|undefined,idle=0,lastTime=0,holding=false,strength=0;
 const show={caustics:true,bubbles:true,specks:true};
 const clearColour=new T.Color(),carry=new T.Vector3(),lastCamera=new T.Vector3();
 // (Its programs built now, not as the lens first goes under: the cut under the water mustn't stall. Built drawing into a
 // target like the layer's, as three keys a program by where it draws.)
 caustics.bake(0);
 {const was=renderer.getRenderTarget(),probe=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  try{renderer.setRenderTarget(probe);renderer.compile(scene,camera);}catch{/* (built on first use instead) */}
  finally{renderer.setRenderTarget(was);probe.dispose();}}
 const release=()=>{target?.dispose();target=undefined;u.uwLife.value=null;u.uwLifeOn.value=0;};

 return {
  /** Each frame after updateUnderwater (underwater.ts): the bake, the hold-down's bubbles, the specks' density. */
  update(i:UnderwaterLifeInput){
   const under=u.uwOn.value>.5,dt=Math.max(0,Math.min(.25,i.time-lastTime));lastTime=i.time;
   u.uwCausticTex.value=show.caustics?1:0;
   const h=i.holdDown;
   if(!h&&holding){holding=false;history.clear();}
   if(!under){u.uwLifeOn.value=0;idle+=dt||1/60;if(target&&idle>UNDERWATER_LIFE.release)release();return;}
   idle=0;
   if(show.caustics)caustics.bake(i.time);
   strength=h?bubbleStrength(h.impactAge,h.rising):0;
   if(h){
    if(!holding){holding=true;history.reset(h.body,i.time,strength,h.impactAge);}else history.push(h.body,i.time,strength);
    churnUniforms.surfaceY.value=h.surface;churnUniforms.shore.value.copy(h.shore);churnUniforms.impactTime.value=i.time-h.impactAge;
   }
   churnUniforms.hCount.value=history.count;
   bubbles.visible=veils.visible=show.bubbles&&holding;
   bubbleGeometry.instanceCount=Math.round(B.count*i.share);
   const churn=h?Math.min(1,strength/.6):0;
   bubbleUniforms.lensStrength.value=churn*.8;
   speckUniforms.churn.value=churn;speckUniforms.share.value=S.clear+(S.churn-S.clear)*churn;
   // (Drifting slowly in clear water, swept toward the beach in the churn. In a hold-down the lens rides the same
   // whitewater as he does: what's in the water round it goes along with it, or it would stream past as if the lens
   // flew through still water. Not across a cut.)
   carry.subVectors(camera.position,lastCamera);lastCamera.copy(camera.position);
   if(!h||carry.lengthSq()>9)carry.set(0,0,0);
   drift.set(.03,-.01,.02);if(h)drift.addScaledVector(h.shore,.45*churn);
   const d=speckUniforms.drifted.value.addScaledVector(drift,dt).addScaledVector(carry,B.advect);
   d.set(d.x%S.box,d.y%S.box,d.z%S.box);
   if(h){const l=bubbleUniforms.lensDrifted.value.addScaledVector(h.shore,B.surge*churn*dt).add(carry);l.set(l.x%B.lens.box,l.y%B.lens.box,l.z%B.lens.box);}
   specks.visible=show.specks;
   speckGeometry.instanceCount=Math.round(S.count*i.share);
  },
  /** Between the scene and the composite (clearwater-glare.ts): the layer drawn against the scene's depth, or nothing. */
  render(depth:T.Texture|null,width:number,height:number){
   if(u.uwOn.value<.5||!depth||!bubbles.visible&&!specks.visible){u.uwLifeOn.value=0;return;}
   const w=Math.max(1,Math.ceil(width*UNDERWATER_LIFE.scale)),h=Math.max(1,Math.ceil(height*UNDERWATER_LIFE.scale));
   if(!target)target=nameRenderTarget(new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false}),'Underwater life');
   else if(target.width!==w||target.height!==h)target.setSize(w,h);
   shared.tDepth.value=depth;shared.near.value=camera.near;shared.far.value=camera.far;
   shared.lifeSize.value.set(w,h);shared.lifeTexel.value.set(1/w,1/h);
   const was=renderer.getRenderTarget(),auto=renderer.autoClear,alpha=renderer.getClearAlpha();renderer.getClearColor(clearColour);
   try{
    renderer.autoClear=false;renderer.setRenderTarget(target);renderer.setClearColor(0x000000,0);renderer.clear(true,false,false);
    renderer.render(scene,camera);
   }finally{renderer.setRenderTarget(was);renderer.setClearColor(clearColour,alpha);renderer.autoClear=auto;}
   u.uwLife.value=target.texture;u.uwLifeOn.value=1;
  },
  /** Dev (__breakwaterDev.underwaterLife): turns each part on or off, the bubbles' size (×), and what it's doing. */
  set(o:Partial<typeof show>&{size?:number}){const {size,...parts}=o;Object.assign(show,parts);if(size!==undefined)churnUniforms.sizeScale.value=size;return this.state;},
  get state(){const b=history.points[B.history-1];return {...show,under:u.uwOn.value>.5,holding,strength:+strength.toFixed(2),
   drawn:{bubbles:bubbles.visible?bubbleGeometry.instanceCount:0,veils:veils.visible?V.count:0,specks:specks.visible?speckGeometry.instanceCount:0},
   layer:target?[target.width,target.height]:null,laid:u.uwLifeOn.value>.5,
   body:holding?[+b.x.toFixed(2),+b.y.toFixed(2),+b.z.toFixed(2)]:null,surface:+churnUniforms.surfaceY.value.toFixed(2),
   impactAgo:holding?+(lastTime-churnUniforms.impactTime.value).toFixed(2):null};},
  dispose(){release();caustics.dispose();for(const m of [bubbles,veils,specks]){m.geometry.dispose();(m.material as T.Material).dispose();}},
 };
}
