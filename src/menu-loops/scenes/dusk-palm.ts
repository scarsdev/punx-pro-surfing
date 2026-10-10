import * as T from 'three';
import {waveSpectrum} from '../waves';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {outsideTrunk} from './palm-island';
import {skyCube,skyEnvironment,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * Last light from a terrace: a white-hot, red-ringed sun sitting on a dark olive
 * sea, its path broken into glittering orange flakes all the way to the
 * foot of the frame; a leaning coconut palm in silhouette, its fronds
 * reaching across the sun; a dark rail low in the frame catching the glow.
 * Shot soft and milky like an old snapshot (heavy soft focus, red halation).
 */
export async function duskPalm(ctx:BuildContext):Promise<LoopScene>{
 const duration=10,fps=24;
 const scene=new T.Scene();
 const el=3*Math.PI/180,az=-11*Math.PI/180;
 const sunDir=new T.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
 const sky=createSky({
  zenith:new T.Color(.052,.059,.074),mid:new T.Color(.061,.068,.083),horizon:new T.Color(.074,.076,.082),glow:new T.Color(.08,.078,.08),glowHeight:.03,below:new T.Color(.012,.012,.012),
  sunDir,sunColor:new T.Color(3,2.75,2.6),sunEdge:new T.Color(5,.28,.04),sunSize:.056,sunGlow:.06,sunHalo:0,sunAura:0,
 },ctx.time,duration);
 // A white-hot core inside a saturated red-orange ring that hugs the rim, then a short red glow
 // (a long lens, slightly out of focus). The rim colour stays very low in green so it survives
 // the tone curve as red-orange instead of rolling off to peach.
 sky.material.fragmentShader=sky.material.fragmentShader.replace('col+=uSunColor*disc;',
  'disc=smoothstep(uSunSize*1.03,uSunSize*.9,ang);col+=mix(uSunColor,uSunEdge*1.5,smoothstep(.62,1.,ang/uSunSize))*disc;'
  +'float rr=(ang-uSunSize)/(uSunSize*.24);col+=uSunEdge*1.2*exp(-rr*rr)*(1.-.5*disc);'
  +'col+=uSunEdge*.3*exp(-max(ang-uSunSize,0.)/(uSunSize*.45))*(1.-disc);')
  // The wide glow is a faint orange (on the grey sky a pure red would read pink), not the core's colour.
  .replace('col+=chroma*uSunGlow*1.5*','col+=vec3(1.,.42,.09)*uSunGlow*1.5*');
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.5;
 const env=skyCube(ctx.renderer,sky.mesh);

 const camera=new T.PerspectiveCamera(40,16/9,.05,8000);
 const EYE=new T.Vector3(0,6,0);

 // The palm stands on the beach below the terrace, its crown just above eye level.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(.85,0,.5).normalize(),.38);
 const warm=new T.Color(1,.42,.18);
 const palm=createPalm({seed:1818,height:7.3,lean:1.4,leanDir:-.2,bow:.4,fronds:15,frondLength:4.6,droop:.8,
  leafDark:new T.Color(.014,.01,.003),leafLight:new T.Color(.034,.026,.008),oldFronds:.1,trunkColor:new T.Color(.75,.55,.42),trunkRadius:.25,coconuts:true},sway,{dir:sunDir,color:warm.clone().multiplyScalar(.06)});
 outsideTrunk(palm);
 palm.position.set(.6,-.5,-9.6);scene.add(palm);

 // No direct light on the palm: it reads as a silhouette against the glow. The
 // trunk's rings and the rails keep a faint warm glow of their own (the light
 // bouncing off the terrace), so they don't go flat black.
 palm.traverse(o=>{if(o instanceof T.Mesh){const m=o.material as T.MeshStandardMaterial;if(m.bumpMap){m.emissive.setRGB(.26,.15,.06);m.emissiveMap=m.map;}}});

 // Terrace rails: a rounded top rail and a second bar at the foot of the frame.
 const railMat=new T.MeshStandardMaterial({color:new T.Color(.48,.27,.13),emissive:new T.Color(.075,.045,.02),roughness:.42,metalness:.2,envMapIntensity:1.2});
 // The rails run slightly toward the camera on the right, so they dip across the frame.
 const rails=new T.Group();rails.rotation.y=-.1;rails.position.z=-.15;scene.add(rails);
 const rail=(y:number,z:number,r:number)=>{const m=new T.Mesh(new T.CylinderGeometry(r,r,40,24).rotateZ(Math.PI/2),railMat);m.position.set(0,y,z);rails.add(m);};
 rail(5.5,-1.8,.032);rail(5.36,-1.5,.028);
 // The glow caught along the top of the near rail.
 const glow=new T.Mesh(new T.CylinderGeometry(.012,.012,40,8).rotateZ(Math.PI/2),new T.MeshBasicMaterial({color:new T.Color(.2,.075,.03)}));glow.position.set(0,5.528,-1.796);rails.add(glow);

 const spectrum=waveSpectrum({seed:18,tile:12,loop:duration,minCycles:4,maxCycles:160,slope:.22,speed:.6,falloff:.95,direction:Math.PI/2,spread:1.4,period:{x:null,z:null}});
 const water=waterMaterial(spectrum,ctx.time,{absorb:new T.Vector3(.6,.3,.2),scatter:new T.Color(.014,.014,.014),refraction:0,env,envMix:1,reflectivity:.8,
  glint:220,glintPower:1400,sheen:.7,sheenPower:90,glintSpread:9,slopeScale:1.6,reflectTint:new T.Color(.76,.63,.4),
  glitter:{size:.08,tilt:.18,amount:.1,intensity:40,power:900}},{dir:sunDir,color:new T.Color(1,.3,.16)});
 const surface=new T.Mesh(new T.PlaneGeometry(16000,16000).rotateX(-Math.PI/2),water);scene.add(surface);

 const look=new T.Vector3(0,-.07,-1).normalize();
 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},
  post:{exposure:.95,bloom:.06,stars:0,starThreshold:8,starLength:.15,halation:1.2,halationTint:new T.Color(1,.3,.07),halationThreshold:.5,softFocus:.5,aberration:.0035,
   saturation:1.02,contrast:1.06,split:.08,shadowTint:new T.Color(.48,.45,.35),highlightTint:new T.Color(1,.55,.32),lift:new T.Color(.018,.016,.012),bottomTint:new T.Color(.9,.95,1.15),haze:.015,hazeColor:new T.Color(.48,.5,.48),vignette:.35},
  update(t){
   // A slow handheld drift: a little float, yaw and roll.
   camera.position.set(EYE.x+.12*loopSin(t,duration,1,.3),EYE.y+.05*loopSin(t,duration,2,1.1),EYE.z+.08*loopCos(t,duration,1,.7));
   const yaw=.018*loopSin(t,duration,1,1.4),pitch=.006*loopSin(t,duration,1,2.6);
   const d=look.clone().applyAxisAngle(new T.Vector3(0,1,0),yaw);d.y+=pitch;
   camera.lookAt(camera.position.clone().add(d));
   camera.rotateZ(.008+.006*loopSin(t,duration,1,.2));
   sky.mesh.position.copy(camera.position);
  }};
}
