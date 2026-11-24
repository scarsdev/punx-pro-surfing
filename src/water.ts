import * as THREE from 'three';
import {addOpenOcean} from './open-ocean-shader';
import type {OpenOceanUniforms} from './open-ocean';
import {createReefUniforms,reefOpticsDeclarations,reefOpticsFragment} from './reef-optics';
import {foamRadianceGLSL} from './foam';
import {barrelOpticsBounds,barrelOpticsGLSL} from './barrel-optics';
import {defaults} from './wave';
import {addClearwaterOptics} from './clearwater-shader';
import {clearwaterSkyGLSL} from './clearwater-sky';
import {UNDER_WAVE_GLSL,UNDERSIDE_GLSL,underwaterUniforms} from './underwater';
import {weatherSkyGLSL} from './weather-sky';
import {CLOUD_SHADOW_UNIFORMS,cloudShadowGLSL} from './cloud-shadow';
import type {ClearwaterUniforms} from './clearwater-detail';
import {addNagiOcean,type NagiPrograms} from './nagi-ocean-shader';
import type {NagiOceanUniforms} from './nagi-ocean';
import {addWebOcean} from './web-ocean-shader';
import type {WebOceanUniforms} from './web-ocean';
import {webOceanSkyGLSL,type WebOceanSkyUniforms} from './web-ocean-sky';
import {sceneColor} from './screen-refraction';
import {effectLight} from './effect-light';
import {addRoundTube,roundTubeMaterials,roundTubeRequested} from './round-tube';
import {addFoamAudit,foamAuditOn,trackFoamAudit} from './wave-body-foam';
// disc: angular radius (rad), glow, moon (0|1), horizon band. radius 0 keeps the
// original pin-point sun. followWave mirrors the sun with the wave so a low sun
// or moon sits in the ride camera's view out to sea. night dims fill, fog and scenery.
// (At a break the sun stands where it really is instead: sun-position.ts.)
// effect tints the unlit wake/spray/curl shaders (effect-light.ts).
const noDisc={disc:[0,0,0,0],discColor:[0,0,0],night:0,followWave:false};
export const lightingPresets={
 morning:{effect:[.9,.84,.76],sun:[-.85,.28,.4],top:[.065,.22,.43],horizon:[.85,.65,.48],cloud:[1,.86,.72],warmth:.35,key:0xffe1be,intensity:2,fill:0xb9d9ed,exposure:1,...noDisc},
 // (Midday's sky fitted to photos, Nov 24 2026: the user's Angourie photo walk against the game from the same spots and
 // sun, 13 sky areas. The sky rendered pale grey-blue, L* 78 chroma 12, against the photos' deep blue, L* 44 chroma 47; a
 // least-squares fit of `top` and `horizon` with the daylight lift off (`lift` 0) brought it to L* 52 chroma 45. Was
 // top [.035,.22,.5], horizon [.48,.72,.88] under the full lift.)
 midday:{effect:[1,1,1],sun:[-.25,.95,.3],top:[0,0,.257],horizon:[.105,.38,.903],lift:0,cloud:[.96,.98,1],warmth:0,key:0xfff7ec,intensity:2.7,fill:0xc1eaff,exposure:1,...noDisc},
 // Golden hour: the sun ~8 deg up, out to sea behind the wave like the sunset's but well before it, its light golden
 // and still strong (the user, Oct 2026: sunset "is like 5 mins before dark", aim for "that golden period so the
 // lights golden coloured but not so little light yet"). The sky is gold at the horizon and a soft cyan-blue overhead
 // (blending through a neutral, not lavender): the water's colour comes from its light, so a deep orange sky would
 // turn the faces grey.
 // (Oct 22, the user at Desert Point with a photo of a tropical point in deep amber light: "golden hour no clouds feels
 // overcast and not golden". The cyan-blue top under the warm grade read as flat beige; now an amber sky deepening
 // overhead, a warm fill instead of a sky-blue one, a stronger gold path, less seabed glow, a little less exposure.)
 // (Oct 26, the user with photos of golden light on palms, cliffs and cumulus over a deep blue sea: "fix the golden hour so
 // that the lighting is golden but the water still stays rich blues", then "raw golden red sun intensity whilst keeping
 // the deep rich ocean blues". The amber sky lit the sea olive-black: the water's colour is its sky light. Now the sky is
 // blue overhead and away from the sun (the dusk band, a clear mid blue), gold-red along the horizon toward the sun and
 // round it (`glow`, water.ts sunGlow); the gold is in the light: a hot golden-red key on the land, rider and lip, golden
 // cumulus, gold-lit whitewater, a red-gold sun path, a cool sky fill in the shade; the sea keeps all its sky reflection
 // and only a touch of warm white balance.)
 golden:{effect:[1,.76,.48],sun:[.62,.14,-.77],top:[.02,.1,.38],horizon:[1,.45,.1],dusk:[.1,.25,.56,1],glow:[1,.4,.07,1],cloud:[1,.55,.22],warmth:.9,key:0xff6a20,intensity:4.2,fill:0x7fa8dc,foam:0xffc080,exposure:1,disc:[.018,.3,0,1.2],discColor:[1,.4,.08],night:0,followWave:true,sunPath:[1,.45,.12,1.5],seabedLift:[1.2,1],grade:[1.05,1,.93]},
 // Sunset (user, Oct 2026: "Can we improve the sunset lighting more than where its at now?"): a deep blue sky overhead,
 // a pink-mauve band (dusk) between it and the gold-orange glow toward the sun, the horizon away from the sun pink (the
 // Belt of Venus), so the water's sky light is mauve, not the dark maroon that turned the green sea olive-brown and the
 // foam khaki; the whitewater peach.
 afternoon:{effect:[.68,.52,.55],sun:[.62,.03,-.78],top:[.05,.085,.25],horizon:[1,.36,.07],dusk:[.66,.3,.42,1],cloud:[1,.45,.14],warmth:.9,key:0xff7a3d,foam:0xffb69c,intensity:1.7,fill:0x9a86b8,exposure:.95,disc:[.02,1,0,.7],discColor:[1,.26,.02],night:0,followWave:true,sunPath:[1,.5,.14,.9],seabedLift:[1,.6]},
 // Moonlight (user, Oct 2026, with two clips of a starlit tropical beach: "make the sky and lighting and water and
 // overall graphic look replicate these clips ... water should all be neon blues ... lit up water all over ... that
 // perfect bora bora neon aqua"): a deep navy sky thick with stars, the Milky Way and a shooting star now and then, and
 // bioluminescent water (`bio`, water.ts BIOLUMINESCENCE) glowing neon aqua all over, its foam brightest. The glowing
 // sea lights the rider from below (`glowFill`: the fill's ground colour, and the sea in the reflections), under a
 // brighter, whiter moon that rims his outline (`rim`, rider-moon-rim.ts; the user: "the surfer is pitch black ...
 // render him to have some fullmoon reflection").
 moonlight:{effect:[.08,.32,.9],sun:[.5,.075,-.86],top:[.01,.01,.014],horizon:[.012,.02,.065],cloud:[.1,.12,.24],warmth:0,key:0xb4c6ff,intensity:.9,fill:0x1a2a5c,foam:0x6fe8ff,exposure:.9,disc:[.03,.05,1,0],discColor:[.75,.8,.95],night:1,followWave:true,bio:1,glowFill:{sky:0x2a3a6a,ground:0x1f5fe0,intensity:1.9,environment:1,sea:[.01,.1,.4],rim:[.28,.38,.78]}},
};
export type LightingPreset=keyof typeof lightingPresets;
/** Broad glittering sun path on the water (rgb colour, strength); only presets that set it. */
/** Clearwater (B) seabed in a low sun: extra warm fill on the bed, and how much
 * of the sky reflection the surface keeps (1 = physical). */
const seabedLiftOf=(name:LightingPreset)=>(lightingPresets[name] as {seabedLift?:number[]}).seabedLift??[0,1];
const sunPathOf=(name:LightingPreset)=>(lightingPresets[name] as {sunPath?:number[]}).sunPath??[0,0,0,0];
/** The whitewater's tint under the preset: its own where it sets one (sunset's peach), else the key light's. */
export const foamOf=(name:LightingPreset)=>(lightingPresets[name] as {foam?:number}).foam??lightingPresets[name].key;
/** The picture's white balance under the preset (linear rgb multipliers, clearwater-glare.ts): neutral but for golden
 * hour, whose warm cast is most of what reads as golden light (the scenery and sea keep their own colours). */
export const lightingGradeOf=(name:LightingPreset)=>(lightingPresets[name] as {grade?:readonly number[]}).grade??[1,1,1];
// Until weather-clouds.ts marches its panorama: no cloud, full transmittance.
let clearCloudPanorama:THREE.DataTexture|undefined;
const noCloudPanorama=()=>{if(!clearCloudPanorama){clearCloudPanorama=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);clearCloudPanorama.needsUpdate=true;}return clearCloudPanorama;};
export function createLightingUniforms(){return {
 weatherSky:{value:new THREE.Vector4()},weatherWind:{value:new THREE.Vector2()},weatherTime:{value:0},weatherSun:{value:1},
 weatherCloudA:{value:noCloudPanorama() as THREE.Texture},weatherCloudB:{value:noCloudPanorama() as THREE.Texture},weatherCloudMix:{value:0},
 /** Lightning's flash on the sky (lightning.ts; zero but while the main view draws). */
 lightningFlash:{value:new THREE.Vector4()},lightningDir:{value:new THREE.Vector3(0,.3,-1)},
 /** The clouds' shadows (cloud-shadow.ts): the same objects everywhere, so one bake reaches every material. */
 ...CLOUD_SHADOW_UNIFORMS,
 skySun:{value:new THREE.Vector3()},skyDusk:{value:new THREE.Vector4()},skyGlow:{value:new THREE.Vector4()},skyDisc:{value:new THREE.Vector4()},skyDiscColor:{value:new THREE.Vector3()},skyTop:{value:new THREE.Vector3()},skyHorizon:{value:new THREE.Vector3()},skyCloud:{value:new THREE.Vector3()},skyWarmth:{value:0},sunPath:{value:new THREE.Vector4()},seabedLift:{value:new THREE.Vector2(0,1)},foamTint:{value:new THREE.Color(0xffffff)},
 /** 1 with the realistic coast: photographic sea colour and whitewater (water.ts). */
 realSea:{value:0},
 /** Bioluminescent water at night (the preset's `bio`: moonlight's): 0 by day. */
 bioGlow:{value:0},
};}
/** `sun`: where the sun (or moon) really stands at the break (sun-position.ts, world x, y, z); without one (the lab, the
 * pool), the preset's own, a low sun or moon out to sea behind the wave. */
export function setSkyLighting(uniforms:ReturnType<typeof createLightingUniforms>,name:LightingPreset,handedness=1,sun?:readonly number[]){
 const p=lightingPresets[name];
 if(sun)uniforms.skySun.value.fromArray(sun);else{uniforms.skySun.value.fromArray(p.sun);if(p.followWave)uniforms.skySun.value.x*=handedness;}
 uniforms.skySun.value.normalize();
 uniforms.skyDisc.value.fromArray(p.disc);uniforms.skyDiscColor.value.fromArray(p.discColor);uniforms.bioGlow.value=(p as {bio?:number}).bio??0;
 uniforms.foamTint.value.setHex(foamOf(name));uniforms.skyDusk.value.fromArray((p as {dusk?:number[]}).dusk??[0,0,0,0]);// (A preset without a glow carries its daylight lift there instead: skyGlow.x = 1 - lift, read while skyGlow.w is 0
 // (clearwater-sky.ts). `lift` 1, the default, is the pale daylight blue mixed over top and horizon; 0 leaves them as set.)
 uniforms.skyGlow.value.fromArray((p as {glow?:number[]}).glow??[1-((p as {lift?:number}).lift??1),0,0,0]);
 uniforms.skyTop.value.fromArray(p.top);uniforms.skyHorizon.value.fromArray(p.horizon);uniforms.skyCloud.value.fromArray(p.cloud);uniforms.skyWarmth.value=p.warmth;uniforms.sunPath.value.fromArray(sunPathOf(name));uniforms.seabedLift.value.fromArray(seabedLiftOf(name));
}
const noise=`
uniform vec3 skySun,skyTop,skyHorizon,skyCloud;
uniform float skyWarmth,bioGlow;
uniform vec4 skyDusk; // a sunset's dusk colour (the band between the glow and the blue, the horizon away from the sun), amount
uniform vec4 skyGlow; // golden hour's sky round the sun (colour, amount): none for the other times of day
// The sky round the sun turned to the glow's colour, gone by ~30 deg (faster above the sun than along the horizon), a
// short hand-over so it stays gold, not a long mauve blend into the blue. (The user, Oct 2026: golden hour "lacking that
// raw golden red sun intensity whilst keeping the deep rich ocean blues". The sun 8 deg up stands above the warm horizon
// band, in the blue; a halo added on blue tone-mapped to white.)
vec3 sunGlow(vec3 d,vec3 c){
 if(skyGlow.w<=0.)return c;
 float a=(acos(clamp(dot(d,skySun),-1.,1.))+max(d.y-skySun.y,0.)*.8)/.3;
 return mix(c,skyGlow.rgb,skyGlow.w*exp(-a*a));
}
// The clear sky from horizon to zenith up d (t = elevation^k). With a dusk (sunset), three stops: the horizon glow toward
// the sun (pink away from it), the dusk band, the zenith, so it passes through pink and mauve, not muddy brown.
vec3 skyGradient(vec3 d,vec3 horizon,vec3 zenith,float k){
 float t=pow(clamp(d.y,0.,1.),k);vec3 plain=mix(horizon,zenith,t);
 if(skyDusk.w<=0.)return sunGlow(d,plain);
 vec3 flatD=normalize(vec3(d.x,0.,d.z)+vec3(1e-5,0.,0.)),flatS=normalize(vec3(skySun.x,0.,skySun.z)+vec3(1e-5,0.,0.));
 // (Clamped: straight away from the sun the dot rounds just past -1, and pow of a negative is NaN, which the glare and
 // blur passes spread into black crosses.)
 vec3 low=mix(skyDusk.rgb,horizon,pow(clamp(dot(flatD,flatS)*.5+.5,0.,1.),1.6));
 vec3 c=t<.45?mix(low,skyDusk.rgb,t/.45):mix(skyDusk.rgb,zenith,(t-.45)/.55);
 return sunGlow(d,mix(plain,c,skyDusk.w));
}
// The sky's mean light from k (0 horizon .. 1 zenith), for the water's ambient sky terms.
vec3 skyAmbient(float k){
 vec3 plain=mix(skyHorizon,skyTop,k);
 if(skyDusk.w<=0.)return plain;
 vec3 low=mix(skyHorizon,skyDusk.rgb,.5),c=k<.45?mix(low,skyDusk.rgb,k/.45):mix(skyDusk.rgb,skyTop,(k-.45)/.55);
 return mix(plain,c,skyDusk.w);
}
uniform vec4 sunPath;
uniform vec2 seabedLift;
uniform vec4 skyDisc; // angular radius (rad), glow, moon, horizon band
uniform vec3 skyDiscColor;
${weatherSkyGLSL}
// (Hashed without sine since Nov 10 2026, as lvHash below: each sine-hashed noise cost the GPU 0.3-0.5 ms of a HIGH
// frame and the water reads about 25 a pixel. The patterns are re-rolled, their look the same. ?waterNoise=sin
// compiles the old hash to compare.)
#ifdef WATER_SIN_HASH
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
#else
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
#endif
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.57+noise(p*2.03+13.)*.28+noise(p*4.09+37.)*.15;}
// V4 · LV curtain's noise (water.ts realSea): hashed without sine (fract(sin) falls apart on the GPU at the large
// arguments a fast-falling pattern reaches), and falling by two cross-faded phases that keep its arguments small: the
// pattern at q streams down (-q.y) at v units a second, with no reset ever seen.
float lvHash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float lvNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lvHash(i),lvHash(i+vec2(1,0)),f.x),mix(lvHash(i+vec2(0,1)),lvHash(i+vec2(1,1)),f.x),f.y);}
float lvFalling(vec2 q,float v,float t){
 float pa=fract(t*.2),pb=fract(t*.2+.5),w=1.-abs(2.*pa-1.);
 float a=lvNoise(vec2(q.x,q.y+pa*5.*v)),b=lvNoise(vec2(q.x+31.7,q.y+pb*5.*v+11.3));
 return .5+(mix(b,a,w)-.5)/max(.7,length(vec2(w,1.-w)));
}
// V4's face ripples (water.ts): in a share fill of staggered cells (p in cells, x across, y up), a scallop of water
// sheeting down the wall: the soft, frayed lower rim of a small shell shape, grey-white, fading at its tips, each its
// own size and strength. Crowded, they overlap into the soft shingled texture of the clip's wall, not marks on it.
float lvScales(vec2 p,float fill){
 float s=0.;
 for(int j=-1;j<=0;j++){
  float row=floor(p.y)+float(j),px=p.x-.5*mod(row,2.);
  for(int i=-1;i<=1;i++){
   vec2 cell=vec2(floor(px)+float(i),row);
   if(lvHash(cell)>fill)continue;
   float size=.75+.5*lvHash(cell+1.9);
   vec2 c=vec2(cell.x+.5+.5*(lvHash(cell+7.1)-.5),row+.6+.25*lvHash(cell+3.3));
   vec2 d=(vec2(px,p.y)-c)/size;
   float fray=lvNoise(vec2(d.x*7.+cell.x*3.7,cell.y*1.3+d.y*3.));
   float r=length(d/vec2(.6,.45))+.18*(fray-.5);
   float rim=(1.-smoothstep(0.,.3,abs(r-1.)))*smoothstep(.15,-.3,d.y)*(1.-smoothstep(.45,.62,abs(d.x)));
   // (Granular: the rim breaks into clumps of droplets, never a clean line. Above it, inside the shell, faint streaks
   // of the water feeding it rise and fade: a soft lit shingle with a bright frayed foot.)
   float clumps=smoothstep(.3,.8,lvNoise(d*vec2(16.,9.)+cell*5.3));
   float trail=(1.-smoothstep(.7,1.,r))*smoothstep(-.45,-.1,d.y)*(1.-smoothstep(-.1,.35,d.y))*(1.-smoothstep(.35,.6,abs(d.x)))
    *smoothstep(.3,.85,lvNoise(vec2(d.x*34.+cell.x*7.,d.y*2.5)));
   s=max(s,max(rim*(.25+.75*clumps),.45*trail)*(.3+.7*lvHash(cell+5.7))*(.6+.4*fray));
  }
 }
 return s;
}
// Visible sun or moon, its glow, a warm band along the horizon beneath it and,
// at night, stars. Clipped at the horizon so a setting disc sinks into the sea.
// Water sets this: a reflected disc on calm distant water reads as a second
// moon, so reflections get the soft glow only and the glitter carries the path.
float celestialReflection=0.;
vec3 celestialRadiance(vec3 d){
 if(skyDisc.x<=0.)return vec3(0.);
 float r=skyDisc.x,a=acos(clamp(dot(d,skySun),-1.,1.));
 vec3 flatD=normalize(vec3(d.x,0.,d.z)+vec3(1e-5,0.,0.)),flatS=normalize(vec3(skySun.x,0.,skySun.z)+vec3(1e-5,0.,0.));
 float band=pow(max(dot(flatD,flatS),0.),5.)*exp(-max(d.y,0.)*12.)*skyDisc.w;
 // Golden halo hugging the disc plus a broad warm bloom across the sky.
 vec3 c=skyDiscColor*(skyDisc.y*(exp(-a/(r*2.2))*1.3+exp(-a/(r*16.))*.4)+band);
 if(celestialReflection>.5)return skyDiscColor*skyDisc.y*exp(-a/(r*4.))*.7*smoothstep(-.003,.004,d.y);
 float disc=1.-smoothstep(r*.9,r,a);
 if(disc>0.){
  vec3 t=normalize(cross(skySun,vec3(0.,1.,0.))),b=cross(t,skySun);
  vec2 q=vec2(dot(d,t),dot(d,b))/r;
  float rim=sqrt(max(0.,1.-dot(q,q)));
  vec3 face=skyDisc.z>.5
   ?skyDiscColor*1.5*(1.-smoothstep(.42,.72,noise(q*2.3+4.))*.45-smoothstep(.55,.8,noise(q*6.1+9.))*.2)*(.8+.2*rim)
   :mix(vec3(1.,.42,.08)*2.2,vec3(1.,.82,.5)*5.,pow(rim,.55));
  c=mix(c,face,disc);
 }
 if(skyDisc.z>.5){
  // The night sky of the user's clips: dense stars (three layers: a fine haze of faint ones, many small, a few bright),
  // the Milky Way across it and, every few seconds, a shooting star.
  vec2 sp=d.xz/(d.y+.35);float up=smoothstep(.0,.2,d.y);
  vec3 mwN=normalize(vec3(.45,.42,.79));float mwD=dot(d,mwN),mw=exp(-mwD*mwD/.022);
  float dust=fbm(sp*2.6+vec2(4.1,1.7)),lanes=1.-.6*smoothstep(.52,.68,fbm(sp*5.3+vec2(9.2,2.4)));
  c+=vec3(.1,.15,.34)*mw*smoothstep(.4,.85,dust)*lanes*up*.45;
  // Dense only in the Milky Way and a few drifting star clouds beside it; elsewhere a sparser field (the user, Oct 2026:
  // "its ok to be dense like the milky way but only in areas not everywhere").
  float crowd=clamp(mw*lanes*1.15+.45*smoothstep(.55,.8,fbm(sp*.7+vec2(2.3,7.1)))*(1.-mw),0.,1.);
  for(int i=0;i<3;i++){
   float sc=i==0?640.:i==1?270.:100.,th=(i==0?.93:i==1?.955:.982)-(i==0?.3:i==1?.13:.025)*crowd,br=i==0?.42:i==1?1.:2.3;
   vec2 g=sp*sc,cl=floor(g),f=fract(g);float h=hash(cl+float(i)*17.3);
   if(h>th){vec2 o=vec2(hash(cl+3.7),hash(cl+9.1))*.6+.2;float tw=.62+.38*sin(weatherTime*(1.3+h*3.1)+h*71.);
    c+=mix(vec3(.72,.82,1.),vec3(1.,.93,.82),hash(cl+5.3))*br*tw*smoothstep(.3,0.,length(f-o))*(.35+.65*(h-th)/(1.-th));}
  }
  float shot=weatherTime/7.,k=floor(shot),ph=fract(shot)/.14;
  if(ph<1.){
   vec2 s0=vec2(hash(vec2(k,1.))*1.8-.9,hash(vec2(k,2.))*1.2-.6),dir=normalize(vec2(hash(vec2(k,3.))-.5,-.3-hash(vec2(k,4.))*.5));
   vec2 head=s0+dir*ph*.9,tail=head-dir*.42;vec2 pa=sp-tail,ba=head-tail;float hh=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
   float ds=length(pa-ba*hh);c+=vec3(.6,.75,1.)*3.*smoothstep(.006,0.,ds)*hh*hh*sin(3.14159*ph)*up;
  }
 }
 return c*smoothstep(-.003,.004,d.y);
}
vec3 skyRadiance(vec3 d){
 float h=max(d.y,0.);
 vec3 c=skyGradient(d,skyHorizon,skyTop,.45)+celestialRadiance(d);
 if(weatherSky.x>.5){float mu=max(dot(d,skySun),0.),pin=skyDisc.x>0.?0.:1.;return weatherSkyRadiance(d,c+skyCloud*weatherSun*pin*(pow(mu,900.)*2.+pow(mu,12.)*skyWarmth*.35));}
 vec2 p=d.xz/max(.12,d.y+.18)*2.;
 float field=fbm(p)+.12*noise(p*8.1);
 float cloud=smoothstep(.48,.69,field)*smoothstep(0.,.1,d.y);
 vec3 cloudColor=mix(vec3(.23,.30,.38),skyCloud,smoothstep(.48,.78,field));
 c=mix(c,cloudColor,cloud);
 float alignment=max(dot(d,skySun),0.);
 float sun=pow(alignment,900.);
 // A preset with its own disc replaces the pin-point sun and its halo.
 float pin=skyDisc.x>0.?0.:1.;
 return c+(sun*2.*pin+pow(alignment,12.)*skyWarmth*.35*pin)*skyCloud;
}
`;
/** `webSky`: water model E's sky (web-ocean-sky.ts), compiled in while the material defines EO_SKY
 * (setWebOceanSky) and drawn while it runs. */
export function createSky(lighting:ReturnType<typeof createLightingUniforms>,experiment?:ClearwaterUniforms,webSky?:WebOceanSkyUniforms){
 return new THREE.Mesh(new THREE.SphereGeometry(900,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{...lighting,cwSkyEnabled:experiment?.cwEnabled??{value:0},...webSky},
 vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 dir;uniform float cwSkyEnabled;${noise}${clearwaterSkyGLSL}
 #ifdef EO_SKY
 ${webOceanSkyGLSL}
 uniform float eoSkyOn;
 #endif
 void main(){vec3 d=normalize(dir);vec3 c=cwSkyEnabled>.5?cwSkyRadiance(d):skyRadiance(d);
 #ifdef EO_SKY
 if(eoSkyOn>.5)c=eoSkyDome(d);
 #endif
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }` }));
}
/** Compiles water model E's sky into the sky dome's material, or takes it out. */
export function setWebOceanSky(sky:THREE.Mesh,on:boolean){
 const material=sky.material as THREE.ShaderMaterial;
 if(('EO_SKY' in material.defines)===on)return;
 if(on)material.defines.EO_SKY='';else delete material.defines.EO_SKY;
 material.needsUpdate=true;
}
/** `nagi`: water model D's open ocean (nagi-ocean-shader.ts), compiled in while
 * D is chosen; the material with `distant` is the flat sea, which also carries
 * its long swell and drops the distant-ocean trial meanwhile (texture units).
 * Its `web`: water model E's (web-ocean-shader.ts), the same way while E is. */
export type OpenWaterModels={uniforms:NagiOceanUniforms;programs:NagiPrograms;web?:{uniforms:WebOceanUniforms;programs:NagiPrograms}};
// The see-through in 'screen' mode (screen-refraction.ts): three's transmission is off (material.transmission 0, so it
// draws no second scene), and the shader keeps its transmission code, refracting the copy of the frame instead.
const SCREEN_TRANSMISSION=`#ifdef CW_SCREEN_TRANSMISSION
#ifndef USE_TRANSMISSION
#define USE_TRANSMISSION
#endif
#endif
`;
const SCREEN_TRANSMISSION_SAMPLER=`#ifdef CW_SCREEN_TRANSMISSION
uniform sampler2D cwSceneColor;uniform vec2 cwSceneColorSize;
#define CW_SEE_MAP cwSceneColor
#define CW_SEE_SIZE cwSceneColorSize
#else
#define CW_SEE_MAP transmissionSamplerMap
#define CW_SEE_SIZE transmissionSamplerSize
#endif
`;
// Depth-checked (screen-refraction.ts: the copy's alpha is what it shows' distance along the view, m). A refracted ray
// that came out on something standing nearer than this water (the rider before the face, a board) isn't what the
// water shows through: it fades to what is behind this very pixel instead. Alpha back to 1 for three's sums.
const SEE_THROUGH_DEPTH_CHECK=`transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
		#ifdef CW_SCREEN_TRANSMISSION
		float cwFront = smoothstep( .1, .5, vViewPosition.z - transmittedLight.a );
		if ( cwFront > 0.0 ) transmittedLight = mix( transmittedLight, getTransmissionSample( gl_FragCoord.xy / CW_SEE_SIZE, roughness, ior ), cwFront );
		transmittedLight.a = 1.0;
		#endif`;
export type SeeThroughMode='three'|'screen';
/** Sets how much the water shows through (0-1) and how it's drawn: 'three', three.js's transmission pass, or
 * 'screen', refraction from the frame drawn so far (screen-refraction.ts; its meshes need WATER_RENDER_ORDER). */
export function setWaterSeeThrough(material:THREE.MeshPhysicalMaterial,amount:number,mode:SeeThroughMode){
 const screen=mode==='screen'&&amount>0,data=material.userData as {seeThrough?:number;screenSeeThrough?:boolean};
 data.seeThrough=amount;
 if(!!data.screenSeeThrough!==screen){
  data.screenSeeThrough=screen;
  if(screen)material.defines={...material.defines,CW_SCREEN_TRANSMISSION:''};else if(material.defines)delete material.defines.CW_SCREEN_TRANSMISSION;
  material.needsUpdate=true;
 }
 const transmission=screen?0:amount;
 if(material.transmission!==transmission){if((material.transmission>0)!==(transmission>0))material.needsUpdate=true;material.transmission=transmission;}
}
export function createWater(lighting:ReturnType<typeof createLightingUniforms>,experiment?:ClearwaterUniforms,distant?:OpenOceanUniforms,nagi?:OpenWaterModels){
 const clock={value:0};
 const reef=createReefUniforms();
 const surfaceStyle={value:1};
 const waveClarity={value:.8};
 const surfaceWind={value:new THREE.Vector2()}; // World-space metres/second; visual only.
 const lipState={value:new THREE.Vector2()}; // peel position, breaking activation
 // (Sections down the line, line-sections.ts: the metres early each column breaks come per vertex, surfaceLead, the
 // wave's own lead from its sheet's columns. A uniform fit of up to three shoals ran up to 24 m ahead of the wave at
 // Skeleton Bay, so a section's whitewater tore white patches across a face that hadn't broken yet, from a straight
 // line, and missed a fourth and fifth section. The user, Oct 2026: "this annoying white foam that appears sometimes on
 // the lip ... it appears starting from a straight line ... and then disappears also". Surfaces without it: none.)
 // Waimea's Super Wedge speed pad (super-wedge.ts): its box (wave-local x from, to; u from, to), and (shown 0-1,
 // seconds since it was ridden over or -1). Off unless the game sets it.
 const superWedgePad={value:new THREE.Vector4()},superWedgeFx={value:new THREE.Vector2(0,-1)};
 // A shorebreak draining over sand (Waimea's, break-pacing.ts): from wave-local x .x on (ramping in over .y m), how much (.z).
 const shoreSand={value:new THREE.Vector4(0,30,0,0)};
 const barrelBounds={value:new THREE.Vector3(...barrelOpticsBounds(defaults))};
 // 1 while the camera rides inside the tube: the curl's back faces are never
 // seen from in there, but past the lip fold they drew a straight-edged slab.
 const tubeView={value:0};
 const material=new THREE.MeshPhysicalMaterial({color:0x147b89,roughness:.15,ior:1.333,side:THREE.DoubleSide,envMapIntensity:1.1,thickness:.35,attenuationColor:0x83c8db,attenuationDistance:3});
 // The transmission uniforms are the material's own objects: three fills them while its transmission is on, and in
 // 'screen' mode (where three's is off) onBeforeRender fills them from the material.
 const seeThrough={transmission:{value:0},thickness:{value:0},attenuationDistance:{value:0},attenuationColor:{value:new THREE.Color()}};
 material.onBeforeRender=()=>{
  if(!(material.userData as {screenSeeThrough?:boolean}).screenSeeThrough)return;
  seeThrough.transmission.value=(material.userData as {seeThrough?:number}).seeThrough??0;seeThrough.thickness.value=material.thickness;
  seeThrough.attenuationDistance.value=material.attenuationDistance;seeThrough.attenuationColor.value.copy(material.attenuationColor);
 };
 material.onBeforeCompile=shader=>{
  // Every open-sea model's uniforms, whichever is compiled: three keeps the uniforms of the program it built last
  // and reuses them when a switch picks one it built before, so a sampler missing from them (switching from E or D
  // back to C: the distant-ocean trial's) fell to unit 0, onto a texture of another type (GL_INVALID_OPERATION).
  if(experiment&&distant)Object.assign(shader.uniforms,distant);
  if(experiment&&nagi){Object.assign(shader.uniforms,nagi.uniforms);if(nagi.web)Object.assign(shader.uniforms,nagi.web.uniforms);}
  Object.assign(shader.uniforms,seeThrough,sceneColor);
  shader.uniforms.waveTime=clock;
  shader.uniforms.surfaceStyle=surfaceStyle;
  shader.uniforms.waveClarity=waveClarity;
  shader.uniforms.surfaceWind=surfaceWind;
  shader.uniforms.lipState=lipState;
  shader.uniforms.superWedgePad=superWedgePad;shader.uniforms.superWedgeFx=superWedgeFx;shader.uniforms.shoreSand=shoreSand;
  shader.uniforms.barrelBounds=barrelBounds;shader.uniforms.tubeView=tubeView;
  Object.assign(shader.uniforms,lighting,reef);
  // (The sand the breaks stir up, Snapper's khaki, Skeleton Bay's mud, Waimea's gold, takes the time of day's light: at
  // sunset and by night it no longer kept its midday colour.)
  shader.uniforms.waterLight=effectLight;
  shader.uniforms.uwOn=underwaterUniforms.uwOn;shader.uniforms.uwColor=underwaterUniforms.uwColor;
  if(distant){
   // The sea, from under the water: none of it over the wave's body (underwater.ts UNDER_WAVE).
   shader.uniforms.uwWave=underwaterUniforms.uwWave;shader.uniforms.uwWaveSpan=underwaterUniforms.uwWaveSpan;
   shader.fragmentShader=UNDER_WAVE_GLSL+shader.fragmentShader.replace('void main() {','void main() {\n if(uwOn>.5&&uwOverWave(waterWorld))discard;');
  }
  shader.vertexShader=SCREEN_TRANSMISSION+'attribute float foamWeight;attribute vec3 surfaceFlow;attribute float surfaceLead;varying vec3 vFlow; varying float vFoam; varying float vLead; varying vec3 waterWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFlow=surfaceFlow;vFoam=foamWeight;vLead=surfaceLead;waterWorld=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader=cloudShadowGLSL+SCREEN_TRANSMISSION+SCREEN_TRANSMISSION_SAMPLER+(experiment?'':'const float cwEnabled=0.;\n')+'uniform vec4 shoreSand;varying float vLead;\nuniform vec3 waterLight;\nuniform float realSea;uniform float tubeView;uniform vec4 superWedgePad;uniform vec2 superWedgeFx;uniform float waveTime,surfaceStyle,waveClarity;uniform vec2 lipState,surfaceWind;uniform vec3 foamTint,barrelBounds;varying vec3 vFlow;varying float vFoam;varying vec3 waterWorld;\n'+noise+foamRadianceGLSL+UNDERSIDE_GLSL+barrelOpticsGLSL+reefOpticsDeclarations+shader.fragmentShader;
  // Refraction that runs off the frame mirrors back at its edge: clamped, it smeared into streaks below
  // a strongly curved, see-through lip.
  shader.fragmentShader=shader.fragmentShader.replace('#include <transmission_pars_fragment>',THREE.ShaderChunk.transmission_pars_fragment.replace('transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );',SEE_THROUGH_DEPTH_CHECK).replace('log2( transmissionSamplerSize.x )','log2( CW_SEE_SIZE.x )').replace('textureBicubic( transmissionSamplerMap,','textureBicubic( CW_SEE_MAP,').replaceAll('refractionCoords /= 2.0;','refractionCoords /= 2.0;\n\t\trefractionCoords = 1.0 - abs( 1.0 - abs( refractionCoords ) );'));
  // (Not three's lighting, its shadows or its environment light: the water's own light (opaque_fragment below) replaces
  // all of it, so working it out was only cost.)
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',"// (three's lighting: the water draws its own light, opaque_fragment below)").replace('#include <lights_fragment_maps>','').replace('#include <lights_fragment_end>','').replace('#include <aomap_fragment>','');
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   // The direct sun through the clouds here (cloud-shadow.ts): every sunlit term below takes weatherSun*cloudSun.
   float cloudSun=cloudShadowWater(waterWorld);
   if(tubeView>.5&&!gl_FrontFacing)discard;
   // The wave pool: no water beyond its walls (the farmland and deck are around it).
   if(reefBottom.y>.5&&wavePoolOutside((reefPoolInverse*vec4(waterWorld,1.)).xz)>0.)discard;
   celestialReflection=1.; // every sky lookup below is a reflection
   // Include height so foam has round cells on a vertical wall, not streaks.
   // (Worked out only where something reads them. Water models C to E draw their own foam and cells (realSea), and only
   // the original ripples (no Clearwater) read the flow; the ribbons, threads and lace below show only through the art
   // styles' own foam (art), the original water's glints and a crumbling crest. Skipped otherwise: every result is the
   // same, but these noises were a good share of the water's work for each pixel.)
   vec2 flow=vec2(0.);float cells=.5;
   if(realSea<.5||cwEnabled<.5){
    flow=vec2(waterWorld.x,waterWorld.y+waterWorld.z*.35)*2.3+vec2(waveTime*.32,waveTime*1.4);
    flow+=vec2(sin(flow.y*.6-waveTime*1.8),cos(flow.x*.7+waveTime*1.3))*.5;
    cells=fbm(flow);
   }
   // Break up only the feathered boundary; never punch dark holes in the
   // fully aerated landing edge beneath the airborne foam.
   float coverage=clamp(vFoam,0.,1.);
   vec2 barrelZones=barrelOptics(lipState.x-vFlow.x+vLead,vFlow.y,barrelBounds)*lipState.y*vFlow.z;
   if(surfaceStyle>2.5){
    // Leave a fine aerated free edge, not a white coat over the viewing window.
    coverage*=1.-barrelZones.x*.92;
    coverage=max(coverage,barrelZones.y);
   }
   float feather=cells-.5;
   float foam=smoothstep(.05,.9,coverage+feather*2.*coverage*(1.-coverage));
   // Material-space coordinates wrap through the folded lip; the pattern
   // stays attached while the wave travels and mirrors with its geometry.
   float arcade=step(1.5,surfaceStyle);
   float art=clamp(surfaceStyle,0.,1.)*vFlow.z*smoothstep(0.,.08,vFlow.y)*(1.-smoothstep(.88,1.,vFlow.y));
   float warp=0.,islands=0.,threads=0.;
   if(art!=0.||cwEnabled<.5||reefCrumble>0.){
    vec2 sheet=vec2(vFlow.x*.65,vFlow.y*18.+waveTime*.85);
    warp=noise(sheet*vec2(.3,.22));
    vec2 ribbons=sheet*vec2(3.8,.6)+vec2(warp*1.8,0.);
    float strand=noise(ribbons);
    islands=noise(sheet*vec2(.42,.65)+vec2(9.,waveTime*.12));
    threads=smoothstep(.56,.78,strand)*smoothstep(.36,.65,islands);
   }
   if(art!=0.){
    // No invented foam on untouched water. Only break up existing aeration;
    // retain solid whitewater coverage at the fully broken end.
    float froth=smoothstep(.08,.85,coverage)*( .32+.68*threads );
    froth=mix(froth,1.,smoothstep(.72,.98,coverage));
    foam=mix(foam,froth,art);
   }
   // LV-inspired attached aeration: the cap is physically narrow although
   // it occupies a full parameter segment. Ragged fingers trail onto both
   // sides of the sheet, never across the untouched incoming shoulder.
   // Only the curl's own lip: with a section's lead (vLead) a whole section down the line lit up at once as it
   // pitched, its thrown lip covered in lace blotches from a straight edge where the section starts (the user's
   // "annoying white foam" on the lip that came and went, Oct 2026). A section's lip whitens as it lands (its billows).
   float lipActive=smoothstep(-9.,0.,lipState.x-vFlow.x)*lipState.y;
   float attached=0.;
   if(art!=0.){
    float edgeDistance=max(max(3./7.-vFlow.y,vFlow.y-4./7.),0.);
    float edgeNoise=noise(vec2(vFlow.x*2.2,waveTime*.7));
    float fringeWidth=mix(.008,.035,edgeNoise);
    float fringe=(1.-smoothstep(.001,fringeWidth,edgeDistance));
    float lace=smoothstep(.35,.69,noise(vec2(vFlow.x*5.2+warp,vFlow.y*95.-waveTime*1.3)));
    float paleRim=1.-smoothstep(0.,.004,edgeDistance);
    attached=lipActive*max(paleRim*.68,fringe*lace*.92);
    foam=max(foam,art*attached);
   }
   if(realSea>.5){
    // Whitewater as broad sheets of bubbles (after Kelingking's swash foam): solid where it is
    // thick and fresh, torn into patches with ragged edges as it thins. The pattern rides on the
    // wave's own coordinates and averages out with the pixel's footprint, so far away it is a
    // smooth white sheet, never speckle.
    vec2 rsQ=(vFlow.z>.5?vec2(vFlow.x,vFlow.y*60.):waterWorld.xz)+vec2(waveTime*.06,-waveTime*.04);
    float rsPx=length(fwidth(waterWorld));
    // (The broad and fine patterns only tear foam that is there: with no aeration here or at the next pixels, whose
    // patterns the softening below reads, rsFoam is 0 whatever they are. Nov 10 2026: skipped there, ~10% of the frame.)
    // (The billows too, off the wave: they only shade foam, and the open sea's only foam is its aeration; the
    // original ripples' shore wash reads them as well.)
    float rsBig=.5,rsMid=.5,rsFine=.5;
    #ifdef CW_NO_SKIPS
    const bool rsAll=true;
    #else
    const bool rsAll=false;
    #endif
    bool rsAerated=coverage>0.||fwidth(coverage)>0.;
    if(rsAll||rsAerated||vFlow.z>0.||cwEnabled<.5)rsMid=fbm(rsQ*.5+7.3);
    if(rsAll||rsAerated){rsBig=fbm(rsQ*.12);rsFine=noise(rsQ*2.4+3.1);}
    float rsBody=rsBig*.6+mix(.5,rsMid,1.-smoothstep(.3,1.5,rsPx))*.3+mix(.5,rsFine,1.-smoothstep(.05,.25,rsPx))*.1;
    // V4 · LV curtain (water-v5.ts reefLipStreaks; the user, Oct 2026, of Louis Vuitton's SS27 wave: "the barrel lip
    // now looks too clear and perfect"): a barrel's thrown curtain is white water falling down it. Fine strands, a few
    // centimetres to a hand across, over broad lighter and heavier bands, thicker and whiter the further it has
    // fallen, glassy blue between; flecked with droplets that stream down faster than the strands; a ragged foam line
    // along its lip line; and where the whitewater behind it thins it frays into the strands, never torn white
    // patches. Far off, where a pixel spans several strands, they average into a sheen. (0 everywhere else.)
    // (Down the face too: once the lip lands, the whitewater's face is the low part of the sheet, from 1/7; not the
    // flats in front of it, where its threads lay down as long streaks.)
    float rsLip=reefLipStreaks*vFlow.z*lipState.y*smoothstep(.12,.15,vFlow.y)*(1.-smoothstep(.73,.8,vFlow.y))
     *smoothstep(-16.,-6.,lipState.x-vFlow.x+vLead);
    float rsSoft=clamp(fwidth(rsBody)*1.5,.03,.14);
    // (Only where there is foam: seen at a grazing angle up a steep face the pattern races across each pixel, its
    // softening hit .14, and the pattern's peaks crossed the threshold with no foam at all, tearing white patches
    // into untouched water. The user, Oct 2026: "this annoying white foam that appears sometimes on the lip ... it
    // appears starting from a straight line ... and then disappears also".)
    float rsFoam=smoothstep(1.-coverage-rsSoft,1.-coverage+rsSoft,rsBody*.9+.06)*smoothstep(0.,max(rsSoft,.04),coverage);
    rsFoam=max(rsFoam,smoothstep(.8,.97,coverage)); // fully broken water: solid white
    float uPerMetre=fwidth(vFlow.y)/max(1e-4,rsPx); // (outside the branch below: derivatives need every pixel)
    if(rsLip>0.){
     // Falling (the user's LV clip, in motion: blue water with white streaming down it in columns, the white flickering
     // and breaking up as it goes): the threads at about 6 m/s, their dashes at 8, the droplets at 9-10, as water
     // does a few metres down a fall. On the outer face it falls from the crest (u 5/7) to the lip line (about 4/7
     // seen from the beach): fallen, 0 at the top, 1 at the lip line.
     // (Its streaks fall at a slant, down toward the curl, as in the user's frame: x leans with the fall.)
     float y=waterWorld.y,t=waveTime,x0=mod(vFlow.x,256.),x=x0+.3*y;
     float lv;
     if(surfaceStyle>2.5){
      // V5 · Wind & light at the heavy reefs (water-v5.ts V5_CURTAIN; the user's photos, Oct 2026, side by side with
      // ours, "doesnt look right yet"): a deep blue lip glittering all over with fine white drops, crowding toward its
      // top, where it froths white in torn lace as the wind tears the spray off it (crest-mist.ts LIP_VEIL), and
      // fraying into froth along its lip line; never a clean white line or hanging white teeth. Drops a few
      // centimetres across, one to a 15 cm cell or none, falling down the sheet; far off, where a pixel spans many,
      // they average into a sheen.
      float behind=lipState.x-vFlow.x+vLead,streaming=1.-smoothstep(barrelBounds.x+8.,barrelBounds.x+22.,behind);
      float landed=smoothstep(barrelBounds.x,barrelBounds.x+3.,behind),crestward=smoothstep(.58,.72,vFlow.y);
      // (The lip line's froth: its width in metres through the sheet's own u per metre, as V4's line; ragged.)
      float fray=lvNoise(vec2(x0*1.1,t*.6)),edgeM=abs(vFlow.y-.56)/max(uPerMetre,1e-4);
      float edge=(1.-landed)*smoothstep(-6.,0.,behind)*(1.-smoothstep(.1,.25+.7*fray,edgeM));
      float gusts=.45+.55*smoothstep(.25,.7,lvNoise(vec2(x0*.17,t*.35)));
      // (On the lip, not the face under it: the user found glitter on the face too busy.)
      float dens=clamp((.06+.4*crestward*gusts)*smoothstep(.5,.6,vFlow.y)+.45*edge,0.,.8);
      vec2 dp=vec2(x0*6.5,vFlow.y*390.+mod(t,256.)*6.);
      vec2 dc=floor(dp),df=fract(dp)-.5-.6*(vec2(lvHash(dc),lvHash(dc+17.3))-.5);
      float drop=step(1.-dens,lvHash(dc+41.7))*(1.-smoothstep(.1,.28,length(df)));
      float glitter=mix(dens*.35,drop,1.-smoothstep(.04,.12,rsPx));
      // Froth: torn lace along the crest's top and the lip line, breaking up and re-forming.
      float lace=smoothstep(.42,.72,.6*lvNoise(vec2(x0*2.6,y*3.+t*1.4))+.4*lvNoise(vec2(x0*7.,y*8.-t*2.)));
      // (The top third of the curtain as it pitches: torn lace thickening to froth over the crest, where the spray leaves.)
      float froth=max(smoothstep(.62,.74,vFlow.y)*gusts*mix(lace,1.,.25+.5*smoothstep(.69,.76,vFlow.y)),edge*lace);
      // (Not from inside the tube, reefCurtainFroth: seen through it from in there its froth and drops read as
      // cauliflower clumps, where the user's Teahupoʻo clip shows a clear curtain in fine mist, Nov 1 2026.)
      lv=mix(rsFoam,max(glitter,.95*froth)*reefCurtainFroth,streaming);
     }else{
     float fallen=1.-smoothstep(.57,.71,vFlow.y);
     float near=1.-smoothstep(.2,.6,rsPx*11.),finer=1.-smoothstep(.2,.6,rsPx*27.),speck=1.-smoothstep(.25,.7,rsPx*22.);
     float lane=x*11.+2.2*lvFalling(vec2(x*.9,y*.25),.15,t)+.8*lvNoise(vec2(x*2.3,y*.6));
     // Threads: thin bright lines of falling water (ridges of a noise stretched down the fall), a hand to a few
     // centimetres across, each breaking up along its length into dashes falling faster than it.
     float thread=pow(clamp(1.-abs(2.*lvFalling(vec2(lane,y*.3),6.*.3,t)-1.),0.,1.),3.);
     float hair=pow(clamp(1.-abs(2.*lvFalling(vec2(x*27.+.6*lvNoise(vec2(x*2.,y*.4)),y*.6+3.7),7.*.6,t)-1.),0.,1.),4.);
     float dashes=smoothstep(.25,.7,lvFalling(vec2(lane*.7+5.1,y*1.7),8.*1.7,t));
     float threads=mix(.3,max(thread*(.45+.55*dashes),.8*mix(.3,hair,finer)),near);
     // Columns of heavier and lighter falling water, clumps tumbling down them, droplets glittering: short streaks
     // of white at a slant, coarse enough to read from 10-20 m.
     float bands=lvFalling(vec2(x*.6+.8*lvNoise(vec2(x*.13,y*.05)),y*.05+1.3),3.*.05,t);
     float clumps=mix(.5,lvFalling(vec2(x*4.3,y*1.1+7.7),7.*1.1,t),near);
     vec2 sp=mat2(.97,.24,-.24,.97)*vec2(x*22.+2.*lvNoise(vec2(x*3.,y*1.5)),y*4.);
     float speckle=mix(.5,lvFalling(sp,9.*4.,t),speck);
     // How white it is: in motion it is blue water with white streaming down it in columns, the threads between them
     // faint, a little up top and more toward the lip line; and the whitewater the lip lands in, for its first
     // 15-20 m (then solid white). Columns and threads drawn as whiteness directly (a threshold over their sum turned
     // the whole curtain white), speckled, never a flat white plane or torn patches.
     float behind=lipState.x-vFlow.x+vLead;
     float streaming=1.-smoothstep(barrelBounds.x+8.,barrelBounds.x+22.,behind);
     float density=max(coverage*.85,barrelZones.x*(.15+.6*fallen));
     float columns=smoothstep(.42,.72,bands),strands=smoothstep(.3,.75,threads);
     // (White or clear, not grey: a middling foam reads as milky water. Threads alone between the columns; in them,
     // granular white water, speckled and clumped.)
     float granular=columns*smoothstep(.45,.7,.6*speckle+.4*clumps);
     lv=density*max(.85*strands,.95*granular);
     lv=mix(rsFoam,lv,streaming);
     // The whitewater along its falling lip line (the user, Oct 2026: "as the curtain throws the whitewater thickens
     // across the falling lip line edge"): thin where the lip pitches, thickening as it falls to its landing, mostly
     // up its outer face; ragged and frothy, streaming down.
     // (Measured in metres, through the sheet's own u per metre here: the lip's u stretches over metres of face as it
     // lands. Gone where it lands: there it is whitewater.)
     float thrown=smoothstep(-6.,barrelBounds.x,behind),landed=smoothstep(barrelBounds.x,barrelBounds.x+3.,behind);
     float width=mix(.3,1.4,thrown)*uPerMetre*(.65+.7*lvFalling(vec2(x*1.3,.5),1.,t))*(.85+.3*lvFalling(vec2(x*7.,y*1.2),6.*1.2,t));
     float off=vFlow.y-.56;
     float lipLine=(1.-landed)*(1.-smoothstep(width*.5,width,off>0.?off:-off*2.2));
     lv=max(lv,barrelZones.x*lipLine*(.88+.12*smoothstep(.3,.7,speckle)));
     }
     rsFoam=mix(rsFoam,clamp(lv,0.,1.),rsLip);
    }
    // V4's inner wall (the user, Oct 2026: "add the inner wall scales"; then "they fall down the face with gravity
    // like effect and occurance rate increases toward the bottom of the wave face leaving the top 25% nearly ripple
    // free"): the face under the curtain and on ahead of it carries water sheeting down in scales, each a crescent
    // with a bright foot and faint arms trailing up the wall. They fall from rest at the face's top (reefFaceTop),
    // gathering speed as water does (v = sqrt(2 g s) after s m), in rows evenly spaced in time, so they spread and
    // stretch as they fall; none in the top 30%, crowding toward the bottom; gone where the lip lands
    // (whitewater). Far off, where a pixel spans a scale, they average into a faint sheen.
    // (The face only: u from 1/7, where the flats in front of it end.)
    // (Not on V5's water at the heavy reefs, water-v5.ts V5_CURTAIN: its own wind ripples texture the face.)
    float rsWall=reefLipStreaks*(1.-step(2.5,surfaceStyle))*vFlow.z*lipState.y*smoothstep(.145,.16,vFlow.y)*(1.-smoothstep(.27,.31,vFlow.y));
    if(rsWall>0.){
     float wallBehind=lipState.x-vFlow.x+vLead;
     rsWall*=smoothstep(-60.,-35.,wallBehind)*(1.-smoothstep(barrelBounds.x-1.,barrelBounds.x+1.,wallBehind));
     float fell=max(0.,reefFaceTop-waterWorld.y),down=clamp(fell/reefFaceTop,0.,1.);
     // (Fewer under the lip: the barrel's inside is sheltered from the wind that ripples the open face. The user, Oct
     // 2026: "less prevalent ripples inside the barrel lip curved section".)
     float sheltered=smoothstep(-5.,2.,wallBehind);
     // (None at all in the face's top 30%: the user, Oct 2026, "none present for the top 25-30% of the wave face".)
     float fill=pow(smoothstep(.3,.95,down),1.1)*mix(1.,.18,sheltered);
     // Fall time from the top (s), the water already moving a little as it leaves it, its speed levelling off at about
     // 6 m/s down the sheet (1.8 m down); 14 rows a second, scales about 70 cm apart across: rows ~30 cm apart a
     // quarter of the way down, ~40 cm by the bottom.
     float fallen=fell+.15,fallTime=fallen<1.8?sqrt(2.*fallen/9.81):.6058+(fallen-1.8)/5.943;
     vec2 wp=vec2(mod(vFlow.x,256.)/.4,(waveTime-fallTime)*22.);
     // (Warped off its grid: rows that wander and bunch, as the water does; each stretch of the wall on its own beat,
     // never one row straight across it.)
     wp.y+=3.*lvNoise(vec2(wp.x*.13,.5))+1.5*lvNoise(vec2(wp.x*.41,3.5));
     wp+=vec2(.9*lvNoise(wp*vec2(.21,.17)+3.1)-.45,.7*lvNoise(wp*vec2(.17,.23)+8.7)-.35);
     float resolved=1.-smoothstep(.07,.18,rsPx);
     float sheet=.035*fill*smoothstep(.6,.88,lvFalling(vec2(mod(vFlow.x,256.)*7.,fallTime*3.),3.,waveTime));
     // (Fine grain between: droplets glinting on the falling sheet.)
     float grain=smoothstep(.8,.97,lvFalling(vec2(mod(vFlow.x,256.)*30.,fallTime*40.),40.,waveTime))*(1.-smoothstep(.01,.03,rsPx));
     // (Subtle, as the clip's: measured against its wall, a fine soft texture rather than marks on it.)
     float scales=mix(fill*.028,max(.145*lvScales(wp,fill),max(.8*sheet,.09*grain*fill)),resolved);
     rsFoam=max(rsFoam,rsWall*scales*mix(.7,1.,down));
    }
    foam=max(rsFoam,art*attached*(surfaceStyle>2.5?1.-rsLip:1.)); // (V5's heavy-reef curtain frays its own lip line)
    cells=mix(.5,rsMid,1.-smoothstep(.3,1.5,rsPx)); // billows shade the foam, they do not hole it
   }
   if(reefCrumble>0.){
    // A crumbling crest (reefCrumble, wave.ts RAGGED_LIP: Beran's, the user's clips): along its top ahead of the
    // curl, until the lip throws, it breaks up into white lace, in torn pieces that keep breaking up and re-forming,
    // ragged along both sides. (Not on the thrown lip: whitening its front read soft; it stays blue water.)
    float behind=lipState.x-vFlow.x+vLead;
    float pitching=reefCrumble*vFlow.z*lipState.y*smoothstep(-40.,-22.,behind)*(1.-smoothstep(-12.,-6.,behind));
    if(pitching>0.){
     float crumbleWidth=mix(.004,.03,noise(vec2(vFlow.x*1.7,waveTime*.8)));
     float off=max(max(.46-vFlow.y,vFlow.y-.55),0.);
     float lace=.6*smoothstep(.32,.6,noise(vec2(vFlow.x*4.3+warp*1.5,vFlow.y*120.-waveTime*1.7)))
      +.4*smoothstep(.42,.68,noise(vec2(vFlow.x*9.7-warp,vFlow.y*240.+waveTime*2.3)));
     float pieces=smoothstep(.22,.5,noise(vec2(vFlow.x*.8+3.,waveTime*.45)));
     foam=max(foam,pitching*(1.-smoothstep(0.,crumbleWidth,off))*mix(lace,1.,.35*pieces)*(.55+.45*pieces));
    }
   }
   if(surfaceStyle>2.5){
    // (V5's clear viewing window, unless a heavy reef's curtain streams down it: water-v5.ts V5_CURTAIN.)
    foam*=1.-barrelZones.x*.92*(1.-step(.001,reefLipStreaks));
    foam=max(foam,barrelZones.y*(.92+.08*cells));
   }
   vec3 depthColor=mix(vec3(.015,.15,.20),vec3(.025,.40,.40),smoothstep(0.,5.,waterWorld.y));
   diffuseColor.rgb=mix(depthColor,vec3(.83,.91,.87),foam);
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nroughnessFactor=mix(surfaceStyle>2.5?mix(.13,.045,barrelZones.x):.13,.88,foam);`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec2 q=mix(waterWorld.xz*.8+vec2(waveTime*.08,-waveTime*.11),flow*.65,foam);
   float rippleNoise=fbm(q);vec2 grad=vec2(fbm(q+vec2(.06,0.))-rippleNoise,fbm(q+vec2(0.,.06))-rippleNoise);
   if(realSea>.5)grad*=mix(.45,1.,foam); // calmer mirror between the wavelets (no liquid-metal blobs)
   if(surfaceStyle>2.5){
    float windStrength=clamp(length(surfaceWind)/5.144,0.,1.5);
    vec2 windDir=length(surfaceWind)>.01?normalize(surfaceWind):vec2(.8,.6);
    vec2 across=vec2(-windDir.y,windDir.x);
    vec2 plane=vec2(waterWorld.x,waterWorld.z+waterWorld.y*.65);
    vec2 rippleUV=vec2(dot(plane,windDir),dot(plane,across));
    rippleUV.x-=waveTime*(.24+windStrength*.42);
    float bend=fbm(rippleUV*.38+7.);
    float phase=rippleUV.x*12.+bend*5.;
    float detail=1.-smoothstep(.3,1.5,fwidth(phase));
    float slope=cos(phase)*detail+cos(phase*.57+rippleUV.y*1.6)*.45;
    vec2 ripple=windDir*slope*(.012+.045*windStrength);
    ripple+=across*(noise(rippleUV*3.1)-.5)*.055;
    grad=mix(ripple,grad*1.5,foam);
    // J-Bay's wave face needs fine surface motion, not strongly corrugated
    // reflection bands. Keep the flat sea and aerated whitewater untouched.
    if(reefShape.x>.5&&reefBottom.x>.5&&reefBottom.x<1.5&&reefBottom.y<.5){
     float rockFace=smoothstep(.12,.9,waterWorld.y)*vFlow.z*(1.-foam);
     grad*=mix(1.,.35,rockFace);
    }
    normal=normalize(normal+mat3(viewMatrix)*vec3(grad.x,0.,grad.y));
   }else{
    normal=normalize(normal+mat3(viewMatrix)*vec3(grad.x,0.,grad.y)*mix(1.1,2.2,foam)*mix(1.,.7,art*(1.-foam)));
   }`)
  .replace('#include <transmission_fragment>',`
   #ifdef USE_TRANSMISSION
   // Both the rising face and seaward back thin toward the crest. Keeping
   // the floor out of this window prevents a transparent ocean/reef sheet.
   float waveWindow=smoothstep(.15,.285,vFlow.y)*(1.-smoothstep(.72,.86,vFlow.y))*vFlow.z;
   waveWindow*=smoothstep(.2,1.4,waterWorld.y)*(1.-foam);
   // Shore lies along +Z for both left- and right-hand breaks. Preserve the
   // offshore view through the back; restore 85% of face definition from shore.
   // Use view direction, not gl_FrontFacing: the curling lip reverses normals.
   float beachView=smoothstep(-.18,.18,normalize(cameraPosition-waterWorld).z);
   // A barrel's falling curtain (the clear sheet between the pitch and its landing) stays see-through
   // from the shore side too: the rider inside shows through it, about half, bent by its curve and
   // tinted by the water, until the camera moves into the tube.
   float lipCurtain=clamp(barrelZones.x,0.,1.)*(1.-foam);
   waveWindow*=mix(1.,.15,beachView*(1.-lipCurtain));
   // (V5's heavy-reef curtain, water-v5.ts V5_CURTAIN, deeper blue: the user's photos.)
   waveWindow=mix(waveWindow,min(waveWindow,surfaceStyle>2.5&&reefLipStreaks>0.?.5:.78),lipCurtain);
   material.diffuseContribution=mix(material.diffuseContribution,vec3(.76,.94,.96),waveWindow);
   roughnessFactor=mix(roughnessFactor,.045,waveWindow);
   material.roughness=mix(material.roughness,mix(.045,.07,lipCurtain),waveWindow);
   #endif
   ${THREE.ShaderChunk.transmission_fragment.replace('material.thickness = thickness;','material.thickness = thickness*(1.+lipCurtain*3.5); // (a curved sheet a metre or two through bends what is behind it)').replace('material.attenuationDistance = attenuationDistance;','material.attenuationDistance = attenuationDistance*(1.+lipCurtain*1.6); // (and the rider stays readable through it)')}
  `)
  .replace('#include <opaque_fragment>',`
   vec3 worldNormal=transformNormalByInverseViewMatrix(normal,viewMatrix);
   vec3 toEye=normalize(cameraPosition-waterWorld);
   float facing=clamp(dot(worldNormal,toEye),0.,1.);
   float fresnel=.02+.98*pow(1.-facing,5.);
   vec3 reflected=skyRadiance(reflect(-toEye,worldNormal));
   // Broaden the reflected sky on J-Bay/Snapper faces. Hard cloud contours
   // stretch into conspicuous horizontal bands over the rising water.
   float coastFace=(reefShape.x>.5&&reefBottom.x<1.5&&reefBottom.y<.5)
    ?smoothstep(.12,.9,waterWorld.y)*vFlow.z:0.;
   reflected=mix(reflected,skyAmbient(.52),coastFace*.70);
   vec3 waterBody=mix(vec3(.004,.022,.037),vec3(.008,.105,.13),smoothstep(0.,5.,waterWorld.y));
   vec3 opticalWater=mix(waterBody,reflected,fresnel);
   // Broad blue masses with sparse moving glints, rather than uniform silver
   // noise. These are water highlights, not a white foam coat on the face.
   vec3 quietReflection=mix(reflected,skyAmbient(.55),.88);
   vec3 blueBody=mix(vec3(.004,.027,.052),vec3(.012,.115,.18),smoothstep(0.,5.,waterWorld.y));
   vec3 artWater=mix(blueBody,quietReflection,fresnel*.8);
   float face=smoothstep(.10,.17,vFlow.y)*(1.-smoothstep(.48,.60,vFlow.y));
   artWater+=vec3(.035,.09,.10)*threads*face*(1.-fresnel);
   // Fine streaming highlights separated by quiet blue water. These are
   // optical striations, not foam painted onto an unbroken face.
   float fineFlow=noise(vec2(vFlow.x*16.+warp*3.,vFlow.y*32.-waveTime*1.4));
   float fineLines=smoothstep(.65,.83,fineFlow)*smoothstep(.38,.66,islands);
   artWater+=vec3(.035,.065,.085)*fineLines*face;
   opticalWater=mix(opticalWater,artWater,art);
   // V3: saturated depth, a luminous thin crest and sparse streaming glints.
   // A separate branch keeps both comparison treatments numerically intact.
   float crestHeight=smoothstep(.6,5.,waterWorld.y);
   vec3 arcadeBody=mix(vec3(.012,.10,.235),vec3(.035,.39,.44),crestHeight);
   vec3 arcadeReflection=mix(reflected,skyAmbient(.45),.65);
   vec3 arcadeWater=mix(arcadeBody,arcadeReflection,fresnel*.65);
   float glint=pow(max(dot(reflect(-skySun,worldNormal),toEye),0.),96.);
   float streaming=smoothstep(.60,.84,fineFlow)*smoothstep(.42,.7,islands);
   arcadeWater+=vec3(.03,.06,.068)*streaming*face+skyCloud*glint*.55*(weatherSun*cloudSun);
   float thinCrest=smoothstep(.27,.34,vFlow.y)*(1.-smoothstep(.64,.73,vFlow.y));
   arcadeWater+=vec3(.025,.14,.13)*thinCrest*lipActive*(1.-fresnel);
   opticalWater=mix(opticalWater,arcadeWater,arcade);
   if(surfaceStyle>2.5){
    // V5 keeps the face clear: irregular optical depth, not painted ribbons.
    float depthPatch=fbm(vec2(waterWorld.x*.21,waterWorld.y*.36+waterWorld.z*.12)+waveTime*.025);
    vec3 deep=mix(vec3(.006,.055,.105),vec3(.018,.24,.25),crestHeight);
    deep*=.88+.24*depthPatch;
    vec3 naturalReflection=mix(reflected,skyAmbient(.55),.32);
    opticalWater=mix(deep,naturalReflection,fresnel*.85);
    opticalWater+=vec3(.025,.12,.09)*thinCrest*lipActive*(1.-fresnel);
    float sunGlitter=pow(max(dot(reflect(-skySun,worldNormal),toEye),0.),130.);
   opticalWater+=skyCloud*sunGlitter*mix(.7,.21,coastFace)*(weatherSun*cloudSun);
   }
   ${reefOpticsFragment}
   // J-Bay and Snapper's open-water reflections were reading silver under a
   // pale sky. Cool only these sandy/rocky coast breaks toward ocean blue;
   // the separate foam blend below keeps the breaking whitewater bright.
   float coastalBlue=(reefShape.x>.5&&reefBottom.x<1.5&&reefBottom.y<.5)?1.:0.;
   vec3 blueCoast=vec3(.008,.045,.18)+opticalWater*vec3(.12,.42,.78);
   opticalWater=mix(opticalWater,blueCoast,coastalBlue*.82);
   #ifdef USE_TRANSMISSION
   // Refracted silhouettes through the upper wall in every art style, including
   // V1. The thick base, flat sea, grazing reflections and aerated water remain.
   float through=waveWindow*mix(waveClarity,1.,lipCurtain)*(1.-fresnel*mix(1.,.6,lipCurtain))*transmission;
   // Green coastal water (reefCoastal, Lowers'): the light through its lip comes out sea green, not tropical cyan.
   vec3 seenThrough=transmitted.rgb*mix(vec3(1.),vec3(.5,.74,.58),reefCoastal);
   opticalWater=mix(opticalWater,seenThrough,through);
   #endif
   // Water model C keeps Clearwater's light transport (the seabed, caustics and clear water seen
   // through the surface: model B's). Only without it (no float render targets) does C fall back
   // to this simpler optics, which still lets the bed show through the shallows.
   if(realSea>.5&&cwEnabled<.5){
    // Open and inside water as in photographs (Kelingking's water optics): the bed seen through
    // the water, dimmed per channel by the path down and back (red goes in a few metres, blue
    // carries), the deep ocean's own reflectance (F bb/(a+bb): a dark navy) filling in with depth,
    // the sky mirrored by Fresnel and the sun's glitter. The wave's rising face keeps its colour.
    vec2 rsUV=reefUV(vec2(waterWorld.x*reefShape.z,waterWorld.z));
    vec4 rsBedT=texture2D(reefMap,clamp(rsUV,0.,1.));
    float rsIn=reefInside(rsUV)*reefShape.x;
    float rsDepth=max(.2,waterWorld.y-mix(-40.,rsBedT.a*56.-40.,rsIn));
    vec3 rsT=exp(-vec3(.304,.0645,.0485)*rsDepth*3.);
    // Sand under water reads grey-cyan, not yellow (Kelingking's sand albedo #8f9894); reef from the map.
    vec3 rsBedAlb=mix(vec3(.27,.31,.30),mix(vec3(.27,.31,.30),rsBedT.rgb,smoothstep(.35,.15,dot(rsBedT.rgb,vec3(.33)))),rsIn);
    vec3 rsE=(skyCloud*2.7*max(skySun.y,0.)*(weatherSun*cloudSun)+skyAmbient(.5)*1.3)/3.14159;
    vec3 rsBodyC=(rsBedAlb*rsT+vec3(.004,.021,.053)*(1.-rsT))*rsE;
    // The wave's face: the deep navy at its foot, turning teal-turquoise up the face as the wall
    // thins toward the lip and light comes through it (most with the sun behind it).
    float rsUp=smoothstep(.6,6.,waterWorld.y)*vFlow.z;
    float rsBack=.4+.6*max(dot(-toEye,skySun),0.);
    float rsThin=smoothstep(.27,.34,vFlow.y)*(1.-smoothstep(.64,.73,vFlow.y));
    vec3 rsFace=mix(vec3(.0045,.024,.06),vec3(.02,.15,.17)*rsBack,smoothstep(.15,1.,rsUp)*.8+rsThin*lipActive*.35)*rsE*3.;
    vec3 rsBody=mix(rsBodyC,rsFace,smoothstep(0.,.25,rsUp));
    vec3 rsR=reflect(-toEye,worldNormal);rsR.y=abs(rsR.y);
    vec3 rsSea=mix(rsBody,skyRadiance(rsR),fresnel);
    rsSea+=skyCloud*pow(max(dot(reflect(-skySun,worldNormal),toEye),0.),180.)*.5*(weatherSun*cloudSun);
    // Where the bed still shows (the shallows), keep the bed the base model draws; deep water goes navy.
    float rsSee=dot(rsT,vec3(.15,.55,.3))*(1.-smoothstep(.0,.25,rsUp));
    opticalWater=mix(rsSea,opticalWater,rsSee*.85);
    #ifdef USE_TRANSMISSION
    opticalWater=mix(opticalWater,seenThrough,through);
    #endif
   }
   // Skeleton Bay: optically thick suspended sand. Apply after either water
   // model and its clear-lip transmission, before the separate white foam.
   // Keep sky reflections and small sun glints; only the water body is muddy.
   if(reefSediment>.001){
    float sandCloud=fbm(waterWorld.xz*.075+vec2(waveTime*.018,-waveTime*.024));
    vec3 sedimentLight=(.68+.32*max(dot(worldNormal,skySun),0.))*waterLight;
    float thinSheet=smoothstep(.24,.34,vFlow.y)*(1.-smoothstep(.64,.76,vFlow.y))*vFlow.z;
    vec3 sandBody=mix(vec3(.060,.047,.020),vec3(.115,.093,.040),sandCloud)*sedimentLight;
    // The backlit lip carries a subdued olive/ochre glow over the dark tube.
    float backlight=.3+.7*max(dot(-toEye,skySun),0.);
    sandBody+=vec3(.090,.084,.028)*thinSheet*backlight*(weatherSun*cloudSun)*waterLight;
    vec3 sandReflection=skyRadiance(reflect(-toEye,worldNormal));
    sandReflection=mix(sandReflection,skyAmbient(.48),.35);
    vec3 sedimentWater=mix(sandBody,sandReflection,fresnel*.86);
    float sandGlint=pow(max(dot(reflect(-skySun,worldNormal),toEye),0.),130.);
    sedimentWater+=skyCloud*sandGlint*.28*(weatherSun*cloudSun);
    opticalWater=mix(opticalWater,sedimentWater,reefSediment);
   }
   // Snapper's Superbank by the rocks: a patch of sandy, disturbed water fixed in place at the takeoff, from
   // the rocks up the line to just past the takeoff and from outside the takeoff line in along the rocks
   // (reefSand: the takeoff's x along the line and z, how far in it reaches, how much). A swell rolling in
   // from outside stays clear until it stands up there: then it draws the sand up the bottom half of its
   // face (khaki low down, thinning up into the turquoise, marbled with foam; the lip stays clear). The
   // broken and flat water around the rocks stays cloudy with stirred sand.
   if(reefSand.w>.001){
    vec2 sandP=vec2(waterWorld.x*reefShape.z-reefSand.x,waterWorld.z-reefSand.y);
    float zoneN=fbm(sandP*.06+vec2(3.7,waveTime*.015));
    float zone=smoothstep(-26.,-16.,sandP.x+5.*zoneN)*(1.-smoothstep(3.,10.,sandP.x-4.*zoneN))
     *smoothstep(-26.,-14.,sandP.y+6.*zoneN)*(1.-smoothstep(reefSand.z*.55,reefSand.z,sandP.y-10.*zoneN))*reefSand.w;
    if(zone>.001){
     vec3 sandLit=(.6+.4*max(dot(worldNormal,skySun),0.))*(.6+.4*(weatherSun*cloudSun))*waterLight;
     // (The face runs from the trough at .143 to the crown at .286 of the wave's section.)
     float onWave=step(.5,vFlow.z),sandLow=onWave*smoothstep(.095,.14,vFlow.y)*(1.-smoothstep(.19,.24,vFlow.y));
     float faceAmt=sandLow*zone;
     if(faceAmt>.001){
      vec2 sandQ=vec2(sandP.x*.45,vFlow.y*30.)+vec2(waveTime*.2,-waveTime*.35);
      float sandSwirl=fbm(sandQ+vec2(fbm(sandQ*.7+3.1),fbm(sandQ*.7-1.7))*1.6);
      float sandLoad=faceAmt*smoothstep(.12,.48,sandSwirl+.35*(1.-smoothstep(.12,.21,vFlow.y)));
      vec3 khaki=mix(vec3(.13,.115,.055),vec3(.27,.24,.13),sandSwirl)*sandLit;
      vec3 sandy=mix(mix(khaki,opticalWater*vec3(.7,.95,.85),.15),opticalWater,fresnel*.45);
      opticalWater=mix(opticalWater,sandy,sandLoad);
      // Foam mixed through it: ragged patches of aerated water, soft-edged and mottled, off-white.
      vec2 sandFq=vec2(sandP.x*.7,vFlow.y*42.)+vec2(waveTime*.25,-waveTime*.6)+sandSwirl*1.2;
      float sandPatch=smoothstep(.5,.74,fbm(sandFq))*(.55+.45*noise(vec2(sandP.x*3.1,vFlow.y*160.)-waveTime*.9));
      opticalWater=mix(opticalWater,vec3(.74,.75,.7)*(.62+.38*max(dot(worldNormal,skySun),0.)*(weatherSun*cloudSun))*waterLight,sandPatch*faceAmt*.8);
     }
     // The water around the rocks (in front of the wave and behind it, and the open sea plane): drifting clouds.
     float sandFlat=onWave>.5?(1.-smoothstep(.08,.12,vFlow.y))+smoothstep(.45,.6,vFlow.y):1.;
     float cloud=smoothstep(.26,.58,fbm(sandP*.075+vec2(waveTime*.03,-waveTime*.022)+zoneN))*min(1.,sandFlat)*zone;
     if(cloud>.001){
      vec3 murk=mix(vec3(.2,.19,.12),vec3(.38,.35,.23),fbm(sandP*.21-waveTime*.04))*sandLit;
      opticalWater=mix(opticalWater,mix(murk,opticalWater,fresnel*.45),cloud*.7);
     }
    }
   }
   // A shorebreak draining over the sand (shoreSand: Waimea's): the bottom is right under it, so where it stands up
   // by the curl and throws, the face drags sand up off the bottom (golden-khaki swirls racing up it, thinning toward the
   // lip, aerated streaks through them), and the churned water behind the curl clouds with it. The gentle
   // shoulder ahead and the open water stay clear.
   if(shoreSand.z>.001){
    float shoreX=waterWorld.x*reefShape.z,shoreN=fbm(vec2(shoreX*.04,waterWorld.z*.05)+vec2(1.3,waveTime*.02));
    float shoreZone=smoothstep(shoreSand.x-shoreSand.y,shoreSand.x,shoreX+10.*shoreN)*shoreSand.z;
    if(shoreZone>.001){
     vec3 shoreLit=(.6+.4*max(dot(worldNormal,skySun),0.))*(.6+.4*(weatherSun*cloudSun))*waterLight;
     // (Near the curl, where it is standing up and draining: the long shoulder ahead stays clear.)
     float onWaveS=step(.5,vFlow.z),nearCurl=1.-smoothstep(30.,75.,abs(vFlow.x-lipState.x));
     float shoreFace=onWaveS*smoothstep(.09,.13,vFlow.y)*(1.-smoothstep(.24,.29,vFlow.y))*nearCurl;
     if(shoreFace>.001){
      vec2 shoreQ=vec2(shoreX*.45,vFlow.y*32.)+vec2(waveTime*.22,-waveTime*.55);
      float shoreSwirl=fbm(shoreQ+vec2(fbm(shoreQ*.7+2.3),fbm(shoreQ*.7-4.1))*1.7);
      // Heaviest low on the face where it sucks off the bottom, thinning toward the lip.
      float shoreLoad=shoreFace*shoreZone*smoothstep(.15,.55,shoreSwirl+.4*(1.-smoothstep(.12,.22,vFlow.y)));
      vec3 shoreKhaki=mix(vec3(.2,.15,.06),vec3(.42,.32,.14),shoreSwirl)*shoreLit; // Waimea's coarse golden sand
      vec3 shoreSandy=mix(mix(shoreKhaki,opticalWater,.3),opticalWater,fresnel*.5);
      opticalWater=mix(opticalWater,shoreSandy,shoreLoad*.88);
      vec2 shoreFq=vec2(shoreX*.7,vFlow.y*44.)+vec2(waveTime*.3,-waveTime*.7)+shoreSwirl*1.3;
      float shoreFoam=smoothstep(.56,.8,fbm(shoreFq))*(.55+.45*noise(vec2(shoreX*2.7,vFlow.y*150.)-waveTime*1.1));
      opticalWater=mix(opticalWater,vec3(.76,.74,.68)*(.62+.38*max(dot(worldNormal,skySun),0.)*(weatherSun*cloudSun))*waterLight,shoreFoam*shoreFace*shoreZone*.55);
     }
     // Behind the curl, in the churned whitewater water: drifting sand clouds between the foam.
     float shoreChurn=smoothstep(.12,.5,vFoam)*shoreZone;
     if(shoreChurn>.001){
      float shoreCloud=smoothstep(.3,.62,fbm(vec2(shoreX,waterWorld.z)*.08+vec2(waveTime*.035,-waveTime*.02)+shoreN))*shoreChurn;
      vec3 shoreMurk=mix(vec3(.22,.2,.12),vec3(.42,.37,.23),fbm(vec2(shoreX,waterWorld.z)*.2-waveTime*.05))*shoreLit;
      opticalWater=mix(opticalWater,mix(shoreMurk,opticalWater,.35+fresnel*.4),shoreCloud*.6);
     }
    }
   }
   if(sunPath.w>0.){
    // Low-sun glitter path (the classic console surf game): a wide lobe so the
    // gold streak spreads across the sea and climbs the wave face, broken
    // into moving sparkles by the small chop.
    float sunAlign=max(dot(reflect(-skySun,worldNormal),toEye),0.);
    float pathWide=pow(sunAlign,22.),pathCore=pow(sunAlign,60.);
    float chop=noise(waterWorld.xz*vec2(6.1,8.3)+vec2(waveTime*1.4,-waveTime*1.9))*noise(waterWorld.xz*vec2(13.7,10.9)-waveTime*1.6);
    float sparkle=smoothstep(.34,.6,chop);
    // Only far out toward the sun: on the wave and the water near the camera the flecks made the wave busy. None on the
    // wave itself: kept at 12% there, a low sun still lit them up the face and the lip as crisp white blobs (the user,
    // Oct 2026: "this annoying white foam that appears sometimes on the lip"; it came with looking toward the sun). The
    // gold streak still climbs the face, smooth.
    sparkle*=min(mix(.12,1.,smoothstep(60.,220.,length(cameraPosition-waterWorld))),1.-smoothstep(.3,.7,vFlow.z));
    // Artistic, as in the reference: the glitter column under the sun continues on
    // up the wave face toward the camera, whichever way the face is tilted.
    vec2 viewXZ=normalize(-toEye.xz+vec2(1e-5,0.)),sunXZ=normalize(skySun.xz+vec2(1e-5,0.));
    float column=pow(max(dot(viewXZ,sunXZ),0.),260.);
    opticalWater+=sunPath.rgb*sunPath.w*(weatherSun*cloudSun)*(pathWide*.08+pathCore*.3+pathWide*sparkle*1.2+column*(.03+sparkle*.45));
   }
   // (No glisten over a racing section ahead: the streaming sparkle laid bright white blotches over the lip's top and back,
   // from a straight line at the section's start until the peel ran through it. It was the recurring "white foam on the
   // lip" (the user, Oct 21 2026, "it appears starting from a straight line ... and then disappears also"; Nov 5,
   // at Teahupoo: "we still are plagued by this white foam in the lip ... can we fix it once and for all").)
   if(superWedgeFx.x>0.){
    // The Super Wedge's speed pad: a Mario Kart dash panel on the face, glowing chevrons racing down the line
    // to the launch ramp under a sweeping light. Ridden over, it flashes white and is gone. Drawn only where the
    // face still stands unbroken, and under the foam.
    vec4 P=superWedgePad;
    float along=vFlow.x-P.x,len=P.y-P.x,across=(vFlow.y-P.z)/(P.w-P.z);
    float edge=min(min(along,len-along)/1.2,min(across,1.-across)*9.);
    float hitAge=superWedgeFx.y,gone=hitAge>=0.?1.-smoothstep(.25,1.3,hitAge):1.;
    float panel=smoothstep(0.,1.,edge)*superWedgeFx.x*gone*smoothstep(.5,.9,vFlow.z)
     *smoothstep(lipState.x+2.,lipState.x+8.,vFlow.x-vLead);
    if(panel>.001){
     float b=abs(across-.5)*2.;
     // One chevron every 4 m, arms swept 2.2 m back from the tip: a '>' pointing down the line, scrolling on.
     float stripe=fract((along+b*2.2)/4.-waveTime*1.7);
     float arrow=smoothstep(0.,.05,stripe)*(1.-smoothstep(.4,.47,stripe));
     float sweep=pow(fract(along/len-waveTime*.85),4.);
     // (Kept under the tone curve's shoulder: brighter, the gold washed out to cream.)
     vec3 gold=mix(vec3(1.,.3,.02),vec3(1.,.72,.06),b);
     vec3 col=mix(vec3(.03,.08,.38),gold*(.8+1.1*sweep),arrow);
     col+=vec3(.35,.85,1.)*(1.-smoothstep(.15,.6,edge))*1.4;
     col=mix(col,vec3(1.6),hitAge>=0.?exp(-hitAge*4.):0.);
     opticalWater=mix(opticalWater,col*(.75+.25*(weatherSun*cloudSun)),panel*.9);
    }
   }
   float foamLight=.55+.20*max(dot(worldNormal,skySun),0.)+.25*cells;
   vec3 whitewater=foamRadiance(foamLight,cells,foamTint);
   // Realistic: bubbles scatter the whole sky and sun, a soft white; thin foam lets the water through.
   if(realSea>.5)whitewater=vec3(.92,.95,.96)*(.62+.3*max(dot(worldNormal,skySun),0.)*(weatherSun*cloudSun)+.16*cells)*mix(vec3(1.),foamTint,.12);
   // Seen from under the water (underwater.ts): Snell's window, and total internal reflection past its edge. Seen from
   // its water side, that is (the sheet's and the sea's front faces are their air side), not from below the eye: in the
   // wave's body or its lip, its face below eye level is seen from the water too (by eye height, a hard teal band cut
   // across the barrel at eye level: the user, Nov 2 2026, Fly Around at Snapper).
   if(uwOn>.5&&!gl_FrontFacing)opticalWater=cwUnderside(worldNormal,toEye);
   outgoingLight=mix(opticalWater,whitewater,foam);
   if(bioGlow>.001){
    // Bioluminescent water by night (moonlight; the user's clip "moonlit stage 2": "neon blues ... lit up water all over",
    // "that perfect bora bora neon aqua"; then "more like a magic mushroom trip than the reference"): matched to the
    // clip's own levels. The whole body of water glows an even electric blue (the clip's water ~(16,70,150)/255, a
    // little grey in it: no pure-blue neon), deep water a step darker, the shallows brightest, with thin caustic
    // filaments in them only; the wave face a step darker again, turned to the camera brighter so its shape reads,
    // brighter through its thin lip; the whitewater glows brightest of all, leftover foam only faintly (no leopard
    // spots on the flat water).
    // Depth from the seabed map (reefMap), as the realistic sea reads it.
    vec2 bUV=reefUV(vec2(waterWorld.x*reefShape.z,waterWorld.z));
    float bIn=reefInside(bUV)*reefShape.x;
    float bDepth=max(0.,waterWorld.y-mix(-40.,texture2D(reefMap,clamp(bUV,0.,1.)).a*56.-40.,bIn));
    float onFace=vFlow.z*smoothstep(.1,.2,vFlow.y)*(1.-smoothstep(.55,.7,vFlow.y));
    float thinLip=smoothstep(.27,.34,vFlow.y)*(1.-smoothstep(.64,.73,vFlow.y))*vFlow.z;
    float shallow=(1.-smoothstep(.8,9.,bDepth))*(1.-onFace*.6);
    vec2 bq=vec2(waterWorld.x,waterWorld.z-waterWorld.y*1.2);
    // (Footstep-sized cells, as the clip's; faded out where a pixel grows past a tenth of one, before they alias
    // into the big glowing swirls that read as a trip. Derivatives outside the branch.)
    float bPx=length(fwidth(bq)),shimmerLines=0.;
    if(shallow>.02){
     for(int layer=0;layer<2;layer++){
      float bf=layer==0?1.8:3.6;
      vec2 cp=mod(bq*bf+vec2(float(layer)*41.,-float(layer)*17.),6.28318)-250.;vec2 ci=cp;float cc=1.,ct=waveTime*(layer==0?.3:.42);
      for(int n=0;n<4;n++){
       float tn=ct*(1.-3.5/float(n+1));
       ci=cp+vec2(cos(tn-ci.x)+sin(tn+ci.y),sin(tn-ci.y)+cos(tn+ci.x));
       cc+=1./length(vec2(cp.x/(sin(ci.x+tn)/.0055),cp.y/(cos(ci.y+tn)/.0055)));
      }
      cc/=4.;cc=1.17-pow(cc,1.4);shimmerLines+=min(pow(abs(cc),11.),1.2)*(layer==0?1.:.4)*(1.-smoothstep(.04,.11,bPx*bf/1.8));
     }
    }
    float uneven=.85+.3*fbm(bq*.12+vec2(waveTime*.04,-waveTime*.03));
    vec3 deepGlow=vec3(.006,.06,.26),shallowGlow=vec3(.014,.16,.62),faceGlow=vec3(.005,.045,.19),lipGlow=vec3(.02,.14,.4);
    vec3 glow=mix(deepGlow,shallowGlow,shallow);
    glow=mix(glow,faceGlow*(.55+.6*facing),onFace);glow+=lipGlow*thinLip*lipActive;
    glow*=uneven*(1.-fresnel*.55);
    glow+=vec3(.2,.5,.8)*shimmerLines*shallow*(1.-onFace)*(1.-fresnel*.7)*.8; // (caustics lie on the bed: none up the face)
    vec3 night=opticalWater*.5+glow+vec3(.01,.004,.004); // (the water under its foam: half the day's white foam read as grey spots)
    // Its whitewater glows a bright electric blue, the brightest thing on the water; thin leftover foam settles
    // into the glow.
    // (Fresh whitewater keeps its pattern; as it thins, its torn patches settle into a soft faint glow, never hard spots.)
    float glowFoam=max(max(foam*smoothstep(.35,.8,coverage),smoothstep(.05,.7,coverage)*.3),art*attached);
    vec3 foamGlow=vec3(.14,.48,1.)*(.85+.2*cells)*.9;
    outgoingLight=mix(outgoingLight,mix(night,foamGlow,smoothstep(.15,.85,glowFoam)),bioGlow);
   }
   #include <opaque_fragment>
  `);
  if(experiment)addClearwaterOptics(shader,experiment);
  const withWeb=!!experiment&&!!nagi?.web?.programs.on,withNagi=!!experiment&&!!nagi?.programs.on&&!withWeb;
  if(experiment&&distant&&!withNagi&&!withWeb)addOpenOcean(shader,distant);
  if(withNagi)addNagiOcean(shader,nagi.uniforms,!!distant);
  if(withWeb)addWebOcean(shader,nagi.web!.uniforms,!!distant);
  if(roundTubeRequested())addRoundTube(shader);
  if(foamAuditOn())addFoamAudit(shader);
 };
 material.customProgramCacheKey=()=> (distant?'water-open-ocean-sediment-v6':experiment?'water-clearwater-sediment-v10':'water-five-sediment-v7')+(experiment&&nagi?.web?.programs.on?'-webocean-v1':experiment&&nagi?.programs.on?'-nagi-v1':'')+(roundTubeRequested()?'-round-tube-v1':'')+(foamAuditOn()?'-foam-audit-'+foamAuditOn():'');
 trackFoamAudit(material);roundTubeMaterials.add(material);material.addEventListener('dispose',()=>roundTubeMaterials.delete(material));
 if(experiment&&nagi){nagi.programs.add(material);nagi.web?.programs.add(material);}
 return {material,clock,surfaceStyle,waveClarity,surfaceWind,lipState,superWedgePad,superWedgeFx,shoreSand,barrelBounds,tubeView,reef};
}
