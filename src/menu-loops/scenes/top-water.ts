import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {canvasTexture,skyCube,skyEnvironment,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * Looking down into water, for the info-heavy screens:
 * - 'aqua': a sunlit pool. Thin white caustic filaments in rounded cells on a
 *   pale floor, seen through muted teal water.
 * - 'deep': open deep water from above at an angle. Crinkled cyan-white sky
 *   reflections on wind ripples over a dark cerulean body; no floor.
 * Ripples are continuous in direction (no lattice snapping, which made boxy
 * interference), so the camera floats on a closed path instead of drifting.
 */
export async function topWater(ctx:BuildContext,variant:'aqua'|'deep'):Promise<LoopScene>{
 const duration=10,fps=24,aqua=variant==='aqua';
 const scene=new T.Scene();
 // Deep: the sun is nearly overhead behind the camera, so its mirror hotspot sits just
 // below the frame and moderately tilted ripple facets glitter all over the surface.
 const sunDir=(aqua?new T.Vector3(.55,1,.3):new T.Vector3(.05,1,.34)).normalize();
 const sky=createSky(aqua?{
  zenith:new T.Color(.3,.48,.75),mid:new T.Color(.5,.68,.92),horizon:new T.Color(.95,1,1.05),below:new T.Color(.3,.4,.5),
  sunDir,sunColor:new T.Color(40,37,32),showSun:true,sunAura:.2,
 }:{
  zenith:new T.Color(.004,.03,.18),mid:new T.Color(.03,.3,.8),horizon:new T.Color(.3,2.2,3.2),glow:new T.Color(.35,2.4,3.4),glowHeight:.18,below:new T.Color(.05,.15,.35),
  sunDir,sunColor:new T.Color(40,37,32),showSun:true,sunAura:.1,
  clouds:{cover:.5,base:900,top:2200,scale:1/700,density:.12,lit:new T.Color(2.2,2.2,2.2),shade:new T.Color(.5,.6,.9),churn:.1,fade:12000,steps:48},
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=aqua?.5:.3;
 const env=skyCube(ctx.renderer,sky.mesh);

 const camera=new T.PerspectiveCamera(aqua?48:46,16/9,.05,4000);
 // Aqua: nearly straight down (slight tilt, as the reference). Deep: an oblique look.
 const camBase=aqua?new T.Vector3(0,2.3,.5):new T.Vector3(0,5.6,1.95),look=aqua?new T.Vector3(0,0,-.25):new T.Vector3(0,0,-.9);

 const spectrum=waveSpectrum(aqua?
  {seed:41,tile:4,loop:duration,minCycles:1.5,maxCycles:24,slope:.17,speed:.5,falloff:1.05,period:{x:null,z:null}}:
  {seed:63,tile:4,loop:duration,minCycles:1.6,maxCycles:32,slope:.3,speed:.62,falloff:.8,direction:Math.PI/2,spread:1.1,period:{x:null,z:null}});

 const depth=aqua?1.15:40;
 const absorb=aqua?new T.Vector3(1.05,.36,.2):new T.Vector3(.6,.16,.07);
 let caustics;
 if(aqua){
  // Caustics only over what the camera sees: thin filaments need ~1.5 mm texels.
  caustics=createCaustics(spectrum,ctx.time,{depth,sunDir,size:4096,grid:1300,dispersion:.004,maxGain:60,window:{x:-4,z:-4.4,size:8,margin:.9}});
  const cu=causticUniforms(caustics,0,{absorb,blur:1});
  const r=rng(17);
  const plaster=canvasTexture(1024,1024,g=>{
   const img=g.createImageData(1024,1024);
   for(let i=0;i<img.data.length;i+=4){const n=226+r()*24;img.data[i]=n;img.data[i+1]=n;img.data[i+2]=n;img.data[i+3]=255;}
   g.putImageData(img,0,0);
   // Soft mottling so the floor isn't a flat card.
   for(let k=0;k<160;k++){const x=r()*1024,y=r()*1024,rad=40+r()*140,a=.03+r()*.05;const gr=g.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,`rgba(${r()<.5?'190,205,210':'255,255,255'},${a})`);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-rad,y-rad,rad*2,rad*2);}
  });
  plaster.repeat.set(6,6);
  const floor=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2),withCaustics(new T.MeshStandardMaterial({map:plaster,color:new T.Color(.82,.9,.9),roughness:.92}),cu));
  floor.position.y=-depth;scene.add(floor);
 }
 const sun=new T.DirectionalLight(new T.Color(1,.96,.9),aqua?3.5:2.5);sun.position.copy(sunDir).multiplyScalar(30);scene.add(sun);

 const water=waterMaterial(spectrum,ctx.time,aqua?{
  absorb,scatter:new T.Color(.012,.07,.1),refraction:.04,mirrorDistort:.03,env,envMix:1,reflectivity:1,
  fresnelFloor:.02,glint:0,sheen:0,glitter:{size:.012,tilt:.45,amount:.006,intensity:700,power:3000},
 }:{
  absorb,scatter:new T.Color(.002,.07,.16),refraction:0,env,envMix:1,reflectivity:3.2,fresnelFloor:.02,
  glint:3,glintPower:900,sheen:1.1,sheenPower:55,glitter:{size:.02,tilt:.35,amount:.012,intensity:400,power:2600},
 },{dir:sunDir,color:aqua?new T.Color(1,.96,.9):new T.Color(.3,1,1.25)});
 const surface=new T.Mesh(new T.PlaneGeometry(400,400,1,1).rotateX(-Math.PI/2),water);scene.add(surface);

 const post=aqua?
  {exposure:.62,contrast:1.2,bloom:.07,stars:.25,starThreshold:3.5,starLength:.12,halation:.35,halationTint:new T.Color(1,.45,.25),softFocus:.42,saturation:.95,split:.04,haze:.03,hazeColor:new T.Color(.62,.8,.86),vignette:.22,aberration:.002}:
  {exposure:.95,contrast:1.12,bloom:.06,stars:.3,starThreshold:6,starLength:.12,halation:.2,softFocus:.2,saturation:1.05,split:.03,haze:0,vignette:.32,aberration:.0018};

 const aim=look.clone().sub(camBase);
 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:caustics?[caustics]:[],post,
  update(t){
   // A slow closed float: a wide ellipse, a little breathing in height, a gentle yaw sway.
   const ex=aqua?.42:1.1,ez=aqua?.3:.8;
   camera.position.set(camBase.x+ex*loopSin(t,duration,1),camBase.y+(aqua?.12:.25)*loopSin(t,duration,2,.8),camBase.z+ez*loopCos(t,duration,1));
   const yaw=(aqua?.07:.05)*loopSin(t,duration,1,1.1);
   const a=aim.clone().applyAxisAngle(new T.Vector3(0,1,0),yaw);
   camera.lookAt(camera.position.clone().add(a));
   camera.rotateZ((aqua?.05:.02)*loopSin(t,duration,1,2.2));
   sky.mesh.position.copy(camera.position);
  }};
}
