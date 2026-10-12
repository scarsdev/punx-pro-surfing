import * as THREE from 'three';
import {followLight} from './effect-light';
import {barrelDimensions,impactAge,localWaveSettings,peelPosition,sampleTravellingWave,smooth,waveLifecycle,type WaveSettings} from './wave';
import {windDrift,type WindVector} from './wind';
import {performanceWave} from './initial-breaks';

// One pooled draw: independently timed strikes, each with a tall wet core,
// two rolling lobes and a thin fringe. These never enter the contact solver.
export const EXTERIOR_BURSTS=28;
export const EXTERIOR_LOBES=4;
export const EXTERIOR_COUNT=EXTERIOR_BURSTS*EXTERIOR_LOBES;
const random=(n:number)=>{const v=Math.sin(n*73.193+29.731)*43758.5453;return v-Math.floor(v);};
export function exteriorImpactClock(burst:number,time:number,seed=0){
 const period=2.1+random(burst+seed*83)*1.35,phase=random(burst+seed*13+7);
 const cycle=Math.floor(time/period+phase),launch=(cycle-phase)*period;
 return {period,cycle,launch,age:time-launch};
}
export function exteriorImpactBirth(burst:number,launch:number,s:WaveSettings){
 const seed=s.secret?.seed??s.profile?.seed??0,k=burst+seed*97+Math.floor(launch*3)*41;
 const pocket=peelPosition(waveLifecycle(launch,s).peelTime,s),b=barrelDimensions(s,pocket);
 // More mass at the fresh strike. Each strike lands anywhere in its own wide
 // band (bands overlap), so neighbours bunch up and leave gaps like real
 // sections instead of sitting on an evenly spaced row.
 const q=Math.max(0,(burst-.9+random(k)*2.8)/EXTERIOR_BURSTS);
 const behind=5+Math.pow(q,1.35)*b.depth*1.8,x=pocket-b.contact-behind;
 const lip=sampleTravellingWave(x,3/7,launch,s),h=localWaveSettings(s,x).height;
 // Strikes differ in size, and a few fizzle into a small burst.
 const size=.62+.78*random(k+29)**1.4,fizzle=random(k+41)<.16?.35:1;
 return {x,pocket,z:lip[2],h,behind,seed:k,power:(.76+random(k+17)*.46)*fizzle,size,
  landed:smooth(.04,.2,impactAge(x,launch,s))};
}
export function exteriorImpactParticle(index:number,time:number,s:WaveSettings,birth?:ReturnType<typeof exteriorImpactBirth>){
 const burst=Math.floor(index/EXTERIOR_LOBES),lobe=index%EXTERIOR_LOBES;
 const clock=exteriorImpactClock(burst,time,s.secret?.seed??s.profile?.seed),p=birth??exteriorImpactBirth(burst,clock.launch,s);
 const age=clock.age,a=age/clock.period,r=random(p.seed+lobe*37),q=random(p.seed+lobe*61+8);
 // Share the approved explosive silhouette; local face height sets its scale.
 const splashSize=3;
 const scale=p.h/12,rolling=lobe===1||lobe===2,fringe=lobe===3;
 const growth=1-Math.exp(-age*5),settle=1-smooth(.30,.95,a)*.55;
 const taper=1-.58*smooth(14,85,p.behind),power=p.power*taper;
 const size=p.size??1;
 const width=(rolling?8.4+3.4*r:7.4+3.8*r)*(.35+.65*growth)*(1+a*.35)*scale*splashSize*(.8+.2*size);
 // A performance wave's short lip (initial-breaks.ts: Lowers) lands softly: its strike stands lower, the rolling
 // lobes less so (they cover the broken water).
 const plume=s.secret?1:performanceWave(s.profile?.id)?.plume??1,tall=rolling?.5+.5*plume:plume;
 const height=(rolling?3.1+2.0*q:7.8+3.5*q)*(.20+.80*growth)*settle*power*scale*splashSize*size*tall;
 const radius=Math.hypot(width,height)*.5;
 const pocket=peelPosition(waveLifecycle(time,s).peelTime,s),strike=pocket-barrelDimensions(s).contact;
 // Keep the approved giant-set placement and scale the main-wave lead.
 // The entire silhouette stays behind the landed lip.
 const forward=s.secret?5:5*scale;
 // Lobes of one strike spread unevenly along the wave, not stacked on its centre.
 // (A performance wave keeps no tube open behind its lip: its lobes stop short of the landing unevenly, each its own
 // way back, so the strike's front is ragged rather than one ruler-straight edge across the face.)
 const holdBack=plume<1?radius*(.3+.6*random(p.seed+lobe*13+5))+1.4*scale*(random(p.seed+lobe*7+3)-.5):radius;
 const x=Math.min(p.x+forward+(pocket-p.pocket)*.92+(r-.5)*(rolling?5:2.6)*scale,strike-holdBack-.65*scale);
 // Shoreward ejection and gravity act on the same birth event. Keep the
 // underside seated in the wash, instead of floating detached clouds above it.
 const lift=Math.max(0,(rolling?1.3:2.8)*power*tall*age-2.1*age*age)*scale;
 const y=height*.43+.12*scale+lift;
 const shore=(rolling?5.4:3.4)+q*3;
 const z=p.z+s.waveSpeed/3.6*age+.5*scale+shore*age/(1+age*.42)*scale;
 const landed=p.landed*smooth(.01,.08,impactAge(x+radius,time,s));
 const envelope=smooth(0,.045,a)*(1-smooth(.48,.99,a));
 // (Its lobes thin out toward that front instead of ending on a hard line.)
 const front=plume<1?.35+.65*smooth(0,radius*.9,strike-holdBack*.3-x):1;
 const alpha=landed*envelope*(fringe?.24:rolling?.87:.96)*taper*front;
 return {x,y,z,width,height,alpha,age,seed:p.seed+lobe*11,variant:lobe===0||lobe===2?4:Math.floor(random(p.seed+lobe*89+3)*4),
  angle:(r-.5)*.34+Math.sin(age*1.3+q*6)*.06,drift:windDrift(age,fringe?.28:.04),burst};
}

export function createExteriorImpact(tint:THREE.IUniform<THREE.Color>){
 const centres=new Float32Array(EXTERIOR_COUNT*3),sizes=new Float32Array(EXTERIOR_COUNT*3),states=new Float32Array(EXTERIOR_COUNT*4);
 const geometry=new THREE.InstancedBufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
 geometry.setIndex([0,1,2,0,2,3]);geometry.instanceCount=EXTERIOR_COUNT;
 geometry.setAttribute('impactCentre',new THREE.InstancedBufferAttribute(centres,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('impactSize',new THREE.InstancedBufferAttribute(sizes,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('impactState',new THREE.InstancedBufferAttribute(states,4).setUsage(THREE.DynamicDrawUsage));
 const placeholder=new THREE.Texture(),corePlaceholder=new THREE.Texture();let disposed=false;
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,
  uniforms:{tint,atlas:{value:placeholder},ready:{value:0},core:{value:corePlaceholder},coreReady:{value:0}},
  vertexShader:`attribute vec3 impactCentre,impactSize;attribute vec4 impactState;
   varying vec2 vUV;varying vec4 state;varying float eyeFade;
   void main(){vUV=position.xy*.5+.5;state=impactState;
    vec4 centre=modelViewMatrix*vec4(impactCentre,1.);eyeFade=smoothstep(2.,7.,-centre.z);
    float c=cos(impactSize.z),s=sin(impactSize.z);
    centre.xy+=mat2(c,-s,s,c)*(position.xy*impactSize.xy*.5);
    gl_Position=projectionMatrix*centre;
   }`,
  fragmentShader:`uniform sampler2D atlas,core;uniform vec3 tint;uniform float ready,coreReady;
   varying vec2 vUV;varying vec4 state;varying float eyeFade;
   void main(){if(ready<.5||state.z<.002)discard;
    vec2 uv=vUV;uv.x=mix(uv.x,1.-uv.x,step(.5,fract(state.y*.173)));
    // Gentle advection within each independently expanding wet lobe.
    float edge=sin(uv.x*3.14159)*sin(uv.y*3.14159);
    uv+=vec2(sin(uv.y*17.+state.x*2.4+state.y),cos(uv.x*14.-state.x*1.7+state.y))*.012*edge;
    vec4 rect=vec4(0.,.407,.535,.593);
    if(state.w>.5)rect=vec4(.553,.407,.447,.593);
    if(state.w>1.5)rect=vec4(0.,0.,.565,.402);
    if(state.w>2.5)rect=vec4(.58,0.,.42,.414);
    vec4 tex=texture2D(atlas,rect.xy+clamp(uv,0.,1.)*rect.zw);
    if(state.w>3.5&&coreReady>.5){
     // Different crops, mirroring and advection break up the repeated core.
     float crop=.72+.26*fract(state.y*.731),offset=(1.-crop)*fract(state.y*.391);
     tex=texture2D(core,vec2(offset+uv.x*crop,uv.y));
    }
    float margin=smoothstep(0.,.04,uv.x)*(1.-smoothstep(.96,1.,uv.x))*smoothstep(0.,.045,uv.y)*(1.-smoothstep(.975,1.,uv.y));
    float alpha=pow(tex.a,.78)*state.z*eyeFade*margin;if(alpha<.002)discard;
    float luma=dot(tex.rgb,vec3(.25,.6,.15));
    vec3 colour=mix(tex.rgb,vec3(luma),.65)*1.24*mix(vec3(1.),tint,.08);
    gl_FragColor=vec4(colour,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});followLight(material);material.userData.aFrameX='impactCentre.x'; // A-frame clip by billboard centre
 if(typeof document!=='undefined')new THREE.TextureLoader().load('/textures/barrel-exterior-impact.png',texture=>{
  if(disposed){texture.dispose();return;}
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  material.uniforms.atlas.value=texture;material.uniforms.ready.value=1;
 });
 if(typeof document!=='undefined')new THREE.TextureLoader().load('/textures/barrel-exterior-core.png',texture=>{
  if(disposed){texture.dispose();return;}
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  material.uniforms.core.value=texture;material.uniforms.coreReady.value=1;
 });
 const mesh=new THREE.Mesh(geometry,material);mesh.name='Exterior lip impact · wet mass';mesh.frustumCulled=false;
 const births:({cycle:number;origin:ReturnType<typeof exteriorImpactBirth>}|undefined)[]=new Array(EXTERIOR_BURSTS);
 let settingsKey='';
 return {mesh,material,update(time:number,s:WaveSettings,wind:WindVector){
  mesh.visible=waveLifecycle(time,s).breaking>.99;if(!mesh.visible)return;
  const key=JSON.stringify(s);if(key!==settingsKey){births.fill(undefined);settingsKey=key;}
  for(let burst=0;burst<EXTERIOR_BURSTS;burst++){
   const c=exteriorImpactClock(burst,time,s.secret?.seed??s.profile?.seed);let birth=births[burst];
   if(!birth||birth.cycle!==c.cycle){birth={cycle:c.cycle,origin:exteriorImpactBirth(burst,c.launch,s)};births[burst]=birth;}
   for(let lobe=0;lobe<EXTERIOR_LOBES;lobe++){
    const i=burst*EXTERIOR_LOBES+lobe,p=exteriorImpactParticle(i,time,s,birth.origin),k=i*3,j=i*4;
    const strike=peelPosition(waveLifecycle(time,s).peelTime,s)-barrelDimensions(s).contact;
    centres[k]=Math.min(p.x+wind[0]*p.drift,strike-Math.hypot(p.width,p.height)*.5-.3);centres[k+1]=p.y;centres[k+2]=p.z+wind[1]*p.drift;
    sizes[k]=p.width;sizes[k+1]=p.height;sizes[k+2]=p.angle;
    states[j]=p.age;states[j+1]=p.seed;states[j+2]=p.alpha;states[j+3]=p.variant;
   }
  }
  geometry.attributes.impactCentre.needsUpdate=true;geometry.attributes.impactSize.needsUpdate=true;geometry.attributes.impactState.needsUpdate=true;
 },dispose(){disposed=true;placeholder.dispose();corePlaceholder.dispose();if(material.uniforms.core.value!==corePlaceholder)material.uniforms.core.value.dispose();if(material.uniforms.atlas.value!==placeholder)material.uniforms.atlas.value.dispose();geometry.dispose();material.dispose();mesh.removeFromParent();}};
}
