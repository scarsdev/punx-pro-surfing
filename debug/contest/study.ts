import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createContestScene,createContestWaveSheet} from '../../src/contest-scene';
import {contestPlan} from '../../src/contest-plan';
import {newSurfHeat,advanceSurfHeat} from '../../src/surf-heat';
import {createLightingUniforms,createSky,setSkyLighting,createWater} from '../../src/water';
import {createBreakProfile,type BreakId} from '../../src/break-profile';
import {createSurferLab} from '../../src/surfer-lab';
import {ridingDefaults,waveLifecycle,peelPosition} from '../../src/wave';
const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(0x9fcbd5);document.body.append(renderer.domElement);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,innerWidth/innerHeight,.1,2500);camera.position.set(13,7,20);
scene.add(new T.HemisphereLight(0xf1fbff,0x325a60,2));const sun=new T.DirectionalLight(0xffedce,3);sun.position.set(40,80,50);scene.add(sun);
const ocean=new T.Mesh(new T.PlaneGeometry(2500,2500),new T.MeshStandardMaterial({color:0x237f8b,roughness:.27}));ocean.rotation.x=-Math.PI/2;ocean.position.y=-.25;scene.add(ocean);
const lighting=createLightingUniforms();setSkyLighting(lighting,'midday');scene.add(createSky(lighting));
 const oceanWater=createWater(lighting);oceanWater.surfaceStyle.value=3;ocean.material=oceanWater.material;
 ocean.geometry.setAttribute('foamWeight',new T.BufferAttribute(new Float32Array(ocean.geometry.attributes.position.count),1));ocean.geometry.setAttribute('surfaceFlow',new T.BufferAttribute(new Float32Array(ocean.geometry.attributes.position.count*3),3));const contest=createContestScene(lighting);scene.add(contest.root);
const primary=createContestWaveSheet(lighting);scene.add(primary.mesh);
const player=createSurferLab();player.visual='authored';player.enhancedLighting=true;player.enabled=true;scene.add(player.root);
const previousFocus=new T.Vector3(),delta=new T.Vector3();
const orbit=new OrbitControls(camera,renderer.domElement);orbit.target.set(0,0,0);
const select=document.querySelector<HTMLSelectElement>('#break')!,slider=document.querySelector<HTMLInputElement>('#time')!,readout=document.querySelector<HTMLOutputElement>('#readout')!,play=document.querySelector<HTMLButtonElement>('#play')!;
let playerStart=0,playerView=false,lastPrimary=-Infinity;
let elapsed=0,paused=false,last=performance.now(),heat=newSurfHeat('desert-point',1,1),s={...ridingDefaults,profile:createBreakProfile('desert-point',1)};
function reset(){elapsed=0;playerStart=0;lastPrimary=-Infinity;heat=newSurfHeat(select.value as BreakId,1,1);s={...ridingDefaults,profile:createBreakProfile(select.value as BreakId,1)};}
select.onchange=reset;slider.oninput=()=>{elapsed=Number(slider.value);playerStart=Math.min(playerStart,elapsed);lastPrimary=-Infinity;heat=newSurfHeat(select.value as BreakId,1,1);advanceSurfHeat(heat,elapsed);paused=true;play.textContent='Play';};play.onclick=()=>{paused=!paused;play.textContent=paused?'Play':'Pause';};
document.querySelector<HTMLButtonElement>('#restart')!.onclick=()=>{playerStart=elapsed;lastPrimary=-Infinity;};
document.querySelector<HTMLButtonElement>('#view')!.onclick=()=>{playerView=!playerView;camera.position.copy(previousFocus).add(new T.Vector3(18,12,30));};
function inspect(landing=false){const ride=contestPlan(heat.breakId,heat.seed).rides.find(r=>r.moves.some(m=>m.kind==='air'));if(!ride)return;const move=ride.moves.find(m=>m.kind==='air')!;elapsed=ride.start+move.start+(landing?move.duration+.15:move.duration*.52);slider.value=String(elapsed);slider.oninput!(new Event('input'));}
document.querySelector<HTMLButtonElement>('#air')!.onclick=()=>inspect();document.querySelector<HTMLButtonElement>('#land')!.onclick=()=>inspect(true);
function frame(now:number){requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;if(!paused&&!document.hidden){advanceSurfHeat(heat,dt);elapsed=heat.elapsed;slider.value=String(elapsed);}
 const age=elapsed-playerStart,time=40/(s.waveSpeed/3.6)+29/s.speed+age,life=waveLifecycle(time,s),focus=peelPosition(life.peelTime,s);
 const wave=contestPlan(heat.breakId,heat.seed).waves[0];
 if(Math.abs(elapsed-lastPrimary)>=1/24){primary.update(wave,time,s,focus,3);lastPrimary=elapsed;}
 primary.mesh.position.set(focus,0,life.z);player.update(time,s,6,.20,0,false);
 contest.update(heat,true,time,s,{x:peelPosition(waveLifecycle(time,s).peelTime,s),age},1,3);
 const plan=contestPlan(heat.breakId,heat.seed),ride=plan.rides.find(r=>elapsed>=r.start&&elapsed<r.end);
 readout.textContent=`${elapsed.toFixed(2)}s · ${heat.entrants[1].name}\n${ride?`Riding wave ${ride.number} · score pending until ${ride.end.toFixed(1)}s`:'Waiting for a set'}\nJudged waves: ${heat.entrants[1].waves.map(w=>w.score.toFixed(2)).join(' / ')||'none'}`;
 if(playerView||ride){const target=playerView?player.position:contest.focusPoint;delta.copy(target).sub(previousFocus);camera.position.add(delta);orbit.target.copy(target);previousFocus.copy(target);}
 readout.textContent+=`\nPlayer wave age: ${age.toFixed(2)}s · water gap: ${Number.isFinite(contest.clearance)?contest.clearance.toFixed(1)+' m':'no set'}\nRival rig: ${contest.diagnostics[0]?.ready?'loaded':'loading'} · palm contact: ${((contest.diagnostics[0]?.palmError??0)*1000).toFixed(0)} mm`;
 orbit.update();renderer.render(scene,camera);
}
requestAnimationFrame(frame);window.onresize=()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();};
