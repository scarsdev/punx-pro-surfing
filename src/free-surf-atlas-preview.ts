import * as THREE from 'three';
import {ATLAS_AERIAL_PLATE_URLS,createAtlasAerialPlate} from './atlas-aerial';
import {createAtlasSnapperAerialCandidate,SNAPPER_AERIAL_CANDIDATE_URL} from './atlas-snapper-aerial';
import {BREAK_IDS,type BreakId} from './break-profile';

/** The menu preview keeps one small, live Atlas renderer behind the CRT frame. */
export type FreeSurfPreviewId=BreakId|'wave-pool';
export type FreeSurfPreviewKind='atlas'|'snapper-candidate'|'wave-pool';
export const FREE_SURF_PREVIEW_IDS:readonly FreeSurfPreviewId[]=[...BREAK_IDS,'wave-pool'];
const WAVE_POOL_PLATE_URL='/assets/atlas/wave-pool-california-satellite-v1.png';

export function freeSurfPreviewKind(id:FreeSurfPreviewId):FreeSurfPreviewKind{
 if(id==='wave-pool')return 'wave-pool';
 if(id==='snapper')return 'snapper-candidate';
 return 'atlas';
}
export function freeSurfPreviewSource(id:FreeSurfPreviewId){
 return id==='wave-pool'?WAVE_POOL_PLATE_URL:id==='snapper'?SNAPPER_AERIAL_CANDIDATE_URL:ATLAS_AERIAL_PLATE_URLS[id];
}

export interface FreeSurfAtlasPreviewHandle{
 readonly canvas?:HTMLCanvasElement;
 setDestination(id:FreeSurfPreviewId):void;
 dispose():void;
}

type ActivePreview={kind:FreeSurfPreviewKind;root:THREE.Object3D;update:(seconds:number)=>void;dispose:()=>void;ready?:()=>boolean;error?:()=>string};

const POOL_IMAGE_ASPECT=1;
const poolWaveFragmentShader=`
 uniform float previewTime;
 varying vec2 vUv;
 float poolNoise(vec2 p){
   vec2 cell=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
   vec4 h=fract(sin(vec4(dot(cell,vec2(127.1,311.7)),dot(cell+vec2(1,0),vec2(127.1,311.7)),dot(cell+vec2(0,1),vec2(127.1,311.7)),dot(cell+vec2(1,1),vec2(127.1,311.7))))*43758.5453);
   return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
 }
 void main(){
   // The generator track borders the top of this satellite plate. Work in
   // lagoon coordinates so the moving crest and wash never cross the decks.
   vec2 atlasPoint=vec2(vUv.x,1.0-vUv.y);
   vec2 p=(atlasPoint-vec2(.082,.410))/vec2(.846,.166);
   float interior=smoothstep(.025,.05,p.x)*(1.0-smoothstep(.95,.975,p.x))*smoothstep(.045,.09,p.y)*(1.0-smoothstep(.89,.96,p.y));

   // One foil pass travels down the long rail. Across the pool the crest
   // trails the foil diagonally, rather than running parallel to the rail.
   // Clear the lagoon before reversing for the return pass.
   float pass=floor(previewTime/12.0);
   float passTime=mod(previewTime,12.0);
   float x=mix(p.x,1.0-p.x,mod(pass,2.0));
   float head=-.08+1.44*min(passTime/10.0,1.0);
   float crestX=head-.21*p.y-.025*sin(p.y*3.141593);
   float d=x-crestX;
   float aa=max(fwidth(d),.001);
   float breaking=smoothstep(.28,.73,p.y);
   float grain=poolNoise(vec2(x*175.0-previewTime*.7,p.y*35.0));
   float detail=poolNoise(vec2(x*360.0+previewTime*.35,p.y*72.0));

   // Clean green face leads the crest; a widening, broken whitewater fan
   // follows on the shallow-bank side. Its trail dissipates behind the pass.
   float face=exp(-pow((d-.015)/.014,2.0));
   float trough=exp(-pow((d-.039)/.012,2.0));
   float crestWidth=mix(.0018,.0055,breaking)+aa*.55;
   float crest=exp(-pow(d/crestWidth,2.0));
   float behind=1.0-smoothstep(-aa,aa,d);
   float trail=exp(min(d,0.0)/mix(.024,.115,breaking))*behind;
   float churn=smoothstep(.22,.74,grain*.68+detail*.32);
   float foam=breaking*trail*(.22+.78*churn);
   float lip=crest*mix(.30,.92,breaking)*(.72+.28*detail);
   float fade=1.0-smoothstep(10.0,11.5,passTime);
   float faceAlpha=face*.48,troughAlpha=trough*.19;
   float foamAlpha=clamp(foam*.82+lip*.8,0.0,.92);
   float alpha=(faceAlpha+troughAlpha+foamAlpha)*interior*fade;
   if(alpha<.008)discard;
   vec3 water=(vec3(.06,.58,.54)*faceAlpha+vec3(.025,.19,.20)*troughAlpha)/max(faceAlpha+troughAlpha,.001);
   vec3 color=mix(water,vec3(.91,.98,.92),foamAlpha/max(faceAlpha+troughAlpha+foamAlpha,.001));
   gl_FragColor=vec4(color,min(.94,alpha));
 }
`;

function isAtlasBreak(id:FreeSurfPreviewId):id is Exclude<BreakId,'snapper'>{
 return id!=='snapper'&&id!=='wave-pool';
}

function makeWavePoolPreview():ActivePreview{
 const root=new THREE.Group();root.name='Wave Pool animated atlas preview';
 const geometry=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);geometry.scale(POOL_IMAGE_ASPECT,1,1);
 const imageMaterial=new THREE.MeshBasicMaterial({color:0x173b4b,side:THREE.DoubleSide,toneMapped:false});
 const image=new THREE.Mesh(geometry,imageMaterial);image.name='Wave Pool aerial plate';image.position.y=-.002;image.renderOrder=1;root.add(image);
 const time={value:0};
 const waveMaterial=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,
  uniforms:{previewTime:time},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:poolWaveFragmentShader,
 });
 const waves=new THREE.Mesh(geometry,waveMaterial);waves.name='Wave Pool animated swell lines';waves.position.y=.004;waves.renderOrder=2;root.add(waves);
 let texture:THREE.CanvasTexture|undefined,disposed=false,ready=false,error='';
 // Decode the satellite plate into a CanvasTexture, retaining the same
 // reliable image upload path as the original menu preview.
 const plateCanvas=document.createElement('canvas');plateCanvas.width=1254;plateCanvas.height=1254;
 const plateImage=new Image();plateImage.decoding='async';
 plateImage.onload=()=>{
  if(disposed)return;
  const context=plateCanvas.getContext('2d');
  if(!context){error='Wave Pool plate unavailable';return;}
  context.clearRect(0,0,plateCanvas.width,plateCanvas.height);context.drawImage(plateImage,0,0,plateCanvas.width,plateCanvas.height);
  texture=new THREE.CanvasTexture(plateCanvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=THREE.ClampToEdgeWrapping;texture.wrapT=THREE.ClampToEdgeWrapping;texture.anisotropy=4;imageMaterial.map=texture;imageMaterial.color.set(0xffffff);imageMaterial.needsUpdate=true;ready=true;error='';
 };
 plateImage.onerror=()=>{if(!disposed){imageMaterial.color.set(0x173b4b);error='Wave Pool plate unavailable';}};
 try{plateImage.src=WAVE_POOL_PLATE_URL;}catch{error='Wave Pool plate unavailable';}
 return {kind:'wave-pool',root,update(seconds){time.value=seconds;},ready:()=>ready,error:()=>error,dispose(){if(disposed)return;disposed=true;plateImage.onload=null;plateImage.onerror=null;plateImage.src='';root.remove(image,waves);geometry.dispose();imageMaterial.dispose();waveMaterial.dispose();texture?.dispose();}};
}

function makePreview(id:FreeSurfPreviewId):ActivePreview{
 if(id==='wave-pool')return makeWavePoolPreview();
 if(id==='snapper'){
  const candidate=createAtlasSnapperAerialCandidate();candidate.setWavesVisible(true);return {kind:'snapper-candidate',root:candidate.root,update:candidate.update,ready:()=>candidate.ready,error:()=>candidate.loadError,dispose:candidate.dispose};
 }
 const plate=createAtlasAerialPlate(id);plate.setWavesVisible(true);return {kind:'atlas',root:plate.root,update:plate.update,ready:()=>plate.ready,error:()=>plate.loadError,dispose:plate.dispose};
}

/** `fit`: stretch the square plate across the glass (the PVM), or cover a screen, cropping its edges (a
 * full-screen background, drawn at no more than 1x for weak machines). */
export function mountFreeSurfAtlasPreview(host:HTMLElement,initial:FreeSurfPreviewId,options:{fit?:'stretch'|'cover'}={}):FreeSurfAtlasPreviewHandle{
 const cover=options.fit==='cover';
 const viewport=host.querySelector<HTMLElement>('.map-preview-screen')??host;
 const canvas=document.createElement('canvas');canvas.className='map-preview-canvas';canvas.setAttribute('aria-label','Animated aerial atlas preview with swell lines');canvas.dataset.swellLines='on';host.dataset.previewLocation=initial;host.dataset.previewSwell='enabled';host.dataset.previewReady='loading';viewport.append(canvas);
 let renderer:THREE.WebGLRenderer;
 try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
 }catch{
  canvas.remove();host.dataset.previewRenderer='fallback';host.dataset.previewReady='fallback';return {setDestination(){},dispose(){delete host.dataset.previewRenderer;delete host.dataset.previewReady;}};
 }
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,cover?1:1.25));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0x071a2a,1);
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,20);
 let selected=initial,active:ActivePreview|undefined,disposed=false,hidden=document.hidden,elapsed=0,frames=0,raf=0,last=performance.now();
 const isPlayerSelectOpen=()=>Boolean(document.querySelector('dialog.player-select[open]'));
 const fitCamera=()=>{
  const width=Math.max(1,viewport.clientWidth||390),height=Math.max(1,viewport.clientHeight||366);
  // The user wants the whole square atlas stretched across the CRT glass.
  // Project exactly the plate bounds; both the photograph and swell overlay
  // receive the same stretch, so no side bars or cropped reef sections remain.
  renderer.setSize(width,height,false);
  camera.position.set(0,3,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0);
  if(cover){const a=width/height;Object.assign(camera,a>=1?{left:-1,right:1,top:1/a,bottom:-1/a}:{left:-a,right:a,top:1,bottom:-1});camera.updateProjectionMatrix();}
  host.dataset.previewFit=cover?'cover':'stretch';
 };

 const unload=()=>{if(!active)return;scene.remove(active.root);active.dispose();active=undefined;canvas.hidden=true;host.dataset.previewRenderer='paused';host.dataset.previewReady='paused';};
 const load=()=>{if(disposed||hidden||isPlayerSelectOpen()||active)return;active=makePreview(selected);scene.add(active.root);canvas.hidden=true;host.dataset.previewRenderer='loading';host.dataset.previewKind=active.kind;host.dataset.previewReady=active.ready?.()?'ready':'loading';fitCamera();};
 const resize=()=>{if(!disposed&&active)fitCamera();};
 const visibility=()=>{hidden=document.hidden;if(hidden||isPlayerSelectOpen())unload();else load();};
 const selectionObserver=typeof MutationObserver==='function'?new MutationObserver(visibility):undefined;
 selectionObserver?.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 const frame=(now:number)=>{if(disposed)return;raf=requestAnimationFrame(frame);if(hidden||!active){last=now;return;}const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;elapsed+=dt;frames++;active.update(elapsed);renderer.render(scene,camera);const ready=active.ready?.()??true,error=active.error?.()??'';if(ready){canvas.hidden=false;host.dataset.previewRenderer='atlas-animated';}else if(error){canvas.hidden=true;host.dataset.previewRenderer='fallback';}host.dataset.previewElapsed=elapsed.toFixed(2);host.dataset.previewFrames=String(frames);host.dataset.previewReady=ready?'ready':error?'error':'loading';if(error)host.dataset.previewError=error;else delete host.dataset.previewError;};
 const dispose=()=>{if(disposed)return;disposed=true;cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('resize',resize);window.removeEventListener('pagehide',onPageHide);selectionObserver?.disconnect();unload();renderer.dispose();canvas.remove();delete host.dataset.previewRenderer;delete host.dataset.previewKind;delete host.dataset.previewReady;delete host.dataset.previewError;};
 const onPageHide=()=>dispose();
 document.addEventListener('visibilitychange',visibility);window.addEventListener('resize',resize);window.addEventListener('pagehide',onPageHide,{once:true});load();raf=requestAnimationFrame(frame);
 return {canvas,setDestination(id){if(disposed||id===selected)return;selected=id;host.dataset.previewLocation=id;host.dataset.previewReady=hidden?'paused':'loading';if(active){unload();load();}},dispose};
}
