import * as THREE from 'three';
import {followLight} from './effect-light';
import {barrelDimensions,localWaveSettings,peelPosition,sampleTravellingWave,smooth,waveLifecycle,type WaveSettings} from './wave';
import {windDrift,type WindVector} from './wind';
import {INTERIOR_SURGE_COUNT,INTERIOR_LOBES,interiorSurgeBirth,interiorSurgeClock,interiorSurgeParticle} from './barrel-interior-surge';

const random=(n:number)=>{const r=Math.sin(n*127.17+31.8)*43758.5453;return r-Math.floor(r);};

/** Render-only entrained water. The dense strike rolls beside the curtain;
 * rebounding wisps expand and lose density as they travel through the tube. */
export function barrelImpactCloud(index:number,time:number,s:WaveSettings){
 const r=random(index+1),q=random(index+91),rebound=index%3!==0,core=index%3===1;
 const life=1.5+r*1.2,phase=time/life+random(index+17),a=phase-Math.floor(phase),age=a*life;
 const launch=time-age,pocket=peelPosition(waveLifecycle(launch,s).peelTime,s),b=barrelDimensions(s,pocket);
 const originX=pocket-b.contact-r*b.depth*(rebound?.22:.65);
 const tip=sampleTravellingWave(originX,3/7,launch,s),h=localWaveSettings(s,originX).height,scale=Math.sqrt(h/12);
 const pulse=.72+.28*Math.sin(launch*3.2+Math.floor(index/9)*2.1)**2;
 const x=originX+age*(core?s.speed*.88:rebound?s.speed+.5+q*4:s.speed*.65);
 const z=tip[2]+s.waveSpeed/3.6*age+(rebound?-1:1)*(core?.4+q*.8:rebound?1.3+q*1.7:3+q*4)*age/(1+.25*age)*scale;
 const y=.35+Math.sin(Math.min(Math.PI*.92,age*1.15))*(core?1.1+q*.8:rebound?1.1+q*1.6:3+q*2)*scale;
 const fade=smooth(0,.06,a)*(1-smooth(.5,1,a));
 return {x,y,z,width:(core?3.2+age*1.2:3.4+age*2.2)*scale,height:(core?2+age*.8:2.6+age*1.5)*scale,
  angle:(q-.5)*1.8+age*(rebound?.23:-.18),alpha:fade*pulse*(core?.3:rebound?.075:.18)/(1+age*age*.6),
  age,seed:r*57,drift:windDrift(age,.35),rebound,core};
}

/** Camera-facing sheets with advected multi-scale density, not round sprites.
 * Geometry is pooled and depth-tested. It never participates in contact. */
export function createBarrelImpactClouds(tint:THREE.IUniform<THREE.Color>){
 const wisps=144,count=wisps+INTERIOR_SURGE_COUNT,centres=new Float32Array(count*3),sizes=new Float32Array(count*3),states=new Float32Array(count*4);
 const geometry=new THREE.InstancedBufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
 geometry.setIndex([0,1,2,0,2,3]);geometry.instanceCount=count;
 geometry.setAttribute('cloudCentre',new THREE.InstancedBufferAttribute(centres,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('cloudSize',new THREE.InstancedBufferAttribute(sizes,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('cloudState',new THREE.InstancedBufferAttribute(states,4).setUsage(THREE.DynamicDrawUsage));
 const splash=new THREE.Texture(),splashAtlas=new THREE.Texture();let disposed=false;
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,
  uniforms:{tint,splash:{value:splash},splashReady:{value:0},splashAtlas:{value:splashAtlas},atlasReady:{value:0},eyeRange:{value:new THREE.Vector2(3,10)}},
  vertexShader:`attribute vec3 cloudCentre,cloudSize;attribute vec4 cloudState;
   uniform vec2 eyeRange;varying vec2 cloudUV;varying vec4 state;varying float eyeFade;
   void main(){cloudUV=position.xy;state=cloudState;
    vec4 centre=modelViewMatrix*vec4(cloudCentre,1.);eyeFade=smoothstep(eyeRange.x,eyeRange.y,-centre.z);
    float c=cos(cloudSize.z),s=sin(cloudSize.z);vec2 p=mat2(c,-s,s,c)*(position.xy*cloudSize.xy*.5);
    centre.xy+=p;gl_Position=projectionMatrix*centre;
   }`,
  fragmentShader:`uniform vec3 tint;uniform sampler2D splash,splashAtlas;uniform float splashReady,atlasReady;varying vec2 cloudUV;varying vec4 state;varying float eyeFade;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
   float fbm(vec2 p){return .55*noise(p)+.28*noise(p*2.03+13.)+.12*noise(p*4.17-9.)+.05*noise(p*8.3);}
   float density(vec2 p){
    float age=state.x,seed=state.y;
    vec2 uv=p*2.4+vec2(seed,-age*.75);
    vec2 curl=vec2(fbm(uv*.73+age*.2),fbm(uv*.69+vec2(11.,age*.31)))-.5;
    float n=fbm(uv+curl*2.6);
    // Asymmetric torn perimeter, with no circular point-sprite outline.
    float body=1.-dot(p*vec2(.84,1.),p*vec2(.84,1.));
    float boundary=1.-smoothstep(.67,.99,max(abs(p.x),abs(p.y)));
    return smoothstep(.12,.58,body+(n-.52)*2.1)*(.14+.86*n)*boundary;
   }
   void main(){float d=density(cloudUV),alpha=state.z*d*eyeFade;
    // Dense wet cores, with fine torn spray in the perimeter. The light and
    // self-shadow vary over the same advected density as the silhouette.
    vec2 detailUV=cloudUV*46.+vec2(state.y,-state.x*3.2);
    detailUV+=vec2(fbm(detailUV*.16),fbm(detailUV*.19+17.))*4.;
    float fine=noise(detailUV)+.4*noise(detailUV*2.7);
    float wet=smoothstep(.2,.67,d);
    alpha=mix(alpha,state.z*(1.-exp(-d*3.5))*eyeFade,step(1.5,state.w));
    alpha*=mix(.4,1.,smoothstep(.2,.85,fine));
    float shadow=clamp(density(cloudUV+vec2(.16,.22))-d+.38,0.,1.);
    vec3 shade=mix(vec3(.31,.55,.59),vec3(.88,.96,.96),clamp(.88-shadow+cloudUV.y*.1,.2,1.));
    shade=mix(shade,shade*1.18,min(1.,state.w));
    if(state.w>1.5){
     float light=clamp(.50+cloudUV.y*.13+(fine-.6)*.42-shadow*.3+wet*.2,.22,.98);
     shade=mix(vec3(.18,.42,.48),vec3(1.05,1.10,1.09),light);
     if(splashReady>.5){
      vec2 uv=cloudUV*.5+.5;
      uv.x=mix(uv.x,1.-uv.x,step(.5,fract(state.y*.173)));
      // Small flow deformation keeps the fine sheet moving within each
      // expanding, rotating ballistic lobe. Transparent margins stay empty.
      vec2 warp=vec2(fbm(uv*7.+state.x*.35),fbm(uv*9.-state.x*.4+19.))-.5;
      uv+=warp*.045*sin(uv.y*3.14159);
      vec4 tex=texture2D(splash,uv);
      // Distinct authored silhouettes, selected once per lobe at birth.
      // Normalised bounds isolate the four independently shaped atlas tiles.
      float variant=floor(state.w-2.);
      if(atlasReady>.5&&variant>.5){
       vec4 rect=vec4(0.,.49,.563,.38);
       if(variant>1.5)rect=vec4(.57,.46,.40,.54);
       if(variant>2.5)rect=vec4(0.,.015,.5,.478);
       if(variant>3.5)rect=vec4(.50,.015,.495,.447);
       tex=texture2D(splashAtlas,rect.xy+clamp(uv,0.,1.)*rect.zw);
       tex.a*=smoothstep(0.,.025,uv.x)*smoothstep(0.,.025,uv.y)
        *(1.-smoothstep(.975,1.,uv.x))*(1.-smoothstep(.975,1.,uv.y));
      }
      float luminous=dot(tex.rgb,vec3(.25,.6,.15));
      shade=mix(tex.rgb,vec3(luminous),.55)*1.65;
      alpha=tex.a*state.z*eyeFade;
     }
    }
    if(alpha<.002)discard;
    gl_FragColor=vec4(shade*mix(vec3(1.),tint,.12),alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});followLight(material);material.userData.aFrameX='cloudCentre.x'; // A-frame clip by billboard centre
 if(typeof document!=='undefined')new THREE.TextureLoader().load('/textures/barrel-rebound-splash.png',texture=>{
  if(disposed){texture.dispose();return;}
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  material.uniforms.splash.value=texture;material.uniforms.splashReady.value=1;
 });
 if(typeof document!=='undefined')new THREE.TextureLoader().load('/textures/barrel-rebound-variants.png',texture=>{
  if(disposed){texture.dispose();return;}
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  material.uniforms.splashAtlas.value=texture;material.uniforms.atlasReady.value=1;
 });
 const mesh=new THREE.Mesh(geometry,material);mesh.name='Lip strike · rolling aerated water';mesh.frustumCulled=false;
 const births:({cycle:number;origin:ReturnType<typeof interiorSurgeBirth>}|undefined)[]=[];
 let settingsKey='';
 return {mesh,material,update(time:number,s:WaveSettings,wind:WindVector){
  mesh.visible=waveLifecycle(time,s).breaking>.99;if(!mesh.visible)return;
  // Regular tubes use the same detailed sheets, scaled to their smaller room.
  material.uniforms.eyeRange.value.set(s.secret?3:.4,s.secret?10:Math.max(2,s.height*.6));
  if(material.uniforms.softDistance)material.uniforms.softDistance.value=s.secret?.8:Math.max(.15,s.height/15);
  const key=JSON.stringify(s);if(key!==settingsKey){births.length=0;settingsKey=key;}
  for(let i=0;i<count;i++){
   const surge=i>=wisps,index=i-wisps,burst=Math.floor(index/INTERIOR_LOBES);
   if(!surge&&!s.secret){states[i*4+2]=0;continue;}
   let born=surge?births[burst]:undefined;
   if(surge){const clock=interiorSurgeClock(burst,time,s.secret?.seed??s.profile?.seed);
    if(!born||born.cycle!==clock.cycle){born={cycle:clock.cycle,origin:interiorSurgeBirth(burst,clock.launch,s)};births[burst]=born;}}
   const p=surge?interiorSurgeParticle(index,time,s,born!.origin):barrelImpactCloud(i,time,s),k=i*3,j=i*4;
   centres[k]=p.x+wind[0]*p.drift;centres[k+1]=p.y;centres[k+2]=p.z+wind[1]*p.drift;
   sizes[k]=p.width;sizes[k+1]=p.height;sizes[k+2]=p.angle;
   // External impact uses the restored billows; these sheets serve the interior only.
   states[j]=p.age;states[j+1]=p.seed;states[j+2]=surge||('rebound' in p&&p.rebound)?p.alpha:0;states[j+3]=surge?2+('variant' in p?p.variant:0):p.core?1:0;
  }
  geometry.attributes.cloudCentre.needsUpdate=true;geometry.attributes.cloudSize.needsUpdate=true;geometry.attributes.cloudState.needsUpdate=true;
 },dispose(){disposed=true;splash.dispose();splashAtlas.dispose();if(material.uniforms.splashAtlas.value!==splashAtlas)material.uniforms.splashAtlas.value.dispose();if(material.uniforms.splash.value!==splash)material.uniforms.splash.value.dispose();geometry.dispose();material.dispose();mesh.removeFromParent();}};
}
