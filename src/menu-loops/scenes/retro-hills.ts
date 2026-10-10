import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {fbm3} from '../rocks';
import {heightfield,detailNoise} from './falls-kit';
import {grassTexture,sandTexture,stoneTexture,splatMaterial} from './splat';
import {skyEnvironment,sunLight,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * A deliberately 1990s pre-rendered paradise: smooth rolling lawn hills with a
 * few date palms casting hard shadows, a pale pink-white sand strip, a pale
 * stony path climbing the saddle between the hills, a saturated violet-blue
 * sky with small puffy clouds, and sparkling turquoise shallows filling the
 * foreground. Crunchy, over-saturated colour (posterised a little in post).
 * The camera floats low over the water toward the beach and back.
 */
export async function retroHills(ctx:BuildContext):Promise<LoopScene>{
 const duration=12,fps=24,R=rng(1996);
 const scene=new T.Scene();
 // Sun high, behind-right of the camera: hills front-lit, palm shadows fall left and away.
 const sunDir=new T.Vector3(.62,.62,.48).normalize(),sunColor=new T.Color(1,.96,.9),sunI=3.1;
 // The water sparkles answer a low light straight ahead, so the crinkles fill the foreground.
 const glintDir=new T.Vector3(-.05,.42,-.9).normalize();
 const sky=createSky({
  zenith:new T.Color(.022,.04,.27),mid:new T.Color(.2,.215,.9),horizon:new T.Color(.47,.42,1),below:new T.Color(.2,.25,.5),
  sunDir,sunColor:new T.Color(40,38,34),sunSize:.014,showSun:false,sunAura:0,
  clouds:{cover:.39,base:1100,top:1550,scale:1/400,density:.24,lit:new T.Color(2.3,2.25,2.4),shade:new T.Color(.62,.6,1.05),churn:.12,silver:.5,fade:9000,steps:64,offset:new T.Vector2(140,-200)},
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.3;
 // Warm-green bounce off the lawn: shade under the palms reads green, not sky-violet.
 scene.add(new T.HemisphereLight(new T.Color(.9,.9,.68),new T.Color(.55,.58,.3),.65));

 const camera=new T.PerspectiveCamera(46,16/9,.05,5000);

 // Ground: d = metres inland of the waterline (negative = under water).
 const shoreZ=(x:number)=>-22+.5*Math.sin(x*.06+1.1)+.25*Math.sin(x*.21);
 const pathX=(d:number)=>-6.5+1.6*Math.sin(d*.075+.4)-.03*d;
 const hills=(x:number,d:number)=>{
  const rise=2.2*smoothstep(4,28,d);
  const left=9*Math.exp(-Math.pow((x+34)/26,2)-Math.pow((d-34)/20,2));
  const right=6.6*Math.exp(-Math.pow((x-32)/28,2)-Math.pow((d-36)/20,2));
  const swell=(fbm3(x*.035,1.7,d*.035)-.5)*2.2*smoothstep(6,26,d);
  const fall=14*smoothstep(52,105,d);
  return rise+left+right+swell-fall;
 };
 const groundH=(x:number,z:number)=>{
  const d=shoreZ(x)-z;
  if(d<0)return Math.max(-2.7,-.12+d*.11)+(fbm3(x*.15,4,z*.15)-.5)*.25;
  const beach=Math.min(d,8)*.075;
  return beach+(d>6?hills(x,d)*smoothstep(6,12,d):0);
 };
 const geo=heightfield({x0:-150,x1:150,z0:-170,z1:16,step:.5,h:groundH,color:(x,z,y,sl,c)=>c.setRGB(1,1,1)});
 // Splat weights: sand below the lawn line, the stony path up the saddle.
 {
  const p=geo.attributes.position,mix=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),d=shoreZ(x)-z;
   const lawn=9+(fbm3(x*.3,2,z*.3)-.5)*1.4;
   mix[i*3]=d<lawn?1:0;
   const half=2.3-.02*d+(fbm3(x*.4,6,z*.4)-.5)*.6;
   mix[i*3+1]=d>lawn-1.2&&Math.abs(x-pathX(d))<half?1:0;
  }
  geo.setAttribute('aMix',new T.BufferAttribute(mix,3));
 }
 const grass=grassTexture({seed:3,base:'#5e8c5a',light:'#90c08c',dark:'#3c6840',specks:['#e8a6b4','#d6b47c','#f0d0d8','#c47a60'],speckDensity:2600});
 const sand=sandTexture({seed:4,base:'#f8d6d4',light:'#fff2f0',dark:'#d0a0a0'});
 const stones=stoneTexture({seed:5,gap:'#3a8a9a',stones:['#aee2ea','#94d0dc','#c8eef2','#86c0cc','#b0dde6'],count:1700,min:6,max:15});
 const noise=detailNoise(11);
 const spectrum=waveSpectrum({seed:96,tile:6,loop:duration,minCycles:7,maxCycles:110,slope:.2,speed:.5,direction:Math.PI*.5,spread:1.6});
 const absorb=new T.Vector3(.34,.085,.105);
 const caustics=createCaustics(spectrum,ctx.time,{depth:1.6,sunDir,size:1024,grid:420,dispersion:.012,maxGain:26});
 const groundMat=withCaustics(splatMaterial({grass,sand,path:stones,noise,scale:{grass:1/5,sand:1/3,path:1/2.4},rough:.9,wetY:.12,wetColor:new T.Color(.78,.72,.7),key:'retro-hills'}),causticUniforms(caustics,0,{absorb,blur:1}));
 const ground=new T.Mesh(geo,groundMat);ground.receiveShadow=true;scene.add(ground);

 // Date palms: stout straight trunks, dense round crowns of stiff fronds.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(-1,0,.2).normalize(),.18);
 const sun={dir:sunDir,color:sunColor};
 const at=(x:number,d:number)=>{const z=shoreZ(x)-d;return new T.Vector3(x,groundH(x,z)-.1,z);};
 const palms:[number,number,number,number,number][]=[
  // x, d, height, lean (m), lean direction
  [-24,9,15,1.4,-.2],[-13.5,27,10.5,1.4,.15],[9,19,9.6,.5,2.2],[16.5,30,10.8,.4,1.4],[33,11,14,1.3,Math.PI+.1],[-44,40,9,.6,.4],[47,36,8.4,.5,2.8],
 ];
 for(const [i,[x,d,h,lean,ld]] of palms.entries()){
  const palm=createPalm({seed:700+i*29,height:h,lean,leanDir:ld,bow:h*.02,fronds:56+Math.floor(R()*8),frondLength:h*.42,droop:.9,trunkRadius:.36,
   leafDark:new T.Color(.006,.03,.02),leafLight:new T.Color(.27,.46,.26),oldFronds:.35,trunkColor:new T.Color(1.15,.92,.6),coconuts:false},sway,sun);
  palm.position.copy(at(x,d));scene.add(palm);
  // Fronds barely mirror the violet sky (it turned them lavender); they stay dark olive-green.
  palm.traverse(o=>{const m=(o as T.Mesh).material as T.MeshStandardMaterial|undefined;if(m?.vertexColors){m.envMap=scene.environment;m.envMapIntensity=.2;}});
 }

 const light=sunLight(sunDir,sunColor,sunI,new T.Vector3(-2,3,-50),62,4096);light.shadow.radius=1.2;scene.add(light,light.target);

 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.03,.11,.13),refraction:.03,mirrorDistort:.06,glint:4,glintPower:900,sheen:.6,sheenPower:22,glintSpread:20,reflectTint:new T.Color(.86,.86,.86),
  reflectivity:.5,fresnelFloor:.03,glitter:{size:.03,tilt:.9,amount:.5,intensity:16,power:500},slopeScale:2.9},{dir:glintDir,color:new T.Color(1,.97,1)});
 const surface=new T.Mesh(new T.PlaneGeometry(4000,4000).rotateX(-Math.PI/2),water);scene.add(surface);

 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:.95,bloom:.05,stars:.12,starThreshold:8,starLength:.25,halation:.22,halationThreshold:1.2,softFocus:.06,aberration:.0018,saturation:1.4,contrast:1.12,
   split:.05,shadowTint:new T.Color(.4,.55,.6),highlightTint:new T.Color(1,.78,.9),vignette:.22,posterize:26,
   // No blue floor under the shadows (palm shadows on the lawn stay green), and the shallows run teal and soft.
   lift:new T.Color(.006,.007,.004),bottomTint:new T.Color(1.3,.92,.9)},
  update(t){
   // Float toward the beach and ease back, with a slow sideways sway and a bob.
   const k=(1-loopCos(t,duration))/2;
   camera.position.set(1.4*loopSin(t,duration),1.45+.06*loopSin(t,duration,2,.4),4-7*k);
   camera.lookAt(-1.5+.6*loopSin(t,duration,1,.8),3.2+.1*loopSin(t,duration,1,2),-70);
   camera.rotateZ(.008*loopSin(t,duration,1,1.3));
   sky.mesh.position.copy(camera.position);
  }};
}

function smoothstep(a:number,b:number,x:number){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}
