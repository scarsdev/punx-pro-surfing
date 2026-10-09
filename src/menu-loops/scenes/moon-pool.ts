import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {createPalm,swayUniforms} from '../palm';
import {shrubGeometry,grassGeometry,plantMaterials,plantMesh,scatter} from '../plants';
import {fbm3} from '../rocks';
import {samplePath,sweep} from '../shapes';
import {canvasTexture,skyEnvironment,sunLight,texture,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * Blue-hour dream: a glowing blue pool with terracotta coping and a navy
 * greek-key band, the full moon breaking into a cluster of glints on the
 * ripples, violet sky, silhouetted palms, pink hibiscus, lawn and a glimpse
 * of dark sea. The camera floats on a slow closed path.
 */
export async function moonPool(ctx:BuildContext):Promise<LoopScene>{
 const duration=10,fps=24,R=rng(17);
 const scene=new T.Scene();
 // Moon a touch left of straight ahead, 14 degrees up: its glints land mid-pool.
 const el=14*Math.PI/180,az=-3*Math.PI/180;
 const moonDir=new T.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
 const moonColor=new T.Color(.72,.66,1);
 const sky=createSky({
  zenith:new T.Color(.02,.022,.42),mid:new T.Color(.06,.06,.6),horizon:new T.Color(.3,.26,.78),glow:new T.Color(.66,.42,.8),glowHeight:.06,below:new T.Color(.05,.04,.16),
  sunDir:moonDir,sunColor:new T.Color(9,8,11),sunSize:.024,sunGlow:.45,sunHalo:.22,sunAura:.12,
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.35;
 scene.fog=new T.Fog(new T.Color(.35,.25,.7),30,300);

 const camera=new T.PerspectiveCamera(55,16/9,.05,4000);

 // The pool sits at an angle to the view (far edge running down to the right).
 // Local frame: x in [X0,X1], z in [ZF,ZN]; COPE_Y = coping top.
 const X0=-4.5,X1=1.8,ZF=-5,ZN=5,D=1.5,COPE_Y=.2,BAND=.13,B=.9,BN=.3;
 const pool=new T.Group();pool.rotation.y=-25*Math.PI/180;pool.position.set(.46,0,-2.07);pool.updateMatrixWorld();scene.add(pool);
 const toLocal=new T.Matrix4().copy(pool.matrixWorld).invert();
 const local=(x:number,z:number)=>new T.Vector3(x,0,z).applyMatrix4(toLocal);

 const spectrum=waveSpectrum({seed:71,tile:3,loop:duration,minCycles:2,maxCycles:22,slope:.17,speed:.4,falloff:1.05});
 const caustics=createCaustics(spectrum,ctx.time,{depth:D,sunDir:moonDir,size:1024,grid:420,dispersion:.01,maxGain:30});
 const absorb=new T.Vector3(1.1,.4,.05);
 const cu=causticUniforms(caustics,0,{absorb,blur:1.1});

 // Underwater: white plaster lit by the pool lamps (emissive blue) plus the moon's caustic net.
 const plaster=canvasTexture(512,512,g=>{const r=rng(4);g.fillStyle='#f4f8ff';g.fillRect(0,0,512,512);for(let i=0;i<9000;i++){const v=225+r()*30|0;g.fillStyle=`rgba(${v},${v},${v+5},.6)`;g.fillRect(r()*512,r()*512,2,2);}});
 plaster.repeat.set(.5,.5);
 const glow=new T.Color(.02,.1,1.05);
 // The lamp glow is modulated by the caustic net so the floor shows bright wandering lines.
 const lampNet=(m:T.MeshStandardMaterial,k:number)=>{const prior=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=(sh,r)=>{prior.call(m,sh,r);sh.uniforms.uNet={value:k};
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uNet;')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=1.-uNet*.45+uNet*.4*dot(causticAt(vMLWorld),vec3(.333));');};
  m.customProgramCacheKey=()=>'ml-lampnet|'+key;return m;};
 const floorMat=lampNet(withCaustics(new T.MeshStandardMaterial({map:plaster,color:new T.Color(.85,.9,1),emissive:glow,roughness:.5,side:T.DoubleSide}),cu),1);
 const floor=new T.Mesh(new T.PlaneGeometry(X1-X0,ZN-ZF).rotateX(-Math.PI/2),floorMat);floor.position.set((X0+X1)/2,-D,(ZF+ZN)/2);pool.add(floor);
 const wallMat=withCaustics(new T.MeshStandardMaterial({map:plaster,color:new T.Color(.85,.9,1),emissive:glow.clone().multiplyScalar(.8),roughness:.5,side:T.DoubleSide}),cu);
 // Greek-key band just under the coping.
 const keyTex=canvasTexture(512,128,g=>{
  g.fillStyle='#e9ecf5';g.fillRect(0,0,512,128);g.fillStyle='#14215e';
  g.fillRect(0,0,512,10);g.fillRect(0,118,512,10);
  const u=128/9,L=(x:number,y:number,w:number,h:number,o:number)=>g.fillRect(o+x*u,10+y*u*(108/128),w*u,h*u*(108/128));
  for(let k=0;k<4;k++){const o=k*128;L(0,7,9,1,o);L(1,1,1,7,o);L(1,1,6,1,o);L(6,1,1,5,o);L(3,5,4,1,o);L(3,3,1,3,o);}
 });
 keyTex.repeat.set(1/.48,1);
 const keyMat=new T.MeshStandardMaterial({map:keyTex,roughness:.25,side:T.DoubleSide,emissive:new T.Color(.03,.05,.2),emissiveMap:keyTex});
 const walls:[number,number,number,number][]=[[X0,ZF,X1,ZF],[X1,ZF,X1,ZN],[X1,ZN,X0,ZN],[X0,ZN,X0,ZF]];
 for(const [ax,az2,bx,bz] of walls){
  const len=Math.hypot(bx-ax,bz-az2),mx=(ax+bx)/2,mz=(az2+bz)/2,ry=Math.atan2(-(bz-az2),bx-ax);
  const w=new T.Mesh(new T.PlaneGeometry(len,D+COPE_Y-BAND),wallMat);w.position.set(mx,(-D+COPE_Y-BAND)/2,mz);w.rotation.y=ry;pool.add(w);
  const bg=new T.PlaneGeometry(len,BAND);const uv=bg.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*len);
  const b=new T.Mesh(bg,keyMat);b.position.set(mx,COPE_Y-BAND/2-.01,mz);b.rotation.y=ry;pool.add(b);
 }

 // Terracotta tiles: 30 cm squares, grout recessed (bump), per-tile tone.
 const tileTex=canvasTexture(512,512,g=>{const r=rng(9);
  g.fillStyle='#7a5a44';g.fillRect(0,0,512,512);
  for(let y=0;y<2;y++)for(let x=0;x<2;x++){const k=.85+r()*.3;
   const gr=g.createLinearGradient(x*256,y*256,x*256+256,y*256+256);gr.addColorStop(0,`rgb(${248*k|0},${168*k|0},${98*k|0})`);gr.addColorStop(1,`rgb(${232*k|0},${145*k|0},${78*k|0})`);
   g.fillStyle=gr;g.beginPath();g.roundRect(x*256+7,y*256+7,242,242,18);g.fill();
   for(let i=0;i<700;i++){const v=r();g.fillStyle=`rgba(${v>.5?255:60},${v>.5?190:30},${v>.5?140:10},.08)`;g.fillRect(x*256+10+r()*236,y*256+10+r()*236,3+r()*6,3+r()*6);}
  }
 });
 const tileBump=canvasTexture(512,512,g=>{g.fillStyle='#000';g.fillRect(0,0,512,512);for(let y=0;y<2;y++)for(let x=0;x<2;x++){const gr=g.createRadialGradient(x*256+128,y*256+128,60,x*256+128,y*256+128,180);gr.addColorStop(0,'#fff');gr.addColorStop(1,'#bbb');g.fillStyle=gr;g.beginPath();g.roundRect(x*256+8,y*256+8,240,240,22);g.fill();}},{srgb:false});
 tileTex.repeat.set(1/.6,1/.6);tileBump.repeat.set(1/.6,1/.6);
 const tileMat=new T.MeshStandardMaterial({map:tileTex,bumpMap:tileBump,bumpScale:3,roughness:.5,side:T.DoubleSide});
 // Deck slab with the pool cut out (UVs in metres), bullnose runs, corner squares.
 const shape=new T.Shape();shape.moveTo(X0-B,-(ZN+B));shape.lineTo(X1+B,-(ZN+B));shape.lineTo(X1+B,-(ZF-B));shape.lineTo(X0-B,-(ZF-B));shape.closePath();
 const hole=new T.Path();hole.moveTo(X0-BN,-(ZN+BN));hole.lineTo(X0-BN,-(ZF-BN));hole.lineTo(X1+BN,-(ZF-BN));hole.lineTo(X1+BN,-(ZN+BN));hole.closePath();
 shape.holes.push(hole);
 const deck=new T.Mesh(new T.ShapeGeometry(shape).rotateX(-Math.PI/2),tileMat);deck.position.y=COPE_Y+.06;deck.receiveShadow=true;pool.add(deck);
 const bull:[number,number][]=[[-.05,-.04],[-.07,0],[-.06,.035],[-.03,.055],[0,.06],[BN,.06]];
 const edges:[T.Vector3,T.Vector3,T.Vector3][]=[
  [new T.Vector3(X0,0,ZF),new T.Vector3(X1,0,ZF),new T.Vector3(0,0,-1)],
  [new T.Vector3(X1,0,ZF),new T.Vector3(X1,0,ZN),new T.Vector3(1,0,0)],
  [new T.Vector3(X1,0,ZN),new T.Vector3(X0,0,ZN),new T.Vector3(0,0,1)],
  [new T.Vector3(X0,0,ZN),new T.Vector3(X0,0,ZF),new T.Vector3(-1,0,0)],
 ];
 for(const [a,b,out] of edges){
  const path=samplePath(t=>a.clone().lerp(b,t).setY(COPE_Y),2);
  const sgn=Math.sign(path[0].n.dot(out))||1;
  const m=new T.Mesh(sweep(path,bull.map(([x,y])=>[x*sgn,y] as [number,number])),tileMat);m.receiveShadow=true;pool.add(m);
 }
 for(const [cx,cz] of [[X0,ZF],[X1,ZF],[X1,ZN],[X0,ZN]]){const c=new T.Mesh(new T.PlaneGeometry(BN,BN).rotateX(-Math.PI/2),tileMat);c.position.set(cx+(cx===X0?-BN/2:BN/2),COPE_Y+.06,cz+(cz===ZF?-BN/2:BN/2));pool.add(c);}

 // Lawn down to a strip of beach and the sea.
 const SEA=-16.5;
 const groundH=(x:number,z:number)=>{const k=Math.min(1,Math.max(0,(-z-9.5)/4));return COPE_Y+.03+(fbm3(x*.08,0,z*.08)-.5)*.5*k-Math.pow(Math.max(0,-z-14)/2,1.6)*.6;};
 const grassTex=canvasTexture(512,512,g=>{const r=rng(3);g.fillStyle='#2c3a14';g.fillRect(0,0,512,512);for(let i=0;i<26000;i++){const x=r()*512,y=r()*512,l=3+r()*7,c=r();g.strokeStyle=`rgba(${50+c*70|0},${60+c*70|0},${15+c*25|0},.7)`;g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*2,y-l);g.stroke();}});
 grassTex.repeat.set(.4,.4);
 const lawnMat=new T.MeshStandardMaterial({map:grassTex,color:new T.Color(1.6,2.1,.9),roughness:.95});
 const lawnGeo=new T.PlaneGeometry(120,40,240,80).rotateX(-Math.PI/2).translate(0,0,-2);
 {const p=lawnGeo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),l=local(x,z);const inPool=l.x>X0-B+.15&&l.x<X1+B-.15&&l.z>ZF-B+.15&&l.z<ZN+B-.15;p.setY(i,inPool?-3:groundH(x,z));}lawnGeo.computeVertexNormals();
  const uv=lawnGeo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i),-p.getZ(i));}
 const lawn=new T.Mesh(lawnGeo,lawnMat);lawn.receiveShadow=true;scene.add(lawn);
 const sandTex=await texture('/assets/water/sand-bed.jpg',{repeat:[.3,.3]});
 const beachMat=new T.MeshStandardMaterial({map:sandTex,color:new T.Color(1.1,.85,.65),roughness:.95});
 const beachGeo=new T.PlaneGeometry(160,30,160,60).rotateX(-Math.PI/2).translate(0,0,-30);
 {const p=beachGeo.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i);p.setY(i,COPE_Y-.06-Math.max(0,-z-15)*.06-Math.max(0,-z-18)*.1);}beachGeo.computeVertexNormals();
  const uv=beachGeo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i),-p.getZ(i));}
 const beach=new T.Mesh(beachGeo,beachMat);beach.receiveShadow=true;scene.add(beach);

 // Palms, bushes, hibiscus.
 const sway=swayUniforms(ctx.time,duration,new T.Vector3(1,0,.2).normalize(),.18);
 const sun={dir:moonDir,color:moonColor};
 const dark=new T.Color(.026,.05,.012),light=new T.Color(.14,.24,.04);
 for(const [i,[x,z,h,lean,dir]] of ([[-8.4,-17,5.2,.4,2.4],[-11.5,-10.5,6.6,.9,3.4],[9.6,-12.5,6.6,.5,.2],[15,-18,6.2,.6,.8]] as const).entries()){
  const palm=createPalm({seed:40+i*13,height:h,lean,leanDir:dir,bow:.15,fronds:40,frondLength:3.6,droop:.7,trunkRadius:.36,leafDark:dark,leafLight:light,oldFronds:.05,trunkColor:new T.Color(.6,.48,.42),coconuts:false},sway,sun);
  palm.traverse(o=>{if(o instanceof T.Mesh){const m=o.material as T.MeshStandardMaterial;m.roughness=.85;m.envMapIntensity=.5;}});
  palm.position.set(x,groundH(x,z)-.05,z);scene.add(palm);
 }
 const mats=plantMaterials(sway,sun,{translucency:.2,roughness:.8});
 const bush=shrubGeometry({seed:21,radius:1.6,height:1.3,leaves:3200,leafSize:.2,dark,light});
 const hib=shrubGeometry({seed:33,radius:1.5,height:1.4,leaves:3000,leafSize:.2,flowers:130,flowerSize:.13,dark,light,petal:new T.Color(1,.58,.66),throat:new T.Color(.9,.25,.4)});
 const place=(list:number[][])=>list.map(([x,z,s])=>({p:new T.Vector3(x,groundH(x,z)-.1,z),ry:R()*6.28,s}));
 const bushP=place([[-9,-13.8,1.4],[-6,-13.4,1.25],[-3.6,-14.2,1.05],[-12.5,-14.5,1.5],[-16,-12,1.3],[-19,-15,1.4]]);
 const hibP=place([[3.4,-12.8,1.2],[6.2,-12.4,1.15],[8.6,-12.2,1.05],[11.5,-13.2,1.1],[14,-12,1]]);
 scene.add(plantMesh(scatter(bush.leaves,bushP),mats));
 scene.add(plantMesh(scatter(hib.leaves,hibP),mats));
 if(hib.flowers)scene.add(plantMesh(scatter(hib.flowers,hibP),mats));
 const tufts:T.Vector3[]=[];for(let i=0;i<700;i++){const x=-22+R()*44,z=-9.2-R()*2.2;const l=local(x,z);if(l.z>ZF-B-.1&&l.x<X1+B+.1&&l.x>X0-B-.1)continue;tufts.push(new T.Vector3(x,groundH(x,z),z));}
 scene.add(plantMesh(grassGeometry(tufts,{seed:6,bladesPerTuft:8,height:.16,dark:new T.Color(.03,.05,.015),light:new T.Color(.1,.14,.04)}),plantMaterials(sway,sun,{translucency:.1,roughness:1,key:'grass'})));

 // Moonlight (key, from behind the scene) and a warm flash from the camera.
 const moonLight=sunLight(moonDir,moonColor,1,new T.Vector3(0,0,-9),24,2048);scene.add(moonLight,moonLight.target);
 const flash=new T.PointLight(new T.Color(1,.66,.45),6,0,1);scene.add(flash);
 // Warm porch light from behind and above the camera: the lawn, tiles and flowers glow peach.
 const porch=new T.DirectionalLight(new T.Color(1,.62,.42),1.7);porch.position.set(.25,.75,.65);scene.add(porch);

 const water=waterMaterial(spectrum,ctx.time,{absorb,scatter:new T.Color(.008,.03,.32),refraction:.03,mirrorDistort:.05,glint:90,glintPower:2500,sheen:0,glintSpread:10,
  reflectivity:.4,glitter:{size:.03,tilt:.4,amount:.015,intensity:160,power:2000}},{dir:moonDir,color:new T.Color(1,.85,1)});
 const surface=new T.Mesh(new T.PlaneGeometry(X1-X0+.2,ZN-ZF+.2).rotateX(-Math.PI/2),water);surface.position.set((X0+X1)/2,0,(ZF+ZN)/2);pool.add(surface);
 const seaSpec=waveSpectrum({seed:5,tile:20,loop:duration,minCycles:3,maxCycles:40,slope:.08,speed:.6,direction:Math.PI/2,spread:.8});
 const sea=waterMaterial(seaSpec,ctx.time,{absorb:new T.Vector3(1,1,1),scatter:new T.Color(.01,.012,.06),glint:40,glintPower:1500,sheen:.3,sheenPower:60,glintSpread:30,reflectivity:.25,reflectTint:new T.Color(.3,.27,.6)},{dir:moonDir,color:new T.Color(1,.85,1)});
 const seaMesh=new T.Mesh(new T.PlaneGeometry(3000,1500).rotateX(-Math.PI/2),sea);seaMesh.position.set(0,0,SEA-750);scene.add(seaMesh);

 const base=new T.Vector3(0,1.5,0),look=new T.Vector3(0,1.5-Math.tan(6*Math.PI/180)*10,-10);
 return {duration,fps,scene,camera,water:{meshes:[surface,seaMesh],level:0,materials:[water,sea]},caustics:[caustics],
  post:{exposure:1,bloom:.06,stars:.35,starThreshold:16,starLength:.2,halation:.6,halationTint:new T.Color(1,.42,.65),halationThreshold:.7,softFocus:.85,aberration:.0035,
   saturation:1.4,contrast:1.04,split:.1,shadowTint:new T.Color(.6,.5,.55),highlightTint:new T.Color(1,.68,.62),lift:new T.Color(.008,.006,.014),vignette:.45},
  update(t){
   const push=loopCos(t,duration,1),side=loopSin(t,duration,1);
   camera.position.set(base.x+.3*side,base.y+.05*loopSin(t,duration,2,.6),base.z+.4*push);
   camera.lookAt(look.x+.2*side,look.y+.05*loopSin(t,duration,1,1.2),look.z);
   camera.rotateZ(.008*loopSin(t,duration,1,2.4));
   sky.mesh.position.copy(camera.position);
   flash.position.copy(camera.position).add(new T.Vector3(.2,.3,0));
  }};
}
