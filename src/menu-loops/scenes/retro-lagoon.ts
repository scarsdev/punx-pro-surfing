import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {shrubGeometry,fernGeometry,plantMaterials,plantMesh,scatter} from '../plants';
import {rockMaterial,fbm3} from '../rocks';
import {createWaterfall} from '../waterfall';
import {cliffWall,heightfield,detailNoise} from './falls-kit';
import {grassTexture,sandTexture,splatMaterial} from './splat';
import {skyEnvironment,sunLight,texture,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * A 1990s pre-rendered jungle lagoon: a single waterfall pouring out from
 * under a dense round dome of trees at the back, jungle walls and palms either
 * side, white sand beaches left and right, the corner of a thatched hut at the
 * right edge, deep cobalt rippled water in front. Saturated, crunchy colour.
 * The camera pushes in slowly toward the falls and eases back.
 */
export async function retroLagoon(ctx:BuildContext):Promise<LoopScene>{
 const duration=12,fps=24,R=rng(1997);
 const scene=new T.Scene();
 const sunDir=new T.Vector3(-.38,.82,.42).normalize(),sunColor=new T.Color(1,.96,.84),sunI=3.8;
 const glintDir=new T.Vector3(.05,.5,-.86).normalize();
 const sky=createSky({
  zenith:new T.Color(.2,.24,.68),mid:new T.Color(.36,.4,.76),horizon:new T.Color(.72,.74,1),below:new T.Color(.1,.2,.45),
  sunDir,sunColor:new T.Color(40,38,34),sunSize:.014,showSun:false,sunAura:0,
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.35;

 const camera=new T.PerspectiveCamera(50,16/9,.05,5000);

 // Lagoon: the far shoreline curves back into a recess where the falls land.
 // The pool runs right up to the rock under the falls, so the water lands in it, not on sand.
 const shoreZ=(x:number)=>-28-14*Math.exp(-Math.pow((x-.5)/7,2))-3.4*Math.exp(-Math.pow((x-1.2)/3.6,2))+4*smoothstep(8,26,x)+.5*Math.sin(x*.3);
 // Jungle slopes climb toward the frame edges; the dome over the falls stands apart.
 const sideRise=(x:number)=>Math.max(0,Math.abs(x-.5)-9)*.55;
 const groundH=(x:number,z:number)=>{
  const d=shoreZ(x)-z;
  if(d<0)return Math.max(-3.4,d*.3)+(fbm3(x*.12,3,z*.12)-.5)*.4;
  const beach=Math.min(d,5)*.09;
  return beach+(Math.max(0,d-5)*.42+sideRise(x))*smoothstep(4,9,d)+(fbm3(x*.08,1,z*.08)-.5)*2*smoothstep(5,12,d);
 };
 const geo=heightfield({x0:-90,x1:90,z0:-110,z1:14,step:.5,h:groundH,color:(x,z,y,sl,c)=>c.setRGB(1,1,1)});
 {
  const p=geo.attributes.position,mix=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),d=shoreZ(x)-z,edge=(x>6?6.5:4.2)+(fbm3(x*.3,2,z*.3)-.5)*1.6;mix[i*3]=d<edge&&p.getY(i)<.75?1:0;}
  geo.setAttribute('aMix',new T.BufferAttribute(mix,3));
 }
 const grass=grassTexture({seed:13,base:'#3a581a',light:'#6e9a26',dark:'#202e0a',specks:['#86a040','#141e06'],speckDensity:1200});
 const sand=sandTexture({seed:14,base:'#fff6e0',light:'#ffffff',dark:'#e6d6b0'});
 const spectrum=waveSpectrum({seed:131,tile:6,loop:duration,minCycles:6,maxCycles:110,slope:.2,speed:.5,direction:Math.PI*.5,spread:1.5});
 const absorb=new T.Vector3(.62,.17,.07);
 const caustics=createCaustics(spectrum,ctx.time,{depth:2,sunDir,size:1024,grid:420,dispersion:.012,maxGain:26});
 const groundMat=withCaustics(splatMaterial({grass,sand,noise:detailNoise(17),scale:{grass:1/4,sand:1/3},rough:.9,wetY:.1,wetColor:new T.Color(.8,.8,.74),key:'retro-lagoon'}),causticUniforms(caustics,0,{absorb,blur:1}));
 const ground=new T.Mesh(geo,groundMat);ground.receiveShadow=true;scene.add(ground);

 // Dark mossy rock behind the falls (mostly hidden by the canopy).
 const rockTex=await texture('/assets/terrain/textures/rock_face_03.webp');
 const rockMat=withCaustics(rockMaterial(rockTex,{scale:.3,color:new T.Color(.42,.44,.2),moss:.9,mossColor:new T.Color(.06,.15,.02),normalStrength:1.6}),causticUniforms(caustics,0,{absorb,reflect:.08}));rockMat.vertexColors=true;
 const lipY=8.2,fallX=1.2;
 const wallPath:[number,number][]=[[-10,-38.5],[-4.5,-42],[fallX,-43],[6.5,-41.8],[11,-38]];
 const uFall=Math.hypot(5.5,3.5)+Math.hypot(5.7,1);
 const notch=(u:number)=>Math.exp(-Math.pow((u-uFall)/4.6,4));
 const wall=cliffWall({seed:9,path:wallPath,face:1,height:u=>lipY+.6+(1-notch(u))*Math.sin(u*.5)*.5-.72*notch(u),bottom:-4,plateau:6,rim:.8,rough:.35,bulge:.8,strata:{depth:.3,spacing:1.6},lean:.04,
  offset:(u,y)=>-1.2*notch(u)*smoothstep(lipY+.2,lipY-1.5,y),smooth:u=>1-.85*notch(u)});
 const wallMesh=new T.Mesh(wall,rockMat);wallMesh.castShadow=wallMesh.receiveShadow=true;scene.add(wallMesh);
 wallMesh.updateMatrixWorld();
 // The lip sits just proud of the rim, so the curtain clears every bulge below it.
 const hit=new T.Raycaster(new T.Vector3(fallX,lipY+.25,-30),new T.Vector3(0,0,-1)).intersectObject(wallMesh)[0];
 const lip=new T.Vector3(fallX,lipY,(hit?hit.point.z:-43)+.5);

 const light=sunLight(sunDir,sunColor,sunI,new T.Vector3(0,5,-36),52,4096);light.shadow.radius=1.5;scene.add(light,light.target);
 const fill=new T.DirectionalLight(new T.Color(.6,.8,1),.7);fill.position.set(.2,.3,1);scene.add(fill);
 // Warm bounce from the sand and leaves: jungle shade reads olive, not sky-blue.
 scene.add(new T.HemisphereLight(new T.Color(1,.9,.55),new T.Color(.55,.55,.15),.6));

 const ambient=new T.Color(.22,.3,.6).multiplyScalar(.8);
 // A tapering curtain: narrower at the rounded lip, strands feathering apart toward the pool.
 const wf=createWaterfall({seed:3,lip,dir:new T.Vector3(0,0,1),width:5.2,level:0,throw:.9,spread:.6,speed:.62,curl:.25,lipArc:.3,raggedTop:.35,feather:.35,foamCover:.36,
  foam:new T.Color(.92,.96,1),glass:new T.Color(.2,.32,.76),opacity:1,streaks:36,gaps:.1,glassy:.55,
  sparkle:{density:.35,intensity:30,color:new T.Color(1,.95,1)},drops:{count:120,size:.035,intensity:14},
  splash:{radius:1.6,height:1.5,droplets:130,foamRadius:3,foamOpacity:1},mist:{count:26,size:3,opacity:.045,rise:3,drift:new T.Vector3(.4,0,1)},
  light:{dir:sunDir,color:sunColor.clone().multiplyScalar(sunI),ambient},viewHeight:ctx.height},ctx.time,duration);
 scene.add(wf.group);

 // Jungle: big round canopies packed over the slopes and in a dome above the falls.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(1,0,.2).normalize(),.2);
 const sun={dir:sunDir,color:sunColor};
 const mats=plantMaterials(sway,sun,{translucency:.5,key:'retro'});
 // Leaves take little of the blue sky (its sheen turned every shadow teal); the warm bounce fills them instead.
 const leafEnv=(m:T.Material)=>{const s=m as T.MeshStandardMaterial;s.envMap=scene.environment;s.envMapIntensity=.12;};
 leafEnv(mats.color);
 const jungle={dark:new T.Color(.009,.022,.001),light:new T.Color(.3,.46,.014)};
 const crown=shrubGeometry({seed:41,radius:4.2,height:3.6,leaves:2600,leafSize:.72,...jungle,sway:.03}).leaves;
 const crownS=shrubGeometry({seed:43,radius:2.4,height:2,leaves:1300,leafSize:.55,...jungle,sway:.05}).leaves;
 const onGround=(x:number,z:number,dy=0)=>new T.Vector3(x,groundH(x,z)+dy,z);
 const big:{p:T.Vector3;ry:number;s:number}[]=[],small:{p:T.Vector3;ry:number;s:number}[]=[];
 // Dome over the falls: tiers of crowns rising behind the lip.
 // A rounded dome: crowns on a hemisphere centred behind the lip.
 const domeC=new T.Vector3(fallX,4,-50),domeR=new T.Vector3(13,12,9);
 for(let i=0;i<34;i++){
  const a=(i/34)*Math.PI*2*3.7,el=Math.acos(1-((i*.618)%1)*.95);
  const n=new T.Vector3(Math.sin(el)*Math.cos(a),Math.cos(el),Math.sin(el)*Math.sin(a));
  if(n.z>.35)continue;
  big.push({p:domeC.clone().add(n.multiply(domeR)),ry:R()*6.28,s:1+R()*.35});
 }
 // Low crowns hugging the lip, so the water bursts out of the foliage.
 for(const [x,y,z,s] of [[-4.1,8.9,-41.6,.85],[6.5,8.9,-41.2,.85],[-7.2,5.4,-39.6,1.1],[9.4,5.4,-38.8,1.1],[fallX,11,-44.5,1]] as const)
  small.push({p:new T.Vector3(x,y,z),ry:R()*6.28,s});
 // Side walls of jungle behind the beaches, climbing toward the frame edges.
 const hutX=26;
 for(let i=0;i<110;i++){
  const side=i%2?1:-1,x=.5+side*(10+R()*48),d=7+R()*26,z=shoreZ(x)-d;
  if(Math.abs(x-hutX)<6&&d<14)continue;
  big.push({p:onGround(x,z,1.8+R()*1.5),ry:R()*6.28,s:.9+R()*.6+d*.01});
 }
 for(let i=0;i<60;i++){
  const side=i%2?1:-1,x=.5+side*(10.5+R()*40),d=5.5+R()*4,z=shoreZ(x)-d;
  if(Math.abs(x-hutX)<5)continue;
  small.push({p:onGround(x,z,.6),ry:R()*6.28,s:.8+R()*.6});
 }
 // Jungle growing on the rock either side of the falls, so the shade beside the water is leaves, not a cave.
 const wallZ=(x:number,y:number)=>{const h=new T.Raycaster(new T.Vector3(x,y,-30),new T.Vector3(0,0,-1)).intersectObject(wallMesh)[0];return h?h.point.z:-42;};
 for(const [x,y,s] of [[-4.7,.6,.75],[-5.6,3.6,.7],[-3.7,5.9,.55],[-6.6,6.5,.7],[6.9,.5,.75],[7.6,3.4,.7],[5.9,6.1,.55],[8.6,6.4,.7],
  [-8.4,4.6,.8],[-2.6,7.3,.5],[-5,7.6,.6],[-7.6,7.8,.65],[5.2,7.4,.5],[7.4,7.7,.6],[9.8,7.6,.65],[10.4,4.4,.8],[-3.4,2.9,.5],[6,2.8,.5]] as const)
  small.push({p:new T.Vector3(fallX+x-1.2,y,wallZ(fallX+x-1.2,Math.max(y,.5))+.6),ry:R()*6.28,s});
 scene.add(plantMesh(scatter(crown,big),mats),plantMesh(scatter(crownS,small),mats));
 // Leaves hanging over the lip: crowns tipped toward the camera break the top of the curtain.
 const overhang=mergeGeometries(([[-2.5,-.7,1.1,.42],[-1.2,-.25,1,.36],[.3,-.05,1.1,.34],[1.6,-.2,.9,.36],[2.9,-.65,1.1,.42],[-.5,.4,.6,.45],[1.1,.45,.7,.45]] as const).map(([x,y,dz,s])=>
  crownS.clone().applyMatrix4(new T.Matrix4().compose(new T.Vector3(fallX+x,lipY+y,lip.z+dz),new T.Quaternion().setFromEuler(new T.Euler(.75,R()*6.28,0,'YXZ')),new T.Vector3(s,s*.8,s)))))!;
 scene.add(plantMesh(overhang,mats));
 const ferns=fernGeometry({seed:19,leaves:18,length:1.6,width:.22,...jungle});
 const fernPlace:{p:T.Vector3;ry:number;s:number}[]=[];
 for(let i=0;i<60;i++){const side=i%2?1:-1,x=.5+side*(10+R()*30),d=6.5+R()*3,z=shoreZ(x)-d;if(Math.abs(x-hutX)<4)continue;fernPlace.push({p:onGround(x,z,-.05),ry:R()*6.28,s:.8+R()*.8});}
 scene.add(plantMesh(scatter(ferns,fernPlace),mats));

 // Palms either side, leaning in over the beaches.
 const palms:[number,number,number,number,number][]=[
  // x, d (inland), height, lean, lean dir
  [-15,4.5,13.5,3.2,-.15],[-19,6,16,2.4,.1],[-26,3,18,3,-.3],[-31,8,14,1.6,.3],
  [15.5,3.5,19,7.5,Math.PI+.22],[22,4.5,15.5,3.4,Math.PI-.1],[28,7,17,2.4,Math.PI+.4],
 ];
 for(const [i,[x,d,h,lean,ld]] of palms.entries()){
  const palm=createPalm({seed:900+i*31,height:h,lean,leanDir:ld,bow:h*.06,fronds:18+Math.floor(R()*4),frondLength:h*.36,
   leafDark:new T.Color(.01,.04,.001),leafLight:new T.Color(.24,.43,.025),oldFronds:.1,trunkColor:new T.Color(1.35,1,.7)},sway,sun);
  palm.position.copy(onGround(x,shoreZ(x)-d,-.1));scene.add(palm);
  palm.traverse(o=>{const m=(o as T.Mesh).material as T.MeshStandardMaterial|undefined;if(m?.vertexColors)leafEnv(m);});
 }

 // The corner of a thatched hut at the right edge.
 const thatch=await texture('/assets/terrain/textures/thatch_roof_angled_diff.webp');thatch.repeat.set(3,3);
 const hut=new T.Group();
 const roofMat=new T.MeshStandardMaterial({map:thatch,color:new T.Color(1.9,.82,.36),roughness:.9});
 const roof=new T.Mesh(new T.ConeGeometry(4.6,3,4,1,true),roofMat);roof.rotation.y=Math.PI/4;roof.position.y=3.9;roof.castShadow=roof.receiveShadow=true;
 const wood=new T.MeshStandardMaterial({color:new T.Color(.42,.26,.13),roughness:.8});
 for(const [px,pz] of [[-2.3,2.3],[2.3,2.3],[-2.3,-2.3],[2.3,-2.3]]){const post=new T.Mesh(new T.CylinderGeometry(.12,.14,2.6,8),wood);post.position.set(px,1.3,pz);post.castShadow=true;hut.add(post);}
 const deck=new T.Mesh(new T.BoxGeometry(5.4,.25,5.4),wood);deck.position.y=.15;deck.receiveShadow=deck.castShadow=true;
 hut.add(roof,deck);
 hut.position.copy(onGround(hutX,shoreZ(hutX)-6,0));hut.rotation.y=.35;scene.add(hut);
 // A wooden lounger on the right beach.
 const lounger=new T.Group();
 for(let k=0;k<7;k++){const slat=new T.Mesh(new T.BoxGeometry(.65,.05,.18),wood);slat.position.set(0,.38+(k>4?(k-4)*.22:0),-.9+k*.26);slat.rotation.x=k>4?-.8:0;slat.castShadow=true;lounger.add(slat);}
 for(const sx of [-.3,.3])for(const sz of [-.85,.6]){const leg=new T.Mesh(new T.BoxGeometry(.06,.36,.06),wood);leg.position.set(sx,.18,sz);lounger.add(leg);}
 lounger.position.copy(onGround(19,shoreZ(19)-3.6,0));lounger.rotation.y=-.5;lounger.scale.setScalar(1.4);scene.add(lounger);

 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.03,.075,.36),refraction:.03,mirrorDistort:.06,glint:4,glintPower:900,sheen:.9,sheenPower:22,glintSpread:20,reflectTint:new T.Color(.85,.92,1),
  reflectivity:.72,fresnelFloor:.03,glitter:{size:.03,tilt:.9,amount:.45,intensity:16,power:500},slopeScale:2.8},{dir:glintDir,color:new T.Color(1,.98,1)});
 const surface=new T.Mesh(new T.PlaneGeometry(4000,4000).rotateX(-Math.PI/2),water);scene.add(surface);

 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:1.15,bloom:.05,stars:.2,starThreshold:7,starLength:.25,halation:.25,halationThreshold:1.1,softFocus:.08,aberration:.0018,saturation:1.6,contrast:1.12,
   split:.04,shadowTint:new T.Color(.3,.35,1),highlightTint:new T.Color(1,.9,.7),vignette:.25,posterize:26,
   // No blue floor under the shadows: the jungle's darks stay olive.
   lift:new T.Color(.006,.007,.004),
   // The foreground ripples run paler and softer, as in the reference's sunlit shallows.
   bottomTint:new T.Color(1.28,1.2,1.22)},
  update(t){
   // Slow push toward the falls and ease back, with a little sway and bob.
   const k=(1-loopCos(t,duration))/2;
   camera.position.set(.8*loopSin(t,duration),2.1+.05*loopSin(t,duration,2,.3),6-8*k);
   camera.lookAt(.8+.4*loopSin(t,duration,1,.9),5.2+.1*loopSin(t,duration,1,2),-40);
   camera.rotateZ(.006*loopSin(t,duration,1,1.2));
   sky.mesh.position.copy(camera.position);
  }};
}

function smoothstep(a:number,b:number,x:number){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}
