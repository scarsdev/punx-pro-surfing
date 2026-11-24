import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {applySurferAppearance} from '../../src/surfer-appearance';
import {createSelectPose} from '../../src/player-select-pose';
import {createAnatomySelectPose} from '../../src/anatomy-select-pose';
const views:any[]=[];let playing=true,time=0,mode='ready';
for(const [id,url,newBody] of [['before','/assets/surfer-prototype/Superhero_Male_FullBody.gltf',false],['after','/assets/characters/cletus-rawlins/anatomy.glb',true]] as const){
 const canvas=document.getElementById(id) as HTMLCanvasElement,renderer=new T.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
 const scene=new T.Scene();scene.background=new T.Color('#26323b');const camera=new T.PerspectiveCamera(31,1,.01,20);camera.position.set(0,1.08,4.3);
 const controls=new OrbitControls(camera,canvas);controls.target.set(0,.88,0);controls.update();
 scene.add(new T.HemisphereLight(0xd9e5ec,0x4c4b43,1.4));const key=new T.DirectionalLight(0xfff3e5,2);key.position.set(2,4,3);scene.add(key);const fill=new T.DirectionalLight(0xc7ddea,.6);fill.position.set(-3,2,1);scene.add(fill);
 const floor=new T.Mesh(new T.CircleGeometry(1,64),new T.MeshStandardMaterial({color:0x38454a,roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.02;scene.add(floor);
 const g=await new GLTFLoader().loadAsync(url);const model=g.scene;model.updateMatrixWorld(true);const b=new T.Box3().setFromObject(model);model.scale.multiplyScalar((newBody?1.75:1.78)/(b.max.y-b.min.y));model.updateMatrixWorld(true);
 if(!newBody)applySurferAppearance(model);model.traverse(o=>{if(o instanceof T.Mesh)o.frustumCulled=false;});scene.add(model);
 const pose=newBody?createAnatomySelectPose(model):createSelectPose(model),rests=[...pose.rests.values()];
 views.push({renderer,scene,camera,controls,canvas,pose,rests,newBody,model});
}
document.getElementById('status')!.textContent='Both rigs loaded · drag to inspect';
document.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach(b=>b.onclick=()=>{mode=b.dataset.pose!;document.querySelectorAll('[data-pose]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));});
document.getElementById('play')!.onclick=e=>{playing=!playing;(e.target as HTMLElement).textContent=playing?'Pause movement':'Play movement';};
document.getElementById('angle')!.onchange=e=>{const a=(e.target as HTMLSelectElement).value;for(const v of views){v.controls.target.set(0,a==='hands'?1.18:.88,a==='hands'?.30:0);v.camera.position.set(...(a==='hands'?[.85,1.20,1.50]:a==='side'?[4.3,1.08,0]:a==='back'?[0,1.08,-4.3]:a==='three'?[2.8,1.08,3.3]:[0,1.08,4.3]) as [number,number,number]);v.controls.update();}};
let last=performance.now();function frame(now:number){const dt=Math.min(.04,(now-last)/1000);last=now;if(playing)time+=dt;
 for(const v of views){const w=v.canvas.clientWidth,h=v.canvas.clientHeight;if(v.canvas.width!==Math.round(w*v.renderer.getPixelRatio())||v.canvas.height!==Math.round(h*v.renderer.getPixelRatio())){v.renderer.setSize(w,h,false);v.camera.aspect=w/h;v.camera.updateProjectionMatrix();}
  if(mode==='rest'){for(const r of v.rests){r.bone.position.copy(r.localP);r.bone.quaternion.copy(r.localQ);}v.model.updateMatrixWorld(true);}
  else v.pose.sample(time,0,0,mode==='crouch'?.6+.4*Math.sin(time*1.4):0);
  v.renderer.render(v.scene,v.camera);
 }requestAnimationFrame(frame);
}requestAnimationFrame(frame);
