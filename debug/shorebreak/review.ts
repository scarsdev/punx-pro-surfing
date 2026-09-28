import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createRideFinishScene} from '../../src/ride-finish-scene';
import {createRideFinish,finishSummary} from '../../src/ride-finish';
import {finishVenueShot} from '../../src/finish-venue-profile';
import {reefLine} from '../../src/reef-topography';
import {createBreakEnvironment} from '../../src/break-environment';
import {finishVenueYaw} from '../../src/finish-venue-profile';
const q=new URLSearchParams(location.search),id=q.get('break')==='desert-point'?'desert-point':'cloudbreak';
const venue=document.querySelector<HTMLSelectElement>('#venue')!;venue.value=id;venue.onchange=()=>{location.href=`?break=${venue.value}`;};
(document.querySelector('#illustrated') as HTMLAnchorElement).href=`/debug/beach-stage/?scene=${id==='cloudbreak'?'cloudbreak':'ill-v3'}`;
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;renderer.info.autoReset=false;document.body.prepend(renderer.domElement);renderer.domElement.setAttribute('aria-label',`${id} modelled judging scene with ShoreBreak water`);
const scene=new T.Scene();scene.background=new T.Color(0x82bfdc);scene.add(new T.HemisphereLight(0xcfeaff,0x596b5c,1.65));const sun=new T.DirectionalLight(0xffedcf,2.7);sun.position.set(-34,42,26);scene.add(sun);
const finish=createRideFinish();finish.start(id,new T.Vector3(400,0,0),0,finishSummary(6000,4,[],true),480);
const venueScene=createRideFinishScene();scene.add(venueScene.root);venueScene.update(finish);
const environment=id==='desert-point'?createBreakEnvironment():undefined;if(environment){environment.configure(id,finish.length,1);scene.add(environment.root);}
const camera=new T.PerspectiveCamera(45,1,.1,6000),controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;
let detail=true,playing=true,waterTime=0,last=performance.now(),raf=0,disposed=false,frames=0,frameMs=0;
function frameView(){const shot=finishVenueShot(id,finish.target);if(detail){
 const yaw=finishVenueYaw(id),z=reefLine(id,finish.target.x)-finish.target.z,c=Math.cos(yaw),s=Math.sin(yaw);
 const centre=id==='cloudbreak'?new T.Vector3(-24,-finish.target.y+1,-180):new T.Vector3(-z*s,-finish.target.y+1,z*c);
 const eye=id==='cloudbreak'?centre.clone().add(new T.Vector3(24,7,36)):centre.clone().add(new T.Vector3(-Math.sin(yaw)*55+24,12,Math.cos(yaw)*55));
 venueScene.root.updateWorldMatrix(true,false);controls.target.copy(venueScene.root.localToWorld(centre));camera.position.copy(venueScene.root.localToWorld(eye));
 }else{camera.position.copy(shot.position);controls.target.copy(shot.focus);}camera.lookAt(controls.target);controls.update();}
frameView();document.querySelector<HTMLButtonElement>('#view')!.onclick=()=>{detail=!detail;document.querySelector('#view')!.textContent=detail?'Judges view':'Water detail';frameView();};
const scrub=document.querySelector<HTMLInputElement>('#time')!;scrub.oninput=()=>{playing=false;waterTime=Number(scrub.value);document.querySelector('#pause')!.textContent='Play';};
document.querySelector<HTMLButtonElement>('#pause')!.onclick=()=>{playing=!playing;document.querySelector('#pause')!.textContent=playing?'Pause':'Play';};
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}resize();window.addEventListener('resize',resize);
function frame(now:number){if(disposed)return;const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;if(!document.hidden&&playing){finish.step(dt);waterTime+=dt;}if(document.hidden){raf=requestAnimationFrame(frame);return;}
 const start=performance.now();renderer.info.reset();controls.update();environment?.update(waterTime,camera.position.y,false,{x:camera.position.x,z:camera.position.z});venueScene.update({...finish,age:waterTime});venueScene.prepare(renderer,scene,camera,waterTime);renderer.render(scene,camera);frameMs=frames<30?performance.now()-start:frameMs*.96+(performance.now()-start)*.04;frames++;
 const diagnostics=venueScene.waterDiagnostics;const failures=(renderer.info.programs??[]).filter(p=>(p as unknown as {diagnostics?:{runnable:boolean}}).diagnostics?.runnable===false);
 const state={...diagnostics,break:id,time:waterTime,frameMs,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,shaderErrors:failures.length,maxTextures:renderer.capabilities.maxTextures};
 document.body.dataset.water=JSON.stringify(state);document.querySelector('#status')!.textContent=`${diagnostics?.state??'loading'} · ${renderer.info.render.calls} draws · ${(renderer.info.render.triangles/1000).toFixed(0)}k triangles · ${state.frameMs.toFixed(1)} ms CPU`;
 if(failures.length){const error=document.querySelector<HTMLElement>('#error')!;error.style.display='block';error.textContent='Water shader failed — inspect console.';}raf=requestAnimationFrame(frame);
}raf=requestAnimationFrame(frame);
function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);window.removeEventListener('resize',resize);controls.dispose();venueScene.dispose();environment?.dispose();renderer.dispose();renderer.forceContextLoss();}window.addEventListener('pagehide',dispose,{once:true});if(import.meta.hot)import.meta.hot.dispose(dispose);
