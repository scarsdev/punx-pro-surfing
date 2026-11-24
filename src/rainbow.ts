import * as THREE from 'three';
import type {BreakId} from './break-profile';

/**
 * The occasional full tropical rainbow (user, Oct 2026: "add a full tropical rainbow to snapper, teahupoo, cloudbreak,
 * temae, pipe, sunset but only every 5 waves or 20% of the time it appears at those breaks"; then "make it work
 * regardles of the weather sometimes raindbows appear when theres barely any clouds in the sky"; and Angourie, Oct 23:
 * "add whales jumping and rainbows to angourie location"). Their reference: a
 * vivid primary bow over a reef break, one leg coming down to the sea horizon, against a dark slate shower.
 *
 * Which waves: one in five at those breaks, rolled from the wave's own variant (rideWaveVariant; an async heat's
 * shared wave N, a replay's saved one), so everyone surfing that wave sees the same sky. The roll is its own hash of
 * the variant, unrelated to the wave's character (waveCharacterHash) or sections, and ignores weather and wind: only
 * night rules it out. It holds for the whole wave and fades over a few seconds when the next wave takes off.
 *
 * The look: the primary bow at ~42 deg round its centre, red outside, its colours from water's dispersion summed over
 * the spectrum (each wavelength's bow sharp on its outer edge, trailing inward), the brighter sky inside it, Alexander's
 * dark band, a faint secondary at ~51 deg with its colours reversed, and a passing shower behind it (a little darker
 * slate sky and rain shafts, light on a clear day, heavier under cloud). It fades into the sea haze at the horizon.
 *
 * Where: physically centred on the antisolar point, which a high sun puts far under the sea. It is art-directed into
 * the seaward sky where the game's cameras look (measured, Oct 2026: the jetski, surf and down-the-line cameras look out
 * 40-70 deg down the line, the beach filmer, tower and zoom long lenses straight out at the wave): one leg comes down to
 * the sea RAINBOW.leg deg down the line (the jetski's long lens gets the reference photo's leg behind the surf), the arc
 * standing over the sea out the front with its other leg up the point. A low sun moves it clear of itself: with the sun
 * setting or rising out to sea it stands to the other side, toward the antisolar point. The centre stays in the seaward
 * cone and sinks below the horizon by the sun's height, but no lower than RAINBOW.lowestCentre, so both legs and most
 * of the arc stay in the sky.
 *
 * How: one transparent cap mesh drawn on the far plane, first of the transparent pass, after every opaque surface
 * (the sky dome included). Anything with depth (land, islands, the waves) hides it, and it never z-fights. No
 * textures (the water shaders sit at the 16 texture units), no per-frame allocation; the water's reflection probe
 * sees it, so models B-E mirror it faintly. Not in the sky's environment bake (a separate mesh).
 */
export const RAINBOW={
 /** The breaks that get one (BREAK_IDS). */
 breaks:['snapper','teahupoo','cloudbreak','temae','pipeline','sunset','angourie'] as readonly BreakId[],
 /** Share of waves with one ("every 5 waves or 20% of the time"). */
 chance:.2,
 /** Seconds it takes to fade in or out between waves. */
 fadeSeconds:4,
 /** Half-width (deg) of the seaward sky it is kept in, either side of straight out to sea. */
 seawardCone:70,
 /** The lowest (deg below the horizon) its centre goes: a high sun's antisolar point is far below the sea. */
 lowestCentre:18,
 /** Where its near leg meets the sea (deg from straight out to sea, + down the line), unless a low sun is there. */
 leg:48,
 /** The sun heights (deg) from low (keep the bow clear of the sun) to high (it can stand anywhere: down the line). */
 highSun:[20,45] as readonly [number,number],
 /** Spectrum samples summed for its colours. */
 samples:8,
 /** Peak brightness of the primary, then the others against it. */
 primary:1.3,secondary:.2,inner:.12,outer:.04,alexander:.15,
 /** How much of the sky the bright band covers (keeps its colours on a pale sky), and its colours' extra saturation. */
 bowCover:.45,saturation:1.25,
 /** The shower behind it (a passing rain curtain at sea, round and under the bow): how much it dims the sky on a clear
  * day and under full cloud. */
 shower:{clear:.2,cloudy:.42},
 /** Angular radius (deg) of the cap mesh round the centre: past the secondary and its glow. */
 capRadius:64,
} as const;

/** This wave's rainbow roll (0-1): a murmur3 finaliser over the variant, salted, so it is unrelated to the wave's
 * character (waveCharacterHash, the variant times the golden ratio) and to the sections' random streams. */
export function rainbowHash(variant:number){
 const v=Math.floor(Math.abs(variant)),lo=v>>>0,hi=Math.floor(v/4294967296)>>>0;
 let h=Math.imul(lo^0x2f6b1d3b,0x85ebca6b)^Math.imul((hi+0x7f4a7c15)|0,0xc2b2ae35);
 h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;
 return (h>>>0)/4294967296;
}
/** Whether this wave at this break has a rainbow (no variant: test rides and demos never do). */
export function waveHasRainbow(id:string|undefined,variant:number|undefined){
 return !!id&&!!variant&&Number.isFinite(variant)&&(RAINBOW.breaks as readonly string[]).includes(id)&&rainbowHash(variant)<RAINBOW.chance;
}
/** Review only: ?rainbow=1 shows it on every wave (anywhere), ?rainbow=0 never. */
export function rainbowOverride(query:URLSearchParams):boolean|undefined{
 const v=query.get('rainbow');return v==='1'||v==='on'?true:v==='0'||v==='off'?false:undefined;
}

const RAD=Math.PI/180;
/** Water's refractive index at `nm` (Cauchy fit through 486 and 656 nm). */
export const waterIndex=(nm:number)=>1.3238+3141/(nm*nm);
/** The bow's angular radius (deg) round the antisolar point for refractive index `n` after `k` internal reflections
 * (1 the primary, 2 the secondary): the ray of minimum deviation. */
export function rainbowAngle(n:number,k:1|2){
 const i=Math.acos(Math.sqrt((n*n-1)/(k*(k+2)))),r=Math.asin(Math.sin(i)/n);
 const deviation=2*(i-r)+k*(Math.PI-2*r);
 return Math.abs(deviation-Math.PI)/RAD;
}
// CIE 1931 colour matching (Wyman, Sloan & Shirley's multi-lobe fit), then linear sRGB.
const lobe=(x:number,mu:number,a:number,b:number)=>{const t=(x-mu)/(x<mu?a:b);return Math.exp(-.5*t*t);};
function spectralRGB(nm:number):[number,number,number]{
 const X=1.056*lobe(nm,599.8,37.9,31)+.362*lobe(nm,442,16,26.7)-.065*lobe(nm,501.1,20.4,26.2);
 const Y=.821*lobe(nm,568.8,46.9,40.5)+.286*lobe(nm,530.9,16.3,31.1);
 const Z=1.217*lobe(nm,437,11.8,36)+.681*lobe(nm,459,26,13.8);
 return [3.2406*X-1.5372*Y-.4986*Z,-.9689*X+1.8758*Y+.0415*Z,.0557*X-.204*Y+1.057*Z];
}
export interface RainbowBand {nm:number;primary:number;secondary:number;rgb:[number,number,number]}
/** The spectrum in RAINBOW.samples bands, 400-700 nm: each band's wavelength, its primary and secondary radii (deg),
 * and its linear-RGB share, summing to white over the bands (out-of-gamut lobes kept: overlapping bands cancel them). */
export const RAINBOW_SPECTRUM:readonly RainbowBand[]=(()=>{
 const n=RAINBOW.samples,step=300/n,bands:RainbowBand[]=[],sum=[0,0,0];
 for(let j=0;j<n;j++){
  const nm=400+step*(j+.5),rgb:[number,number,number]=[0,0,0];
  for(let w=400+step*j;w<400+step*(j+1);w+=1){const c=spectralRGB(w+.5);rgb[0]+=c[0];rgb[1]+=c[1];rgb[2]+=c[2];}
  sum[0]+=rgb[0];sum[1]+=rgb[1];sum[2]+=rgb[2];
  bands.push({nm,primary:rainbowAngle(waterIndex(nm),1),secondary:rainbowAngle(waterIndex(nm),2),rgb});
 }
 for(const b of bands)for(let c=0;c<3;c++)b.rgb[c]/=sum[c];
 return bands;
})();
const RED=RAINBOW_SPECTRUM[RAINBOW_SPECTRUM.length-1],VIOLET=RAINBOW_SPECTRUM[0];
/** One wavelength's bow across `d` deg from its sharp edge into its bright side: a sharp outer edge (the sun's disc
 * and the drops' spread soften the caustic), the peak just inside, a tail fading inward. `w` widens it. */
export function rainbowLobe(d:number,w=1){
 const p=.18*w;
 if(d<p){const t=(p-d)/(.2*w);return Math.exp(-t*t);}
 const t=(d-p)/(.42*w);return .78*Math.exp(-t*t)+.22*Math.exp(-(d-p)/(.9*w));
}
const smooth=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
/** The bow's light at `theta` deg from its centre (linear RGB, before the sun's colour and the fades; the GLSL below
 * is the same sum), and how much of the sky behind it is dimmed (Alexander's band and the bright band's cover). */
export function rainbowLight(theta:number):{rgb:[number,number,number];shade:number}{
 const rgb:[number,number,number]=[0,0,0];let band=0;
 for(const b of RAINBOW_SPECTRUM){
  const k=RAINBOW.primary*rainbowLobe(b.primary-theta)+RAINBOW.primary*RAINBOW.secondary*rainbowLobe(theta-b.secondary,1.35);
  for(let c=0;c<3;c++)rgb[c]+=b.rgb[c]*k;
  band+=k/RAINBOW.samples;
 }
 for(let c=0;c<3;c++)rgb[c]=Math.max(0,rgb[c]);
 const glowEdge=VIOLET.primary-.8,inner=RAINBOW.inner*(theta<glowEdge?Math.exp(-(glowEdge-theta)/9):Math.exp(-(((theta-glowEdge)/.5)**2)));
 const outer=RAINBOW.outer*(theta>VIOLET.secondary?Math.exp(-(theta-VIOLET.secondary)/7):Math.exp(-(((VIOLET.secondary-theta)/.8)**2)));
 for(let c=0;c<3;c++)rgb[c]+=inner+outer;
 const luma=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
 for(let c=0;c<3;c++)rgb[c]=Math.max(0,luma+(rgb[c]-luma)*RAINBOW.saturation);
 const alexander=RAINBOW.alexander*smooth(RED.primary-.2,RED.primary+.9,theta)*(1-smooth(RED.secondary-1,RED.secondary,theta));
 return {rgb,shade:alexander+RAINBOW.bowCover*Math.min(1,band)};
}

export interface RainbowPlacement {
 /** The centre's azimuth (deg) from straight out to sea (world -z), + toward world +x. */
 azimuth:number;
 /** The centre's elevation (deg): below the horizon. */
 elevation:number;
 /** The centre as a unit world direction. */
 direction:[number,number,number];
 /** The arc's highest point above the horizon (deg). */
 top:number;
 /** Azimuths (deg, from straight out to sea) where its legs meet the horizon. */
 legs:[number,number];
}
/** Where the bow stands for the sun at `sun` (unit world x, y, z; seaward is -z) on a wave peeling along world +x times
 * `hand`, its near leg meeting the sea `leg` deg from straight out to sea (+ down the line): see the module's notes. */
export function rainbowPlacement(sun:ArrayLike<number>,hand=1,leg:number=RAINBOW.leg):RainbowPlacement{
 const y=Math.max(-1,Math.min(1,sun[1])),sunUp=Math.asin(y)/RAD,side=Math.sign(hand)||1;
 // Below the horizon by the sun's height, but no further than lowestCentre (a smooth minimum).
 const low=RAINBOW.lowestCentre,k=6,h=Math.min(1,Math.max(0,.5+.5*(low-sunUp)/k));
 const elevation=-(low+(sunUp-low)*h-k*h*(1-h)),e=elevation*RAD,radius=RED.primary;
 const reach=Math.acos(Math.min(1,Math.cos(radius*RAD)/Math.cos(e)))/RAD;
 // Its centre (deg, + down the line) in the seaward cone, at least cost: a leg within 55 deg of a low sun (or the sun
 // under the arch); its near leg off its spot; and a little, up the point of the leg. Tried: the leg on its spot with
 // the arc either way, then every degree across the cone.
 const cone=RAINBOW.seawardCone,sunAt=Math.atan2(sun[0],-sun[2])/RAD*side,lowSun=1-smooth(RAINBOW.highSun[0],RAINBOW.highSun[1],sunUp);
 const apart=(a:number,b:number)=>{const d=Math.abs(a-b)%360;return d>180?360-d:d;};
 const cost=(c:number)=>{
  const clear=apart(sunAt,c)<reach?0:Math.min(apart(sunAt,c-reach),apart(sunAt,c+reach));
  return 3*lowSun*Math.max(0,55-clear)/55+Math.min(Math.abs(c-reach-leg),Math.abs(c+reach-leg))/40+(c<leg?.3:0);
 };
 let centre=0,best=Infinity;
 for(let i=-2;i<=2*cone;i++){
  const c=i<0?Math.max(-cone,Math.min(cone,leg+(i===-2?reach:-reach))):i-cone,v=cost(c);
  if(v<best-1e-9){best=v;centre=c;}
 }
 const azimuth=centre*side,a=azimuth*RAD;
 return {azimuth,elevation,direction:[Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e)],top:radius+elevation,legs:[azimuth-reach,azimuth+reach]};
}

const f=(v:number)=>v.toFixed(5);
const vertexShader=`varying vec3 rbDir;
void main(){
 rbDir=mat3(modelMatrix)*position;
 vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
 // On the far plane: behind everything with depth, never z-fighting it. (Reversed depth, depth-distance.ts: the far
 // plane is 0 there, and z=w would be the near plane, in front of the waves.)
#ifdef USE_REVERSED_DEPTH_BUFFER
 p.z=0.;
#else
 p.z=p.w;
#endif
 gl_Position=p;
}`;
const fragmentShader=`uniform vec3 rbCentre,skyCloud,skyHorizon,skyTop;
uniform float rbStrength,rbCover,rbTop;
varying vec3 rbDir;
const float RB_R1[${RAINBOW.samples}]=float[${RAINBOW.samples}](${RAINBOW_SPECTRUM.map(b=>f(b.primary)).join(',')});
const float RB_R2[${RAINBOW.samples}]=float[${RAINBOW.samples}](${RAINBOW_SPECTRUM.map(b=>f(b.secondary)).join(',')});
const vec3 RB_RGB[${RAINBOW.samples}]=vec3[${RAINBOW.samples}](${RAINBOW_SPECTRUM.map(b=>`vec3(${b.rgb.map(f).join(',')})`).join(',')});
float rbLobe(float d,float w){
 float p=.18*w;
 if(d<p){float t=(p-d)/(.2*w);return exp(-t*t);}
 float t=(d-p)/(.42*w);return .78*exp(-t*t)+.22*exp(-(d-p)/(.9*w));
}
float rbHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float rbNoise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(rbHash(i),rbHash(i+vec2(1.,0.)),u.x),mix(rbHash(i+vec2(0.,1.)),rbHash(i+vec2(1.,1.)),u.x),u.y);}
void main(){
 vec3 d=normalize(rbDir);
 float theta=degrees(acos(clamp(dot(d,rbCentre),-1.,1.))),elev=degrees(asin(clamp(d.y,-1.,1.))),az=degrees(atan(d.x,-d.z));
 // The bows: each wavelength's primary and (reversed, wider, fainter) secondary.
 vec3 bow=vec3(0.);float band=0.;
 if(theta>${f(VIOLET.primary-8)}&&theta<${f(VIOLET.secondary+6)}){
  for(int i=0;i<${RAINBOW.samples};i++){float k=rbLobe(RB_R1[i]-theta,1.)+${f(RAINBOW.secondary)}*rbLobe(theta-RB_R2[i],1.35);bow+=RB_RGB[i]*k;band+=k;}
  bow=max(bow*${f(RAINBOW.primary)},0.);band*=${f(RAINBOW.primary/RAINBOW.samples)};
 }
 // The brighter sky inside the primary and the faint glow outside the secondary.
 float glow=${f(RAINBOW.inner)}*(theta<${f(VIOLET.primary-.8)}?exp(-(${f(VIOLET.primary-.8)}-theta)/9.):exp(-pow((theta-${f(VIOLET.primary-.8)})/.5,2.)))
  +${f(RAINBOW.outer)}*(theta>${f(VIOLET.secondary)}?exp(-(theta-${f(VIOLET.secondary)})/7.):exp(-pow((${f(VIOLET.secondary)}-theta)/.8,2.)));
 bow+=glow*(1.-smoothstep(${f(RAINBOW.capRadius-6)},${f(RAINBOW.capRadius-.5)},theta)); // (nothing at the cap's edge)
 float alexander=${f(RAINBOW.alexander)}*smoothstep(${f(RED.primary-.2)},${f(RED.primary+.9)},theta)*(1.-smoothstep(${f(RED.secondary-1)},${f(RED.secondary)},theta));
 // Rain density along the arc, brightest low on its legs; it dims into the sea haze and stops at the horizon.
 float sea=(.7+.3*smoothstep(0.,5.,elev))*smoothstep(-.06,.3,elev);
 float rain=(.78+.22*rbNoise(vec2(az/11.,1.7)))*mix(1.,.8,smoothstep(10.,35.,elev))*sea;
 // In the sun's colour (a sunset bow runs red), kept a rainbow.
 vec3 sunTint=mix(vec3(1.),skyCloud/max(max(skyCloud.r,skyCloud.g),max(skyCloud.b,1e-3)),.7);
 bow*=rain*sunTint;band*=rain;
 bow=max(mix(vec3(dot(bow,vec3(.2126,.7152,.0722))),bow,${f(RAINBOW.saturation)}),0.);
 // The passing shower behind it: a rain curtain at sea round and under the bow, up to about its top, its edge broken
 // like cloud, with rain shafts down to the sea; darker under cloud.
 float shower=(1.-smoothstep(44.,56.,theta))*(1.-smoothstep(rbTop-10.,rbTop+6.,elev))
  *(.55+.45*rbNoise(vec2(az/14.,elev/5.)))*(.75+.25*rbNoise(vec2(az*.8,elev*.05)))*smoothstep(-.3,1.,elev);
 float showerShade=mix(${f(RAINBOW.shower.clear)},${f(RAINBOW.shower.cloudy)},rbCover)*shower;
 vec3 slate=mix(skyHorizon,skyTop,.4);slate=mix(vec3(dot(slate,vec3(.2126,.7152,.0722))),slate,.45)*vec3(.82,.9,1.05)*.55;
 float shade=showerShade+(alexander*sea+${f(RAINBOW.bowCover)}*min(band,1.))*(1.-showerShade);
 // Premultiplied: the sky behind dims by the shade, the bow's light adds.
 gl_FragColor=vec4((bow+slate*showerShade)*rbStrength,clamp(shade*rbStrength,0.,1.));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

/** The rainbow's cap mesh and its fade. `lighting`: the sky's uniforms (water.ts createLightingUniforms), shared. */
export function createRainbow(lighting:{skySun:THREE.IUniform<THREE.Vector3>;skyCloud:THREE.IUniform<THREE.Vector3>;skyHorizon:THREE.IUniform<THREE.Vector3>;skyTop:THREE.IUniform<THREE.Vector3>}){
 const uniforms={rbCentre:{value:new THREE.Vector3(0,0,-1)},rbStrength:{value:0},rbCover:{value:0},rbTop:{value:24},skyCloud:lighting.skyCloud,skyHorizon:lighting.skyHorizon,skyTop:lighting.skyTop};
 const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,
  blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
 // A cap round local +y out to capRadius; turned onto the bow's centre and kept on the camera that draws it.
 const geometry=new THREE.SphereGeometry(1,96,32,0,Math.PI*2,0,RAINBOW.capRadius*RAD);
 const mesh=new THREE.Mesh(geometry,material);
 mesh.name='Rainbow';mesh.frustumCulled=false;mesh.renderOrder=-1000;mesh.matrixAutoUpdate=false;mesh.matrixWorldAutoUpdate=false;mesh.visible=false;
 const turn=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),scale=new THREE.Vector3().setScalar(800),at=new THREE.Vector3();
 // Each camera (the game's, the water probe's cube faces) sees it round itself, like the sky.
 mesh.onBeforeRender=(_renderer,_scene,camera)=>{at.setFromMatrixPosition(camera.matrixWorld);mesh.matrixWorld.compose(at,turn,scale);};
 const lastSun=new THREE.Vector3(NaN,NaN,NaN);let lastHand=0,level=0,last=NaN,placement=rainbowPlacement([0,1,0]);
 return {
  mesh,
  /** 0-1: how much shows now (eased). */
  get strength(){return uniforms.rbStrength.value;},
  /** Where it stands (for the sun last given). */
  get placement(){return placement;},
  /** Each frame: `now` in seconds; `on` whether this wave has one (waveHasRainbow, or the review override) and it
   * isn't night; `cover` the cloud cover (0-1, only the shower behind it); `visible` whether the sky is drawn; `snap`
   * goes straight there (a replay's frame); `hand` the wave's (which way is down the line). The sun is the sky's
   * (lighting.skySun). */
  update(now:number,on:boolean,cover:number,visible:boolean,hand:number,snap=false){
   const dt=Number.isFinite(last)?Math.min(.25,Math.max(0,now-last)):0;last=now;
   const target=on?1:0;
   level=snap?target:level+Math.max(-dt/RAINBOW.fadeSeconds,Math.min(dt/RAINBOW.fadeSeconds,target-level));
   const shown=level*level*(3-2*level);
   uniforms.rbStrength.value=shown;uniforms.rbCover.value=Math.max(0,Math.min(1,cover));
   const sun=lighting.skySun.value;
   if(!sun.equals(lastSun)||hand!==lastHand){
    lastSun.copy(sun);lastHand=hand;placement=rainbowPlacement([sun.x,sun.y,sun.z],hand);
    uniforms.rbCentre.value.fromArray(placement.direction);uniforms.rbTop.value=placement.top;
    turn.setFromUnitVectors(up,uniforms.rbCentre.value);
   }
   mesh.visible=visible&&shown>.001;
  },
  dispose(){geometry.dispose();material.dispose();},
 };
}
