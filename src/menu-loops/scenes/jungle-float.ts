import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {shrubGeometry,fernGeometry,plantMaterials,plantMesh,scatter} from '../plants';
import {rockGeometry,rockMaterial,fbm3} from '../rocks';
import {heightfield,detailNoise} from './falls-kit';
import {sandTexture,grassTexture,splatMaterial} from './splat';
import {canvasTexture,skyEnvironment,sunLight,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * Modern glossy paradise: a clear turquoise jungle river opening into a pool,
 * pale limestone boulders along both banks, lush palms, ferns and rounded
 * jungle hills closing into a V of blue sky, bright caustics on the white
 * floor and sparkles on the ripples. A big glossy white-and-blue inflatable
 * air mattress (plain, no markings) drifts and bobs in the middle distance;
 * out-of-focus leaves and pale rocks frame the bottom of the shot. The
 * camera drifts slowly on a closed path.
 */
export async function jungleFloat(ctx:BuildContext):Promise<LoopScene>{
 const duration=12,fps=24,R=rng(2016);
 const scene=new T.Scene();
 const sunDir=new T.Vector3(.3,.92,-.3).normalize(),sunColor=new T.Color(1,.95,.86),sunI=3.3;
 const sky=createSky({
  zenith:new T.Color(.035,.12,.56),mid:new T.Color(.13,.27,.76),horizon:new T.Color(.42,.6,.95),below:new T.Color(.1,.25,.4),
  sunDir,sunColor:new T.Color(50,46,40),sunSize:.014,showSun:true,sunAura:.2,
  clouds:{cover:.36,base:1100,top:1700,scale:1/420,density:.2,lit:new T.Color(2.2,2.15,2.1),shade:new T.Color(.5,.6,.95),churn:.12,silver:.6,fade:9000,steps:64,offset:new T.Vector2(-260,-300)},
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.6;
 // Sun-warmed bounce off the limestone and leaves (the sky alone left every shadow teal).
 scene.add(new T.HemisphereLight(new T.Color(1,.92,.7),new T.Color(.55,.55,.3),.7));
 scene.fog=new T.Fog(new T.Color(.6,.72,.78),90,300);

 const camera=new T.PerspectiveCamera(50,16/9,.05,5000);

 // River: wide pool in front, narrowing into a channel between jungle hills.
 const cx=(z:number)=>1.2*Math.sin(z*.05+.4)-.04*Math.max(0,-z-30);
 const halfW=(z:number)=>11-6.2*smoothstep(-16,-70,z);
 const groundH=(x:number,z:number)=>{
  const e=Math.abs(x-cx(z))-halfW(z)+(fbm3(x*.15,2,z*.15)-.5)*2.2;
  if(e<0)return -1.75+1.6*smoothstep(-5,0,e)+(fbm3(x*.2,5,z*.2)-.5)*.35;
  const bank=Math.min(e,3)*.25;
  const hill=Math.max(0,e-2.5)*(.55+.5*smoothstep(-20,-60,z))+(fbm3(x*.05,3,z*.05)-.5)*6*smoothstep(3,14,e);
  return -.15+bank+hill;
 };
 const geo=heightfield({x0:-110,x1:110,z0:-200,z1:12,step:.4,h:groundH,color:(x,z,y,sl,c)=>c.setRGB(1,1,1)});
 {
  const p=geo.attributes.position,mix=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++)mix[i*3]=p.getY(i)<.35?1:0;
  geo.setAttribute('aMix',new T.BufferAttribute(mix,3));
 }
 const sand=sandTexture({seed:21,base:'#eee8dc',light:'#ffffff',dark:'#c9bfae'});
 const moss=grassTexture({seed:22,base:'#2e5a1c',light:'#5f8f2c',dark:'#173a10',specks:['#7a6a40'],speckDensity:600});
 const spectrum=waveSpectrum({seed:216,tile:6,loop:duration,minCycles:3,maxCycles:60,slope:.14,speed:.45,direction:Math.PI*.55,spread:1.4});
 const absorb=new T.Vector3(.34,.135,.05);
 const caustics=createCaustics(spectrum,ctx.time,{depth:1.6,sunDir,size:1024,grid:440,dispersion:.016,maxGain:32});
 const cuFloor=causticUniforms(caustics,0,{absorb,blur:.9});
 const groundMat=withCaustics(splatMaterial({grass:moss,sand,noise:detailNoise(23),scale:{grass:1/4,sand:1/3},rough:.6,wetY:.05,wetColor:new T.Color(.85,.85,.8),key:'jungle-float'}),cuFloor);
 const ground=new T.Mesh(geo,groundMat);ground.receiveShadow=true;scene.add(ground);

 // Pale limestone along both banks, a few stones standing in the shallows.
 const limestone=canvasTexture(512,512,g=>{
  const r=rng(31);g.fillStyle='#d9d5ca';g.fillRect(0,0,512,512);
  for(let i=0;i<700;i++){const x=r()*512,y=r()*512,rad=6+r()*40;g.globalAlpha=.06+r()*.1;g.fillStyle=r()<.5?'#f4f2ec':'#a8a294';for(const dx of [-512,0,512])for(const dy of [-512,0,512]){g.beginPath();g.arc(x+dx,y+dy,rad,0,Math.PI*2);g.fill();}}
  for(let i=0;i<260;i++){const x=r()*512,y=r()*512,rad=2+r()*r()*9;g.globalAlpha=.12+r()*.22;g.fillStyle=r()<.8?'#6f6a5f':'#4d5a3c';g.beginPath();g.arc(x,y,rad,0,Math.PI*2);g.fill();}
  g.globalAlpha=1;
 });
 const rockMat=withCaustics(rockMaterial(limestone,{scale:.38,color:new T.Color(1.04,.84,.6),moss:.12,mossColor:new T.Color(.16,.24,.08),normalStrength:.6,roughness:.9}),causticUniforms(caustics,0,{absorb,reflect:.1,blur:1}));
 const rockGeos=[0,1,2,3,4].map(i=>rockGeometry({seed:400+i,size:new T.Vector3(1,.62,.85),roughness:.48,detail:36,flatBottom:true,frequency:1.15}));
 const rocks=new T.Group();scene.add(rocks);
 const addRock=(x:number,z:number,s:number,yOff=0)=>{
  const m=new T.Mesh(rockGeos[Math.floor(R()*rockGeos.length)],rockMat);
  m.scale.set(s*(1+R()*.5),s*(.7+R()*.5),s*(1+R()*.4));m.rotation.y=R()*6.28;m.position.set(x,groundH(x,z)+s*.15+yOff,z);
  m.castShadow=m.receiveShadow=true;rocks.add(m);
 };
 for(const side of [-1,1])for(let z=-6;z>-80;z-=1.6+R()*2.2){
  const x=cx(z)+side*(halfW(z)+.4+R()*1.6);addRock(x,z,.7+R()*1.3+(z>-25?.5:0));
  if(R()<.45)addRock(x+side*(1.4+R()),z-.6,.5+R()*.8);
 }
 for(const [x,z,s] of [[7.2,-21,.9],[8.5,-23.5,.6],[-6.8,-27,.75],[5.4,-34,.55],[-9.6,-14,1.1]] as const)addRock(x,z,s,-.25);

 // Jungle: rounded crowns over the hills, palms leaning out over both banks, ferns among the rocks.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(.9,0,.35).normalize(),.26);
 const sun={dir:sunDir,color:sunColor};
 const mats=plantMaterials(sway,sun,{translucency:.6});
 const leafEnv=(m:T.Material)=>{const s=m as T.MeshStandardMaterial;s.envMap=scene.environment;s.envMapIntensity=.15;};
 leafEnv(mats.color);
 const lush={dark:new T.Color(.016,.075,.004),light:new T.Color(.28,.5,.02)};
 const crown=shrubGeometry({seed:61,radius:3.6,height:3,leaves:2200,leafSize:.6,...lush,sway:.04}).leaves;
 const bush=shrubGeometry({seed:63,radius:1.3,height:1,leaves:700,leafSize:.36,...lush,sway:.1}).leaves;
 const crowns:{p:T.Vector3;ry:number;s:number}[]=[],bushes:{p:T.Vector3;ry:number;s:number}[]=[],fernAt:{p:T.Vector3;ry:number;s:number}[]=[];
 for(let i=0;i<260;i++){
  const z=4-R()*170,side=R()<.5?-1:1,e=3.5+R()*40,x=cx(z)+side*(halfW(z)+e);
  crowns.push({p:new T.Vector3(x,groundH(x,z)+1.6,z),ry:R()*6.28,s:.85+R()*.6});
 }
 for(const side of [-1,1])for(let z=-4;z>-90;z-=1.4+R()*1.8){
  const e=1.8+R()*3,x=cx(z)+side*(halfW(z)+e);(R()<.5?bushes:fernAt).push({p:new T.Vector3(x,groundH(x,z),z),ry:R()*6.28,s:.8+R()*.7});
 }
 scene.add(plantMesh(scatter(crown,crowns),mats),plantMesh(scatter(bush,bushes),mats));
 scene.add(plantMesh(scatter(fernGeometry({seed:65,leaves:20,length:1.5,width:.2,...lush}),fernAt),mats));
 const palmSpecs:[number,number,number,number][]=[
  // z, side, height, lean
  [-7,-1,15,2.6],[-9,1,16,3],[-15,-1,11,3.2],[-18,1,12.5,2.8],[-24,-1,13,2.2],[-27,1,10,2.6],[-33,-1,9.5,2],[-36,1,11.5,1.8],[-44,-1,10,1.5],[-47,1,9,1.6],[-56,-1,9.5,1.2],[-60,1,10,1.4],
  [-20,-1,8,1.6],[-30,1,8.5,1.2],
 ];
 for(const [i,[z,side,h,lean]] of palmSpecs.entries()){
  const x=cx(z)+side*(halfW(z)+1.2+R()*2.5);
  const palm=createPalm({seed:500+i*23,height:h,lean,leanDir:side<0?-.15+(R()-.5)*.5:Math.PI+.15+(R()-.5)*.5,bow:h*.07,fronds:16+Math.floor(R()*5),frondLength:h*.42,
   leafDark:new T.Color(.012,.085,.008),leafLight:new T.Color(.2,.5,.03),oldFronds:.14,trunkColor:new T.Color(1.2,1.05,.88)},sway,sun);
  palm.position.set(x,groundH(x,z)-.1,z);scene.add(palm);
  palm.traverse(o=>{const m=(o as T.Mesh).material as T.MeshStandardMaterial|undefined;if(m?.vertexColors)leafEnv(m);});
 }

 // The inflatable: an air mattress of white chambers inside a blue rim tube, with a blue pillow.
 const float=new T.Group();
 const vinyl=(c:T.Color)=>new T.MeshPhysicalMaterial({color:c,roughness:.22,clearcoat:1,clearcoatRoughness:.08,sheen:.3,sheenColor:new T.Color(1,1,1),envMapIntensity:1.2});
 // Mostly white vinyl: a lighter blue rim and a deep blue pillow (the reference float reads white with blue).
 const white=vinyl(new T.Color(.92,.93,.95)),blue=vinyl(new T.Color(.02,.12,.62)),rimBlue=vinyl(new T.Color(.2,.32,.82));
 const L=3.6,Wd=1.55,rr=.19;
 const rimPts:T.Vector3[]=[];
 for(let k=0;k<4;k++){const a0=k*Math.PI/2;const c=new T.Vector3((k===0||k===3?1:-1)*(L/2-.35),0,(k<2?1:-1)*(Wd/2-.35));for(let j=0;j<=6;j++){const a=a0+j/6*Math.PI/2;rimPts.push(c.clone().add(new T.Vector3(Math.cos(a)*.35,0,Math.sin(a)*.35)));}}
 const rim=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rimPts,true,'centripetal'),160,rr,24,true),rimBlue);
 float.add(rim);
 const chambers=6,cw=(L-2*rr-.55)/chambers;
 for(let k=0;k<chambers;k++){
  const g=new T.CapsuleGeometry(cw*.56,Wd-2*rr-cw*.9,10,24).rotateX(Math.PI/2).scale(1,.9,1);
  const m=new T.Mesh(g,white);m.position.set(-L/2+rr+.55+cw*(k+.5),.1,0);float.add(m);
 }
 const pillow=new T.Mesh(new T.CapsuleGeometry(.2,Wd-2*rr-.4,10,24).rotateX(Math.PI/2).scale(1.25,.85,1),blue);pillow.position.set(-L/2+rr+.3,.13,0);float.add(pillow);
 float.traverse(o=>{if((o as T.Mesh).isMesh){o.castShadow=true;o.receiveShadow=true;}});
 scene.add(float);
 const floatHome=new T.Vector3(.3,.03,-7.6);

 // Out-of-focus leaves and pale stones framing the bottom of the shot (pre-blurred cut-outs).
 const blurTex=(seed:number,rocksToo:boolean,rockX=0)=>canvasTexture(1024,512,g=>{
  const r=rng(seed);g.filter='blur(24px)';
  if(rocksToo)for(let i=0;i<4;i++){const x=150+r()*724,y=380+r()*120,w=110+r()*150;g.fillStyle=`rgb(${215+r()*30|0},${208+r()*30|0},${198+r()*30|0})`;g.beginPath();g.ellipse(x,y,w,w*.55,r()*.4,0,Math.PI*2);g.fill();}
  for(let i=0;i<90;i++){
   const x=80+r()*864,y=400+r()*200,len=140+r()*220,a=Math.PI+(r()-.5)*2.2,w=len*(.12+r()*.1);
   const c=[[95,135,70],[145,180,105],[50,78,40],[172,195,120],[70,110,58]][Math.floor(r()*5)];
   g.fillStyle=`rgb(${c[0]},${c[1]},${c[2]})`;g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(w,len*.45,0,len);g.quadraticCurveTo(-w,len*.45,0,0);g.fill();g.restore();
  }
  // A pale stone in front of the leaves at the outer corner.
  if(rocksToo)for(let i=0;i<2;i++){const x=rockX+(r()-.5)*160,y=370+r()*40,w=110+r()*60;g.fillStyle=`rgb(${226+r()*20|0},${222+r()*20|0},${212+r()*20|0})`;g.beginPath();g.ellipse(x,y,w,w*.5,(r()-.5)*.4,0,Math.PI*2);g.fill();}
  // Fade the sides and top to nothing so no edge of the cut-out ever shows.
  g.filter='none';g.globalCompositeOperation='destination-in';
  const gx=g.createLinearGradient(0,0,1024,0);gx.addColorStop(0,'rgba(0,0,0,0)');gx.addColorStop(.18,'rgba(0,0,0,1)');gx.addColorStop(.82,'rgba(0,0,0,1)');gx.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=gx;g.fillRect(0,0,1024,512);
  const gy=g.createLinearGradient(0,0,0,512);gy.addColorStop(0,'rgba(0,0,0,0)');gy.addColorStop(.35,'rgba(0,0,0,1)');gy.addColorStop(1,'rgba(0,0,0,1)');
  g.fillStyle=gy;g.fillRect(0,0,1024,512);g.globalCompositeOperation='source-over';
 },{repeat:false});
 const fgMeshes:T.Mesh[]=[];
 const fg=(seed:number,rocksToo:boolean,x:number,y:number,z:number,w:number,h:number,ry:number,rockX=0)=>{
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:blurTex(seed,rocksToo,rockX),transparent:true,depthWrite:false,color:new T.Color(.85,.82,.6),fog:false}));
  m.position.set(x,y,z);m.rotation.y=ry;m.renderOrder=10;fgRig.add(m);fgMeshes.push(m);return m;
 };
 // Held in camera space (1.3-1.4 m ahead) so they always frame the bottom edge; they slide a little for parallax.
 const fgRig=new T.Group();camera.add(fgRig);scene.add(camera);
 const fgL=fg(71,true,-.85,-.42,-1.35,1.5,.8,.25,300),fgR=fg(73,true,.92,-.45,-1.3,1.5,.8,-.25,740),fgC=fg(75,false,.05,-.56,-1.42,2.5,.55,0);

 const light=sunLight(sunDir,sunColor,sunI,new T.Vector3(0,2,-26),44,4096);scene.add(light,light.target);

 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.035,.12,.31),refraction:.025,mirrorDistort:.04,glint:180,glintPower:2600,sheen:1.1,sheenPower:200,glintSpread:20,
  reflectivity:.42,glitter:{size:.024,tilt:.4,amount:.06,intensity:150,power:2400}},{dir:sunDir,color:new T.Color(1,.95,.88)});
 const surface=new T.Mesh(new T.PlaneGeometry(4000,4000).rotateX(-Math.PI/2),water);scene.add(surface);

 return {duration,fps,scene,camera,
  // The out-of-focus foreground cut-outs ride with the water meshes, so they stay out of the mirror and refraction passes.
  water:{meshes:[surface,...fgMeshes],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:1.1,bloom:.08,stars:.48,starThreshold:4,starLength:.3,halation:.38,softFocus:.32,saturation:1.05,split:.05,haze:0,vignette:.3,aberration:.0022,
   // Neutral shadow floor and split: the jungle's darks stay green, the limestone stays warm.
   lift:new T.Color(.01,.01,.008),shadowTint:new T.Color(.45,.5,.55)},
  update(t){
   // A slow lateral drift with a little push and bob.
   camera.position.set(.6*loopSin(t,duration),1.6+.05*loopSin(t,duration,2,.6),2.6+.4*loopCos(t,duration));
   camera.lookAt(.3+.5*loopSin(t,duration,1,.7),.4+.1*loopSin(t,duration,1,1.6),-60);
   camera.rotateZ(.008*loopSin(t,duration,1,2.1));
   sky.mesh.position.copy(camera.position);
   // The float drifts on a small closed path, turning and bobbing on the ripples.
   float.position.set(floatHome.x+.45*loopSin(t,duration,1,.4),floatHome.y+.035*loopSin(t,duration,3,.2),floatHome.z+.3*loopCos(t,duration,1,.4));
   float.rotation.set(.025*loopSin(t,duration,2,1.1),.32+.12*loopSin(t,duration,1,1.9),.03*loopSin(t,duration,3,.7));
   fgRig.position.set(-.035*loopSin(t,duration),-.01*loopSin(t,duration,2,.6),0);
   fgL.rotation.z=.02*loopSin(t,duration,2,.3);fgR.rotation.z=.02*loopSin(t,duration,2,1.7);fgC.rotation.z=.012*loopSin(t,duration,3,2.4);
  }};
}

function smoothstep(a:number,b:number,x:number){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}
