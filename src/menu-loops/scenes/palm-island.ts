import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {shrubGeometry,grassGeometry,fernGeometry,plantMaterials,plantMesh,scatter} from '../plants';
import {fbm3} from '../rocks';
import {heightfield,detailNoise} from './falls-kit';
import {skyEnvironment,sunLight,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';
import {matte} from './cobalt-kit';

/**
 * A lone desert island: a tuft of coconut palms over a mound of flowering
 * shrubs on a rim of white-pink sand, alone on a glassy lagoon under a deep
 * cobalt sky. Clear turquoise shallows in front (caustics on pale sand)
 * deepen to cobalt; the island mirrors in the ripples and the water
 * sparkles. The camera drifts on a slow closed arc in front of the island.
 */
export async function palmIsland(ctx:BuildContext):Promise<LoopScene>{
 const duration=12,fps=24,R=rng(30);
 const scene=new T.Scene();
 // Key light from behind the camera, left and fairly high: warm late-afternoon gold.
 const sunDir=new T.Vector3(-.6,.58,.55).normalize(),sunColor=new T.Color(1,.72,.62),sunI=6.5;
 const sky=createSky({
  zenith:new T.Color(.03,.05,.21),mid:new T.Color(.1,.2,.66),horizon:new T.Color(.32,.38,.85),glow:new T.Color(.6,.5,.7),glowHeight:.02,below:new T.Color(.03,.1,.3),
  sunDir,sunColor:new T.Color(50,44,36),sunSize:.014,showSun:true,sunAura:.1,
  clouds:{cover:.22,base:600,top:1300,scale:1/600,density:.1,lit:new T.Color(2.2,1.75,1.7),shade:new T.Color(.75,.62,.85),churn:.08,silver:.4,fade:60000,steps:56,offset:new T.Vector2(900,300)},
 },ctx.time,duration);
 // Only a few small puffs low on the horizon.
 sky.material.fragmentShader=sky.material.fragmentShader.replace('if(uClouds>.5&&d.y>.004){','if(uClouds>.5&&d.y>.004&&d.y<.05){')
  .replace('c=mix(uHorizon,c,smoothstep(0.,.32,e));','c=mix(uHorizon,c,smoothstep(0.,.16,e));')
  .replace('col=col*tr+acc;','col=mix(col,col*tr+acc,smoothstep(.05,.02,d.y));');
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.3;

 const camera=new T.PerspectiveCamera(32,16/9,.05,8000);

 const island=new T.Vector2(0,-64);
 const RX=21,RZ=9.5;
 const spectrum=waveSpectrum({seed:31,tile:6,loop:duration,minCycles:3,maxCycles:110,slope:.2,speed:.5,direction:Math.PI*.5,spread:2});
 const absorb=new T.Vector3(.5,.2,.07);
 const caustics=createCaustics(spectrum,ctx.time,{depth:2.4,sunDir,size:1024,grid:440,dispersion:.012,maxGain:30});
 const cu=causticUniforms(caustics,0,{absorb,blur:1});

 // Lagoon floor and island in one heightfield: pale sand shallows by the camera,
 // a deeper blue channel, then the island's reef flat and beach.
 const di=(x:number,z:number)=>{const a=Math.atan2((z-island.y)/RZ,(x-island.x)/RX);
  const wob=1+(fbm3(Math.cos(a)*1.3+4,0,Math.sin(a)*1.3+2)-.5)*.32;return Math.hypot((x-island.x)/RX,(z-island.y)/RZ)/wob;};
 // Flat white beach round the rim, then a grassy rise to the shrub-covered crown.
 const isl=(d:number)=>d<1?.12+.35*smoothstep(1,.8,d)+2.3*smoothstep(.82,.25,d):.12-(d-1)*7;
 const floorH=(x:number,z:number)=>{
  const n=(fbm3(x*.05,1,z*.05)-.5);
  const deep=1-Math.exp(-Math.max(0,-z-14)/9);
  let y=-1.3-deep*3.6+n*.7;
  y=Math.max(y,isl(di(x,z)));
  return y;
 };
 const sandC=new T.Color(1,.63,.67),grassC=new T.Color(.17,.3,.03),shadeC=new T.Color(.06,.09,.015);
 const geo=heightfield({x0:-170,x1:170,z0:-240,z1:40,step:1.4,h:floorH,color:(x,z,y,sl,c)=>{
  const d=di(x,z),k=.86+.28*fbm3(x*.25,2,z*.25);
  c.copy(sandC).multiplyScalar(k);
  if(y>-.05&&y<.25)c.multiplyScalar(.82+.18*Math.min(1,Math.max(0,(y+.05)/.3)));
  c.lerp(grassC,smoothstep(.76,.66,d));c.lerp(shadeC,smoothstep(.55,.4,d));
 }});
 const detail=detailNoise(21);detail.repeat.set(70,70);
 const ground=new T.Mesh(geo,withCaustics(new T.MeshStandardMaterial({vertexColors:true,map:detail,roughness:.95}),cu));
 ground.receiveShadow=true;ground.castShadow=true;scene.add(ground);
 const at=(x:number,z:number)=>new T.Vector3(x,floorH(x,z),z);

 // Plants.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(.9,0,.35).normalize(),.3);
 const sun={dir:sunDir,color:sunColor};
 const mats=plantMaterials(sway,sun,{translucency:.7,roughness:.5});matte(mats.color,.3);
 const lush={dark:new T.Color(.05,.1,.02),light:new T.Color(.38,.6,.2)};
 const shrub=shrubGeometry({seed:41,radius:2.4,height:2,leaves:1500,leafSize:.4,flowers:7,flowerSize:.1,petal:new T.Color(1,.95,.82),throat:new T.Color(1,.78,.3),...lush,sway:.07});
 const shrubSmall=shrubGeometry({seed:43,radius:1.3,height:1,leaves:600,leafSize:.3,flowers:10,flowerSize:.09,petal:new T.Color(1,.97,.9),throat:new T.Color(.95,.8,.35),...lush,sway:.09});
 const big:{p:T.Vector3;ry:number;s:number}[]=[],small:typeof big=[],ferns:typeof big=[],tufts:T.Vector3[]=[];
 for(let i=0;i<4000&&big.length<64;i++){
  const x=island.x+(R()-.5)*2*RX,z=island.y+(R()-.5)*2*RZ,d=di(x,z);
  if(d>.64)continue;
  const back=smoothstep(island.y+4,island.y-5,z);
  const p=at(x,z);p.y+=-1+back*.9+R()*.5;big.push({p,ry:R()*6.28,s:.5+.35*(1-d)+.25*back+R()*.35});
 }
 for(let i=0;i<4000&&small.length<40;i++){
  const x=island.x+(R()-.5)*2*RX,z=island.y+(R()-.5)*2*RZ,d=di(x,z);
  if(d<.45||d>.66||R()<.4)continue;
  small.push({p:at(x,z).add(new T.Vector3(0,-.15,0)),ry:R()*6.28,s:.6+R()*.5});
 }
 for(let i=0;i<4000&&ferns.length<34;i++){
  const x=island.x+(R()-.5)*2*RX,z=island.y+(R()-.5)*2*RZ,d=di(x,z);
  if(d<.5||d>.72)continue;
  ferns.push({p:at(x,z),ry:R()*6.28,s:.8+R()*.6});
 }
 for(let i=0;i<40000&&tufts.length<1600;i++){
  const x=island.x+(R()-.5)*2*RX,z=island.y+(R()-.5)*2*RZ,d=di(x,z);
  if(d<.45||d>.75)continue;tufts.push(at(x,z));
 }
 const tall:typeof big=[];
 for(let i=0;i<400&&tall.length<9;i++){
  const x=island.x+(R()-.5)*2*RX,z=island.y+(R()-.5)*2*RZ,d=di(x,z);
  if(d>.5||z>island.y-1)continue;tall.push({p:at(x,z).add(new T.Vector3(0,-.4+R()*.6,0)),ry:R()*6.28,s:.7+R()*.4});
 }
 scene.add(plantMesh(scatter(shrubGeometry({seed:47,radius:2.8,height:3.2,leaves:1700,leafSize:.42,dark:lush.dark,light:new T.Color(.16,.28,.02),sway:.06}).leaves,tall),mats));
 scene.add(plantMesh(scatter(shrub.leaves,big),mats),plantMesh(scatter(shrub.flowers!,big),mats));
 scene.add(plantMesh(scatter(shrubSmall.leaves,small),mats),plantMesh(scatter(shrubSmall.flowers!,small),mats));
 scene.add(plantMesh(scatter(fernGeometry({seed:9,leaves:16,length:1.1,width:.14,...lush}),ferns),mats));
 const grassMats=plantMaterials(sway,sun,{translucency:.2,roughness:.9,key:'matte'});matte(grassMats.color,.3);
 scene.add(plantMesh(grassGeometry(tufts,{seed:3,bladesPerTuft:10,height:.35,dark:new T.Color(.03,.055,.006),light:new T.Color(.18,.3,.03)}),grassMats));

 // Palms: a loose cluster, leaning out from the island's centre.
 type P={x:number;z:number;h:number;lean:number;bow?:number;dir?:number};
 const palms:P[]=[
  {x:-17,z:-63.5,h:7,lean:3},{x:-14,z:-66,h:10,lean:2.6},{x:-11.5,z:-61.5,h:7.5,lean:2.2,dir:.4},{x:-9,z:-67,h:11.5,lean:2.4},
  {x:-6.2,z:-63.5,h:9,lean:2.2,dir:2.2},{x:-3.5,z:-67.5,h:12,lean:1.4},{x:-.6,z:-62.5,h:8,lean:2,dir:1.2},{x:2,z:-66,h:10.5,lean:1.8},
  {x:4.6,z:-62,h:9.5,lean:2.2,dir:1.9},{x:7,z:-66.5,h:11,lean:2.2},{x:9.6,z:-63,h:7.5,lean:2.4},{x:12,z:-67,h:10,lean:2.6,dir:.9},
  {x:14.4,z:-63.5,h:8,lean:2.8},{x:17,z:-65,h:7,lean:3.2},
 ];
 for(const [i,d] of palms.entries()){
  const dir=d.dir??Math.atan2((d.z-island.y)*.5+1.5,(d.x-island.x)*1.4+(R()-.5)*3);
  const palm=createPalm({seed:500+i*17,height:d.h,lean:d.lean,leanDir:dir,bow:d.h*.07,fronds:19+Math.floor(R()*4),frondLength:d.h*.46,
   leafDark:new T.Color(.035,.085,.006),leafLight:new T.Color(.5,.76,.3),oldFronds:0,trunkColor:new T.Color(1.9,1.6,1.25),trunkRadius:.19},sway,sun);
  outsideTrunk(palm);
  // Leaves lose the grey-blue sky sheen (keeps the shaded fronds a deep saturated green).
  palm.traverse(o=>{if(o instanceof T.Mesh&&!(o.material as T.MeshStandardMaterial).bumpMap)matte(o.material as T.MeshStandardMaterial,.3);});
  palm.position.copy(at(d.x,d.z)).setY(floorH(d.x,d.z)-.1);scene.add(palm);
 }

 const light=sunLight(sunDir,sunColor,sunI,new T.Vector3(island.x,3,island.y),26,4096);scene.add(light,light.target);

 // Glints: a high sun ahead-left for the sparkles (the key light sits behind the camera).
 const glintDir=new T.Vector3(-.4,.75,-.5).normalize();
 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.035,.075,.2),refraction:.03,mirrorDistort:.05,glint:0,sheen:.4,sheenPower:120,glintSpread:20,
  reflectivity:.85,reflectTint:new T.Color(1,1.05,.95),glitter:{size:.03,tilt:.5,amount:.35,intensity:220,power:2400},slopeScale:1.5},{dir:glintDir,color:new T.Color(1,.92,.85)});
 const surface=new T.Mesh(new T.PlaneGeometry(16000,16000).rotateX(-Math.PI/2),water);scene.add(surface);

 const target=new T.Vector3(island.x,3.2,island.y);
 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:.92,bloom:.02,stars:.6,starThreshold:4.5,starLength:.3,halation:.4,softFocus:.22,saturation:1.22,split:.04,shadowTint:new T.Color(.5,.45,.3),highlightTint:new T.Color(1,.75,.8),lift:new T.Color(.006,.007,.006),bottomTint:new T.Color(.88,.88,.84),haze:0,vignette:.3,aberration:.002},
  update(t){
   camera.position.set(5*loopSin(t,duration),1.9+.08*loopSin(t,duration,2,.6),2.5*loopCos(t,duration));
   camera.lookAt(target.x+1.2*loopSin(t,duration,1,.4),target.y+.15*loopSin(t,duration,1,1.9),target.z);
   camera.rotateZ(.008*loopSin(t,duration,1,2.6));
   sky.mesh.position.copy(camera.position);
  }};
}

/** createPalm's trunk triangles wind inward (only the far, inner wall
 * survives culling); flip them so the sunlit outer face is what we see. */
export function outsideTrunk(palm:T.Object3D){
 palm.traverse(o=>{
  if(!(o instanceof T.Mesh)||!(o.material as T.MeshStandardMaterial).bumpMap)return;
  const ix=o.geometry.index!;for(let i=0;i<ix.count;i+=3){const a=ix.getX(i+1);ix.setX(i+1,ix.getX(i+2));ix.setX(i+2,a);}ix.needsUpdate=true;
 });
}

function smoothstep(a:number,b:number,x:number){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}
