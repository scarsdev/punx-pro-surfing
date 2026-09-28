/// <reference path="./three-r186.d.ts" />
import * as T from 'three';
import {SunLight} from 'three/addons/lights/SunLight.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createHumanoidRide} from './humanoid-ride';
import {createSurfBoard} from './surf-board-visual';
import {RIDER_STANCE} from './surf-board';
import {createV4FootContact} from './surf-v4-contact';
import {applySurferLighting} from './surfer-lighting';

document.body.style.cssText='margin:0;background:#16333d;color:#f5f0df;font:14px system-ui';
document.body.innerHTML=`<div style="position:absolute;z-index:1;left:24px;top:20px;max-width:390px;padding:18px;background:#10252ee8;border-radius:12px"><small>BREAKWATER / MATERIAL STUDY / THREE r${T.REVISION}</small><h2 style="margin:8px 0">Surfer lighting comparison</h2><p>Same model, rig and pose. Drag to orbit · scroll to zoom.</p><label><input id="enhanced" type="checkbox" checked> Wet skin + sun shadows</label><p><label>Pose <select id="pose"><option value="trim">Trim</option><option value="carve">Compressed carve</option></select></label></p><p id="load-status">Loading our surfer…</p><a style="color:#8ce5db" href="/?surfer=imported&graphics=3&look=r186">Open the wave with this lighting →</a></div>`;
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;document.body.append(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color('#16333d');
const camera=new T.PerspectiveCamera(36,innerWidth/innerHeight,.05,100);camera.position.set(3.4,2.1,4.3);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.target.set(0,.72,0);orbit.enableDamping=true;orbit.update();
const fill=new T.HemisphereLight(0xc1eaff,0x29777a,.75);scene.add(fill);
const baseline=new T.DirectionalLight(0xfff1d4,2.4);baseline.position.set(-.6,.65,.4);baseline.visible=false;scene.add(baseline);
const sun=new SunLight(0xfff1d4,2.4);sun.position.copy(baseline.position);sun.castShadow=true;sun.shadow.camera.far=12;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0001;sun.shadow.normalBias=.006;scene.add(sun);
const boardVisual=createSurfBoard(),board=boardVisual.root;
const riderRoot=new T.Group();riderRoot.add(board);scene.add(riderRoot);
const ground=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x1f5861,roughness:.6}));ground.rotation.x=-Math.PI/2;ground.position.y=-.15;ground.receiveShadow=true;scene.add(ground);
let human:ReturnType<typeof createHumanoidPopup>|undefined,ride:ReturnType<typeof createHumanoidRide>|undefined;
let contact:ReturnType<typeof createV4FootContact>|undefined;
const views=document.createElement('p');views.innerHTML='<button id="view-surfer">Surfer + board</button> <button id="view-deck">Deck</button> <button id="view-foil">Rocker / fins</button>';
document.querySelector('#load-status')!.after(views);
const dimensions=document.createElement('p');dimensions.textContent=`6′2″ × 19″ · ${(RIDER_STANCE.gap*100).toFixed(1)} cm stance · reference-inspired shape`;dimensions.style.fontSize='12px';views.after(dimensions);
let boardOnly=false;
function inspection(view:'surfer'|'deck'|'foil'){
 boardOnly=view!=='surfer';if(human)human.root.visible=!boardOnly;ground.visible=!boardOnly;
 camera.up.set(0,1,0);orbit.target.set(0,boardOnly?0:.72,0);
 if(view==='deck'){camera.position.set(0,3.05,.001);camera.up.set(0,0,-1);}
 else if(view==='foil')camera.position.set(.9,-.28,2.7);
 else camera.position.set(2.2,1.75,3.25);
 orbit.update();
}
document.querySelector('#view-surfer')!.addEventListener('click',()=>inspection('surfer'));
document.querySelector('#view-deck')!.addEventListener('click',()=>inspection('deck'));
document.querySelector('#view-foil')!.addEventListener('click',()=>inspection('foil'));
const toggle=document.querySelector<HTMLInputElement>('#enhanced')!;
function appearance(){const enabled=toggle.checked;applySurferLighting(riderRoot,enabled);sun.visible=enabled;baseline.visible=!enabled;renderer.shadowMap.enabled=enabled;fill.intensity=enabled?.75:1.2;}
function pose(){ride?.update(document.querySelector<HTMLSelectElement>('#pose')!.value==='carve'?{lean:.5,compression:.65,rearLoad:.7,power:1}:{lean:0,compression:.25,rearLoad:.5});contact?.update('Trim');}
toggle.addEventListener('change',appearance);document.querySelector('#pose')!.addEventListener('change',pose);
new GLTFLoader().loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf').then(gltf=>{
 human=createHumanoidPopup(gltf.scene);ride=createHumanoidRide(human);riderRoot.add(human.root);contact=createV4FootContact(human.model,riderRoot);pose();appearance();human.root.visible=!boardOnly;document.querySelector('#load-status')!.textContent='Ready · actual imported surfer';
}).catch(error=>{document.querySelector('#load-status')!.textContent='Model load failed';console.error(error);});
renderer.setAnimationLoop(()=>{orbit.update();renderer.render(scene,camera);});
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
window.addEventListener('resize',resize);
if(import.meta.hot)import.meta.hot.dispose(()=>{renderer.setAnimationLoop(null);window.removeEventListener('resize',resize);orbit.dispose();human?.dispose();sun.dispose();boardVisual.dispose();ground.geometry.dispose();ground.material.dispose();renderer.dispose();});
