import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from '../../src/humanoid-popup';
import {createSurfBoard} from '../../src/surf-board-visual';
import {createV4Animation} from '../../src/surf-v4-animation';
import {createV4FootContact} from '../../src/surf-v4-contact';
import {createV4RailGrab} from '../../src/surf-v4-grab';
import {placeV4Stance} from '../../src/surf-v4-stance';
async function start(){
document.body.innerHTML=`<style>body{margin:0;background:#dae3e1;color:#192d30;font:15px system-ui}header{padding:16px 24px}h1{font-size:23px;margin:0 0 6px}p{margin:6px 0}nav{display:flex;gap:12px;align-items:center;flex-wrap:wrap}button,select{font:inherit;padding:8px}canvas{display:block}output{font-variant-numeric:tabular-nums}</style><header><h1>Pigdog · backside barrel stance</h1><p>Rear hand grips the midpoint of the toe-side rail. Front hand reaches toward the inside wall to scrub speed. Drag to orbit.</p><nav><button id="play">Play entry / release</button><label>Grip <input id="grip" type="range" min="0" max="1" step=".01" value="1"></label><label>Stance <select id="stance"><option value="1">Natural · left wave</option><option value="-1">Goofy · right wave</option></select></label><button id="side">Side view</button><button id="front">Front quarter</button></nav><p><output id="status">Loading surfer…</output></p></header>`;
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.toneMapping=T.ACESFilmicToneMapping;document.body.append(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color('#dae3e1');scene.add(new T.HemisphereLight(0xffffff,0x536766,2));const sun=new T.DirectionalLight(0xfff2dd,3);sun.position.set(1,4,3);scene.add(sun);
const camera=new T.PerspectiveCamera(35,1,.01,50);camera.position.set(2.4,1.7,3.4);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(-.2,.55,0);controls.update();
const board=new T.Group(),visual=createSurfBoard();board.add(visual.root);scene.add(board);
const loader=new GLTFLoader();const [gltf,pack]=await Promise.all([loader.loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf'),loader.loadAsync('/assets/surfer-v4/surfer-study.glb')]);
const rig=createHumanoidPopup(gltf.scene);board.add(rig.root);const animation=createV4Animation(rig.model,pack.animations),grab=createV4RailGrab(rig,board),feet=createV4FootContact(rig.model,board);
const input=document.querySelector<HTMLInputElement>('#grip')!,status=document.querySelector('output')!,play=document.querySelector<HTMLButtonElement>('#play')!;let running=false,elapsed=0;
play.onclick=()=>{running=!running;elapsed=0;play.textContent=running?'Pause':'Play entry / release';};input.oninput=()=>{running=false;play.textContent='Play entry / release';};
document.querySelector<HTMLSelectElement>('#stance')!.onchange=e=>{scene.scale.x=Number((e.target as HTMLSelectElement).value);};
document.querySelector<HTMLButtonElement>('#side')!.onclick=()=>{camera.position.set(0,1,3.4);controls.update();};document.querySelector<HTMLButtonElement>('#front')!.onclick=()=>{camera.position.set(2.4,1.7,3.4);controls.update();};
function resize(){renderer.setSize(innerWidth,Math.max(240,innerHeight-document.querySelector('header')!.offsetHeight));camera.aspect=renderer.domElement.clientWidth/renderer.domElement.clientHeight;camera.updateProjectionMatrix();}resize();window.addEventListener('resize',resize);
let last=performance.now(),raf=0;
function frame(now:number){const dt=Math.min(.04,(now-last)/1000);last=now;elapsed+=dt;if(running)input.value=String(T.MathUtils.smoothstep((1-Math.cos(elapsed*1.4))/2,.1,.75));const amount=Number(input.value);
 grab.restore();animation.update({dt,age:elapsed,lean:0,compression:.75,power:0,grab:amount,u:.20,yawRate:0,stanceSign:1});placeV4Stance(rig.root,rig.model,animation.clipName,animation.poseTime);grab.update(amount,1,1,animation.clipName,undefined,1);feet.update(animation.clipName,amount);
 const at=(name:string)=>board.worldToLocal(rig.model.getObjectByName(name)!.getWorldPosition(new T.Vector3()));
 status.textContent=`Grip ${Math.round(amount*100)}% · rear hand on rail · front arm reaching for wall · palm error ${grab.palmError===null?'blending':(grab.palmError*1000).toFixed(1)+' mm'} · hips ${at('pelvis').y.toFixed(2)} m · rear knee ${at('calf_r').y.toFixed(2)} m`;
 controls.update();renderer.render(scene,camera);raf=requestAnimationFrame(frame);
}raf=requestAnimationFrame(frame);
window.addEventListener('pagehide',()=>{cancelAnimationFrame(raf);controls.dispose();animation.dispose();rig.dispose();visual.dispose();renderer.dispose();window.removeEventListener('resize',resize);});

}
void start().catch(error=>{const status=document.querySelector("output");if(status)status.textContent=`Could not load the stance study: ${String(error)}`;});
