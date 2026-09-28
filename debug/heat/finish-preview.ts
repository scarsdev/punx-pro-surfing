import * as T from 'three';
import {createRideFinishScene} from '../../src/ride-finish-scene';
import {finishVenueShot} from '../../src/finish-venue-profile';
import {createBreakEnvironment} from '../../src/break-environment';
import {BREAK_CONFIG,hasBreakScenery} from '../../src/break-profile';
import type {RideFinish} from '../../src/ride-finish';

/**
 * Small renderer adapter for the HUD review page. The finish scene is shared
 * with the game; this adapter supplies the scene, camera, lights and the
 * lifecycle that the game's main frame owns.
 */
export function createFinishPreview(){
 const canvas=document.createElement('canvas');
 canvas.id='finish-preview-canvas';
 canvas.setAttribute('aria-hidden','true');
 canvas.hidden=true;
 document.body.append(canvas);

 const renderer=new T.WebGLRenderer({canvas,antialias:true});
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.08;
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 const scene=new T.Scene();
 scene.background=new T.Color(0x79b4c5);
 scene.fog=new T.Fog(0x79b4c5,80,420);
 scene.add(new T.HemisphereLight(0xd8f0f5,0x425d5e,1.65));
 const sun=new T.DirectionalLight(0xffe7c5,2.7);
 sun.position.set(-34,42,26);
 sun.castShadow=true;
 sun.shadow.mapSize.set(1024,1024);
 Object.assign(sun.shadow.camera,{left:-52,right:52,top:46,bottom:-40,near:1,far:180});
 sun.shadow.normalBias=.025;
 scene.add(sun,sun.target);
 const world=new T.Group();
 scene.add(world);
 const camera=new T.PerspectiveCamera(45,1,.1,4000);
 let finishScene:ReturnType<typeof createRideFinishScene>|undefined;
 let breakEnvironment:ReturnType<typeof createBreakEnvironment>|undefined;
 let finish:RideFinish|undefined;
 let rendered=false;
 let illustratedFrame:HTMLIFrameElement|undefined;
 let illustratedKey='';

 function resize(){
  const width=Math.max(1,window.innerWidth),height=Math.max(1,window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.setSize(width,height,false);
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
 }
 function mount(){
  if(finishScene)return;
  finishScene=createRideFinishScene();
  breakEnvironment=createBreakEnvironment();
  breakEnvironment.root.visible=false;
  world.add(breakEnvironment.root,finishScene.root);
 }
 function unmount(){
  finishScene?.dispose();
  breakEnvironment?.dispose();
  world.scale.set(1,1,1);
  finishScene=undefined;
  breakEnvironment=undefined;
  finish=undefined;
  rendered=false;
  canvas.hidden=true;
 }
 function unmountIllustrated(){
  if(!illustratedFrame)return;
  illustratedFrame.src='about:blank';
  illustratedFrame.remove();
  illustratedFrame=undefined;
  illustratedKey='';
 }
 function mountIllustrated(url:string){
  if(!illustratedFrame){
   illustratedFrame=document.createElement('iframe');
   illustratedFrame.className='finish-illustrated-preview';
   illustratedFrame.title='Illustrated venue finish preview';
   illustratedFrame.setAttribute('aria-label','Illustrated venue finish preview');
   illustratedFrame.setAttribute('allow','autoplay');
   illustratedFrame.tabIndex=0;
   illustratedFrame.onload=()=>{
    const doc=illustratedFrame?.contentDocument;
    if(!doc)return;
    const style=doc.createElement('style');
    const scene=new URL(illustratedFrame?.src??'',location.href).searchParams.get('scene');
    style.textContent=scene==='ill-v3'
      ? 'html,body{overflow:hidden!important}nav,#status{display:none!important}'
      : 'html,body{overflow:hidden!important}nav{display:flex!important;position:fixed!important;left:14px!important;right:auto!important;bottom:14px!important;opacity:1!important;pointer-events:none!important;z-index:50!important}nav label,nav button:not(#motion){display:none!important}nav #motion{display:inline-block!important;pointer-events:auto!important}#status{display:block!important;position:fixed!important;inset:14px auto auto 14px!important;z-index:40!important;pointer-events:none!important}#status[hidden]{display:none!important}';
    doc.head.append(style);
   };
   document.body.append(illustratedFrame);
  }
  if(illustratedKey===url)return;
   illustratedKey=url;
  illustratedFrame.style.pointerEvents='auto';
  illustratedFrame.src=url;
 }
 function frameCamera(next:RideFinish){
  const handedness=BREAK_CONFIG[next.id].hand;
  const shot=finishVenueShot(next.id,next.target);
  const desired=shot.position.clone(),focus=shot.focus.clone();
  desired.x*=handedness;
  focus.x*=handedness;
  const report=document.getElementById('finish-hud-layout')?.getBoundingClientRect();
  const narrow=window.innerWidth<=800;
  const freeWidth=narrow?window.innerWidth:Math.max(300,(report?.left??window.innerWidth)-20);
  const freeHeight=narrow?Math.max(200,(report?.top??window.innerHeight)-12):window.innerHeight;
  desired.sub(focus).multiplyScalar(Math.max(1,1.15/(freeWidth/freeHeight))).add(focus);
  camera.clearViewOffset();
  camera.fov=45;
  camera.position.copy(desired);
  camera.setViewOffset(window.innerWidth,window.innerHeight,(window.innerWidth-freeWidth)/2,(window.innerHeight-freeHeight)/2,window.innerWidth,window.innerHeight);
  camera.updateProjectionMatrix();
  camera.lookAt(focus);
 }
 function update(next:RideFinish,enabled:boolean,options:{illustratedUrl?:string}={}){
  if(enabled&&options.illustratedUrl){
   unmount();
   mountIllustrated(options.illustratedUrl);
   return;
  }
  unmountIllustrated();
  const shouldRender=enabled&&next.active;
  if(!shouldRender){
   if(finishScene)unmount();
   return;
  }
  if(document.hidden)return;
  mount();
  canvas.hidden=false;
  if(finish!==next){
   finish=next;
   finishScene!.reset();
  }
  const handedness=BREAK_CONFIG[next.id].hand;
  world.scale.x=handedness;
  finishScene!.update(next);
  if(hasBreakScenery(next.id)&&next.id!=='cloudbreak'){
   breakEnvironment!.configure(next.id,next.length,handedness);
   breakEnvironment!.root.visible=true;
   breakEnvironment!.update(next.age,camera.position.y,false,{x:camera.position.x*handedness,z:camera.position.z});
  }else breakEnvironment!.root.visible=false;
  frameCamera(next);
  finishScene!.prepare(renderer,scene,camera,next.age);
  renderer.render(scene,camera);
  rendered=true;
 }
 resize();
 window.addEventListener('resize',resize);
 return {
  update,
  get rendered(){return rendered;},
 dispose(){
   unmountIllustrated();
   unmount();
   window.removeEventListener('resize',resize);
   renderer.dispose();
   renderer.forceContextLoss();
   canvas.remove();
  },
 };
}
