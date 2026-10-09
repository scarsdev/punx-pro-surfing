import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {fbm3} from '../rocks';
import {createPalm,swayUniforms} from '../palm';
import {skyCube,skyEnvironment,texture,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';
import {shrubGeometry,plantMaterials,plantMesh,scatter} from '../plants';

/**
 * Teahupo'o's reef from the water, as the game shows it: the living-reef bed
 * (the user's reef photo, coral-reef-bed.jpg, layered at two scales and
 * re-offset by noise as clearwater-optics.ts does) under clear teal water, the
 * reef edge dropping into the deep blue pass, wind ripples throwing caustics
 * over the coral, Tahiti Iti behind (the game's real heightfield).
 * - 'glide': a low gliding look along the reef edge, gameplay-like. Everything
 *   repeats every PERIOD metres along -z and the camera travels one period per
 *   loop (the island and sky ride with the camera; at kilometres they barely move).
 * - 'top': looking down over the reef edge on a slow closed float.
 */
const PERIOD=23;

/** Tahiti Iti from the game's real heightfield (public/assets/terrain/teahupoo,
 * 20 m grid, break frame: +z toward land, the peak at x 40, z 0). Land only,
 * centred on a point just off the reef so the group can ride with the camera. */
async function tahitiIti(view:{x:number;z:number},step=1){
 const meta=await (await fetch('/assets/terrain/teahupoo/meta.json')).json() as {x0:number;z0:number;step:number;nx:number;nz:number;min:number;max:number};
 const bmp=await createImageBitmap(await (await fetch('/assets/terrain/teahupoo/height.png')).blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
 const c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;const g=c.getContext('2d',{willReadFrequently:true})!;g.drawImage(bmp,0,0);bmp.close();
 const px=g.getImageData(0,0,c.width,c.height).data,range=meta.max-meta.min,NX=meta.nx,NZ=meta.nz;
 const raw=new Float32Array(NX*NZ);for(let i=0;i<raw.length;i++)raw[i]=meta.min+(px[i*4]*256+px[i*4+1])/65535*range;
 // Valley darkening: height against a ~100 m box blur (two separable passes).
 const blur=(src:Float32Array,r:number)=>{const a=new Float32Array(src.length),b=new Float32Array(src.length);
  for(let j=0;j<NZ;j++){let acc=0;for(let i=-r;i<=r;i++)acc+=src[j*NX+Math.min(NX-1,Math.max(0,i))];for(let i=0;i<NX;i++){a[j*NX+i]=acc/(2*r+1);acc+=src[j*NX+Math.min(NX-1,i+r+1)]-src[j*NX+Math.max(0,i-r)];}}
  for(let i=0;i<NX;i++){let acc=0;for(let j=-r;j<=r;j++)acc+=a[Math.min(NZ-1,Math.max(0,j))*NX+i];for(let j=0;j<NZ;j++){b[j*NX+i]=acc/(2*r+1);acc+=a[Math.min(NZ-1,j+r+1)*NX+i]-a[Math.max(0,j-r)*NX+i];}}
  return b;};
 const avg=blur(raw,5);
 const ni=Math.floor((NX-1)/step),nj=Math.floor((NZ-1)/step);
 const pos=new Float32Array((ni+1)*(nj+1)*3),ao=new Float32Array((ni+1)*(nj+1)),idx:number[]=[];
 for(let j=0;j<=nj;j++)for(let i=0;i<=ni;i++){
  const s=(j*step)*NX+i*step,h=raw[s],k=j*(ni+1)+i;
  pos[k*3]=meta.x0+i*step*meta.step-view.x;pos[k*3+1]=h>0?h:Math.max(-30,h*.2-4);pos[k*3+2]=meta.z0+j*step*meta.step-view.z;
  ao[k]=Math.min(1,Math.max(.35,.72+(h-avg[s])/90));
 }
 for(let j=0;j<nj;j++)for(let i=0;i<ni;i++){const a=j*(ni+1)+i,b=a+ni+1;idx.push(a,b,a+1,b,b+1,a+1);}
 // Shoreline (land cells with sea beside them), for the palm fringe.
 const shore:T.Vector3[]=[];
 for(let j=1;j<nj;j++)for(let i=1;i<ni;i++){const k=j*(ni+1)+i,h=pos[k*3+1];if(h<.8||h>5)continue;
  if(pos[(k-1)*3+1]<0||pos[(k+1)*3+1]<0||pos[(k-ni-1)*3+1]<0||pos[(k+ni+1)*3+1]<0)shore.push(new T.Vector3(pos[k*3],h,pos[k*3+2]));}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('aAo',new T.BufferAttribute(ao,1));geo.setIndex(idx);geo.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({color:new T.Color(1,1,1),roughness:.92});
 mat.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float aAo;varying float vAo;varying vec3 vIsle;varying vec3 vIsleN;varying vec3 vIsleNW;')
   .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvAo=aAo;vIsle=position;vIsleN=normal;vIsleNW=normalize(mat3(modelMatrix)*normal);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying float vAo;varying vec3 vIsle;varying vec3 vIsleN;varying vec3 vIsleNW;
   vec2 ih2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
   float ivn(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(ih2(i).x,ih2(i+vec2(1,0)).x,f.x),mix(ih2(i+vec2(0,1)).x,ih2(i+vec2(1,1)).x,f.x),f.y);}
   float ifbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ivn(p);p=p*2.07+3.1;a*=.5;}return s;}
   // Tree crowns: domes on a jittered cell grid (~11 m).
   float crowns(vec2 p){vec2 i=floor(p),f=fract(p);float d=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),r=o+ih2(i+o)-f;d=min(d,dot(r,r));}return 1.-sqrt(d);}`)
   .replace('#include <map_fragment>',`#include <map_fragment>
   {
    vec2 q=vIsle.xz;float hgt=vIsle.y;vec3 nW=normalize(vIsleN);
    float patchN=ifbm(q/180.),fine=ifbm(q/34.+9.);
    vec3 forest=mix(vec3(.008,.05,.004),vec3(.05,.2,.01),patchN)*(.75+.5*fine);
    forest=mix(forest,vec3(.1,.3,.02),smoothstep(.62,.8,ifbm(q/420.+4.))*.6);
    float steep=1.-smoothstep(.42,.62,nW.y);
    vec3 rock=vec3(.1,.08,.06)*(.8+.4*fine);
    vec3 col=mix(forest,rock,steep*.35);
    // Coastal flat: palms and gardens (lighter green), a thin bright beach at the waterline.
    col=mix(col,vec3(.07,.26,.02)*(.8+.4*fine),smoothstep(40.,8.,hgt)*.7);
    col=mix(col,vec3(.75,.6,.45),smoothstep(2.5,.8,hgt)*step(0.,hgt));
    diffuseColor.rgb=col*vAo;
   }`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   // Soft fill from behind the camera: the island faces into the sun, so it would read flat and grey.
   totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.96,.88)*1.15*max(dot(normalize(vIsleNW),normalize(vec3(-.3,.75,.6))),0.);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   {vec2 q=vIsle.xz/11.;float c0=crowns(q);vec3 dpx=dFdx(vIsle),dpy=dFdy(vIsle);float hx=dFdx(c0),hy=dFdy(c0);vec3 nW=normalize(vIsleN);
    vec3 r1=cross(dpy,nW),r2=cross(nW,dpx);float det=dot(dpx,r1);vec3 grad=sign(det)*(hx*r1+hy*r2);
    float fade=(1.-smoothstep(1500.,4500.,length(vViewPosition)))*smoothstep(.15,.45,abs(dot(normalize(vViewPosition),(viewMatrix*vec4(nW,0.)).xyz)));
    vec3 nB=normalize(abs(det)*nW-grad*6.*fade);normal=normalize((viewMatrix*vec4(nB,0.)).xyz);}`);
 };
 mat.customProgramCacheKey=()=>'ml-tahiti-iti';
 return {mesh:new T.Mesh(geo,mat),shore};
}

const CORAL_PARS=/* glsl */`
uniform sampler2D uCoral,uSand;uniform vec3 uSandColor;uniform float uPeriod;
varying vec3 vReefP;varying float vSand;
float rh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float rn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(rh(i),rh(i+vec3(1,0,0)),f.x),mix(rh(i+vec3(0,1,0)),rh(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(rh(i+vec3(0,0,1)),rh(i+vec3(1,0,1)),f.x),mix(rh(i+vec3(0,1,1)),rh(i+vec3(1,1,1)),f.x),f.y),f.z);}
// fbm that repeats every uPeriod metres along world z (sampled on a cylinder).
float pfbm(vec2 q,float f){
 float a=6.2831853*q.y/uPeriod,R=uPeriod/6.2831853;
 vec3 p=vec3(q.x*f,cos(a)*R*f,sin(a)*R*f);float s=0.,amp=.5;
 for(int i=0;i<4;i++){s+=amp*rn(p);p=p*2.03+vec3(1.7,9.2,3.1);amp*=.5;}
 return s;
}
vec3 coralLayer(vec2 q,vec2 uv,float scale,float seed){
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 float l=pfbm(q+vec2(seed,0.),1.3/scale)*6.,ia=floor(l),f=fract(l);
 vec3 a=textureGrad(uCoral,uv+sin(vec2(3.,7.)*ia),dx,dy).rgb;
 vec3 b=textureGrad(uCoral,uv+sin(vec2(3.,7.)*(ia+1.)),dx,dy).rgb;
 return mix(a,b,smoothstep(.25,.75,f));
}
`;
const CORAL_ALBEDO=/* glsl */`
{
 vec2 q=vReefP.xz;
 // Two coral scales (texture periods 4.6 m and 11.5 m both divide the period).
 vec3 near=coralLayer(q,q/4.6,4.6,0.),far=coralLayer(q,vec2(-q.y,q.x)/11.5+17.,11.5,40.);
 vec3 c=mix(near,far,smoothstep(.40,.66,pfbm(q+vec2(21.,0.),.06)));
 float relief=dot(c,vec3(.3,.55,.15))*2.4;
 float broad=pfbm(q+vec2(5.,0.),.035);
 float pocket=smoothstep(.70,.82,pfbm(q+vec2(3.,0.),.11))*(1.-smoothstep(.45,.6,relief));
 vec2 sq=q/1.4375;vec3 sand=textureGrad(uSand,sq,dFdx(sq),dFdy(sq)).rgb*2.*uSandColor;
 vec3 reef=mix(c*(.88+.24*broad),sand,pocket*.75);
 // Off the edge the bottom turns to rubble and pale sand far below.
 float deep=smoothstep(-3.5,-9.,vReefP.y);
 reef=mix(reef,mix(sand*.8,c*.7,.35),deep);
 reef*=.80+.35*rn(vec3(q*.45,0.));
 float ao=mix(.62,1.,smoothstep(.01,.22,relief*.4+pocket*.3));
 reef*=ao*1.8;
 // Lagoon and beach: white coral sand, a few dark coral heads in the lagoon; wet then dry above the waterline.
 vec3 beach=sand*1.45*(.9+.2*rn(vec3(q*2.,1.)));
 float heads=smoothstep(.72,.8,pfbm(q+vec2(11.,0.),.35))*smoothstep(.02,-.4,vReefP.y);
 vec3 lagoon=mix(beach,reef*.8,heads*.8);
 vec3 col=mix(reef,lagoon,vSand);
 col=mix(col,beach*vec3(.82,.8,.76),smoothstep(-.25,.02,vReefP.y)*vSand);
 col=mix(col,beach*1.05,smoothstep(.02,.25,vReefP.y)*vSand);
 diffuseColor.rgb*=col;
}
`;

export async function teahupooReef(ctx:BuildContext,variant:'beach'|'top'):Promise<LoopScene>{
 const beachView=variant==='beach',duration=12,fps=24;
 const scene=new T.Scene();
 // Beach view: the sun front-right and low, so the pass glitters on the right of the frame.
 const sunDir=(beachView?new T.Vector3(.55,.52,-.9):new T.Vector3(.4,1,.55)).normalize();
 const sky=createSky({
  zenith:new T.Color(.04,.11,.6),mid:new T.Color(.1,.26,.95),horizon:new T.Color(.3,.52,1),below:new T.Color(.05,.18,.4),
  sunDir,sunColor:new T.Color(45,42,36),showSun:!beachView,sunAura:.25,
  // Puffy white popcorn cumulus (bright cores even backlit: the PS look, not a storm front).
  clouds:{cover:.4,base:1300,top:2900,scale:1/900,density:.1,lit:new T.Color(2.1,2.05,2),shade:new T.Color(1.15,1.12,1.3),churn:.14,silver:.35,fade:16000,steps:64,offset:new T.Vector2(-2600,-1800)},
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.55;
 const env=skyCube(ctx.renderer,sky.mesh);
 scene.fog=new T.FogExp2(new T.Color(.36,.56,1),.00007);

 // Seabed across the view (x across, -z ahead), by distance u seaward of the shoreline:
 // beach (u<0) → white-sand lagoon (0-14 m) → living reef (14-34 m) → drop into the pass.
 const shoreX=(z:number)=>-15+2.5*Math.sin(z*.045+1)+(z<-60?(z+60)*.18:0);
 const n2=(x:number,z:number,f:number,o=0)=>fbm3(x*f+o,0,z*f+o*.37);
 const layout=(x:number,z:number)=>{
  const u=x-shoreX(z)+(n2(x,z,.08,2)-.5)*5;
  let y:number;
  if(u<0)y=Math.min(1.7,-u*.13)+(n2(x,z,.2,5)-.5)*.3*Math.min(1,-u/6);
  else if(u<14)y=-.05-u*.075+(n2(x,z,.5,8)-.5)*.15;
  else if(u<34)y=-1.1-(u-14)*.03+(n2(x,z,.35)-.5)*.9+(n2(x,z,1.4,9)-.5)*.35;
  else{const t=Math.min(1,(u-34)/14);const top=-1.7+(n2(x,z,.35)-.5)*.9;y=top+(-24-top)*(1-Math.pow(1-t,2.2));}
  const sand=1-Math.min(1,Math.max(0,(u-10)/6));
  return {y,sand,u};
 };
 const top=!beachView;
 const X0=top?-30:-70,X1=top?60:90,Z0=top?20:24,Z1=top?-40:-340,dx=top?.3:.35;
 const nx=Math.round((X1-X0)/dx),rows:number[]=[];
 for(let z=Z0;z>=Z1;){rows.push(z);z-=z>-40?.35:z>-120?.8:2;}
 const pos=new Float32Array((nx+1)*rows.length*3),sandA=new Float32Array((nx+1)*rows.length),idx:number[]=[];
 rows.forEach((z,j)=>{for(let i=0;i<=nx;i++){const x=X0+i*dx,k=j*(nx+1)+i,l=layout(x,z);pos[k*3]=x;pos[k*3+1]=l.y;pos[k*3+2]=z;sandA[k]=l.sand;}});
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;idx.push(a,a+1,b,b,a+1,b+1);}
 const bedGeo=new T.BufferGeometry();bedGeo.setAttribute('position',new T.BufferAttribute(pos,3));bedGeo.setAttribute('aSand',new T.BufferAttribute(sandA,1));bedGeo.setIndex(idx);bedGeo.computeVertexNormals();

 const spectrum=waveSpectrum({seed:beachView?71:73,tile:4.6,loop:duration,minCycles:.35,maxCycles:15,slope:.1,speed:.6,falloff:1.05,direction:-Math.PI/2+.4,spread:1.5,period:{x:null,z:null}});
 const absorb=new T.Vector3(.36,.05,.05);
 const caustics=createCaustics(spectrum,ctx.time,{depth:1.2,sunDir,size:4096,grid:1400,dispersion:.03,maxGain:40,window:top?{x:2,z:-24,size:30,margin:1.2}:{x:-24,z:-48,size:48,margin:1.2}});
 const coral=await texture('/assets/water/coral-reef-bed.jpg'),sand=await texture('/assets/water/sand-bed.jpg');
 const bedMat=new T.MeshStandardMaterial({color:new T.Color(1,1,1),roughness:.95});bedMat.fog=false;
 bedMat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{uCoral:{value:coral},uSand:{value:sand},uSandColor:{value:new T.Color(.62,.6,.5)},uPeriod:{value:PERIOD}});
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float aSand;varying vec3 vReefP;varying float vSand;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvReefP=(modelMatrix*vec4(transformed,1.)).xyz;vSand=aSand;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+CORAL_PARS).replace('#include <map_fragment>','#include <map_fragment>\n'+CORAL_ALBEDO);
 };
 bedMat.customProgramCacheKey=()=>'ml-coral-bed';
 const bed=new T.Mesh(bedGeo,withCaustics(bedMat,causticUniforms(caustics,0,{absorb,blur:1})));bed.receiveShadow=true;scene.add(bed);

 const sunLight=sunLightFor(sunDir,new T.Vector3(-14,0,-30),48);scene.add(sunLight,sunLight.target);

 if(beachView){
  // Tahiti Iti's real peaks behind the beach.
  const island=new T.Group();const {mesh}=await tahitiIti({x:-150,z:-60});island.add(mesh);island.rotation.y=Math.PI+.7;island.position.set(-120,0,0);scene.add(island);
  // Palms along the beach, leaning out over the lagoon; hibiscus and jungle behind.
  const sway=swayUniforms(ctx.time,duration,new T.Vector3(1,0,.25).normalize(),.3),pr=rng(23),sun={dir:sunDir,color:new T.Color(1,.95,.86)};
  const palmLook={leafDark:new T.Color(.012,.085,.008),leafLight:new T.Color(.17,.45,.025),oldFronds:.1,trunkColor:new T.Color(1.1,.92,.75)};
  const kinds=[0,1,2,3].map(k=>createPalm({seed:500+k*7,height:10+k*1.8,lean:2.4+k*.6,leanDir:.15,fronds:16,frondLength:4.4+k*.5,...palmLook,coconuts:true},sway,sun));
  for(let z=10;z>-300;){
   const u=-3-pr()*7,x=shoreX(z)+u,l=layout(x,z);const palm=kinds[Math.floor(pr()*4)].clone();
   palm.position.set(x,l.y-.1,z);palm.rotation.y=(pr()-.5)*.9;palm.scale.setScalar(.85+pr()*.4);scene.add(palm);
   z-=z>-60?5+pr()*5:9+pr()*12;
  }
  // A hero palm leaning into the top-left of the frame.
  const hero=createPalm({seed:611,height:12.5,lean:6.5,leanDir:-.25,bow:1.3,fronds:18,frondLength:5.6,...palmLook},sway,sun);
  hero.position.set(shoreX(-9)-2,layout(shoreX(-9)-2,-9).y-.1,-9);scene.add(hero);
  const mats=plantMaterials(sway,sun,{translucency:.5});
  const lush={dark:new T.Color(.015,.09,.006),light:new T.Color(.2,.46,.03)};
  const shrub=shrubGeometry({seed:5,radius:1.3,height:1,leaves:800,leafSize:.3,flowers:34,flowerSize:.13,...lush});
  const shrubs:{p:T.Vector3;ry:number;s:number}[]=[],canopy:{p:T.Vector3;ry:number;s:number}[]=[];
  for(let z=8;z>-260;z-=3+pr()*4){const x=shoreX(z)-12-pr()*6;shrubs.push({p:new T.Vector3(x,layout(x,z).y,z),ry:pr()*6.28,s:.8+pr()*.7});}
  for(let z=0;z>-320;z-=6+pr()*6){const x=shoreX(z)-24-pr()*20;canopy.push({p:new T.Vector3(x,layout(x,z).y-.3,z),ry:pr()*6.28,s:1+pr()*.8});}
  scene.add(plantMesh(scatter(shrub.leaves,shrubs),mats));if(shrub.flowers)scene.add(plantMesh(scatter(shrub.flowers,shrubs),mats));
  scene.add(plantMesh(scatter(shrubGeometry({seed:12,radius:6,height:5,leaves:1400,leafSize:1.1,...lush,sway:.05}).leaves,canopy),mats));
  scene.add(rainbow(new T.Vector3(-.35,-.42,-1).normalize()));
 }

 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.002,.07,.16),refraction:.03,mirrorDistort:.03,env,envMix:beachView?.55:1,reflectivity:beachView?.6:1,reflectTint:new T.Color(.85,.95,1),
  glint:beachView?60:220,glintPower:beachView?2600:1800,sheen:beachView?.2:.8,sheenPower:140,glintSpread:30,
  glitter:{size:.02,tilt:.35,amount:beachView?.05:.03,intensity:beachView?900:700,power:2600}},{dir:sunDir,color:new T.Color(1,.96,.9)});
 const surface=new T.Mesh(new T.PlaneGeometry(4000,4000).rotateX(-Math.PI/2),water);scene.add(surface);

 const camera=new T.PerspectiveCamera(beachView?56:50,16/9,.05,12000);
 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:1.02,contrast:1.06,bloom:.07,stars:.65,starThreshold:3.5,starLength:.3,halation:.42,softFocus:.3,saturation:1.34,split:.06,shadowTint:new T.Color(.2,.3,1),haze:0,vignette:.32,aberration:.002},
  update(t){
   if(beachView){
    // A slow float over the lagoon's edge: beach and palms on the left, the reef and pass ahead-right.
    camera.position.set(-1+1.2*loopSin(t,duration,1),1.55+.08*loopSin(t,duration,2,1.1),.9*loopCos(t,duration,1));
    camera.lookAt(camera.position.x-3.5+1.2*loopSin(t,duration,1,.9),2.2,camera.position.z-20);
    camera.rotateZ(.015*loopSin(t,duration,1,2));
   }else{
    const cx=17,cz=-8;
    camera.position.set(cx+.9*loopSin(t,duration,1),7.5+.25*loopSin(t,duration,2,.8),cz+2.4+.6*loopSin(t,duration,1,Math.PI/2));
    camera.lookAt(cx+.3*loopSin(t,duration,1,.5),0,cz);
    camera.rotateZ(.04*loopSin(t,duration,1,1.4));
   }
   sky.mesh.position.copy(camera.position);
  }};
}

/** Sun with soft shadows framed over the near beach and lagoon. */
function sunLightFor(dir:T.Vector3,focus:T.Vector3,extent:number){
 const l=new T.DirectionalLight(new T.Color(1,.96,.9),3.2);l.position.copy(focus).addScaledVector(dir,extent*2);l.target.position.copy(focus);
 l.castShadow=true;l.shadow.mapSize.set(4096,4096);const c=l.shadow.camera;c.left=-extent;c.right=extent;c.top=extent;c.bottom=-extent;c.near=.1;c.far=extent*5;
 l.shadow.bias=-.0004;l.shadow.normalBias=.02;return l;
}

/** A rainbow hanging in the air in front of the mountains: a shell ~1.2 km out,
 * coloured by angle from the bow's centre (primary 40.7-42.3°, red outside; a faint
 * reversed secondary at 50-53.5°; the sky brighter inside the bow). Its right leg
 * fades into clear air. Additive, depth-tested, so near palms pass in front. */
function rainbow(center:T.Vector3){
 const mat=new T.ShaderMaterial({
  uniforms:{uCenter:{value:center}},
  vertexShader:/* glsl */`varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:/* glsl */`
   uniform vec3 uCenter;varying vec3 vDir;
   vec3 spectral(float t){ // t: 0 violet .. 1 red
    return clamp(vec3(smoothstep(.45,.85,t)+.35*smoothstep(.15,0.,t),smoothstep(.15,.5,t)*smoothstep(1.,.62,t),smoothstep(.6,.2,t)),0.,1.);
   }
   void main(){
    vec3 d=normalize(vDir);float a=degrees(acos(clamp(dot(d,uCenter),-1.,1.)));
    float p=smoothstep(40.,40.7,a)*smoothstep(42.6,42.,a);
    vec3 c=spectral(clamp((a-40.5)/1.9,0.,1.))*p*1.1;
    float s2=smoothstep(49.8,50.4,a)*smoothstep(53.8,53.,a);
    c+=spectral(clamp(1.-(a-50.)/3.5,0.,1.))*s2*.32;
    c+=vec3(.9,.95,1.)*.07*smoothstep(40.5,30.,a)*step(a,40.5);
    // Rises out of the sea/island, fades at the right leg.
    float el=d.y;float right=dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(-uCenter.z,0.,uCenter.x)));
    float k=smoothstep(.0,.035,el)*(1.-smoothstep(-.1,.45,right)*.85);
    gl_FragColor=vec4(c*k*.72,1.);
   }`,
  blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.BackSide,
 });
 const m=new T.Mesh(new T.SphereGeometry(1200,96,48),mat);m.renderOrder=10;m.frustumCulled=false;
 m.onBeforeRender=(_r,_s,cam)=>m.position.copy(cam.position);
 return m;
}
