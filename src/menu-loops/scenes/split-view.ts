import * as T from 'three';
import {WAVE_GLSL,spectrumUniforms,waveSpectrum} from '../waves';
import {createCaustics,causticUniforms,withCaustics} from '../caustics';
import {texture,loopSin,loopCos,type BuildContext,type LoopScene} from '../kit';

/**
 * Half-in, half-out: a dome-port camera bobbing at the waterline of a shallow
 * sandy lagoon at dusk. Top of frame: dusky indigo sky over a thin band of the
 * surface seen edge-on, its ripples catching warm pink-orange glints. Below the
 * wavering waterline: the underside of the surface (total internal reflection
 * of the floor and the blue haze, rippling), the cobalt underwater horizon,
 * and a pale sand floor lit by a bright caustic net.
 *
 * The camera is under water; the air view above the dome waterline is drawn
 * by a camera-locked quad that ray-casts the sky and the surface from just
 * above the water. The waterline sits atan(depth / dome radius) above the
 * horizon, so as the camera bobs up the line drops and more sky shows.
 */
const DOME=.82;

export async function splitView(ctx:BuildContext):Promise<LoopScene>{
 const duration=10,fps=24;
 const scene=new T.Scene();
 const D=2.2;
 // Caustic light: a high, slightly warm sun from ahead-left (out of frame).
 const sunDir=new T.Vector3(-.3,.86,-.42).normalize();
 const absorb=new T.Vector3(.2,.065,.04);
 const fog=new T.Color(.05,.08,.26);
 const fogDensity=.062;
 scene.fog=new T.FogExp2(fog.getHex(),fogDensity);
 (scene.fog as T.FogExp2).color.copy(fog);scene.background=fog.clone();

 const camera=new T.PerspectiveCamera(48,16/9,.02,400);

 const spectrum=waveSpectrum({seed:23,tile:4,loop:duration,minCycles:1.3,maxCycles:34,slope:.17,speed:.5,falloff:1.02,period:{x:null,z:null}});
 // The surface's own look: finer ripples running toward the camera (streaks seen edge-on).
 const skin=waveSpectrum({seed:29,tile:6,loop:duration,minCycles:9,maxCycles:110,slope:.1,speed:.55,falloff:.85,direction:Math.PI/2,spread:.9,period:{x:null,z:null}});
 const caustics=createCaustics(spectrum,ctx.time,{depth:D,sunDir,size:4096,grid:1400,dispersion:.022,maxGain:46,window:{x:-18,z:-34,size:36,margin:1}});
 const cu=causticUniforms(caustics,0,{absorb,blur:.7});

 // Sand floor with a few soft swales so it isn't a flat card.
 const sand=await texture('/assets/water/sand-bed.jpg',{repeat:[1,1]});
 const SAND_SCALE=1/2.2;
 const floorGeo=new T.PlaneGeometry(260,260,260,260).rotateX(-Math.PI/2);
 {const p=floorGeo.attributes.position,uv=floorGeo.attributes.uv;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);
   p.setY(i,.07*Math.sin(x*.23+z*.11)+.05*Math.sin(z*.31-x*.07+1.3));
   uv.setXY(i,x*SAND_SCALE,z*SAND_SCALE);}
  floorGeo.computeVertexNormals();}
 const floorTint=new T.Color(.38,.46,.42);
 const floor=new T.Mesh(floorGeo,withCaustics(new T.MeshStandardMaterial({map:sand,color:floorTint,roughness:.95}),cu));
 floor.position.y=-D;scene.add(floor);

 const sunColor=new T.Color(1,.55,.68),sunI=5;
 const sun=new T.DirectionalLight(sunColor,sunI);sun.position.copy(sunDir).multiplyScalar(30);scene.add(sun);
 const hemi=new T.HemisphereLight(new T.Color(.04,.6,.46),new T.Color(.1,.2,.25),.8);scene.add(hemi);

 // Underside of the surface: total internal reflection of the floor and the haze.
 const under=new T.ShaderMaterial({
  uniforms:{...spectrumUniforms(skin,ctx.time),
   uCaus:{value:caustics.texture},uCausTile:{value:caustics.tile},uCausOrigin:{value:caustics.origin},uSunRefr:{value:caustics.sunRefracted},uDepth:{value:D},
   uSand:{value:sand},uSandScale:{value:SAND_SCALE},uFloorTint:{value:floorTint},
   uAbsorb:{value:absorb},uFog:{value:fog},uFogD:{value:fogDensity},
   uSun:{value:sunColor.clone().multiplyScalar(1.5*sunI*sunDir.y/Math.PI)},uAmb:{value:new T.Color(.19,.38,.8).multiplyScalar(.22)},
   uSky:{value:new T.Color(.25,.3,.9)}},
  side:T.BackSide,
  vertexShader:/* glsl */`varying vec3 vWorld;void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:/* glsl */`
   ${WAVE_GLSL}
   uniform sampler2D uCaus,uSand;uniform vec2 uCausOrigin;uniform float uCausTile,uDepth,uSandScale,uFogD;uniform vec3 uSunRefr,uFloorTint,uAbsorb,uFog,uSun,uAmb,uSky;
   varying vec3 vWorld;
   vec3 floorAt(vec2 xz){
    vec2 cuv=(xz-uSunRefr.xz*(uDepth/max(-uSunRefr.y,.2))-uCausOrigin)/uCausTile;
    vec3 c=texture2D(uCaus,cuv).rgb;
    vec2 e=smoothstep(vec2(0.),vec2(.04),cuv)*smoothstep(vec2(1.),vec2(.96),cuv);c=mix(vec3(1.),c,e.x*e.y);
    vec3 alb=texture2D(uSand,xz*uSandScale).rgb*uFloorTint;
    return alb*(uAmb+uSun*c*c*.6*exp(-uAbsorb*uDepth/max(-uSunRefr.y,.25)));
   }
   void main(){
    float fp=length(fwidth(vWorld.xz));
    vec3 hg=waveHG(vWorld.xz,fp);
    vec3 n=normalize(vec3(-hg.y,1.,-hg.z));
    vec3 toS=vWorld-cameraPosition;float dCam=length(toS);vec3 v=toS/dCam;
    float ci=clamp(dot(v,n),0.,1.);
    float st=1.333*sqrt(1.-ci*ci);
    float F=1.;vec3 tr=vec3(0.);
    if(st<1.){float ct=sqrt(1.-st*st);F=.02+.98*pow(1.-ct,5.);tr=uSky;}
    vec3 r=reflect(v,-n);
    vec3 refl=uFog;
    if(r.y<-.002){
     float t=uDepth/(-r.y);vec3 pf=vWorld+r*t;
     float f=1.-exp(-pow(uFogD*(dCam+.55*t),2.));
     refl=mix(floorAt(pf.xz),uFog,f);
    }
    vec3 col=mix(tr,refl,F);
    col=mix(col,uFog,1.-exp(-pow(uFogD*dCam,2.)));
    gl_FragColor=vec4(col,1.);
   }`,
 });
 const underside=new T.Mesh(new T.PlaneGeometry(400,400).rotateX(-Math.PI/2),under);
 underside.frustumCulled=false;scene.add(underside);

 // The air half: sky + the surface seen edge-on from just above it.
 const air=new T.ShaderMaterial({
  uniforms:{...spectrumUniforms(skin,ctx.time),
   uCamWorld:{value:new T.Matrix4()},uProjInv:{value:new T.Matrix4()},uEye:{value:new T.Vector3()},
   uWl:{value:.18},uBand:{value:.04},uDome:{value:DOME},uEyeH:{value:.035},
   uZenith:{value:new T.Color(.03,.028,.028)},uMid:{value:new T.Color(.036,.036,.048)},uHorizon:{value:new T.Color(.05,.065,.13)},
   uWarm:{value:new T.Color(.8,.5,.55)},uWarmH:{value:.085},
   uGlowDir:{value:new T.Vector3(.25,.02,-1).normalize()},uGlow:{value:new T.Color(12,7,7)},
   uWater:{value:new T.Color(.04,.052,.07)},uLine:{value:new T.Color(.008,.03,.2)},uLip:{value:new T.Color(.08,.08,.1)},uRight:{value:new T.Vector3(1,0,0)}},
  depthTest:false,depthWrite:false,transparent:true,
  vertexShader:/* glsl */`varying vec2 vNdc;void main(){vNdc=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:/* glsl */`
   ${WAVE_GLSL}
   uniform mat4 uCamWorld,uProjInv;uniform vec3 uEye;uniform float uWl,uBand,uDome,uEyeH,uWarmH;
   uniform vec3 uZenith,uMid,uHorizon,uWarm,uGlowDir,uGlow,uWater,uLine,uLip,uRight;
   varying vec2 vNdc;
   vec3 hash3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yxx)*q.zyx);}
   vec3 sky(vec3 d,bool lit){
    float e=max(d.y,0.);
    vec3 c=mix(uMid,uZenith,smoothstep(.0,.6,pow(e,.7)));
    c=mix(uHorizon,c,smoothstep(0.,.3,e));
    if(lit){c+=uWarm*(.06*exp(-e/.01)+exp(-pow((e-uWarmH)/(uWarmH*.45),2.)))*(.55+.45*max(dot(normalize(d.xz),normalize(uGlowDir.xz)),0.));
     c+=uGlow*.004*pow(max(dot(d,uGlowDir),0.),12.);}
    return c;
   }
   vec3 rot(vec3 v,vec3 k,float a){return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}
   void main(){
    vec4 p=uProjInv*vec4(vNdc,1.,1.);vec3 dv=normalize(p.xyz/p.w);
    vec3 d=normalize(mat3(uCamWorld)*dv);
    // The waterline wavers with the surface height where it meets the dome.
    vec2 q=uEye.xz+normalize(d.xz)*uDome;
    float wl=uWl+.3*waveHG(q,.12).x/uDome;
    // A great circle through the camera's right axis: a straight line in frame.
    float e0=asin(clamp(rot(d,uRight,-wl).y,-1.,1.));
    float px=fwidth(e0);
    float edge=e0/px;
    if(edge<-3.)discard;
    if(edge<0.){
     // Meniscus: a thin dark-blue lip just under the line.
     gl_FragColor=vec4(uLine,smoothstep(-3.,-.5,edge)*.85);return;
    }
    vec3 a=rot(d,uRight,-wl-uBand);
    vec3 col;
    if(a.y>0.){col=sky(a,false);}
    else{
     float t=uEyeH/max(-a.y,1e-4);
     vec2 w=uEye.xz+a.xz*t;
     float fpw=length(fwidth(w));
     vec3 hg=waveHG(w,fpw)*vec3(1.,1.4,2.2);
     vec3 n=normalize(vec3(-hg.y,1.,-hg.z));
     vec3 r=reflect(a,n);r.y=abs(r.y);
     float ct=clamp(dot(-a,n),0.,1.);
     // Seen through the dome port the far surface reads as grey-blue water with the
     // dusky pink sky only in streaks: the sky reflection is held well below a full mirror.
     float F=(.02+.98*pow(1.-ct,5.))*.6;
     col=mix(uWater,sky(r,true),F);
     // A few facets flash warm (cells big enough not to shimmer).
     float gs=.12;vec2 cell=floor(w/gs);vec3 r3=hash3(cell);
     vec2 f=fract(w/gs)-.5;
     float fade=clamp(gs/(fpw*2.)-.5,0.,1.);
     col+=uGlow*1.2*step(.985,r3.z)*smoothstep(.5,.1,length(f/vec2(1.,.35)))*fade*(.5+.5*sin(r3.x*40.+uTime*6.2831853/10.));
    }
    // Bright lip right on the line.
    col+=uLip*exp(-edge*.9);
    gl_FragColor=vec4(col,smoothstep(0.,1.,edge+1.));
   }`,
 });
 const airQuad=new T.Mesh(new T.PlaneGeometry(2,2),air);airQuad.frustumCulled=false;airQuad.renderOrder=1000;scene.add(airQuad);

 const pitch=2.1*Math.PI/180;
 return {duration,fps,scene,camera,caustics:[caustics],
  post:{exposure:1.1,bloom:.05,stars:.55,starThreshold:3.5,starLength:.35,halation:.5,halationTint:new T.Color(1,.35,.3),halationThreshold:.7,softFocus:.18,
   saturation:1.22,contrast:1.06,split:.08,shadowTint:new T.Color(.3,.44,.66),highlightTint:new T.Color(1,.55,.8),lift:new T.Color(.012,.012,.014),bottomTint:new T.Color(.88,.98,1.06),vignette:.3,aberration:.0022},
  update(t){
   const h=.15+.035*loopSin(t,duration,1,.3)+.008*loopSin(t,duration,3,1.1);
   const x=.4*loopSin(t,duration,1,1.2),z=-.6*loopSin(t,duration,1,2.4);
   camera.position.set(x,-h,z);
   const yaw=.05*loopSin(t,duration,1,.5);
   camera.rotation.set(0,0,0);camera.rotation.order='YXZ';
   camera.rotation.y=yaw;camera.rotation.x=pitch+.006*loopCos(t,duration,1,.9);camera.rotation.z=.008*loopSin(t,duration,1,2);
   camera.updateMatrixWorld();
   const u=air.uniforms;
   u.uCamWorld.value.copy(camera.matrixWorld);u.uProjInv.value.copy(camera.projectionMatrixInverse);
   u.uEye.value.copy(camera.position);
   u.uWl.value=Math.atan(h/DOME);
   const fw=new T.Vector3(0,0,-1).applyQuaternion(camera.quaternion);fw.y=0;fw.normalize();
   u.uRight.value.set(-fw.z,0,fw.x);
  }};
}
