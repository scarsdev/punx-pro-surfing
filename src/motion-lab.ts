import {surferFlutterLevel,readSurferOutfit,type SurferOutfit} from './surfer-clothing';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup,TAKEOFF_DURATION} from './humanoid-popup';
import {createHumanoidRide} from './humanoid-ride';
import {createSurfBoard} from './surf-board-visual';
import {createV4FootContact} from './surf-v4-contact';
import {captureBonePose,blendBonePose,type BonePose} from './humanoid-transition';
import {sampleReferenceTurn,TURN_DURATION,type TurnKind} from './reference-turn';

document.body.innerHTML=`<style>body{margin:0;background:#dbe7e8;font:14px system-ui;color:#18383d}canvas{display:block}aside{position:fixed;left:18px;top:18px;width:235px;padding:18px;background:#ffffffed;border-radius:12px}h1{font-size:20px;margin:0 0 10px}label,small,output{display:block;margin:12px 0;line-height:1.45}select,input[type=range]{width:100%}button,select{font:inherit;padding:6px}a{color:inherit}</style><aside><h1>Surfer motion studies</h1><small>Reference-informed animation on our rig. No extracted KS animation or mocap.</small><label>Motion<select id="motion"><option value="cloth">Clothing · wind tunnel</option><option value="normal">Normal turn</option><option value="power">Square · power carve</option><option value="grab">Circle · rail grab</option><option value="paddle">Paddling</option><option value="entry">Paddle → stand → ride</option></select></label><label>Outfit<select id="outfit"><option value="tee">Loose T-shirt + boardshorts</option><option value="boardshorts">Boardshorts only</option></select></label><label>Airflow <input id="airflow" aria-label="Airflow speed" type="range" min="0" max="22" step="1" value="14"></label><label>Flutter stage<select id="flutter-stage"><option value="0">Paddle / stand up · 0%</option><option value="0.2" selected>Bottom / normal turn · 20%</option><option value="0.35">Power turn · 35%</option><option value="0.5">Wave takeoff · 50%</option><option value="1">Air / trick · 100%</option></select></label><label>Rail<select id="rail"><option value="-1">Toe-side</option><option value="1">Heel-side</option></select></label><label>Speed<select id="speed"><option value="1">Normal</option><option value="0.5">Half</option><option value="0.25">Quarter</option></select></label><button id="play">Pause</button> <button id="restart">Restart</button><label>Scrub<input id="scrub" type="range" min="0" max="3" step=".01"></label><label><input id="bank" type="checkbox"> Bank the board</label><label><input id="skeleton" type="checkbox"> Skeleton</label><button id="side">Side view</button> <button id="three">¾ view</button><output id="readout">Loading model…</output><small>Entry motions are previews, not a swimming/catching-wave simulation.</small><a href="/?surfer=imported&graphics=3">Back to surfing</a></aside>`;
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.prepend(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color(0xdbe7e8);
const camera=new T.PerspectiveCamera(36,1,.01,100);camera.position.set(2.7,1.8,3.7);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.target.set(-.1,.65,0);orbit.update();
scene.add(new T.HemisphereLight(0xffffff,0x667b7c,2));const sun=new T.DirectionalLight(0xfff2df,3);sun.position.set(3,5,-3);scene.add(sun);
const frame=new T.Group();scene.add(frame);
const boardVisual=createSurfBoard();frame.add(boardVisual.root);
const grid=new T.GridHelper(8,24,0x86a4a6,0xb9cdce);grid.position.y=-.1;scene.add(grid);
const el=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E;
const motion=el<HTMLSelectElement>('motion'),rail=el<HTMLSelectElement>('rail'),speed=el<HTMLSelectElement>('speed'),scrub=el<HTMLInputElement>('scrub');
const readout=el<HTMLOutputElement>('readout'),bank=el<HTMLInputElement>('bank');
const outfit=el<HTMLSelectElement>('outfit'),airflow=el<HTMLInputElement>('airflow'),flutterStage=el<HTMLSelectElement>('flutter-stage');outfit.value=readSurferOutfit();
const requestedMotion=new URLSearchParams(location.search).get('motion');
if([...motion.options].some(option=>option.value===requestedMotion))motion.value=requestedMotion!;
let human:ReturnType<typeof createHumanoidPopup>|undefined,ride:ReturnType<typeof createHumanoidRide>|undefined,helper:T.SkeletonHelper|undefined;
let footContact:ReturnType<typeof createV4FootContact>|undefined;
let time=0,playing=true,last=performance.now(),raf=0,closed=false;
const duration=()=>motion.value==='cloth'?8:motion.value==='entry'?2.4+TAKEOFF_DURATION+.35:motion.value==='paddle'?4:TURN_DURATION+.7;
function snap(){return captureBonePose(human!.rests.values());}
function blend(from:BonePose,weight:number){blendBonePose(human!.rests.values(),from,weight);human!.root.updateWorldMatrix(true,true);}
const ease=(v:number)=>{v=T.MathUtils.clamp(v,0,1);return v*v*(3-2*v);};
function pose(){
 if(!human||!ride)return;
 const side=Number(rail.value);let label=motion.selectedOptions[0].textContent,contact='';
 const envelope=Math.sin(Math.PI*T.MathUtils.clamp((time-.3)/TURN_DURATION,0,1));
 frame.rotation.set(bank.checked&&motion.value!=='entry'&&motion.value!=='paddle'?side*.4*envelope:0,0,0);
 if(motion.value==='cloth'){ride.update({lean:0,compression:.42,rearLoad:.5});label=`Wind tunnel · ${airflow.value} m/s`;}
 else if(motion.value==='paddle')human.samplePaddle(time);
 else if(motion.value==='entry'){
  if(time<2.4){human.samplePaddle(time);label='Alternating paddle strokes';}
  else if(time<2.4+TAKEOFF_DURATION){
   human.samplePaddle(2.4);const previous=snap();human.sampleTakeoff(time-2.4);blend(previous,ease((time-2.4)/.10));label='Press → draw feet → plant → stand';
  }else{
   human.sampleTakeoff(TAKEOFF_DURATION);const previous=snap();ride.update({lean:0,compression:.25,rearLoad:.5});blend(previous,ease((time-2.4-TAKEOFF_DURATION)/.25));label='Settle into riding';
  }
 }else{
  const reference=sampleReferenceTurn(motion.value as TurnKind,time-.3,side);
  const grab=motion.value==='grab'?ease((time-.35)/.3)*(1-ease((time-1.6)/.4)):0;
  const result=ride.update({lean:side*.48*envelope,compression:.25+.36*envelope,rearLoad:.5+.12*envelope,reference,grab,grabRail:side});
  contact=` · feet ${(result.maxFootError*100).toFixed(1)} cm${result.grabError===null?'':` · palm ${(result.grabError*100).toFixed(1)} cm`}`;
 }
 if(motion.value==='entry')footContact?.update('PopUp',0,.55+.30*(time-2.4-.30)/(TAKEOFF_DURATION-.30));
 else if(motion.value!=='paddle')footContact?.update('Trim');
 const flutter=motion.value==='cloth'?Number(flutterStage.value):surferFlutterLevel(motion.value==='paddle'?'Paddle':motion.value==='entry'?(time<2.4?'Paddle':time<2.4+TAKEOFF_DURATION?'PopUp':'TakeOff'):motion.value==='power'?'PowerCarve':'TopCarve',undefined,false,motion.value==='grab');
 flutterStage.disabled=motion.value!=='cloth';if(flutterStage.disabled)flutterStage.value=String(flutter);
 if(human.clothing){if(human.clothing.outfit!==outfit.value)human.clothing.outfit=outfit.value as SurferOutfit;human.clothing.update(time,Number(airflow.value),flutter,-1,-.25);}
 scrub.max=String(duration());scrub.value=String(time);readout.textContent=`${time.toFixed(2)} / ${duration().toFixed(2)} s · ${label}${contact} · flutter ${Math.round(flutter*100)}%`;
}
new GLTFLoader().loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf').then(gltf=>{
 human=createHumanoidPopup(gltf.scene);if(closed){human.dispose();return;}frame.add(human.root);ride=createHumanoidRide(human);footContact=createV4FootContact(human.model,frame);helper=new T.SkeletonHelper(human.model);scene.add(helper);helper.visible=false;pose();
}).catch(error=>{readout.textContent=`Model load failed: ${String(error)}`;playing=false;});
function setPlaying(v:boolean){playing=v;el('play').textContent=v?'Pause':'Play';}
el('play').onclick=()=>{if(time>=duration())time=0;setPlaying(!playing);};el('restart').onclick=()=>{time=0;setPlaying(true);};
motion.onchange=()=>{time=0;setPlaying(true);};scrub.oninput=()=>{time=Number(scrub.value);setPlaying(false);pose();};rail.onchange=()=>pose();bank.onchange=()=>pose();
el<HTMLInputElement>('skeleton').onchange=e=>{if(helper)helper.visible=(e.target as HTMLInputElement).checked;};
el('side').onclick=()=>{camera.position.set(0,1.35,4.2);orbit.update();};el('three').onclick=()=>{camera.position.set(2.7,1.8,3.7);orbit.update();};
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}resize();window.addEventListener('resize',resize);
function tick(now:number){const dt=Math.min(.05,(now-last)/1000);last=now;if(playing&&human){time=Math.min(duration(),time+dt*Number(speed.value));if(time===duration()){if(motion.value==='cloth')time=0;else setPlaying(false);}}pose();orbit.update();renderer.render(scene,camera);raf=requestAnimationFrame(tick);}raf=requestAnimationFrame(tick);
window.addEventListener('pagehide',()=>{closed=true;cancelAnimationFrame(raf);window.removeEventListener('resize',resize);orbit.dispose();helper?.dispose();human?.dispose();boardVisual.dispose();grid.geometry.dispose();(grid.material as T.Material).dispose();renderer.dispose();});
