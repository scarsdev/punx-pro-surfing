import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {shrubGeometry,grassGeometry,fernGeometry,plantMaterials,plantMesh,scatter} from '../plants';
import {fbm3} from '../rocks';
import {samplePath,sweep} from '../shapes';
import {canvasTexture,skyEnvironment,sunLight,texture,loopSin,type BuildContext,type LoopScene} from '../kit';

/**
 * Endless glide down a long, narrow lap pool on a palm-lined spit, straight
 * into a striped retro sunset: red copings, blue mosaic walls, gold sand
 * decks, a leaning coconut palm arching over the water every period, and the
 * sun's path glittering orange on the ripples. Everything repeats every
 * PERIOD metres along -z and the camera travels exactly one period per loop.
 */
const PERIOD=24;

/** The spit "ends" a fixed distance ahead of the camera: land, pool walls and
 * props melt into the sky (an aerial-perspective fog that uses the sky
 * gradient in the view direction), then dissolve (alpha-to-coverage on the
 * MSAA targets) between `near` and `far` metres ahead, so the pool runs out
 * into open sea under the sun. The fade rides with the camera, so it is
 * identical at t=0 and t=duration. */
type Fade={uFadeZ:{value:number};uFadeNear:{value:number};uFadeFar:{value:number}}&Record<string,T.IUniform>;
const FADE_SKY=/* glsl */`
 uniform vec3 uZenith,uMid,uHorizon,uGlow,uSunDir,uSunColor,uSunEdge;uniform float uGlowH,uSunAura,uSunGlow,uSunHalo,uSunSize;
 varying vec3 vFadeW;
 vec3 fadeSky(vec3 d){
  float e=max(d.y,0.);
  vec3 c=mix(uMid,uZenith,smoothstep(0.,.75,pow(e,.7)));
  c=mix(uHorizon,c,smoothstep(0.,.32,e));
  c=mix(c,uGlow,exp(-e/max(uGlowH,1e-3)));
  float s=dot(d,uSunDir);vec3 ch=uSunColor/max(max(uSunColor.r,uSunColor.g),max(uSunColor.b,1e-4));
  c+=ch*uSunAura*pow(max(s,0.),8.)*.35;
  c+=uSunEdge*uSunGlow*.08*exp(-max(acos(clamp(s,-1.,1.))-uSunSize,0.)/(uSunSize*.9));
  c+=ch*uSunHalo*.6*pow(max(s,0.),60.);
  return c;
 }`;
function fadeAhead<M extends T.Material>(m:M,u:Fade):M{
 const prior=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.onBeforeCompile=(shader,r)=>{
  prior?.call(m,shader,r);
  Object.assign(shader.uniforms,u);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying float vFadeD;varying vec3 vFadeW;uniform float uFadeZ;')
   .replace('#include <project_vertex>','#include <project_vertex>\n{vec4 fw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nfw=instanceMatrix*fw;\n#endif\nvFadeW=(modelMatrix*fw).xyz;vFadeD=uFadeZ-vFadeW.z;}');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vFadeD;uniform float uFadeNear,uFadeFar;'+FADE_SKY)
   .replace('#include <opaque_fragment>','diffuseColor.a*=smoothstep(uFadeFar,uFadeNear,vFadeD);\n#include <opaque_fragment>')
   .replace('#include <fog_fragment>','#include <fog_fragment>\n{float k=smoothstep(uFadeNear-22.,uFadeFar,vFadeD);gl_FragColor.rgb=mix(gl_FragColor.rgb,fadeSky(normalize(vFadeW-cameraPosition)),k);}');
 };
 m.customProgramCacheKey=()=>'ml-fade|'+key;
 m.alphaToCoverage=true;
 return m;
}
export async function sunsetPool(ctx:BuildContext):Promise<LoopScene>{
 const duration=10,fps=24,R=rng(91);
 const scene=new T.Scene();
 // The visible sun (sky disc + its path on the water) sits ahead, a touch
 // right; the key light is a stylised cheat from front-right and higher so
 // trunks, copings and decks catch warm side light.
 const sunVis=new T.Vector3(.1,.2,-1).normalize();
 const keyDir=new T.Vector3(.35,.42,-.84).normalize(),keyColor=new T.Color(1,.52,.28);
 const sky=createSky({
  zenith:new T.Color(.006,.03,.042),mid:new T.Color(.026,.105,.12),horizon:new T.Color(.2,.33,.33),glow:new T.Color(1,.5,.38),glowHeight:.03,below:new T.Color(.03,.06,.08),
  sunDir:sunVis,sunColor:new T.Color(2.4,.92,.6),sunEdge:new T.Color(1.7,.1,.06),sunSize:.05,retroSun:true,sunGlow:5,sunHalo:.12,sunAura:.08,
  clouds:{cover:.4,base:700,top:1700,scale:1/800,density:.12,lit:new T.Color(2.3,1.0,.85),shade:new T.Color(.7,.42,.48),churn:.12,silver:.5,fade:70000,steps:64,offset:new T.Vector2(-400,2600)},
 },ctx.time,duration);
 // Scene-local tweak: keep the cumulus to a low band over the horizon (clear sky
 // above, so the sun is never covered).
 sky.material.fragmentShader=sky.material.fragmentShader.replace('if(uClouds>.5&&d.y>.004){','if(uClouds>.5&&d.y>.004&&d.y<.11){')
  .replace('col=col*tr+acc;','col=mix(col,col*tr+acc,smoothstep(.11,.045,d.y));');
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.55;
 const su=sky.uniforms;
 const fade:Fade={uFadeZ:{value:0},uFadeNear:{value:48},uFadeFar:{value:68},uZenith:su.uZenith,uMid:su.uMid,uHorizon:su.uHorizon,uGlow:su.uGlow,uGlowH:su.uGlowH,
  uSunDir:su.uSunDir,uSunColor:su.uSunColor,uSunEdge:su.uSunEdge,uSunAura:su.uSunAura,uSunGlow:su.uSunGlow,uSunHalo:su.uSunHalo,uSunSize:su.uSunSize};
 const F=<M extends T.Material>(m:M)=>fadeAhead(m,fade);
 scene.fog=new T.Fog(new T.Color(.22,.25,.26),45,280);

 const camera=new T.PerspectiveCamera(48,16/9,.05,4000);

 // Geometry runs straight along -z.
 const Z0=PERIOD*1.5,Z1=-PERIOD-110;
 const line=(step:number)=>samplePath(t=>new T.Vector3(0,0,Z0-t*(Z0-Z1)),Math.round((Z0-Z1)/step));
 const coarse=line(4),fine=line(.5);
 const HW=1.9,D=1.25,COPE_Y=.14,DECK_Y=.2;

 const spectrum=waveSpectrum({seed:53,tile:4,loop:duration,minCycles:2,maxCycles:26,slope:.15,speed:.45,direction:Math.PI/2,spread:1.2});
 const caustics=createCaustics(spectrum,ctx.time,{depth:D,sunDir:keyDir,size:1024,grid:420,dispersion:.014,maxGain:30});
 const absorb=new T.Vector3(.4,.11,.05);
 const cu=causticUniforms(caustics,0,{absorb,blur:1.1});

 // Small blue mosaic: 5 cm tiles, 0.8 m per texture (30 per period).
 const mosaic=(base:[number,number,number],spread:number,seed:number)=>canvasTexture(512,512,g=>{
  const r=rng(seed);g.fillStyle='#e8f2fa';g.fillRect(0,0,512,512);
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){const k=1+(r()-.5)*spread,h=r()<.06?.75:1;
   g.fillStyle=`rgb(${Math.min(255,base[0]*k*h)|0},${Math.min(255,base[1]*k*h)|0},${Math.min(255,base[2]*k*h)|0})`;g.fillRect(x*32+2,y*32+2,28,28);}
 });
 const wallTex=mosaic([30,120,215],.35,7);wallTex.repeat.set(1/.8,1/.8);
 const wallMat=F(withCaustics(new T.MeshStandardMaterial({map:wallTex,roughness:.25,side:T.DoubleSide}),cu));
 for(const s of [-1,1]){const w=new T.Mesh(sweep(coarse,[[s*HW,-D],[s*HW,COPE_Y+.02]],{vAlongZ:true}),wallMat);w.receiveShadow=true;scene.add(w);}
 // Floor: pale aqua mosaic with a dark lane line down the middle.
 const floorTex=canvasTexture(1216,256,g=>{
  const r=rng(12);g.fillStyle='#b8d8ee';g.fillRect(0,0,1216,256);
  for(let y=0;y<16;y++)for(let x=0;x<76;x++){const lane=Math.abs(x-37.5)<3,k=1+(r()-.5)*.18;
   const c=lane?[18,36,140]:[48,118,220];g.fillStyle=`rgb(${c[0]*k|0},${Math.min(255,c[1]*k)|0},${Math.min(255,c[2]*k)|0})`;g.fillRect(x*16+1,y*16+1,14,14);}
 });
 floorTex.repeat.set(1/(2*HW),1/.8);
 const floorMat=F(withCaustics(new T.MeshStandardMaterial({map:floorTex,roughness:.3,side:T.DoubleSide}),cu));
 const floor=new T.Mesh(sweep(coarse,[[-HW,-D],[HW,-D]],{vAlongZ:true}),floorMat);floor.receiveShadow=true;scene.add(floor);
 // Red coping: rounded bullnose over the water, flat top, joints every 0.6 m.
 const copeTex=canvasTexture(256,256,g=>{const r=rng(5);g.fillStyle='#ffffff';g.fillRect(0,0,256,256);
  for(let i=0;i<2500;i++){const v=225+r()*30|0;g.fillStyle=`rgba(${v},${v},${v},.5)`;g.fillRect(r()*256,r()*256,2,2);}
  g.fillStyle='rgba(60,20,10,.55)';g.fillRect(0,0,256,5);g.fillRect(0,128,256,5);});
 copeTex.repeat.set(1,1/1.2);
 const copeMat=F(withCaustics(new T.MeshStandardMaterial({map:copeTex,color:new T.Color(.95,.13,.06),emissive:new T.Color(.1,.01,.004),roughness:.42,side:T.DoubleSide}),causticUniforms(caustics,0,{absorb})));
 for(const s of [-1,1]){
  const prof:[number,number][]=[[s*HW,COPE_Y-.02],[s*(HW-.06),COPE_Y],[s*(HW-.075),COPE_Y+.05],[s*(HW-.05),COPE_Y+.1],[s*(HW+.02),COPE_Y+.125],[s*(HW+.36),COPE_Y+.125],[s*(HW+.4),COPE_Y+.09],[s*(HW+.4),DECK_Y-.02]];
  const m=new T.Mesh(sweep(coarse,prof,{vAlongZ:true}),copeMat);m.castShadow=m.receiveShadow=true;scene.add(m);
 }

 // Ground: gold sand decks, then lawn and garden, then a beach down into the sea.
 const Rc=PERIOD/(2*Math.PI);
 const pn=(x:number,z:number,f:number)=>{const a=2*Math.PI*z/PERIOD;return fbm3(x*f,Math.cos(a)*Rc*f,Math.sin(a)*Rc*f);};
 const DECK=5.4,GARDEN=24,BEACH=31;
 const gardenH=(x:number,z:number,a:number)=>{const ax=Math.abs(a),k=Math.min(1,Math.max(0,(ax-DECK)/4));
  const fall=Math.max(0,(ax-GARDEN)/(BEACH-GARDEN));return DECK_Y+k*(pn(x,z,.08)*1.4-.45)+k*k*.25-Math.pow(fall,1.4)*1.6-Math.max(0,ax-BEACH)*.12;};
 const sandTex=await texture('/assets/terrain/textures/coast_sand_01.webp',{repeat:[1/3,1/3]});
 const deckMat=F(new T.MeshStandardMaterial({map:sandTex,color:new T.Color(1.7,1.45,.78),roughness:.92,side:T.DoubleSide}));
 for(const s of [-1,1]){const prof:[number,number][]=[];for(let i=0;i<=4;i++)prof.push([s*(HW+.38+i/4*(DECK-HW-.38+.4)),0]);
  const g=new T.Mesh(sweep(coarse,prof,{height:()=>DECK_Y-.005,vAlongZ:true}),deckMat);g.receiveShadow=true;scene.add(g);}
 const grassTex=canvasTexture(512,512,g=>{const r=rng(3);g.fillStyle='#2a5a12';g.fillRect(0,0,512,512);for(let i=0;i<26000;i++){const x=r()*512,y=r()*512,l=3+r()*7,c=r();g.strokeStyle=`rgba(${30+c*80|0},${70+c*90|0},${10+c*25|0},.7)`;g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*2,y-l);g.stroke();}});
 grassTex.repeat.set(.5,.5);
 const lawnMat=F(new T.MeshStandardMaterial({map:grassTex,color:new T.Color(.75,.85,.6),roughness:.95,side:T.DoubleSide}));
 const beachMat=F(new T.MeshStandardMaterial({map:sandTex,color:new T.Color(1.3,1.0,.7),roughness:.95,side:T.DoubleSide}));
 for(const s of [-1,1]){
  const lawn:[number,number][]=[];for(let i=0;i<=22;i++)lawn.push([s*(DECK-.1+i/22*(GARDEN+1-DECK)),0]);
  const g=new T.Mesh(sweep(fine,lawn,{height:gardenH,vAlongZ:true}),lawnMat);g.receiveShadow=true;scene.add(g);
  const beach:[number,number][]=[];for(let i=0;i<=16;i++)beach.push([s*(GARDEN+.5+i/16*30),0]);
  const b=new T.Mesh(sweep(fine,beach,{height:gardenH,vAlongZ:true}),beachMat);b.receiveShadow=true;scene.add(b);
 }

 // One period of props, cloned down the spit. Tall things keep out of the
 // sight line to the sun (x ~ 0.1 z) so the disc is never covered.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(.9,0,.4).normalize(),.28);
 const sun={dir:keyDir,color:keyColor};
 const reps:number[]=[];for(let k=-1;-k*PERIOD>Z1+PERIOD*.5;k++)reps.push(-k*PERIOD);
 const repeat=(obj:T.Object3D)=>{for(const dz of reps){const o=obj.clone();o.position.z+=dz;scene.add(o);}};
 const at=(x:number,z:number)=>new T.Vector3(x,gardenH(x,z,x),z);
 const leafDark=new T.Color(.007,.018,.004),leafLight=new T.Color(.075,.1,.015);
 type PalmSpec={x:number;z:number;h:number;lean:number;dir:number;bow?:number;hero?:boolean};
 const palms:PalmSpec[]=[
  {x:-7.2,z:-3,h:12.5,lean:4.2,dir:-.1,bow:3,hero:true},
  {x:-13,z:-16,h:10,lean:1.6,dir:2.6},{x:-18,z:-9,h:11.5,lean:2,dir:2.2},
  {x:12.5,z:-12,h:10.5,lean:2.4,dir:-.3},{x:14.5,z:-15.5,h:12.5,lean:1.4,dir:.6},{x:13,z:-19,h:8.5,lean:2.2,dir:.2},
  {x:19,z:-5,h:11,lean:1.5,dir:.3},{x:21,z:-22,h:9.5,lean:1.8,dir:1},
 ];
 for(const [i,d] of palms.entries()){
  const palm=createPalm({seed:300+i*23,height:d.h,lean:d.lean,leanDir:d.dir,bow:d.bow,fronds:d.hero?18:15+Math.floor(R()*3),frondLength:d.h*(d.hero?.4:.42),
   leafDark,leafLight,oldFronds:.12,trunkColor:new T.Color(1.15,.9,.7),trunkRadius:d.hero?.19:.17},sway,sun);
  palm.traverse(o=>{if(o instanceof T.Mesh){const m=o.material as T.MeshStandardMaterial;if(m.vertexColors)m.roughness=.75;F(m);}});
  palm.position.copy(at(d.x,d.z)).setY(gardenH(d.x,d.z,d.x)-.05);repeat(palm);
 }

 const mats=plantMaterials(sway,sun,{translucency:.35,roughness:.6});F(mats.color);
 const lush={dark:new T.Color(.004,.025,.004),light:new T.Color(.06,.14,.015)};
 const shrubP:{p:T.Vector3;ry:number;s:number}[]=[],fernP:typeof shrubP=[],canopyP:typeof shrubP=[],tufts:T.Vector3[]=[];
 for(const s of [-1,1]){
  for(let z=0;z>-PERIOD;z-=1.6+R()*2){const x=s*(DECK+.6+R()*3.5);(R()<.6?shrubP:fernP).push({p:at(x,z),ry:R()*6.28,s:.8+R()*.9});}
  for(let z=0;z>-PERIOD;z-=3.2+R()*3){const x=s*(DECK+5+R()*16);const p=at(x,z);p.y-=.3;canopyP.push({p,ry:R()*6.28,s:.6+R()*.8});}
  for(let z=0;z>-PERIOD;z-=.3)tufts.push(at(s*(DECK+.05+R()*.6),z));
 }
 const group=new T.Group();
 group.add(plantMesh(scatter(shrubGeometry({seed:5,radius:1,height:.8,leaves:700,leafSize:.28,...lush}).leaves,shrubP),mats));
 group.add(plantMesh(scatter(fernGeometry({seed:8,leaves:16,length:1.2,width:.15,...lush}),fernP),mats));
 group.add(plantMesh(scatter(shrubGeometry({seed:12,radius:3.4,height:2.6,leaves:4200,leafSize:.4,dark:new T.Color(.003,.018,.003),light:new T.Color(.04,.1,.012),sway:.06}).leaves,canopyP),mats));
 const matte=plantMaterials(sway,sun,{translucency:.15,roughness:1,key:'matte'});F(matte.color);
 group.add(plantMesh(grassGeometry(tufts,{seed:2,bladesPerTuft:9,height:.3,dark:new T.Color(.015,.06,.008),light:new T.Color(.09,.2,.02)}),matte));
 repeat(group);

 const light=sunLight(keyDir,keyColor,4.2,new T.Vector3(),38);scene.add(light,light.target);

 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.004,.03,.055),refraction:.014,mirrorDistort:.05,glint:70,glintPower:900,sheen:.5,sheenPower:60,glintSpread:12,
  reflectivity:.5,reflectTint:new T.Color(1,.62,.48),glitter:{size:.03,tilt:.32,amount:.025,intensity:160,power:1400},glitterWrap:true},{dir:sunVis,color:new T.Color(1,.22,.07)});
 const surface=new T.Mesh(new T.PlaneGeometry(1600,1600).rotateX(-Math.PI/2),water);scene.add(surface);

 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:1,bloom:.1,stars:.3,starThreshold:8,starLength:.25,halation:.7,halationTint:new T.Color(1,.24,.12),halationThreshold:.7,softFocus:.55,aberration:.003,haze:.03,hazeColor:new T.Color(1,.6,.5),
   saturation:1.35,contrast:1.06,split:.1,shadowTint:new T.Color(.1,.45,.6),highlightTint:new T.Color(1,.6,.35),vignette:.45},
  update(t){
   const z=Z0-PERIOD*1.2-PERIOD*t/duration;
   camera.position.set(-.3+.06*loopSin(t,duration,1,.4),.72+.04*loopSin(t,duration,2,.9),z);
   camera.lookAt(-.1+.15*loopSin(t,duration,1,1.6),2.6+.12*loopSin(t,duration,1,.3),z-40);
   camera.rotateZ(.012*loopSin(t,duration,1,2.1));
   sky.mesh.position.copy(camera.position);
   fade.uFadeZ.value=z;
   const focus=new T.Vector3(0,0,z-22);
   light.target.position.copy(focus);light.position.copy(focus).addScaledVector(keyDir,76);light.target.updateMatrixWorld();
  }};
}
