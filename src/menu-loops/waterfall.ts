import * as T from 'three';
import {rng} from './waves';

/**
 * Waterfalls for the menu loops: a falling curtain (ballistic sheet with
 * streaky foam that scrolls at the speed real water falls), HDR droplet
 * glitter on the curtain and in the spray (the post chain turns it into
 * stars), a boiling splash crown, a foam pool spreading on the water and
 * drifting mist. Every pattern scrolls by whole repeats per loop and every
 * particle runs a whole number of cycles per loop, so the falls loop exactly.
 *
 * Texture time: a water parcel's fall time grows linearly, so all patterns
 * live in "fall-time fraction" s (0 at the lip, 1 at the pool) and scroll in s
 * at a constant rate; they speed up in space exactly as falling water does.
 */
export type WaterfallOptions={
 seed:number;
 /** Top centre of the curtain where the water leaves the lip. */
 lip:T.Vector3;
 /** Horizontal direction the water leaves the lip (xz). */
 dir:T.Vector3;
 width:number;
 /** Water surface height the curtain falls into. */
 level:number;
 /** Horizontal speed (m/s) at the lip: the curtain arcs out by throw * fall time. */
 throw?:number;
 /** Extra width at the bottom (fraction of width). */
 spread?:number;
 /** Edges curl back toward the rock (m). */
 curl?:number;
 /** Slow motion: 1 = real gravity timing; .6 reads dreamier. */
 speed?:number;
 /** Curtain look: foam albedo, clear-water tint near the lip, opacity. */
 foam?:T.Color;glass?:T.Color;opacity?:number;
 /** Streak count across the curtain. */
 streaks?:number;
 /** More see-through gaps between the streaks (0 = dense curtain). */
 gaps?:number;
 /** Share of the drop (fall-time fraction) that stays glassy before aerating. */
 glassy?:number;
 /** Curved lip: the curtain's top drops by this much (m) at its edges, so the
  * water pours over a rounded notch instead of a flat bar (0 = straight). */
 lipArc?:number;
 /** Noise-broken top edge: the curtain starts up to this far (fall-time
  * fraction) below the lip, varying across its width (0 = clean line). */
 raggedTop?:number;
 /** Extra edge softness growing toward the pool (fraction of width), so the
  * sides feather out into spray (0 = default edges). */
 feather?:number;
 /** Raises the foam threshold: more of the clear, darker water shows between
  * the white strands (0 = default). */
 foamCover?:number;
 /** HDR droplet glitter on the curtain (density = share of cells that flash). */
 sparkle?:{density:number;intensity:number;color?:T.Color;cells?:number};
 /** Spray droplets riding down beside the curtain. */
 drops?:{count:number;size?:number;intensity?:number};
 /** Splash at the pool: radius out from the curtain, crown height, droplets thrown up. */
 splash?:{radius:number;height:number;droplets?:number;foamRadius?:number;foamOpacity?:number};
 mist?:{count:number;size:number;opacity:number;rise?:number;drift?:T.Vector3};
 /** Light, matching the scene's sun (colour*intensity) and sky ambient. */
 light:{dir:T.Vector3;color:T.Color;ambient:T.Color};
 /** Render height in pixels (keeps sub-pixel droplets from aliasing). */
 viewHeight:number;
};

/** Periodic value noise and fbm: the lattice wraps every `per` cells, so a
 * pattern shifted by whole periods is identical. */
export const PNOISE_GLSL=/* glsl */`
float wfH(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 wfH3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yxx)*q.zyx);}
float wfNoise(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec2 a=mod(i,per),b=mod(i+1.,per);
 return mix(mix(wfH(a),wfH(vec2(b.x,a.y)),f.x),mix(wfH(vec2(a.x,b.y)),wfH(b),f.x),f.y);}
float wfFbm(vec2 p,vec2 per){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*wfNoise(p,per);p*=2.;per*=2.;a*=.5;}return s/.9375;}
`;

const FALL_GLSL=/* glsl */`
uniform vec3 uLip,uDir,uSide;uniform float uHalfW,uSpread,uV0,uTf,uCurl,uLipArc;
vec3 fallPoint(float a,float s){
 float sp=max(s,0.),tau=sp*uTf;
 vec3 p=uLip+uSide*(a*uHalfW*(1.+uSpread*sp))+uDir*(uV0*tau-uCurl*a*a)+vec3(0.,-4.905*tau*tau-uLipArc*a*a,0.);
 if(s<0.)p+=uDir*s*2.;
 return p;
}
`;

const BILLBOARD_VERT=/* glsl */`
attribute vec4 aSeed;attribute vec4 aSeed2;
uniform float uTime,uLoop,uK,uSize,uViewH,uLife,uLevel,uR0,uRise;uniform vec3 uImpact,uDrift;
varying vec2 vQ;varying float vA;varying float vB;
${FALL_GLSL}
void main(){
 float ph=uTime/uLoop;
 vec3 c;float size=uSize*(.6+.8*aSeed2.x),alpha=1.,bright=1.;
 #if KIND==0
  float s=fract(aSeed.y+uK*ph);
  c=fallPoint(aSeed.x,s)+uDir*(aSeed.z*s*s)+uSide*(aSeed.w*s*s);
  alpha=smoothstep(.04,.15,s)*(1.-smoothstep(.93,1.,s));
  bright=pow(max(.5+.5*sin(6.2831853*(floor(5.+aSeed2.y*9.)*ph+aSeed2.z)),0.),5.);
 #elif KIND==1
  float k=uK+floor(aSeed2.w*3.);
  float p=fract(aSeed.y+k*ph),tau=p*uLife;
  vec3 rd=vec3(cos(aSeed.x),0.,sin(aSeed.x));
  vec3 base=uImpact+uSide*(aSeed2.z-.5)*2.*uHalfW+rd*uR0*aSeed2.x;
  c=base+rd*aSeed.z*tau+vec3(0.,aSeed.w*tau-4.905*tau*tau,0.);
  alpha=smoothstep(0.,.06,p)*(1.-p)*step(uLevel,c.y);
  bright=pow(max(.5+.5*sin(6.2831853*(floor(3.+aSeed2.y*6.)*ph+aSeed2.z)),0.),3.);
 #else
  float k=uK+floor(aSeed2.w*2.);
  float p=fract(aSeed.y+k*ph);
  vec3 rd=vec3(cos(aSeed.x),0.,sin(aSeed.x));
  vec3 base=uImpact+uSide*(aSeed2.z-.5)*2.2*uHalfW;
  c=base+rd*(uR0*(.2+.8*aSeed.z)*(.3+p))+vec3(0.,uRise*p*(.4+.6*aSeed.w),0.)+uDrift*p;
  size*=.6+1.2*p;
  alpha=pow(max(sin(3.14159*p),0.),1.5);
  bright=.75+.25*aSeed.w;
 #endif
 vec4 mv=modelViewMatrix*vec4(c,1.);
 // Never smaller than ~1.5 px: keep the light, spread it, so tiny drops don't alias.
 float px=2.*(-mv.z)/(projectionMatrix[1][1]*uViewH);
 float sz=max(size,px*1.6);
 #if KIND!=2
  bright*=(size*size)/(sz*sz);
 #endif
 mv.xy+=position.xy*sz;
 gl_Position=projectionMatrix*mv;
 vQ=position.xy*2.;vA=alpha;vB=bright;
}`;

const BILLBOARD_FRAG=/* glsl */`
uniform vec3 uColor,uSunCol,uAmb;uniform float uIntensity,uOpacity;
varying vec2 vQ;varying float vA;varying float vB;
void main(){
 float r=length(vQ);if(r>1.)discard;
 #if KIND==2
  float a=exp(-r*r*3.2)*(1.-r*r)*vA*uOpacity;
  gl_FragColor=vec4(uColor*(uSunCol*.8+uAmb)*vB,a);
 #else
  float core=exp(-r*r*5.);
  gl_FragColor=vec4(uColor*(uSunCol*.6+uAmb+uIntensity*vB)*core*vA,1.);
 #endif
}`;

export function createWaterfall(o:WaterfallOptions,time:{value:number},loop:number){
 const R=rng(o.seed*977+3);
 const dir=o.dir.clone().setY(0).normalize(),side=new T.Vector3(-dir.z,0,dir.x),halfW=o.width/2;
 const drop=o.lip.y-o.level,tf=Math.sqrt(2*Math.max(drop,.1)/9.81);
 const speed=o.speed??.7,v0=o.throw??.8,spread=o.spread??.25,curl=o.curl??Math.min(.6,halfW*.25),lipArc=o.lipArc??0;
 // Whole falls per loop, so a parcel is back at its start when the video wraps.
 const K=Math.max(1,Math.round(loop*speed/tf));
 const sunCol=o.light.color.clone().multiplyScalar(1/Math.PI),amb=o.light.ambient;
 const fallU={uLip:{value:o.lip.clone()},uDir:{value:dir},uSide:{value:side},uHalfW:{value:halfW},uSpread:{value:spread},uV0:{value:v0},uTf:{value:tf},uCurl:{value:curl},uLipArc:{value:lipArc}};
 const fallPoint=(a:number,s:number)=>{
  const sp=Math.max(s,0),tau=sp*tf;
  const p=o.lip.clone().addScaledVector(side,a*halfW*(1+spread*sp)).addScaledVector(dir,v0*tau-curl*a*a);p.y-=4.905*tau*tau+lipArc*a*a;
  if(s<0)p.addScaledVector(dir,s*2);
  return p;
 };
 const group=new T.Group();

 // Curtain.
 const NX=28,S0=-.06,S1=1.05,NY=72,pos:number[]=[],uv:number[]=[],idx:number[]=[];
 for(let j=0;j<=NY;j++){const s=S0+(S1-S0)*Math.pow(j/NY,1.25);for(let i=0;i<=NX;i++){const a=i/NX*2-1,p=fallPoint(a,s);pos.push(p.x,p.y,p.z);uv.push(i/NX,s);}}
 for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const a=j*(NX+1)+i,b=a+NX+1;idx.push(a,a+1,b,b,a+1,b+1);}
 const sheetGeo=new T.BufferGeometry();sheetGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3));sheetGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));sheetGeo.setIndex(idx);sheetGeo.computeVertexNormals();
 // Make normals face out (along dir) for lighting.
 {const n=sheetGeo.attributes.normal;let d=0;for(let i=0;i<n.count;i++)d+=n.getX(i)*dir.x+n.getZ(i)*dir.z;if(d<0)for(let i=0;i<n.count;i++)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));}
 const sp=o.sparkle??{density:.25,intensity:120};
 const cols=Math.max(4,Math.round(o.streaks??o.width*9));
 const cellsX=Math.max(3,Math.round(sp.cells??o.width*7)),cellsY=Math.max(4,Math.round(cellsX*drop/o.width*.35));
 const sheetMat=new T.ShaderMaterial({
  uniforms:{uTime:time,uLoop:{value:loop},uK:{value:K},uCols:{value:cols},uCx:{value:cellsX},uCy:{value:cellsY},uSeedOff:{value:new T.Vector2(R()*200,R()*200)},
   uFoam:{value:o.foam??new T.Color(.92,.95,1)},uGlass:{value:o.glass??new T.Color(.35,.6,.62)},uOpacity:{value:o.opacity??.95},uGaps:{value:o.gaps??0},uGlassy:{value:o.glassy??.4},
   uRagged:{value:o.raggedTop??0},uFeather:{value:o.feather??0},uFoamCover:{value:o.foamCover??0},
   uSunDir:{value:o.light.dir},uSunCol:{value:sunCol},uAmb:{value:amb},
   uSpark:{value:sp.intensity},uSparkDensity:{value:sp.density},uSparkCol:{value:sp.color??new T.Color(1,.86,.9)}},
  vertexShader:/* glsl */`varying vec2 vUv;varying vec3 vN;
   void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:/* glsl */`
   ${PNOISE_GLSL}
   uniform float uTime,uLoop,uK,uCols,uCx,uCy,uOpacity,uSpark,uSparkDensity,uGaps,uGlassy,uRagged,uFeather,uFoamCover;uniform vec2 uSeedOff;
   uniform vec3 uFoam,uGlass,uSunDir,uSunCol,uAmb,uSparkCol;
   varying vec2 vUv;varying vec3 vN;
   void main(){
    float s=vUv.y,x=vUv.x,ph=uTime/uLoop;
    // Each layer repeats once per unit of v and scrolls a whole number of units per loop.
    float v1=s-uK*ph,v2=s*3.-uK*3.*ph,v3=s*2.-uK*2.*ph;
    float n1=wfFbm(vec2(x*uCols*.35+uSeedOff.x,v1*3.),vec2(1e3,3.));
    float n2=wfFbm(vec2(x*uCols+uSeedOff.y,v2*2.),vec2(1e3,2.));
    float streak=n1*.5+n2*.62;
    float sl=max(s,0.);
    // Long ropes of water running down the curtain (one repeat per unit, whole-unit scroll).
    float rope=wfFbm(vec2(x*uCols*.55+uSeedOff.x*.7,v1*1.),vec2(1e3,1.));
    // Aeration grows as the water falls: glassy at the lip, white lower down.
    float aer=smoothstep(0.,uGlassy,sl);
    float white=smoothstep(.52-.22*aer+uFoamCover,.78-.18*aer+uFoamCover,streak*.75+rope*.45+.18*sl);
    white*=mix(.3,1.,aer);
    float cover=smoothstep(.16+uGaps*sl+.32*sl*sl,.34+uGaps*sl+.32*sl*sl,streak);
    float edge=smoothstep(0.,.04+.14*n1+.08*sl+uFeather*sl*(.6+.8*n1),min(x,1.-x));
    float a=cover*edge*mix(.55+.2*aer,1.,white)*uOpacity;
    // The top edge: a static (lip-fixed) noise sets where each strand starts.
    float top=uRagged*wfFbm(vec2(x*uCols*.18+uSeedOff.y,.5),vec2(1e3,1.));
    a*=smoothstep(-.06+top,top,s)*(1.-smoothstep(.97,1.05,s));
    vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
    float sunK=.5+.5*max(dot(n,uSunDir),0.);
    vec3 lit=uSunCol*sunK+uAmb;
    vec3 glass=uGlass*lit*(.55+.9*rope)+uSunCol*smoothstep(.62,.85,rope)*(1.-aer)*.9;
    vec3 col=mix(glass,uFoam*lit*(.82+.3*n2),white);
    // Droplet glitter: random cells flash on their own whole-cycle clocks.
    vec2 g=vec2(x*uCx,v3*uCy),ci=floor(g);ci.y=mod(ci.y,uCy*2.);
    vec3 r=wfH3(ci+uSeedOff);
    vec2 f=fract(g)-.5-(r.xy-.5)*.5;
    float fw=max(fwidth(g.x),fwidth(g.y));
    float rad=max(.12,fw*.8);
    float dotm=exp(-dot(f,f)/(rad*rad)*2.)*(.0144/(rad*rad));
    float on=step(1.-uSparkDensity*smoothstep(.04,.35,s),fract(r.z*7.13));
    float k=floor(5.+r.x*9.);
    float fl=pow(max(.5+.5*sin(6.2831853*(k*ph+r.y)),0.),6.);
    float spk=uSpark*on*fl*dotm*edge*smoothstep(.1,.3,cover+.2);
    col+=uSparkCol*spk;a=max(a,clamp(spk,0.,1.));
    gl_FragColor=vec4(col,a);
   }`,
  transparent:true,depthWrite:false,side:T.DoubleSide,
 });
 const sheet=new T.Mesh(sheetGeo,sheetMat);sheet.renderOrder=2;group.add(sheet);

 const impact=fallPoint(0,1);impact.y=o.level;
 const billboard=(kind:number,count:number,u:Record<string,T.IUniform>,blending:T.Blending,seeds:(i:number)=>[number[],number[]])=>{
  const base=new T.PlaneGeometry(1,1),g=new T.InstancedBufferGeometry();
  g.index=base.index;g.setAttribute('position',base.attributes.position);g.instanceCount=count;
  const a=new Float32Array(count*4),b=new Float32Array(count*4);
  for(let i=0;i<count;i++){const [s1,s2]=seeds(i);a.set(s1,i*4);b.set(s2,i*4);}
  g.setAttribute('aSeed',new T.InstancedBufferAttribute(a,4));g.setAttribute('aSeed2',new T.InstancedBufferAttribute(b,4));
  const m=new T.ShaderMaterial({defines:{KIND:kind},uniforms:{uTime:time,uLoop:{value:loop},uViewH:{value:o.viewHeight},uImpact:{value:impact},uLevel:{value:o.level},
   uSunCol:{value:sunCol},uAmb:{value:amb},uDrift:{value:new T.Vector3()},uRise:{value:0},uR0:{value:0},uLife:{value:1},uOpacity:{value:1},uIntensity:{value:0},uColor:{value:new T.Color(1,1,1)},...fallU,...u},
   vertexShader:BILLBOARD_VERT,fragmentShader:BILLBOARD_FRAG,transparent:true,depthWrite:false,blending});
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=3;group.add(mesh);
  return mesh;
 };

 if(o.drops&&o.drops.count>0){
  billboard(0,o.drops.count,{uK:{value:K},uSize:{value:o.drops.size??.035},uIntensity:{value:o.drops.intensity??60},uColor:{value:sp.color??new T.Color(1,.86,.9)}},T.AdditiveBlending,
   ()=>[[R()*2.2-1.1,R(),.2+R()*.9,(R()-.5)*.6],[R(),R(),R()*6.28,R()]]);
 }

 const sp2=o.splash;
 if(sp2){
  // Foam pool on the water.
  const fr=sp2.foamRadius??sp2.radius*2.2;
  const foamGeo=new T.CircleGeometry(1,96).rotateX(-Math.PI/2);
  const foamMat=new T.ShaderMaterial({
   uniforms:{uTime:time,uLoop:{value:loop},uK:{value:Math.max(1,Math.round(loop/3))},uFoam:{value:o.foam??new T.Color(.92,.95,1)},uSunCol:{value:sunCol},uAmb:{value:amb},uSunDir:{value:o.light.dir},uOpacity:{value:sp2.foamOpacity??.95},uSeedOff:{value:new T.Vector2(R()*100,R()*100)}},
   vertexShader:/* glsl */`varying vec2 vQ;void main(){vQ=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:/* glsl */`
    ${PNOISE_GLSL}
    uniform float uTime,uLoop,uK,uOpacity;uniform vec3 uFoam,uSunCol,uAmb,uSunDir;uniform vec2 uSeedOff;
    varying vec2 vQ;
    void main(){
     float ph=uTime/uLoop,r=length(vQ),th=atan(vQ.y,vQ.x+1e-5)/6.2831853+.5;
     float rr=pow(max(r,1e-4),.7)*3.-uK*ph;
     float n=wfFbm(vec2(th*28.,rr*3.)+uSeedOff,vec2(28.,3.));
     float n2=wfFbm(vec2(th*72.,(r*6.-uK*2.*ph)*2.)+uSeedOff.yx,vec2(72.,2.));
     float dens=1.-smoothstep(.05,1.,r);
     float foam=smoothstep(.62-.55*dens,.8-.45*dens,n*.55+n2*.55);
     float a=foam*smoothstep(1.,.55,r)*uOpacity;
     vec3 col=uFoam*(uSunCol*(.5+.5*max(uSunDir.y,0.))+uAmb)*(.85+.25*n2);
     gl_FragColor=vec4(col,a);
    }`,
   transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8,
  });
  const foam=new T.Mesh(foamGeo,foamMat);
  foam.position.copy(impact).addScaledVector(dir,sp2.radius*.35);foam.position.y=o.level+.04;
  foam.scale.set(halfW*(1+spread)+fr,1,fr);foam.rotation.y=Math.atan2(-side.z,side.x);foam.renderOrder=1;group.add(foam);

  // Boiling crown: open cones of churning foam.
  for(const [k,rs,hs] of [[0,1,.8],[1,.55,1.2],[2,1.6,.45]] as const){
   const crownGeo=new T.CylinderGeometry(1,.55,1,64,10,true).translate(0,.5,0);
   const crownMat=new T.ShaderMaterial({
    uniforms:{uTime:time,uLoop:{value:loop},uK:{value:Math.max(1,Math.round(loop/(2.2+k*.7)))},uFoam:{value:o.foam??new T.Color(.92,.95,1)},uSunCol:{value:sunCol},uAmb:{value:amb},uSunDir:{value:o.light.dir},uSeedOff:{value:new T.Vector2(R()*100,R()*100)},uOpacity:{value:k===2?.6:.9}},
    vertexShader:/* glsl */`varying vec2 vUv;varying vec3 vN;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:/* glsl */`
     ${PNOISE_GLSL}
     uniform float uTime,uLoop,uK,uOpacity;uniform vec3 uFoam,uSunCol,uAmb,uSunDir;uniform vec2 uSeedOff;
     varying vec2 vUv;varying vec3 vN;
     void main(){
      float ph=uTime/uLoop,y=vUv.y;
      float v=y*1.5-uK*ph;
      float n=wfFbm(vec2(vUv.x*22.,v*3.)+uSeedOff,vec2(22.,3.));
      float n2=wfFbm(vec2(vUv.x*55.,(y*2.-uK*2.*ph)*4.)+uSeedOff.yx,vec2(55.,4.));
      float m=n*.6+n2*.5;
      float a=smoothstep(.22+.55*y,.42+.5*y,m)*pow(max(1.-y,0.),1.2)*uOpacity;
      vec3 nn=normalize(vN);if(!gl_FrontFacing)nn=-nn;
      vec3 col=uFoam*(uSunCol*(.7+.3*max(dot(nn,uSunDir),0.))+uAmb)*(.95+.25*n2);
      gl_FragColor=vec4(col,a);
     }`,
    transparent:true,depthWrite:false,side:T.DoubleSide,
   });
   const crown=new T.Mesh(crownGeo,crownMat);
   crown.position.copy(impact).addScaledVector(dir,sp2.radius*.15);crown.position.y=o.level-.05;
   crown.scale.set(halfW*(1+spread)+sp2.radius*rs*.8,sp2.height*hs,sp2.radius*rs*.6);crown.rotation.y=Math.atan2(-side.z,side.x);crown.renderOrder=2;group.add(crown);
  }
  if((sp2.droplets??0)>0){
   billboard(1,sp2.droplets!,{uK:{value:Math.max(2,Math.round(loop/1.4))},uSize:{value:.05},uLife:{value:1.1},uR0:{value:sp2.radius*.5},uIntensity:{value:(o.drops?.intensity??50)*.6},uColor:{value:sp.color??new T.Color(1,.86,.9)}},T.AdditiveBlending,
    ()=>{const ang=Math.atan2(dir.z,dir.x)+(R()-.5)*Math.PI*1.6;return [[ang,R(),.4+R()*1.8,1.5+R()*3.5],[R(),R(),R(),R()]];});
  }
 }
 if(o.mist&&o.mist.count>0){
  const m=o.mist;
  billboard(2,m.count,{uK:{value:1},uSize:{value:m.size},uR0:{value:(sp2?.radius??1)*2.5},uRise:{value:m.rise??drop*.45},uDrift:{value:m.drift??new T.Vector3()},uOpacity:{value:m.opacity},uColor:{value:new T.Color(.93,.96,1)}},T.NormalBlending,
   ()=>{const ang=Math.atan2(dir.z,dir.x)+(R()-.5)*Math.PI*1.3;return [[ang,R(),R(),R()],[R(),R(),R(),R()]];});
 }
 return {group,impact,sheet,K,fallPoint};
}
