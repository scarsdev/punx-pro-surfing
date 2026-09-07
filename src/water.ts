import * as THREE from 'three';
import {foamRadianceGLSL} from './foam';
export const lightingPresets={
 morning:{sun:[-.85,.28,.4],top:[.065,.22,.43],horizon:[.85,.65,.48],cloud:[1,.86,.72],warmth:.35,key:0xffe1be,intensity:2,fill:0xb9d9ed,exposure:1},
 midday:{sun:[-.25,.95,.3],top:[.035,.22,.5],horizon:[.48,.72,.88],cloud:[.96,.98,1],warmth:0,key:0xfff7ec,intensity:2.7,fill:0xc1eaff,exposure:1},
 afternoon:{sun:[.8,.18,.45],top:[.10,.19,.36],horizon:[1,.48,.20],cloud:[1,.67,.38],warmth:.8,key:0xffbc79,intensity:2.3,fill:0xbabddc,exposure:.95},
};
export type LightingPreset=keyof typeof lightingPresets;
export function createLightingUniforms(){return {
 skySun:{value:new THREE.Vector3()},skyTop:{value:new THREE.Vector3()},skyHorizon:{value:new THREE.Vector3()},skyCloud:{value:new THREE.Vector3()},skyWarmth:{value:0},foamTint:{value:new THREE.Color(0xffffff)},
};}
export function setSkyLighting(uniforms:ReturnType<typeof createLightingUniforms>,name:LightingPreset){
 const p=lightingPresets[name];uniforms.skySun.value.fromArray(p.sun).normalize();
 uniforms.foamTint.value.setHex(p.key);
 uniforms.skyTop.value.fromArray(p.top);uniforms.skyHorizon.value.fromArray(p.horizon);uniforms.skyCloud.value.fromArray(p.cloud);uniforms.skyWarmth.value=p.warmth;
}
const noise=`
uniform vec3 skySun,skyTop,skyHorizon,skyCloud;
uniform float skyWarmth;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.57+noise(p*2.03+13.)*.28+noise(p*4.09+37.)*.15;}
vec3 skyRadiance(vec3 d){
 float h=max(d.y,0.);
 vec3 c=mix(skyHorizon,skyTop,pow(h,.45));
 vec2 p=d.xz/max(.12,d.y+.18)*2.;
 float field=fbm(p)+.12*noise(p*8.1);
 float cloud=smoothstep(.48,.69,field)*smoothstep(0.,.1,d.y);
 vec3 cloudColor=mix(vec3(.23,.30,.38),skyCloud,smoothstep(.48,.78,field));
 c=mix(c,cloudColor,cloud);
 float alignment=max(dot(d,skySun),0.);
 float sun=pow(alignment,900.);
 return c+(sun*2.+pow(alignment,12.)*skyWarmth*.35)*skyCloud;
}
`;
export function createSky(lighting:ReturnType<typeof createLightingUniforms>){
 return new THREE.Mesh(new THREE.SphereGeometry(900,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:lighting,
 vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 dir;${noise}
 void main(){vec3 d=normalize(dir);vec3 c=skyRadiance(d);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }` }));
}
export function createWater(lighting:ReturnType<typeof createLightingUniforms>){
 const clock={value:0};
 const surfaceStyle={value:1};
 const lipState={value:new THREE.Vector2()}; // peel position, breaking activation
 const material=new THREE.MeshPhysicalMaterial({color:0x147b89,roughness:.15,ior:1.333,side:THREE.DoubleSide,envMapIntensity:1.1,thickness:.35,attenuationColor:0x83c8db,attenuationDistance:3});
 material.onBeforeCompile=shader=>{
  shader.uniforms.waveTime=clock;
  shader.uniforms.surfaceStyle=surfaceStyle;
  shader.uniforms.lipState=lipState;
  Object.assign(shader.uniforms,lighting);
  shader.vertexShader='attribute float foamWeight;attribute vec3 surfaceFlow;varying vec3 vFlow; varying float vFoam; varying vec3 waterWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFlow=surfaceFlow;vFoam=foamWeight;waterWorld=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader='uniform float waveTime,surfaceStyle;uniform vec2 lipState;uniform vec3 foamTint;varying vec3 vFlow;varying float vFoam;varying vec3 waterWorld;\n'+noise+foamRadianceGLSL+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   // Include height so foam has round cells on a vertical wall, not streaks.
   vec2 flow=vec2(waterWorld.x,waterWorld.y+waterWorld.z*.35)*2.3+vec2(waveTime*.32,waveTime*1.4);
   flow+=vec2(sin(flow.y*.6-waveTime*1.8),cos(flow.x*.7+waveTime*1.3))*.5;
   float cells=fbm(flow);
   // Break up only the feathered boundary; never punch dark holes in the
   // fully aerated landing edge beneath the airborne foam.
   float coverage=clamp(vFoam,0.,1.);
   float feather=cells-.5;
   float foam=smoothstep(.05,.9,coverage+feather*2.*coverage*(1.-coverage));
   // Material-space coordinates wrap through the folded lip; the pattern
   // stays attached while the wave travels and mirrors with its geometry.
   float art=surfaceStyle*vFlow.z*smoothstep(0.,.08,vFlow.y)*(1.-smoothstep(.88,1.,vFlow.y));
   vec2 sheet=vec2(vFlow.x*.65,vFlow.y*18.+waveTime*.85);
   float warp=noise(sheet*vec2(.3,.22));
   vec2 ribbons=sheet*vec2(3.8,.6)+vec2(warp*1.8,0.);
   float strand=noise(ribbons);
   float islands=noise(sheet*vec2(.42,.65)+vec2(9.,waveTime*.12));
   float threads=smoothstep(.56,.78,strand)*smoothstep(.36,.65,islands);
   // No invented foam on untouched water. Only break up existing aeration;
   // retain solid whitewater coverage at the fully broken end.
   float froth=smoothstep(.08,.85,coverage)*( .32+.68*threads );
   froth=mix(froth,1.,smoothstep(.72,.98,coverage));
   foam=mix(foam,froth,art);
   // LV-inspired attached aeration: the cap is physically narrow although
   // it occupies a full parameter segment. Ragged fingers trail onto both
   // sides of the sheet, never across the untouched incoming shoulder.
   float lipActive=smoothstep(-9.,0.,lipState.x-vFlow.x)*lipState.y;
   float edgeDistance=max(max(3./7.-vFlow.y,vFlow.y-4./7.),0.);
   float edgeNoise=noise(vec2(vFlow.x*2.2,waveTime*.7));
   float fringeWidth=mix(.008,.035,edgeNoise);
   float fringe=(1.-smoothstep(.001,fringeWidth,edgeDistance));
   float lace=smoothstep(.35,.69,noise(vec2(vFlow.x*5.2+warp,vFlow.y*95.-waveTime*1.3)));
   float paleRim=1.-smoothstep(0.,.004,edgeDistance);
   float attached=lipActive*max(paleRim*.68,fringe*lace*.92);
   foam=max(foam,art*attached);
   vec3 depthColor=mix(vec3(.015,.15,.20),vec3(.025,.40,.40),smoothstep(0.,5.,waterWorld.y));
   diffuseColor.rgb=mix(depthColor,vec3(.83,.91,.87),foam);
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nroughnessFactor=mix(.13,.88,foam);`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec2 q=mix(waterWorld.xz*.8+vec2(waveTime*.08,-waveTime*.11),flow*.65,foam);
   float rippleNoise=fbm(q);vec2 grad=vec2(fbm(q+vec2(.06,0.))-rippleNoise,fbm(q+vec2(0.,.06))-rippleNoise);
   normal=normalize(normal+mat3(viewMatrix)*vec3(grad.x,0.,grad.y)*mix(1.1,2.2,foam)*mix(1.,.7,art*(1.-foam)));`)
  .replace('#include <opaque_fragment>',`
   vec3 worldNormal=inverseTransformDirection(normal,viewMatrix);
   vec3 toEye=normalize(cameraPosition-waterWorld);
   float facing=clamp(dot(worldNormal,toEye),0.,1.);
   float fresnel=.02+.98*pow(1.-facing,5.);
   vec3 reflected=skyRadiance(reflect(-toEye,worldNormal));
   vec3 waterBody=mix(vec3(.004,.022,.037),vec3(.008,.105,.13),smoothstep(0.,5.,waterWorld.y));
   vec3 opticalWater=mix(waterBody,reflected,fresnel);
   // Broad blue masses with sparse moving glints, rather than uniform silver
   // noise. These are water highlights, not a white foam coat on the face.
   vec3 quietReflection=mix(reflected,mix(skyHorizon,skyTop,.55),.88);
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
   #ifdef USE_TRANSMISSION
   // Three's transmission buffer contains the opaque scene behind the sheet.
   // Keep solid water/foam elsewhere: only the curling roof and lip transmit.
   float thinSheet=smoothstep(.26,.32,vFlow.y)*(1.-smoothstep(.69,.74,vFlow.y));
   float through=art*thinSheet*lipActive*(1.-foam)*(1.-fresnel)*transmission;
   opticalWater=mix(opticalWater,transmitted.rgb,through);
   #endif
   float foamLight=.55+.20*max(dot(worldNormal,skySun),0.)+.25*cells;
   vec3 whitewater=foamRadiance(foamLight,cells,foamTint);
   outgoingLight=mix(opticalWater,whitewater,foam);
   #include <opaque_fragment>
  `);
 };
 material.customProgramCacheKey=()=> 'water-flowing-froth-experiment-v3';
 return {material,clock,surfaceStyle,lipState};
}
