import * as THREE from 'three';
import {followLight} from './effect-light';
import {CALM,windDrift,type WindVector} from './wind';
import {lipTooth,peelPosition,raggedLip,sampleTravellingWaveAt,smooth,travellingWaveColumn,waveLifecycle,type WaveSettings} from './wave';

/**
 * Chandeliers (Beran Island, user Oct 2026: "broken/messy parts of the lip separating and falling away from the lip
 * independently, opposite to a nice smooth clean singular lip"): torn sheets of the throwing lip that pour off its
 * edge and fall on their own across the barrel's mouth and into the tube, white and streaked. Each is a strip of
 * water poured from one spot on the lip's edge (wave.ts RAGGED_LIP breaks only): while it pours it hangs from the
 * lip, then it lets go and falls free, faster than the lip itself and a little behind it, into the tube.
 * - `from`: metres behind the curl (breakDistance) it pours from: the lip's throw, ahead of the curl, to its landing.
 * - `pour`/`fall`: seconds hanging from the lip, then falling free.
 * - `width`: metres along the lip. `lag`: share of the lip's own shoreward speed it keeps (falling back into the tube).
 */
export const CHANDELIER={count:64,rows:8,from:[-9,3] as const,pour:[.4,.9] as const,fall:[.4,.7] as const,width:[.6,2.2] as const,lag:.9};
const GRAVITY=9.81,EDGE_U=.5,FLOOR_U=1/7,SAMPLES=7;

const random=(n:number)=>{const v=Math.sin(n*127.1+17.7)*43758.5453;return v-Math.floor(v);};

/** 0-1: how strongly the lip at x pours chandeliers at this time: where it throws (a full curl, reaching out, not
 * yet landed) and tears (lipTooth), not on whitewater stretches or before the wave has broken. */
export function chandelierStrength(x:number,time:number,s:WaveSettings){
 if(!raggedLip(s)||time<0)return 0;
 const state=waveLifecycle(time,s),c=travellingWaveColumn(x,time,s,state).column;
 return smooth(.96,1,state.breaking)*smooth(.5,.9,c.curl)*smooth(.6,1.6,c.reach)*(1-smooth(c.barrel.contact-1,c.barrel.contact+1,c.distance))*(.35+.65*lipTooth(x,state.peelTime));
}

interface Pour {cycle:number;x:number;width:number;strength:number;seed:number;
 /** The lip's edge at SAMPLES times over the pour (one before and one after, for its velocity), and the water below. */
 edge:Float32Array;floor:number;}

export function createChandeliers(){
 const {count,rows}=CHANDELIER,vertices=count*rows*2;
 const positions=new Float32Array(vertices*3),opacity=new Float32Array(vertices),uv=new Float32Array(vertices*2),seeds=new Float32Array(vertices),indices:number[]=[];
 for(let i=0;i<count;i++)for(let j=0;j<rows;j++){
  const k=(i*rows+j)*2;
  uv.set([0,j/(rows-1),1,j/(rows-1)],k*2);seeds[k]=seeds[k+1]=random(i+.5);
  if(j<rows-1)indices.push(k,k+1,k+2,k+1,k+3,k+2);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('chandelierAlpha',new THREE.BufferAttribute(opacity,1).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 geometry.setAttribute('chandelierSeed',new THREE.BufferAttribute(seeds,1).setUsage(THREE.DynamicDrawUsage));
 geometry.setIndex(indices);
 // Aerated water: white where it is thick, streaked down its length, torn into fingers at its foot and along its
 // sides, the thin parts the lip's blue; brighter with the sun behind it.
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{spraySun:{value:new THREE.Vector3(0,1,0)}},
  vertexShader:`attribute float chandelierAlpha,chandelierSeed;varying float vAlpha,vSeed;varying vec2 vUv;varying vec3 vWorld;
   void main(){vAlpha=chandelierAlpha;vSeed=chandelierSeed;vUv=uv;vWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying float vAlpha,vSeed;varying vec2 vUv;varying vec3 vWorld;uniform vec3 spraySun;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   void main(){
    float s=vSeed*61.;
    float streak=noise(vec2(vUv.x*9.+s,vUv.y*1.2-s))*.6+noise(vec2(vUv.x*23.+s*.7,vUv.y*2.4+s))*.4;
    float sides=1.-smoothstep(.35,1.,abs(vUv.x*2.-1.)+(noise(vec2(vUv.y*4.+s,s))-.5)*.7);
    float foot=1.-smoothstep(.5,1.,vUv.y+(noise(vec2(vUv.x*13.+s,s*.3))-.5)*.8);
    float body=smoothstep(.38,.72,streak);
    float a=vAlpha*sides*foot*(.1+.9*body);
    if(a<.004)discard;
    float back=pow(max(dot(normalize(vWorld-cameraPosition),spraySun),0.),4.);
    vec3 colour=mix(vec3(.42,.70,.80),vec3(.95,.98,1.),smoothstep(.3,.75,streak))*(1.+.45*back);
    gl_FragColor=vec4(colour,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});followLight(material);
 const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;mesh.visible=false;
 const pours:(Pour|undefined)[]=new Array(count);
 let pourKey='';
 const edgeAt=(p:Pour,t:number,birth:number,pour:number,out:number[])=>{
  // The lip's edge at time t of the pour, and its velocity: piecewise linear through the cached samples.
  const q=Math.max(0,Math.min(1,(t-birth)/pour))*(SAMPLES-3)+1,k=Math.min(SAMPLES-3,Math.floor(q)),f=q-k,step=pour/(SAMPLES-3),e=p.edge;
  for(let a=0;a<3;a++){
   out[a]=e[k*3+a]+(e[(k+1)*3+a]-e[k*3+a])*f;
   out[3+a]=((e[(k+1)*3+a]-e[(k-1)*3+a])/(2*step))*(1-f)+((e[(k+2)*3+a]-e[k*3+a])/(2*step))*f;
  }
 };
 const at=[0,0,0,0,0,0];
 function update(time:number,s:WaveSettings,wind:WindVector=CALM){
  if(!raggedLip(s)||s.secret){mesh.visible=false;return;}
  const key=JSON.stringify(s);if(key!==pourKey){pours.fill(undefined);pourKey=key;}
  let any=false,seedsChanged=false;
  for(let i=0;i<count;i++){
   const pour=CHANDELIER.pour[0]+random(i+3)*(CHANDELIER.pour[1]-CHANDELIER.pour[0]),fall=CHANDELIER.fall[0]+random(i+5)*(CHANDELIER.fall[1]-CHANDELIER.fall[0]);
   const life=pour+fall,cycle=Math.floor(time/life+random(i+11)),birth=(cycle-random(i+11))*life,age=time-birth;
   let p=pours[i];
   if(!p||p.cycle!==cycle){
    const r=random(i*7.3+cycle*.917);
    const state=waveLifecycle(Math.max(0,birth),s),pocket=peelPosition(state.peelTime,s);
    const x=pocket-(CHANDELIER.from[0]+r*(CHANDELIER.from[1]-CHANDELIER.from[0]));
    const edge=new Float32Array(SAMPLES*3),step=pour/(SAMPLES-3);
    for(let k=0;k<SAMPLES;k++){
     const t=Math.max(0,birth+(k-1)*step),c=travellingWaveColumn(x,t,s);
     edge.set(sampleTravellingWaveAt(c,EDGE_U),k*3);
    }
    const floor=sampleTravellingWave0(x,birth+pour,s);
    p={cycle,x,width:CHANDELIER.width[0]+random(i*3.1+cycle*1.37)*(CHANDELIER.width[1]-CHANDELIER.width[0]),strength:chandelierStrength(x,Math.max(0,birth),s),seed:random(i+cycle*.31),edge,floor};
    pours[i]=p;
    for(let j=0;j<rows*2;j++)seeds[i*rows*2+j]=p.seed;seedsChanged=true;
   }
   const {width,strength,floor}=p,end=Math.min(age,pour);
   for(let j=0;j<rows;j++){
    // Row 0 is the water leaving the lip now (or as it let go); the last row the first poured.
    const share=j/(rows-1),left=birth+end*(1-share),tau=time-left;
    edgeAt(p,left,birth,pour,at);
    const drift=windDrift(tau,.25);
    const px=at[0]+wind[0]*drift,py=at[1]+at[4]*tau-.5*GRAVITY*tau*tau,pz=at[2]+at[5]*CHANDELIER.lag*tau+wind[1]*drift;
    // Torn: the sheet spreads and skews as it falls.
    const spread=width*(1+.5*tau),skew=(random(i+cycle*.53)-.5)*.6*tau*tau;
    const a=strength*smooth(0,.08,age)*(1-smooth(life-.25,life,age))*smooth(floor-.1,floor+.5,py);
    for(let side=0;side<2;side++){
     const k=(i*rows+j)*2+side;
     positions[k*3]=px+(side-.5)*spread;positions[k*3+1]=py+(side-.5)*skew;positions[k*3+2]=pz;
     opacity[k]=a*.7;
    }
    if(a>.01)any=true;
   }
  }
  mesh.visible=any;
  geometry.attributes.position.needsUpdate=true;geometry.attributes.chandelierAlpha.needsUpdate=true;
  if(seedsChanged)geometry.attributes.chandelierSeed.needsUpdate=true;
 }
 return {mesh,material,update,dispose(){geometry.dispose();material.dispose();}};
}
/** The water's height below the lip at x (the face's foot), where a chandelier hits it. */
function sampleTravellingWave0(x:number,t:number,s:WaveSettings){
 return sampleTravellingWaveAt(travellingWaveColumn(x,Math.max(0,t),s),FLOOR_U)[1];
}
