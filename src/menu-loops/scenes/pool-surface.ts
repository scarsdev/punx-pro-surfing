import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {canvasTexture,skyEnvironment,texture,loopSin,type BuildContext,type LoopScene} from '../kit';

/**
 * Looking straight down into sunlit water: the caustic net on the floor seen
 * through the ripples, a few star glints. Variants: light aqua plaster pool,
 * deep cobalt water, and a shallow sand bed in warm low sun.
 */
export type PoolSurfaceVariant='aqua'|'cobalt'|'sand';

export async function poolSurface(ctx:BuildContext,variant:PoolSurfaceVariant):Promise<LoopScene>{
 const duration=8,fps=24;
 const cfg={
  aqua:{depth:1.6,sun:new T.Vector3(1,.34,.45),sunColor:new T.Color(1,.96,.9),sunI:3.0,floor:new T.Color(.8,.88,.9),absorb:new T.Vector3(1.25,.4,.22),scatter:new T.Color(.012,.06,.11),tile:4,slope:.16,minC:2,maxC:16,cam:new T.Vector3(0,4.2,1.1),look:new T.Vector3(0,0,-.3),fov:46},
  cobalt:{depth:1.6,sun:new T.Vector3(-1,.36,.5),sunColor:new T.Color(1,.97,.92),sunI:3.8,floor:new T.Color(.85,.9,.95),absorb:new T.Vector3(1.5,.22,.12),scatter:new T.Color(.002,.05,.13),tile:4,slope:.16,minC:2,maxC:16,cam:new T.Vector3(0,6.4,1.5),look:new T.Vector3(0,0,-.5),fov:48},
  sand:{depth:.6,sun:new T.Vector3(.55,.62,-.4),sunColor:new T.Color(1,.6,.36),sunI:4.2,floor:new T.Color(1,1,1),absorb:new T.Vector3(.5,.2,.14),scatter:new T.Color(.02,.06,.1),tile:4,slope:.2,minC:1,maxC:14,cam:new T.Vector3(0,2.1,.25),look:new T.Vector3(0,0,-.12),fov:52},
 }[variant];
 const sunDir=cfg.sun.clone().normalize();
 const scene=new T.Scene();
 const camera=new T.PerspectiveCamera(cfg.fov,16/9,.05,4000);camera.position.copy(cfg.cam);camera.lookAt(cfg.look);

 const sky=createSky({zenith:new T.Color(.05,.12,.85),mid:new T.Color(.18,.32,1),horizon:new T.Color(.55,.68,1),sunDir,sunColor:new T.Color(40,36,30),showSun:true},ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=variant==='sand'?.4:.55;

 const spectrum=waveSpectrum({seed:variant==='aqua'?11:variant==='cobalt'?11:5,tile:cfg.tile,loop:duration,minCycles:cfg.minC,maxCycles:cfg.maxC,slope:cfg.slope,speed:variant==='sand'?.32:.42,falloff:1.05});
 const caustics=createCaustics(spectrum,ctx.time,{depth:cfg.depth,sunDir,size:1024,grid:440,dispersion:variant==='sand'?.004:.01,maxGain:40});
 const cu=causticUniforms(caustics,0,{absorb:cfg.absorb,blur:1.2});

 // Floor: fine plaster / tiles / sand.
 let floorMat:T.MeshStandardMaterial;
 if(variant==='sand'){
  const map=await texture('/assets/water/sand-bed.jpg',{repeat:[10,10]});
  floorMat=new T.MeshStandardMaterial({map,color:new T.Color(.42,.42,.44),roughness:.95});
 }else{
  const plaster=canvasTexture(1024,1024,g=>{
   const img=g.createImageData(1024,1024);
   const r=rng(17);for(let i=0;i<img.data.length;i+=4){const n=228+r()*22;img.data[i]=n;img.data[i+1]=n;img.data[i+2]=n;img.data[i+3]=255;}
   g.putImageData(img,0,0);
  });
  plaster.repeat.set(10,10);
  floorMat=new T.MeshStandardMaterial({map:plaster,color:cfg.floor,roughness:.9});
 }
 withCaustics(floorMat,cu);
 const floor=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2),floorMat);floor.position.y=-cfg.depth;floor.receiveShadow=true;scene.add(floor);

 const sun=new T.DirectionalLight(cfg.sunColor,cfg.sunI);sun.position.copy(sunDir).multiplyScalar(30);scene.add(sun);

 const water=waterMaterial(spectrum,ctx.time,{absorb:cfg.absorb,scatter:cfg.scatter,refraction:variant==='sand'?.035:.06,mirrorDistort:.05,
  glint:variant==='sand'?0:4000,glintPower:4200,sheen:variant==='sand'?0:1.2,sheenPower:260,fresnelFloor:variant==='sand'?0:variant==='cobalt'?.035:.01,
  glitter:variant==='sand'?undefined:{size:.016,tilt:.5,amount:variant==='cobalt'?.035:.07,intensity:variant==='cobalt'?900:1400,power:3000},glitterWrap:true},{dir:sunDir,color:new T.Color(1,.95,.88)});
 const surface=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2),water);scene.add(surface);

 const post={
  aqua:{exposure:.86,bloom:.06,stars:.6,starThreshold:3,starAngle:.3,starLength:.2,halation:.32,softFocus:.28,saturation:1.08,split:.05,haze:.05,hazeColor:new T.Color(.7,.85,1),vignette:.25},
  cobalt:{exposure:.68,contrast:1.28,bloom:.07,stars:.45,starThreshold:3.5,starAngle:.2,starLength:.15,halation:.3,softFocus:.2,saturation:1.3,split:.04,haze:.0,vignette:.4},
  sand:{exposure:.72,bloom:.08,stars:0,halation:.5,halationThreshold:.6,softFocus:.45,saturation:1.25,split:.06,bottomTint:new T.Color(1.4,1.0,.66),topTint:new T.Color(.45,.72,.88),shadowTint:new T.Color(.15,.55,.85),highlightTint:new T.Color(1,.6,.4),haze:.02,hazeColor:new T.Color(.55,.65,.85),vignette:.35},
 }[variant];
 // Drift: exactly one ripple tile per loop (floor texture, caustics and glitter all
 // repeat on that tile), with a gentle periodic sway and roll.
 const tile=spectrum.tile,start=camera.position.clone(),aim=cfg.look.clone().sub(cfg.cam);
 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],post,update(t){
  const k=t/duration,sway=.18*loopSin(t,duration,1);
  camera.position.set(start.x+sway,start.y+.06*loopSin(t,duration,2,.6),start.z-tile*k);
  camera.lookAt(camera.position.clone().add(aim).add(new T.Vector3(sway*.4,0,0)));
  camera.rotateZ(.04*loopSin(t,duration,1,1.2));
  sky.mesh.position.copy(camera.position);
 }};
}
