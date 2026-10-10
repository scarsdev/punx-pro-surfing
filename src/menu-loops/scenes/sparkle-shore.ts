import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {shrubGeometry,fernGeometry,plantMaterials,plantMesh,scatter} from '../plants';
import {fbm3,rockGeometry} from '../rocks';
import {heightfield,detailNoise} from './falls-kit';
import {starburst,matte,cloneWithDepth,skyShape,smoothstep} from './cobalt-kit';
import {skyEnvironment,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * Sparkle shore: a palm-lined white beach running away to the left under a
 * starburst sun, shallow glowing-blue water along the sand, and a huge path
 * of glittering star sparkles on the ripples toward the sun. The camera
 * drifts sideways along the shore. Everything repeats every PERIOD metres
 * along x (shore line, sand, palms, plants, ripples, glitter, caustics), the
 * camera travels exactly one period per loop, and the sun, sky and shadow
 * frustum ride with it, so the video loops without a seam.
 */
const PERIOD=24;

export async function sparkleShore(ctx:BuildContext):Promise<LoopScene>{
 const duration=12,fps=24,R=rng(29);
 const scene=new T.Scene();
 const el=14.5*Math.PI/180,az=-56*Math.PI/180;
 const sunDir=new T.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
 const sunColor=new T.Color(1,.92,.9);
 // Fog is exactly the sky's horizon colour: the shore's far end (where the
 // repeats stop) dissolves into the horizon, so it can't shift between loops.
 const horizon=new T.Color(.05,.15,.58);
 const sky=createSky({
  zenith:new T.Color(.017,.045,.164),mid:new T.Color(.035,.084,.45),horizon,glow:horizon,below:new T.Color(.02,.07,.4),
  sunDir,sunColor:new T.Color(40,36,36),sunSize:.008,sunGlow:.2,sunHalo:.04,sunAura:.015,
 },ctx.time,duration);
 skyShape(sky.material,{top:.2,pow:1.75,horizon:.1});
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.6;
 scene.fog=new T.Fog(horizon,60,430);

 const camera=new T.PerspectiveCamera(56,16/9,.05,8000);

 // Periodic in x: the shore line, and noise sampled on a cylinder.
 const w=2*Math.PI/PERIOD,Rc=PERIOD/(2*Math.PI);
 const pn=(x:number,z:number,f:number,o=0)=>fbm3(Math.cos(w*x)*Rc*f+o,z*f,Math.sin(w*x)*Rc*f-o);
 const shoreZ=(x:number)=>-30+1.6*Math.sin(w*x)+.7*Math.sin(2*w*x+1.2);
 const heightAt=(x:number,z:number)=>{
  const u=shoreZ(x)-z+(pn(x,z,.12,3)-.5)*1.6; // >0 inland
  if(u<0)return -Math.min(3,.06+(-u)*.065+Math.max(0,-u-20)*.04)+(pn(x,z,.7,7)-.5)*.05;
  const H=1.35+(pn(x,z,.06,1)-.5)*.5;
  return H*(1-Math.exp(-u*.26/H))+(pn(x,z,.18,5)-.5)*.35*Math.min(1,u/8);
 };
 const X0=-300,X1=36;
 // Albedo above 1 on purpose: under the low sun the reference's beach still reads near-white
 // with a cool cyan cast through ACES.
 const sandDry=new T.Color(2,4.1,5.4),sandWet=new T.Color(1.5,3,4),sandSea=new T.Color(1.6,2.2,2.2);
 // White sand in the shallows (a pale glowing band along the beach), darker toward the deep.
 const seaFloor=(y:number)=>1.5-.8*smoothstep(-.2,-2.2,y);
 const landGeo=heightfield({x0:X0,x1:X1,z0:-64,z1:16,step:.5,h:heightAt,color:(x,z,y,_s,c)=>{
  const n=.9+.18*pn(x,z,.35,11);
  if(y<-.04)c.copy(sandSea).multiplyScalar(n*seaFloor(y));
  else c.copy(sandWet).lerp(sandDry,Math.min(1,Math.max(0,(y-.02)/.2))).multiplyScalar(n);
 }});
 // The far shore (fogged out) at a coarser step.
 const farGeo=heightfield({x0:-760,x1:X0+1,z0:-64,z1:16,step:1.5,h:heightAt,color:(_x,_z,y,_s,c)=>{if(y<-.04)c.copy(sandSea).multiplyScalar(seaFloor(y));else c.copy(sandDry);}});
 for(const g of [landGeo,farGeo]){const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i),-p.getZ(i));}

 // Periodic along x only (the glide axis); z stays continuous so the ripples don't lock into a boxy lattice.
 const spectrum=waveSpectrum({seed:41,tile:4,loop:duration,minCycles:1.2,maxCycles:46,slope:.16,speed:.33,direction:Math.PI/2,spread:1.3,period:{x:4,z:null}});
 const absorb=new T.Vector3(.6,.3,.12);
 // Caustics over a window that rides with the camera (a whole period per loop, so it repeats too).
 const WIN={dx:-46,z:-36,size:56};
 const caustics=createCaustics(spectrum,ctx.time,{depth:1.2,sunDir,size:4096,grid:1400,dispersion:.02,maxGain:40,window:{x:WIN.dx,z:WIN.z,size:WIN.size,margin:1.2}});
 const cu=causticUniforms(caustics,0,{absorb,blur:1.1});
 const detail=detailNoise(15);detail.repeat.set(1/4,1/4);
 const land=new T.Mesh(landGeo,withCaustics(new T.MeshStandardMaterial({vertexColors:true,map:detail,roughness:.95}),cu));
 land.receiveShadow=true;scene.add(land);
 const farLand=new T.Mesh(farGeo,land.material);scene.add(farLand);

 const sun={dir:sunDir,color:sunColor};
 const light=new T.DirectionalLight(sunColor,6);light.castShadow=true;light.shadow.mapSize.set(4096,4096);
 {const c=light.shadow.camera,e=48;c.left=-e;c.right=e;c.top=e;c.bottom=-e;c.near=.1;c.far=300;light.shadow.bias=-.0004;light.shadow.normalBias=.02;}
 scene.add(light,light.target);
 // Cool bounce from the open sea behind the camera: pale trunks, lit sand faces.
 const fill=new T.DirectionalLight(new T.Color(.6,.72,1),.9);fill.position.set(.25,.55,1);scene.add(fill);

 // One period of shore planting, cloned along x.
 const group=new T.Group();
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(.3,0,1).normalize(),.24);
 const leafDark=new T.Color(.003,.02,.003),leafLight=new T.Color(.02,.09,.012);
 // Faint glows lift the foliage's blacks: the reference's backlit palm crowns read grey-green
 // through the haze and its undergrowth deep green, never navy.
 const leafLift=new T.Color(.014,.022,.006),bushLift=new T.Color(.003,.009,0);
 const kinds=[0,1,2,3,4].map(k=>createPalm({seed:700+k*13,height:8.5+k*.9,lean:[.8,2.6,1.6,3.4,1.1][k],leanDir:Math.PI/2+[.3,-.4,.1,.5,-.2][k],bow:[.3,.9,.5,1.2,.4][k],fronds:21+k%3,frondLength:4+k*.25,droop:1.05,leafDark,leafLight,oldFronds:.04,trunkColor:new T.Color(.6,.85,1.5),trunkRadius:.19},sway,sun));
 for(const k of kinds)k.traverse(o=>{if(o instanceof T.Mesh){const m=o.material as T.MeshStandardMaterial;if(!m.userData.matte){m.envMapIntensity=m.map?.6:.2;m.roughness=.85;if(m.vertexColors)m.emissive.copy(leafLift);matte(m,m.map?.4:.1);m.userData.matte=true;}}});
 const atU=(x:number,u:number)=>{const z=shoreZ(x)-u;return new T.Vector3(x,heightAt(x,z),z);};
 const front:[number,number,number,number,number][]=[[0,10.5,1,.15,1],[8.6,11.6,3,-.3,.95],[16.8,10.2,0,.4,1.08]];
 for(const [x,u,k,ry,s] of front){const p=cloneWithDepth(kinds[k]);p.position.copy(atU(x,u)).add(new T.Vector3(0,-.1,0));p.rotation.y=ry;p.scale.setScalar(s);group.add(p);}
 const back:[number,number,number,number,number][]=[[4.4,15.5,4,.6,1.18],[12.6,17,2,-.5,1.25],[20.8,14.5,4,.2,1.1]];
 for(const [x,u,k,ry,s] of back){const p=cloneWithDepth(kinds[k]);p.position.copy(atU(x,u)).add(new T.Vector3(0,-.15,0));p.rotation.y=ry+Math.PI*.9;p.scale.setScalar(s);group.add(p);}

 const mats=plantMaterials(sway,sun,{translucency:.1,roughness:.8});
 (mats.color as T.MeshStandardMaterial).envMapIntensity=.08;(mats.color as T.MeshStandardMaterial).emissive.copy(bushLift);matte(mats.color,.1);
 const dark={dark:new T.Color(.0015,.01,.0015),light:new T.Color(.005,.026,.003)};
 const bush=shrubGeometry({seed:17,radius:2.3,height:2,leaves:1500,leafSize:.42,...dark,sway:.08}).leaves;
 const fern=fernGeometry({seed:19,leaves:16,length:1.5,width:.2,...dark,sway:.3});
 const bushes:{p:T.Vector3;ry:number;s:number}[]=[],ferns:{p:T.Vector3;ry:number;s:number}[]=[];
 for(let x=0;x<PERIOD;x+=1.6+R()*1.4){bushes.push({p:atU(x,13+R()*2.5).add(new T.Vector3(0,-.3,0)),ry:R()*6.28,s:.9+R()*.7});bushes.push({p:atU(x+.8,17.5+R()*6).add(new T.Vector3(0,-.4,0)),ry:R()*6.28,s:1.2+R()*.8});}
 for(let x=0;x<PERIOD;x+=1.2+R()*1.8)ferns.push({p:atU(x,11.2+R()*1.6),ry:R()*6.28,s:.8+R()*.6});
 const canopy=shrubGeometry({seed:23,radius:4.5,height:3.4,leaves:1300,leafSize:.85,...dark,sway:.05}).leaves;
 const crowns:{p:T.Vector3;ry:number;s:number}[]=[];
 for(let x=0;x<PERIOD;x+=3.5+R()*2.5)crowns.push({p:atU(x,22+R()*8).add(new T.Vector3(0,.4+R()*1.2,0)),ry:R()*6.28,s:.9+R()*.5});
 for(const m of [plantMesh(scatter(bush,bushes),mats),plantMesh(scatter(fern,ferns),mats),plantMesh(scatter(canopy,crowns),mats)]){m.castShadow=false;group.add(m);}
 // Pale coral rubble along the vegetation line.
 const rubbleMat=new T.MeshStandardMaterial({color:new T.Color(.85,.95,1.05),roughness:.9});
 const rubble:T.BufferGeometry[]=[];
 for(let i=0;i<34;i++){const x=R()*PERIOD,s=.18+R()*.35,g=rockGeometry({seed:900+i,size:new T.Vector3(s*1.3,s*.7,s),roughness:.3,detail:6,flatBottom:true});g.translate(...atU(x,10+R()*2.4).add(new T.Vector3(0,s*.15,0)).toArray());rubble.push(g);}
 const rubbleMesh=new T.Mesh(mergeAll(rubble),rubbleMat);rubbleMesh.castShadow=rubbleMesh.receiveShadow=true;group.add(rubbleMesh);
 for(let k=-31;k<=1;k++){const g=cloneWithDepth(group);g.position.x=k*PERIOD;scene.add(g);}

 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.035,.075,.2),refraction:.03,mirrorDistort:.04,glint:60,glintPower:2800,sheen:.22,sheenPower:200,glintSpread:26,
  reflectTint:new T.Color(1.1,1.2,1.1),reflectivity:.35,glitter:{size:.057,tilt:.62,amount:.3,intensity:115,power:520},glitterWrap:true},{dir:sunDir,color:new T.Color(.95,1,1)});
 const surface=new T.Mesh(new T.PlaneGeometry(9000,9000).rotateX(-Math.PI/2),water);scene.add(surface);

 scene.add(starburst({dir:sunDir,size:.3,color:new T.Color(1,.9,.8),glow:new T.Color(1,.78,.5),intensity:1,angle:.42,spokes:16,mainLength:.3,diagLength:.17,mainRays:1.7,diagRays:1,halo:.12,spokeBrightness:.4,mirror:.08},ctx.time,duration,camera));

 const yaw=-48*Math.PI/180,look=new T.Vector3(Math.sin(yaw),-Math.tan(6*Math.PI/180),-Math.cos(yaw));
 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:1,contrast:1.06,bloom:.08,stars:.6,starThreshold:3.5,starLength:.17,starAngle:.42,halation:.45,halationTint:new T.Color(1,.6,.45),halationThreshold:.8,softFocus:.3,saturation:1.1,
   split:.03,shadowTint:new T.Color(.5,.5,.5),highlightTint:new T.Color(.9,1,1),lift:new T.Color(.004,.009,.003),vignette:.6,aberration:.0026},
  update(t){
   // Drift left along the shore: exactly one PERIOD per loop.
   const x=-PERIOD*t/duration;
   camera.position.set(x,3.4+.07*loopSin(t,duration,2,.4),2+.25*loopSin(t,duration,1,1.1));
   camera.lookAt(camera.position.clone().addScaledVector(look,40).add(new T.Vector3(0,.3*loopSin(t,duration,1,2),0)));
   camera.rotateZ(.012*loopCos(t,duration,1,.7));
   sky.mesh.position.copy(camera.position);
   // Shadow frustum rides with the camera (no snapping), so after one period it repeats.
   caustics.moveWindow(x+WIN.dx,WIN.z);
   const focus=new T.Vector3(x-22,0,-30);
   light.target.position.copy(focus);light.position.copy(focus).addScaledVector(sunDir,120);light.target.updateMatrixWorld();
  }};
}

function mergeAll(parts:T.BufferGeometry[]){
 const pos:number[]=[],nor:number[]=[],idx:number[]=[];let off=0;
 for(const g of parts){const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));}
  const ix=g.index?Array.from(g.index.array):[...Array(p.count).keys()];for(const i of ix)idx.push(i+off);off+=p.count;}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setIndex(idx);return g;
}
