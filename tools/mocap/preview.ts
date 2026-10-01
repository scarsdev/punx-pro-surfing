// Side-by-side preview: authored clip (left) vs captured clip (right) on the driver rig.
// ?clips=/tools/mocap/_out/<set>/clips.json&clip=Name&authored=Trim&t=seconds&view=side|front
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
const q=new URLSearchParams(location.search);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color(0x1d2b33);
scene.add(new T.HemisphereLight(0xdfefff,0x334,2.2));const sun=new T.DirectionalLight(0xffffff,2.5);sun.position.set(3,6,4);scene.add(sun);
const grid=new T.GridHelper(8,16,0x557,0x334);scene.add(grid);
const camera=new T.PerspectiveCamera(35,innerWidth/innerHeight,.1,50);
const view=q.get('view')??'front';
if(view==='side')camera.position.set(6.5,1.2,0);else if(view==='ref'){camera.position.set(5.2,.9,3.6);}else camera.position.set(0,1.3,6.5);camera.lookAt(0,view==='ref'?.5:.9,0);
// ?cam=x,y,z&look=x,y,z&fov=deg: a free camera, to match a reference photo's perspective.
const vec=(k:string)=>q.get(k)?.split(',').map(Number) as [number,number,number]|undefined;
const cam=vec('cam'),look=vec('look');if(q.get('fov'))camera.fov=Number(q.get('fov'));
if(cam){camera.position.set(...cam);camera.lookAt(...(look??[0,.5,0]));camera.updateProjectionMatrix();}
// ?rail=deg tilts both boards (and riders) onto the toe rail, as in a turn.
const railTilt=Number(q.get('rail')??0)*Math.PI/180;
// With a rail, a translucent water line (as tools/keypose WATER_H) shows what the rail and hands touch.
if(railTilt){const w=new T.Mesh(new T.PlaneGeometry(8,8).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x2a6f8a,transparent:true,opacity:.55}));w.position.y=-.04;scene.add(w);}
const loader=new GLTFLoader();
const gltf=await loader.loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf');
const authoredPack=await loader.loadAsync('/assets/surfer-v4/surfer-study.glb');
const data=await (await fetch(q.get('clips')!)).json();
const captured=data.clips.map((c:any)=>T.AnimationClip.parse(c));
const make=(x:number)=>{const g=new T.Group();g.position.x=x;g.rotation.x=railTilt;const m=clone(gltf.scene);g.add(m);scene.add(g);return m;};
const left=make(-1.1),right=make(1.1);
const board=(x:number)=>{const b=new T.Mesh(new T.BoxGeometry(1.9,.06,.5),new T.MeshStandardMaterial({color:0xe8e2d0}));b.position.set(x,.03,0);b.rotation.x=railTilt;scene.add(b);};board(-1.1);board(1.1);
const clipName=q.get('clip')??captured[0].name,authoredName=q.get('authored')??'Trim';
const capClip=captured.find((c:T.AnimationClip)=>c.name===clipName)??captured[0];
const autClip=authoredPack.animations.find(c=>c.name===authoredName)!;
const mixA=new T.AnimationMixer(left),mixC=new T.AnimationMixer(right);
mixA.clipAction(autClip).play();mixC.clipAction(capClip).play();
const info=document.getElementById('info')!;
const fixed=q.get('t');
function render(t:number){mixA.setTime(t%autClip.duration);mixC.setTime(t%capClip.duration);renderer.render(scene,camera);info.textContent=`left: authored ${authoredName} · right: captured ${capClip.name} · t=${(t%capClip.duration).toFixed(2)}s / ${capClip.duration.toFixed(2)}s · ${view}`;}
(window as any).renderAt=(t:number)=>{render(t);return true;};
(window as any).clipDuration=capClip.duration;(window as any).ready=true;
if(fixed===null){const start=performance.now();const loop=()=>{render((performance.now()-start)/1000);requestAnimationFrame(loop);};loop();}else render(Number(fixed));
