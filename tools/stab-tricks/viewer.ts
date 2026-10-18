// STAB trick viewer: one trick clip on the rider rig and the game's own board, the board tilting with the clip's root
// track and turning on its board track as in the game.
//   /tools/stab-tricks/viewer.html?clip=AirTrick_lien[&clips=/assets/surfer-tricks/clips.json][&view=side|quarter|front|back|top|behind][&t=s]
//   [&scene=air|face|tube] the water under the board in flight, at the deck riding, or a barrel's wall and roof round him.
//   window.sheet(views,times,w,h) renders a contact sheet (tools/stab-tricks/sheet.ts films every clip with it).
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createSurfBoard} from '../../src/surf-board-visual';
import {BOARD_SPIN_TRACK} from '../../src/surf-v4-animation';
const q=new URLSearchParams(location.search);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(devicePixelRatio);renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=T.ACESFilmicToneMapping;document.body.append(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color(0x9cc4dc);
scene.add(new T.HemisphereLight(0xeaf4ff,0x2c5f73,2.3));const sun=new T.DirectionalLight(0xfff2dd,2.6);sun.position.set(4,7,5);scene.add(sun);
const kind=q.get('scene')??'air';
const water=new T.Mesh(new T.CircleGeometry(30,64).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x2f7896,roughness:.35}));
water.position.y=kind==='air'?-1.6:-.06;scene.add(water);
if(kind==='tube'){
 // A barrel round a frontside rider (facing +z, the toe rail): the face rising on his toe side, curling overhead into
 // the roof and the lip pitching down beyond his heels. Translucent, to judge the hands on the wall and roof.
 const c=new T.Vector2(.2,1),r=1.05,pts:T.Vector2[]=[];
 for(let a=-1.35;a<=Math.PI+.75;a+=.05)pts.push(new T.Vector2(c.x+Math.cos(a)*r,c.y+Math.sin(a)*r));
 const geo=new T.BufferGeometry(),pos:number[]=[];
 for(let i=0;i<pts.length-1;i++)for(const [x,s] of [[-3,0],[3,0],[3,1],[-3,0],[3,1],[-3,1]] as const){const p=pts[i+s];pos.push(x,p.y,p.x);}
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
 scene.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:0x3a8fa8,transparent:true,opacity:.35,side:T.DoubleSide,depthWrite:false})));
}
const camera=new T.PerspectiveCamera(30,innerWidth/innerHeight,.05,100);
const zoom=Number(q.get('zoom')??1),lookY=Number(q.get('look')??.75);
const views:Record<string,[number,number,number]>={side:[0,.9,6.2],quarter:[3.8,1.9,4.6],front:[6.2,.9,0],back:[-6.2,.9,0],toeside:[0,.9,6.2],heelside:[0,.9,-6.2],top:[0,7,.01],behind:[-5.2,2.2,2.6]};
function setView(name:string){const v=views[name]??views.quarter;camera.position.set(v[0]*zoom,(v[1]-lookY)*zoom+lookY,v[2]*zoom);camera.lookAt(0,lookY,0);}
setView(q.get('view')??'quarter');
const loader=new GLTFLoader();
const gltf=await loader.loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf');
const model=gltf.scene;model.position.set(0,-.017,0);scene.add(model);
const board=createSurfBoard();
// Board chain (rest pose): root bone -> (keeps the board's rest placement) -> trickBoard (the clip's board track, in
// the board's own frame) -> the board. The root bone carries the clip's board tilt; the board track animates trickBoard.
model.updateMatrixWorld(true);
const rootBone=model.getObjectByName('root')!;
const rest=new T.Group(),spin=new T.Group();spin.name=BOARD_SPIN_TRACK.split('.')[0];scene.add(rest);rest.add(spin);spin.add(board.root);
rest.updateMatrixWorld(true);rootBone.attach(rest);
const data=await (await fetch(q.get('clips')??'/assets/surfer-tricks/clips.json')).json();
const clips=data.clips.map((c:any)=>T.AnimationClip.parse(c));
const clip=clips.find((c:T.AnimationClip)=>c.name===(q.get('clip')??'AirTrick_lien'))??clips[0];
const mixer=new T.AnimationMixer(model);mixer.clipAction(clip).play();
const info=document.getElementById('info')!;info.textContent=q.get('label')??clip.name.replace(/^(AirTrick|FaceTrick)_/,'');
const speed=Number(q.get('speed')??1);
function render(t:number){mixer.setTime(Math.min(t,clip.duration-1e-4));spin.updateMatrixWorld(true);renderer.render(scene,camera);}
(window as any).renderAt=(t:number)=>{render(t);return true;};
(window as any).clipDuration=clip.duration;
/** A contact sheet: one row per view, one column per time (s), each cell w x h px, with the time written in. */
(window as any).sheet=(names:string[],times:number[],w=260,h=300)=>{
 renderer.setPixelRatio(1);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();
 const out=document.createElement('canvas');out.width=w*times.length;out.height=h*names.length+28;
 const g=out.getContext('2d')!;g.fillStyle='#0d1b24';g.fillRect(0,0,out.width,out.height);
 g.fillStyle='#fff';g.font='600 18px system-ui';g.fillText(info.textContent??'',8,20);
 names.forEach((name,row)=>{setView(name);times.forEach((t,col)=>{render(t);const x=col*w,y=28+row*h;g.drawImage(renderer.domElement,x,y);
  g.fillStyle='rgba(0,0,0,.55)';g.fillRect(x,y,52,18);g.fillStyle='#fff';g.font='600 12px system-ui';g.fillText(`${t.toFixed(2)}s`,x+5,y+13);});
  g.fillStyle='rgba(0,0,0,.55)';g.fillRect(0,28+row*h+h-18,70,18);g.fillStyle='#ffd34d';g.font='600 12px system-ui';g.fillText(name,5,28+row*h+h-5);});
 return out.toDataURL('image/png');
};
(window as any).ready=true;
const fixed=q.get('t');
if(q.get('still')===null){
 if(fixed===null){const start=performance.now();const loop=()=>{render((performance.now()-start)/1000*speed%clip.duration);requestAnimationFrame(loop);};loop();}else render(Number(fixed));
}
