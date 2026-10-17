import * as T from 'three';
import {makeFoamNoise} from './vendor/shorebreak/foam-noise';
import {shoreBreakFoamGLSL} from './shorebreak-foam';
import './arcade-stage.css';
import {ARCADE_STAGE_PROFILES,arcadeDepthAt,arcadeMaskGlsl,arcadeWaterMask,isArcadeStageId,type ArcadeStageProfile} from './arcade-stage-profile';
import {createArcadeStageLife} from './arcade-stage-life';
import {createCloudbreakWaterEffects} from './cloudbreak-water-effects';
import {reducedMotionQuery} from './motion-preference';

const query=new URLSearchParams(location.search),requested=query.get('scene');
const profile:ArcadeStageProfile=ARCADE_STAGE_PROFILES[isArcadeStageId(requested)?requested:'cloudbreak'];
const host=document.querySelector<HTMLElement>('#stage')!,status=document.querySelector<HTMLElement>('#status')!;
const PLATE_HEIGHT=10,PLATE_WIDTH=PLATE_HEIGHT*profile.width/profile.height,ASPECT=profile.width/profile.height,CYCLE_SECONDS=profile.cycleSeconds;
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label',`Animated ${profile.label} illustrated surf stage`);
const scene=new T.Scene();scene.background=new T.Color(0x071c30);
const distance=PLATE_HEIGHT/2/Math.tan(T.MathUtils.degToRad(20));
const camera=new T.PerspectiveCamera(40,ASPECT,.1,100);camera.position.set(0,0,distance);camera.lookAt(0,0,0);
const texture=new T.TextureLoader().load(profile.source,()=>{textureReady=true;},undefined,()=>{loadError=`${profile.label} plate unavailable: ${profile.source}`;});texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
let textureReady=false,shaderReady=false,loadError='';
type ShaderProgramState={diagnostics?:{runnable?:boolean;fragmentShader?:{log?:string}}};
function checkShaderDiagnostics(){const programs=(renderer.info.programs??[]) as unknown as ShaderProgramState[];if(!programs.length)return;const failed=programs.find(program=>program.diagnostics?.runnable===false);if(failed){const log=failed.diagnostics?.fragmentShader?.log?.split('\n')[0]?.trim();loadError=`${profile.label} shader unavailable${log?`: ${log}`:''}`;shaderReady=false;return;}shaderReady=true;}
const geometry=new T.PlaneGeometry(PLATE_WIDTH,PLATE_HEIGHT,220,140),positions=geometry.attributes.position,uvs=geometry.attributes.uv;
for(let i=0;i<positions.count;i++){const x=uvs.getX(i),y=1-uvs.getY(i),depth=arcadeDepthAt(profile,x,y),scale=(distance-depth)/distance;positions.setXYZ(i,(x-.5)*PLATE_WIDTH*scale,(.5-y)*PLATE_HEIGHT*scale,depth);}
geometry.computeVertexNormals();
const shoreFoam=profile.id==='cloudbreak'?makeFoamNoise():undefined;
const uniforms={uShoreFoam:{value:shoreFoam},art:{value:texture},time:{value:0},motion:{value:1}};
const masks=arcadeMaskGlsl(profile),flowX=(profile.hand*.048).toFixed(4);
const ripplePass=profile.id==='teahupoo'?'color*=1.+(ripples-.5)*.06*rippleMask*motion;':'color+=vec3(.025,.090,.095)*(ripples-.48)*rippleMask*motion;';
const material=new T.ShaderMaterial({uniforms,toneMapped:false,side:T.DoubleSide,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform sampler2D art;uniform float time,motion;varying vec2 vUv;
float rectMask(vec2 p,vec4 r){float x=smoothstep(r.x-.012,r.x+.012,p.x)*(1.-smoothstep(r.z-.012,r.z+.012,p.x));float y=smoothstep(r.y-.012,r.y+.012,p.y)*(1.-smoothstep(r.w-.012,r.w+.012,p.y));return x*y;}
float ellipseMask(vec2 p,vec2 c,vec2 r){return 1.-smoothstep(.68,1.08,length((p-c)/r));}
${masks}
${profile.id==='cloudbreak'?shoreBreakFoamGLSL:''}
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);}
vec3 readArt(vec2 q){return texture2D(art,clamp(vec2(q.x,1.-q.y),vec2(.0005),vec2(.9995))).rgb;}
void main(){vec2 p=vec2(vUv.x,1.-vUv.y);vec3 base=readArt(p);float phase=fract(time/${CYCLE_SECONDS.toFixed(1)});
 vec2 waterFlow=vec2(${flowX},-.004),waterSampleA=p+waterFlow*phase,waterSampleB=p+waterFlow*fract(phase+.5);float waterDestination=waterMask(p),waterSourceA=waterMask(waterSampleA),waterSourceB=waterMask(waterSampleB);float waterAdvection=waterDestination*waterSourceA*waterSourceB;vec3 moving=mix(readArt(waterSampleA),readArt(waterSampleB),abs(phase*2.-1.));vec3 color=mix(base,moving,waterAdvection*.30*motion);
 float ripples=noise2(vec2(p.x*102.+time*${(profile.hand*1.2).toFixed(2)},p.y*88.-time*.48));float rippleMask=waterAdvection*(.28+.72*smoothstep(.08,.72,p.y));${ripplePass}
 float wispNoise=noise2(vec2(p.x*72.+time*${(profile.hand*1.45).toFixed(2)},p.y*38.-time*.55));float wisp=smoothstep(.78,.96,wispNoise)*waterAdvection;color+=vec3(.06,.16,.17)*wisp*.24*motion;
 vec2 airFlow=vec2(-.019,.001),airSampleA=p+airFlow*phase,airSampleB=p+airFlow*fract(phase+.5);float airDestination=airMask(p),airSourceA=airMask(airSampleA),airSourceB=airMask(airSampleB),airAdvection=airDestination*airSourceA*airSourceB;vec3 airMoving=mix(readArt(airSampleA),readArt(airSampleB),abs(phase*2.-1.));color=mix(color,airMoving,airAdvection*.92*motion);
 float plantColor=smoothstep(.015,.10,base.g-base.b)*(1.-smoothstep(1.18,1.48,base.r/max(base.g,.01)));float foliageDestination=foliageMask(p)*plantColor;vec2 foliageOffset=vec2(sin(time*1.05+p.x*4.)*.0064,cos(time*.83+p.y*3.)*.0020);float foliageSource=foliageMask(p+foliageOffset);color=mix(color,readArt(p+foliageOffset),foliageDestination*foliageSource*.90*motion);
 ${profile.id==='cloudbreak'?`float lagoon=rectMask(p,vec4(.15,.435,.88,.665))*waterMask(p);vec2 lagoonWarp=vec2(sin(p.y*118.-time*2.25+p.x*14.)*.0048,sin(p.x*85.+p.y*28.-time*1.7)*.0024);float lagoonSource=waterMask(p+lagoonWarp);color=mix(color,readArt(p+lagoonWarp),lagoon*lagoonSource*.84*motion);`:''}
 ${profile.id==='cloudbreak'?`
 // Keep the painted reef, boats and beach anchored. Only sampled water receives
 // moving cellular whitewater, with slower dissolving webs in the lagoon.
 float safeWater=waterAdvection*waterMask(p);
 float near= smoothstep(.32,.61,p.y);
 vec2 foamUV=vec2(p.x*8.,p.y*12.)+vec2(-time*.034,time*.024);
 float paintedWhite=smoothstep(.35,.78,min(color.r,min(color.g,color.b)));
 float front=pow(.5+.5*sin((p.y-p.x*.10)*150.-time*1.5+noise2(p*16.)*.65),12.);
 float cell=shoreBreakFoam(foamUV,.68,clamp(paintedWhite*.75+front*near*.46,0.,.96));
 // Refresh the existing bright foam rather than laying an opaque layer over art.
 vec3 clearWater=mix(color,vec3(.025,.28,.38),paintedWhite*.25);
 color=mix(color,mix(clearWater,vec3(.80,.95,.92),cell*.58),safeWater*motion);
 `:''}
 gl_FragColor=vec4(color,1.);
#include <colorspace_fragment>
}`});
const painting=new T.Mesh(geometry,material);painting.name=`${profile.label} authored plate with static depth`;painting.frustumCulled=false;scene.add(painting);
const cloudbreakWater=profile.id==='cloudbreak'?createCloudbreakWaterEffects({width:PLATE_WIDTH,height:PLATE_HEIGHT,depthAt:(u,v)=>arcadeDepthAt(profile,u,v),waterMask:(u,v)=>arcadeWaterMask(profile,u,v)}):undefined;if(cloudbreakWater)scene.add(cloudbreakWater.root);
const stageLife=createArcadeStageLife({scene:profile.id,width:PLATE_WIDTH,height:PLATE_HEIGHT,depthAt:(u,v)=>arcadeDepthAt(profile,u,v),preview:query.get('preview')==='heat'});scene.add(stageLife.root);
const pointer=new T.Vector2(),current=new T.Vector2(),reducedMotion=reducedMotionQuery.matches;
const storedMotion=localStorage.getItem('breakwater-stage-motion');
let time=0,last=performance.now(),raf=0,disposed=false,playing=storedMotion!=='off',hasPlayed=playing,parallax=!reducedMotion;
const motion=document.querySelector<HTMLButtonElement>('#motion')!,sound=document.querySelector<HTMLButtonElement>('#sound')!,explore=document.querySelector<HTMLButtonElement>('#explore')!,people=document.querySelector<HTMLButtonElement>('#people');
const audio=new Audio('/audio/beach/coastal-ambience.mp3');audio.loop=true;audio.volume=.24;
function setMotion(){motion.textContent=playing?'Pause':'Play';motion.setAttribute('aria-pressed',String(playing));}
setMotion();motion.onclick=()=>{if(!playing)hasPlayed=true;playing=!playing;localStorage.setItem('breakwater-stage-motion',playing?'on':'off');setMotion();};
if(people){people.hidden=false;people.textContent='People on';people.setAttribute('aria-pressed','true');}
explore.textContent=parallax?'Parallax on':'Parallax off';explore.setAttribute('aria-pressed',String(parallax));explore.onclick=()=>{parallax=!parallax;explore.textContent=parallax?'Parallax on':'Parallax off';explore.setAttribute('aria-pressed',String(parallax));};
sound.onclick=async()=>{if(audio.paused){try{await audio.play();sound.textContent='Sound on';sound.setAttribute('aria-pressed','true');}catch{loadError='Audio unavailable';}}else{audio.pause();sound.textContent='Sound off';sound.setAttribute('aria-pressed','false');}};
document.querySelector<HTMLButtonElement>('#fullscreen')!.onclick=()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen();};
const switcher=document.querySelector<HTMLSelectElement>('#scene-switcher');if(switcher){switcher.value=profile.id;switcher.onchange=()=>{const url=new URL(location.href);url.searchParams.set('scene',switcher.value);location.href=url.href;};}
function move(event:PointerEvent){const rect=host.getBoundingClientRect();if(!rect.width||!rect.height)return;pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);}
function leave(){pointer.set(0,0);}host.addEventListener('pointermove',move);host.addEventListener('pointerleave',leave);
function resize(){const width=Math.max(1,Math.min(innerWidth,innerHeight*ASPECT)),height=width/ASPECT;host.style.width=`${width}px`;host.style.height=`${height}px`;renderer.setSize(width,height,false);camera.aspect=ASPECT;camera.updateProjectionMatrix();}window.addEventListener('resize',resize);resize();
function setDiagnostics(){const life=stageLife.diagnostics();const water=cloudbreakWater?.diagnostics();host.dataset.scene=profile.id;host.dataset.renderer='arcade-illustrated-2.5d-depth-mesh-life';host.dataset.source=profile.source;host.dataset.imageSource=profile.source;host.dataset.imageAspect=`${profile.width}:${profile.height}`;host.dataset.ready=String(textureReady&&shaderReady&&!loadError&&life.ready);host.dataset.textureReady=String(textureReady);host.dataset.shaderReady=String(shaderReady);host.dataset.lifeReady=String(life.ready);host.dataset.peopleReady=String(life.peopleReady);host.dataset.monkeyReady=String(life.monkeyReady);host.dataset.time=time.toFixed(2);host.dataset.cycleSeconds=String(CYCLE_SECONDS);host.dataset.playing=String(playing);host.dataset.started=String(hasPlayed);host.dataset.motion=String(playing&&!document.hidden);host.dataset.effects=String(hasPlayed);host.dataset.parallax=String(parallax);host.dataset.parallaxOffset=current.toArray().map(v=>v.toFixed(3)).join(',');host.dataset.waveDirection=profile.hand===1?'handed-flow-right':'handed-flow-left';host.dataset.waterMask='water-source-and-destination-only';host.dataset.airMask='air-source-and-destination-only';host.dataset.foliageMask='anchored-local-sway';host.dataset.staticMask='shoreline-mountains-buildings-boats';host.dataset.waterMotion=water?'ShoreBreak-cellular-foam-spray-lagoon-refraction':'offshore-ripples-wisps';host.dataset.cloudbreakWater=water?JSON.stringify(water):'none';host.dataset.airMotion='cloud-depth-parallax-and-drift';host.dataset.vegetationMotion='anchored-palm-fronds';host.dataset.actorCounts=Object.entries(life.counts).map(([key,value])=>`${key}:${value}`).join(',');host.dataset.actorPositions=JSON.stringify(life.positions);host.dataset.cloudPositions=life.clouds;host.dataset.foliagePositions=life.foliage;host.dataset.life=String(life.lifeEnabled);host.dataset.people=String(life.peopleEnabled);host.dataset.qaWater=profile.qa.water;host.dataset.qaAir=profile.qa.air;host.dataset.qaFoliage=profile.qa.foliage;host.dataset.qaStatic=profile.qa.static;host.dataset.preview=query.get('preview')==='heat'?'heat':'standalone';host.dataset.error=loadError;status.hidden=textureReady&&shaderReady&&!loadError;if(!status.hidden)status.textContent=loadError||`Loading ${profile.label} plate…`;}
function frame(now:number){if(disposed)return;if(document.hidden){last=now;setDiagnostics();raf=requestAnimationFrame(frame);return;}const dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;if(playing){time+=dt;const target=parallax?pointer:new T.Vector2();current.lerp(target,1-Math.exp(-dt*5));}camera.position.set(current.x*.11,current.y*.06,distance);camera.lookAt(current.x*.018,current.y*.010,0);uniforms.time.value=time;uniforms.motion.value=hasPlayed?1:0;stageLife.update(time,playing);cloudbreakWater?.update(time,playing);renderer.render(scene,camera);checkShaderDiagnostics();setDiagnostics();raf=requestAnimationFrame(frame);}
stageLife.update(0,playing);cloudbreakWater?.update(0,playing);setDiagnostics();raf=requestAnimationFrame(frame);
function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);audio.pause();audio.removeAttribute('src');audio.load();host.removeEventListener('pointermove',move);host.removeEventListener('pointerleave',leave);window.removeEventListener('resize',resize);cloudbreakWater?.dispose();stageLife.dispose();geometry.dispose();material.dispose();texture.dispose();shoreFoam?.dispose();renderer.dispose();renderer.forceContextLoss();}
window.addEventListener('pagehide',dispose,{once:true});if(import.meta.hot)import.meta.hot.dispose(dispose);
