import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {shrubGeometry,fernGeometry,plantMaterials,plantMesh,scatter} from '../plants';
import {fbm3} from '../rocks';
import {heightfield,detailNoise} from './falls-kit';
import {starburst,horizonClouds,skyShape,polygonSdf,smoothPolygon,matte} from './cobalt-kit';
import {skyEnvironment,sunLight,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * Cobalt cove: a channel of electric-blue water running out between two
 * white-lavender sand banks to the open sea, tall coconut palms dark against
 * a deep cobalt sky framing both sides, a starburst sun up left of centre
 * with its glitter on the ripples, and bright cumulus banked along the
 * horizon. The camera floats slowly down the channel and back on a closed
 * path (nothing needs to tile).
 */
export async function cobaltCove(ctx:BuildContext):Promise<LoopScene>{
 const duration=12,fps=24,R=rng(91);
 const scene=new T.Scene();
 const el=22*Math.PI/180,az=-9*Math.PI/180;
 const sunDir=new T.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
 const sunColor=new T.Color(1,.93,.97);
 const sky=createSky({
  zenith:new T.Color(.005,.018,.106),mid:new T.Color(.025,.03,.457),horizon:new T.Color(.069,.13,.926),below:new T.Color(.02,.06,.4),
  sunDir,sunColor:new T.Color(40,38,44),sunSize:.008,sunGlow:.2,sunHalo:.04,sunAura:.015,
  clouds:{cover:.53,base:850,top:2200,scale:1/520,density:.15,lit:new T.Color(2.1,2.8,4.8),shade:new T.Color(.06,.34,2.8),churn:.14,silver:.55,fade:10500,steps:80,offset:new T.Vector2(-400,-2000)},
 },ctx.time,duration);
 horizonClouds(sky.material,6200,8600,[10000,12900]);
 skyShape(sky.material,{top:.4,pow:1.6,horizon:.2});
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.6;
 scene.fog=new T.Fog(new T.Color(.07,.13,.93),120,900);

 const camera=new T.PerspectiveCamera(60,16/9,.05,8000);

 // Land: two sand spits whose inner shores converge on the channel mouth.
 const left=polygonSdf(smoothPolygon([[-7.2,40],[-7.4,0],[-8.4,-22],[-10.5,-42],[-14,-60],[-19,-73],[-25,-79],[-32,-77],[-48,-68],[-90,-62],[-160,-60],[-160,40]],10));
 const right=polygonSdf(smoothPolygon([[7.8,40],[8.2,0],[9.6,-20],[12,-36],[15.5,-50],[20,-60],[26,-64],[33,-62],[52,-56],[100,-52],[160,-50],[160,40]],10));
 const landD=(x:number,z:number)=>Math.max(left(x,z),right(x,z));
 const heightAt=(x:number,z:number)=>{
  const d=landD(x,z)+(fbm3(x*.05,0,z*.05)-.5)*2.2;
  if(d<0)return -Math.min(7,.12+(-d)*.115)+(fbm3(x*.6,2,z*.6)-.5)*.06;
  const H=2.4+(fbm3(x*.03+5,0,z*.03)-.5)*1.2;
  return H*(1-Math.exp(-d*.15/H))+(fbm3(x*.1,1,z*.1)-.5)*.5*Math.min(1,d/12);
 };
 // Albedo above 1 on purpose: the reference's banks read paper-white lavender through ACES.
 const sandDry=new T.Color(1.7,1.57,4.2),sandWet=new T.Color(1.36,1.25,3.4),sandSea=new T.Color(1,.98,1.5);
 const landGeo=heightfield({x0:-110,x1:110,z0:-150,z1:24,step:.5,h:heightAt,color:(x,z,y,_s,c)=>{
  const n=.92+.16*fbm3(x*.3,0,z*.3);
  if(y<-.05)c.copy(sandSea).multiplyScalar(n);
  else c.copy(sandWet).lerp(sandDry,Math.min(1,Math.max(0,(y-.02)/.25))).multiplyScalar(n);
 }});
 const spectrum=waveSpectrum({seed:23,tile:5,loop:duration,minCycles:2,maxCycles:55,slope:.17,speed:.4,direction:-Math.PI/2+.3,spread:1.4});
 const absorb=new T.Vector3(1.15,.68,.04);
 const caustics=createCaustics(spectrum,ctx.time,{depth:1.0,sunDir,size:1024,grid:420,dispersion:.016,maxGain:40});
 const cu=causticUniforms(caustics,0,{absorb,blur:1.1,reflect:.12});
 const detail=detailNoise(5);detail.repeat.set(60,60);
 const land=new T.Mesh(landGeo,withCaustics(new T.MeshStandardMaterial({vertexColors:true,map:detail,roughness:.95}),cu));
 land.receiveShadow=true;scene.add(land);

 const sun={dir:sunDir,color:sunColor};
 const light=sunLight(sunDir,sunColor,3.2,new T.Vector3(0,0,-38),62,4096);scene.add(light,light.target);

 // Palms: dark against the sky, a big one framing each side, more on the spits.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(1,0,-.2).normalize(),.26);
 const leafDark=new T.Color(.025,.04,.03),leafLight=new T.Color(.06,.12,.075);
 // A faint teal glow lifts the leaves' blacks (the reference's silhouettes are grey-teal, not navy).
 const leafLift=new T.Color(.007,.011,.006);
 const palm=(seed:number,x:number,z:number,h:number,lean:number,leanDir:number,fronds=18,bow=.08)=>{
  const p=createPalm({seed,height:h,lean,leanDir,bow:h*bow,fronds,frondLength:h*.4,droop:1.05,leafDark,leafLight,oldFronds:.04,trunkColor:new T.Color(.13,.15,.15),trunkRadius:.2+h*.008},sway,sun);
  p.traverse(o=>{if(o instanceof T.Mesh&&!(o.material as T.Material).userData.matte){const m=o.material as T.MeshStandardMaterial;m.envMapIntensity=.2;m.roughness=.8;if(m.vertexColors)m.emissive.copy(leafLift);matte(m,.1);m.userData.matte=true;}});
  p.position.set(x,heightAt(x,z)-.1,z);scene.add(p);return p;
 };
 // Framing heroes (crowns ~20-25 degrees up at the frame sides).
 palm(11,-24,-27,14,6.8,-.12,20,.1);
 palm(12,27,-27,15,7.2,Math.PI+.2,20,.1);
 // A palm leaning far out over the channel on the right, mid distance.
 palm(13,15.5,-41,11,7.5,Math.PI+.12,17,.12);
 // The spits' far ends and the shore behind.
 const far:[number,number,number,number,number][]=[[-17,-58,10,2.4,.6],[-22,-66,8.5,1.6,.2],[-27,-73,9.5,2.5,.9],[-34,-70,7.5,1.2,-.4],[-15,-48,8,1.8,.3],[-38,-62,11,1,2.6],
  [20,-55,9,2,Math.PI-.3],[26,-60,7.5,1.4,Math.PI-.6],[31,-58,10,1.2,2.2],[18,-30,8.5,2.6,Math.PI+.3],[-14,-36,9,2.2,.1],[40,-50,12,1,2.8],[-50,-58,12,1.5,.4]];
 far.forEach(([x,z,h,l,d],i)=>palm(40+i*7,x,z,h,l,d,15+(i%3)));

 // Dark undergrowth along the spits.
 const mats=plantMaterials(sway,sun,{translucency:.25,roughness:.8});
 (mats.color as T.MeshStandardMaterial).envMapIntensity=.2;(mats.color as T.MeshStandardMaterial).emissive.copy(leafLift);matte(mats.color,.1);
 const dark={dark:new T.Color(.03,.05,.035),light:new T.Color(.08,.15,.1)};
 const bush=shrubGeometry({seed:7,radius:2.2,height:1.8,leaves:1600,leafSize:.4,...dark,sway:.1}).leaves;
 const fern=fernGeometry({seed:3,leaves:16,length:1.6,width:.2,...dark,sway:.3});
 const bushes:{p:T.Vector3;ry:number;s:number}[]=[],ferns:{p:T.Vector3;ry:number;s:number}[]=[];
 const plant=(list:typeof bushes,x:number,z:number,s:number)=>list.push({p:new T.Vector3(x,heightAt(x,z)-.25,z),ry:R()*6.28,s});
 for(let i=0;i<70;i++){
  const side=i%2?1:-1,z=-8-R()*68;
  const shore=side<0?-(9+Math.max(0,-z-20)*.2):(9.6+Math.max(0,-z-18)*.22);
  const x=shore+side*(11+R()*14);
  if(landD(x,z)<8)continue;
  plant(bushes,x,z,.8+R()*1.1);
 }
 // Big dark masses at both frame edges near the camera.
 for(const [x,z,s] of [[-22,-10,1.9],[-27,-16,2.2],[-24,-24,1.6],[-31,-28,2],[23,-10,1.8],[28,-15,2.1],[25,-25,1.5],[32,-27,2]] as const)plant(bushes,x,z,s);
 for(let i=0;i<40;i++){const side=i%2?1:-1,z=-6-R()*60,x=side*(17+R()*10+Math.max(0,-z-20)*.2);if(landD(x,z)<7)continue;plant(ferns,x,z,.9+R()*.8);}
 scene.add(plantMesh(scatter(bush,bushes),mats),plantMesh(scatter(fern,ferns),mats));

 // Little palm islets out on the horizon.
 const isleMat=new T.MeshStandardMaterial({color:new T.Color(.9,.86,.98),roughness:.95});
 const isleLeaf=matte(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.9,envMapIntensity:.2,fog:false}),.1);
 for(const [x,z,w,n] of [[-95,-260,46,7],[70,-300,38,6],[150,-230,30,4]] as const){
  const g=new T.SphereGeometry(1,40,12);g.scale(w,1.6,w*.4);const m=new T.Mesh(g,isleMat);m.position.set(x,-.7,z);scene.add(m);
  for(let k=0;k<n;k++){const px=x+(k/(n-1||1)-.5)*w*.9+(R()-.5)*4,pz=z+(R()-.5)*6;const p=createPalm({seed:200+k+x,height:11+R()*6,lean:1+R()*3,leanDir:R()*6.28,fronds:14,frondLength:5,leafDark,leafLight,trunkColor:new T.Color(.12,.1,.13),coconuts:false},sway,sun);p.traverse(o=>{if(o instanceof T.Mesh)(o.material as T.MeshStandardMaterial).fog=false;});p.position.set(px,.3,pz);scene.add(p);}
  const b=new T.Mesh(shrubGeometry({seed:300+x,radius:w*.35,height:4,leaves:600,leafSize:1.6,...dark,sway:.03}).leaves,isleLeaf);b.position.set(x,.2,z);b.scale.set(1,1,.5);scene.add(b);
 }

 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.006,.02,.65),refraction:.03,mirrorDistort:.045,glint:110,glintPower:2600,sheen:.45,sheenPower:220,glintSpread:28,
  reflectTint:new T.Color(.7,.75,1),reflectivity:.5,fresnelFloor:.02,glitter:{size:.03,tilt:.52,amount:.22,intensity:80,power:650}},{dir:sunDir,color:new T.Color(.88,.97,1)});
 const surface=new T.Mesh(new T.PlaneGeometry(9000,9000).rotateX(-Math.PI/2),water);scene.add(surface);

 scene.add(starburst({dir:sunDir,size:.36,color:new T.Color(1,.97,1),glow:new T.Color(.2,.32,1),intensity:1,angle:.38,spokes:18,mainLength:.28,diagLength:.16,mainRays:1.6,diagRays:.9,halo:.4,spokeBrightness:.4,mirror:.08},ctx.time,duration,camera));

 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:1,contrast:1.06,bloom:.08,stars:.55,starThreshold:5,starLength:.22,starAngle:.38,halation:.45,halationTint:new T.Color(.6,.55,1),halationThreshold:.8,softFocus:.32,saturation:1.2,
   split:.04,shadowTint:new T.Color(.5,.55,.6),highlightTint:new T.Color(.9,1,1),lift:new T.Color(.003,.004,.003),vignette:.36,aberration:.0026},
  update(t){
   // Float down the channel and back: a long, slow ellipse with a gentle bob and roll.
   camera.position.set(.9*loopSin(t,duration,1,.4),1.9+.07*loopSin(t,duration,2,.9),-2.2-2.2*loopCos(t,duration,1));
   camera.lookAt(camera.position.x*.4-1.2+.6*loopSin(t,duration,1,1.6),4.4+.25*loopSin(t,duration,1,2.2),camera.position.z-60);
   camera.rotateZ(.012*loopSin(t,duration,1,2.6));
   sky.mesh.position.copy(camera.position);
  }};
}
