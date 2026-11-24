import * as THREE from 'three';
import {nameRenderTarget} from './render-pass-stats';
import {weatherPanoramaGLSL} from './weather-sky';
import type {createLightingUniforms} from './water';

/** Volumetric weather clouds.
 *
 * A cumulus/stratocumulus shell (curved earth, ~1-4 km up) is ray-marched with
 * a tileable Perlin-Worley noise volume, lit by the lighting preset's sun and
 * sky (Beer-Lambert, powder, two-lobe Henyey-Greenstein silver lining, a short
 * shadow march toward the sun) and faded into horizon haze with distance. A
 * thin cirrus deck sits above it. The result goes into a sky panorama that is
 * refreshed a vertical strip per frame and cross-faded between full refreshes,
 * so the sky dome, water reflections and the environment bake only sample it. */

/** Tileable 64^3 RGBA8 noise volume. R: Perlin-Worley cloud shape, rank
 * equalised so a coverage c leaves fraction c of the volume above 1-c.
 * G/B/A: inverted Worley at 4/8/16 cells for billows and erosion. */
export function cloudNoiseData(size=64){
 const n=size,count=n*n*n,data=new Uint8Array(count*4);
 const hash=(x:number,y:number,z:number,s:number)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1440662683)^Math.imul(s,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
 const worleyOctave=(cells:number,seed:number)=>{
  const pts=new Float32Array(cells*cells*cells*3),out=new Float32Array(count),scale=cells/n;
  for(let z=0;z<cells;z++)for(let y=0;y<cells;y++)for(let x=0;x<cells;x++){const i=((z*cells+y)*cells+x)*3;pts[i]=x+hash(x,y,z,seed);pts[i+1]=y+hash(x,y,z,seed+1);pts[i+2]=z+hash(x,y,z,seed+2);}
  for(let vz=0;vz<n;vz++)for(let vy=0;vy<n;vy++)for(let vx=0;vx<n;vx++){
   const px=(vx+.5)*scale,py=(vy+.5)*scale,pz=(vz+.5)*scale,ix=Math.floor(px),iy=Math.floor(py),iz=Math.floor(pz);let best=9;
   for(let c=-1;c<=1;c++){const cz=iz+c,wz=(cz+cells)%cells,oz=cz-wz;
    for(let b=-1;b<=1;b++){const cy=iy+b,wy=(cy+cells)%cells,oy=cy-wy;
     for(let a=-1;a<=1;a++){const cx=ix+a,wx=(cx+cells)%cells,ox=cx-wx,i=((wz*cells+wy)*cells+wx)*3;
      const dx=pts[i]+ox-px,dy=pts[i+1]+oy-py,dz=pts[i+2]+oz-pz,d=dx*dx+dy*dy+dz*dz;if(d<best)best=d;}}}
   out[(vz*n+vy)*n+vx]=1-Math.min(1,Math.sqrt(best));
  }
  return out;
 };
 const perlinOctave=(cells:number,seed:number)=>{
  const g=new Float32Array(cells*cells*cells*3),out=new Float32Array(count),scale=cells/n;
  for(let i=0;i<cells*cells*cells;i++){const u=hash(i,seed,7,1)*2-1,a=hash(i,seed,9,2)*Math.PI*2,r=Math.sqrt(1-u*u);g[i*3]=r*Math.cos(a);g[i*3+1]=r*Math.sin(a);g[i*3+2]=u;}
  const fade=(t:number)=>t*t*t*(t*(t*6-15)+10);
  for(let vz=0;vz<n;vz++)for(let vy=0;vy<n;vy++)for(let vx=0;vx<n;vx++){
   const px=(vx+.5)*scale,py=(vy+.5)*scale,pz=(vz+.5)*scale,ix=Math.floor(px),iy=Math.floor(py),iz=Math.floor(pz),fx=px-ix,fy=py-iy,fz=pz-iz;
   const dot=(a:number,b:number,c:number)=>{const i=((((iz+c)%cells)*cells+(iy+b)%cells)*cells+(ix+a)%cells)*3;return g[i]*(fx-a)+g[i+1]*(fy-b)+g[i+2]*(fz-c);};
   const u=fade(fx),v=fade(fy),w=fade(fz),l=(a:number,b:number,t:number)=>a+(b-a)*t;
   out[(vz*n+vy)*n+vx]=l(l(l(dot(0,0,0),dot(1,0,0),u),l(dot(0,1,0),dot(1,1,0),u),v),l(l(dot(0,0,1),dot(1,0,1),u),l(dot(0,1,1),dot(1,1,1),u),v),w);
  }
  return out;
 };
 const w4=worleyOctave(4,11),w8=worleyOctave(8,23),w16=worleyOctave(16,37);
 const p4=perlinOctave(4,3),p8=perlinOctave(8,5),p16=perlinOctave(16,7);
 const shape=new Float32Array(count);
 for(let i=0;i<count;i++){
  const wf=w4[i]*.625+w8[i]*.25+w16[i]*.125,p=Math.min(1,Math.max(0,(p4[i]*.55+p8[i]*.3+p16[i]*.15)*1.1+.5));
  shape[i]=wf*.6+p*.4+wf*p*.4; // Perlin body carved into Worley billows
 }
 const order=Array.from(shape.keys()).sort((a,b)=>shape[a]-shape[b]);
 order.forEach((v,rank)=>{data[v*4]=Math.round(rank/(count-1)*255);});
 const norm=(a:Float32Array)=>{let lo=1e9,hi=-1e9;for(const v of a){lo=Math.min(lo,v);hi=Math.max(hi,v);}return (v:number)=>Math.round((v-lo)/(hi-lo||1)*255);};
 const n4=norm(w4),n8=norm(w8),n16=norm(w16);
 for(let i=0;i<count;i++){data[i*4+1]=n4(w4[i]);data[i*4+2]=n8(w8[i]);data[i*4+3]=n16(w16[i]);}
 return data;
}

/** The cloud field itself, shared by the panorama's march and the cloud shadows (cloud-shadow.ts) so the shadows
 * fall from the clouds in the sky. The including shader declares cloudNoise, weatherSky, weatherWind, weatherTime. */
export const cloudFieldGLSL=`
float cov,base,thick,stratus,sigma;
vec2 drift;
float sat(float x){return clamp(x,0.,1.);}
// The deck for a cover and darkness (weatherSky.y, .z): its coverage, base, depth, how stratiform, extinction, drift.
void cloudLayer(float coverIn,float dark){
 stratus=smoothstep(.62,.95,coverIn);
 // A tropical bluebird day still has small fair-weather cumulus.
 cov=mix(.26,1.,coverIn);
 base=mix(1250.,700.,stratus);
 thick=mix(mix(650.,2300.,smoothstep(0.,.5,coverIn)),mix(1100.,3000.,smoothstep(.4,.9,dark)),stratus);
 sigma=mix(.045,.05,stratus);
 drift=(weatherWind*.6+vec2(2.5,1.2))*weatherSky.w*weatherTime;
}
// level 0: broad shape only (a superset of the cloud, for empty-space skipping
// and shadow rays); 1: Worley billows; 2: fine erosion.
float density(vec3 p,float h,int level){
 float hf=(h-base)/thick;
 if(hf<=0.||hf>=1.)return 0.;
 vec3 q=p;q.xz+=drift;
 // Regional weather: clusters and clear lanes tens of km across.
 vec4 wm=texture(cloudNoise,vec3(q.xz/52000.,.31));
 float local=sat(cov*mix(.45+1.1*wm.r,.8+.4*wm.r,stratus)+(wm.g-.5)*.25*(1.-stratus));
 if(local<.002)return 0.;
 // Flat condensation base. Cumulus: the threshold climbs with height so only
 // strong cores rise into rounded heads. Overcast: a flat, deep deck.
 float profile=mix(smoothstep(0.,.06,hf),smoothstep(0.,.18,hf)*smoothstep(1.,.55,hf),stratus);
 float climb=mix(.55,.12,stratus)*hf*hf+mix(.2,.05,stratus)*hf;
 vec4 n=texture(cloudNoise,q*vec3(1./9000.,1./6000.,1./9000.)+vec3(0.,0.,weatherTime*.00012));
 float shape=n.r;
 if(level>0){
  // Worley billows carve the broad shape into heaped turrets.
  vec4 m=texture(cloudNoise,q*(1./3200.)+vec3(.37,weatherTime*.0003,.11));
  shape-=(1.-(m.g*.6+m.b*.4))*mix(.38,.3,stratus)*smoothstep(.0,.35,hf+.15);
 }else shape-=.07; // average carving, keeps shadows from over-darkening
 shape+=stratus*.36; // an overcast deck closes up
 float c=sat((shape*profile-climb-(1.-local))/max(local,.05));
 if(c<=0.)return 0.;
 if(level>1){
  vec4 dn=texture(cloudNoise,q*(1./1400.)+vec3(weatherTime*.0011,-weatherTime*.0007,0.));
  float hd=dn.g*.45+dn.b*.35+dn.a*.2;
  hd=mix(1.-hd,hd,sat(hf*5.)); // wispy bases, billowed tops
  c=sat((c-hd*.5*(1.-c))*1.15); // erode the fringes, not the sunlit body
 }
 return c;
}
`;

export const cloudPanoramaGLSL=`
precision highp float;
precision highp sampler3D;
uniform sampler3D cloudNoise;
uniform vec2 cloudSize,cloudOffset; // panorama size; this pass's first pixel
// Temporal accumulation: each refresh re-jitters and keeps part of the last one.
uniform sampler2D cloudHistory;
uniform float cloudKeep,cloudSeed;
uniform vec3 skySun,skyTop,skyHorizon,skyCloud;
uniform vec4 skyDisc;
uniform vec4 weatherSky;
uniform vec2 weatherWind;
uniform float weatherTime,weatherSun;
${weatherPanoramaGLSL}
const float R=6360000.;
${cloudFieldGLSL}
// Numerically stable curved-earth shell distance and sample height.
float shellT(float dy,float h){float c=2.*R*h+h*h;return c/(R*dy+sqrt(R*R*dy*dy+c));}
float heightAt(float t,float dy){float q=t*t+2.*t*R*dy;return q/(sqrt(q+R*R)+R);}
float hg(float g,float c){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5);} // x4pi: isotropic = 1
void main(){
 vec2 uv=(gl_FragCoord.xy+cloudOffset)/cloudSize;vec3 d=wxPanoDir(uv);
 float dy=max(d.y,0.);
 float coverIn=weatherSky.y,dark=weatherSky.z;
 cloudLayer(coverIn,dark);
 // (By moonlight what cloud there is stays dark against the stars, not a grey band.)
 float moon=step(.5,skyDisc.z);
 vec3 sunDir=skySun;
 float mu=dot(d,sunDir);
 vec3 sunCol=mix(skyCloud*mix(2.,3.,smoothstep(.05,.5,sunDir.y)),vec3(.30,.34,.44)*.18,moon)*weatherSun;
 // Light from the sky dome and from the bright cloud field itself.
 vec3 skyAmb=skyTop*.55+skyHorizon*.45;
 vec3 grey=vec3(dot(skyAmb,vec3(.3,.45,.25)));
 // Sunset bellies keep the sky's crimson; daylight shade is a cool grey.
 float glow=skyDisc.x>0.?1.-moon:0.;
 vec3 amb=mix(mix(grey,skyAmb,mix(.5,.9,glow)),grey*.85,dark)*mix(.95,.6,dark)+sunCol*.05;
 float phase=mix(hg(.65,mu),hg(-.2,mu),.42);
 vec3 L=vec3(0.);float T=1.,tw=0.;
 if(weatherSky.x>.5){
  float t0=shellT(max(dy,.0005),base),t1=shellT(max(dy,.0005),base+thick);
  if(t0<100000.){
   float tEnd=min(t1,t0+28000.);
   // Coarse steps through clear air, fine steps inside cloud.
   float dtF=min((tEnd-t0)/60.,40.+t0*.003),dtC=dtF*4.;
   // Integer hash: sin()-hashes go periodic at panorama-sized coordinates.
   uvec2 px=uvec2(gl_FragCoord.xy+cloudOffset);uint hh=px.x*1973u+px.y*9277u+uint(cloudSeed)*26699u;
   hh=(hh^61u)^(hh>>16);hh*=9u;hh^=hh>>4;hh*=0x27d4eb2du;hh^=hh>>15;
   float jitter=float(hh)*(1./4294967296.);
   float t=t0+dtF*jitter;bool fine=false;int empty=0;
   for(int i=0;i<220;i++){
    if(t>tEnd||T<.01)break;
    vec3 p=d*t;float h=heightAt(t,dy);
    if(!fine){
     if(density(p,h,0)>0.){fine=true;empty=0;t=max(t0,t-dtC*.67);}else t+=dtC;
     continue;
    }
    float rho=density(p,h,t<20000.?2:1); // fine erosion is sub-texel far away
    if(rho>.002){
     empty=0;
     // Shadow march toward the sun/moon with growing steps.
     float od=0.,ds=thick*.04,s=ds*(.25+.5*fract(jitter+float(i)*.618034)); // jittered: no banding under a low sun
     for(int j=0;j<5;j++){od+=density(p+sunDir*s,h+sunDir.y*s,j<2?1:0)*ds;s+=ds*1.4;ds*=1.8;}
     float tau=sigma*od;
     float beer=max(exp(-tau),.42*exp(-tau*.12)); // second octave keeps interiors from going black
     float powder=mix(1.-exp(-tau*2.-rho*2.),1.,sat(mu*.5+.5));
     float hf=sat((h-base)/thick);
     vec3 S=sunCol*phase*beer*mix(.35,1.,powder)+amb*mix(.35,1.,hf);
     float trans=exp(-rho*sigma*dtF);
     L+=T*S*(1.-trans);
     tw+=t*T*(1.-trans);
     T*=trans;
    }else if(++empty>5)fine=false;
    t+=dtF;
   }
   if(T<.999){
    float a=1.-T;tw/=a;
    float fog=1.-exp(-tw/mix(40000.,15000.,dark));
    L*=1.-fog;T=mix(T,1.,fog);
   }
  }
  // Cirrus: a thin, wind-combed ice deck far above, mostly gone under overcast.
  float amount=mix(.15,.05,stratus)*(1.-dark);
  if(amount>.01){
   float tc=shellT(max(dy,.0005),8800.);
   vec2 cq=mat2(.87,-.5,.5,.87)*(d.xz*tc+drift*1.7);
   vec2 cuv=cq/vec2(42000.,14000.);
   float w=texture(cloudNoise,vec3(cuv*.5,.71)).g;
   float n=texture(cloudNoise,vec3(cuv+vec2(w*.5,w*.2),.13)).r*.75+texture(cloudNoise,vec3(cuv*vec2(1.7,4.)+w*.3,.57)).g*.25;
   float cirrusPatch=smoothstep(.35,.8,texture(cloudNoise,vec3(cq/160000.,.42)).r);
   float ci=smoothstep(.6,.97,n)*amount*cirrusPatch*exp(-tc/70000.)*smoothstep(.04,.3,dy); // no scratchy lines at grazing angles
   vec3 cc=sunCol*(.18+.12*min(hg(.75,mu),4.))+amb*.6;
   L+=T*cc*ci;T*=1.-ci*.3;
  }
 }
 gl_FragColor=mix(vec4(L,T),texture(cloudHistory,uv),cloudKeep);
}
`;

type LightingUniforms=ReturnType<typeof createLightingUniforms>;
export interface WeatherClouds{update(renderer:THREE.WebGLRenderer,full?:boolean):void;dispose():void;readonly width:number;readonly height:number;readonly strips:number;
 /** The cloud field's noise volume (the cloud shadows bake from it too: cloud-shadow.ts). */readonly noise:THREE.Data3DTexture}

/** Owns the cloud panorama targets and keeps lighting.weatherCloudA/B/Mix current.
 * Strips are marched into a small target and copied into place: rendering
 * straight into a scissored strip of the big target costs a full-size
 * attachment load/store per pass on tiled GPUs. */
export function createWeatherClouds(lighting:LightingUniforms,{width=4096,height=768,strips=96}={}):WeatherClouds{
 const noise=new THREE.Data3DTexture(cloudNoiseData(),64,64,64);
 noise.format=THREE.RGBAFormat;noise.type=THREE.UnsignedByteType;noise.minFilter=noise.magFilter=THREE.LinearFilter;
 noise.wrapS=noise.wrapT=noise.wrapR=THREE.RepeatWrapping;noise.unpackAlignment=1;noise.needsUpdate=true;
 const columns=Math.ceil(width/strips);
 const target=(w:number)=>{const t=nameRenderTarget(new THREE.WebGLRenderTarget(w,height,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false}),'Clouds');t.texture.wrapS=THREE.RepeatWrapping;t.texture.wrapT=THREE.ClampToEdgeWrapping;return t;};
 const targets=[target(width),target(width),target(width)],stripTarget=target(columns);
 const material=new THREE.ShaderMaterial({uniforms:{...lighting,cloudNoise:{value:noise},cloudSize:{value:new THREE.Vector2(width,height)},cloudOffset:{value:new THREE.Vector2()},cloudHistory:{value:targets[0].texture as THREE.Texture},cloudKeep:{value:0},cloudSeed:{value:0}},
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:cloudPanoramaGLSL,depthTest:false,depthWrite:false});
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);quad.frustumCulled=false;
 const scene=new THREE.Scene();scene.add(quad);const camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 let prev=targets[0],cur=targets[0],build=targets[1],strip=0,primed=false;
 const stripRegion=new THREE.Box2(new THREE.Vector2(0,0),new THREE.Vector2(columns,height)),stripPosition=new THREE.Vector2();
 const draw=(renderer:THREE.WebGLRenderer,into:THREE.WebGLRenderTarget,x0:number)=>{
  const saved=renderer.getRenderTarget(),autoClear=renderer.autoClear;
  material.uniforms.cloudOffset.value.set(x0,0);
  renderer.autoClear=false;renderer.setRenderTarget(into);renderer.render(scene,camera);
  renderer.autoClear=autoClear;renderer.setRenderTarget(saved);
 };
 const publish=()=>{lighting.weatherCloudA.value=prev.texture;lighting.weatherCloudB.value=cur.texture;lighting.weatherCloudMix.value=strip/strips;};
 return {width,height,strips,noise,
  update(renderer,full=false){
   if(lighting.weatherSky.value.x<.5)return;
   const u=material.uniforms;
   if(!primed)targets.forEach(t=>renderer.initRenderTarget(t));
   if(full||!primed){u.cloudKeep.value=0;u.cloudHistory.value=stripTarget.texture;draw(renderer,cur,0);prev=cur;build=targets.find(t=>t!==cur)!;strip=0;primed=true;publish();return;}
   // Re-jittered march blended with the last refresh: noise averages out.
   u.cloudHistory.value=cur.texture;u.cloudKeep.value=.5;
   const x0=strip*columns,w=Math.min(columns,width-x0);
   draw(renderer,stripTarget,x0);
   stripRegion.max.set(w,height);stripPosition.set(x0,0);
   renderer.copyTextureToTexture(stripTarget.texture,build.texture,stripRegion,stripPosition);
   if(++strip>=strips){prev=cur;cur=build;build=targets.find(t=>t!==prev&&t!==cur)!;strip=0;u.cloudSeed.value=(u.cloudSeed.value+1)%64;}
   publish();
  },
  dispose(){targets.forEach(t=>t.dispose());stripTarget.dispose();noise.dispose();material.dispose();quad.geometry.dispose();},
 };
}
