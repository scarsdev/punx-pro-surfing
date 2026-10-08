import * as THREE from 'three';
import {followLight} from './effect-light';
import {CALM,windDrift,type WindVector} from './wind';
import {lipTooth,peelPosition,raggedLip,sampleTravellingWaveAt,smooth,travellingWaveColumn,waveLifecycle,waveLineSections,type WaveSettings} from './wave';

/**
 * Chandeliers (Beran Island, wave.ts RAGGED_LIP breaks only). The user, Oct 2026: "broken/messy parts of the lip
 * seperating and falling away from the lip independently"; "portions of the lip falling down into the barrel from
 * the barrelling lip. So the surfer in the barrel would go through them ... they keep impeding your view and keep
 * falling onto you as you try to exit the barrel"; "from the lip not the roof of the barrel ... they occur along the
 * lip and present themselves often along the lip or even right before the lip on the peak of the wave face meeting
 * the lip. They are also heavy chunks of water like a disintegration of the lip not just heavy mist."
 * Each is a heavy chunk of the lip tearing away as it pitches, anywhere from where the top of the face turns over into
 * the lip to the lip's edge, all along it from where it starts to pitch ahead of the curl to where it lands. It keeps
 * the lip's throw (a little more: it is flung off ahead of the face), hangs on for a moment, then falls free, faster
 * than the lip, across the barrel's mouth, breaking apart as it goes, until it hits the water below. Drawn as one
 * crisp-edged mass of blue water and white aerated water per chunk, turned to face the camera about the vertical.
 * - `from`: metres behind the curl (breakDistance) a chunk tears off at: ahead of the curl where the lip pitches, to
 *   its landing. `sections`: the share that tear off a section pitching down the line instead.
 * - `hold`: seconds its top hangs on to the lip. `life`: seconds until it has gone into the water.
 * - `width`/`thick`: metres along the lip, and of lip, a chunk starts as. `fling`: m/s it leaves faster than the lip.
 */
export const CHANDELIER={count:48,from:[-16,3] as const,sections:.25,hold:[.05,.2] as const,life:[.8,1.3] as const,width:[.8,2.6] as const,thick:[.5,1.2] as const,fling:1};
const GRAVITY=9.81;

const random=(n:number)=>{const v=Math.sin(n*127.1+17.7)*43758.5453;return v-Math.floor(v);};

/** 0-1: how strongly the lip at x sheds chandeliers at this time: from when it starts to pitch until it lands, and
 * more where it tears (lipTooth); not on whitewater stretches or before the wave has broken. */
export function chandelierStrength(x:number,time:number,s:WaveSettings){
 if(!raggedLip(s)||time<0)return 0;
 const state=waveLifecycle(time,s),c=travellingWaveColumn(x,time,s,state).column;
 return smooth(.96,1,state.breaking)*smooth(.05,.35,c.curl)*(1-smooth(c.barrel.contact-1,c.barrel.contact,c.distance))*(.4+.6*lipTooth(x,state.peelTime));
}

/** A chunk of the lip at x tearing off at this time: where it tears off (`share` 0, where the face turns over into the
 * lip, to 1, the lip's edge), the velocity it leaves with (the lip's throw at the edge, or the faster of that and its
 * own, plus `fling`, so it goes out ahead of the face), and the water's height under the lip. Undefined once the lip
 * has landed, or where it hangs too low over the water to fall. */
export function chandelierDrop(x:number,time:number,s:WaveSettings,share:number){
 const column=travellingWaveColumn(x,time,s),c=column.column;
 if(c.distance>=c.barrel.contact-.5)return undefined;
 const next=travellingWaveColumn(x,time+.04,s),u=.29+.21*share;
 const top=sampleTravellingWaveAt(column,u),moved=sampleTravellingWaveAt(next,u);
 const edge=sampleTravellingWaveAt(column,.5),edgeMoved=sampleTravellingWaveAt(next,.5);
 const floor=sampleTravellingWaveAt(column,1/7)[1];
 if(top[1]-floor<1)return undefined;
 return {x:top[0],y:top[1],z:top[2],vy:Math.min(0,(moved[1]-top[1])/.04),vz:Math.max((moved[2]-top[2])/.04,(edgeMoved[2]-edge[2])/.04)+CHANDELIER.fling,floor};
}

interface Chunk {cycle:number;width:number;thick:number;hold:number;strength:number;seed:number;
 /** Where it tears off (wave-local), its velocity, and the water's height under the lip (chandelierDrop). */
 x:number;y:number;z:number;vy:number;vz:number;floor:number;}

export function createChandeliers(){
 const {count}=CHANDELIER,vertices=count*4;
 const positions=new Float32Array(vertices*3),corners=new Float32Array(vertices),halves=new Float32Array(vertices),opacity=new Float32Array(vertices),data=new Float32Array(vertices*3),uv=new Float32Array(vertices*2),indices:number[]=[];
 for(let i=0;i<count;i++){
  const k=i*4;uv.set([0,0,1,0,0,1,1,1],k*2);corners.set([-1,1,-1,1],k);
  indices.push(k,k+2,k+1,k+1,k+2,k+3);
 }
 const geometry=new THREE.BufferGeometry();
 const dynamic=(array:Float32Array,size:number)=>new THREE.BufferAttribute(array,size).setUsage(THREE.DynamicDrawUsage);
 geometry.setAttribute('position',dynamic(positions,3));
 geometry.setAttribute('chandelierHalf',dynamic(halves,1));
 geometry.setAttribute('chandelierAlpha',dynamic(opacity,1));
 geometry.setAttribute('chandelierData',dynamic(data,3));
 geometry.setAttribute('chandelierCorner',new THREE.BufferAttribute(corners,1));
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 geometry.setIndex(indices);
 // A heavy chunk of water: a lumpy mass with crisp edges, the lip's blue water through it and white aerated water
 // over it and along its torn edges, holing and breaking into pieces as it falls; lit from above, brighter with the
 // sun behind it. (Noise turned between octaves: thresholding plain value noise drew square blocks.) Faded right at
 // the camera, so riding through one doesn't fill the screen.
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{spraySun:{value:new THREE.Vector3(0,1,0)}},
  vertexShader:`attribute float chandelierCorner,chandelierHalf,chandelierAlpha;attribute vec3 chandelierData;
   varying float vAlpha,vWidth;varying vec2 vUv;varying vec3 vData,vWorld;
   void main(){
    vec3 p=(modelMatrix*vec4(position,1.)).xyz,toEye=cameraPosition-p;toEye.y=0.;
    vec3 right=dot(toEye,toEye)>1e-8?normalize(vec3(-toEye.z,0.,toEye.x)):vec3(1.,0.,0.);
    p+=right*chandelierCorner*chandelierHalf;
    vAlpha=chandelierAlpha;vWidth=2.*chandelierHalf;vUv=uv;vData=chandelierData;vWorld=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`varying float vAlpha,vWidth;varying vec2 vUv;varying vec3 vData,vWorld;uniform vec3 spraySun;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=mat2(.8,.6,-.6,.8)*p*2.03+1.7;a*=.5;}return v;}
   void main(){
    float s=vData.x*61.,age=vData.y,h=vData.z;
    // Metres from the chunk's top centre, warped, so it keeps its lumps as it stretches.
    vec2 q=vec2((vUv.x-.5)*vWidth,vUv.y*h),w=q*.7+s;
    vec2 p=q+(vec2(fbm(w),fbm(w+5.2))-.5)*.9;
    float lump=1.-length(vec2(p.x/(vWidth*.42),(p.y-h*.47)/(h*.52)))+(fbm(p*1.5+s*3.)-.5)*.6;
    // It comes apart as it falls: holes open through it and it breaks into pieces.
    float apart=fbm(p*2.2-s)-mix(.2,.52,clamp(age/1.1,0.,1.));
    float field=min(lump,apart*1.5),edge=fwidth(field)*.75+1e-4;
    float a=vAlpha*smoothstep(-edge,edge,field)*smoothstep(.8,3.,length(vWorld-cameraPosition));
    if(a<.004)discard;
    // Mostly white, aerated, with the lip's deep blue water showing where it is thickest.
    float white=max(smoothstep(.28,.52,fbm(p*3.+vec2(s,-age*1.4))),1.-smoothstep(0.,.22,field));
    float back=pow(max(dot(normalize(vWorld-cameraPosition),spraySun),0.),4.);
    vec3 water=vec3(.05,.34,.45)*(1.+.8*back);
    // Rounded masses: lit in their middles, shading off toward their torn edges and their undersides.
    float body=smoothstep(0.,.4,field);
    vec3 colour=mix(water,mix(vec3(.74,.83,.9),vec3(.97,.99,1.),body),white*.95)*mix(1.06,.8,vUv.y)*(.82+.22*body);
    gl_FragColor=vec4(colour,a*mix(.93,.97,white));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});followLight(material);
 const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;mesh.visible=false;
 const chunks:(Chunk|undefined)[]=new Array(count);
 let chunkKey='';
 function update(time:number,s:WaveSettings,wind:WindVector=CALM){
  if(!raggedLip(s)||s.secret){mesh.visible=false;return;}
  const key=JSON.stringify(s);if(key!==chunkKey){chunks.fill(undefined);chunkKey=key;}
  let any=false;
  for(let i=0;i<count;i++){
   const life=CHANDELIER.life[0]+random(i+5)*(CHANDELIER.life[1]-CHANDELIER.life[0]);
   const cycle=Math.floor(time/life+random(i+11)),birth=(cycle-random(i+11))*life,age=time-birth;
   let c=chunks[i];
   if(!c||c.cycle!==cycle){
    const r=random(i*7.3+cycle*.917),at=Math.max(0,birth),state=waveLifecycle(at,s),pocket=peelPosition(state.peelTime,s);
    // A share tears off a section pitching down the line ahead of the curl (line-sections.ts), the rest off the curl's.
    const section=random(i*1.9+cycle*.37)<CHANDELIER.sections?waveLineSections(s).find(o=>state.peelTime>o.onset-4&&pocket<o.peak+40):undefined;
    const x=section?section.peak-12+r*24:pocket-(CHANDELIER.from[0]+r*(CHANDELIER.from[1]-CHANDELIER.from[0]));
    const drop=chandelierDrop(x,at,s,random(i*5.1+cycle*.71));
    c={cycle,width:CHANDELIER.width[0]+random(i*3.1+cycle*1.37)*(CHANDELIER.width[1]-CHANDELIER.width[0]),thick:CHANDELIER.thick[0]+random(i*2.3+cycle*.53)*(CHANDELIER.thick[1]-CHANDELIER.thick[0]),
     hold:CHANDELIER.hold[0]+random(i*4.7+cycle*.29)*(CHANDELIER.hold[1]-CHANDELIER.hold[0]),strength:drop?chandelierStrength(x,at,s):0,seed:random(i+cycle*.31),
     x:drop?.x??x,y:drop?.y??0,z:drop?.z??0,vy:drop?.vy??0,vz:drop?.vz??0,floor:drop?.floor??0};
    chunks[i]=c;
   }
   // Its top hangs on, then drops; its foot drops from the start: the chunk stretches as it falls.
   const free=Math.max(0,age-c.hold),topY=c.y+c.vy*age-.5*GRAVITY*free*free,footY=Math.max(c.floor-.4,c.y-c.thick+c.vy*age-.5*GRAVITY*age*age);
   const drift=windDrift(age,.1),x=c.x+wind[0]*drift,z=c.z+c.vz*age+wind[1]*drift;
   const a=c.strength>0?c.strength*smooth(0,.05,age)*smooth(c.floor-.2,c.floor+.8,topY):0;
   const half=c.width*.5*(1+.25*age),height=Math.max(.05,topY-footY);
   for(let v=0;v<4;v++){
    const k=i*4+v,foot=v>=2;
    positions[k*3]=x;positions[k*3+1]=foot?footY:topY;positions[k*3+2]=z;
    halves[k]=half;opacity[k]=a;data[k*3]=c.seed;data[k*3+1]=age;data[k*3+2]=height;
   }
   if(a>.01)any=true;
  }
  mesh.visible=any;
  for(const name of ['position','chandelierHalf','chandelierAlpha','chandelierData'])geometry.attributes[name].needsUpdate=true;
 }
 return {mesh,material,update,dispose(){geometry.dispose();material.dispose();}};
}
