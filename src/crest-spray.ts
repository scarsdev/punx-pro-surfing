import * as THREE from 'three';
import {CALM,windDrift,type WindVector} from './wind';
import {barrelDimensions,peelPosition,sampleTravellingWave,smooth,waveLifecycle,type WaveSettings} from './wave';

// Wind strips the falling leading edge, independently of landing whitewater.
export function crestEmission(x:number,time:number,s:WaveSettings){
 if(time<0)return 0;
 const state=waveLifecycle(time,s),d=peelPosition(state.peelTime,s)-x,b=barrelDimensions(s);
 const settled=smooth(.96,1,state.breaking)*smooth(b.contact,b.closure,d);
 const tip=sampleTravellingWave(x,4/7,time,s),roof=sampleTravellingWave(x,5/7,time,s);
 // Quiet upper curve: feathering fades in after the lip has dropped
 // through roughly one third of the face, strongest on final descent.
 const descent=smooth(.32,.68,(roof[1]-tip[1])/s.height);
 return smooth(.08,.65,state.breaking)*smooth(-16,-3,d)*(1-settled)*descent;
}

export function lipSprayAnchor(x:number,time:number,s:WaveSettings){
 // 4/7 is the outside end of the rounded lip tip, not the roof at 5/7.
 const p=sampleTravellingWave(x,4/7,Math.max(0,time),s);
 return [p[0],p[1],p[2]+.08] as const;
}

export function createCrestSpray(){
 const count=7200,positions=new Float32Array(count*3),alpha=new Float32Array(count),sizes=new Float32Array(count);
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geometry.setAttribute('sprayAlpha',new THREE.BufferAttribute(alpha,1));
 geometry.setAttribute('spraySize',new THREE.BufferAttribute(sizes,1));
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pixelScale:{value:700},tint:{value:new THREE.Color(0xffffff)}},
 vertexShader:`attribute float sprayAlpha,spraySize;uniform float pixelScale;varying float opacity;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
 gl_PointSize=clamp(spraySize*pixelScale/max(.5,-p.z),1.,45.);opacity=sprayAlpha;}`,
 fragmentShader:`varying float opacity;uniform vec3 tint;
 void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;
 float edge=exp(-4.*r)*(1.-smoothstep(.55,1.,r));
 gl_FragColor=vec4(mix(vec3(1.),tint,.15),opacity*edge);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const mesh=new THREE.Points(geometry,material);mesh.frustumCulled=false;
 const random=(n:number)=>{const v=Math.sin(n*127.1+17.7)*43758.5453;return v-Math.floor(v);};
 function update(time:number,s:WaveSettings,pixels:number,wind:WindVector=CALM){
  material.uniforms.pixelScale.value=pixels;
  for(let i=0;i<count;i++){
   const life=.45+random(i+4)*.45,age=((time/life+random(i+11))%1)*life,birth=time-age;
   // Broad initial throwing line, with extra density at the active pocket.
   const pocket=peelPosition(waveLifecycle(birth,s).peelTime,s);
   const x=i<count*.65?pocket-23+random(i+29)*40:i<count*.9?-180+random(i+29)*300:-600+random(i+29)*1200;
   const strength=crestEmission(x,birth,s),a=age/life;
   const p=lipSprayAnchor(x,birth,s);
   const previous=lipSprayAnchor(x,birth-.04,s);
   const fall=Math.max(-4,Math.min(0,(p[1]-previous[1])/.04));
   positions[i*3]=p[0]+age*(.35+random(i+51)*.6);
   // Inherit descent; fine mist hangs briefly above the moving tip rather
   // than forming an upward fountain along the stationary crown.
   positions[i*3+1]=p[1]+fall*age*.3+age*(.15+random(i+61)*.35)-.9*age*age;
   positions[i*3+2]=p[2]+age*(s.waveSpeed/3.6+1.5)-age*age*.5;
   const mist=i%3!==0;
   const drift=windDrift(age,mist?1:.45);
   positions[i*3]+=wind[0]*drift;
   positions[i*3+2]+=wind[1]*drift;
   sizes[i]=(mist?.62:.085)*(1+a*2.5)*Math.sqrt(s.height/4.2);
   alpha[i]=strength*smooth(0,.025,a)*(1-smooth(.6,1,a))*(mist?.58:.8);
  }
  geometry.attributes.position.needsUpdate=true;geometry.attributes.sprayAlpha.needsUpdate=true;geometry.attributes.spraySize.needsUpdate=true;
 }
 return {mesh,update};
}

// Seeded irregular events keep scrubbing reproducible without regular pulses.
export function barrelSpitEvent(time:number){
 const cycle=Math.floor(time/7);
 const rand=(n:number)=>{const h=Math.sin(n*91.37+8.12)*43758.5453;return h-Math.floor(h);};
 const start=cycle*7+.5+rand(cycle+31)*3.5;
 const duration=.8+rand(cycle+71)*1.3;
 const age=time-start;
 const strength=rand(cycle+11)<.25?0:.6+rand(cycle+91)*.8;
 return {age,duration,strength:age>=0&&age<duration?strength:0};
}

export function createBarrelSpit(){
 // Reuse the same soft mist shader; this is a separate small pooled draw.
 const template=createCrestSpray();template.mesh.geometry.dispose();
 const count=1800,positions=new Float32Array(count*3),alpha=new Float32Array(count),sizes=new Float32Array(count);
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geometry.setAttribute('sprayAlpha',new THREE.BufferAttribute(alpha,1));
 geometry.setAttribute('spraySize',new THREE.BufferAttribute(sizes,1));
 const mesh=new THREE.Points(geometry,template.mesh.material);mesh.frustumCulled=false;
 function update(time:number,s:WaveSettings,pixels:number,wind:WindVector=CALM){
  const event=barrelSpitEvent(time),state=waveLifecycle(time,s),b=barrelDimensions(s);
  mesh.visible=event.strength>0&&state.breaking>.99;
  mesh.material.uniforms.pixelScale.value=pixels;
  if(!mesh.visible)return;
  const pocket=peelPosition(state.peelTime,s),progress=event.age/event.duration;
  for(let i=0;i<count;i++){
   const q=(i*.61803398875)%1,r=(i*.41421356237)%1,angle=i*2.39996;
   const travel=progress*(b.depth+10);
   const expansion=1+3*progress;
   const radius=s.height*(.08+.55*progress)*Math.sqrt(q);
   positions[i*3]=pocket-b.contact-b.depth*.65+travel-r*s.height*(1.3+2*progress);
   positions[i*3+1]=s.height*.36+Math.sin(angle)*radius;
   positions[i*3+2]=state.z+b.projection*.6+Math.cos(angle)*radius;
   const drift=windDrift(event.age);
   positions[i*3]+=wind[0]*drift;
   positions[i*3+2]+=wind[1]*drift;
   sizes[i]=s.height*(.06+.12*r)*(1+progress*1.4);
   // Dilute as the plume expands rather than preserving an opaque plug.
   alpha[i]=.085*event.strength*smooth(0,.12,progress)*(1-smooth(.3,1,progress))/(expansion*expansion);
  }
  geometry.attributes.position.needsUpdate=true;geometry.attributes.sprayAlpha.needsUpdate=true;geometry.attributes.spraySize.needsUpdate=true;
 }
 return {mesh,update};
}
