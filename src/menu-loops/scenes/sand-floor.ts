import * as T from 'three';
import {waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {skyEnvironment,texture,loopSin,type BuildContext,type LoopScene} from '../kit';

/**
 * A shallow sand bed in warm low sun: soft peach caustic lines over blue-grey
 * sand, cool at the top of the frame and warm at the bottom. The camera drifts
 * exactly one ripple tile per loop (sand texture and caustics repeat on it).
 */
export async function sandFloor(ctx:BuildContext):Promise<LoopScene>{
 const duration=8,fps=24,depth=.6;
 const sunDir=new T.Vector3(.55,.62,-.4).normalize(),absorb=new T.Vector3(.5,.2,.14);
 const scene=new T.Scene();
 const cam=new T.Vector3(0,2.1,.25),look=new T.Vector3(0,0,-.12);
 const camera=new T.PerspectiveCamera(52,16/9,.05,4000);camera.position.copy(cam);camera.lookAt(look);

 const sky=createSky({zenith:new T.Color(.05,.12,.85),mid:new T.Color(.18,.32,1),horizon:new T.Color(.55,.68,1),sunDir,sunColor:new T.Color(40,36,30),showSun:true},ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.4;

 const spectrum=waveSpectrum({seed:5,tile:4,loop:duration,minCycles:1,maxCycles:14,slope:.2,speed:.32,falloff:1.05});
 const caustics=createCaustics(spectrum,ctx.time,{depth,sunDir,size:1024,grid:440,dispersion:.004,maxGain:40});
 const map=await texture('/assets/water/sand-bed.jpg',{repeat:[10,10]});
 const floor=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2),withCaustics(new T.MeshStandardMaterial({map,color:new T.Color(.42,.42,.44),roughness:.95}),causticUniforms(caustics,0,{absorb,blur:1.2})));
 floor.position.y=-depth;floor.receiveShadow=true;scene.add(floor);

 const sun=new T.DirectionalLight(new T.Color(1,.6,.36),4.2);sun.position.copy(sunDir).multiplyScalar(30);scene.add(sun);

 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.02,.06,.1),refraction:.035,mirrorDistort:.05,glint:0,glintPower:4200,sheen:0,sheenPower:260,fresnelFloor:0},{dir:sunDir,color:new T.Color(1,.95,.88)});
 const surface=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2),water);scene.add(surface);

 const tile=spectrum.tile,aim=look.clone().sub(cam);
 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:.72,bloom:.08,stars:0,halation:.5,halationThreshold:.6,softFocus:.45,saturation:1.25,split:.06,bottomTint:new T.Color(1.4,1.0,.66),topTint:new T.Color(.45,.72,.88),shadowTint:new T.Color(.15,.55,.85),highlightTint:new T.Color(1,.6,.4),haze:.02,hazeColor:new T.Color(.55,.65,.85),vignette:.35},
  update(t){
   const sway=.18*loopSin(t,duration,1);
   camera.position.set(cam.x+sway,cam.y+.06*loopSin(t,duration,2,.6),cam.z-tile*t/duration);
   camera.lookAt(camera.position.clone().add(aim).add(new T.Vector3(sway*.4,0,0)));
   camera.rotateZ(.04*loopSin(t,duration,1,1.2));
   sky.mesh.position.copy(camera.position);
  }};
}
