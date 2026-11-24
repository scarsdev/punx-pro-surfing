import * as THREE from 'three';
import {followLight} from './effect-light';
import {barrelDimensions,breakDistance,peelPosition,smooth,waveLifecycle,sampleTravellingWave,travellingWaveColumn,sampleTravellingWaveAt,waveOpportunity,type WaveSettings} from './wave';
import {CALM,type WindVector} from './wind';
import {crestEmission,lipSprayAnchor} from './crest-spray';

const rand=(n:number)=>{const x=Math.sin(n*127.1+17.7)*43758.5453;return x-Math.floor(x);};
/** Keep aerosol around the throwing edge, without a bright veil hiding the
 * rider. The leading steep shoulder and broken whitewater retain their spray. */
export function curtainAerosolScale(distance:number,s:WaveSettings|number,birthDistance=distance){
 const contact=typeof s==='number'?s:barrelDimensions(s).contact;
 const at=(d:number)=>1-.82*smooth(-2,0,d)*(1-smooth(contact,contact+4,d));
 // Once thinned in the viewing window, an old wisp must not brighten again
 // as the pocket overtakes it. Newly born impact mist still has full density.
 const crossed=Math.min(distance,birthDistance)<=contact&&Math.max(distance,birthDistance)>=0;
 return Math.min(at(distance),at(birthDistance),crossed?.18:1);
}
/** Independent deterministic lifetimes: timeline scrubbing needs no simulation history. */
export function featherLife(index:number,time:number,mist=false){
 const life=(mist?1.6:.8)+rand(index+301)*(mist?1.2:.9);
 const clock=time/life+rand(index+513),cycle=Math.floor(clock);
 const birth=(cycle-rand(index+513))*life,age=time-birth,progress=age/life;
 return {life,age,birth,progress,seed:index+cycle*7919,
  fade:smooth(0,.12,progress)*(1-smooth(.62,1,progress))};
}
/** Metres ahead of the barrel at birth: smooth taper, never a stepped haircut. */
export function featherHeightScale(aheadMetres:number){return .3+.7*Math.exp(-.055*Math.max(0,aheadMetres));}
/** Shoulder activity follows the upper face's actual inclination. Keep 20–50%
 * while it is steep; only a rounding/flattening wall switches it off. */
export function leadingLipActivity(x:number,time:number,s:WaveSettings){
 if(time<0)return 0;
 // (Ahead of the front breaking it: the curl, or a section down the line feathering before it pitches.)
 const state=waveLifecycle(time,s),ahead=-breakDistance(x,state.peelTime,s);
 const column=travellingWaveColumn(x,time,s,state),lower=sampleTravellingWaveAt(column,1.42/7),mid=sampleTravellingWaveAt(column,1.58/7),upper=sampleTravellingWaveAt(column,1.74/7);
 const slope=Math.max(Math.abs(mid[1]-lower[1])/Math.max(.001,Math.abs(mid[2]-lower[2])),
  Math.abs(upper[1]-mid[1])/Math.max(.001,Math.abs(upper[2]-mid[2])));
 const wall=smooth(.45,.7,slope),shoulder=(.2+.3*smooth(.7,3,slope))*wall;
 const near=1-smooth(0,4,ahead);
 const cue=waveOpportunity(x,time,s);
 return smooth(.08,.65,state.breaking)*(shoulder+(1-shoulder)*near)*(1+cue.strength*(cue.kind==='air'?1.15:.55));
}
function emissionLaunch(index:number,event:ReturnType<typeof featherLife>,s:WaveSettings,leading:number){
 const state=waveLifecycle(event.birth,s),pocket=peelPosition(state.peelTime,s);
 // Cover the whole rendered leading crest, with denser spacing near the rider.
 // This has no 30m cutoff: a steep distant shoulder can retain its spray.
 const fraction=(index+rand(event.seed+7))/leading,reach=s.profile?600:Math.max(1,600-pocket);
 const ahead=8*Math.expm1(Math.log1p(reach/8)*fraction);
 const x=index<leading?pocket+ahead:pocket-18+rand(event.seed+7)*18;
 return {base:lipSprayAnchor(x,event.birth,s),strength:index<leading?1.3*leadingLipActivity(x,event.birth,s):crestEmission(x,event.birth,s),
  heightScale:featherHeightScale(x-pocket),birthDistance:pocket-x};
}
function emission(index:number,time:number,s:WaveSettings,mist=false,leading=480,seedOffset=0){
 const event=featherLife(index+seedOffset,time,mist);
 return {...event,...emissionLaunch(index,event,s,leading)};
}
/** A crumbling lip's feathering rides its lip (Beran's; the user, Oct 2026: "they should be feathering off the falling
 * lip line not mid-way across the heaving barrel ceiling"): from `behind` m behind the curl to `ahead` m ahead of it, a
 * ribbon's root is where the lip's outer tip is now, read off a table `step` m apart along the line. (Rooted where it
 * was born, a ribbon was left stranded across the outside of the barrel as the lip threw on and dropped metres.) */
export const LIP_FEATHER={behind:45,ahead:80,step:1} as const;
/** `fierce`: a crumbling lip's feathering (wave.ts RAGGED_LIP, Beran's): wider, brighter, denser ribbons (1: as drawn).
 * `root`: where the lip it rides is now (LIP_FEATHER), in place of where it was born. */
function livingFeather(e:ReturnType<typeof emission>,t:number,s:WaveSettings,wind:WindVector,fierce=1,root?:readonly number[]){
 const seed=e.seed,phase=e.age*(1.7+rand(seed+12))+seed*2.4;
 const height=(s.secret?1.45:3.8)*s.height*(.10+.12*rand(seed+30))*(.8+.2*Math.sin(seed))*(.65+.35*smooth(0,.25,e.progress));
 const spread=t*t,drift=e.age*e.age*.22,widthScale=Math.sqrt(e.heightScale);
 return {x:e.base[0]+wind[0]*drift+Math.sin(phase+t*3)*.24*spread*widthScale,
  y:(root?root[1]:e.base[1])+(e.age*.38+height*t-.25*spread)*e.heightScale,
  // Inherit launch velocity so the moving sheet does not immediately swallow
  // newborn spray. The birth anchor stays fixed; peel motion is never followed (riding a lip, the lip carries it).
  z:(root?root[2]:e.base[2]+e.age*s.waveSpeed/3.6)+wind[1]*drift-1.8*(.45+rand(seed+60)*.65)*spread*widthScale,
  width:3*fierce*(.035+.055*rand(seed+22))*(1-t*.94)*Math.sqrt(s.height/4.2)*widthScale,
  alpha:Math.min(.34*fierce,e.strength*1.05*fierce*(.18+.22*rand(seed+90))*Math.sin(Math.PI*t))*e.fade};
}
export function lipMistSample(index:number,time:number,s:WaveSettings,wind:WindVector=CALM){
 const p=livingMist(emission(index,time,s,true),s,wind);
 p.alpha*=curtainAerosolScale(peelPosition(waveLifecycle(time,s).peelTime,s)-p.x,s,p.birthDistance);
 return p;
}
function livingMist(e:ReturnType<typeof emission>,s:WaveSettings,wind:WindVector){
 const giant=s.secret?1:0;
 const drift=e.age*e.age*.35,lift=.4+.6*Math.sqrt(e.heightScale);
 return {x:e.base[0]+wind[0]*drift+Math.sin(e.seed)*e.age*.2+giant*e.age*(1.8+Math.sin(e.seed*.3)),
  y:e.base[1]+e.age*(.9+.4*rand(e.seed+37))*lift,
  z:e.base[2]+e.age*s.waveSpeed/3.6+wind[1]*drift-giant*e.age*1.6,
  width:(1.4+rand(e.seed+11)*1.4)*(1+e.progress*.9)*(1+giant*.55),
  height:(.42+rand(e.seed+23)*.42)*(1+e.progress*1.2)*lift*(1+giant*1.5),
  alpha:Math.min(.24,e.strength*.21)*e.fade*(1-giant*.45),seed:rand(e.seed+91),birth:e.birth,birthDistance:e.birthDistance};
}
/** Short-lived, sub-wisp streaks; no round foam beads on the unbroken shoulder. */
export function fineLipSpraySample(index:number,time:number,s:WaveSettings,wind:WindVector=CALM){
 const p=livingFineSpray(emission(index,time,s,false,240,1700),s,wind);
 p.alpha*=curtainAerosolScale(peelPosition(waveLifecycle(time,s).peelTime,s)-p.x,s,p.birthDistance);
 return p;
}
function livingFineSpray(e:ReturnType<typeof emission>,s:WaveSettings,wind:WindVector){
 const drift=e.age*e.age*.4;
 return {x:e.base[0]+wind[0]*drift+Math.sin(e.seed)*e.age*.35,
  y:e.base[1]+(e.age*(.65+rand(e.seed+37)*.75)-e.age*e.age*.2)*e.heightScale,
  z:e.base[2]+e.age*s.waveSpeed/3.6+wind[1]*drift-e.age*.25,
  width:(.07+rand(e.seed+11)*.09)*(1+e.progress*.5),
  height:(.012+rand(e.seed+23)*.014)*(1+e.progress*.5),
  alpha:Math.min(.25,e.strength*.20)*e.fade,seed:rand(e.seed+91),birth:e.birth,life:e.life,birthDistance:e.birthDistance};
}
/** Art-directed feathering, not fluid spray. Reproducible under timeline scrubbing. */
export function featherSample(index:number,t:number,time:number,s:WaveSettings,wind:WindVector=CALM,enhanced=false){
 if(enhanced){
  const e=emission(index,time,s),p=livingFeather(e,t,s,wind);
  p.alpha*=curtainAerosolScale(peelPosition(waveLifecycle(time,s).peelTime,s)-p.x,s,e.birthDistance);
  return p;
 }
 const state=waveLifecycle(time,s),pocket=peelPosition(state.peelTime,s);
 // Preserve the earlier V3 treatment when V5 is not selected.
 const x=index<240?pocket-18+rand(index+7)*48:-180+rand(index+7)*300;
 const active=crestEmission(x,time,s);
 const base=lipSprayAnchor(x,time,s);
 const phase=time*(1.7+rand(index+12)) + index*2.4;
 const height=s.height*(.10+.12*rand(index+30))*(.8+.2*Math.sin(phase));
 const spread=t*t;
 const drift=.18;
 return {x:base[0]+(Math.sin(phase)*.22+wind[0]*drift)*spread,
  y:base[1]+height*t-.25*t*t,
  z:base[2]-(.45+rand(index+60)*.65)*spread+wind[1]*drift*spread,
  width:(.035+.055*rand(index+22))*(1-t*.94)*Math.sqrt(s.height/4.2),
  alpha:Math.min(.9,active*(.18+.22*rand(index+90))*Math.sin(Math.PI*t)*(.8+.2*Math.sin(phase+t*7)))};
}

export function createArcadeCrest(){
 const count=720,segments=6,vertices=count*(segments+1)*2;
 const positions=new Float32Array(vertices*3),opacity=new Float32Array(vertices),uv=new Float32Array(vertices*2),indices:number[]=[];
 for(let i=0;i<count;i++)for(let j=0;j<=segments;j++){
  const k=(i*(segments+1)+j)*2;
  uv[k*2]=0;uv[k*2+1]=j/segments;uv[(k+1)*2]=1;uv[(k+1)*2+1]=j/segments;
  if(j<segments)indices.push(k,k+1,k+2,k+1,k+3,k+2);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('featherAlpha',new THREE.BufferAttribute(opacity,1).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.setIndex(indices);
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:`attribute float featherAlpha;varying float opacity;varying vec2 featherUv;
   void main(){opacity=featherAlpha;featherUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying float opacity;varying vec2 featherUv;
   void main(){float edge=1.-pow(abs(featherUv.x*2.-1.),1.3);
    gl_FragColor=vec4(vec3(.91,.98,1.),opacity*edge);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});followLight(material);
 const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;mesh.visible=false;
 // Wide, ragged translucent veils, not circular point sprites. As a child,
 // mist follows the mirrored wave and is excluded with its parent from depth.
 // Mist and fine spray share one pooled draw and the existing soft-depth shader.
 const mistCount=720,fineCount=360,airCount=mistCount+fineCount,mistGeometry=new THREE.BufferGeometry(),mistIndices:number[]=[];
 const centres=new Float32Array(airCount*12),corners=new Float32Array(airCount*8),data=new Float32Array(airCount*16);
 for(let i=0;i<airCount;i++){
  corners.set([-1,-1,1,-1,-1,1,1,1],i*8);
  const k=i*4;mistIndices.push(k,k+1,k+2,k+1,k+3,k+2);
 }
 mistGeometry.setAttribute('position',new THREE.BufferAttribute(centres,3).setUsage(THREE.DynamicDrawUsage));
 mistGeometry.setAttribute('uv',new THREE.BufferAttribute(corners,2));
 mistGeometry.setAttribute('mistData',new THREE.BufferAttribute(data,4).setUsage(THREE.DynamicDrawUsage));mistGeometry.setIndex(mistIndices);
 // View-space billboards keep their winding when the parent wave is mirrored.
 const mistMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{tubeAerosol:{value:0},night:{value:0}},
  vertexShader:`attribute vec4 mistData;uniform float tubeAerosol;varying vec2 mistUv;varying float mistAlpha,mistSeed;
   void main(){mistUv=uv;mistAlpha=mistData.z;mistSeed=mistData.w;
    vec4 p=modelViewMatrix*vec4(position,1.);mistAlpha*=mix(1.,smoothstep(3.,12.,-p.z),tubeAerosol);vec2 q=uv*mistData.xy;
    float a=(mistSeed-.5)*.65;p.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
    gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying vec2 mistUv;varying float mistAlpha,mistSeed;uniform float night;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   void main(){vec2 p=mistUv;float n=noise(p*3.+mistSeed*91.);
    float ragged=1.-smoothstep(.2,.95,abs(p.y+(n-.5)*.35));
    float edge=(1.-smoothstep(.25,1.,abs(p.x)))*ragged;
    // (By moonlight it all but goes: lit, the mist blown off the crest down the line read as a beam over the glowing sea,
    // even at a fifth of its day alpha, so many veils overlap.)
    gl_FragColor=vec4(vec3(.91,.98,1.),mistAlpha*edge*(.35+.65*n)*(1.-.96*night));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});followLight(mistMaterial);
 const mist=new THREE.Mesh(mistGeometry,mistMaterial);mist.frustumCulled=false;mesh.add(mist);
 // Lip position and face inclination are fixed at birth. Re-query only on a
 // new life/settings change, not on every frame of every airborne particle.
 const launchCache:({seed:number;launch:ReturnType<typeof emissionLaunch>}|undefined)[]=new Array(count+airCount);
 let cachedSettings='';
 function pooledEmission(slot:number,index:number,time:number,s:WaveSettings,isMist=false,leading=480,seedOffset=0){
  const event=featherLife(index+seedOffset,time,isMist);
  let cached=launchCache[slot];
  if(!cached||cached.seed!==event.seed){cached={seed:event.seed,launch:emissionLaunch(index,event,s,leading)};launchCache[slot]=cached;}
  return {...event,...cached.launch};
 }
 // The lip's outer tip now, every LIP_FEATHER.step m around the curl (height, shoreward), for ribbons riding it.
 const lipRows=Math.round((LIP_FEATHER.behind+LIP_FEATHER.ahead)/LIP_FEATHER.step)+1,lipTable=new Float32Array(lipRows*2),lipRoot=[0,0,0];
 let lipStart=0;
 function lipRootAt(x:number){
  const f=(x-lipStart)/LIP_FEATHER.step;if(!(f>=0&&f<=lipRows-1))return undefined;
  const k=Math.min(lipRows-2,Math.floor(f)),w=f-k;
  lipRoot[0]=x;lipRoot[1]=lipTable[k*2]+(lipTable[k*2+2]-lipTable[k*2])*w;lipRoot[2]=lipTable[k*2+1]+(lipTable[k*2+3]-lipTable[k*2+1])*w;
  return lipRoot;
 }
 /** `onLip`: the ribbons ride the lip (LIP_FEATHER: Beran's crumbling lip). */
 /** `amount` (0-1): how much of the enhanced feathering there is: that share of the ribbons, fainter, and the mist and
  * fine spray thinned with them (V6 · Reef in light air: crest-spray.ts reefFeatherWind). */
 function update(time:number,s:WaveSettings,wind:WindVector=CALM,enhanced=false,fierce=1,onLip=false,amount=1){
  const strands=enhanced?Math.round(count*Math.max(0,Math.min(1,amount))):360,faint=enhanced?.45+.55*amount:1;
  const pocket=peelPosition(waveLifecycle(time,s).peelTime,s);
  const contact=barrelDimensions(s).contact;
  const settingsKey=JSON.stringify(s);
  if(settingsKey!==cachedSettings){launchCache.fill(undefined);cachedSettings=settingsKey;}
  mist.visible=enhanced;mistMaterial.uniforms.tubeAerosol.value=s.secret?1:0;
  geometry.setDrawRange(0,strands*segments*6);
  const riding=enhanced&&onLip&&time>=0;
  if(riding){
   lipStart=Math.floor(pocket)-LIP_FEATHER.behind;
   for(let k=0;k<lipRows;k++){const a=lipSprayAnchor(lipStart+k*LIP_FEATHER.step,time,s);lipTable[k*2]=a[1];lipTable[k*2+1]=a[2];}
  }
  for(let i=0;i<strands;i++){
   // One wave/contact query per strand, not one per ribbon vertex.
   const event=enhanced?pooledEmission(i,i,time,s):undefined;
   const root=riding?lipRootAt(event!.base[0]):undefined;
   for(let j=0;j<=segments;j++){
    const p=event?livingFeather(event,j/segments,s,wind,fierce,root):featherSample(i,j/segments,time,s,wind);
    for(let side=0;side<2;side++){
     const k=(i*(segments+1)+j)*2+side;
     positions[k*3]=p.x+(side-.5)*p.width;positions[k*3+1]=p.y;positions[k*3+2]=p.z;opacity[k]=p.alpha*faint*(enhanced?curtainAerosolScale(pocket-p.x,contact,event!.birthDistance):1);
    }
   }
  }
  if(enhanced)for(let i=0;i<airCount;i++){
   const p=i<mistCount?livingMist(pooledEmission(count+i,i,time,s,true),s,wind):
    livingFineSpray(pooledEmission(count+i,i-mistCount,time,s,false,240,1700),s,wind);
   const veil=curtainAerosolScale(pocket-p.x,contact,p.birthDistance)*amount;
   for(let j=0;j<4;j++){centres.set([p.x,p.y,p.z],i*12+j*3);data.set([p.width,p.height,p.alpha*veil,p.seed],i*16+j*4);}
  }
  mistGeometry.attributes.position.needsUpdate=true;mistGeometry.attributes.mistData.needsUpdate=true;
  geometry.attributes.position.needsUpdate=true;geometry.attributes.featherAlpha.needsUpdate=true;
 }
 return {mesh,mistMaterial,update,dispose(){geometry.dispose();material.dispose();mistGeometry.dispose();mistMaterial.dispose();}};
}
