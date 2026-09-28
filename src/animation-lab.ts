import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup,POPUP_DURATION,POPUP_STAGES,popupPhase} from './humanoid-popup';
import {createSkinnedSurfer} from './surf-skin';
import {createSurfBoard} from './surf-board-visual';
import {createV4FootContact} from './surf-v4-contact';
import {sampleAnimation,sequenceDuration,type Sequence} from './animation-sequences';
document.body.innerHTML=`<style>body{margin:0;background:#dce5e6;color:#18383d;font:15px system-ui}canvas{display:block;width:100vw;height:100vh}section{position:fixed;left:24px;top:24px;background:#fffffff0;padding:20px;border-radius:16px;width:290px}h1{font-size:22px;margin:0 0 8px}label{display:block;margin:14px 0}select,button,input{font:inherit}select,input[type=range]{width:100%}button{padding:8px 12px;margin-right:6px}small{display:block;line-height:1.5}output{display:block;margin:12px 0}a{color:inherit}</style><section><h1>Surfer animation lab</h1><small>Authored motion studies · no surfing physics.<br>Drag to orbit · scroll to zoom.</small><label>Sequence<select id="sequence"><option value="turn">Bottom turn → face carve</option><option value="air">Air → grab → landing</option><option value="paddle">Paddle → pop-up blocking</option><option value="stance">Front / rear weight shift</option></select></label><label>Speed<select id="speed"><option value="1">Normal</option><option value="0.5">Half speed</option><option value="0.25">Quarter speed</option></select></label><button id="play">Play</button><button id="restart">Restart</button><label>Scrub animation<input id="scrub" type="range" min="0" max="8" step="0.01" value="0"></label><output id="phase"></output><label><input id="loop" type="checkbox" checked> Loop sequence</label><small>Air trajectory and pop-up are animation placeholders, not validated gameplay.<br><a href="/">Return to wave lab</a></small></section>`;
const scene=new T.Scene();scene.background=new T.Color(0xdce5e6);
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));document.body.prepend(renderer.domElement);
const camera=new T.PerspectiveCamera(38,1,.01,100);camera.position.set(3,2.3,4);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.target.set(-.15,.8,0);orbit.enableDamping=true;orbit.update();
scene.add(new T.HemisphereLight(0xffffff,0x637071,2));const sun=new T.DirectionalLight(0xfff2df,3);sun.position.set(3,5,-3);scene.add(sun);
const grid=new T.GridHelper(10,20,0x8babad,0xb8cccd);grid.position.y=-.08;scene.add(grid);
const rider=createSkinnedSurfer();scene.add(rider.root);
const boardVisual=createSurfBoard(),board=boardVisual.root;scene.add(board);
// New asset/clip proof is isolated here; legacy sequences and gameplay stay intact.
const comparison=document.createElement('div');comparison.innerHTML=`<style>
body.comparing section{width:250px;max-height:calc(100vh - 80px);overflow:auto}body.comparing canvas{margin-left:310px;width:calc(100vw - 310px)}
#compare-labels{display:none;position:fixed;top:24px;left:320px;right:12px;pointer-events:none;grid-template-columns:1fr 1fr;text-align:center;font-weight:650}
body.comparing #compare-labels{display:grid}#study-tools button{font-size:12px;padding:6px;margin:3px}#rig-status{font-size:12px;margin-top:12px}#study-tools{display:none}body.comparing #study-tools{display:block}
@media(max-width:800px){body.comparing section{left:8px;top:8px;width:210px;padding:12px}body.comparing canvas{margin-left:242px;width:calc(100vw - 242px)}#compare-labels{left:245px;font-size:11px}}
</style><div id="compare-labels"><span>A · Existing procedural rider</span><span>B · Imported humanoid / custom clip</span></div>`;document.body.append(comparison);
const section=document.querySelector('section')!;
const studyLabel=document.createElement('label');studyLabel.innerHTML='<input id="compare" type="checkbox"> Pop-up rig comparison';section.insertBefore(studyLabel,section.querySelector('label'));
const studyTools=document.createElement('div');studyTools.id='study-tools';studyTools.innerHTML=`<small>Matching camera · shared timeline · original pop-up study, not a KS capture</small><div>${POPUP_STAGES.map(s=>`<button data-time="${s.time}">${s.label}</button>`).join('')}</div><div><button data-view="side">Side</button><button data-view="front">Nose</button><button data-view="rear">Tail</button><button data-view="three">¾ view</button></div><label><input id="skeleton" type="checkbox"> Show skeleton</label><label><input id="bank-test" type="checkbox"> Moving-board contact test</label><small id="rig-status">Loading human model…</small><small>Prototype model: Quaternius · CC0.<br>Clip/contact timing authored for this study.</small>`;section.append(studyTools);
const compare=document.querySelector<HTMLInputElement>('#compare')!,skeletonToggle=document.querySelector<HTMLInputElement>('#skeleton')!,bankTest=document.querySelector<HTMLInputElement>('#bank-test')!;
const status=document.querySelector<HTMLElement>('#rig-status')!;
const prototypeFrame=new T.Group();scene.add(prototypeFrame);
let human:ReturnType<typeof createHumanoidPopup>|undefined,helper:T.SkeletonHelper|undefined,closed=false,loading=false;
const loader=new GLTFLoader();
function loadHuman(){
 if(human||loading||closed)return;loading=true;status.textContent='Loading human model…';
 loader.load('/assets/surfer-prototype/Superhero_Male_FullBody.gltf',gltf=>{
  human=createHumanoidPopup(gltf.scene);loading=false;if(closed){human.dispose();return;}prototypeFrame.add(human.root);footContact=createV4FootContact(human.model,prototypeFrame);
  // SkeletonHelper already owns a world-space matrix, so do not bank it twice.
  helper=new T.SkeletonHelper(human.model);scene.add(helper);helper.visible=false;
  play.disabled=false;
  status.textContent=`${human.stats.bones} bones · ${human.stats.triangles.toLocaleString()} triangles · ${human.stats.tracks} clip tracks`;
 },undefined,error=>{loading=false;status.textContent=`Human model could not load: ${String(error)}. Toggle comparison to retry.`;});
}
const select=document.querySelector<HTMLSelectElement>('#sequence')!,speed=document.querySelector<HTMLSelectElement>('#speed')!,scrub=document.querySelector<HTMLInputElement>('#scrub')!,play=document.querySelector<HTMLButtonElement>('#play')!,loop=document.querySelector<HTMLInputElement>('#loop')!,readout=document.querySelector<HTMLOutputElement>('#phase')!;
let footContact:ReturnType<typeof createV4FootContact>|undefined;
let time=0,playing=false,last=performance.now(),raf=0;
let savedSequence:Sequence='turn';
compare.onchange=()=>{
 document.body.classList.toggle('comparing',compare.checked);
 if(compare.checked){savedSequence=select.value as Sequence;select.value='paddle';loadHuman();}else select.value=savedSequence;
 play.disabled=compare.checked&&!human;
 select.disabled=compare.checked;time=0;setPlaying(false);loop.checked=false;loop.disabled=compare.checked||select.value==='paddle';scrub.max=String(compare.checked?POPUP_DURATION:sequenceDuration);resize();
};
studyTools.querySelectorAll<HTMLButtonElement>('[data-time]').forEach(b=>b.onclick=()=>{time=Number(b.dataset.time);setPlaying(false);});
studyTools.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.onclick=()=>{
 const positions:Record<string,number[]>={side:[0,1.4,4.5],front:[4,1.3,0],rear:[-4,1.3,0],three:[3,2.3,4]};
 camera.position.fromArray(positions[b.dataset.view!]);orbit.target.set(-.15,.65,0);fitStudyCamera();orbit.update();
});
const setPlaying=(v:boolean)=>{playing=v;play.textContent=v?'Pause':'Play';};
play.onclick=()=>{if(time>=(compare.checked?POPUP_DURATION:sequenceDuration))time=0;setPlaying(!playing);};
document.querySelector<HTMLButtonElement>('#restart')!.onclick=()=>{time=0;};
select.onchange=()=>{time=0;setPlaying(false);loop.disabled=select.value==='paddle';loop.checked=!loop.disabled;loop.title=loop.disabled?'Pop-up ends standing; use Restart to replay without an impossible reverse transition.':'';};scrub.oninput=()=>{time=Number(scrub.value);setPlaying(false);};
function frame(now:number){const duration=compare.checked?POPUP_DURATION:sequenceDuration;const dt=Math.min(.05,(now-last)/1000);last=now;if(playing){time+=dt*Number(speed.value);if(time>=duration){if(loop.checked)time%=duration;else{time=duration;setPlaying(false);}}}
 if(compare.checked){
  const oldTime=4.6+Math.min(1,time/1.85)*1.3;
  const a=sampleAnimation('paddle',oldTime);board.position.set(0,0,0);board.quaternion.identity();rider.update(a.pose,board.quaternion,0);
  human?.sample(time);prototypeFrame.rotation.set(bankTest.checked?.16*Math.sin(time*1.8):0,0,bankTest.checked?.10*Math.sin(time*1.3):0);prototypeFrame.position.set(0,bankTest.checked?.08*Math.sin(time*2):0,0);
  footContact?.update('PopUp',0,.55+.30*(time-1.38)/.47);
  orbit.update();scrub.value=String(time);readout.textContent=`${time.toFixed(2)} / ${duration.toFixed(2)} s · ${popupPhase(time)}`;
  if(helper)helper.visible=false;
  const size=renderer.getSize(new T.Vector2()),half=Math.floor(size.x/2);camera.aspect=half/size.y;camera.updateProjectionMatrix();
  renderer.setScissorTest(true);renderer.setViewport(0,0,half,size.y);renderer.setScissor(0,0,half,size.y);
  rider.root.visible=true;prototypeFrame.visible=false;renderer.render(scene,camera);
  renderer.setViewport(half,0,size.x-half,size.y);renderer.setScissor(half,0,size.x-half,size.y);
  rider.root.visible=false;prototypeFrame.visible=true;if(helper)helper.visible=skeletonToggle.checked;board.position.copy(prototypeFrame.position);board.quaternion.copy(prototypeFrame.quaternion);renderer.render(scene,camera);
  renderer.setScissorTest(false);raf=requestAnimationFrame(frame);return;
 }
 prototypeFrame.visible=false;rider.root.visible=true;if(helper)helper.visible=false;
 const a=sampleAnimation(select.value as Sequence,time);board.position.y=a.lift;board.quaternion.copy(a.boardQuaternion);rider.update(a.pose,board.quaternion,a.headYaw);
 scrub.value=String(time);readout.textContent=`${time.toFixed(2)} / 8.00 s · ${a.phase}`;
 orbit.update();renderer.render(scene,camera);raf=requestAnimationFrame(frame);
}
function fitStudyCamera(){
 if(!compare.checked)return;
 const halfFov=Math.atan(Math.tan(T.MathUtils.degToRad(camera.fov/2))*Math.min(1,camera.aspect));
 const offset=camera.position.clone().sub(orbit.target);offset.setLength(Math.max(4.5,1.18/Math.sin(halfFov)));
 camera.position.copy(orbit.target).add(offset);
}
function resize(){const width=compare.checked?Math.max(240,innerWidth-(innerWidth<=800?242:310)):innerWidth;renderer.setSize(width,innerHeight,false);renderer.setViewport(0,0,width,innerHeight);camera.aspect=(compare.checked?width/2:width)/innerHeight;camera.updateProjectionMatrix();fitStudyCamera();}resize();window.addEventListener('resize',resize);raf=requestAnimationFrame(frame);
if(new URLSearchParams(location.search).get('study')==='popup'){compare.checked=true;compare.onchange(new Event('change'));}
window.addEventListener('pagehide',()=>{closed=true;cancelAnimationFrame(raf);window.removeEventListener('resize',resize);orbit.dispose();human?.dispose();helper?.dispose();rider.dispose();boardVisual.dispose();grid.geometry.dispose();(grid.material as T.Material).dispose();renderer.dispose();});
