import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {shrubGeometry,grassGeometry,fernGeometry,plantMaterials,plantMesh,scatter} from '../plants';
import {rockMaterial,fbm3} from '../rocks';
import {createWaterfall} from '../waterfall';
import {cliffWall,rockArch,heightfield,ledgePoints,detailNoise} from './falls-kit';
import {skyEnvironment,sunLight,texture,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * Floating at water level inside a tropical grotto: tall sunlit tan-pink
 * cliffs on the left with a natural arch at the back, a twin waterfall
 * pouring beside the arch into the pool (streaky white curtains, glittering
 * droplets, foam and mist), a sandy grass slope with leaning palms and pink
 * hibiscus on the right, deep cobalt sky. The camera drifts toward the falls
 * and back on a closed path with a gentle bob; every motion is periodic.
 */
export async function grottoFalls(ctx:BuildContext):Promise<LoopScene>{
 const duration=10,fps=24,R=rng(21);
 const scene=new T.Scene();
 const sunDir=new T.Vector3(.56,.78,.28).normalize(),sunColor=new T.Color(1,.93,.84),sunI=3.2;
 // The water's highlights answer a low sun straight ahead (out of frame), so the
 // wobbly glints and stars fill the foreground as in the reference.
 const glintDir=new T.Vector3(.1,.56,-.84).normalize();
 const sky=createSky({
  zenith:new T.Color(.05,.085,.44),mid:new T.Color(.12,.18,.66),horizon:new T.Color(.38,.42,.86),below:new T.Color(.1,.16,.35),
  sunDir:glintDir,sunColor:new T.Color(60,54,46),sunSize:.014,showSun:false,sunAura:.12,
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.32;
 scene.fog=new T.Fog(new T.Color(.3,.45,1),90,320);

 const camera=new T.PerspectiveCamera(55,16/9,.05,4000);

 // Water: rippled pool, shallow pale sand near the camera, deep in the middle.
 const spectrum=waveSpectrum({seed:47,tile:8,loop:duration,minCycles:3,maxCycles:42,slope:.15,speed:.45,direction:Math.PI/2,spread:1.4});
 const absorb=new T.Vector3(.46,.1,.05);
 const caustics=createCaustics(spectrum,ctx.time,{depth:1.2,sunDir,size:1024,grid:420,dispersion:.014,maxGain:30});
 const cuFloor=causticUniforms(caustics,0,{absorb,blur:.9});
 const cuRock=causticUniforms(caustics,0,{absorb,reflect:.1,blur:1});

 const xs=(z:number)=>5.6+.035*z;// right shoreline
 const floorH=(x:number,z:number)=>{
  let y=-3.4+2.5*Math.exp(-Math.pow((z-5)/9,2))-.4*Math.exp(-Math.pow((z+24)/8,2));
  y+=(fbm3(x*.12,1,z*.12)-.5)*.6;
  const d=x-xs(z);
  const slope=d*.42+(fbm3(x*.09,7,z*.09)-.5)*2.2+(d>0?Math.min(d,16)*.0:0);
  const crest=5.8+(fbm3(x*.05,3,z*.05)-.5)*3;
  const land=Math.min(slope,crest+Math.max(0,d-16)*.08);
  const k=1/(1+Math.exp(-(land-y)*1.4));
  return y+(land-y)*k;
 };
 const sandWet=new T.Color(.62,.6,.5),sandDry=new T.Color(1,.74,.58),grassA=new T.Color(.1,.2,.02),grassB=new T.Color(.3,.4,.05);
 const terrainGeo=heightfield({x0:-30,x1:48,z0:-90,z1:24,step:.45,h:floorH,color:(x,z,y,slope,c)=>{
  if(y<.15){c.copy(sandWet);return;}
  const n=fbm3(x*.18,5,z*.18),g=smoothstep(.35,1.0,y+(n-.5)*2.6-slope*1.2);
  c.copy(sandDry).lerp(grassA.clone().lerp(grassB,fbm3(x*.5,2,z*.5)),g);
 }});
 const detail=detailNoise(5);detail.repeat.set(26,38);
 const terrainMat=withCaustics(new T.MeshStandardMaterial({vertexColors:true,map:detail,roughness:.95}),cuFloor);
 const terrain=new T.Mesh(terrainGeo,terrainMat);terrain.receiveShadow=true;scene.add(terrain);

 // Rock.
 const rockTex=await texture('/assets/terrain/textures/rock_face_03.webp');
 const rockMat=withCaustics(rockMaterial(rockTex,{scale:.22,color:new T.Color(2.45,2.35,2.3),moss:.5,mossColor:new T.Color(.06,.14,.025),normalStrength:1.8}),cuRock);rockMat.vertexColors=true;
 const rocks:T.Mesh[]=[];
 const addRock=(g:T.BufferGeometry)=>{const m=new T.Mesh(g,rockMat);m.castShadow=m.receiveShadow=true;scene.add(m);rocks.push(m);return m;};
 const strata={depth:.9,spacing:2.1};
 const leftCliff=cliffWall({seed:3,path:[[-5,16],[-6.2,4],[-8.2,-8],[-11,-19],[-14.5,-29.5],[-16.5,-33]],face:1,
  height:(u,len)=>24+3*Math.sin(u*.21)-9*Math.max(0,(u-len+14)/14),bottom:-4,plateau:7,rim:1.6,rough:.45,bulge:1.7,strata,lean:.04});
 addRock(leftCliff);
 const archGeo=rockArch({seed:5,center:new T.Vector3(-11.6,0,-31.6),across:new T.Vector3(1,0,.1),span:4.6,rise:4.4,radius:1.7,depth:2.4,rough:.4,strata:{depth:.35,spacing:1.9}});
 addRock(archGeo);
 const lintel=cliffWall({seed:8,path:[[-18,-31.8],[-12,-30.6],[-6.5,-29.8]],face:1,height:u=>12.5+Math.sin(u*.6)*.8,bottom:6.2,plateau:6,rim:1.2,rough:.4,bulge:.9,strata,lean:.02});
 addRock(lintel);
 // Back wall behind the falls: a notch where the water pours over.
 const fallsX=[-5.7,-3.05],notch=(x:number)=>Math.max(...fallsX.map(f=>Math.exp(-Math.pow((x-f)/1.3,2))));
 const backPath:[number,number][]=[[-8.5,-30.2],[-2,-30.4],[4,-29.4],[9.5,-26.5],[14,-21.5],[18,-15]];
 const backWall=cliffWall({seed:11,path:backPath,face:1,height:u=>{const x=-8.5+u*.98;return 10.6+Math.sin(u*.35)*.6-.9*notch(x)-Math.max(0,u-16)*.25;},bottom:-4,plateau:7,rim:1.1,rough:.4,bulge:1.1,strata,lean:.03,
  offset:(u,y)=>{const x=-8.5+u*.98;return -1.1*notch(x)*smoothstep(10.5,7,y);}});
 addRock(backWall);

 // Light.
 const light=sunLight(sunDir,sunColor,sunI,new T.Vector3(-1,4,-12),42,4096);scene.add(light,light.target);
 // Warm bounce from the sunlit cliffs and sand, so faces turned from the sun stay tan-pink.
 const fill=new T.DirectionalLight(new T.Color(1,.82,.55),.85);fill.position.set(-.3,.45,1);scene.add(fill);

 // Falls: twin curtains.
 const ambient=new T.Color(.2,.28,.55).multiplyScalar(.9);
 const falls=[{x:fallsX[0],w:2.4,seed:1},{x:fallsX[1],w:1.9,seed:2}].map(f=>{
  const lipY=10.6+Math.sin((f.x+8.5)/.98*.35)*.6-.9-.15;
  const wf=createWaterfall({seed:f.seed,lip:new T.Vector3(f.x,lipY,-30.1+(f.x+8.5)*-.02),dir:new T.Vector3(.03,0,1),width:f.w,level:0,throw:.9,spread:.3,speed:.62,
   foam:new T.Color(.95,.97,1),glass:new T.Color(.5,.75,.78),opacity:.97,
   sparkle:{density:.45,intensity:70,color:new T.Color(1,.82,.88)},drops:{count:160,size:.03,intensity:22},
   splash:{radius:1.6,height:1.6,droplets:140,foamRadius:4.2,foamOpacity:.95},mist:{count:34,size:3.4,opacity:.13,rise:4.5,drift:new T.Vector3(1.2,0,1.5)},
   light:{dir:sunDir,color:sunColor.clone().multiplyScalar(sunI),ambient},viewHeight:ctx.height},ctx.time,duration);
  scene.add(wf.group);return wf;
 });

 // Plants.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(-.9,0,.35).normalize(),.28);
 const sun={dir:sunDir,color:sunColor};
 const mats=plantMaterials(sway,sun,{translucency:.6});
 const lush={dark:new T.Color(.012,.075,.006),light:new T.Color(.13,.36,.025)};
 const canopy=shrubGeometry({seed:12,radius:2.6,height:1.8,leaves:900,leafSize:.62,...lush,sway:.06}).leaves;
 const clump=shrubGeometry({seed:14,radius:1,height:.8,leaves:420,leafSize:.36,...lush,sway:.1}).leaves;
 const cliffTop:{p:T.Vector3;ry:number;s:number}[]=[],ledges:{p:T.Vector3;ry:number;s:number}[]=[];
 const rimFilter=(g:T.BufferGeometry)=>(p:T.Vector3,n:T.Vector3)=>n.y>.8?1:.4;
 for(const [g,count,minY] of [[leftCliff,70,12],[lintel,22,9],[backWall,60,7]] as const){
  for(const q of ledgePoints(g,{seed:count*3+minY,minUp:.72,count,minY,filter:rimFilter(g)}))cliffTop.push({p:q.p.addScaledVector(q.n,-.3),ry:R()*6.28,s:.7+R()*.7});
  for(const q of ledgePoints(g,{seed:count*7+1,minUp:.45,count:Math.round(count*.9),minY:1.2,maxY:minY-.5}))ledges.push({p:q.p,ry:R()*6.28,s:.35+R()*.5});
 }
 scene.add(plantMesh(scatter(canopy,cliffTop),mats),plantMesh(scatter(clump,ledges),mats));

 // Right slope: hibiscus, ferns, grass, palms.
 const onGround=(x:number,z:number,dy=0)=>new T.Vector3(x,floorH(x,z)+dy,z);
 const hib=shrubGeometry({seed:31,radius:1.5,height:1.15,leaves:900,leafSize:.3,flowers:60,flowerSize:.13,...lush,petal:new T.Color(1,.45,.55),throat:new T.Color(.9,.12,.3),sway:.14});
 const hibPlace:{p:T.Vector3;ry:number;s:number}[]=[];
 for(const [x,z,s] of [[10.5,-9,1.3],[12.5,-13.5,1.5],[9.2,-17,1.2],[13,-19.5,1.4],[11,-23,1.1],[15.5,-8,1.4],[16.5,-15,1.5],[14.5,-26,1.2],[8.5,-4,1],[18,-3,1.3]] as const)
  hibPlace.push({p:onGround(x,z,-.2),ry:R()*6.28,s});
 scene.add(plantMesh(scatter(hib.leaves,hibPlace),mats),plantMesh(scatter(hib.flowers!,hibPlace),mats));
 const backBush:{p:T.Vector3;ry:number;s:number}[]=[];
 for(let i=0;i<26;i++){const x=15+R()*20,z=-28+R()*34;backBush.push({p:onGround(x,z,-.5),ry:R()*6.28,s:1+R()*.8});}
 scene.add(plantMesh(scatter(canopy,backBush),mats));
 const ferns:{p:T.Vector3;ry:number;s:number}[]=[];
 for(let i=0;i<40;i++){const z=-26+R()*30,x=xs(z)+3+R()*9;ferns.push({p:onGround(x,z,-.05),ry:R()*6.28,s:.7+R()*.7});}
 scene.add(plantMesh(scatter(fernGeometry({seed:8,leaves:16,length:1.1,width:.15,...lush}),ferns),mats));
 const tufts:T.Vector3[]=[];
 for(let i=0;i<2600;i++){const z=-27+R()*36,x=xs(z)+1+R()*14,p=onGround(x,z);if(p.y>.9&&fbm3(x*.18,5,z*.18)>.42)tufts.push(p);}
 scene.add(plantMesh(grassGeometry(tufts,{seed:2,bladesPerTuft:8,height:.34,dark:new T.Color(.03,.13,.01),light:new T.Color(.2,.46,.04)}),mats));
 for(const [i,d] of ([[11.5,-6,12.5,4.6,-2.6],[14,-12,11,4,-2.9],[10,-15.5,9.5,3.4,-2.4],[17,-4,13.5,3.2,-2.2],[16,-20,10,2.8,-2.8]] as const).entries()){
  const [x,z,h,lean,ld]=d;
  const palm=createPalm({seed:200+i*13,height:h,lean,leanDir:Math.PI+ld*.12+(R()-.5)*.4,bow:h*.08,fronds:16+Math.floor(R()*4),frondLength:h*.4,
   leafDark:new T.Color(.012,.08,.008),leafLight:new T.Color(.16,.42,.02),oldFronds:.12,trunkColor:new T.Color(1.15,1,.85)},sway,sun);
  palm.position.copy(onGround(x,z,-.1));scene.add(palm);
 }

 // Water surface.
 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.004,.045,.15),refraction:.03,mirrorDistort:.05,glint:22,glintPower:3200,sheen:.8,sheenPower:260,glintSpread:12,
  reflectivity:.72,glitter:{size:.022,tilt:.35,amount:.03,intensity:140,power:2400}},{dir:glintDir,color:new T.Color(1,.92,.86)});
 const surface=new T.Mesh(new T.PlaneGeometry(900,900).rotateX(-Math.PI/2),water);scene.add(surface);

 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:1.0,bloom:.08,stars:.75,starThreshold:3,starLength:.35,halation:.45,softFocus:.3,saturation:1.22,split:.07,shadowTint:new T.Color(.52,.46,.3),highlightTint:new T.Color(1,.72,.6),lift:new T.Color(.012,.012,.004),haze:0,vignette:.34,aberration:.002},
  update(t){
   // Drift toward the falls and back, with a slow sideways sway and a bob.
   const k=(1-loopCos(t,duration))/2;
   camera.position.set(.9*loopSin(t,duration),.55+.06*loopSin(t,duration,2,.6),6-5.5*k);
   camera.lookAt(-1.4+.8*loopSin(t,duration,1,.9),4.3+.25*loopSin(t,duration,1,2.2),-30);
   camera.rotateZ(.012*loopSin(t,duration,1,1.4));
   sky.mesh.position.copy(camera.position);
   void falls;
  }};
}

function smoothstep(a:number,b:number,x:number){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}
