import {createAtlasCRT} from './atlas-crt';
import {createAtlasSwell} from './atlas-swell';
import {createAtlasPresentation,refineAtlasWater} from './atlas-presentation';
import {SWELL_STUDIES,swellCycle,swellInitialTime} from './atlas-swell-profile';
import {snapperMapToWorld,SNAPPER_MAP_ANGLE,snapperMapScale} from './snapper-map';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createBreakEnvironment} from './break-environment';
import {createLightingUniforms,createSky,createWater,setSkyLighting} from './water';
import {reefLine,coastalShoreOffset,snapperLayout,teahupooVillage} from './reef-topography';
import {BREAK_GEOGRAPHY} from './break-geography';
import {BREAK_IDS,BREAK_NAMES,BREAK_CONFIG,createBreakProfile,isBreakId,type BreakId} from './break-profile';
import {DEFAULT_ENTRY_ZONE,entryZones,type EntryZoneId} from './surf-entry-zones';
import {createAtlasSnapperAerialCandidate,SNAPPER_AERIAL_CANDIDATE_QUERY,snapperAerialCycle} from './atlas-snapper-aerial';
import {ATLAS_AERIAL_WAVE_NOTES,atlasAerialIsStatic,createAtlasAerialPlate} from './atlas-aerial';

document.body.style.cssText='margin:0;overflow:hidden;background:#102b33;color:#e5eee8;font:14px system-ui';
document.querySelector('#app')!.innerHTML=`<div id="view"></div><button id="panel-toggle" style="position:absolute;right:24px;top:24px;z-index:2">Hide panel</button><div id="atlas-panel" style="position:absolute;top:24px;left:24px;background:#0b2635e8;padding:20px 24px;border-radius:12px;max-width:340px;max-height:calc(100vh - 130px);overflow:auto;border:1px solid #709e9955"><div style="font-size:10px;letter-spacing:.24em;color:#7ccec5">BREAKWATER / REEF ATLAS</div><h1 id="title" style="font-size:26px;margin:8px 0 16px"></h1><label>Location <select id="place">${BREAK_IDS.map(id=>`<option value="${id}">${BREAK_NAMES[id]}</option>`).join('')}</select></label><div style="display:flex;flex-wrap:wrap;gap:6px;margin:16px 0"><button id="aerial">Aerial</button><button id="plan">Reef plan</button><button id="lineup">Lineup boats</button><button id="creek">Creek & carpark</button><button id="takeoff">Snapper rocks</button><button id="groyne">Kirra Big Groyne</button><button id="dive">Dive</button><button id="relief">Seabed relief</button><button id="coast">Coast / islands</button></div><div style="border-top:1px solid #709e9944;padding-top:12px"><label style="display:flex;align-items:center;gap:9px"><input id="swell-toggle" type="checkbox"> Swell lines</label><div style="display:flex;align-items:center;gap:12px;margin-top:10px"><button id="swell-pause" disabled>Pause swell</button><small style="color:#a9c4c5"><span id="swell-source"></span></small></div><small style="display:block;color:#92b1b4;margin-top:8px"><span id="swell-sequence"></span></small><label style="display:flex;gap:10px;align-items:center;margin-top:10px;font-size:12px">Set phase <input id="swell-phase" aria-label="Set phase" type="range" min="0" max="100" step="1" style="flex:1;min-width:0" disabled></label></div><div style="border-top:1px solid #709e9944;margin-top:14px;padding-top:12px"><label style="display:flex;align-items:center;gap:9px"><input id="crt-toggle" type="checkbox"> CRT screen</label><label style="display:flex;gap:10px;align-items:center;margin-top:10px;font-size:12px">CRT strength <input id="crt-strength" aria-label="CRT strength" type="range" min="0" max="100" step="5" value="70" style="flex:1;min-width:0"><output id="crt-value" for="crt-strength" style="min-width:32px">70%</output></label></div><p id="note" style="line-height:1.5;color:#c2d5d4"></p><a href="/results/" style="display:block;color:#f5dfa8;margin:10px 0">Tour results ↗</a><a id="play" style="display:inline-block;color:#f5dfa8;margin:5px 0" href="/">Surf this break →</a></div><div id="atlas-stats" style="position:absolute;bottom:18px;left:24px;background:#0b2635dc;padding:12px 16px;border-radius:8px;color:#c3d7d7"><span id="stats"></span><br><small>Drag to orbit · scroll to zoom. Reference-informed reconstruction; detailed contours and placement are approximations.</small></div>`;
for(const el of Array.from(document.querySelectorAll<HTMLButtonElement|HTMLSelectElement>('button,select')))el.style.cssText+=';background:#29464d;color:#eff8f4;border:1px solid #688480;border-radius:5px;padding:8px;font:inherit;cursor:pointer';
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMappingExposure=1.08;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false;document.querySelector('#view')!.append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(44,innerWidth/innerHeight,.08,2500),orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.maxDistance=1200;
const crt=createAtlasCRT(renderer,scene,camera);renderer.info.autoReset=false;
const light=createLightingUniforms();setSkyLighting(light,'midday');const sky=createSky(light);sky.scale.setScalar(2);scene.add(sky);
const snapperAerialCandidateRequested=new URLSearchParams(location.search).get('snapperAerial')===SNAPPER_AERIAL_CANDIDATE_QUERY;
const snapperAerialCandidate=snapperAerialCandidateRequested?createAtlasSnapperAerialCandidate():undefined;
if(snapperAerialCandidate)scene.add(snapperAerialCandidate.root);
const aerialPlate=createAtlasAerialPlate();
scene.add(aerialPlate.root);
scene.add(new THREE.HemisphereLight(0xc3dce3,0x68614e,1.65));const sun=new THREE.DirectionalLight(0xfff4e5,2.1);sun.position.set(-240,450,-220);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.3;sun.shadow.bias=-.00015;sun.shadow.camera.near=1;sun.shadow.camera.far=1600;scene.add(sun,sun.target);
const reefCamera=new THREE.Vector3();
const env=createBreakEnvironment({atlas:true});scene.add(env.root);let presentation:ReturnType<typeof createAtlasPresentation>|undefined;
const water=createWater(light);water.surfaceStyle.value=3;refineAtlasWater(water.material);env.bind(water.reef);
const sea=new THREE.Mesh(new THREE.PlaneGeometry(10000,10000,1,1).rotateX(-Math.PI/2),water.material);sea.position.set(250,0,330);scene.add(sea);
sea.geometry.setAttribute('foamWeight',new THREE.Float32BufferAttribute(new Float32Array(4),1));sea.geometry.setAttribute('surfaceFlow',new THREE.Float32BufferAttribute(new Float32Array(12),3));
const crtToggle=document.getElementById('crt-toggle') as HTMLInputElement;
const crtStrength=document.getElementById('crt-strength') as HTMLInputElement;
const crtQuery=new URLSearchParams(location.search);
crtToggle.checked=crtQuery.get('crt')!=='0';
const requestedStrength=Number(crtQuery.get('crtStrength')??70);
crtStrength.value=String(Number.isFinite(requestedStrength)?THREE.MathUtils.clamp(requestedStrength,0,100):70);
function updateCRT(persist=false){
 crtStrength.disabled=!crtToggle.checked;
 document.getElementById('crt-value')!.textContent=`${crtStrength.value}%`;
 if(persist){const url=new URL(location.href);url.searchParams.set('crt',crtToggle.checked?'1':'0');url.searchParams.set('crtStrength',crtStrength.value);history.replaceState(null,'',url);}
}
updateCRT();
crtToggle.addEventListener('change',()=>updateCRT(true));crtStrength.addEventListener('input',()=>updateCRT(true));
const requested=new URLSearchParams(location.search).get('break');
const requestedView=new URLSearchParams(location.search).get('view');
const swellToggle=document.getElementById('swell-toggle') as HTMLInputElement,swellPause=document.getElementById('swell-pause') as HTMLButtonElement;
swellToggle.checked=new URLSearchParams(location.search).get('swell')==='1'||snapperAerialCandidateRequested;
const swellPhase=document.getElementById('swell-phase') as HTMLInputElement;
let swell:ReturnType<typeof createAtlasSwell>|undefined,swellPaused=false,swellTime=0;
function ensureSwell(){
 const candidateActive=!!snapperAerialCandidate&&snapperAerialCandidateRequested&&!entryMode&&id==='snapper'&&mode==='aerial';
 const staticAerial=atlasAerialIsStatic(id,mode,entryMode,candidateActive);
 if(!swell&&swellToggle.checked){swell=createAtlasSwell(id,BREAK_CONFIG[id].length);swell.root.scale.x=BREAK_CONFIG[id].hand;scene.add(swell.root);}
 if(swell)swell.root.visible=swellToggle.checked&&mode!=='dive'&&mode!=='relief'&&!staticAerial&&!candidateActive;
 aerialPlate.setWavesVisible(swellToggle.checked&&staticAerial);
 snapperAerialCandidate?.setWavesVisible(swellToggle.checked);
 swellPause.disabled=!swellToggle.checked;swellPhase.disabled=!swellToggle.checked;
}
let id:BreakId=isBreakId(requested)?requested:'cloudbreak',mode=requestedView&&['aerial','plan','lineup','creek','takeoff','groyne','dive','relief','coast'].includes(requestedView)?requestedView:'aerial',tick=0;
const entryMode=crtQuery.get('entry')==='1';
function atlasWaveCycle(){return snapperAerialCandidateRequested&&id==='snapper'&&mode==='aerial'?snapperAerialCycle():swellCycle(id);}
function updateSwellSourceLabel(staticAerial:boolean){
 const label=document.getElementById('swell-source');
 if(label)label.textContent=snapperAerialCandidateRequested&&id==='snapper'&&mode==='aerial'?'E swell · right':staticAerial&&id==='teahupoo'?'S groundswell · up':SWELL_STUDIES[id].source;
}
// Entry setup reuses this Atlas aerial scene, but keeps the selection surface
// focused on the actual break. The full Atlas controls remain unchanged for
// normal standalone visits.
if(entryMode){
 document.getElementById('atlas-panel')!.hidden=true;
 document.getElementById('panel-toggle')!.hidden=true;
 document.getElementById('atlas-stats')!.hidden=true;
}
const entrySeed=Number(crtQuery.get('seed')??1),entryLength=Number(crtQuery.get('rideLength')??BREAK_CONFIG[id].length),entryStart=Number(crtQuery.get('start')??0);
const entryProfile=()=>createBreakProfile(id,entrySeed,entryLength,entryStart);
let selectedEntryZoneId:EntryZoneId=DEFAULT_ENTRY_ZONE;
const entryLayer=document.createElement('div');entryLayer.id='atlas-entry-zones';entryLayer.hidden=!entryMode;entryLayer.style.cssText='position:absolute;inset:0;z-index:3;pointer-events:none';
const entryStyle=document.createElement('style');entryStyle.textContent=`@keyframes atlas-entry-pulse{0%,100%{box-shadow:0 0 0 0 #f5dfa866,0 0 0 1px #75e8daaa}50%{box-shadow:0 0 0 13px #f5dfa800,0 0 0 2px #f5dfaaff}}#atlas-entry-zones .atlas-entry-dot{position:absolute;pointer-events:auto;width:30px;height:30px;padding:0;border:2px solid #dffbf2;border-radius:50%;background:#0c7f87e8;color:#f5fff8;transform:translate(-50%,-50%);cursor:pointer;animation:atlas-entry-pulse 1.45s ease-in-out infinite;transition:background .16s,border-color .16s,transform .16s}#atlas-entry-zones .atlas-entry-dot:hover,#atlas-entry-zones .atlas-entry-dot:focus-visible{background:#f5dfa8;color:#17313a;border-color:#fff6d4;outline:3px solid #75e8da88;outline-offset:3px}#atlas-entry-zones .atlas-entry-dot[data-selected=true]{background:#f5dfa8;color:#17313a;border-color:#fff6d4;transform:translate(-50%,-50%) scale(1.18)}#atlas-entry-zones .atlas-entry-dot small{position:absolute;left:50%;top:34px;transform:translateX(-50%);white-space:nowrap;font:700 10px/1.1 system-ui;letter-spacing:.11em;text-shadow:0 1px 4px #06161d}`;document.head.append(entryStyle);
if(entryMode){
 const banner=document.createElement('div');banner.id='atlas-entry-banner';banner.style.cssText='position:absolute;left:50%;top:22px;transform:translateX(-50%);pointer-events:none;text-align:center;text-shadow:0 2px 8px #06161d';banner.innerHTML='<small style="display:block;letter-spacing:.22em;color:#75e8da;font-weight:800">BREAKWATER / ATLAS</small><strong style="display:block;margin-top:5px;font:800 18px/1.2 system-ui">SELECT DROP-OFF</strong><span id="atlas-entry-choice" style="display:block;margin-top:5px;color:#f5dfa8"></span>';entryLayer.append(banner);
 const hint=document.createElement('div');hint.id='atlas-entry-hint';hint.style.cssText='position:absolute;right:24px;bottom:24px;max-width:280px;padding:10px 13px;background:#0b2635dd;border:1px solid #709e9955;border-radius:8px;color:#cfe3df;pointer-events:none';hint.textContent='Click a pulsing dot · 1 / 2 / 3 or ← / → · Enter confirms';entryLayer.append(hint);
}
document.querySelector('#view')!.append(entryLayer);
const entryChoice=entryLayer.querySelector<HTMLElement>('#atlas-entry-choice');
const entryDots=new Map<EntryZoneId,HTMLButtonElement>();
function entryZoneList(){return entryZones(entryProfile());}
function notifyEntry(type:'breakwater-entry-zone-selected'|'breakwater-entry-zone-confirmed'){
 const zone=entryZoneList().find(item=>item.id===selectedEntryZoneId);if(!zone)return;
 window.parent.postMessage({type,zoneId:zone.id,progress:zone.progress,x:zone.x,section:zone.section},location.origin);
}
function selectEntryZone(zoneId:EntryZoneId,notify=true){
 const zone=entryZoneList().find(item=>item.id===zoneId);if(!zone)return;
 selectedEntryZoneId=zone.id;entryChoice&&(entryChoice.textContent=`${zone.label} · ${Math.round(zone.progress*100)}% · ${zone.section}`);
 for(const [id,button] of entryDots){const selected=id===selectedEntryZoneId;button.dataset.selected=String(selected);button.setAttribute('aria-selected',String(selected));}
 if(notify)notifyEntry('breakwater-entry-zone-selected');
}
function rebuildEntryDots(){
 if(!entryMode)return;
 for(const button of entryDots.values())button.remove();entryDots.clear();
 const zones=entryZoneList();if(!zones.some(zone=>zone.id===selectedEntryZoneId))selectedEntryZoneId=DEFAULT_ENTRY_ZONE;
 for(const zone of zones){
  const button=document.createElement('button');button.className='atlas-entry-dot';button.type='button';button.dataset.zone=zone.id;button.setAttribute('role','option');button.setAttribute('aria-label',`${zone.label}, ${Math.round(zone.progress*100)} percent along the break`);button.innerHTML=`<span aria-hidden="true">${zone.shortLabel.slice(0,1)}</span><small>${zone.shortLabel}</small>`;button.addEventListener('click',()=>selectEntryZone(zone.id));entryLayer.append(button);entryDots.set(zone.id,button);
 }
 selectEntryZone(selectedEntryZoneId,false);positionEntryDots();
}
function positionEntryDots(){
 if(!entryMode||mode!=='aerial')return;
 const zones=entryZoneList(),hand=BREAK_CONFIG[id].hand;
 for(const zone of zones){const button=entryDots.get(zone.id);if(!button)continue;const projected=new THREE.Vector3(zone.x*hand,.9,reefLine(id,zone.x)).project(camera),visible=projected.z>=-1&&projected.z<=1&&projected.x>=-1.1&&projected.x<=1.1&&projected.y>=-1.1&&projected.y<=1.1;button.hidden=!visible;if(visible){button.style.left=`${(projected.x*.5+.5)*100}%`;button.style.top=`${(-projected.y*.5+.5)*100}%`;}}
}
window.addEventListener('message',event=>{if(event.origin!==location.origin||!event.data||event.data.type!=='breakwater-entry-command'||!entryMode)return;const command=event.data.command as string;if(command==='left'||command==='right'){const zones=entryZoneList(),index=Math.max(0,zones.findIndex(zone=>zone.id===selectedEntryZoneId));selectEntryZone(zones[(index+(command==='left'?-1:1)+zones.length)%zones.length].id);}else if(command==='confirm')notifyEntry('breakwater-entry-zone-confirmed');else if(command==='sync'&&typeof event.data.zoneId==='string')selectEntryZone(event.data.zoneId as EntryZoneId,false);});
if(entryMode)window.addEventListener('keydown',event=>{const target=event.target as HTMLElement,entryDot=target?.closest('.atlas-entry-dot');if(!entryDot&&target?.closest('input,select,button,textarea'))return;const key=event.code;if(key==='ArrowLeft'||key==='KeyA'){event.preventDefault();const zones=entryZoneList(),index=Math.max(0,zones.findIndex(zone=>zone.id===selectedEntryZoneId));selectEntryZone(zones[(index-1+zones.length)%zones.length].id);}else if(key==='ArrowRight'||key==='KeyD'){event.preventDefault();const zones=entryZoneList(),index=Math.max(0,zones.findIndex(zone=>zone.id===selectedEntryZoneId));selectEntryZone(zones[(index+1)%zones.length].id);}else if(/^Digit[1-3]$/.test(key)){event.preventDefault();const zone=entryZoneList()[Number(key.slice(-1))-1];if(zone)selectEntryZone(zone.id);}else if(key==='Enter'){event.preventDefault();notifyEntry('breakwater-entry-zone-confirmed');}else if(key==='Escape'){event.preventDefault();window.parent.postMessage({type:'breakwater-entry-zone-close'},location.origin);}});
function view(next:string){
 mode=next;
 const url=new URL(location.href);url.searchParams.set('view',mode);history.replaceState(null,'',url);
 const candidateActive=!!snapperAerialCandidate&&snapperAerialCandidateRequested&&!entryMode&&id==='snapper'&&mode==='aerial';
 const staticAerial=atlasAerialIsStatic(id,mode,entryMode,candidateActive);
 updateSwellSourceLabel(staticAerial);
 document.querySelector('#note')!.textContent=candidateActive?candidateActiveNote(id):staticAerial?ATLAS_AERIAL_WAVE_NOTES[id]:BREAK_GEOGRAPHY[id].description;
 const imageBackdrop=staticAerial||candidateActive;
 scene.fog=mode==='dive'?new THREE.FogExp2(BREAK_GEOGRAPHY[id].fog,.055):null;
 sea.visible=!imageBackdrop&&mode!=='relief';
 sky.visible=!imageBackdrop&&mode!=='dive';
 scene.background=imageBackdrop?new THREE.Color(0x071a24):mode==='dive'?new THREE.Color(BREAK_GEOGRAPHY[id].fog):null;
 env.root.visible=!imageBackdrop;
 aerialPlate.setVisible(staticAerial);
 presentation?.setRelief(mode==='relief');
 sun.castShadow=!imageBackdrop&&mode!=='dive'&&mode!=='relief';
 renderer.shadowMap.needsUpdate=true;
 camera.up.set(0,1,0);camera.near=mode==='dive'?.08:1;camera.far=id==='temae'?10000:2500;camera.updateProjectionMatrix();
 const x=140,z=reefLine(id,x),length=BREAK_CONFIG[id].length;
 if(mode==='plan'&&id==='snapper'){const p=snapperMapToWorld(850,430,length);camera.position.set(p.x,Math.max(1000,2500/camera.aspect)*snapperMapScale(length)/(2*Math.tan(22*Math.PI/180)),p.z-.001);orbit.target.set(p.x,0,p.z);camera.up.set(-Math.sin(SNAPPER_MAP_ANGLE),0,-Math.cos(SNAPPER_MAP_ANGLE));}
 else if(mode==='plan'){const cx=id==='teahupoo'?160:length*.5,cz=reefLine(id,cx)+(id==='teahupoo'?105:35);camera.position.set(cx,id==='teahupoo'?540:Math.max(530,length*1.25),cz-1);orbit.target.set(cx,0,cz);}
 else if(mode==='lineup'&&id==='hts'){const cx=110,cz=reefLine(id,cx);camera.position.set(cx-55,15,cz-185);orbit.target.set(cx+45,0,cz-88);}
 else if(mode==='creek'&&id==='teahupoo'){const village=teahupooVillage(length),cx=village.mouthX+20,cz=reefLine(id,cx)+515;camera.position.set(cx+65,85,cz-105);orbit.target.set(cx,0,cz);}
 else if((mode==='takeoff'||mode==='groyne')&&id==='snapper'){const p=mode==='takeoff'?snapperMapToWorld(1748,175,length):snapperMapToWorld(478,550,length);camera.position.set(p.x+40,65,p.z-85);orbit.target.set(p.x,0,p.z);}
 else if(mode==='dive'){camera.position.set(x+12,-1,z+20);orbit.target.set(x-3,-3,z-6);}
 else if(mode==='coast'){if(id==='cloudbreak'){camera.position.set(-520,42,1260);orbit.target.set(-340,3,1110);}else{const shore=coastalShoreOffset(id,x,BREAK_CONFIG[id].length);camera.position.set(x+15,8,z-25);orbit.target.set(x,id==='teahupoo'?100:22,z+shore+80);}}
 else {camera.position.set(100,id==='teahupoo'?550:430,-280);orbit.target.set(220,0,id==='teahupoo'?270:160);}
 if(BREAK_CONFIG[id].hand===-1){camera.position.x*=-1;orbit.target.x*=-1;}
 ensureSwell();orbit.update();
 if(staticAerial){aerialPlate.fitCamera(camera,orbit,innerWidth/innerHeight);}
 if(candidateActive){snapperAerialCandidate!.setVisible(true);snapperAerialCandidate.fitCamera(camera,orbit,innerWidth/innerHeight);}else snapperAerialCandidate?.setVisible(false);
 document.documentElement.dataset.atlasAerial=staticAerial?(aerialPlate.ready?'ready':aerialPlate.loadError?'error':'loading'):'inactive';
 if(entryMode){entryLayer.hidden=mode!=='aerial';positionEntryDots();}
}
function configure(){presentation?.dispose();presentation=undefined;swellTime=swellInitialTime(id);document.getElementById('swell-source')!.textContent=SWELL_STUDIES[id].source;document.getElementById('swell-sequence')!.textContent=SWELL_STUDIES[id].sequence;if(swell){scene.remove(swell.root);swell.dispose();swell=undefined;}const url=new URL(location.href);url.searchParams.set('break',id);history.replaceState(null,'',url);if((mode==='lineup'&&id!=='hts')||(mode==='creek'&&id!=='teahupoo')||(['takeoff','groyne'].includes(mode)&&id!=='snapper'))mode='aerial';if(id!=='snapper')aerialPlate.setBreak(id);env.configure(id,BREAK_CONFIG[id].length,BREAK_CONFIG[id].hand);env.root.scale.x=BREAK_CONFIG[id].hand;env.root.updateMatrix();presentation=createAtlasPresentation(env.root,{id,length:BREAK_CONFIG[id].length});const span=id==='teahupoo'?780:Math.max(450,BREAK_CONFIG[id].length+140);sun.target.position.set(BREAK_CONFIG[id].hand*BREAK_CONFIG[id].length*.5,0,id==='teahupoo'?600:280);sun.position.copy(sun.target.position).add(new THREE.Vector3(-240,450,-220));sun.shadow.camera.left=-span;sun.shadow.camera.right=span;sun.shadow.camera.top=span;sun.shadow.camera.bottom=-span;sun.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;document.querySelector('#title')!.textContent=BREAK_NAMES[id];document.querySelector<HTMLSelectElement>('#place')!.value=id;
 document.getElementById('lineup')!.hidden=id!=='hts';
 for(const name of ['creek','takeoff','groyne'])document.getElementById(name)!.hidden=name==='creek'?id!=='teahupoo':id!=='snapper';
 document.querySelector('#note')!.textContent=candidateActiveNote(id);
 document.querySelector<HTMLAnchorElement>('#play')!.href=`/?surfer=authored&graphics=5&look=r186&water=5&camera=coastal&break=${id}&seed=1&rideLength=${BREAK_CONFIG[id].length}`;view(mode);rebuildEntryDots();}
document.querySelector<HTMLSelectElement>('#place')!.addEventListener('change',e=>{id=(e.target as HTMLSelectElement).value as BreakId;configure();});
for(const name of ['aerial','plan','lineup','creek','takeoff','groyne','dive','relief','coast'])document.getElementById(name)!.addEventListener('click',()=>view(name));
document.getElementById('panel-toggle')!.addEventListener('click',()=>{const panel=document.getElementById('atlas-panel')!;panel.hidden=!panel.hidden;document.getElementById('panel-toggle')!.textContent=panel.hidden?'Show panel':'Hide panel';});
swellToggle.addEventListener('change',()=>{const url=new URL(location.href);url.searchParams.set('swell',swellToggle.checked?'1':'0');history.replaceState(null,'',url);ensureSwell();});
swellPause.addEventListener('click',()=>{swellPaused=!swellPaused;swellPause.textContent=swellPaused?'Resume swell':'Pause swell';swellPause.setAttribute('aria-pressed',String(swellPaused));});
swellPhase.addEventListener('input',()=>{swellTime=Number(swellPhase.value)/100*atlasWaveCycle();swellPaused=true;swellPause.textContent='Resume swell';swellPause.setAttribute('aria-pressed','true');swell?.update(swellTime);});
configure();let raf=0,lastFrame=performance.now();function frame(){raf=requestAnimationFrame(frame);const now=performance.now(),dt=Math.min(1,(now-lastFrame)/1000);lastFrame=now;tick+=dt;swellTime+=(!document.hidden&&swellToggle.checked&&!swellPaused)?dt:0;swell?.update(swellTime);aerialPlate.update(swellTime);snapperAerialCandidate?.update(swellTime);document.documentElement.dataset.snapperAerialCandidate=snapperAerialCandidateRequested?(snapperAerialCandidate?.ready?'ready':snapperAerialCandidate?.loadError?'error':'loading'):'inactive';document.documentElement.dataset.atlasAerial=atlasAerialIsStatic(id,mode,entryMode,!!snapperAerialCandidate&&snapperAerialCandidateRequested&&!entryMode&&id==='snapper'&&mode==='aerial')?(aerialPlate.ready?'ready':aerialPlate.loadError?'error':'loading'):'inactive';swellPhase.value=String(swellTime%atlasWaveCycle()/atlasWaveCycle()*100);reefCamera.copy(camera.position);reefCamera.x*=BREAK_CONFIG[id].hand;env.update(tick,camera.position.y,mode==='relief',reefCamera);water.clock.value=tick;orbit.update();if(entryMode&&mode==='aerial')positionEntryDots();sky.position.copy(camera.position);renderer.info.reset();crt.render(tick,Number(crtStrength.value)/100,crtToggle.checked);document.getElementById('stats')!.textContent=`${renderer.info.render.calls} draws · ${renderer.info.render.triangles.toLocaleString()} triangles · ${renderer.info.memory.geometries} geometries · ${renderer.info.memory.textures} textures`;};frame();
function resizeAtlas(){renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);crt.resize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(snapperAerialCandidate&&snapperAerialCandidateRequested&&id==='snapper'&&mode==='aerial')snapperAerialCandidate.fitCamera(camera,orbit,innerWidth/innerHeight);if(atlasAerialIsStatic(id,mode,entryMode,!!snapperAerialCandidate&&snapperAerialCandidateRequested&&!entryMode&&id==='snapper'&&mode==='aerial'))aerialPlate.fitCamera(camera,orbit,innerWidth/innerHeight);positionEntryDots();}
window.addEventListener('resize',resizeAtlas);
if(import.meta.hot)import.meta.hot.dispose(()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',resizeAtlas);crt.dispose();swell?.dispose();presentation?.dispose();snapperAerialCandidate?.dispose();aerialPlate.dispose();env.dispose();sun.shadow.map?.dispose();sea.geometry.dispose();water.material.dispose();orbit.dispose();renderer.dispose();});

function candidateActiveNote(next:BreakId){
 if(next==='snapper'&&snapperAerialCandidateRequested)return 'SNAPPER ROCKS · DRONE VIEW — Animated sets peeling along the point.';
 return BREAK_GEOGRAPHY[next].description;
}
