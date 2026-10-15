import * as THREE from 'three';
import {followLight} from './effect-light';
import {peelPosition,sampleTravellingWave,smooth,waveLifecycle,type WaveSettings} from './wave';
import {CALM,type WindVector} from './wind';

const rand=(n:number)=>{const x=Math.sin(n*127.1+17.7)*43758.5453;return x-Math.floor(x);};
const lerp=(r:readonly [number,number],t:number)=>r[0]+(r[1]-r[0])*t;

/**
 * V4 · LV curtain's crest mist (water-v5.ts; the user, Oct 2026, of Louis Vuitton's SS27 wave: "add the inner wall
 * scales and the crest mist too"). In the clip a thin haze streams back off the crest top all along the wave, rising
 * slowly as it goes. Here: puffs born on the crest, from `behind` m behind the curl to `ahead` m ahead of it (crowded
 * by the curl), each living `life` s; rising at `rise` m/s and drifting back over the crest, offshore, at `back` m/s
 * (the wave carries them shoreward as it goes); `size` m across as they leave it (wider than tall: streaming back),
 * swelling `grow` times by their end, at most `alpha` thick. Born just shoreward of the crest's top, so they hang over
 * it as in the clip rather than hiding behind it; warm cream, the sunlit haze against the sky.
 */
export const CREST_MIST={count:220,life:[2.2,4] as const,behind:25,ahead:160,rise:[.25,.7] as const,back:[1.2,2.6] as const,
 size:[1.8,3.4] as const,grow:2.6,alpha:.55};

/** One puff's life (deterministic: scrubbing the timeline needs no history). */
export function mistLife(index:number,time:number){
 const life=lerp(CREST_MIST.life,rand(index+401));
 const clock=time/life+rand(index+613),cycle=Math.floor(clock);
 const birth=(cycle-rand(index+613))*life,age=time-birth;
 return {life,age,birth,progress:age/life,seed:index+cycle*7919};
}
/** The crest's top at x (wave-local): the highest of the crest's samples, from the lip's tip over to the back. */
export function crestTop(x:number,time:number,s:WaveSettings){
 let best:[number,number,number]=[x,-Infinity,0];
 for(const u of [2.5/7,3/7,3.5/7,4/7,4.5/7,5/7]){const p=sampleTravellingWave(x,u,Math.max(0,time),s);if(p[1]>best[1])best=[p[0],p[1],p[2]];}
 return best;
}
/** Where the puff `index` was born and how strong, at its birth (only the wave's own shape: cached per life). */
function mistLaunch(index:number,birth:number,seed:number,s:WaveSettings){
 const state=waveLifecycle(birth,s),pocket=peelPosition(state.peelTime,s);
 const f=Math.pow((index+rand(seed+7))/CREST_MIST.count,1.6);
 const x=pocket-CREST_MIST.behind+(CREST_MIST.behind+CREST_MIST.ahead)*f;
 const strength=birth<0||s.secret?0:smooth(.08,.65,state.breaking)*(1-smooth(CREST_MIST.ahead*.55,CREST_MIST.ahead,x-pocket));
 return {base:crestTop(x,birth,s),strength};
}
/** A puff as it is at this time: where (wave-local), its size and how thick. */
export function mistPuff(index:number,time:number,s:WaveSettings,wind:WindVector=CALM,launch?:ReturnType<typeof mistLaunch>){
 const e=mistLife(index,time),l=launch??mistLaunch(index,e.birth,e.seed,s);
 const r=rand(e.seed+29),grow=1+(CREST_MIST.grow-1)*e.progress;
 return {x:l.base[0]+wind[0]*e.age*.35+Math.sin(e.seed)*e.age*.15,
  y:l.base[1]+.35+e.age*lerp(CREST_MIST.rise,r),
  z:l.base[2]+.6+e.age*(s.waveSpeed/3.6-lerp(CREST_MIST.back,rand(e.seed+43)))+wind[1]*e.age*.35,
  width:lerp(CREST_MIST.size,rand(e.seed+11))*grow,height:lerp(CREST_MIST.size,rand(e.seed+11))*.45*grow,
  alpha:CREST_MIST.alpha*l.strength*smooth(0,.15,e.progress)*(1-smooth(.45,1,e.progress))*(.6+.4*rand(e.seed+53)),
  seed:rand(e.seed+91),seedKey:e.seed};
}

export function createCrestMist(){
 const count=CREST_MIST.count,centres=new Float32Array(count*12),corners=new Float32Array(count*8),data=new Float32Array(count*16),indices:number[]=[];
 for(let i=0;i<count;i++){corners.set([-1,-1,1,-1,-1,1,1,1],i*8);const k=i*4;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(centres,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('uv',new THREE.BufferAttribute(corners,2));
 geometry.setAttribute('mistData',new THREE.BufferAttribute(data,4).setUsage(THREE.DynamicDrawUsage));geometry.setIndex(indices);
 // Soft, torn haze: thinner toward its edges, fraying into wisps, faded right at the camera (in the tube).
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:`attribute vec4 mistData;varying vec2 mistUv;varying float mistAlpha,mistSeed;
   void main(){mistUv=uv;mistAlpha=mistData.z;mistSeed=mistData.w;
    vec4 p=modelViewMatrix*vec4(position,1.);mistAlpha*=smoothstep(2.5,9.,-p.z);
    float a=(mistSeed-.5)*.5;p.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*(uv*mistData.xy*.5);
    gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying vec2 mistUv;varying float mistAlpha,mistSeed;
   float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   void main(){vec2 p=mistUv;float s=mistSeed*97.;
    float n=.6*noise(p*2.2+s)+.3*noise(p*5.1+s*1.7)+.1*noise(p*11.+s*2.3);
    float r=length(p*vec2(1.,1.15));
    float body=(1.-smoothstep(.25,1.,r+(n-.5)*.55))*(.35+.65*n);
    if(body*mistAlpha<.003)discard;
    gl_FragColor=vec4(vec3(1.,.96,.9),mistAlpha*body);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});followLight(material);
 const mesh=new THREE.Mesh(geometry,material);mesh.name='LV crest mist';mesh.frustumCulled=false;mesh.visible=false;
 // Where each puff was born is fixed for its life: only re-asked when a new life starts or the wave changes.
 const cache:({seed:number;launch:ReturnType<typeof mistLaunch>}|undefined)[]=new Array(count);let cachedSettings='';
 function update(time:number,s:WaveSettings,wind:WindVector=CALM){
  const key=JSON.stringify(s);if(key!==cachedSettings){cache.fill(undefined);cachedSettings=key;}
  for(let i=0;i<count;i++){
   const e=mistLife(i,time);let c=cache[i];
   if(!c||c.seed!==e.seed){c={seed:e.seed,launch:mistLaunch(i,e.birth,e.seed,s)};cache[i]=c;}
   const p=mistPuff(i,time,s,wind,c.launch);
   for(let j=0;j<4;j++){centres.set([p.x,p.y,p.z],i*12+j*3);data.set([p.width,p.height,p.alpha,p.seed],i*16+j*4);}
  }
  geometry.attributes.position.needsUpdate=true;geometry.attributes.mistData.needsUpdate=true;
 }
 return {mesh,material,update,dispose(){geometry.dispose();material.dispose();}};
}
