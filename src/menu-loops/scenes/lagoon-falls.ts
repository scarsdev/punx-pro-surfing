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
import {skyEnvironment,sunLight,texture,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * Open-sea paradise: a mossy rock ledge on the right crowned with a big palm
 * and lush foliage pours a waterfall into the sea (white foam splash, mist,
 * glittering spray); a small sandy islet with a palm on the left; teal to
 * cobalt sea with fine sparkling ripples out to a crisp horizon under a bright
 * blue sky. The camera floats low over the water on a slow closed lateral loop.
 */
export async function lagoonFalls(ctx:BuildContext):Promise<LoopScene>{
 const duration=10,fps=24,R=rng(57);
 const scene=new T.Scene();
 const sunDir=new T.Vector3(.5,.74,-.45).normalize(),sunColor=new T.Color(1,.95,.86),sunI=3.3;
 const sky=createSky({
  zenith:new T.Color(.06,.14,.62),mid:new T.Color(.13,.28,.92),horizon:new T.Color(.27,.47,1),below:new T.Color(.05,.18,.4),
  sunDir,sunColor:new T.Color(60,55,48),sunSize:.014,showSun:true,sunAura:.25,
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.55;

 const camera=new T.PerspectiveCamera(50,16/9,.05,6000);

 // Sea: fine ripples everywhere, shallows ring the islet and the ledge.
 const spectrum=waveSpectrum({seed:61,tile:6,loop:duration,minCycles:4,maxCycles:110,slope:.25,speed:.5,direction:Math.PI*.55,spread:2.2});
 const absorb=new T.Vector3(.48,.1,.06);
 const caustics=createCaustics(spectrum,ctx.time,{depth:1.5,sunDir,size:1024,grid:420,dispersion:.012,maxGain:30});
 const cuFloor=causticUniforms(caustics,0,{absorb,blur:1});
 const cuRock=causticUniforms(caustics,0,{absorb,reflect:.06,blur:1});

 const islet=new T.Vector2(-20,-25),mesa=new T.Vector2(9.6,-17);
 const floorH=(x:number,z:number)=>{
  const di=Math.hypot((x-islet.x)/11,(z-islet.y)/7.5),dm=Math.hypot((x-mesa.x)/9,(z-mesa.y)/9.5);
  let y=-10+(fbm3(x*.04,2,z*.04)-.5)*3;
  y=Math.max(y,-1.3-Math.max(0,di-.8)*9);
  y=Math.max(y,-2.2-Math.max(0,dm-.75)*10);
  return y;
 };
 const floorGeo=heightfield({x0:-90,x1:70,z0:-140,z1:20,step:1,h:floorH,color:(x,z,y,sl,c)=>{c.setRGB(.86,.82,.7).multiplyScalar(.85+.3*fbm3(x*.2,1,z*.2));}});
 const detail=detailNoise(9);detail.repeat.set(40,40);
 const floor=new T.Mesh(floorGeo,withCaustics(new T.MeshStandardMaterial({vertexColors:true,map:detail,roughness:.95}),cuFloor));floor.receiveShadow=true;scene.add(floor);

 // Islet: a low sand mound.
 const sandTex=detailNoise(13);sandTex.repeat.set(6,6);
 const isletGeo=new T.SphereGeometry(1,96,32);
 {const p=isletGeo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+(fbm3(x*2+4,0,z*2)-.5)*.35;p.setXYZ(i,x*11*k,y*1.15,z*6.5*k);}isletGeo.computeVertexNormals();}
 const sandMat=withCaustics(new T.MeshStandardMaterial({color:new T.Color(1,.84,.74),map:sandTex,roughness:.92}),cuFloor);
 const isletMesh=new T.Mesh(isletGeo,sandMat);isletMesh.position.set(islet.x,-.32,islet.y);isletMesh.castShadow=isletMesh.receiveShadow=true;scene.add(isletMesh);

 // Ledge: a mossy mesa with a notch where the falls pour toward the camera.
 const rockTex=await texture('/assets/terrain/textures/rock_face_03.webp');
 const rockMat=withCaustics(rockMaterial(rockTex,{scale:.3,color:new T.Color(1.05,1.75,1.25),moss:.85,mossColor:new T.Color(.05,.14,.025),normalStrength:2}),cuRock);rockMat.vertexColors=true;
 const fallAng=2.07,path:[number,number][]=[];
 for(let k=0;k<30;k++){const a=k/30*Math.PI*2,r=1+(fbm3(Math.cos(a)*1.5+9,0,Math.sin(a)*1.5)-.5)*.35;path.push([mesa.x+Math.cos(a)*6.4*r,mesa.y+Math.sin(a)*7*r]);}
 const angAt=(x:number,z:number)=>Math.atan2(z-mesa.y,x-mesa.x);
 const angDist=(a:number)=>{const d=a-fallAng;return Math.atan2(Math.sin(d),Math.cos(d));};
 // Height follows the angle around the mesa: low at the front, higher behind; the notch dips by the falls.
 const pathPt=(u:number,len:number)=>{const s=((u%len)+len)%len;let acc=0;for(let i=0;i<path.length;i++){const a=path[i],b=path[(i+1)%path.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(s<=acc+l){const t=(s-acc)/l;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];}acc+=l;}return path[0];};
 const notch=(u:number,len:number)=>{const [x,z]=pathPt(u,len);return Math.exp(-Math.pow(angDist(angAt(x,z))/.3,4));};
 const ledgeTop=(u:number,len:number)=>{const [x,z]=pathPt(u,len),a=angAt(x,z);return 3.5+1.3*(1-Math.cos(angDist(a)))*.5-.2*notch(u,len);};
 const mesaGeo=cliffWall({seed:41,path,closed:true,height:ledgeTop,bottom:-4,plateau:6.5,rim:.5,rough:.42,bulge:.75,bulgeFreq:.12,strata:{depth:.35,spacing:1.4},lean:.08,
  offset:(u,y,len)=>{const top=ledgeTop(u,len);return -notch(u,len)*(.35+1.1*smoothstep(top-.4,top-2.4,y));},
  smooth:(u,y,len)=>1-.75*notch(u,len)});
 const mesaMesh=new T.Mesh(mesaGeo,rockMat);mesaMesh.castShadow=mesaMesh.receiveShadow=true;scene.add(mesaMesh);
 const boulders:[number,number,number,number,number][]=[[4.6,-16,1.3,.9,1.5],[8.5,-9.8,1.1,.6,.9],[13.6,-10.2,1.6,1,1.4],[4.4,-20.5,1.2,.9,1.3],[16.5,-12.5,1.8,1.3,1.8]];
 for(const [i,[x,z,sx,sy,sz]] of boulders.entries()){
  const g=rockGeometry({seed:70+i,size:new T.Vector3(sx,sy,sz),roughness:.25,detail:40,flatBottom:true});
  g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(.85),3));
  const b=new T.Mesh(g,rockMat);b.position.set(x,sy*.1,z);b.castShadow=b.receiveShadow=true;scene.add(b);
 }

 // Find the lip on the actual (displaced) rock face.
 mesaMesh.updateMatrixWorld();
 const fallN=new T.Vector3(Math.cos(fallAng),0,Math.sin(fallAng));
 const lipY=3.5-.2-.5*.55;
 const ray=new T.Raycaster(new T.Vector3(mesa.x,lipY,mesa.y).addScaledVector(fallN,14),fallN.clone().negate());
 const hit=ray.intersectObject(mesaMesh)[0];
 const lip=(hit?hit.point.clone():new T.Vector3(mesa.x,lipY,mesa.y).addScaledVector(fallN,6.2)).addScaledVector(fallN,.3);lip.y=lipY;

 const light=sunLight(sunDir,sunColor,sunI,new T.Vector3(-4,2,-24),46,4096);scene.add(light,light.target);
 // Soft bounce off the bright sea, so the shaded ledge face reads mossy green rather than black.
 const fill=new T.DirectionalLight(new T.Color(.75,.95,1),1.3);fill.position.set(-.4,.25,1);scene.add(fill);
 const ambient=new T.Color(.22,.32,.6).multiplyScalar(.85);
 const wf=createWaterfall({seed:7,lip,dir:fallN,width:2.3,level:0,throw:1.1,spread:.2,speed:.62,curl:.12,
  foam:new T.Color(.95,.98,1),glass:new T.Color(.1,.27,.24),opacity:.94,streaks:46,gaps:.12,glassy:.55,
  sparkle:{density:.4,intensity:26,color:new T.Color(1,.88,.9)},drops:{count:160,size:.03,intensity:14},
  splash:{radius:1.4,height:.75,droplets:130,foamRadius:4.6,foamOpacity:1},mist:{count:26,size:2.6,opacity:.045,rise:2.6,drift:new T.Vector3(-1.5,0,1)},
  light:{dir:sunDir,color:sunColor.clone().multiplyScalar(sunI),ambient},viewHeight:ctx.height},ctx.time,duration);
 scene.add(wf.group);

 // Plants.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(-1,0,.25).normalize(),.3);
 const sun={dir:sunDir,color:sunColor};
 const mats=plantMaterials(sway,sun,{translucency:.6});
 const lush={dark:new T.Color(.014,.085,.006),light:new T.Color(.24,.52,.05)};
 const canopy=shrubGeometry({seed:22,radius:1.5,height:1.4,leaves:1100,leafSize:.26,...lush,sway:.08}).leaves;
 const clump=shrubGeometry({seed:24,radius:.9,height:.7,leaves:380,leafSize:.32,...lush,sway:.12}).leaves;
 const nearFalls=(p:T.Vector3)=>Math.abs(angDist(angAt(p.x,p.z)));
 const inner=(p:T.Vector3)=>Math.hypot((p.x-mesa.x)/6.4,(p.z-mesa.y)/7);
 const tops=ledgePoints(mesaGeo,{seed:5,minUp:.75,count:52,minY:2.7,filter:p=>(nearFalls(p)<.45?.04:1)*(inner(p)<.72?1:.08)*(Math.cos(angAt(p.x,p.z)-fallAng)>.3?.35:1)}).map(q=>({p:q.p.addScaledVector(q.n,-.2),ry:R()*6.28,s:.7+R()*.7}));
 const hangs=ledgePoints(mesaGeo,{seed:6,minUp:.4,count:34,minY:.6,maxY:2.7,filter:p=>nearFalls(p)<.3?0:1}).map(q=>({p:q.p,ry:R()*6.28,s:.4+R()*.5}));
 scene.add(plantMesh(scatter(canopy,tops),mats),plantMesh(scatter(clump,hangs),mats));
 const ferns=fernGeometry({seed:9,leaves:18,length:1.3,width:.16,...lush});
 const rimFerns=ledgePoints(mesaGeo,{seed:8,minUp:.55,count:26,minY:2.6,filter:p=>nearFalls(p)<.25?0:Math.max(0,Math.cos(angAt(p.x,p.z)-fallAng))+.1}).map(q=>({p:q.p,ry:R()*6.28,s:.8+R()*.6}));
 scene.add(plantMesh(scatter(ferns,rimFerns),mats));
 const topY=(x:number,z:number)=>{const h=new T.Raycaster(new T.Vector3(x,30,z),new T.Vector3(0,-1,0)).intersectObject(mesaMesh)[0];return h?h.point.y:4.5;};
 const palmSpecs:[number,number,number,number,number][]=[[7.6,-14.6,4.6,4.6,Math.PI*.95],[12,-18.5,6.8,2.4,Math.PI*.85],[14.8,-14.3,5.6,2,Math.PI*.6]];
 for(const [i,[x,z,h,lean,ld]] of palmSpecs.entries()){
  const palm=createPalm({seed:300+i*11,height:h,lean,leanDir:ld,bow:h*.1,fronds:17+i,frondLength:h*.42,leafDark:new T.Color(.012,.085,.008),leafLight:new T.Color(.17,.45,.025),oldFronds:.1,trunkColor:new T.Color(1.1,.92,.75)},sway,sun);
  palm.position.set(x,topY(x,z)-.15,z);scene.add(palm);
 }
 // Islet planting.
 const isletPalm=createPalm({seed:401,height:12.5,lean:2.4,leanDir:-.35,bow:1,fronds:18,frondLength:5,leafDark:new T.Color(.012,.085,.008),leafLight:new T.Color(.17,.45,.025),oldFronds:.1,trunkColor:new T.Color(1.1,.92,.75)},sway,sun);
 isletPalm.position.set(islet.x+3.5,.6,islet.y-.8);scene.add(isletPalm);
 const isletPlants:{p:T.Vector3;ry:number;s:number}[]=[];
 for(let i=0;i<14;i++){const a=R()*6.28,r=R()*3.4;isletPlants.push({p:new T.Vector3(islet.x+3.5+Math.cos(a)*r*1.6,.55,islet.y-.5+Math.sin(a)*r),ry:R()*6.28,s:.9+R()*.6});}
 scene.add(plantMesh(scatter(ferns,isletPlants),mats));
 const isletPalm2=createPalm({seed:409,height:7.5,lean:2.2,leanDir:.5,bow:.5,fronds:15,frondLength:3.2,leafDark:new T.Color(.012,.085,.008),leafLight:new T.Color(.17,.45,.025),oldFronds:.12,trunkColor:new T.Color(1.1,.92,.75)},sway,sun);
 isletPalm2.position.set(islet.x+6.2,.45,islet.y+1.2);scene.add(isletPalm2);
 scene.add(plantMesh(scatter(clump,isletPlants.slice(0,5).map(q=>({p:q.p.clone().add(new T.Vector3(.8,-.1,.4)),ry:q.ry,s:q.s*1.1}))),mats));

 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.002,.085,.19),refraction:.025,mirrorDistort:.04,glint:160,glintPower:2600,sheen:1.2,sheenPower:200,glintSpread:30,reflectTint:new T.Color(.34,.64,.64),
  reflectivity:.5,glitter:{size:.026,tilt:.55,amount:.3,intensity:85,power:2000},slopeScale:2.1},{dir:sunDir,color:new T.Color(1,.95,.88)});
 const surface=new T.Mesh(new T.PlaneGeometry(12000,12000).rotateX(-Math.PI/2),water);scene.add(surface);

 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:1.0,bloom:.07,stars:.6,starThreshold:5.5,starLength:.3,halation:.42,softFocus:.28,saturation:1.32,split:.06,haze:0,vignette:.32,aberration:.002},
  update(t){
   // Slow lateral float on an ellipse, a gentle bob and a little yaw.
   camera.position.set(1.7*loopSin(t,duration),1.35+.07*loopSin(t,duration,2,.5),.9*loopCos(t,duration));
   camera.lookAt(-.3+.9*loopSin(t,duration),4.6+.12*loopSin(t,duration,1,1.7),-60);
   camera.rotateZ(.01*loopSin(t,duration,1,2.3));
   sky.mesh.position.copy(camera.position);
  }};
}

function smoothstep(a:number,b:number,x:number){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}
