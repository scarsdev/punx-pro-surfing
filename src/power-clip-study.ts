import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createSurfBoard} from './surf-board-visual';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';
import {placeV4Stance} from './surf-v4-stance';
import {createSurfTurnGaze} from './surf-turn-gaze';
import {createPowerCarvePose} from './surf-power-carve-pose';
const gestureStudy=new URLSearchParams(location.search).get('gesture')==='jjf';

document.body.innerHTML=`<style>body{margin:0;background:#dce8e7;color:#123a40;font:14px system-ui}header{height:105px;padding:15px 24px;box-sizing:border-box;background:#f3f7f3}h1{font-size:22px;margin:0 0 5px}p{margin:4px 0;font-size:12px}a{color:inherit}canvas{display:block}#labels{position:fixed;top:120px;left:0;right:0;display:grid;grid-template-columns:1fr 1fr;text-align:center;pointer-events:none;font-weight:700}footer{position:fixed;bottom:0;left:0;right:0;min-height:70px;background:#f3f7f3;padding:12px 24px;box-sizing:border-box;display:flex;gap:16px;align-items:center}button{padding:8px;font:inherit}label{flex:1}input{width:100%}output{min-width:175px;font-variant-numeric:tabular-nums}#status{font-size:12px}</style>
<header><h1>Power carve · full clip comparison</h1><p>Same reference-authored poses. Original: 2.2 seconds / 133 samples. Extended: 4.4 seconds / 265 samples.</p><p>Both play at 1×. The original stops at its end while the longer clip finishes. Drag to orbit. <a href="/?graphics=4&water=5">Return to surfing</a></p><span id="status">Loading the two clips…</span></header><div id="labels"><span>Original · 2.2 s</span><span>Extended · 4.4 s</span></div><footer><button id="play" disabled>Play both</button><button id="restart" disabled>Restart</button><label>Shared elapsed time<input id="scrub" aria-label="Shared elapsed time" type="range" min="0" max="4.4" step=".01" value="0"></label><output id="time">0.00 / 4.40 s</output></footer>`;
if(gestureStudy){
 document.querySelector('h1')!.textContent='Power carve · experimental study';
 const paragraphs=document.querySelectorAll('header p');paragraphs[0].textContent='Experimental comparison only. The game has been restored to its prior power-carve style.';
 paragraphs[1].textContent='Drag to orbit. Scrub the complete gesture; feet stay on the board. This is authored motion, not motion capture.';
 document.getElementById('labels')!.innerHTML='<span>Source clip</span><span>Rejected experimental pose · not used in game</span>';
}
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.querySelector('header')!.after(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color(0xdce8e7);
scene.add(new T.HemisphereLight(0xffffff,0x587572,2));const sun=new T.DirectionalLight(0xfff0dc,3);sun.position.set(2,5,3);scene.add(sun);
const camera=new T.PerspectiveCamera(38,1,.01,100);camera.position.set(-3,2.1,-4.25);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.target.set(-.1,.55,0);orbit.enableDamping=true;orbit.update();
const floor=new T.GridHelper(8,24,0x739797,0xc0d0cf);floor.position.y=-.15;scene.add(floor);
const button=document.getElementById('play') as HTMLButtonElement,restart=document.getElementById('restart') as HTMLButtonElement,scrub=document.getElementById('scrub') as HTMLInputElement,readout=document.getElementById('time')!;
let playing=false,time=0,last=performance.now(),raf=0,closed=false;
const cases:{frame:T.Group;human:ReturnType<typeof createHumanoidPopup>;animation:ReturnType<typeof createV4Animation>;feet:ReturnType<typeof createV4FootContact>;board:ReturnType<typeof createSurfBoard>;duration:number;gesture?:ReturnType<typeof createPowerCarvePose>;gestureTime?:number;gaze?:ReturnType<typeof createSurfTurnGaze>}[]=[];
function setPlaying(value:boolean){playing=value;button.textContent=value?'Pause':'Play both';}
const loader=new GLTFLoader();
Promise.all([loader.loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf'),loader.loadAsync('/assets/surfer-v4/surfer-study.glb'),loader.loadAsync('/assets/surfer-v4/surfer-power-carve-extended.glb')]).then(([model,original,extended])=>{
 if(closed)return;
 const longClips=[...original.animations.filter(c=>c.name!=='PowerCarve'),...extended.animations];
 for(const clips of [gestureStudy?longClips:original.animations,longClips]){
  const frame=new T.Group(),human=createHumanoidPopup(clone(model.scene) as T.Group),board=createSurfBoard();scene.add(frame);frame.add(board.root,human.root);human.root.scale.z=-1;
  const animation=createV4Animation(human.model,clips),feet=createV4FootContact(human.model,frame),duration=clips.find(c=>c.name==='PowerCarve')!.duration;
  cases.push({frame,human,animation,feet,board,duration,gesture:gestureStudy&&cases.length===1?createPowerCarvePose(human):undefined,gestureTime:0,gaze:gestureStudy&&cases.length===1?createSurfTurnGaze(human,scene):undefined});
 }
 document.getElementById('status')!.textContent=gestureStudy?'Ready · reference-informed body gesture, existing board motion':'Ready · full authored motion, without gameplay forces';button.disabled=restart.disabled=false;
}).catch(error=>{document.getElementById('status')!.textContent=`Could not load clips: ${String(error)}`;});
button.onclick=()=>{if(time>=4.4)time=0;last=performance.now();setPlaying(!playing);};restart.onclick=()=>{time=0;last=performance.now();setPlaying(true);};
scrub.oninput=()=>{time=Number(scrub.value);setPlaying(false);};
function resize(){const w=innerWidth,h=Math.max(240,innerHeight-185);renderer.setSize(w,h);camera.aspect=(w/2)/h;camera.updateProjectionMatrix();}resize();window.addEventListener('resize',resize);
function frame(now:number){const dt=Math.min(.1,(now-last)/1000);last=now;if(playing&&cases.length&&!document.hidden){time=Math.min(4.4,time+dt);if(time>=4.4)setPlaying(false);}
 orbit.update();const size=renderer.getSize(new T.Vector2()),half=Math.floor(size.x/2);renderer.setScissorTest(true);
 for(let i=0;i<cases.length;i++){
  const c=cases[i];for(const o of cases)o.frame.visible=o===c;
  if(gestureStudy){
   c.human.root.scale.z=1;c.gaze?.restore();c.gesture?.restore();
   // Play the loaded gesture and its release at the same pace on both riders.
   const release=time>=2.8,clip=release?'PowerCarveExit':'PowerCarve',phase=release?time-2.8:Math.min(time/2,1.3);
   c.animation.sample(clip,phase*2,-1);placeV4Stance(c.human.root,c.human.model,clip,phase);c.feet.update(clip,0,phase);
   if(c.gesture){
    if(time<(c.gestureTime??0)||time-(c.gestureTime??0)>.15){c.gesture.clear();c.gestureTime=0;}
    let cursor=c.gestureTime??0;
    while(cursor<time-1e-8){const step=Math.min(1/60,time-cursor);cursor+=step;c.gesture.update(step,cursor>=2.8?'PowerCarveExit':'PowerCarve',cursor>=2.8?cursor-2.8:Math.min(cursor/2,1.3),true);}
    if(time===c.gestureTime)c.gesture.update(0,clip,phase,true);c.gestureTime=time;
    c.feet.update(clip,0,phase);
   }
   c.human.root.scale.z=-1;c.frame.quaternion.copy(c.animation.boardTilt);
   c.gaze?.update(playing?dt:.1,c.gesture?.metrics.weight??0,new T.Vector3(.9,.25,-.7));
  }else{
   c.animation.sample('PowerCarve',Math.min(time,c.duration),-1);placeV4Stance(c.human.root,c.human.model,'PowerCarve',c.animation.poseTime);c.feet.update('PowerCarve',0,c.animation.poseTime);c.frame.quaternion.copy(c.animation.boardTilt);
  }
  renderer.setViewport(i*half,0,half,size.y);renderer.setScissor(i*half,0,half,size.y);renderer.render(scene,camera);
 }
 renderer.setScissorTest(false);scrub.value=String(time);readout.textContent=`${time.toFixed(2)} / 4.40 s`;readout.dataset.original=String(Math.min(time,2.2));readout.dataset.extended=String(time);
 raf=requestAnimationFrame(frame);
}raf=requestAnimationFrame(frame);
window.addEventListener('pagehide',()=>{closed=true;cancelAnimationFrame(raf);window.removeEventListener('resize',resize);orbit.dispose();for(const c of cases){c.gaze?.clear();c.gesture?.clear();c.animation.dispose();c.human.dispose();c.board.dispose();}renderer.dispose();});
