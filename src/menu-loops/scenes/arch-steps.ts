import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {skyEnvironment,sunLight,texture,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';
import {roundedBlock,warp,lumpy,withUv,plasterMaterial} from './forms';

/**
 * A thick, hand-trowelled stucco arch standing in clear shallow sea; salmon
 * steps run down its inner face into turquoise water. Deep ultramarine sky,
 * cobalt sea to a crisp horizon, caustics on the floor and the steps. The
 * camera floats just above the water on a small closed path (bob + drift)
 * so the arch slides against the horizon.
 */
export async function archSteps(ctx:BuildContext):Promise<LoopScene>{
 const duration=10,fps=24,R=rng(71);
 const scene=new T.Scene();
 const sunDir=new T.Vector3(-.645,.55,-.518).normalize(),sunColor=new T.Color(1,.9,.78);
 const sky=createSky({
  zenith:new T.Color(.02,.024,.075),mid:new T.Color(.032,.048,.16),horizon:new T.Color(.06,.09,.26),below:new T.Color(.02,.04,.16),
  sunDir,sunColor:new T.Color(50,44,36),sunSize:.014,showSun:true,sunAura:.08,sunHalo:.05,sunGlow:.3,
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.75;

 const camera=new T.PerspectiveCamera(50,16/9,.05,5000);

 // Ripples: calm, slow, a few longer swells; tile 6 m.
 const spectrum=waveSpectrum({seed:52,tile:8,loop:duration,minCycles:2,maxCycles:26,slope:.17,speed:.42,direction:Math.PI*.55,spread:.9});
 const DEPTH=.62;
 const caustics=createCaustics(spectrum,ctx.time,{depth:DEPTH,sunDir,size:1024,grid:440,dispersion:.012,maxGain:48});
 const absorb=new T.Vector3(.28,.068,.036);

 // Sea floor: shallow white sand by the camera dropping away to deep water.
 // A smooth bowl (no ledge: a drop-off draws a hard line at grazing angles);
 // the long path through the water fades it from turquoise to cobalt.
 const floorH=(x:number,z:number)=>{const r=Math.hypot(x*.6,z+1);return -DEPTH-.05*Math.sin(x*.7+z*.4)-.03*Math.sin(x*.23-z*.31)-.012*r-.0005*r*r;};
 const sand=await texture('/assets/water/sand-bed.jpg',{repeat:[110,110]});
 const floorGeo=new T.PlaneGeometry(320,320,320,320).rotateX(-Math.PI/2).translate(0,0,-110);
 {const a=floorGeo.attributes.position;for(let i=0;i<a.count;i++)a.setY(i,floorH(a.getX(i),a.getZ(i)));floorGeo.computeVertexNormals();}
 const floorMat=withCaustics(new T.MeshStandardMaterial({map:sand,color:new T.Color(1,.96,.88),roughness:.95}),causticUniforms(caustics,0,{absorb,blur:1}));
 const floor=new T.Mesh(floorGeo,floorMat);floor.receiveShadow=true;scene.add(floor);

 // The arch: one rounded block whose inner face bends into the intrados.
 const plaster=await texture('/assets/terrain/textures/painted_plaster_wall_diff.webp');
 const wallMat=withCaustics(plasterMaterial(plaster,{color:new T.Color(.52,.48,.23),scale:.09,bump:.2,contrast:3.4,roughness:.92,bounce:new T.Color(.11,.105,.04),bounceFalloff:.2,bounceWaterY:0,bounceUnder:new T.Color(.12,.18,.16),stain:{color:new T.Color(.55,.6,.5),amount:.8,freq:.7},key:'arch'}),causticUniforms(caustics,0,{absorb,reflect:.025,blur:1}));
 wallMat.envMapIntensity=.05;
 const stepMat=withCaustics(plasterMaterial(plaster,{color:new T.Color(1,.6,.47),scale:.18,bump:.22,contrast:1.15,roughness:.85,bounce:new T.Color(1.1,.3,.12),bounceFalloff:.25,bounceWaterY:0,bounceUnder:new T.Color(.26,.4,.4),stain:{color:new T.Color(.85,.8,.85),amount:.6,freq:1.8},key:'steps'}),causticUniforms(caustics,0,{absorb,reflect:.12,blur:1}));
 stepMat.envMapIntensity=.2;stepMat.vertexColors=true;
 const wall=new T.Group();wall.position.set(1.75,0,-6.2);wall.rotation.y=-.24;scene.add(wall);wall.updateMatrixWorld();
 const WX=5.6,WY0=-1.3,WY1=8.5,WZ=1.9,SPRING=1.5,A=5,B=3.8;
 {
  const g=roundedBlock(new T.Vector3(WX,WY1-WY0,WZ),.32,.11).translate(WX/2,(WY0+WY1)/2,-WZ/2);
  warp(g,p=>{const t=Math.min(.999,Math.max(0,(p.y-SPRING)/B));const xl=-A*(1-Math.sqrt(1-t*t));p.x+=xl*Math.max(0,1-p.x/WX);});
  lumpy(g,{amp:.05,freq:.9,fine:.012,seed:3,transform:wall.matrixWorld});
  const m=new T.Mesh(withUv(g),wallMat);m.castShadow=m.receiveShadow=true;wall.add(m);
 }
 // Steps: each a soft block, risers toward the camera, the lowest two under water.
 // Contact shading baked into vertex colours: dark where each riser meets the
 // tread below and at the back of each tread.
 const steps=[...Array(7)].map((_,i)=>({top:1.16-.23*i+(R()-.5)*.03,front:-1.05+.46*i+(R()-.5)*.05,left:-1.35-.07*i+(R()-.5)*.06}));
 steps.forEach(({top,front,left},i)=>{
  const back=-WZ+.1,bottom=-1.4,below=steps[i+1],above=steps[i-1];
  const size=new T.Vector3(.2-left,top-bottom,front-back);
  const g=roundedBlock(size,.1,.06).translate((left+.2)/2,(top+bottom)/2,(front+back)/2);
  lumpy(g,{amp:.026,freq:1.3,fine:.007,seed:10+i,transform:wall.matrixWorld});
  const a=g.attributes.position,col:number[]=[];
  for(let k=0;k<a.count;k++){
   const y=a.getY(k),z=a.getZ(k);
   let ao=1;
   if(below)ao*=1-.45*Math.exp(-Math.max(0,y-below.top)/.05);
   if(above&&z<above.front+.02)ao*=1-.4*Math.exp(-Math.max(0,above.front-z)/.06)*Math.exp(-Math.max(0,top-y)/.05);
   col.push(ao,ao*.97,ao*.95);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  const m=new T.Mesh(withUv(g),stepMat);m.castShadow=m.receiveShadow=true;wall.add(m);
 });

 const light=sunLight(sunDir,sunColor,5.6,new T.Vector3(1,0,-5),12,4096);scene.add(light,light.target);

 // The water's sparkle uses a lower, more frontal sun than the key light so its
 // rippling glint path lands in the near-left water, as in the reference.
 const glintSun=new T.Vector3(-.52,.52,-.68).normalize();
 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.006,.035,.16),refraction:.02,mirrorDistort:.03,glint:30,glintPower:2600,sheen:.6,sheenPower:170,glintSpread:0,
  reflectivity:.68,glitter:{size:.012,tilt:.55,amount:.03,intensity:80,power:2200}},{dir:glintSun,color:new T.Color(1,.93,.82)});
 const surface=new T.Mesh(new T.PlaneGeometry(6000,6000).rotateX(-Math.PI/2),water);scene.add(surface);

 const base=new T.Vector3(0,.68,0);
 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:1.1,bloom:.06,stars:.4,starThreshold:3.5,starLength:.18,halation:.4,softFocus:.25,saturation:1.35,split:.03,lift:new T.Color(.01,.01,.014),haze:0,vignette:.3,aberration:.002},
  update(t){
   camera.position.set(base.x+.18*loopSin(t,duration,1),base.y+.07*loopSin(t,duration,2,.6)+.03*loopSin(t,duration,3,1.1),base.z+.3*loopCos(t,duration,1));
   camera.lookAt(.4+.15*loopSin(t,duration,1,.4),1.55+.05*loopSin(t,duration,1,1.3),-30);
   camera.rotateZ(.008*loopSin(t,duration,1,2.1));
   sky.mesh.position.copy(camera.position);
  }};
}
