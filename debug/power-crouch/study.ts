import {createV4Animation as createBefore} from './before-animation';
import {startV4Ride} from '../../src/surf-line-demo';
import {stepDynamicRide} from '../../src/surf-dynamics';
import {ridingDefaults as settings} from '../../src/wave';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {createHumanoidPopup} from '../../src/humanoid-popup';
import {createSurfBoard} from '../../src/surf-board-visual';
import {createV4Animation as createAfter} from '../../src/surf-v4-animation';
import {createV4FootContact} from '../../src/surf-v4-contact';
import {placeV4Stance} from '../../src/surf-v4-stance';

document.body.innerHTML=`<style>body{margin:0;background:#dce8e7;color:#123a40;font:14px system-ui}header{height:105px;padding:15px 24px;box-sizing:border-box;background:#f3f7f3}h1{font-size:22px;margin:0 0 5px}p{margin:4px 0;font-size:12px}a{color:inherit}canvas{display:block}#labels{position:fixed;top:120px;left:0;right:0;display:grid;grid-template-columns:1fr 1fr;text-align:center;pointer-events:none;font-weight:700}footer{position:fixed;bottom:0;left:0;right:0;min-height:70px;background:#f3f7f3;padding:12px 24px;box-sizing:border-box;display:flex;gap:16px;align-items:center}button{padding:8px;font:inherit}label{flex:1}input{width:100%}output{min-width:175px;font-variant-numeric:tabular-nums}#status{font-size:12px}</style>
<header><h1>Power carve · live crouch regression</h1><p>Same 4.4-second asset and the same physics-driven Square turn. Left: delayed entry. Right: corrected entry.</p><p>The simulation holds Square and the carving rail. No forced pose or modified physics. Drag to orbit. <a href="/?graphics=4&water=5">Return to surfing</a></p><span id="status">Loading the two clips…</span></header><div id="labels"><span>Before · delayed crouch</span><span>After · prompt crouch</span></div><footer><button id="play" disabled>Play both</button><button id="restart" disabled>Restart</button><label>Shared elapsed time<input id="scrub" aria-label="Shared elapsed time" type="range" min="0" max="1.6" step=".01" value="0"></label><output id="time">0.00 / 1.60 s</output></footer>`;
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.querySelector('header')!.after(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color(0xdce8e7);
scene.add(new T.HemisphereLight(0xffffff,0x587572,2));const sun=new T.DirectionalLight(0xfff0dc,3);sun.position.set(2,5,3);scene.add(sun);
const camera=new T.PerspectiveCamera(38,1,.01,100);camera.position.set(-3,2.1,-4.25);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.target.set(-.1,.55,0);orbit.enableDamping=true;orbit.update();
const floor=new T.GridHelper(8,24,0x739797,0xc0d0cf);floor.position.y=-.15;scene.add(floor);
const button=document.getElementById('play') as HTMLButtonElement,restart=document.getElementById('restart') as HTMLButtonElement,scrub=document.getElementById('scrub') as HTMLInputElement,readout=document.getElementById('time')!;
let lastSample=-1;let playing=false,time=.7,last=performance.now(),raf=0,closed=false;
const cases:{frame:T.Group;human:ReturnType<typeof createHumanoidPopup>;animation:ReturnType<typeof createAfter>;feet:ReturnType<typeof createV4FootContact>;board:ReturnType<typeof createSurfBoard>;duration:number}[]=[];
function setPlaying(value:boolean){playing=value;button.textContent=value?'Pause':'Play both';}
const loader=new GLTFLoader();
Promise.all([loader.loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf'),loader.loadAsync('/assets/surfer-v4/surfer-study.glb'),loader.loadAsync('/assets/surfer-v4/surfer-power-carve-extended.glb')]).then(([model,original,extended])=>{
 if(closed)return;
 const clips=[...original.animations.filter(c=>c.name!=='PowerCarve'),...extended.animations];
 for(const createAnimation of [createBefore,createAfter]){
  const frame=new T.Group(),human=createHumanoidPopup(clone(model.scene)),board=createSurfBoard();scene.add(frame);frame.add(board.root,human.root);human.root.scale.z=-1;
  const animation=createAnimation(human.model,clips),feet=createV4FootContact(human.model,frame),duration=clips.find(c=>c.name==='PowerCarve')!.duration;
  cases.push({frame,human,animation,feet,board,duration});
 }
 document.getElementById('status')!.textContent='Ready · real turn forces and live pose blending';button.disabled=restart.disabled=false;
}).catch(error=>{document.getElementById('status')!.textContent=`Could not load clips: ${String(error)}`;});
button.onclick=()=>{if(time>=1.6)time=0;last=performance.now();setPlaying(!playing);};restart.onclick=()=>{time=0;last=performance.now();setPlaying(true);};
scrub.oninput=()=>{time=Number(scrub.value);setPlaying(false);};
function resize(){const w=innerWidth,h=Math.max(240,innerHeight-185);renderer.setSize(w,h);camera.aspect=(w/2)/h;camera.updateProjectionMatrix();}resize();window.addEventListener('resize',resize);
function frame(now:number){const dt=Math.min(.1,(now-last)/1000);last=now;if(playing&&cases.length&&!document.hidden){time=Math.min(1.6,time+dt);if(time>=1.6)setPlaying(false);}

 if(cases.length&&time!==lastSample){
  lastSample=time;
  const start=40/(settings.waveSpeed/3.6)+29/settings.speed;
  for(const c of cases){
   c.animation.reset();const m=startV4Ride(start,settings);
   m.u=.235;m.heading=m.course=.7;m.speed=20;m.velocityAlong=20*Math.cos(.7);m.velocityAcross=20*Math.sin(.7);
   for(let elapsed=0;elapsed<time-1e-9;){
    const step=Math.min(1/120,time-elapsed);elapsed+=step;
    stepDynamicRide(m,-.5,step,start+m.age,settings,.6,0,1);
    c.animation.update({dt:step,age:m.age,lean:m.lean,compression:m.compression,power:m.power,grab:0,u:m.u,yawRate:m.yawRate,stanceSign:-1,flow:{bank:m.bank,releasing:m.drive.releasing,extension:m.drive.extension,push:m.drive.push}});
   }
   placeV4Stance(c.human.root,c.human.model,c.animation.clipName,c.animation.poseTime);c.feet.update(c.animation.clipName,0,c.animation.poseTime);c.frame.quaternion.copy(c.animation.boardTilt);
  }
 }
 orbit.update();const size=renderer.getSize(new T.Vector2()),half=Math.floor(size.x/2);renderer.setScissorTest(true);
 for(let i=0;i<cases.length;i++){
  const c=cases[i];for(const o of cases)o.frame.visible=o===c;

  renderer.setViewport(i*half,0,half,size.y);renderer.setScissor(i*half,0,half,size.y);renderer.render(scene,camera);
 }
 renderer.setScissorTest(false);scrub.value=String(time);readout.textContent=`${time.toFixed(2)} / 1.60 s`;readout.dataset.before=cases[0]?.animation.clipName+' '+cases[0]?.animation.clipTime;readout.dataset.after=cases[1]?.animation.clipName+' '+cases[1]?.animation.clipTime;
 raf=requestAnimationFrame(frame);
}raf=requestAnimationFrame(frame);
window.addEventListener('pagehide',()=>{closed=true;cancelAnimationFrame(raf);window.removeEventListener('resize',resize);orbit.dispose();for(const c of cases){c.animation.dispose();c.human.dispose();c.board.dispose();}renderer.dispose();});
