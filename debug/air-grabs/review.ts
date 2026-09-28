import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createHumanoidPopup} from '../../src/humanoid-popup';
import {createV4Animation} from '../../src/surf-v4-animation';
import {createV4FootContact} from '../../src/surf-v4-contact';
import {placeV4Stance} from '../../src/surf-v4-stance';
import {createV4AirGrab} from '../../src/surf-v4-air-grab';
import {createV4AirGrab as oldGrab} from './rejected';
import {createSurfBoard} from '../../src/surf-board-visual';
import {AERIAL_GRABS,createAerialGrab,stepAerialGrab,type AerialGrabId} from '../../src/surf-aerial-grabs';
let needsFit=true,view:keyof typeof views='front';
let id:AerialGrabId='indy',stance:1|-1=1,amount=1,playing=false,age=0,audition=createAerialGrab();
const views={front:[2.4,1.8,3.8],back:[2.4,1.8,-3.8],side:[4,1.7,.2],above:[.01,4,.01]};
const loader=new GLTFLoader();
const packs=await Promise.all(['surfer-study','surfer-aerials'].map(n=>loader.loadAsync(`/assets/surfer-v4/${n}.glb`)));
type Entry={renderer:T.WebGLRenderer;scene:T.Scene;camera:T.PerspectiveCamera;orbit:OrbitControls;board:T.Group;rig:ReturnType<typeof createHumanoidPopup>;anim:ReturnType<typeof createV4Animation>;feet:ReturnType<typeof createV4FootContact>;grab:ReturnType<typeof createV4AirGrab>};
const entries:Entry[]=[];
for(const name of ['before','after']){
 const canvas=document.getElementById(name) as HTMLCanvasElement,renderer=new T.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 const scene=new T.Scene();scene.background=new T.Color(0xabc2cd);const camera=new T.PerspectiveCamera(38,1,.01,100);camera.position.set(2.4,1.8,3.8);
 const orbit=new OrbitControls(camera,canvas);orbit.target.set(-.15,.55,0);orbit.update();
 scene.add(new T.HemisphereLight(0xfaffff,0x506979,2.2));const sun=new T.DirectionalLight(0xffffff,2.8);sun.position.set(3,5,4);scene.add(sun);
 const board=new T.Group();scene.add(board);board.add(createSurfBoard().root);
 const rig=createHumanoidPopup((await loader.loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf')).scene);board.add(rig.root);
 const anim=createV4Animation(rig.model,packs.flatMap(p=>p.animations)),feet=createV4FootContact(rig.model,board),grab=(name==='before'?oldGrab:createV4AirGrab)(rig,board);
 const resize=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};new ResizeObserver(resize).observe(canvas);resize();
 entries.push({renderer,scene,camera,orbit,board,rig,anim,feet,grab});
}
for(const g of AERIAL_GRABS){const b=document.createElement('button');b.textContent=`${g.direction} ${g.label}`;b.dataset.id=g.id;b.onclick=()=>{id=g.id;needsFit=true;document.querySelectorAll('nav button').forEach(el=>el.setAttribute('aria-pressed',String((el as HTMLElement).dataset.id===id)));};b.setAttribute('aria-pressed',String(g.id===id));document.querySelector('nav')!.append(b);}
document.querySelector('#stance')!.addEventListener('click',e=>{stance=stance===1?-1:1;needsFit=true;(e.target as HTMLElement).textContent=stance===1?'Switch to goofy':'Switch to regular';});
document.querySelector('#view')!.addEventListener('change',e=>{view=(e.target as HTMLSelectElement).value as keyof typeof views;needsFit=true;});
document.querySelector('#weight')!.addEventListener('input',e=>{playing=false;amount=+(e.target as HTMLInputElement).value;document.querySelector('#play')!.textContent='Play transition';});
document.querySelector('#play')!.addEventListener('click',e=>{playing=!playing;age=0;audition=createAerialGrab();(e.target as HTMLElement).textContent=playing?'Pause transition':'Play transition';});
function fitViews(){
 const points:T.Vector3[]=[new T.Vector3(0,1.7,0)];
 for(const v of entries){
  v.board.updateMatrixWorld(true);
  for(const r of v.rig.rests.values())points.push(r.bone.getWorldPosition(new T.Vector3()));
  for(const x of [-.96,.96])for(const z of [-.27,.27])points.push(v.board.localToWorld(new T.Vector3(x,0,z)));
 }
 const box=new T.Box3().setFromPoints(points),center=box.getCenter(new T.Vector3());
 const d=new T.Vector3(...views[view]).sub(new T.Vector3(-.15,.55,0)).normalize();
 const right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),d).normalize();
 const up=new T.Vector3().crossVectors(d,right).normalize();
 const tanV=Math.tan(T.MathUtils.degToRad(entries[0].camera.fov/2)),tanH=tanV*entries[0].camera.aspect;
 let distance=2.6;
 for(const p of points){const r=p.clone().sub(center),depth=r.dot(d);distance=Math.max(distance,(Math.abs(r.dot(right))+.16)/tanH+depth,(Math.abs(r.dot(up))+.16)/tanV+depth);}
 for(const v of entries){v.orbit.target.copy(center);v.camera.position.copy(center).addScaledVector(d,distance*1.08);v.orbit.update();}
 needsFit=false;
}
let last=performance.now();function frame(now:number){const dt=Math.min((now-last)/1000,.03);last=now;if(playing){age+=dt;if(age>2.5){age=0;audition=createAerialGrab();}stepAerialGrab(audition,id,age<1.7,dt);amount=audition.weight;(document.querySelector('#weight') as HTMLInputElement).value=String(amount);}
 for(const v of entries){v.board.quaternion.identity();v.grab.restore();v.rig.root.scale.z=stance;v.anim.sample('AirFlight',.52,stance);placeV4Stance(v.rig.root,v.rig.model,'AirFlight',.52);v.feet.update('AirFlight',0,.52);v.grab.update(playing?audition.id:id,amount,stance,'AirFlight');if('boardTweak' in v.grab)v.board.quaternion.copy(v.grab.boardTweak);}
 if(needsFit)fitViews();
 for(const v of entries){v.orbit.update();v.renderer.render(v.scene,v.camera);}
 document.querySelector('#status')!.textContent=`${AERIAL_GRABS.find(g=>g.id===id)!.label} · ${stance===1?'Regular':'Goofy'} · palm error ${entries[1].grab.palmError===null?'transition':(entries[1].grab.palmError!*1000).toFixed(1)+' mm'} · `;
 requestAnimationFrame(frame);
}requestAnimationFrame(frame);
