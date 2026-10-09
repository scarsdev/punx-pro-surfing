import * as T from 'three';
import {rng,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {waterMaterial} from '../water';
import {createSky} from '../sky';
import {rockMaterial} from '../rocks';
import {columnGeometry,marbleTextures} from '../marble-columns';
import {slabGeometry,limestoneTexture} from '../stepping-stones';
import {skyEnvironment,sunLight,texture,loopSin,type BuildContext,type LoopScene} from '../kit';

/**
 * A slow glide along a path of chipped stepping stones through a glassy
 * turquoise sea, past rows of weathered marble Corinthian columns, under a
 * violet-to-magenta vaporwave sky with no sun in sight (light rakes in low
 * from the right). Stones, columns, sand, ripples and caustics all repeat
 * every PERIOD metres along -z and the camera travels exactly one period per
 * loop, so the video loops without a seam.
 */
const PERIOD=24,DEPTH=.75;

export async function ruinsPath(ctx:BuildContext):Promise<LoopScene>{
 const duration=10,fps=24,R=rng(23);
 const scene=new T.Scene();
 const sunDir=new T.Vector3(.85,.5,-.35).normalize(),sunColor=new T.Color(1,.86,.8);
 const horizon=new T.Color(.55,.2,.66),glow=new T.Color(1,.3,.7);
 const sky=createSky({
  zenith:new T.Color(.045,.06,.48),mid:new T.Color(.16,.12,.6),horizon,glow,glowHeight:.075,below:glow,
  sunDir,sunColor:new T.Color(6,4.5,4.2),showSun:false,sunAura:.1,
 },ctx.time,duration);
 scene.add(sky.mesh);
 scene.environment=skyEnvironment(ctx.renderer,sky.mesh);scene.environmentIntensity=.45;
 scene.fog=new T.Fog(glow,40,150);

 const camera=new T.PerspectiveCamera(52,16/9,.05,6000);

 // The surface tiles every 24 m (one period) so it can carry long swells
 // whose crests run across the view and streak the far reflections; the
 // caustic net comes from a finer 8 m ripple field (three per period).
 const surf=waveSpectrum({seed:43,tile:24,loop:duration,minCycles:2,maxCycles:120,slope:.09,speed:.4,direction:Math.PI/2,spread:.55});
 const spectrum=waveSpectrum({seed:41,tile:8,loop:duration,minCycles:4,maxCycles:70,slope:.11,speed:.4,direction:Math.PI/2,spread:.9});
 const caustics=createCaustics(spectrum,ctx.time,{depth:DEPTH,sunDir,size:2048,grid:720,dispersion:.012,maxGain:36});
 const absorb=new T.Vector3(.55,.1,.05);
 const cu=causticUniforms(caustics,0,{absorb,blur:1});

 // Sand floor, world-space UVs repeating every 2 m: a pale shoal just right of
 // the path (pink-white through a hand of water), sloping into deeper water
 // far to the sides.
 const floorY=(x:number)=>-DEPTH-T.MathUtils.smoothstep(Math.abs(x),14,140)*5+.62*T.MathUtils.smoothstep(x,1.5,5)*(1-T.MathUtils.smoothstep(x,22,60));
 const sand=await texture('/assets/water/sand-bed.jpg');
 // Grid lines every PERIOD along z so both ends of the loop see identical triangles.
 const floorGeo=new T.PlaneGeometry(600,PERIOD*250,300,250).rotateX(-Math.PI/2).translate(0,0,PERIOD*4-PERIOD*125);
 {const p=floorGeo.attributes.position,uv=floorGeo.attributes.uv;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,floorY(x));uv.setXY(i,x/2,-z/2);}
  floorGeo.computeVertexNormals();}
 const floorMat=skyFog(withCaustics(new T.MeshStandardMaterial({map:sand,color:new T.Color(.86,.9,.86),roughness:.95}),cu),sky.uniforms);
 const floor=new T.Mesh(floorGeo,floorMat);floor.receiveShadow=true;scene.add(floor);

 // One period of content, cloned down the path.
 const reps:number[]=[];for(let k=-1;k*PERIOD<170;k++)reps.push(-k*PERIOD);
 const group=new T.Group();

 const lime=limestoneTexture(7,1024,{lichenAmount:.55});
 const stoneMat=skyFog(withCaustics(rockMaterial(lime,{scale:.25,color:new T.Color(.94,.84,.8),roughness:.88,normalStrength:.22}),causticUniforms(caustics,0,{absorb,reflect:.06,blur:1})),sky.uniforms);
 const SLABS=14;
 for(let k=0;k<SLABS;k++){
  const z=-(k+.5)*PERIOD/SLABS+(R()-.5)*.3,x=.38*Math.sin(4*Math.PI*(k+.5)/SLABS+.6)+(R()-.5)*.3;
  const split=R()<.4;
  const w=1.35+R()*.75,d=.9+R()*.5,h=DEPTH+.04+R()*.14;
  const f=.45+R()*.2;
  const pieces=split?[{w:w*f,dx:-w*(1-f)/2-.02},{w:w*(1-f)-.06,dx:w*f/2+.02}]:[{w,dx:0}];
  const ry=(R()-.5)*.45;
  for(const [pi,pc] of pieces.entries()){
   const hh=h+(pi?(R()-.5)*.1:0),dd=d*(pi?.8+R()*.2:1);
   const g=slabGeometry({seed:k*13+pi*5+3,size:new T.Vector3(pc.w,hh,dd),chips:6+Math.floor(R()*6),chipDepth:.12+R()*.18,round:.035});
   const m=new T.Mesh(g,stoneMat);
   m.position.set(x+pc.dx*Math.cos(ry),-DEPTH+hh/2-.02,z-pc.dx*Math.sin(ry)+(pi?(R()-.5)*.2:0));
   m.rotation.set((R()-.5)*.07,ry+(R()-.5)*.14,(R()-.5)*.07);
   m.castShadow=m.receiveShadow=true;group.add(m);
  }
 }

 const marble=marbleTextures(5,{waterline:DEPTH});
 const marbleMat=skyFog(withCaustics(new T.MeshStandardMaterial({map:marble.map,bumpMap:marble.bump,bumpScale:1.2,roughness:.62,color:new T.Color(1,.97,.96)}),causticUniforms(caustics,0,{absorb,reflect:.05,blur:1})),sky.uniforms);
 const colA=columnGeometry({seed:1,height:8.8,radius:.43});
 const colB=columnGeometry({seed:2,height:8.4,radius:.42});
 const stump=columnGeometry({seed:3,height:8.6,radius:.43,broken:1.7});
 const columns:[T.BufferGeometry,number,number,number][]=[
  [colA,-2.7,-3.0,.1],[colB,-2.8,-15.2,-.15],
  [colB,5.6,-9.5,-.1],[stump,3.9,-20.5,.3],
 ];
 for(const [g,x,z,ry] of columns){
  const m=new T.Mesh(g,marbleMat);m.position.set(x,-DEPTH,z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;group.add(m);
 }
 const clones=reps.map(dz=>{const o=group.clone();o.position.z=dz;scene.add(o);return o;});

 const light=sunLight(sunDir,sunColor,6.2,new T.Vector3(),30);scene.add(light,light.target);
 // Bounce off the bright sand through the clear water: cool fill on the
 // shaded sides of stones and columns (the violet sky alone turns them magenta).
 scene.add(new T.HemisphereLight(new T.Color(.6,.5,.9),new T.Color(.35,.75,.8),.5));

 const water=waterMaterial(surf,ctx.time,{absorb,scatter:new T.Color(.04,.2,.36),refraction:.02,mirrorDistort:.03,glint:300,glintPower:2600,sheen:.8,sheenPower:200,glintSpread:25,
  reflectivity:.68,reflectTint:new T.Color(.56,.42,.9),glitter:{size:.025,tilt:.9,amount:.13,intensity:650,power:2600},glitterWrap:true},{dir:sunDir,color:sunColor});
 // Subdivided: interpolating world positions across km-sized triangles loses
 // enough precision to jitter the ripple phase.
 const surface=new T.Mesh(new T.PlaneGeometry(8000,8000,200,200).rotateX(-Math.PI/2),water);scene.add(surface);

 const Z0=4;
 return {duration,fps,scene,camera,water:{meshes:[surface],level:0,materials:[water]},caustics:[caustics],
  post:{exposure:.92,bloom:.09,stars:.6,starThreshold:2.2,starLength:.18,halation:.35,halationTint:new T.Color(1,.4,.6),softFocus:.33,saturation:1.45,contrast:1.1,
   split:.05,shadowTint:new T.Color(.35,.2,1),highlightTint:new T.Color(1,.7,.8),vignette:.3,aberration:.002},
  update(t){
   const z=Z0-PERIOD*t/duration;
   camera.position.set(.8+.08*loopSin(t,duration,1,.4),2.1+.06*loopSin(t,duration,2),z);
   camera.lookAt(-.2+.2*loopSin(t,duration,1,1.2),.6,z-30);
   camera.rotateZ(.012*loopSin(t,duration,1,2.1));
   sky.mesh.position.copy(camera.position);
   // Shading is world-space, so the sea can ride with the camera: its far edge
   // then sits at the same place in frame at both ends of the loop.
   surface.position.set(camera.position.x,0,camera.position.z);
   // Far periods sink smoothly under the sea floor (in full fog) so the ends of
   // the rows never show; it depends only on distance to the camera.
   for(const o of clones)o.position.y=-11*T.MathUtils.smoothstep(z-(o.position.z-PERIOD/2),130,175);
   const focus=new T.Vector3(0,0,z-18);
   light.target.position.copy(focus);light.position.copy(focus).addScaledVector(sunDir,60);light.target.updateMatrixWorld();
  }};
}

/** Fog that fades into the sky gradient seen in the same direction (instead
 * of one flat colour), so far columns dissolve into the sky exactly and the
 * far ends of the rows never show. Needs a withCaustics material (vMLWorld). */
function skyFog<M extends T.MeshStandardMaterial>(material:M,u:ReturnType<typeof createSky>['uniforms']):M{
 const prior=material.onBeforeCompile,priorKey=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  prior.call(material,shader,renderer);
  Object.assign(shader.uniforms,{uSfZenith:u.uZenith,uSfMid:u.uMid,uSfHorizon:u.uHorizon,uSfGlow:u.uGlow,uSfGlowH:u.uGlowH,uSfBelow:u.uBelow,uSfSunDir:u.uSunDir,uSfSunColor:u.uSunColor,uSfAura:u.uSunAura});
  shader.fragmentShader=shader.fragmentShader.replace('#include <fog_pars_fragment>','#include <fog_pars_fragment>\nuniform vec3 uSfZenith,uSfMid,uSfHorizon,uSfGlow,uSfBelow,uSfSunDir,uSfSunColor;uniform float uSfGlowH,uSfAura;')
   .replace('#include <fog_fragment>',`#ifdef USE_FOG
   {vec3 fd=normalize(vMLWorld-cameraPosition);float e=fd.y;
    vec3 c=e>0.?mix(uSfMid,uSfZenith,smoothstep(.0,.75,pow(e,.7))):uSfBelow;
    if(e>0.)c=mix(uSfHorizon,c,smoothstep(0.,.32,e));
    c=mix(c,uSfGlow,exp(-max(e,0.)/max(uSfGlowH,1e-3))*step(0.,e));
    vec3 chroma=uSfSunColor/max(max(uSfSunColor.r,uSfSunColor.g),max(uSfSunColor.b,1e-4));
    c+=chroma*uSfAura*pow(max(dot(fd,uSfSunDir),0.),8.)*.35;
    gl_FragColor.rgb=mix(gl_FragColor.rgb,c,smoothstep(fogNear,fogFar,vFogDepth));}
   #endif`);
 };
 material.customProgramCacheKey=()=>priorKey+'|skyfog';
 return material;
}
