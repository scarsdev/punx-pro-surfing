import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {shrubGeometry,grassGeometry,fernGeometry,plantMaterials,plantMesh,scatter} from '../plants';
import {rockGeometry,rockMaterial,fbm3} from '../rocks';
import {samplePath,sweep,roundProfile} from '../shapes';
import {createMotes} from '../motes';
import {canvasTexture,skyEnvironment,sunLight,texture,loopSin,type BuildContext,type LoopScene} from '../kit';

/**
 * An endless glide down a lazy river of checkered tiles winding between rows
 * of palms under deep blue sky and popcorn cumulus. Everything repeats every
 * PERIOD metres along -z (path, palms, plants, ground, tiles, ripples), and
 * the camera travels exactly one period per loop, so the video loops without
 * a seam. Variant 'rainbow' swaps in the saturated rainbow checker.
 */
const PERIOD=28;

export async function lazyRiver(ctx:BuildContext,variant:'classic'|'rainbow'='classic'):Promise<LoopScene>{
 const duration=10,fps=24,R=rng(variant==='classic'?4:9);
 const scene=new T.Scene();
 const sunDir=new T.Vector3(.3,1.1,-.8).normalize(),sunColor=new T.Color(1,.95,.86);
 const sky=createSky({
  zenith:new T.Color(.01,.04,.6),mid:new T.Color(.03,.14,.95),horizon:new T.Color(.3,.5,1),below:new T.Color(.1,.2,.5),
  sunDir,sunColor:new T.Color(60,55,48),sunSize:.014,showSun:true,sunAura:.25,
  clouds:{cover:variant==='rainbow'?.5:.46,base:900,top:2700,scale:1/900,density:.12,lit:new T.Color(2.1,2.05,2),shade:new T.Color(.38,.46,.95),churn:.16,silver:.9,fade:15000,steps:72,offset:new T.Vector2(300,-900)},
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.7;
 scene.fog=new T.Fog(new T.Color(.32,.52,1),70,240);

 const W=6.4,D=1.0,COPE=.2;
 const meander=(z:number)=>1.05*Math.sin(2*Math.PI*z/PERIOD)+.25*Math.sin(4*Math.PI*z/PERIOD+1.3);
 const Z0=10,Z1=-PERIOD-250,STEP=.5,N=Math.round((Z0-Z1)/STEP);
 const path=samplePath(t=>{const z=Z0-t*(Z0-Z1);return new T.Vector3(meander(z),0,z);},N);
 const frame=(z:number)=>{const c=new T.Vector3(meander(z),0,z),d=new T.Vector3(meander(z-.01)-meander(z+.01),0,-.02).normalize();return {c,n:new T.Vector3(-d.z,0,d.x)};};

 const camera=new T.PerspectiveCamera(58,16/9,.05,4000);

 // Ripples tile every 4 m (7 per period) so the glide loops.
 const spectrum=waveSpectrum({seed:variant==='classic'?31:37,tile:4,loop:duration,minCycles:2,maxCycles:22,slope:.13,speed:.45,direction:-Math.PI/2,spread:1.1});
 const caustics=createCaustics(spectrum,ctx.time,{depth:D,sunDir,size:1024,grid:420,dispersion:.014,maxGain:30});
 const absorb=variant==='rainbow'?new T.Vector3(.07,.03,.02):new T.Vector3(.3,.065,.04);
 const cu=causticUniforms(caustics,0,{absorb,blur:1.1});

 const tile=variant==='rainbow'?canvasTexture(1024,1024,g=>{
  const cols=['#ff1f4b','#ff9a1a','#ffe13a','#ff3fa0','#3fc4ff','#ff6a2a','#ffd21f','#c63bff'];
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){g.fillStyle=(x+y)%2?cols[(y+Math.floor(x/2))%cols.length]:'#f2f6ff';g.fillRect(x*128,y*128,128,128);}
  g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=4;for(let i=0;i<=8;i++){g.beginPath();g.moveTo(i*128,0);g.lineTo(i*128,1024);g.stroke();g.beginPath();g.moveTo(0,i*128);g.lineTo(1024,i*128);g.stroke();}
 }):canvasTexture(512,512,g=>{
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.fillStyle=(x+y)%2?'#3f9ff0':'#f2f8ff';g.fillRect(x*128,y*128,128,128);}
  g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=3;for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*128,0);g.lineTo(i*128,512);g.stroke();g.beginPath();g.moveTo(0,i*128);g.lineTo(512,i*128);g.stroke();}
 });
 // Texture period (m) must divide PERIOD: 4 m of 1 m squares, or 14 m of 1.75 m rainbow squares.
 const texPeriod=variant==='rainbow'?14:4;tile.repeat.set(1/texPeriod,1/texPeriod);
 const floorMat=withCaustics(new T.MeshStandardMaterial({map:tile,roughness:.35,side:T.DoubleSide}),cu);
 const floor=new T.Mesh(sweep(path,[[-W/2,-D],[-W/2+.3,-D-.02],[0,-D-.05],[W/2-.3,-D-.02],[W/2,-D]],{vAlongZ:true}),floorMat);floor.receiveShadow=true;scene.add(floor);
 const wallTex=canvasTexture(256,256,g=>{g.fillStyle='#dcecff';g.fillRect(0,0,256,256);g.strokeStyle='rgba(110,150,220,.5)';g.lineWidth=2;for(let i=0;i<=256;i+=32){g.beginPath();g.moveTo(i,0);g.lineTo(i,256);g.stroke();g.beginPath();g.moveTo(0,i);g.lineTo(256,i);g.stroke();}});
 wallTex.repeat.set(1,1);
 const wallMat=withCaustics(new T.MeshStandardMaterial({map:wallTex,roughness:.4,side:T.DoubleSide}),cu);
 for(const s of [-1,1]){const w=new T.Mesh(sweep(path,[[s*W/2,-D],[s*W/2,COPE*.4]],{vAlongZ:true}),wallMat);w.receiveShadow=true;scene.add(w);}
 const copeMat=withCaustics(new T.MeshStandardMaterial({color:new T.Color(.84,.8,1),roughness:.35,side:T.DoubleSide}),causticUniforms(caustics,0,{absorb,reflect:.2}));
 for(const s of [-1,1]){const prof=roundProfile(s*(W/2+.18),COPE*.4,.2,-Math.PI*.6,Math.PI*.6,10,-s).map(([a,y])=>[a,Math.max(y,.02)] as [number,number]);const m=new T.Mesh(sweep(path,[[s*(W/2),COPE*.4-.15],...prof,[s*(W/2+.38),.16]]),copeMat);m.castShadow=m.receiveShadow=true;scene.add(m);}

 // Banks: periodic noise (sampled on a cylinder) so the ground repeats every period.
 const Rc=PERIOD/(2*Math.PI);
 const pn=(x:number,z:number,f:number)=>{const a=2*Math.PI*z/PERIOD;return fbm3(x*f,Math.cos(a)*Rc*f,Math.sin(a)*Rc*f);};
 const groundH=(x:number,z:number,a:number)=>{const k=Math.min(1,Math.max(0,(Math.abs(a)-W/2-.5)/6));return .16+k*(pn(x,z,.09)*1.8-.35)+k*k*.7;};
 const grassTex=canvasTexture(512,512,g=>{const r=rng(3);g.fillStyle='#2c7a16';g.fillRect(0,0,512,512);for(let i=0;i<30000;i++){const x=r()*512,y=r()*512,l=3+r()*7,c=r();g.strokeStyle=`rgba(${30+c*90|0},${100+c*120|0},${10+c*30|0},.7)`;g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*2,y-l);g.stroke();}});
 grassTex.repeat.set(.5,.5);
 const groundMat=new T.MeshStandardMaterial({map:grassTex,color:new T.Color(.8,1,.7),roughness:.95,side:T.DoubleSide});
 for(const s of [-1,1]){const prof:[number,number][]=[];for(let i=0;i<=26;i++)prof.push([s*(W/2+.38+Math.pow(i/26,2)*80),0]);
  const g=new T.Mesh(sweep(path,prof,{height:groundH,vAlongZ:true}),groundMat);g.receiveShadow=true;scene.add(g);}

 // One period of content, repeated down the river.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(.9,0,.4).normalize(),.3);
 const sun={dir:sunDir,color:sunColor};
 const reps:number[]=[];for(let k=-1;Z0-k*PERIOD>Z1+PERIOD*.5;k++)reps.push(-k*PERIOD);
 const place=(z:number,side:number,off:number)=>{const f=frame(z),p=f.c.clone().addScaledVector(f.n,side*off);p.y=groundH(p.x,p.z,side*off);return {p,f};};
 const repeat=(obj:T.Object3D)=>{for(const dz of reps){const o=obj.clone();o.position.z+=dz;scene.add(o);}};

 const palmSpecs:{z:number;side:number;off:number;h:number;lean:number}[]=[];
 for(const side of [-1,1]){
  for(let k=0;k<4;k++)palmSpecs.push({z:-(k+.2+R()*.5)*PERIOD/4,side,off:W/2+1.5+R()*2.6,h:8+R()*4.5,lean:1.4+R()*1.8});
  for(let k=0;k<3;k++)palmSpecs.push({z:-(k+R())*PERIOD/3,side,off:W/2+7+R()*12,h:9.5+R()*6,lean:.6+R()*1.6});
 }
 for(const [i,d] of palmSpecs.entries()){
  const {p,f}=place(d.z,d.side,d.off);p.y-=.05;
  const leanDir=Math.atan2(-f.n.z*d.side,-f.n.x*d.side)+(R()-.5)*.7;
  const palm=createPalm({seed:100+i*17+(variant==='rainbow'?5:0),height:d.h,lean:d.lean,leanDir,fronds:15+Math.floor(R()*4),frondLength:d.h*.43,
   leafDark:new T.Color(.012,.09,.008),leafLight:new T.Color(.2,.5,.02),oldFronds:.1,trunkColor:variant==='rainbow'?new T.Color(1.5,.75,.36):new T.Color(1.25,1.1,.92)},sway,sun);
  palm.position.add(p);repeat(palm);
 }

 const mats=plantMaterials(sway,sun,{translucency:.55});
 const lush={dark:new T.Color(.015,.09,.006),light:new T.Color(.2,.46,.03)};
 const shrubPlace:{p:T.Vector3;ry:number;s:number}[]=[],fernPlace:{p:T.Vector3;ry:number;s:number}[]=[],canopyPlace:{p:T.Vector3;ry:number;s:number}[]=[],tufts:T.Vector3[]=[];
 for(const side of [-1,1]){
  for(let z=0;z>-PERIOD;z-=2.4+R()*2.4){const off=W/2+.9+R()*4.5;(R()<.55?shrubPlace:fernPlace).push({p:place(z,side,off).p,ry:R()*6.28,s:.7+R()*.8});}
  for(let z=0;z>-PERIOD;z-=5+R()*4){const off=W/2+22+R()*26;const {p}=place(z,side,off);p.y-=.4;canopyPlace.push({p,ry:R()*6.28,s:.8+R()*.7});}
  for(let z=0;z>-PERIOD;z-=.35)tufts.push(place(z,side,W/2+.42+R()*.9).p);
 }
 const shrub=shrubGeometry({seed:5,radius:.9,height:.7,leaves:700,leafSize:.26,flowers:variant==='rainbow'?24:10,flowerSize:.1,...lush});
 const group=new T.Group();
 group.add(plantMesh(scatter(shrub.leaves,shrubPlace),mats));
 if(shrub.flowers)group.add(plantMesh(scatter(shrub.flowers,shrubPlace),mats));
 group.add(plantMesh(scatter(fernGeometry({seed:8,leaves:16,length:1.1,width:.14,...lush}),fernPlace),mats));
 group.add(plantMesh(scatter(shrubGeometry({seed:12,radius:6,height:4,leaves:1400,leafSize:1.1,...lush,sway:.05}).leaves,canopyPlace),mats));
 group.add(plantMesh(grassGeometry(tufts,{seed:2,bladesPerTuft:9,height:.32,dark:new T.Color(.03,.15,.01),light:new T.Color(.25,.55,.04)}),mats));
 const rockTex=await texture('/assets/terrain/textures/rock_face_03.webp');
 const rockMat=rockMaterial(rockTex,{scale:.5,color:new T.Color(1.35,1.2,1.05)});
 for(const [z,side,off,sz] of [[-3,-1,W/2+1.2,1.1],[-11,1,W/2+.9,.8],[-19,-1,W/2+1.5,.85],[-24,1,W/2+1.3,.7]] as const){
  const {p}=place(z,side,off);p.y+=sz*.25;
  const rock=new T.Mesh(rockGeometry({seed:(z*-10)|0,size:new T.Vector3(sz*1.3,sz*.8,sz),roughness:.18,detail:24,flatBottom:true}),rockMat);rock.position.copy(p);rock.castShadow=rock.receiveShadow=true;group.add(rock);
 }
 repeat(group);
 // Motes of light drifting over the water.
 repeat(createMotes({seed:variant==='classic'?61:67,count:70,center:new T.Vector3(0,1.7,-PERIOD/2),size:new T.Vector3(W+5,2.6,PERIOD),pointSize:.035,drift:.4,brightness:16,flareShare:.3},ctx.time,duration,ctx.height));

 const light=sunLight(sunDir,sunColor,3.1,new T.Vector3(),36);scene.add(light,light.target);

 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:variant==='rainbow'?new T.Color(.05,.2,.35):new T.Color(.02,.15,.3),refraction:.012,mirrorDistort:.035,glint:220,glintPower:2600,sheen:1.2,sheenPower:180,glintSpread:25,
  reflectivity:variant==='rainbow'?.32:.45,glitter:{size:.022,tilt:.3,amount:.035,intensity:600,power:2400},glitterWrap:true},{dir:sunDir,color:new T.Color(1,.95,.86)});
 const surface=new T.Mesh(new T.PlaneGeometry(800,800).rotateX(-Math.PI/2),water);scene.add(surface);

 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:1.02,bloom:.07,stars:.75,starThreshold:3,starLength:.3,halation:.4,softFocus:.28,saturation:1.38,split:.06,haze:0,vignette:.32,aberration:.0022},
  update(t){
   const z=Z0-6-PERIOD*t/duration;
   const here=frame(z),ahead=frame(z-26);
   camera.position.set(here.c.x,1.2+.05*loopSin(t,duration,2),z);
   camera.lookAt(ahead.c.x,3.1+.15*loopSin(t,duration,1,.7),z-26);
   camera.rotateZ(.025*loopSin(t,duration,1,1.9));
   sky.mesh.position.copy(camera.position);
   // Shadow frustum rides with the camera: after one period both have moved
   // exactly PERIOD through an identical scene, so the shadow map repeats too.
   const focus=new T.Vector3(here.c.x,0,z-22);
   light.target.position.copy(focus);light.position.copy(focus).addScaledVector(sunDir,72);light.target.updateMatrixWorld();
  }};
}
