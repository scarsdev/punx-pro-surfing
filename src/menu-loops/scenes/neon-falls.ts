import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {shrubGeometry,fernGeometry,plantMaterials,plantMesh,scatter} from '../plants';
import {rockGeometry,rockMaterial,fbm3} from '../rocks';
import {createWaterfall,PNOISE_GLSL} from '../waterfall';
import {cliffWall,heightfield,ledgePoints,detailNoise} from './falls-kit';
import {skyEnvironment,sunLight,texture,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * Night in a jungle canyon: waterfalls that glow (bioluminescent cyan light
 * with violet threads) pour off a rock ledge on the right and a low rock
 * bridge at the back; the pool beneath is lit from within, an electric cyan
 * caustic net wandering over its floor; dark rocks and palms in silhouette
 * rimmed with the glow; a deep violet-blue night sky with faint cloud. The
 * camera drifts slowly across the pool on a closed path.
 */
export async function neonFalls(ctx:BuildContext):Promise<LoopScene>{
 const duration=12,fps=24,R=rng(29);
 const scene=new T.Scene();
 // Moonlight from behind-left: rims the rocks and palms violet.
 const moonDir=new T.Vector3(-.45,.55,-.7).normalize(),moonColor=new T.Color(.6,.55,.9),moonI=.9;
 // The water's glints answer the glow of the falls, low and ahead.
 const glintDir=new T.Vector3(.32,.32,-.89).normalize();
 const sky=createSky({
  zenith:new T.Color(.012,.01,.17),mid:new T.Color(.035,.03,.36),horizon:new T.Color(.1,.13,.62),below:new T.Color(.02,.03,.12),
  sunDir:moonDir,sunColor:new T.Color(4,4,6),sunSize:.01,showSun:false,sunAura:.05,
  clouds:{cover:.42,base:1100,top:2400,scale:1/650,density:.06,lit:new T.Color(.2,.2,.5),shade:new T.Color(.07,.06,.22),churn:.12,silver:.4,fade:6000,steps:56,offset:new T.Vector2(-300,200)},
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.25;
 scene.fog=new T.Fog(new T.Color(.03,.03,.16),40,160);

 const camera=new T.PerspectiveCamera(56,16/9,.05,4000);

 // Water: clear and lit from below; the caustic net is drawn by the glow, not the moon.
 const spectrum=waveSpectrum({seed:33,tile:8,loop:duration,minCycles:2,maxCycles:18,slope:.3,speed:.4,direction:Math.PI*.5,spread:1.8});
 const absorb=new T.Vector3(.22,.07,.03);
 const netSun=new T.Vector3(.08,1,.15).normalize();
 const caustics=createCaustics(spectrum,ctx.time,{depth:1.4,sunDir:netSun,size:1024,grid:440,dispersion:.01,maxGain:34});
 const cuFloor=causticUniforms(caustics,0,{absorb,blur:.8});
 const cuRock=causticUniforms(caustics,0,{absorb,reflect:.2,blur:1});

 // Glow sources (falls bases): xz position, strength and reach (m); the floor glows brighter near them.
 const sources:T.Vector4[]=[];
 const glowCol=new T.Color(.45,.85,1.25);
 /** Lights a material's under-water surfaces from within: a soft cyan base plus the bright caustic net. */
 const glowNet=(m:T.MeshStandardMaterial,k:{base:number;net:number;ambient:number})=>{
  const prior=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=(sh,r)=>{prior.call(m,sh,r);
   sh.uniforms.uGlowCol={value:glowCol};sh.uniforms.uGlowK={value:new T.Vector3(k.base,k.net,k.ambient)};sh.uniforms.uSrc={value:sources};
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nuniform vec3 uGlowCol,uGlowK;uniform vec4 uSrc[${sources.length}];`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     {float below=uWaterY-vMLWorld.y;
      if(below>0.){
       vec3 cz=causticAt(vMLWorld);
       float near=uGlowK.z;
       for(int i=0;i<${sources.length};i++){vec4 s=uSrc[i];near+=exp(-distance(vMLWorld.xz,s.xy)/s.w)*s.z;}
       totalEmissiveRadiance+=uGlowCol*(uGlowK.x+uGlowK.y*pow(cz,vec3(1.7)))*near*smoothstep(0.,.25,below)*exp(-max(below-1.5,0.)*.5);
      }}`);
  };
  m.customProgramCacheKey=()=>'ml-glownet|'+key;return m;
 };

 // Pool floor and the jungle bank on the left.
 const xs=(z:number)=>-6.4+(6-z)*.13+.8*Math.sin(z*.25)-5.5*smoothstep(-6,-22,z);
 const floorH=(x:number,z:number)=>{
  let y=-1.35-.5*smoothstep(0,-14,z)+(fbm3(x*.15,1,z*.15)-.5)*.5;
  const d=xs(z)-x;
  const bank=-.3+d*.3+(fbm3(x*.08,7,z*.08)-.5)*.7;
  const land=Math.min(bank,.6+Math.max(0,d-3)*.45+(fbm3(x*.12,3,z*.12)-.5)*1.4);
  const k=1/(1+Math.exp(-(land-y)*1.6));
  return y+(land-y)*k;
 };
 const sand=new T.Color(.85,.86,.95),bed=new T.Color(.7,.78,.9),soil=new T.Color(.05,.05,.08);
 const floorGeo=heightfield({x0:-34,x1:20,z0:-70,z1:20,step:.35,h:floorH,color:(x,z,y,sl,c)=>{
  const n=fbm3(x*.3,5,z*.3);
  if(y<-.15){c.copy(bed).multiplyScalar(.85+.3*n);return;}
  c.copy(sand).lerp(soil,smoothstep(.3,1.4,y+(n-.5)*.8)).multiplyScalar(.9+.2*n);
 }});
 const detail=detailNoise(11);detail.repeat.set(36,60);
 const floorMat=glowNet(withCaustics(new T.MeshStandardMaterial({vertexColors:true,map:detail,roughness:.9}),cuFloor),{base:.05,net:.45,ambient:.12});
 const floor=new T.Mesh(floorGeo,floorMat);floor.receiveShadow=true;scene.add(floor);

 // Rock: dark, cool; the glow and the moon rim it.
 const rockTex=await texture('/assets/terrain/textures/rock_face_03.webp');
 const rockMat=glowNet(withCaustics(rockMaterial(rockTex,{scale:.12,color:new T.Color(1.05,.98,1.05),moss:.4,mossColor:new T.Color(.02,.05,.03),normalStrength:1.4}),cuRock),{base:.06,net:.4,ambient:.15});rockMat.vertexColors=true;
 const addRock=(g:T.BufferGeometry)=>{const m=new T.Mesh(g,rockMat);m.castShadow=m.receiveShadow=true;scene.add(m);return m;};
 const strata={depth:.5,spacing:2.4};

 // Right: a tall dark cliff running back, and in front of it a rock ledge the main falls pour from.
 const rightCliff=cliffWall({seed:51,path:[[12.5,14],[11,2],[11.6,-7],[13.5,-16],[13,-26],[9,-34]],face:-1,height:u=>21-10*smoothstep(8,22,u)+2*Math.sin(u*.2),bottom:-4,plateau:8,rim:1.5,rough:.45,bulge:2.4,bulgeFreq:.07,strata,lean:.04});
 addRock(rightCliff);
 // The ledge: a closed mesa with an overhanging cap across its front where three falls pour.
 const ledgeC=new T.Vector2(6.4,-13.5),ledgeTop=10;
 const ledgePath:[number,number][]=[];
 for(let k=0;k<28;k++){const a=k/28*Math.PI*2,r=1+(fbm3(Math.cos(a)*1.4+3,0,Math.sin(a)*1.4)-.5)*.3;ledgePath.push([ledgeC.x+Math.cos(a)*4.6*r,ledgeC.y+Math.sin(a)*3.2*r]);}
 const ledge=cliffWall({seed:57,path:ledgePath,closed:true,height:()=>ledgeTop,bottom:-4,plateau:5,rim:.6,rough:.4,bulge:.9,bulgeFreq:.12,strata:{depth:.35,spacing:1.6},lean:-.06});
 const ledgeMesh=addRock(ledge);
 const cap=rockGeometry({seed:58,size:new T.Vector3(6.4,1.1,4.6),roughness:.2,detail:56,frequency:.35,strata:{depth:.25,spacing:.6}});
 cap.setAttribute('color',new T.BufferAttribute(new Float32Array(cap.attributes.position.count*3).fill(.8),3));
 const capMesh=addRock(cap);capMesh.position.set(ledgeC.x-.5,ledgeTop+.3,ledgeC.y+.9);capMesh.rotation.y=.35;

 // Back: a low rock bridge across the canyon with thin falls, more cliff and jungle above it.
 const bridgeTop=(u:number)=>6.4+.6*Math.sin(u*.5)+.4*fbm3(u*.3,1,2);
 const thinX=[-6.8,-5.5,-2.6,-1.7,2.4],nearThin=(u:number)=>Math.max(...thinX.map(x=>Math.exp(-Math.pow((u-13-x)/.9,2))));
 const bridge=cliffWall({seed:61,path:[[-13,-25],[-6,-26.5],[0,-26],[6,-24.5]],face:1,height:bridgeTop,bottom:-4,plateau:4,rim:.8,rough:.4,bulge:1.4,bulgeFreq:.1,strata:{depth:.4,spacing:1.8},lean:.02,
  smooth:u=>1-.85*nearThin(u),offset:(u,y)=>-.6*nearThin(u)*smoothstep(6.5,5,y)});
 const bridgeMesh=addRock(bridge);
 const backCliff=cliffWall({seed:67,path:[[-22,-38],[-10,-42],[2,-41],[12,-34]],face:1,height:u=>12+2*Math.sin(u*.25),bottom:-4,plateau:10,rim:1.5,rough:.5,bulge:2,bulgeFreq:.06,strata,lean:.05});
 addRock(backCliff);
 // Left: a dark jungle bank rising behind the beach.
 const leftCliff=cliffWall({seed:71,path:[[-17,14],[-16,2],[-15,-10],[-14.5,-22],[-15,-32]],face:1,height:u=>5+3*smoothstep(0,20,u)+1.2*Math.sin(u*.3),bottom:-1,plateau:10,rim:2,rough:.5,bulge:2,bulgeFreq:.06,strata,lean:.18});
 addRock(leftCliff);

 // Foreground boulders: a big flat one on the left in the shallows, a few smaller.
 const boulders:[number,number,number,number,number][]=[[-4.6,1.4,2.6,.8,1.9],[-3,4.6,1.1,.45,.9],[-6.4,-5,1.5,.6,1.2],[3.6,-9.8,1.3,.8,1.1],[9,-6,1.8,1.4,1.6],[-2,-22.5,1.4,.9,1.2]];
 const bGeos=boulders.map(([x,z,sx,sy,sz],i)=>{
  const g=rockGeometry({seed:80+i,size:new T.Vector3(sx,sy,sz),roughness:.2,detail:40,flatBottom:true,frequency:.7,strata:{depth:.15,spacing:.45}});
  g.rotateY(R()*6.28).translate(x,Math.max(floorH(x,z),-1.1)+sy*.35,z);
  g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(.85),3));return g;});
 addRock(mergeGeometries(bGeos)!);

 // Moon key + a faint violet fill.
 const moon=sunLight(moonDir,moonColor,moonI,new T.Vector3(0,4,-14),40,2048);scene.add(moon,moon.target);
 const fill=new T.DirectionalLight(new T.Color(.5,.45,.9),.3);fill.position.set(.6,.4,.8);scene.add(fill);

 // Falls: a translucent water body (the kit's curtain, splash and mist, lit by its own
 // cyan glow) with a ribbon of glowing fibres laid over it: thin bright threads that
 // stream down at the water's speed, electric blue with violet strands over a dark
 // blue-violet body (bright, even cores read as neon tubes).
 const cyanLight={color:new T.Color(.2,.35,1.0),ambient:new T.Color(.1,.18,.7)};
 const glowFall=(o:{seed:number;lip:T.Vector3;dir:T.Vector3;width:number;violet:number;thin?:boolean})=>{
  const wf=createWaterfall({dir:o.dir,width:o.width,level:0,throw:o.thin?.25:.5,spread:o.thin?.12:.2,speed:.55,curl:.05,viewHeight:ctx.height,
   seed:o.seed,lip:o.lip,foam:new T.Color(.14,.16,.65),glass:new T.Color(.04,.06,.5),opacity:o.thin?.4:.5,streaks:Math.round(o.width*16),gaps:.1,glassy:.3,
   sparkle:{density:.45,intensity:14,color:new T.Color(.7,.95,1)},drops:{count:o.thin?30:120,size:.03,intensity:14},
   splash:{radius:o.thin?.5:1.2,height:o.thin?.5:1.1,droplets:o.thin?30:100,foamRadius:o.thin?1.3:3,foamOpacity:.7},
   mist:{count:o.thin?8:24,size:o.thin?2:3.2,opacity:.08,rise:o.thin?2:4,drift:new T.Vector3(-.4,0,.8)},
   light:{...cyanLight,dir:o.dir}},ctx.time,duration);
  scene.add(wf.group);
  // Fibre ribbon on the same ballistic sheet, a hair in front of it.
  const NX=Math.max(8,Math.round(o.width*10)),NY=64,pos:number[]=[],uv:number[]=[],idx:number[]=[];
  for(let j=0;j<=NY;j++){const sv=-.03+1.06*Math.pow(j/NY,1.2);for(let i=0;i<=NX;i++){const p=wf.fallPoint(i/NX*2-1,sv).addScaledVector(o.dir,.05);pos.push(p.x,p.y,p.z);uv.push(i/NX,sv);}}
  for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const a=j*(NX+1)+i,b=a+NX+1;idx.push(a,a+1,b,b,a+1,b+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  const m=new T.ShaderMaterial({
   uniforms:{uTime:ctx.time,uLoop:{value:duration},uK:{value:wf.K},uCols:{value:Math.round(o.width*(o.thin?9:7))},uSeed:{value:new T.Vector2(R()*90,R()*90)},
    uCyan:{value:new T.Color(.3,.62,2.8).multiplyScalar(o.thin?.45:.55)},uViolet:{value:new T.Color(.5,.12,1.7)},uViolK:{value:o.violet*.7}},
   vertexShader:/* glsl */`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:/* glsl */`
    ${PNOISE_GLSL}
    uniform float uTime,uLoop,uK,uCols,uViolK;uniform vec2 uSeed;uniform vec3 uCyan,uViolet;
    varying vec2 vUv;
    void main(){
     float ph=uTime/uLoop,s=vUv.y,x=vUv.x;
     // Each layer repeats a whole number of times per unit of s and scrolls whole units per loop.
     float v=s-uK*ph;
     float f1=wfNoise(vec2(x*uCols+uSeed.x,v*3.),vec2(1e3,3.));
     float f2=wfNoise(vec2(x*uCols*2.6+uSeed.y,v*7.),vec2(1e3,7.));
     float f3=wfFbm(vec2(x*uCols*.4+uSeed.y,(s-uK*2.*ph)*2.),vec2(1e3,2.));
     float fib=pow(clamp(f1*.55+f2*.55,0.,1.),4.)*3.*(.35+.9*f3);
     float edge=smoothstep(0.,.14,min(x,1.-x));
     float ends=smoothstep(-.03,.05,s)*(1.-smoothstep(.96,1.03,s));
     float hue=wfNoise(vec2(x*uCols*.6+uSeed.x*1.7,v*2.),vec2(1e3,2.));
     vec3 col=mix(uCyan,uViolet,uViolK*smoothstep(.42,.62,hue));
     gl_FragColor=vec4(col*fib*edge*ends*(.55+.75*s),1.);
    }`,
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  const ribbon=new T.Mesh(g,m);ribbon.renderOrder=3;scene.add(ribbon);
  sources.push(new T.Vector4(wf.impact.x,wf.impact.z,o.thin?.5:1.5,o.thin?2.6:4));
  return wf;
 };
 // Main falls off the ledge's front lip (raycast the displaced rock).
 ledgeMesh.updateMatrixWorld();capMesh.updateMatrixWorld();
 const toCam=new T.Vector3(-.42,0,1).normalize();
 const lipOn=(x:number,z:number,y:number)=>{
  const from=new T.Vector3(x,y,z).addScaledVector(toCam,10);
  const hit=new T.Raycaster(from,toCam.clone().negate()).intersectObject(ledgeMesh)[0];
  return (hit?hit.point.clone():new T.Vector3(x,y,z)).addScaledVector(toCam,.2).setY(y);
 };
 for(const [i,[x,z,w,vi]] of [[3.4,-11.2,1.2,.6],[6.2,-10.4,1.9,.8],[9,-10.8,1,.9]].entries())glowFall({seed:10+i,lip:lipOn(x,z,ledgeTop-.7),dir:toCam,width:w,violet:vi});
 // Thin falls off the back bridge.
 bridgeMesh.updateMatrixWorld();
 for(const [i,[x,w]] of thinX.map((x,i)=>[x,[.45,.35,.7,.4,.55][i]]).entries()){
  const hit=new T.Raycaster(new T.Vector3(x,5,-15),new T.Vector3(0,0,-1)).intersectObject(bridgeMesh)[0];
  const z=(hit?.point.z??-26)+.45,y=bridgeTop(x+13)-.25;
  glowFall({seed:30+i,lip:new T.Vector3(x,Math.min(y,6.2),z),dir:new T.Vector3(0,0,1),width:w,violet:.3,thin:true});
 }

 // Glow cast on the rocks and plants by the falls.
 for(const [x,y,z,c,i,d] of [[6.3,2.5,-9.4,0x40c8ff,60,14],[4.2,1.2,-9.8,0x7a6cff,25,10],[-4,1.5,-23.5,0x40c8ff,30,12],[0,1,-23,0x40c8ff,18,10],[-6,2.2,-4,0x8fd8ff,14,14],[-2.2,1.6,.4,0x58d0ff,8,7]] as const){
  const p=new T.PointLight(c,i*.6,d,1.6);p.position.set(x,y,z);scene.add(p);
 }

 // Plants: palms and jungle in near-silhouette.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(.7,0,.3).normalize(),.22);
 const sun={dir:moonDir,color:moonColor};
 const mats=plantMaterials(sway,sun,{translucency:.45,roughness:.6});
 const dark={dark:new T.Color(.01,.04,.035),light:new T.Color(.07,.2,.15)};
 const canopy=shrubGeometry({seed:42,radius:2.6,height:1.9,leaves:900,leafSize:.6,...dark,sway:.06}).leaves;
 const clump=shrubGeometry({seed:44,radius:1.1,height:.8,leaves:420,leafSize:.38,...dark,sway:.1}).leaves;
 const ferns=fernGeometry({seed:46,leaves:18,length:1.3,width:.16,...dark});
 const tops:{p:T.Vector3;ry:number;s:number}[]=[],hangs:{p:T.Vector3;ry:number;s:number}[]=[];
 const nearGlow=(p:T.Vector3)=>Math.min(...sources.map(s=>Math.hypot(p.x-s.x,p.z-s.y)));
 for(const [g,count,minY] of [[rightCliff,90,18],[leftCliff,110,7],[backCliff,90,12],[bridge,26,5.5],[ledge,6,8.5]] as const){
  for(const q of ledgePoints(g,{seed:count+minY,minUp:.7,count,minY}))tops.push({p:q.p.addScaledVector(q.n,-.3),ry:R()*6.28,s:.7+R()*.8});
  for(const q of ledgePoints(g,{seed:count*5+1,minUp:.45,count:Math.round(count*.5),minY:1.4,maxY:minY-.8,filter:p=>nearGlow(p)<2.2?0:1}))hangs.push({p:q.p,ry:R()*6.28,s:.4+R()*.6});
 }
 scene.add(plantMesh(scatter(canopy,tops),mats),plantMesh(scatter(clump,hangs),mats),plantMesh(scatter(ferns,hangs.filter((_,i)=>i%2)),mats));
 const bankPlants:{p:T.Vector3;ry:number;s:number}[]=[];
 for(let i=0;i<60;i++){const z=-28+R()*30,x=xs(z)-2.2-R()*7;bankPlants.push({p:new T.Vector3(x,floorH(x,z)-.1,z),ry:R()*6.28,s:.8+R()*.9});}
 scene.add(plantMesh(scatter(ferns,bankPlants),mats),plantMesh(scatter(canopy,bankPlants.filter((_,i)=>i%3===0).map(q=>({...q,s:q.s*.7}))),mats));
 const palmLeaf={leafDark:new T.Color(.01,.05,.045),leafLight:new T.Color(.08,.24,.18),oldFronds:.05,trunkColor:new T.Color(.45,.4,.5)};
 const palms:[number,number,number,number,number][]=[[-9.5,-2,12,4.5,.25],[-10.5,4,10,5,.5],[-8.8,-10,9.5,3.5,-.1],[-11,-17,11,3,.1],[-7.8,-22,8,2.5,-.3],[-12.5,-7,13,3.5,.4]];
 for(const [i,[x,z,h,lean,ld]] of palms.entries()){
  const palm=createPalm({seed:700+i*13,height:h,lean,leanDir:ld,bow:h*.07,fronds:17+(i%3),frondLength:h*.42,...palmLeaf},sway,sun);
  palm.position.set(x,floorH(x,z)-.15,z);scene.add(palm);
 }

 // Water surface.
 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.01,.04,.14),refraction:.035,mirrorDistort:.04,glint:30,glintPower:2600,sheen:.25,sheenPower:200,glintSpread:12,
  reflectivity:.4,slopeScale:.6,glitter:{size:.022,tilt:.4,amount:.03,intensity:30,power:2200}},{dir:glintDir,color:new T.Color(.45,.85,1)});
 const surface=new T.Mesh(new T.PlaneGeometry(900,900).rotateX(-Math.PI/2),water);scene.add(surface);

 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:1.22,bloom:.14,stars:.7,starThreshold:4.5,starLength:.25,halation:.5,halationTint:new T.Color(.35,.55,1),halationThreshold:.8,softFocus:.35,saturation:1.05,contrast:1.05,
   split:.05,shadowTint:new T.Color(.52,.48,.6),highlightTint:new T.Color(.6,.9,1),lift:new T.Color(.008,.007,.012),haze:0,vignette:.42,aberration:.0025},
  update(t){
   // A slow drift across the pool on a closed loop, with a gentle float and yaw.
   camera.position.set(-.4+1.3*loopSin(t,duration),1.15+.06*loopSin(t,duration,2,.8),8.2+.8*loopCos(t,duration));
   camera.lookAt(-.2+.7*loopSin(t,duration,1,.5),5,-30);
   camera.rotateZ(.01*loopSin(t,duration,1,2));
   sky.mesh.position.copy(camera.position);
  }};
}

function smoothstep(a:number,b:number,x:number){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}
