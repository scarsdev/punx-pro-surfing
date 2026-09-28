import * as T from 'three';
import {makeFoamNoise} from './vendor/shorebreak/foam-noise';
import {shoreBreakFoamGLSL} from './shorebreak-foam';
import {createLicensedFinishCrowd} from './finish-licensed-crowd';
import type {Guest} from './finish-crowd';
import {createBeachStageMonkey} from './beach-stage-monkey';
import './beach-stage.css';
import {createBeachStageResults} from './beach-stage-results';

/** Ill v3: the original illustration projected onto a shallow depth mesh.
 * At the home camera every texel retains its original position. Limited camera
 * motion reveals depth, while ocean-only UV flow animates the painted surf. */
const host=document.querySelector<HTMLElement>('#stage')!;
const status=document.querySelector<HTMLElement>('#status')!;
const renderer=new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','Ill v3: original illustrated beach with depth parallax and incoming painted surf');
const scene=new T.Scene();scene.background=new T.Color(0x167fb5);
const distance=5/Math.tan(T.MathUtils.degToRad(20));
const camera=new T.PerspectiveCamera(40,16/9,.1,100);camera.position.set(0,0,distance);
const source='/assets/beach-stage/beach-plate.png';
const texture=new T.TextureLoader().load(source,()=>{artReady=true;},undefined,()=>{loadError='The original illustration could not be loaded.';});
texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
let artReady=false,loadError='';
const shoreline=[[.573,.665],[.590,.58],[.615,.54],[.65,.475],[.69,.42],[.73,.36],[.77,.30],[.81,.25],[.85,.18],[.89,.09],[.93,0],[1,-.15]];
function shoreX(y:number){if(y<shoreline[0][0])return 2;for(let i=1;i<shoreline.length;i++){const a=shoreline[i-1],b=shoreline[i];if(y<=b[0])return T.MathUtils.lerp(a[1],b[1],(y-a[0])/(b[0]-a[0]));}return -.15;}
function oval(x:number,y:number,cx:number,cy:number,rx:number,ry:number){return 1-T.MathUtils.smoothstep(Math.hypot((x-cx)/rx,(y-cy)/ry),.82,1.08);}
function depthAt(x:number,y:number){
 let depth=y>.575?T.MathUtils.lerp(-2.2,3.0,(y-.575)/.425):-6;
 // Cliffside architecture and foreground crowns stand ahead of the sky and cape.
 const cliffEdge=.15+.37*y;
 const cliff=(1-T.MathUtils.smoothstep(x,cliffEdge-.025,cliffEdge+.015))*(1-T.MathUtils.smoothstep(y,.59,.65));
 depth=T.MathUtils.lerp(depth,-.6,cliff);
 const cape=oval(x,y,.49,.54,.15,.055);depth=T.MathUtils.lerp(depth,-3.5,cape);
 const palm=Math.max(oval(x,y,.32,.10,.115,.17),oval(x,y,.40,.255,.078,.13),oval(x,y,.465,.41,.06,.09));
 depth=T.MathUtils.lerp(depth,.8,palm);
 return depth;
}
const geometry=new T.PlaneGeometry(160/9,10,256,144),positions=geometry.attributes.position,uvs=geometry.attributes.uv;
for(let i=0;i<positions.count;i++){
 const u=uvs.getX(i),v=1-uvs.getY(i),depth=depthAt(u,v),scale=(distance-depth)/distance;
 positions.setXYZ(i,(u-.5)*160/9*scale,(.5-v)*10*scale,depth);
}
geometry.computeVertexNormals();
const shoreCode=shoreline.slice(1).map((b,i)=>{const a=shoreline[i];return `if(y<${b[0].toFixed(4)})return mix(${a[1].toFixed(4)},${b[1].toFixed(4)},(y-${a[0].toFixed(4)})/${(b[0]-a[0]).toFixed(4)});`;}).join('\n');
// Invert the offshore-to-beach ray analytically on each shoreline segment.
// A landing at (shore(a), a) starts offshore at (shore(a)+3*(a-.575), .575).
const swellCoast=[[.575,.62],...shoreline.slice(2)];
const landingCode=swellCoast.slice(1).map((b,i)=>{const a=swellCoast[i],slope=(b[1]-a[1])/(b[0]-a[0]),intercept=a[1]-slope*a[0];return `if(r<${(b[1]+3*b[0]).toFixed(8)})return (r-${intercept.toFixed(8)})/${(slope+3).toFixed(8)};`;}).join('\n');
const shoreFoam=makeFoamNoise();
const uniforms={uShoreFoam:{value:shoreFoam},art:{value:texture},time:{value:0},motion:{value:1},overlay:{value:0},cloudMotion:{value:1}};
const material=new T.ShaderMaterial({uniforms,toneMapped:false,side:T.DoubleSide,
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D art;uniform float time,motion,overlay,cloudMotion;varying vec2 vUv;
 ${shoreBreakFoamGLSL}
 float shore(float y){if(y<.573)return 2.;${shoreCode}return -.15;}
 float foliageMask(vec2 p,vec2 center,vec2 radius){return 1.-smoothstep(.65,1.,length((p-center)/radius));}
 vec2 windPatch(vec2 p,vec2 center,vec2 radius,float seed,float amplitude){
  float area=foliageMask(p,center,radius);
  float bend=sin(time*.95+seed)*.7+sin(time*1.63+seed*2.)*.3;
  // Inverse warping carries the painted silhouette and its neighbouring sky together.
  // The patch fades to zero before reaching roof lines or the anchored lower trunk.
  return vec2(bend,sin(time*1.2+seed)*.35)*area*amplitude;
 }
 float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
 float turbulence(vec2 p){return noise2(p)*.58+noise2(p*2.1+7.)*.28+noise2(p*4.3-3.)*.14;}
 float landingY(vec2 p){float r=p.x+3.*p.y;${landingCode}return (r-2.35)/.5;}
 float waveDistance(vec2 p){
  float a=landingY(p);
  // 1 = offshore horizon; 0 = the landing point on the beach.
  return clamp((a-p.y)/max(.008,a-.575),0.,1.2);
 }
 vec3 readArt(vec2 q){return texture2D(art,clamp(q,vec2(.0005),vec2(.9995))).rgb;}
 void main(){
  vec2 uv=vUv;float y=1.-uv.y;vec3 base=readArt(uv);
  float wet=smoothstep(.004,.027,uv.x-shore(y))*smoothstep(.574,.607,y);
  float nearWater=smoothstep(.574,1.,y);
  float animated=motion*smoothstep(0.,1.3,time);
  vec2 p=vec2(uv.x,y);
  // Decreasing path progress carries identifiable crests LEFT and DOWN from offshore to sand.
  float travel=waveDistance(p),clock=time*.205;
  float coast=landingY(p);
  float distortion=(turbulence(vec2(p.x*18.,p.y*24.))- .5)*.055;
  float cycle=fract(travel*3.+clock+distortion+.5)-.5;
  float crest=exp(-pow(cycle/.036,2.));
  float face=exp(-pow((cycle+.062)/.060,2.));
  float trail=smoothstep(-.012,.035,cycle)*(1.-smoothstep(.22,.34,cycle));
  float roll=smoothstep(.594,.70,y);
  // A quieter moving underpainting prevents the source image's frozen whitecaps
  // from competing with the new crests. Land, buildings and sky stay untouched.
  float phase=fract(time*.11),other=fract(phase+.5),blend=abs(phase*2.-1.);
  vec2 flow=normalize(vec2(3.,1.))*.075*nearWater;
  vec2 advected=uv+flow*phase;
  vec3 sampleA=readArt(advected),sampleB=readArt(uv+flow*other);
  vec3 moving=mix(sampleA,sampleB,blend);
  float luma=dot(moving,vec3(.21,.72,.07));
  vec3 turquoise=mix(vec3(.024,.31,.40),vec3(.13,.64,.64),nearWater);
  vec3 water=mix(moving,turquoise*(.81+luma*.42),.78);
  float ripples=turbulence(vec2(p.x*80.+time*1.2,p.y*92.-time*.4));
  water+=vec3(.045,.10,.10)*(ripples-.45);
  water=mix(water,vec3(.025,.37,.43),face*.31*roll);
  water+=vec3(.09,.23,.22)*crest*.55*roll;
  // Broken foam has large open cells, smaller streaks and a broad dissipating wake.
  vec2 foamUv=vec2(p.x*46.+time*1.5,p.y*64.-time*.7);
  vec2 cellularUV=vec2(p.x*9.,p.y*13.)+vec2(time*.025,-time*.012);
  float age=smoothstep(.025,.31,cycle);
  float lace=shoreBreakFoam(cellularUV,.70,.86);
  float foam=shoreBreakFoam(cellularUV,age,clamp(crest*.96+trail*.76,0.,1.))*roll;
  water=mix(water,vec3(.87,.96,.91),foam*.94);
  // Each front reaches the shoreline before its wash surges onto the sand.
  float shoreTravel=waveDistance(vec2(shore(y),y));
  float shorePhase=fract(clock+shoreTravel*3.);
  float surge=smoothstep(0.,.11,shorePhase)*(1.-smoothstep(.15,.85,shorePhase));
  float runup=.028*surge*smoothstep(.61,.88,y);
  float edge=uv.x-shore(y)+runup;
  float sea=smoothstep(-.002,.006,edge)*smoothstep(.575,.612,y);
  float shallows=1.-smoothstep(.0,.055,uv.x-shore(y));
  water=mix(water,mix(base,vec3(.29,.70,.68),.30),shallows*.55);
  float washEdge=exp(-pow(edge/.0045,2.))*surge;
  float washLace=(1.-smoothstep(.0,.05,edge))*surge*lace*.6;
  water=mix(water,vec3(.94,.98,.92),clamp(washEdge*.85+washLace,0.,.94));
  vec3 color=mix(base,water,sea*animated);
  // The open sky is the farthest part of the depth mesh. Clouds drift slowly
  // through it, independently of the foreground foliage and faster surf cycle.
  float skyFloor=mix(.485,.565,smoothstep(.62,.71,uv.x));
  float skyMask=smoothstep(.49,.59,uv.x)*(1.-smoothstep(skyFloor-.022,skyFloor,y));
  float cloudPhase=fract(time/80.),cloudOther=fract(cloudPhase+.5);
  float cloudBlend=abs(cloudPhase*2.-1.);
  vec2 cloudFlow=vec2(-.036,.002);
  vec3 sky=mix(readArt(uv+cloudFlow*cloudPhase),readArt(uv+cloudFlow*cloudOther),cloudBlend);
  color=mix(color,sky,skyMask*cloudMotion*smoothstep(0.,2.,time));
  // Each palm crown has a separate wind phase; broad banana leaves flutter lower down.
  vec2 sway=windPatch(p,vec2(.322,.085),vec2(.125,.18),.3,.0036)
    +windPatch(p,vec2(.408,.25),vec2(.090,.15),1.6,.0030)
    +windPatch(p,vec2(.455,.405),vec2(.075,.12),2.9,.0023)
    +windPatch(p,vec2(.085,.41),vec2(.081,.135),.9,.0022)
    +windPatch(p,vec2(.158,.535),vec2(.067,.065),2.1,.0018);
  color=mix(color,readArt(uv+sway*animated),clamp(length(sway)*4000.,0.,1.)*(1.-wet)*animated);
  float alpha=1.;
  if(overlay>.5){
   // Same animated water, drawn over lower legs only, with a crest-driven waterline.
   float bathers=max(max(1.-smoothstep(.018,.027,abs(uv.x-.62)),1.-smoothstep(.018,.027,abs(uv.x-.72))),max(1.-smoothstep(.018,.027,abs(uv.x-.80)),1.-smoothstep(.018,.027,abs(uv.x-.88))));
   float waterline=.825-(crest*.018+trail*.012)*roll*animated;
   alpha=bathers*smoothstep(waterline,waterline+.004,y)*sea;
   if(alpha<.002)discard;
  }
  gl_FragColor=vec4(color,alpha);
  #include <colorspace_fragment>
 }`});
const painting=new T.Mesh(geometry,material);painting.name='Original illustrated beach projected in depth';painting.frustumCulled=false;scene.add(painting);
const legWaterMaterial=material.clone();legWaterMaterial.uniforms={...uniforms,overlay:{value:1}};legWaterMaterial.transparent=true;legWaterMaterial.depthWrite=false;legWaterMaterial.depthTest=false;
const legWater=new T.Mesh(geometry,legWaterMaterial);legWater.renderOrder=20;legWater.frustumCulled=false;scene.add(legWater);
scene.add(new T.HemisphereLight(0xbed4ff,0xe1c897,1.3));const sun=new T.DirectionalLight(0xffe4c1,2.8);sun.position.set(-5,8,8);scene.add(sun);
function anchor(u:number,v:number,z:number){const scale=(distance-z)/distance;return new T.Vector3((u-.5)*160/9*scale,(.5-v)*10*scale,z);}
const results=new URLSearchParams(location.search).get('presentation')==='home'?undefined:createBeachStageResults(host,anchor(.30,.765,3.0));if(results)scene.add(results.root);
const crowdPositions=[[.12,.815,'bikini',8],[.20,.805,'bikini',11],[.62,.845,'bikini',14],[.72,.85,'pro',17],[.80,.85,'bikini',20],[.88,.845,'bikini',23]] as const;
const guests:Guest[]=crowdPositions.map(([u,v,role,seed])=>{const a=anchor(u,v,depthAt(u,v)+(u>.5?-.4:.4));return{x:a.x,y:a.y,z:a.z,role,seed,skin:[0xd2a178,0xb27b59,0xf1c298][seed%3],shirt:[0xe77362,0xf1c35b,0xc6335d,0x2d8794,0x487cbd][seed%5]};});
const crowd=createLicensedFinishCrowd(guests,{movement:'beach'});scene.add(crowd.root);
// A faint contact shadow anchors each optional actor to the painted stage floor.
const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;const ctx=shadowCanvas.getContext('2d')!;
const gradient=ctx.createRadialGradient(64,64,2,64,64,60);gradient.addColorStop(0,'rgba(37,33,64,.28)');gradient.addColorStop(1,'rgba(37,33,64,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
const shadowMap=new T.CanvasTexture(shadowCanvas),shadowMat=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,toneMapped:false});
const shadowGeo=new T.PlaneGeometry(.75,.14),shadows=new T.Group();scene.add(shadows);
for(const guest of guests){const shadow=new T.Mesh(shadowGeo,shadowMat);shadow.position.set(guest.x,guest.y+.035,guest.z-.02);shadows.add(shadow);}
const monkey=createBeachStageMonkey();monkey.root.scale.setScalar(.36);monkey.root.position.copy(anchor(.322,.647,1.7));scene.add(monkey.root);
// Small articulated sand crabs, kept clear of the central surfer position.
const crabGeometry=new T.SphereGeometry(1,12,8);
const crabShell=new T.MeshStandardMaterial({color:0xb94e27,roughness:.72});
const crabHighlight=new T.MeshStandardMaterial({color:0xe4ac69,roughness:.8});
const crabEye=new T.MeshStandardMaterial({color:0x201b26,roughness:.4});
function crabPart(parent:T.Object3D,x:number,y:number,z:number,sx:number,sy:number,sz:number,mat:T.Material=crabShell){
 const part=new T.Mesh(crabGeometry,mat);part.position.set(x,y,z);part.scale.set(sx,sy,sz);parent.add(part);return part;
}
const crabs=[[.235,.732,0,1],[.076,.884,2.2,.8],[.408,.672,4.8,.7]].map(([u,v,phase,size])=>{
 const root=new T.Group();root.scale.setScalar(size);root.rotation.x=.38;scene.add(root);
 crabPart(root,0,.06,0,.105,.046,.065);crabPart(root,0,.084,.013,.08,.022,.052,crabHighlight);
 const legs:T.Group[]=[];const claws:T.Group[]=[];
 for(const side of [-1,1]){
  for(let i=0;i<4;i++){
   const joint=new T.Group();joint.position.set(side*.074,.05,(i-1.5)*.033);root.add(joint);legs.push(joint);
   const upper=crabPart(joint,side*.054,-.008,0,.062,.01,.01);upper.rotation.z=-side*.23;
   const lower=crabPart(joint,side*.105,-.031,0,.044,.008,.009);lower.rotation.z=side*.65;
  }
  const claw=new T.Group();claw.position.set(side*.1,.065,.068);root.add(claw);claws.push(claw);
  crabPart(claw,side*.025,.015,.009,.047,.023,.026);
  crabPart(claw,side*.058,.033,.021,.029,.009,.012,crabHighlight);
  crabPart(claw,side*.058,.009,.021,.027,.009,.012,crabHighlight);
  crabPart(root,side*.044,.118,.052,.009,.027,.009,crabHighlight);
  crabPart(root,side*.044,.14,.054,.012,.012,.012,crabEye);
 }
 return{root,u,v,phase,size,legs,claws};
});
function animateCrabs(t:number){for(const c of crabs){
 const cycle=t*.6+c.phase,walk=Math.max(0,Math.sin(cycle));
 const u=c.u+Math.sin(cycle)*.024,v=c.v+Math.sin(cycle*.7)*.002;
 c.root.position.copy(anchor(u,v,depthAt(u,v)+.32));
 c.legs.forEach((leg,i)=>{leg.rotation.y=Math.sin(t*13+c.phase+i*Math.PI*.7)*.3*walk;leg.rotation.z=Math.cos(t*13+i*Math.PI)*.12*walk;});
 c.claws.forEach((claw,i)=>{claw.rotation.z=Math.sin(t*1.8+c.phase+i)*.22;});
}}
const audio=new Audio('/audio/beach/coastal-ambience.mp3');audio.loop=true;audio.volume=.32;
let time=0,last=performance.now(),raf=0,disposed=false,playing=true,parallax=true,people=true;
const pointer=new T.Vector2(),current=new T.Vector2();
const motion=document.querySelector<HTMLButtonElement>('#motion')!,peopleButton=document.querySelector<HTMLButtonElement>('#people')!,sound=document.querySelector<HTMLButtonElement>('#sound')!,explore=document.querySelector<HTMLButtonElement>('#explore')!;
function setMotion(){motion.textContent=playing?'Pause':'Play';motion.setAttribute('aria-pressed',String(playing));}setMotion();motion.onclick=()=>{playing=!playing;setMotion();};
explore.textContent='Parallax on';explore.setAttribute('aria-pressed','true');explore.onclick=()=>{parallax=!parallax;explore.textContent=parallax?'Parallax on':'Parallax off';explore.setAttribute('aria-pressed',String(parallax));};
peopleButton.onclick=()=>{people=!people;crowd.root.visible=shadows.visible=legWater.visible=people;peopleButton.setAttribute('aria-pressed',String(people));};
sound.onclick=async()=>{if(audio.paused){try{await audio.play();sound.textContent='Sound on';sound.setAttribute('aria-pressed','true');}catch{loadError='Audio unavailable';}}else{audio.pause();sound.textContent='Sound off';sound.setAttribute('aria-pressed','false');}};
document.querySelector<HTMLButtonElement>('#fullscreen')!.onclick=()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen();};
const switcher=document.querySelector<HTMLSelectElement>('#scene-switcher');if(switcher){switcher.value='ill-v3';switcher.onchange=()=>{const url=new URL(location.href);url.searchParams.set('scene',switcher.value);location.href=url.href;};}
const versions=document.createElement('button');versions.id='scene-version';versions.textContent='Scene: Ill v3 · 2.5D';versions.title='Switch to preserved Illustrated';document.querySelector('nav')!.append(versions);
versions.onclick=()=>{const url=new URL(location.href);url.searchParams.delete('scene');location.href=url.href;};
const artButton=document.createElement('button');artButton.id='art-motion';artButton.textContent='Wave layers on';artButton.setAttribute('aria-pressed','true');document.querySelector('nav')!.append(artButton);
const cloudButton=document.createElement('button');cloudButton.id='cloud-motion';cloudButton.textContent='Cloud drift on';cloudButton.setAttribute('aria-pressed','true');document.querySelector('nav')!.append(cloudButton);
cloudButton.onclick=()=>{uniforms.cloudMotion.value=1-uniforms.cloudMotion.value;cloudButton.textContent=uniforms.cloudMotion.value?'Cloud drift on':'Cloud drift off';cloudButton.setAttribute('aria-pressed',String(Boolean(uniforms.cloudMotion.value)));};
artButton.onclick=()=>{uniforms.motion.value=1-uniforms.motion.value;artButton.textContent=uniforms.motion.value?'Wave layers on':'Original still';artButton.setAttribute('aria-pressed',String(Boolean(uniforms.motion.value)));};
function move(event:PointerEvent){const rect=host.getBoundingClientRect();pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);}
function leave(){pointer.set(0,0);}host.addEventListener('pointermove',move);host.addEventListener('pointerleave',leave);
function resize(){const w=Math.min(innerWidth,innerHeight*16/9),h=w*9/16;host.style.width=`${w}px`;host.style.height=`${h}px`;renderer.setSize(w,h);}window.addEventListener('resize',resize);resize();
document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden)audio.pause();});
function frame(now:number){if(disposed)return;const dt=Math.min(.05,(now-last)/1000);last=now;if(playing&&!document.hidden)time+=dt;
 const target=parallax?pointer:new T.Vector2();current.lerp(target,1-Math.exp(-dt*5));camera.position.set(current.x*.12,current.y*.065,distance);camera.lookAt(current.x*.02,current.y*.01,0);
 uniforms.time.value=time;crowd.update(time,.35+.15*Math.sin(time*.7));monkey.update(time);animateCrabs(time);results?.update(time);renderer.render(scene,camera);
 host.dataset.scene='ill-v3';host.dataset.renderer='illustrated-2.5d';host.dataset.source=source;host.dataset.ready=String(artReady&&crowd.ready);host.dataset.time=time.toFixed(2);host.dataset.parallax=String(parallax);host.dataset.parallaxOffset=current.toArray().map(v=>v.toFixed(3)).join(',');host.dataset.water='ShoreBreak-cellular-foam-travelling-crests-swash';host.dataset.waveDirection='outer-sea-left-and-down-to-sand';host.dataset.animated='monkey,crabs,humans,waves,banana-palms,palm-fronds';host.dataset.clouds=uniforms.cloudMotion.value?'drift-and-depth-parallax':'still';host.dataset.monkeyReady=String(monkey.ready);host.dataset.crabPositions=crabs.map(c=>c.root.position.x.toFixed(3)).join(',');
 status.hidden=artReady&&crowd.ready&&!loadError;if(!status.hidden)status.textContent=loadError||'Loading illustrated stage…';raf=requestAnimationFrame(frame);
}raf=requestAnimationFrame(frame);
function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);audio.pause();host.removeEventListener('pointermove',move);host.removeEventListener('pointerleave',leave);window.removeEventListener('resize',resize);results?.dispose();crowd.dispose();monkey.dispose();crabGeometry.dispose();crabShell.dispose();crabHighlight.dispose();crabEye.dispose();geometry.dispose();material.dispose();legWaterMaterial.dispose();texture.dispose();shoreFoam.dispose();shadowMap.dispose();shadowGeo.dispose();shadowMat.dispose();renderer.dispose();}
window.addEventListener('pagehide',dispose,{once:true});if(import.meta.hot)import.meta.hot.dispose(dispose);
