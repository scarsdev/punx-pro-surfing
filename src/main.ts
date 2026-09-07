/// <reference types="vite/client" />
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createSky, createWater,createLightingUniforms,setSkyLighting,lightingPresets,type LightingPreset } from './water';
import { defaults, barrelDimensions, sampleTravellingWave, travellingFoam, waveLifecycle, oceanSwell, peelPosition, smooth, type WaveSettings } from './wave';
import './style.css';
import {createWhitewater} from './whitewater';
import {createCrestSpray,createBarrelSpit} from './crest-spray';
import {windVector,type WindPreset} from './wind';
import {FrameProfiler} from './frame-profiler';
import {createSoftParticles} from './soft-particles';

document.querySelector('#app')!.innerHTML=`<div id="viewport"></div><header><small>SURF RESEARCH / 001</small><h1>Breakwater</h1><p>Wave laboratory · shape before spectacle</p></header><aside><div class="badge">PROCEDURAL PROTOTYPE</div><h2>A peeling right</h2><p class="muted">Tune the face and throwing lip. The orange figure is a 1.8 m scale reference, not a simulated surfer.</p><div id="sliders"></div><label>Surface<select id="surface"><option value="water">Water</option><option value="clay">Plain shading</option><option value="wire">Wireframe</option></select></label><label>Camera<select id="camera"><option value="overview">Overview</option><option value="beach">Beach</option><option value="section">Along the barrel</option><option value="above">Above</option></select></label><label>Playback<select id="rate"><option value="1">Normal</option><option value="0.25">Quarter speed</option></select></label><div class="buttons"><button id="pause">Pause</button><button id="reset">Reset</button></div><details><summary>What this model does</summary><p>Art-directed cross-sections form the face, lip and back of the wave. A breaking region travels along the crest and collapses behind it. This is not fluid simulation. Spray and foam are illustrative. Sky and reflections are procedural, not photographic.</p></details></aside><footer><div>Drag to orbit · scroll to zoom</div><div id="status" role="status"></div><div>Space: pause · R: reset</div></footer>`;
const settings:WaveSettings={...defaults};
const profiler=new FrameProfiler();
const insideOption=document.createElement('option');insideOption.value='inside';insideOption.textContent='Inside barrel';document.getElementById('camera')!.append(insideOption);
let time=0, paused=false, rate=1;
const waveType=document.createElement('label');
waveType.innerHTML='Wave type<select id="wave-type"><option value="0">Beach</option><option value="0.4">Point</option><option value="0.75" selected>Hollow reef</option></select><small id="barrel-size"></small>';
document.getElementById('sliders')!.before(waveType);
waveType.querySelector('select')!.addEventListener('change',e=>{settings.hollow=Number((e.target as HTMLSelectElement).value);updateWave();});
document.querySelector('h2')!.textContent='Swell → shore';
document.querySelector('.muted')!.textContent='The entire swell moves toward shore, builds, then peels. The orange 1.8 m marker is fixed unless the barrel test is enabled; it is not a simulated surfer.';
document.querySelector('details p')!.textContent='A travelling swell steepens through a fixed build zone, then peels along its crest. Whitewater continues shoreward at near face height. Art-directed geometry, not fluid simulation. Sky and reflections remain procedural.';
const timeline=document.createElement('label');
timeline.innerHTML='<span>Wave timeline<output id="stage">Offshore swell</output></span><input id="timeline" aria-label="Wave timeline" type="range" min="0" max="60" step="0.1" value="0">';
document.querySelector('.buttons')!.before(timeline);
timeline.querySelector('input')!.addEventListener('input',e=>{time=Number((e.target as HTMLInputElement).value);if(!paused)togglePause();updateWave();});
const controlsSpec:[keyof WaveSettings,string,number,number,number,string][]=[['waveSpeed','Wave travel speed',9,45,1,'km/h'],['height','Face height',2,6,0.1,'m'],['incomingSteepness','Incoming wall steepness',0.25,1,0.01,''],['steepness','Barrel face steepness',0.25,1,0.01,''],['throw','Base lip projection',1,4,0.1,'m'],['thickness','Lip thickness',0.15,0.7,0.05,'m'],['speed','Peel speed',0.5,3,0.1,'m/s']];
for(const [key,name,min,max,step,unit] of controlsSpec){
  const label=document.createElement('label');
  label.innerHTML=`<span>${name}<output id="${key}-value">${settings[key]} ${unit}</output></span><input aria-label="${name}" id="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${settings[key]}">`;
  label.querySelector('input')!.addEventListener('input',e=>{settings[key]=Number((e.target as HTMLInputElement).value);if(key==='waveSpeed')time=0;document.getElementById(`${key}-value`)!.textContent=`${settings[key]} ${unit}`;updateWave();});
  if(key==='waveSpeed'){
   const hint=document.createElement('small');hint.textContent='Toward shore · changing speed restarts the swell. Peel speed stays separate.';label.append(hint);
  }
  if(key==='incomingSteepness'){
   const hint=document.createElement('small');hint.textContent='Low: broad, sloping face · High: steep incoming wall.';label.append(hint);
  }
  document.getElementById('sliders')!.append(label);
}
const scene=new THREE.Scene();
let handedness=1;
let windPreset:WindPreset='calm';
const waveWorld=new THREE.Group();scene.add(waveWorld);
const handednessControl=document.createElement('label');
handednessControl.innerHTML='Wave direction<select id="handedness"><option value="1">Left hander · original</option><option value="-1">Right hander · mirrored</option></select>';
waveType.after(handednessControl);
handednessControl.querySelector('select')!.addEventListener('change',e=>{
 const next=Number((e.target as HTMLSelectElement).value);
 if(next===handedness)return;
 waveWorld.scale.x=next;
 camera.position.x*=-1;orbit.target.x*=-1;
 handedness=next;orbit.update();
 updateWave();
});
const windControl=document.createElement('label');
windControl.innerHTML='Wind<select id="wind"><option value="calm">Calm</option><option value="onshore">10 kn · Onshore</option><option value="offshore">10 kn · Offshore</option><option value="cross-left">10 kn · Cross-shore ←</option><option value="cross-right">10 kn · Cross-shore →</option></select><small>Arrows viewed from shore looking out. Affects spray and mist; does not change wave travel speed.</small>';
handednessControl.after(windControl);
windControl.querySelector('select')!.addEventListener('change',e=>{
 windPreset=(e.target as HTMLSelectElement).value as WindPreset;updateWave();
});
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1;
document.querySelector('#viewport')!.append(renderer.domElement);
renderer.domElement.setAttribute('aria-label','Interactive three-dimensional peeling wave');
const camera=new THREE.PerspectiveCamera(44,innerWidth/innerHeight,0.1,2000);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.maxDistance=180;orbit.minDistance=2;orbit.maxPolarAngle=Math.PI*0.51;
orbit.screenSpacePanning=true;
const navigation=document.createElement('label');
navigation.innerHTML='Viewing mode<select id="navigation"><option value="orbit">Orbit</option><option value="pan">Pan</option></select>';
document.getElementById('camera')!.parentElement!.after(navigation);
navigation.querySelector('select')!.addEventListener('change',e=>{
 const pan=(e.target as HTMLSelectElement).value==='pan';
 orbit.mouseButtons.LEFT=pan?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;
 orbit.touches.ONE=pan?THREE.TOUCH.PAN:THREE.TOUCH.ROTATE;
 renderer.domElement.style.cursor=pan?'move':'grab';
 document.querySelector('footer div')!.textContent=pan?'Drag to pan · scroll to zoom':'Drag to orbit · right-drag to pan · scroll to zoom';
});
document.querySelector('footer div')!.textContent='Drag to orbit · right-drag to pan · scroll to zoom';
const lighting=createLightingUniforms();setSkyLighting(lighting,'midday');
const sky=createSky(lighting);scene.add(sky);
const sun=new THREE.Vector3(-.6,.65,.4).normalize();
scene.environmentIntensity=1;
const fill=new THREE.HemisphereLight(0xc1eaff,0x29777a,1.2);scene.add(fill);
const light=new THREE.DirectionalLight(0xfff1d4,2.4);light.position.copy(sun).multiplyScalar(100);scene.add(light);
const {material:water,clock:waterTime,surfaceStyle,lipState}=createWater(lighting);
const styleControl=document.createElement('label');
styleControl.innerHTML='Water art direction<select id="water-art"><option value="1">Flowing froth · experiment</option><option value="0">Original · comparison</option></select><small>Surface treatment only · wave motion unchanged.</small>';
document.getElementById('surface')!.parentElement!.before(styleControl);
const transmissionControl=document.createElement('label');
transmissionControl.innerHTML='<span><input id="lip-transmission" type="checkbox" checked> Translucent lip · experiment</span><small>Refracts opaque objects behind the sheet · adds a render pass.</small>';
styleControl.after(transmissionControl);
function updateTransmission(){
 const enabled=surfaceStyle.value>0&&(document.getElementById('lip-transmission') as HTMLInputElement).checked;
 water.transmission=enabled?.65:0;water.needsUpdate=true;
}
styleControl.querySelector('select')!.addEventListener('change',e=>{surfaceStyle.value=Number((e.target as HTMLSelectElement).value);updateTransmission();updateWave();});
document.getElementById('lip-transmission')!.addEventListener('change',updateTransmission);
updateTransmission();
const clay=new THREE.MeshStandardMaterial({color:0xb6ccc5,roughness:0.9,side:THREE.DoubleSide});
const wire=new THREE.MeshBasicMaterial({color:0x174d55,wireframe:true,side:THREE.DoubleSide});
const nx=400,nu=280;
// Dense around the rideable pocket; coarser far along the uninterrupted crest.
function crestX(i:number){const t=i/nx;return t<.15?-600+536*t/.15:t<.85?-64+160*(t-.15)/.7:96+504*(t-.85)/.15;}
const geometry=new THREE.BufferGeometry();
const positions=new Float32Array((nx+1)*(nu+1)*3);geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
const foamWeights=new Float32Array((nx+1)*(nu+1));geometry.setAttribute('foamWeight',new THREE.BufferAttribute(foamWeights,1).setUsage(THREE.DynamicDrawUsage));
const surfaceFlow=new Float32Array((nx+1)*(nu+1)*3);
for(let i=0;i<=nx;i++)for(let j=0;j<=nu;j++){const k=(i*(nu+1)+j)*3;surfaceFlow[k]=crestX(i);surfaceFlow[k+1]=j/nu;surfaceFlow[k+2]=1;}
geometry.setAttribute('surfaceFlow',new THREE.BufferAttribute(surfaceFlow,3));
const indices:number[]=[];
for(let i=0;i<nx;i++)for(let j=0;j<nu;j++){const a=i*(nu+1)+j,b=a+nu+1;indices.push(a,b,a+1,b,b+1,a+1);}
geometry.setIndex(indices);
const wave=new THREE.Mesh<THREE.BufferGeometry,THREE.Material>(geometry,water);wave.frustumCulled=false;scene.add(wave);
const oceanGeometry=new THREE.PlaneGeometry(1800,1800,180,180);oceanGeometry.rotateX(-Math.PI/2);
// Keep the ocean opaque so it is present in the wave's refraction buffer.
const oceanWater=createWater(lighting);
const ocean=new THREE.Mesh(oceanGeometry,oceanWater.material);ocean.position.y=-0.23;scene.add(ocean);
ocean.geometry.setAttribute('foamWeight',new THREE.BufferAttribute(new Float32Array(oceanGeometry.attributes.position.count),1));
ocean.geometry.setAttribute('surfaceFlow',new THREE.BufferAttribute(new Float32Array(oceanGeometry.attributes.position.count*3),3));
const foamCount=1500;const foamPositions=new Float32Array(foamCount*3);const foamGeometry=new THREE.BufferGeometry();foamGeometry.setAttribute('position',new THREE.BufferAttribute(foamPositions,3));
const foamMaterial=new THREE.PointsMaterial({color:0xe1f6ed,size:0.12,transparent:true,opacity:0.65,depthWrite:false});
foamMaterial.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(length(gl_PointCoord-vec2(.5))>.5)discard;');};
foamMaterial.customProgramCacheKey=()=> 'round-lip-droplets-v1';
const foam=new THREE.Points(foamGeometry,foamMaterial);foam.frustumCulled=false;scene.add(foam);
const impactWhitewater=createWhitewater();scene.add(impactWhitewater.mesh);
const crestSpray=createCrestSpray();scene.add(crestSpray.mesh);
const barrelSpit=createBarrelSpit();scene.add(barrelSpit.mesh);
const softParticles=createSoftParticles(renderer,scene,camera,[sky,foam,impactWhitewater.mesh,crestSpray.mesh,barrelSpit.mesh]);
for(const material of [impactWhitewater.mesh.material,crestSpray.mesh.material,barrelSpit.mesh.material])softParticles.attach(material);
const diagnostics=document.createElement('details');
diagnostics.innerHTML='<summary>Render diagnostics</summary><label><input id="soft-particles" type="checkbox" checked> Soft foam intersections</label><pre id="frame-profile">Collecting timings…</pre><small>CPU timings, not GPU time. Soft blending adds one depth pass. Recent 120 samples.</small>';
document.querySelector('aside')!.append(diagnostics);
document.getElementById('soft-particles')!.addEventListener('change',e=>{softParticles.enabled=(e.target as HTMLInputElement).checked;});
renderer.info.autoReset=false;
// Mirror the complete local water world, never just the surface geometry.
waveWorld.add(wave,ocean,foam,impactWhitewater.mesh,crestSpray.mesh,barrelSpit.mesh);
let environment:THREE.WebGLRenderTarget|undefined;
function applyLighting(name:LightingPreset){
 setSkyLighting(lighting,name);const p=lightingPresets[name];
 light.position.copy(lighting.skySun.value).multiplyScalar(100);light.color.setHex(p.key);light.intensity=p.intensity;
 fill.color.setHex(p.fill);renderer.toneMappingExposure=p.exposure;
 foamMaterial.color.setHex(p.key);
 impactWhitewater.mesh.material.uniforms.foamTint.value.setHex(p.key);
 crestSpray.mesh.material.uniforms.tint.value.setHex(p.key);
 barrelSpit.mesh.material.uniforms.tint.value.setHex(p.key);
 // Bake the sky only, never the wave itself. Release the previous target.
 const skyScene=new THREE.Scene();const bakeSky=sky.clone();skyScene.add(bakeSky);
 const generator=new THREE.PMREMGenerator(renderer);const next=generator.fromScene(skyScene,.02);
 scene.environment=next.texture;environment?.dispose();environment=next;generator.dispose();
}
const lightingControl=document.createElement('label');
lightingControl.innerHTML='Lighting<select id="lighting"><option value="morning">Morning</option><option value="midday" selected>Midday</option><option value="afternoon">Afternoon Glow</option></select>';
document.getElementById('surface')!.parentElement!.before(lightingControl);
lightingControl.querySelector('select')!.addEventListener('change',e=>applyLighting((e.target as HTMLSelectElement).value as LightingPreset));
applyLighting('midday');
// Neutral scale mannequin: intentionally not a character or physics implementation.
const marker=new THREE.Group();const orange=new THREE.MeshStandardMaterial({color:0xe58342,roughness:0.65});
const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.19,0.73,4,8),orange);body.position.y=1.1;marker.add(body);
const head=new THREE.Mesh(new THREE.SphereGeometry(0.13,12,8),orange);head.position.y=1.67;marker.add(head);
for(const x of [-0.15,0.15]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(0.07,0.52,4,8),orange);leg.position.set(x,0.39,0);marker.add(leg);}
const board=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),new THREE.MeshStandardMaterial({color:0xffeee0}));board.scale.set(0.28,0.055,0.95);marker.add(board);scene.add(marker);
waveWorld.add(marker);
const markerControl=document.createElement('label');
markerControl.innerHTML='<span><input id="barrel-marker" type="checkbox"> Move scale figure inside barrel</span><small>Visual transmission test only · not surfing physics.</small>';
transmissionControl.after(markerControl);
document.getElementById('barrel-marker')!.addEventListener('change',()=>updateWave());
(document.getElementById('camera') as HTMLSelectElement).add(new Option('Across lip · transmission test','transmission'));
function updateWave(){
 const updateStart=performance.now();
 const wind=windVector(windPreset,handedness);
 barrelSpit.update(time,settings,innerHeight*renderer.getPixelRatio(),wind);
 barrelSpit.mesh.visible=barrelSpit.mesh.visible&&(document.getElementById('surface') as HTMLSelectElement).value==='water';
 crestSpray.update(time,settings,innerHeight*renderer.getPixelRatio(),wind);
 crestSpray.mesh.visible=(document.getElementById('surface') as HTMLSelectElement).value==='water';
 impactWhitewater.update(time,settings,innerHeight*renderer.getPixelRatio(),wind,surfaceStyle.value);
 impactWhitewater.mesh.visible=impactWhitewater.mesh.visible&&(document.getElementById('surface') as HTMLSelectElement).value==='water';
 profiler.record('Particles',performance.now()-updateStart);
 const state=waveLifecycle(time,settings);
 lipState.value.set(peelPosition(state.peelTime,settings),smooth(.96,1,state.breaking));
 const barrel=barrelDimensions(settings);
 document.getElementById('barrel-size')!.textContent=`Hollow length ${barrel.depth.toFixed(1)} m · throw ${barrel.projection.toFixed(1)} m`;
 (document.getElementById('wave-type') as HTMLSelectElement).value=String(settings.hollow);
 const sea= oceanGeometry.attributes.position;
 const oceanStart=performance.now();
 for(let i=0;i<sea.count;i++)sea.setY(i,oceanSwell(sea.getX(i),sea.getZ(i),time)*.5);
 sea.needsUpdate=true;oceanGeometry.computeVertexNormals();
 profiler.record('Ocean + normals',performance.now()-oceanStart);
 const shapeStart=performance.now();
 let k=0;for(let i=0;i<=nx;i++)for(let j=0;j<=nu;j++){const x=crestX(i),u=j/nu;const p=sampleTravellingWave(x,u,time,settings);foamWeights[i*(nu+1)+j]=travellingFoam(x,u,time,settings);positions[k++]=p[0];positions[k++]=p[1];positions[k++]=p[2];}
 geometry.attributes.foamWeight.needsUpdate=true;
 profiler.record('Wave shape',performance.now()-shapeStart);
 const normalStart=performance.now();
 geometry.attributes.position.needsUpdate=true;geometry.computeVertexNormals();
 profiler.record('Wave normals',performance.now()-normalStart);
 for(let i=0;i<foamCount;i++){
   const x=-30+60*i/foamCount;const d=peelPosition(state.peelTime,settings)-x;
   const active=state.breaking*smooth(-1,4,d)*(1-smooth(20,27,d));
   const p=sampleTravellingWave(x,3/7,time,settings);
   const seed=Math.sin(i*127.1)*43758.5453;const f=seed-Math.floor(seed);
   foamPositions[i*3]=x+Math.sin(i*7.3)*0.16;
   foamPositions[i*3+1]=active>0.05?Math.max(0.04,p[1]-(1-f)*active*settings.height+Math.sin(time*2+i)*0.09):-2;
   foamPositions[i*3+2]=p[2]+f*active*1.4;
 }
 foamGeometry.attributes.position.needsUpdate=true;
 marker.position.set(10,oceanSwell(10,18,time)*.5+.06,18);
 if((document.getElementById('barrel-marker') as HTMLInputElement).checked){
  const x=peelPosition(state.peelTime,settings)+1;
  const floor=sampleTravellingWave(x,.19,time,settings),tip=sampleTravellingWave(x,3/7,time,settings);
  marker.position.set(x,floor[1]+.06,(floor[2]+tip[2])*.5);
 }
 (document.getElementById('timeline') as HTMLInputElement).value=String(time);
 document.getElementById('stage')!.textContent=state.stage;
 waterTime.value=time;
 oceanWater.clock.value=time;
 water.thickness=settings.thickness;
 profiler.record('Update total',performance.now()-updateStart);
}
function setCamera(name:string){
 const state=waveLifecycle(time,settings),pocket=peelPosition(state.peelTime,settings);
 const presets:Record<string,number[]>={overview:[70,25,72,0,1,0],beach:[7,4,84,0,1,-12],section:[45,4,12,-8,2,4],above:[5,108,9,0,0,0]};
 const barrel=barrelDimensions(settings);
 presets.section=[pocket+9,settings.height*.6,state.z+barrel.projection+4,pocket-barrel.depth*.5,settings.height*.48,state.z+barrel.projection*.45];
 presets.inside=[pocket-4-barrel.depth*.4,settings.height*.46,state.z+barrel.projection*.25,pocket+12,settings.height*.44,state.z+barrel.projection*1.35];
 presets.transmission=[pocket+1,settings.height*1.3,state.z+barrel.projection+6,pocket+1,settings.height*.4,state.z+barrel.projection*.3];
 const p=presets[name];camera.position.set(p[0]*handedness,p[1],p[2]);orbit.target.set(p[3]*handedness,p[4],p[5]);orbit.update();
}
document.getElementById('camera')!.addEventListener('change',e=>setCamera((e.target as HTMLSelectElement).value));
document.getElementById('surface')!.addEventListener('change',e=>{const mode=(e.target as HTMLSelectElement).value;wave.material=mode==='water'?water:mode==='clay'?clay:wire;foam.visible=mode==='water';updateWave();});
document.getElementById('rate')!.addEventListener('change',e=>{rate=Number((e.target as HTMLSelectElement).value);});
function togglePause(){paused=!paused;document.getElementById('pause')!.textContent=paused?'Resume':'Pause';}
function reset(){time=0;Object.assign(settings,defaults);for(const [key,,, , ,unit] of controlsSpec){(document.getElementById(key) as HTMLInputElement).value=String(settings[key]);document.getElementById(`${key}-value`)!.textContent=`${settings[key]} ${unit}`;}updateWave();}
document.getElementById('pause')!.addEventListener('click',togglePause);document.getElementById('reset')!.addEventListener('click',reset);
window.addEventListener('keydown',e=>{if((e.target as HTMLElement).matches('input,select,button'))return;if(e.code==='Space'){e.preventDefault();togglePause();}if(e.code==='KeyR')reset();});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
setCamera('overview');updateWave();
let last=performance.now(),lastGeometry=0;
let profileStamp=0,raf=0;
const statusElement=document.getElementById('status')!,profileElement=document.getElementById('frame-profile')!;
function frame(now:number){
 raf=requestAnimationFrame(frame);profiler.record('Frame interval',now-last);
 const dt=Math.min((now-last)/1000,0.05);last=now;
 if(!paused){time=Math.min(60,time+dt*rate);if(time>=60)togglePause();if(now-lastGeometry>33){updateWave();lastGeometry=now;}}
 orbit.update();renderer.info.reset();
 const depthStart=performance.now();softParticles.renderDepth();profiler.record('Depth submit',performance.now()-depthStart);
 const renderStart=performance.now();renderer.render(scene,camera);profiler.record('Color submit',performance.now()-renderStart);
 statusElement.textContent=`${paused?'Paused':'Running'} · ${time.toFixed(1)} s · shoreward ${waveLifecycle(time,settings).z.toFixed(1)} m`;
 if(now-profileStamp>500&&diagnostics.open){
  profileStamp=now;
  profileElement.textContent=['Frame interval','Update total','Particles','Ocean + normals','Wave shape','Wave normals','Depth submit','Color submit'].map(name=>{const s=profiler.summary(name);return `${name}: ${s.mean.toFixed(1)} ms / p95 ${s.p95.toFixed(1)}`;}).join('\n')+`\nDraw calls: ${renderer.info.render.calls}\nTriangles: ${renderer.info.render.triangles.toLocaleString()}\nGeometries: ${renderer.info.memory.geometries} · textures: ${renderer.info.memory.textures}\nDPR: ${renderer.getPixelRatio()} · ${paused?'paused':'running'}`;
 }
}
raf=requestAnimationFrame(frame);
if(import.meta.hot)import.meta.hot.dispose(()=>{cancelAnimationFrame(raf);softParticles.dispose();orbit.dispose();renderer.dispose();});
