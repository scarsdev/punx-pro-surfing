import * as THREE from 'three';
import {sectionPower,SWELL_STUDIES} from './atlas-swell-profile';
import {getSnapperRefractionField} from './atlas-snapper-refraction';
export {snapperImageShoreline as snapperAerialShoreline,snapperImageWaterMask as snapperAerialWaterMask} from './atlas-snapper-refraction';

/**
 * The clean aerial is deliberately a public runtime asset rather than an
 * imported module. The art worker can replace it without changing this
 * candidate's registration or the default Atlas route.
 */
export const SNAPPER_AERIAL_CANDIDATE_URL='/assets/atlas/snapper-aerial-calm-v1.png';
export const SNAPPER_AERIAL_CANDIDATE_QUERY='candidate';

export type AerialPoint=readonly [number,number];
export interface AerialWaveRoute {readonly points:readonly AerialPoint[];readonly width:number;readonly speed:number;readonly phase:number;}

/**
 * Image-space traces for the open ocean visible in the square candidate.
 * Coordinates use image origin (0,0) at the upper left. They intentionally
 * stop at the ocean edge so the river, jetties, headland and town remain
 * image-only. This is a preview trace, not a claim that the supplied aerial
 * shares the existing Snapper map transform.
 */
export const SNAPPER_AERIAL_WAVE_ROUTES:readonly AerialWaveRoute[]=[
 // Primary set: begins beside the rocky upper headland, then peels west
 // along the outer beach. The jetty at roughly (.34,.37) stays shoreward.
 {points:[[.635,.255],[.61,.29],[.50,.33],[.37,.35],[.20,.31],[.03,.24]],width:.020,speed:.105,phase:.04},
 // A quieter shoulder rides farther seaward and shares the same westward
 // bearing without crossing the town, river or jetties.
 {points:[[.68,.205],[.56,.245],[.41,.27],[.25,.255],[.06,.19]],width:.012,speed:.075,phase:.47},
];

const clamp=(value:number,min=0,max=1)=>Math.max(min,Math.min(max,value));
/** Full-frame fit distance for the existing perspective Atlas camera. */
export function snapperAerialCameraDistance(aspect:number,fovDegrees=44){
 const safeAspect=Math.max(.1,aspect),safeFov=clamp(fovDegrees,15,100);
 return 1.06*Math.max(1,1/safeAspect)/Math.tan(safeFov*Math.PI/360);
}

/** Candidate timing intentionally follows the existing Snapper Atlas study. */
// Three-, four-, then three-wave sets, separated by steady smaller waves.
export const SNAPPER_AERIAL_WAVE_PATTERN:readonly number[]=[
 .82,1,.86, .30,.25,.32,
 .80,.94,1,.85, .29,.24,.31,
 .83,1,.86, .30,.24,.28,
];
export const snapperAerialCycle=()=>SNAPPER_AERIAL_WAVE_PATTERN.length*SWELL_STUDIES.snapper.interval;
export function snapperAerialWaveStrength(wave:number){
 const n=SNAPPER_AERIAL_WAVE_PATTERN.length;
 return SNAPPER_AERIAL_WAVE_PATTERN[((Math.floor(wave)%n)+n)%n];
}
export const snapperAerialStudy=()=>SWELL_STUDIES.snapper;
export const snapperAerialRoutePower=(routeIndex:number)=>sectionPower('snapper',clamp(routeIndex/(SNAPPER_AERIAL_WAVE_ROUTES.length-1)));

// Reuse the previous Snapper three-crest timing, heavy sections and foam fan.
// Arrival coordinates now come from the image's easterly refraction field.
const candidateFragmentShader=`
 uniform float aerialTime,interval,arrivalStart,arrivalScale;
 uniform sampler2D travelField,waterField;
 varying vec2 vUv;
 float waveStrength(float index){
 ${SNAPPER_AERIAL_WAVE_PATTERN.map((strength,index)=>`if(index<${(index+.5).toFixed(1)})return ${strength.toFixed(3)};`).join('')}
 return .28;
 }
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
 void main(){
  vec2 p=vec2(vUv.x,1.-vUv.y),fieldUv=(p*255.+.5)/256.;
  vec4 packed=texture2D(travelField,fieldUv),mask=texture2D(waterField,fieldUv);
  float wet=mask.r;if(wet<.01)discard;
  vec2 unpack16=vec2(65280./65535.,255./65535.);
  float travel=dot(packed.rg,unpack16)*2.5-1.;
  float distance=dot(packed.ba,unpack16)*.6-.4;
  float arrival=18.+(travel-arrivalStart)*arrivalScale;
  float u=mask.b,power=mask.g*3.,d=distance*1900.;
  float edge=smoothstep(0.,.018,u)*(1.-smoothstep(.985,1.,u));
  float broken=smoothstep(-.8,.6,d)*edge;
  float grain=noise(p*850.+vec2(aerialTime*.15,-aerialTime*.2));
  float turbulence=noise(p*270.+vec2(0.,aerialTime*.33));
  float heavy=clamp((power-.9)/1.9,0.,1.)*smoothstep(-45.,0.,d);
  float foam=0.,face=0.;
  // Only adjacent crests overlap this pixel; keep the complete 19-wave
  // sequence without evaluating nineteen foam passes per frame.
  float currentWave=floor((aerialTime-arrival)/interval);
  for(int k=0;k<3;k++){
   float wave=currentWave+float(k)-1.;
   float age=aerialTime-arrival-wave*interval;
   float strength=waveStrength(mod(wave,${SNAPPER_AERIAL_WAVE_PATTERN.length.toFixed(1)}));
   float raggedAge=age+(grain-.5)*.38*broken;
   float lip=exp(-pow(raggedAge/((.43+.32*heavy)*(.60+.40*strength)),2.));
   float wake=smoothstep(-.18,.4,raggedAge)*(1.-smoothstep(5.+3.*heavy,12.+5.*heavy,age));
   float decay=exp(-max(0.,d)/75.*1.35)*(1.-smoothstep(60.,75.,d));
   float aeration=.15+.7*grain+.15*turbulence;
   foam+=(lip*.95+wake*aeration)*broken*decay*strength*min(1.35,.75+.22*power);
   face+=exp(-pow((age+.55)/(.7+.65*heavy),2.))*(1.-broken*.3)*strength*(1.+.7*heavy);
  }
  // Dark unbroken ridges turn into bright, ragged whitewater only on the bank.
  float alpha=wet*(foam*.84+face*.065);
  if(alpha<.008)discard;
  vec3 color=(vec3(.015,.09,.13)*face*.065+vec3(.92,.98,.96)*foam*.84)/max(.001,face*.065+foam*.84);
  gl_FragColor=vec4(color,min(.90,alpha));
 }
`;

/**
 * A square candidate plate plus a transparent, candidate-local animated
 * water pass. It is only mounted when `snapperAerial=candidate` is present;
 * ordinary Atlas visits continue to use createAtlasSwell() and the traced
 * Snapper world map.
 */
export function createAtlasSnapperAerialCandidate(){
 const root=new THREE.Group();root.name='Snapper Atlas aerial candidate (explicit preview)';
 const imageGeometry=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);
 const imageMaterial=new THREE.MeshBasicMaterial({color:0x173b4b,side:THREE.DoubleSide,toneMapped:false});
 const image=new THREE.Mesh(imageGeometry,imageMaterial);image.name='Snapper square clean aerial candidate';image.position.y=-.002;image.renderOrder=1;root.add(image);
 const waveGeometry=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);
 const time={value:0},field=getSnapperRefractionField();
 const makeFieldTexture=(data:Uint8Array)=>{
  const texture=new THREE.DataTexture(data,field.size,field.size,THREE.RGBAFormat,THREE.UnsignedByteType);
  texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.wrapS=THREE.ClampToEdgeWrapping;texture.wrapT=THREE.ClampToEdgeWrapping;
  texture.generateMipmaps=false;texture.flipY=false;texture.needsUpdate=true;return texture;
 };
 const travelTexture=makeFieldTexture(field.travelData),waterTexture=makeFieldTexture(field.maskData);
 const waveMaterial=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,
  uniforms:{aerialTime:time,interval:{value:SWELL_STUDIES.snapper.interval},arrivalStart:{value:field.start},arrivalScale:{value:field.scale},travelField:{value:travelTexture},waterField:{value:waterTexture}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:candidateFragmentShader,
 });
 const waves=new THREE.Mesh(waveGeometry,waveMaterial);waves.name='Snapper candidate water-only animated swell';waves.position.y=.004;waves.renderOrder=2;root.add(waves);
 let texture:THREE.Texture|undefined,loadError='',ready=false;
 try{
  texture=new THREE.TextureLoader().load(SNAPPER_AERIAL_CANDIDATE_URL,loaded=>{
   ready=true;imageMaterial.color.set(0xffffff);loaded.colorSpace=THREE.SRGBColorSpace;loaded.wrapS=THREE.ClampToEdgeWrapping;loaded.wrapT=THREE.ClampToEdgeWrapping;loaded.anisotropy=4;loaded.needsUpdate=true;
  },undefined,error=>{loadError=error instanceof Error?error.message:'clean plate unavailable';});
  texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=THREE.ClampToEdgeWrapping;texture.wrapT=THREE.ClampToEdgeWrapping;imageMaterial.map=texture;imageMaterial.needsUpdate=true;
 }catch(error){loadError=error instanceof Error?error.message:'clean plate unavailable';}
 let disposed=false;
 return {
  root,
  get ready(){return ready;},
  get loadError(){return loadError;},
  update(seconds:number){time.value=seconds;},
  fitCamera(camera:THREE.PerspectiveCamera,orbit:{target:THREE.Vector3;update():unknown},aspect=innerWidth/innerHeight){
   camera.near=.01;camera.far=20;camera.position.set(0,snapperAerialCameraDistance(aspect,camera.fov),.001);camera.up.set(0,0,-1);camera.updateProjectionMatrix();orbit.target.set(0,0,0);orbit.update();
  },
  setVisible(visible:boolean){root.visible=visible;},
  setWavesVisible(visible:boolean){waves.visible=visible;},
  dispose(){if(disposed)return;disposed=true;root.remove(image,waves);imageGeometry.dispose();waveGeometry.dispose();imageMaterial.dispose();waveMaterial.dispose();travelTexture.dispose();waterTexture.dispose();texture?.dispose();},
 };
}
