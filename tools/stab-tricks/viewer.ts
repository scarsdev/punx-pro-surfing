// STAB trick viewer (trial, apart from the game): one trick clip on the rider rig and the game's own board, the board
// tilting with the clip's root track and flipping on its board track as in flight.
//   /tools/stab-tricks/viewer.html?clip=AirTrick_lien[&clips=/stab-tricks/clips.json][&view=side|quarter|front|back][&t=s]
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createSurfBoard} from '../../src/surf-board-visual';
const q=new URLSearchParams(location.search);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(devicePixelRatio);renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=T.ACESFilmicToneMapping;document.body.append(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color(0x9cc4dc);
scene.add(new T.HemisphereLight(0xeaf4ff,0x2c5f73,2.3));const sun=new T.DirectionalLight(0xfff2dd,2.6);sun.position.set(4,7,5);scene.add(sun);
const water=new T.Mesh(new T.CircleGeometry(30,64).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x2f7896,roughness:.35}));water.position.y=-1.6;scene.add(water);
const camera=new T.PerspectiveCamera(30,innerWidth/innerHeight,.05,100);
const views:Record<string,[number,number,number]>={side:[0,.9,6.2],quarter:[3.8,1.9,4.6],front:[6.2,.9,0],back:[-6.2,.9,0],toeside:[0,.9,6.2],heelside:[0,.9,-6.2]};
const v=views[q.get('view')??'quarter']??views.quarter;camera.position.set(...v);camera.lookAt(0,.75,0);
const loader=new GLTFLoader();
const gltf=await loader.loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf');
const model=gltf.scene;model.position.set(0,-.017,0);scene.add(model);
const board=createSurfBoard();
// Board chain (rest pose): root bone -> (keeps the board's rest placement) -> kspsBoard (the clip's board flip, in
// the board's own frame) -> the board. The root bone carries the clip's board tilt; the flip track animates kspsBoard.
model.updateMatrixWorld(true);
const rootBone=model.getObjectByName('root')!;
const rest=new T.Group(),spin=new T.Group();spin.name='kspsBoard';scene.add(rest);rest.add(spin);spin.add(board.root);
rest.updateMatrixWorld(true);rootBone.attach(rest);
const data=await (await fetch(q.get('clips')??'/stab-tricks/clips.json')).json();
const clips=data.clips.map((c:any)=>T.AnimationClip.parse(c));
const clip=clips.find((c:T.AnimationClip)=>c.name===(q.get('clip')??'AirTrick_lien'))??clips[0];
const mixer=new T.AnimationMixer(model);mixer.clipAction(clip).play();
const info=document.getElementById('info')!;info.textContent=q.get('label')??clip.name.replace('AirTrick_','');
const speed=Number(q.get('speed')??1);
function render(t:number){mixer.setTime(t%clip.duration);spin.updateMatrixWorld(true);renderer.render(scene,camera);}
(window as any).renderAt=(t:number)=>{render(t);return true;};
(window as any).clipDuration=clip.duration;(window as any).ready=true;
const fixed=q.get('t');
if(fixed===null){const start=performance.now();const loop=()=>{render((performance.now()-start)/1000*speed);requestAnimationFrame(loop);};loop();}else render(Number(fixed));
