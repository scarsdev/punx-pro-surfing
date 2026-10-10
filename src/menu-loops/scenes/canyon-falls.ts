import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {shrubGeometry,fernGeometry,plantMaterials,plantMesh,scatter} from '../plants';
import {rockGeometry,rockMaterial,fbm3} from '../rocks';
import {createWaterfall} from '../waterfall';
import {cliffWall,heightfield,ledgePoints,detailNoise} from './falls-kit';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {skyEnvironment,sunLight,texture,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * Deep in a narrow tropical canyon: a towering wall of layered golden rock on
 * the right, sunlit, with two tall waterfalls pouring down it into a clear
 * turquoise pool; the left wall in cool violet shadow above a pale sand beach
 * that curves in from the left; palms and dense greenery on the rims and
 * ledges; a slot of deep cobalt sky with bright broken cumulus overhead. The
 * camera floats at the water and slowly pushes in toward the falls (and eases
 * back); every motion is periodic.
 */
export async function canyonFalls(ctx:BuildContext):Promise<LoopScene>{
 const duration=12,fps=24,R=rng(83);
 const scene=new T.Scene();
 // High sun from the left and a little in front: it lights the right wall and the foreground pool floor.
 const sunDir=new T.Vector3(-.34,.8,.5).normalize(),sunColor=new T.Color(1,.92,.8),sunI=3.4;
 // The water's highlights answer a low sun straight ahead (out of frame) so glints fill the foreground.
 const glintDir=new T.Vector3(.05,.5,-.86).normalize();
 const sky=createSky({
  zenith:new T.Color(0,.016,.28),mid:new T.Color(0,.05,.5),horizon:new T.Color(.03,.18,.75),below:new T.Color(.04,.06,.25),
  sunDir:glintDir,sunColor:new T.Color(60,54,46),sunSize:.014,showSun:false,sunAura:0,
  clouds:{cover:.38,base:1000,top:2600,scale:1/480,density:.13,lit:new T.Color(1.7,1.72,1.85),shade:new T.Color(.12,.24,1.35),churn:.14,silver:.8,fade:3200,steps:72,offset:new T.Vector2(300,-500)},
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.18;
 scene.fog=new T.Fog(new T.Color(.32,.42,.95),70,260);

 const camera=new T.PerspectiveCamera(58,16/9,.05,4000);

 // Water.
 const spectrum=waveSpectrum({seed:91,tile:8,loop:duration,minCycles:2,maxCycles:18,slope:.32,speed:.45,direction:Math.PI/2,spread:1.6});
 const absorb=new T.Vector3(.25,.16,.03);
 const caustics=createCaustics(spectrum,ctx.time,{depth:1.3,sunDir,size:1024,grid:440,dispersion:.014,maxGain:30});
 // The sun's path down to the floor tints less than the view path: caustic lines stay pale cyan-white.
 const cuFloor=causticUniforms(caustics,0,{absorb:absorb.clone().multiplyScalar(.45),blur:.85});
 const cuRock=causticUniforms(caustics,0,{absorb,reflect:.12,blur:1});

 // Beach shoreline on the left: it curves in from the left edge toward the back of the canyon.
 const xs=(z:number)=>-10.5+(8-z)*.2+1.2*Math.sin(z*.18);
 const floorH=(x:number,z:number)=>{
  // Shallow sand near the camera (bright caustics), deep in the middle of the pool.
  let y=-1.25-2.4*smoothstep(4,-8,z)+.6*smoothstep(-24,-34,z);
  y+=(fbm3(x*.13,1,z*.13)-.5)*.5;
  const d=xs(z)-x;// >0 on the beach side
  const beach=-.35+d*.24+(fbm3(x*.07,7,z*.07)-.5)*.8;
  const land=Math.min(beach,1.2+(fbm3(x*.11,3,z*.11)-.5)*.8+Math.max(0,d-6)*.3);
  const k=1/(1+Math.exp(-(land-y)*1.6));
  return y+(land-y)*k;
 };
 const sandWet=new T.Color(.78,.74,.62),sandDry=new T.Color(1.05,.95,.82),floorCol=new T.Color(1.32,1.45,1.45);
 const terrainGeo=heightfield({x0:-30,x1:16,z0:-70,z1:22,step:.4,h:floorH,color:(x,z,y,slope,c)=>{
  const n=fbm3(x*.3,5,z*.3);
  if(y<-.2){c.copy(floorCol).multiplyScalar(.9+.2*n);return;}
  c.copy(sandWet).lerp(sandDry,smoothstep(-.1,.35,y)).multiplyScalar(.92+.16*n);
 }});
 const detail=detailNoise(7);detail.repeat.set(30,60);
 const terrainMat=withCaustics(new T.MeshStandardMaterial({vertexColors:true,map:detail,roughness:.95}),cuFloor);
 const terrain=new T.Mesh(terrainGeo,terrainMat);terrain.receiveShadow=true;scene.add(terrain);

 // Rock.
 const rockTex=await texture('/assets/terrain/textures/rock_face_03.webp');
 const warmRock=withCaustics(rockMaterial(rockTex,{scale:.085,color:new T.Color(1.5,1.9,1.85),moss:.5,mossColor:new T.Color(.04,.11,.02),normalStrength:1.3}),cuRock);warmRock.vertexColors=true;
 const coolRock=withCaustics(rockMaterial(rockTex,{scale:.09,color:new T.Color(1.0,1.02,1.12),moss:.45,mossColor:new T.Color(.03,.08,.03),normalStrength:1.2}),cuRock);coolRock.vertexColors=true;
 // Rock under the pool reads through its blue (keeps the golden wall's base from turning the water olive).
 for(const m of [warmRock,coolRock]){
  const prior=m.onBeforeCompile,key=m.customProgramCacheKey(),tint=new T.Color(.35,.6,1.1);
  m.onBeforeCompile=(sh,r)=>{prior.call(m,sh,r);sh.uniforms.uUwTint={value:tint};
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uUwTint;')
    .replace('#include <opaque_fragment>','outgoingLight*=mix(vec3(1.),uUwTint,smoothstep(0.,.7,uWaterY-vMLWorld.y));\n#include <opaque_fragment>');};
  m.customProgramCacheKey=()=>'ml-uwtint|'+key;
 }
 const addRock=(g:T.BufferGeometry,m:T.Material)=>{const mesh=new T.Mesh(g,m);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);return mesh;};

 // Right wall: tall, layered, curving across the back of the canyon. Two notches where the falls pour.
 const rightPath:[number,number][]=[[11,16],[9.6,4],[8.4,-6],[7.4,-14],[6,-22],[3,-31],[-3,-39],[-11,-44],[-20,-47]];
 const arc=arcLength(rightPath);
 const fallsU=[arc.uAt(7.6,-12.5),arc.uAt(6.3,-20.5)];
 const notch=(u:number)=>Math.max(...fallsU.map((f,i)=>Math.exp(-Math.pow((u-f)/(i?1.3:1.6),2))));
 const fallsStep=fallsU[0]-5;
 const rightTop=(u:number,len:number)=>36-19*smoothstep(fallsStep-6,fallsStep,u)+1.5*Math.sin(u*.23)-6*smoothstep(fallsU[1]+8,len-6,u)-1.1*notch(u);
 const strata={depth:.7,spacing:3.3};
 const rightWall=cliffWall({seed:13,path:rightPath,face:-1,height:rightTop,bottom:-5,plateau:9,rim:1.8,rough:.38,bulge:2.8,bulgeFreq:.07,strata,lean:.05,
  offset:(u,y,len)=>{const top=rightTop(u,len);return -1.5*notch(u)*smoothstep(top-.5,top-3,y);},smooth:u=>1-.6*notch(u)});
 const rightMesh=addRock(rightWall,warmRock);

 // Left wall: shadowed, lower toward the front so the sun reaches the foreground pool.
 const leftPath:[number,number][]=[[-19,14],[-17.5,2],[-16,-8],[-14,-18],[-12.5,-27],[-12,-33]];
 const leftWall=cliffWall({seed:29,path:leftPath,face:1,height:(u,len)=>11+5*smoothstep(4,22,u)-5*smoothstep(len-8,len,u)+1.5*Math.sin(u*.3),bottom:-2,plateau:8,rim:1.8,rough:.4,bulge:2.4,bulgeFreq:.07,strata:{depth:.6,spacing:2.9},lean:.07});
 const leftMesh=addRock(leftWall,coolRock);

 // Chunky blocks half-sunk in both walls: the layered, blocky look of a real canyon face.
 const faceBlocks=(mesh:T.Mesh,path:[number,number][],inward:boolean,o:{seed:number;count:number;top:(u:number,len:number)=>number;size:[number,number];avoid?:(u:number,y:number)=>boolean})=>{
  const a=arcLength(path),r=rng(o.seed),geos:T.BufferGeometry[]=[];
  mesh.updateMatrixWorld();
  for(let i=0;i<o.count;i++){
   const u=1+r()*(a.len-2),top=o.top(u,a.len),y=-1.2+Math.pow(r(),.8)*(top-2);
   if(o.avoid?.(u,y))continue;
   const c=a.at(u),tn=a.tangent(u),n=inward?new T.Vector3(tn.y,0,-tn.x):new T.Vector3(-tn.y,0,tn.x);
   const hit=new T.Raycaster(new T.Vector3(c.x,y,c.y).addScaledVector(n,16),n.clone().negate()).intersectObject(mesh)[0];
   if(!hit)continue;
   const w=o.size[0]+r()*(o.size[1]-o.size[0]),h=w*(.3+.22*r()),d=w*(.45+.2*r());
   const g=rockGeometry({seed:o.seed*100+i,size:new T.Vector3(w/2,h/2,d/2),roughness:.2,detail:20,frequency:.55,strata:{depth:.25,spacing:.8}});
   const x=new T.Vector3(tn.x,0,tn.y),yv=new T.Vector3(0,1,0),z=new T.Vector3().crossVectors(x,yv);
   const tilt=new T.Matrix4().makeRotationAxis(x,(r()-.5)*.25);
   g.applyMatrix4(new T.Matrix4().makeBasis(x,yv,z)).applyMatrix4(tilt).translate(...hit.point.clone().addScaledVector(n,-d*.18).toArray() as [number,number,number]);
   const k=.75+.25*r(),nr=g.attributes.normal,col=new Float32Array(nr.count*3);
   for(let j=0;j<nr.count;j++){const v=k*(.62+.38*Math.min(1,Math.max(0,nr.getY(j)+.7)));col[j*3]=v;col[j*3+1]=v*.98;col[j*3+2]=v*.96;}
   g.setAttribute('color',new T.BufferAttribute(col,3));
   geos.push(g);
  }
  return mergeGeometries(geos)!;
 };
 const rightBlocks=faceBlocks(rightMesh,rightPath,true,{seed:5,count:70,top:rightTop,size:[3,7.5],
  avoid:(u,y)=>fallsU.some(f=>Math.abs(u-f)<3.4&&y<rightTop(f,arc.len)+.5)});
 addRock(rightBlocks,warmRock);
 const leftBlocks=faceBlocks(leftMesh,leftPath,false,{seed:7,count:34,top:(u,len)=>11+5*smoothstep(4,22,u)-5*smoothstep(len-8,len,u),size:[2.5,6]});
 addRock(leftBlocks,coolRock);

 // Far hill seen through the gap at the back-left: a green-crowned rock dome.
 const hill=rockGeometry({seed:41,size:new T.Vector3(14,13,10),roughness:.3,detail:64,flatBottom:true,frequency:.18,strata:{depth:1.1,spacing:2.2}});
 hill.setAttribute('color',new T.BufferAttribute(new Float32Array(hill.attributes.position.count*3).fill(.8),3));
 const hillMesh=addRock(hill,coolRock);hillMesh.position.set(-20,4,-58);

 // Boulders at the waterline: a few on the beach edge, a big one under the falls.
 for(const [i,[x,z,sx,sy,sz,warm]] of ([[-6.8,-14,1.6,.9,1.3,0],[-5.2,-17.5,1.1,.7,1,0],[-8.8,-6,1,.6,.9,0],[5.2,-10,2,1.4,1.8,1],[4.6,-24,1.6,1,1.4,1],[6.2,-4,1.4,.8,1.2,1]] as const).entries()){
  const g=rockGeometry({seed:60+i,size:new T.Vector3(sx,sy,sz),roughness:.28,detail:40,flatBottom:true,strata:{depth:.25,spacing:.5}});
  g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(.85),3));
  const b=addRock(g,warm?warmRock:coolRock);b.position.set(x,Math.max(floorH(x,z),-1)+sy*.2,z);b.rotation.y=R()*6.28;
 }

 // Light.
 const light=sunLight(sunDir,sunColor,sunI,new T.Vector3(-2,8,-16),46,4096);scene.add(light,light.target);
 // Warm bounce off the sunlit right wall into the shadowed left wall would turn it orange; keep a cool, near-grey fill instead (the reference's shadows are dark violet-grey, not navy).
 const fill=new T.DirectionalLight(new T.Color(.62,.62,.85),.24);fill.position.set(1,.3,.4);scene.add(fill);
 const warmFill=new T.DirectionalLight(new T.Color(.9,1,.55),.4);warmFill.position.set(-1,.2,.6);scene.add(warmFill);

 // Falls: raycast the displaced wall for each lip.
 rightMesh.updateMatrixWorld();
 const ambient=new T.Color(.3,.25,.85).multiplyScalar(.9);
 const falls=fallsU.map((u,i)=>{
  const c=arc.at(u),tn=arc.tangent(u),nrm=new T.Vector3(tn.y,0,-tn.x);// face -1: normal points into the canyon
  const lipY=rightTop(u,arc.len)-1.8;
  const from=new T.Vector3(c.x,lipY,c.y).addScaledVector(nrm,12);
  const hit=new T.Raycaster(from,nrm.clone().negate()).intersectObject(rightMesh)[0];
  const lip=(hit?hit.point.clone():new T.Vector3(c.x,lipY,c.y)).addScaledVector(nrm,.25);lip.y=lipY;
  const wf=createWaterfall({seed:3+i,lip,dir:nrm,width:i?3.6:5.2,level:0,throw:1.1,spread:.3,speed:.6,curl:.3,
   foam:new T.Color(.38,.4,1),glass:new T.Color(.3,.3,.9),opacity:.94,streaks:i?30:40,gaps:.06,glassy:.3,
   sparkle:{density:.45,intensity:60,color:new T.Color(1,.85,.9)},drops:{count:180,size:.035,intensity:22},
   splash:{radius:1.8,height:2,droplets:150,foamRadius:4.8,foamOpacity:.95},mist:{count:36,size:4,opacity:.07,rise:5,drift:new T.Vector3(-1.4,0,1.2)},
   light:{dir:sunDir,color:sunColor.clone().multiplyScalar(sunI),ambient},viewHeight:ctx.height},ctx.time,duration);
  scene.add(wf.group);return wf;
 });

 // Plants.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(.8,0,.4).normalize(),.26);
 const sun={dir:sunDir,color:sunColor};
 const mats=plantMaterials(sway,sun,{translucency:.55});
 const lush={dark:new T.Color(.018,.035,.012),light:new T.Color(.08,.15,.04)};
 const canopy=shrubGeometry({seed:12,radius:2.6,height:1.9,leaves:900,leafSize:.6,...lush,sway:.06}).leaves;
 const clump=shrubGeometry({seed:14,radius:1.1,height:.8,leaves:420,leafSize:.38,...lush,sway:.1}).leaves;
 const ferns=fernGeometry({seed:9,leaves:18,length:1.3,width:.16,...lush});
 const nearFalls=(p:T.Vector3)=>Math.min(...falls.map(f=>Math.hypot(p.x-f.impact.x,p.z-f.impact.z)));
 const tops:{p:T.Vector3;ry:number;s:number}[]=[],ledges:{p:T.Vector3;ry:number;s:number}[]=[];
 for(const [g,count,minY,hang] of [[rightWall,110,22,70],[leftWall,90,11,55],[rightBlocks,0,1e9,90],[leftBlocks,0,1e9,40]] as const){
  for(const q of ledgePoints(g,{seed:count+minY,minUp:.72,count,minY}))tops.push({p:q.p.addScaledVector(q.n,-.35),ry:R()*6.28,s:.8+R()*.8});
  for(const q of ledgePoints(g,{seed:count*7+3,minUp:.5,count:hang,minY:1.5,maxY:minY-1,filter:p=>nearFalls(p)<3.2?0:1}))ledges.push({p:q.p,ry:R()*6.28,s:.4+R()*.7});
 }
 scene.add(plantMesh(scatter(canopy,tops),mats),plantMesh(scatter(clump,ledges),mats),plantMesh(scatter(ferns,ledges.filter((_,i)=>i%2).map(q=>({...q,s:q.s*1.3}))),mats));
 const hillTop=ledgePoints(hill,{seed:4,minUp:.6,count:60,minY:-1e9}).map(q=>({p:q.p.add(hillMesh.position),ry:R()*6.28,s:1.2+R()}));
 scene.add(plantMesh(scatter(canopy,hillTop),mats));

 // Palms: leaning out over the canyon from the left rim and the beach; a few on the right rim against the sky.
 const palmLeaf={leafDark:new T.Color(.02,.04,.012),leafLight:new T.Color(.09,.18,.05),oldFronds:.1,trunkColor:new T.Color(1.05,.92,.78)};
 const rimY=(g:T.Mesh,x:number,z:number)=>{const h=new T.Raycaster(new T.Vector3(x,80,z),new T.Vector3(0,-1,0)).intersectObject(g)[0];return h?h.point.y:0;};
 const palms:[number,number,number,number,number,boolean][]=[
  // x, z, height, lean, lean direction, on the left rim?
  [-18.5,-6,11,5,.15,true],[-17,-14,9,4,-.2,true],[-20,-2,13,6,.35,true],[-15.5,-22,8,3,-.4,true],
  [-11.5,-12,9,4.2,-.25,false],[-12.8,-7,7.5,3.4,.2,false],
  [12.5,-8,10,3,Math.PI-.2,true],[11,-17,8,2.5,Math.PI+.2,true],
 ];
 for(const [i,[x,z,h,lean,ld,rim]] of palms.entries()){
  const palm=createPalm({seed:500+i*17,height:h,lean,leanDir:ld,bow:h*.08,fronds:16+(i%4),frondLength:h*.42,...palmLeaf},sway,sun);
  const y=rim?rimY(x>0?rightMesh:leftMesh,x,z)-.2:floorH(x,z)-.1;
  palm.position.set(x,y,z);scene.add(palm);
 }
 const beachPlants:{p:T.Vector3;ry:number;s:number}[]=[];
 for(let i=0;i<24;i++){const z=-28+R()*30,x=xs(z)-5.5-R()*4;beachPlants.push({p:new T.Vector3(x,floorH(x,z)-.1,z),ry:R()*6.28,s:.6+R()*.6});}
 scene.add(plantMesh(scatter(ferns,beachPlants),mats),plantMesh(scatter(clump,beachPlants.filter((_,i)=>i%3===0)),mats));

 // Water surface.
 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.02,.085,.38),refraction:.03,mirrorDistort:.035,glint:28,glintPower:3000,sheen:.8,reflectTint:new T.Color(.55,.7,1.1),sheenPower:240,glintSpread:12,
  reflectivity:.1,slopeScale:.5,glitter:{size:.022,tilt:.38,amount:.05,intensity:160,power:2400}},{dir:glintDir,color:new T.Color(1,.93,.86)});
 const surface=new T.Mesh(new T.PlaneGeometry(900,900).rotateX(-Math.PI/2),water);scene.add(surface);

 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:1.38,bloom:.08,stars:.75,starThreshold:5,starLength:.35,halation:.45,softFocus:.3,saturation:1.2,contrast:1.1,split:.07,shadowTint:new T.Color(.5,.49,.58),highlightTint:new T.Color(.85,1,1.05),lift:new T.Color(.004,.0038,.008),halationTint:new T.Color(.55,.8,1),haze:0,vignette:.36,aberration:.002},
  update(t){
   // Slow push toward the falls and back, with a gentle sideways float and bob.
   const k=(1-loopCos(t,duration))/2;
   camera.position.set(-1.6+1.2*k+.5*loopSin(t,duration),1.35+.07*loopSin(t,duration,2,.6),11-7*k);
   camera.lookAt(-.5+.8*k+.5*loopSin(t,duration,1,.9),8.2+.3*loopSin(t,duration,1,2.2),-30);
   camera.rotateZ(.012*loopSin(t,duration,1,1.4));
   sky.mesh.position.copy(camera.position);
  }};
}

/** Arc-length helpers for a polyline in xz. */
function arcLength(path:[number,number][]){
 const segs:{a:T.Vector2;b:T.Vector2;l:number;s:number}[]=[];let len=0;
 for(let i=0;i<path.length-1;i++){const a=new T.Vector2(...path[i]),b=new T.Vector2(...path[i+1]),l=a.distanceTo(b);segs.push({a,b,l,s:len});len+=l;}
 const at=(u:number)=>{const s=Math.max(0,Math.min(len,u));for(const g of segs)if(s<=g.s+g.l)return g.a.clone().lerp(g.b,(s-g.s)/g.l);return segs[segs.length-1].b.clone();};
 return {len,at,
  tangent:(u:number)=>at(u+.05).sub(at(u-.05)).normalize(),
  /** Arc length of the path point closest to (x,z). */
  uAt:(x:number,z:number)=>{let best=0,bd=1e9;for(let u=0;u<=len;u+=.05){const p=at(u),d=(p.x-x)**2+(p.y-z)**2;if(d<bd){bd=d;best=u;}}return best;}};
}

function smoothstep(a:number,b:number,x:number){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}
