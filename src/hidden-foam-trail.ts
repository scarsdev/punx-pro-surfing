import * as THREE from 'three';
import {barrelDimensions,oceanSwell,peelPosition,sampleTravellingWave,smooth,waveLifecycle,type WaveSettings} from './wave';
import type {createLightingUniforms} from './water';

/** Earlier waves broke along this same reef line. Their foam stays in world
 * space and drifts slowly shoreward; it never rides along with the new crest. */
export function hiddenFoamDeposit(x:number,time:number,s:WaveSettings,previousSeconds:number){
 const route=s.secret!,contact=barrelDimensions(s,x).contact;
 const impactTime=route.epoch+(x-route.origin+contact)/s.speed;
 const age=time-impactTime+previousSeconds;
 const z=sampleTravellingWave(x,3/7,impactTime,s)[2]-.5;
 return {age,z:z+Math.max(0,age)*.34,width:9+Math.max(0,age)*.23,
  opacity:age<0?0:(1-smooth(8,38,age))*.82};
}
export function createHiddenFoamTrail(lighting:ReturnType<typeof createLightingUniforms>){
 const nx=160,nv=18,periods=[0,10,24],count=(nx+1)*(nv+1)*periods.length;
 const positions=new Float32Array(count*3),data=new Float32Array(count*3),indices:number[]=[];
 for(let band=0;band<periods.length;band++)for(let i=0;i<nx;i++)for(let j=0;j<nv;j++){
  const a=band*(nx+1)*(nv+1)+i*(nv+1)+j,b=a+nv+1;indices.push(a,b,a+1,b,b+1,a+1);
 }
 const geometry=new THREE.BufferGeometry();geometry.setIndex(indices);
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('trailData',new THREE.BufferAttribute(data,3).setUsage(THREE.DynamicDrawUsage));
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
  uniforms:{clock:{value:0},foamTint:lighting.foamTint},
  vertexShader:`attribute vec3 trailData;varying vec3 trail;varying vec2 water;
   void main(){trail=trailData;water=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 trail;varying vec2 water;uniform float clock;uniform vec3 foamTint;
   vec2 hash(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
   float softNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i).x,hash(i+vec2(1.,0.)).x,f.x),
     mix(hash(i+vec2(0.,1.)).x,hash(i+vec2(1.)).x,f.x),f.y);
   }
   float cells(vec2 p){vec2 i=floor(p),f=fract(p);float near=9.,second=9.;
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
     vec2 o=vec2(float(x),float(y)),v=o+hash(i+o)-f;float d=dot(v,v);
     if(d<near){second=near;near=d;}else second=min(second,d);
    }return sqrt(second)-sqrt(near);
   }
   void main(){
    float age=trail.y,fade=trail.z*(1.-smoothstep(.32,1.,abs(trail.x)));
    if(fade<.003)discard;
    vec2 uv=water*2.3-vec2(clock*.035,clock*.045);
    // Curl and tear the cell boundaries so they read as foam filaments,
    // not the straight edges of a Voronoi paving pattern.
    uv+=vec2(softNoise(uv*.67+clock*.065),softNoise(uv*.57+vec2(13.,5.)-clock*.07))*2.3;
    uv+=vec2(sin(uv.y*1.7-clock*.05),cos(uv.x*1.3+clock*.04))*.22;
    float gap=cells(uv),thickness=mix(.14,.009,smoothstep(0.,32.,age))*mix(.25,1.6,softNoise(uv*3.));
    float aa=max(.007,fwidth(gap));
    float lace=1.-smoothstep(thickness-aa,thickness+aa,gap);
    float erosion=softNoise(uv*.45)*.72+softNoise(uv*1.7)*.28;
    float dissolve=1.-smoothstep(erosion*.7+.12,erosion*.7+.36,smoothstep(9.,38.,age));
    float bubbles=.62+.38*hash(floor(uv*19.)).y;
    float torn=smoothstep(.23,.5,softNoise(uv*.38+7.));
    float fresh=1.-smoothstep(.3,4.,age);
    float aerated=mix(lace, max(lace,smoothstep(.28,.58,softNoise(uv*2.1))),fresh*.85);
    float alpha=fade*aerated*dissolve*bubbles*mix(torn,1.,fresh);
    gl_FragColor=vec4(mix(vec3(.80,.94,.94),foamTint,.45),alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
 const root=new THREE.Mesh(geometry,material);root.name='Earlier wave foam · dissipating reef trail';root.frustumCulled=false;root.renderOrder=2;
 return {root,update(time:number,s:WaveSettings,focus:number,visibility:number){
  material.uniforms.clock.value=time;
  const pocket=peelPosition(waveLifecycle(time,s).peelTime,s),centre=(pocket+focus)*.5;
  for(let band=0;band<periods.length;band++)for(let i=0;i<=nx;i++){
   const q=i/nx,x=centre-280+q*500,deposit=hiddenFoamDeposit(x,time,s,periods[band]);
   const ends=smooth(0,.04,q)*(1-smooth(.95,1,q));
   for(let j=0;j<=nv;j++){
    const v=j/nv*2-1,k=(band*(nx+1)*(nv+1)+i*(nv+1)+j)*3;
    const z=deposit.z+v*deposit.width+.55*Math.sin(x*.06)+.2*Math.sin(x*.21);
    positions[k]=x;positions[k+1]=oceanSwell(x,z,time)*.5+.035;positions[k+2]=z;
    data[k]=v;data[k+1]=deposit.age;data[k+2]=deposit.opacity*ends*visibility;
   }
  }
  geometry.attributes.position.needsUpdate=true;geometry.attributes.trailData.needsUpdate=true;
 },dispose(){geometry.dispose();material.dispose();root.removeFromParent();}};
}
