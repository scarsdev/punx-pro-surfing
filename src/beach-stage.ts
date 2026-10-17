import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createLicensedFinishCrowd} from './finish-licensed-crowd';
import type {Guest} from './finish-crowd';
import {createBeachStageEnvironment,beachBed,beachEdge} from './beach-stage-environment';
import {createBeachStageWater} from './beach-stage-water';
import {createBeachStageBreakers} from './beach-stage-breakers';
import {createCoastalFinishWater} from './coastal-finish-water';
import {COASTAL_WATER_PRESETS} from './coastal-water-presets';
import {createBeachStageMonkey} from './beach-stage-monkey';
import {createBeachStageEnvironment as createBeachStageEnvironmentV2} from './beach-stage-environment-v2';
import './beach-stage.css';
import {reducedMotionQuery} from './motion-preference';
const isIllV2=new URLSearchParams(location.search).get('scene')==='ill-v2';
const host=document.querySelector<HTMLElement>('#stage')!,status=document.querySelector<HTMLElement>('#status')!;
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;host.append(renderer.domElement);
renderer.domElement.setAttribute('aria-label','Three-dimensional tropical beach with cliffside lodges, palm trees and animated sea');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,16/9,.15,1200);scene.background=new T.Color(0x3e9cd7);scene.fog=new T.FogExp2(0x8ebdda,.0045);
const controls=new OrbitControls(camera,renderer.domElement);controls.enabled=false;controls.enableDamping=true;controls.minDistance=3;controls.maxDistance=150;controls.maxPolarAngle=Math.PI*.65;
function shot(){camera.position.set(-2.4,2.4,21);controls.target.set(-2.4,5.2,-17);camera.lookAt(controls.target);controls.update();}shot();
scene.add(new T.HemisphereLight(0x9faaf5,0xf2c981,1.10));const sun=new T.DirectionalLight(0xffe4b0,3.5);sun.position.set(-30,38,38);sun.target.position.set(-8,2,-10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-48,right:48,top:52,bottom:-35,near:1,far:140});sun.shadow.normalBias=.035;sun.shadow.bias=-.00012;scene.add(sun,sun.target);
// A restrained lens diffusion pass softens tiny digital edges and blooms sunlight.
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
const diffusion=new ShaderPass({uniforms:{tDiffuse:{value:null},texel:{value:new T.Vector2(1/1600,1/900)},softness:{value:isIllV2?.32:.58}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 texel;uniform float softness;varying vec2 vUv;
void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;vec3 soft=vec3(0.),glow=vec3(0.);
for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 o=vec2(float(x),float(y));soft+=texture2D(tDiffuse,vUv+o*texel*1.4).rgb/9.;vec3 b=texture2D(tDiffuse,vUv+o*texel*5.).rgb;glow+=max(b-vec3(.65),vec3(0.))/9.;}
c=mix(c,soft,softness)+glow*.15;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.12);float shade=1.-smoothstep(.08,.60,l);c*=mix(vec3(1.03,1.005,.98),vec3(.96,.975,1.07),shade*.55);gl_FragColor=vec4(c,1.);}`});composer.addPass(diffusion);composer.addPass(new OutputPass());
// Reserved foreground position for the surfer when game elements join this stage.
const surferStandingSpot=new T.Object3D();surferStandingSpot.name='Surfer standing position';surferStandingSpot.position.set(-2.8,.03,10);scene.add(surferStandingSpot);
const monkey=createBeachStageMonkey();scene.add(monkey.root);
const environment=isIllV2?createBeachStageEnvironmentV2():createBeachStageEnvironment();scene.add(environment.root);
const ocean=createBeachStageWater();scene.add(ocean.root);
// An animated shorewash ribbon follows the actual sand/water boundary.
const foamGeo=new T.PlaneGeometry(4.5,155,18,240);foamGeo.rotateX(-Math.PI/2);foamGeo.translate(0,0,-24);const fp=foamGeo.attributes.position;
for(let i=0;i<fp.count;i++){const z=fp.getZ(i),x=fp.getX(i)+beachEdge(z)+.6;fp.setXYZ(i,x,Math.max(.032,beachBed(x,z)+.024),z);}foamGeo.computeVertexNormals();
const foamUniforms={time:{value:0}};const foamMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:foamUniforms,vertexShader:`varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 p;uniform float time;void main(){float d=clamp(-p.y,-35.,100.);float edge=p.y>0.?-3.-.15*p.y-.003*p.y*p.y:-3.+.4*d-.008*d*d;float x=p.x-edge;float pulse=.5+.5*sin(time*.85-p.y*.035);float front=-.5+pulse*2.4;float band=exp(-pow((x-front)/.25,2.));float lace=pow(.5+.5*sin(p.x*21.+sin(p.y*9.)*2.3+time),2.);float alpha=band*(.35+.55*lace)+exp(-pow((x-front-.4)/.9,2.))*.12*lace;gl_FragColor=vec4(.91,.98,.95,alpha);}`});const foam=new T.Mesh(foamGeo,foamMat);scene.add(foam);
// Share the judging ocean's actual optical/FFT renderer, fitted to this beach.
const coastalParent=new T.Group();scene.add(coastalParent);
const oceanChoice=new URLSearchParams(location.search).get('ocean');
let useCoastal=oceanChoice!=='illustrated';
const breakerPlaceholder=new T.MeshBasicMaterial({color:0x2bafb6});
const breakers=createBeachStageBreakers(breakerPlaceholder);breakers.root.visible=false;scene.add(breakers.root);
function syncWater(){const ready=useCoastal&&coastal.diagnostics.state==='ready';ocean.root.visible=foam.visible=!ready;breakers.root.visible=ready;}
const coastal=createCoastalFinishWater({parent:coastalParent,seaLevel:.033,sampleBed:(x,z)=>beachBed(x,z)-.033,
 style:{...COASTAL_WATER_PRESETS.cloudbreak,name:'Arcade beach coast',swellAngle:2.65,swellGain:.36,surfaceWind:.48,absorption:[.25,.055,.032],scatter:[.002,.05,.079],sand:[.70,.61,.40]},
 onReady:water=>{breakers.setMaterial(water.createBreakerMaterial(-.033));syncWater();}});
coastal.setEnabled(useCoastal);
const variantButton=document.createElement('button');variantButton.id='scene-version';variantButton.textContent=isIllV2?'Scene: Ill v2':'Scene: Illustrated';variantButton.title='Cycle Illustrated, Ill v2 and Ill v3 (2.5D)';variantButton.setAttribute('aria-pressed',String(isIllV2));document.querySelector('nav')!.append(variantButton);
variantButton.onclick=()=>{const url=new URL(location.href);url.searchParams.set('scene',isIllV2?'ill-v3':'ill-v2');location.href=url.href;};
const waterButton=document.createElement('button');waterButton.id='water-style';waterButton.textContent=useCoastal?'Water: ShoreBreak':'Water: Illustrated';waterButton.setAttribute('aria-pressed',String(useCoastal));document.querySelector('nav')!.append(waterButton);
waterButton.onclick=()=>{useCoastal=!useCoastal;coastal.setEnabled(useCoastal);syncWater();waterButton.textContent=useCoastal?'Water: ShoreBreak':'Water: Illustrated';waterButton.setAttribute('aria-pressed',String(useCoastal));};
const positions=[[-9.2,8,'bikini',8],[-7.8,8,'bikini',11],[-.4,7.5,'bikini',14],[1.8,7.5,'pro',17],[2.9,7.5,'bikini',20],[4.4,7.5,'bikini',23]] as const;
const guests:Guest[]=positions.map(([x,z,role,seed])=>({x,z,y:Math.max(-.3,beachBed(x,z)),role,seed,skin:[0xd2a178,0xb27b59,0xf1c298][seed%3],shirt:[0xe77362,0xf1c35b,0xc6335d,0x2d8794,0x487cbd][seed%5]}));
const crowd=createLicensedFinishCrowd(guests,{movement:'beach'});scene.add(crowd.root);
const crab=new T.Group(),crabMaterial=new T.MeshStandardMaterial({color:0xce8045,roughness:.7}),crabGeo=new T.SphereGeometry(1,12,8),legs:T.Mesh[]=[];
function piece(x:number,y:number,z:number,sx:number,sy:number,sz:number){const o=new T.Mesh(crabGeo,crabMaterial);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;crab.add(o);return o;}
piece(0,.10,0,.17,.08,.12);for(const s of [-1,1]){for(let i=0;i<3;i++)legs.push(piece(s*(.14+i*.025),.055,(i-1)*.08,.10,.017,.018));piece(s*.22,.14,.12,.06,.05,.055);}scene.add(crab);
const audio=new Audio('/audio/beach/coastal-ambience.mp3');audio.loop=true;audio.volume=.32;
let elapsed=0,last=performance.now(),playing=!reducedMotionQuery.matches,people=true,raf=0,disposed=false;
const motion=document.querySelector<HTMLButtonElement>('#motion')!,peopleButton=document.querySelector<HTMLButtonElement>('#people')!,sound=document.querySelector<HTMLButtonElement>('#sound')!,explore=document.querySelector<HTMLButtonElement>('#explore')!;
function updateMotion(){motion.textContent=playing?'Pause':'Play';motion.setAttribute('aria-pressed',String(playing));}updateMotion();motion.onclick=()=>{playing=!playing;updateMotion();};peopleButton.onclick=()=>{people=!people;crowd.root.visible=people;peopleButton.setAttribute('aria-pressed',String(people));};
explore.onclick=()=>{controls.enabled=!controls.enabled;explore.textContent=controls.enabled?'Reset shot':'Explore 3D';explore.setAttribute('aria-pressed',String(controls.enabled));if(!controls.enabled)shot();};
sound.onclick=async()=>{if(audio.paused){try{await audio.play();sound.textContent='Sound on';sound.setAttribute('aria-pressed','true');}catch{status.hidden=false;status.textContent='Audio unavailable';}}else{audio.pause();sound.textContent='Sound off';sound.setAttribute('aria-pressed','false');}};
document.querySelector<HTMLButtonElement>('#fullscreen')!.onclick=()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen();};
function resize(){const w=Math.min(innerWidth,innerHeight*16/9),h=w*9/16;host.style.width=`${w}px`;host.style.height=`${h}px`;renderer.setSize(w,h);composer.setSize(w,h);diffusion.uniforms.texel.value.set(1/(w*renderer.getPixelRatio()),1/(h*renderer.getPixelRatio()));}window.addEventListener('resize',resize);resize();
document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden)audio.pause();});
function frame(now:number){if(disposed)return;const dt=Math.min(.05,(now-last)/1000);last=now;if(playing&&!document.hidden)elapsed+=dt;controls.update();environment.update(elapsed,camera);monkey.update(elapsed);host.dataset.monkey=String(monkey.ready);crowd.update(elapsed,.35+.15*Math.sin(elapsed*.7));foamUniforms.time.value=elapsed;
 const cx=-10+Math.sin(elapsed*.17)*.8;crab.position.set(cx,beachBed(cx,8),8);legs.forEach((m,i)=>m.rotation.y=Math.sin(elapsed*10+i*2)*.28);
 ocean.update(elapsed);if(useCoastal)breakers.update(elapsed);coastal.prepare(renderer,scene,camera,elapsed);composer.render();host.dataset.time=elapsed.toFixed(2);host.dataset.water=useCoastal?coastal.diagnostics.state:'illustrated';host.dataset.waterRenderer=useCoastal&&coastal.diagnostics.state==='ready'?'shorebreak-coastal-ocean':'beach-stage-water';host.dataset.breakers=String(breakers.root.visible);host.dataset.ready=String(crowd.ready);host.dataset.scene=isIllV2?'ill-v2':'illustrated';host.dataset.drawCalls=String(renderer.info.render.calls);status.hidden=crowd.ready;raf=requestAnimationFrame(frame);
}raf=requestAnimationFrame(frame);
function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);audio.pause();controls.dispose();crowd.dispose();monkey.dispose();environment.dispose();breakers.dispose();breakerPlaceholder.dispose();coastal.dispose();ocean.dispose();foamGeo.dispose();foamMat.dispose();crabGeo.dispose();crabMaterial.dispose();sun.shadow.dispose();composer.passes.forEach(p=>p.dispose());composer.dispose();renderer.dispose();window.removeEventListener('resize',resize);}
window.addEventListener('pagehide',dispose,{once:true});
if(import.meta.hot)import.meta.hot.dispose(dispose);
