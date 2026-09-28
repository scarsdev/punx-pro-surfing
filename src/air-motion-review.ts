/** Local animation QA viewer; scripted poses, not a gameplay/scoring shortcut. */
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createSurfBoard} from './surf-board-visual';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';
import {placeV4Stance} from './surf-v4-stance';
import {createAirTrickPose,airTrickPoseAmount} from './surf-air-trick-pose';
import {createSurfBacksideTurn} from './surf-backside-turn';
import {createSurfTurnGaze} from './surf-turn-gaze';
import {createAirTrick,stepAirTrick,airTrickDemoInput,AIR_TRICKS,type AirTrickId} from './surf-air-tricks';
import {airTrickRotation,airTrickPivotOffset,airTrickBoardRotation,airTrickExitYaw} from './surf-air-trick-transform';
import {createAerialState} from './surf-aerial';
import {createSuperAirFlames} from './surf-super-air-effects';
import {airTrickCue} from './surf-air-trick-cue';
import {createSuperAirBodyPose} from './surf-super-air-body';

document.body.innerHTML=`<style>body{margin:0;background:#263d45;color:#20343b;font:14px system-ui}canvas{display:block}aside{position:fixed;left:18px;top:18px;width:225px;background:#f6faf3ee;padding:18px;border-radius:10px}h1{font-size:19px}label,small,output{display:block;margin:12px 0;line-height:1.5}select,input[type=range]{width:100%}button,select{padding:7px;font:inherit}a{color:inherit}</style><aside><h1>Aerial motion review</h1><small>Original poses on our rig. This viewer scripts execution for visual inspection; Auto catch completes each trick from one tap. Land with enough airtime; Manual catch is available in the game pause menu.</small><label>Motion<select id="review-motion">${Object.entries(AIR_TRICKS).map(([id,t])=>`<option value="${id}">${t.name}</option>`).join('')}<option value="backside">Backside bottom turn</option></select></label><label>Stance<select id="review-stance"><option value="1">Natural left · backside</option><option value="-1">Natural right · frontside</option></select></label><label>Speed<select id="review-rate"><option value="1">Normal</option><option value="0.25">Quarter</option></select></label><button id="review-play">Pause</button> <button id="review-restart">Restart</button><label>Scrub<input id="review-time" type="range" min="0" max="3.2" step=".01" value="0"></label><label><input id="review-fire" type="checkbox" checked> Super-air fire preview</label><button id="review-side">Side</button> <button id="review-three">Three-quarter</button><output id="review-readout">Loading…</output><a href="/?surfer=authored&graphics=3&look=r186&break=cloudbreak">Play the wave</a></aside>`;
const el=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E;
el('review-readout').insertAdjacentHTML('beforebegin','<button id="review-heel">Heelside</button><label><input id="review-body" type="checkbox"> Isolate body pose (no board rotation)</label>');
const bodyOnly=el<HTMLInputElement>('review-body');
const motion=el<HTMLSelectElement>('review-motion'),stance=el<HTMLSelectElement>('review-stance'),rate=el<HTMLSelectElement>('review-rate'),scrub=el<HTMLInputElement>('review-time'),fire=el<HTMLInputElement>('review-fire'),readout=el('review-readout');
motion.add(new Option('Super Air · rocket ascent','super-ascent'));
motion.add(new Option('Super Air · meteor descent','super-descent'));
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.prepend(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color(0x263d45);
scene.add(new T.HemisphereLight(0xe3f6ff,0x788077,2.5));const sun=new T.DirectionalLight(0xffe9d0,3);sun.position.set(3,5,4);scene.add(sun);
const camera=new T.PerspectiveCamera(37,1,.02,100),orbit=new OrbitControls(camera,renderer.domElement);camera.position.set(3.4,2.2,4.6);orbit.target.set(.15,1.05,0);orbit.update();
const frame=new T.Group();scene.add(frame);const board=createSurfBoard();frame.add(board.root);const flames=createSuperAirFlames();scene.add(flames.mesh);
const grid=new T.GridHelper(8,32,0x627981,0x39545c);grid.position.y=-.16;scene.add(grid);
let human:ReturnType<typeof createHumanoidPopup>|undefined,animation:ReturnType<typeof createV4Animation>|undefined,contact:ReturnType<typeof createV4FootContact>|undefined,pose:ReturnType<typeof createAirTrickPose>|undefined,back:ReturnType<typeof createSurfBacksideTurn>|undefined;
let gaze:ReturnType<typeof createSurfTurnGaze>|undefined;
let superBody:ReturnType<typeof createSuperAirBodyPose>|undefined;
let time=0,playing=true,last=performance.now(),raf=0,closed=false,lastBackTime=-1,lastSample='';
const identity=new T.Quaternion(),spin=new T.Quaternion(),y=new T.Vector3(0,1,0),air=createAerialState();
// Explicit effect preview token, never passed to gameplay or its scorer.
air.superAir={wedge:'visual-review',multiplier:2,liftScale:1.22} as typeof air.superAir;
function sample(){
 if(!human||!animation||!contact||!pose||!back)return;
 const key=`${motion.value}/${stance.value}/${time}/${fire.checked}/${bodyOnly.checked}`;if(key===lastSample)return;lastSample=key;
 gaze?.restore();pose.restore();back.restore();superBody?.restore();frame.position.set(0,0,0);frame.quaternion.identity();board.root.position.set(0,0,0);board.root.quaternion.identity();
 const sign=Number(stance.value) as 1|-1;human.root.scale.z=sign;
 if(motion.value.startsWith('super-')){
  human.root.scale.z=1;gaze?.clear();back.clear();lastBackTime=-1;
  const falling=motion.value==='super-descent',vy=falling?-14:18,pitch=falling?-.45:.55;
  animation.sample('AirFlight',.5,sign);placeV4Stance(human.root,human.model,'AirFlight',.5);
  const orientation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),pitch);
  Object.assign(air,{phase:'flight',flightTime:.8+time,launchVy:22,height:15,progress:.5,remainingTime:2,velocity:[12,vy,0],orientation:orientation.toArray()});
  superBody?.update(air,.8+time,sign);contact.update('AirFlight',0,.5);human.root.scale.z=sign;frame.quaternion.copy(orientation);
  if(fire.checked)flames.update(air,frame.position,orientation,time);else flames.reset();
  readout.textContent=`${falling?'Descent':'Ascent'} · ${(superBody!.metrics.arms*100).toFixed(0)}% airflow · drag to orbit`;
 }else if(motion.value==='backside'){
  if(time<lastBackTime||lastBackTime<0){gaze?.clear();back.clear();animation.reset();lastBackTime=0;}
  const frameAt=(t:number,dt:number)=>{
   gaze?.restore();back!.restore();
   const weight=Math.sin(Math.PI*T.MathUtils.clamp((t-.2)/2.7,0,1)),extension=Math.max(0,Math.sin((t-1.6)*2));
   animation!.update({dt,age:t,lean:.65*weight,compression:.25+.6*weight,power:0,grab:0,u:.16,yawRate:.4,stanceSign:sign,flow:{bank:.55*weight,releasing:t>1.6,extension,push:0}});
   placeV4Stance(human!.root,human!.model,animation!.clipName,animation!.poseTime);
   contact!.update(animation!.clipName,0,animation!.poseTime);
   back!.update({dt,enabled:true,grounded:true,stanceSign:sign,bottomTurn:weight,compression:.25+.6*weight,extension,clip:animation!.clipName,boardBank:new T.Euler().setFromQuaternion(animation!.boardTilt,'YXZ').x});
   contact!.update(animation!.clipName,0,animation!.poseTime);
   frame.quaternion.copy(animation!.boardTilt);
   gaze?.update(dt,weight,new T.Vector3(2,2.4,-3));
  };
  // Advance the mixer and overlay together. Resetting the mixer on every
  // sample previously displayed a nearly flat board and a mostly Trim body.
  for(let t=lastBackTime;t<time-1e-9;){const dt=Math.min(1/120,time-t);t+=dt;frameAt(t,dt);}
  frameAt(time,0);
  lastBackTime=time;
  contact.update(animation.clipName,0,animation.poseTime);frame.quaternion.copy(animation.boardTilt);flames.reset();
  readout.textContent=`${time.toFixed(2)} s · heelside load ${(back.metrics.weight*100).toFixed(0)}% · ${animation.clipName}`;
 }else{
  gaze?.clear();back.clear();lastBackTime=-1;
  const trick=createAirTrick(),id=motion.value as AirTrickId;
  for(let t=0;t<time;t+=1/120)stepAirTrick(trick,trick.phase==='caught'?{held:false,id:null}:airTrickDemoInput(id,trick,t,3),Math.min(1/120,time-t),t,3);
  const phase=time<.28?'launch':time<2.4?'flight':'landing';
  // Deterministic inspection of the actual aerial clips. Previously each
  // scrub reset to Trim and advanced .02 seconds, barely entering AirFlight.
  animation.sample(phase==='launch'?'AirLaunch':phase==='flight'?'AirFlight':'AirLand',phase==='landing'?time-2.4:phase==='flight'?(time-.28)/2.12:time,sign);
  placeV4Stance(human.root,human.model,animation.clipName,animation.poseTime);contact.update(animation.clipName,0,animation.poseTime);
  pose.update(phase==='flight'?id:null,airTrickPoseAmount(trick),sign,trick.rotation);
  frame.quaternion.copy(airTrickRotation(trick));
  if(trick.phase==='caught'&&!trick.retryReset)frame.quaternion.premultiply(spin.setFromAxisAngle(y,airTrickExitYaw(id,trick.catchTurns??1)));
  frame.quaternion.multiply(pose.assemblyTweak);frame.position.copy(airTrickPivotOffset(identity,frame.quaternion));
  board.root.position.copy(pose.boardOffset);board.root.quaternion.copy(pose.boardRotation);
  board.root.quaternion.multiply(airTrickBoardRotation(trick,sign,spin));
  air.phase=phase;air.velocity=[8,0,0];air.flightTime=time;
  const p=board.root.position.clone().applyQuaternion(frame.quaternion).add(frame.position),q=frame.quaternion.clone().multiply(board.root.quaternion);
  if(fire.checked)flames.update(air,p,q,time);else flames.reset();
  readout.textContent=`${time.toFixed(2)} s · ${AIR_TRICKS[id].name} · ${trick.phase} · ${Math.round(trick.rotation*180/Math.PI)}°\n${airTrickCue(trick).label}\n${pose.metrics.palmError===null?'':`Palm error ${(pose.metrics.palmError*100).toFixed(2)} cm`}`;
  Object.assign(readout.dataset,{trick:id,phase:trick.phase,rotation:String(trick.rotation),time:String(time)});
 }
 if(bodyOnly.checked){frame.position.set(0,0,0);frame.quaternion.identity();flames.reset();}
 scrub.value=String(time);
}
const loader=new GLTFLoader();Promise.all([loader.loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf'),loader.loadAsync('/assets/surfer-v4/surfer-study.glb'),loader.loadAsync('/assets/surfer-v4/surfer-aerials.glb')]).then(([body,study,airs])=>{
 if(closed)return;human=createHumanoidPopup(body.scene);frame.add(human.root);animation=createV4Animation(human.model,[...study.animations,...airs.animations]);contact=createV4FootContact(human.model,frame);pose=createAirTrickPose(human,frame);back=createSurfBacksideTurn(human);gaze=createSurfTurnGaze(human,scene);superBody=createSuperAirBodyPose(human.model);sample();
}).catch(e=>{playing=false;readout.textContent=String(e);});
const play=(v:boolean)=>{playing=v;el('review-play').textContent=v?'Pause':'Play';};
el('review-play').onclick=()=>{if(time>=3.2)time=0;play(!playing);};el('review-restart').onclick=()=>{time=0;flames.reset();play(true);};motion.onchange=()=>{time=0;flames.reset();play(true);};stance.onchange=()=>{back?.clear();lastBackTime=-1;sample();};
scrub.oninput=()=>{time=Number(scrub.value);play(false);flames.reset();sample();};fire.onchange=()=>{flames.reset();sample();};
el('review-side').onclick=()=>{camera.position.set(.1,1.2,5.5);orbit.update();};el('review-three').onclick=()=>{camera.position.set(3.4,2.2,4.6);orbit.update();};
el('review-heel').onclick=()=>{orbit.target.set(-.15,.75,0);camera.position.set(.8,1.3,-3.4);orbit.update();};
bodyOnly.onchange=()=>sample();
const resize=()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();};resize();window.addEventListener('resize',resize);
function tick(now:number){const dt=Math.min(.05,(now-last)/1000);last=now;if(playing&&human){time=Math.min(3.2,time+dt*Number(rate.value));if(time===3.2)play(false);}sample();orbit.update();renderer.render(scene,camera);raf=requestAnimationFrame(tick);}raf=requestAnimationFrame(tick);
window.addEventListener('pagehide',()=>{closed=true;cancelAnimationFrame(raf);window.removeEventListener('resize',resize);gaze?.clear();pose?.clear();back?.clear();animation?.dispose();human?.dispose();board.dispose();flames.dispose();grid.geometry.dispose();(grid.material as T.Material).dispose();orbit.dispose();renderer.dispose();});
