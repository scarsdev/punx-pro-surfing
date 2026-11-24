import * as THREE from 'three';
import {SWASH_GLSL,PROFILE} from './vendor/kelingking-water/index.js';
import {sampleHeight,type RealCoastHeights} from './real-coast';

/**
 * The water at the edge of the real beaches, on the Kelingking swash model
 * (MIT, Samnang Aing; src/vendor/kelingking-water):
 *  - a shorebreak ribbon along the waterline: each wave stands up, pitches its
 *    lip, lands and collapses into a bore (their breaker cross-section);
 *  - the swash sheet the bore sends up the sand, thin and lacy at its front,
 *    and the backwash draining back down;
 *  - wet sand behind it that stays glossy for a moment and dries over seconds
 *    (the terrain reads SHORE_SAND_GLSL).
 * All of it is worked out from the time, the place and the bed height alone, on
 * one wave clock, so the three agree without sharing state.
 */
export interface ShoreLook {
 /** How high an average wave's swash runs up the sand (m above still water). */
 runup:number;
 /** Seconds an average uprush takes (the backwash takes 1.8x as long). */
 swashT:number;
 /** Seconds between shore waves. */
 period:number;
 /** Shorebreak face height (m) of an average wave; 0 for no breaker (lagoons). */
 breaker:number;
}
export const DEFAULT_SHORE:ShoreLook={runup:.9,swashT:2.6,period:10,breaker:.6};

export function shoreUniforms(look:ShoreLook){
 return {swTime:{value:0},swPeriod:{value:look.period},uRunup:{value:look.runup},uSwashT:{value:look.swashT}};
}
export type ShoreUniforms=ReturnType<typeof shoreUniforms>;

/** Fragment GLSL for the terrain: `shoreWet(p,z)` = (wetness 0..1, fresh gloss 0..1). */
export const SHORE_SAND_GLSL=`uniform float swTime,swPeriod;
${SWASH_GLSL}
vec2 shoreWet(vec2 p,float z){
 // Damp sand below where the waves usually reach, darker toward the water.
 float damp=(1.-smoothstep(-.1,uRunup*.8,z))*.55;
 if(z>uRunup*1.6+.3||z< -.6)return vec2(damp,0.);
 Swash sw=swashAt(p,z,swTime,swPeriod,3);
 float covered=step(1e-4,sw.film);
 return vec2(max(damp,max(covered,exp(-sw.dry/8.))),max(covered,exp(-sw.dry/1.6)));
}
`;

// Which wave of the shore clock is next at p, and how many seconds after its bore reached the
// waterline (negative: still coming). Mirrors swashAt's own choice of waves.
const WAVE_AT_GLSL=`
float shoreTau(vec2 p,float t,float period,out float idx){
 float clock=waveClock(t)/period,jag=shoreJag(p),rate=waveRate(t),i0=floor(clock+jag);
 float best=1e9;idx=i0;
 for(int k=0;k<=1;k++){float id=i0+float(k);float wob=swNoise(p*.03+id*5.13)-.5;
  float tau=(clock-(id-jag-.12*wob))*period/rate;
  // The newest wave that has not finished breaking, else the one coming.
  if(tau<1.5&&(best>=1.5||tau>best)){best=tau;idx=id;}else if(best>=1e8){best=tau;idx=id;}}
 return best;
}`;

interface Column {x:number;z:number;nx:number;nz:number;zA:number;zB:number}
/** Waterline columns along the beach: where the bed rises through -0.2 m from the sea side.
 * curving: the coast curves far from the game's line (Waimea's point and bay): search from 450 m
 * out, the sea always seaward of the frame. */
export function waterlineColumns(data:RealCoastHeights,xs:number[],runup:number,curving=false){
 // (From the real coast's shoreline: at a reef break it sits behind the game's, at Waimea's point in front.)
 const off0=data.meta.frame?data.meta.frame.zp-(data.meta.shore[0]+data.meta.shore[1]*data.meta.frame.xp):0,off=Math.abs(off0)>50?off0:0;
 const [a,b]=[data.meta.shore[0]+off,data.meta.shore[1]],top=runup*1.6+.4;
 const cols:(Column|undefined)[]=xs.map(x=>{
  const z0=a+b*x;
  // The sea side is the lower one.
  const sea=curving?-1:sampleHeight(data,x,z0-120)<sampleHeight(data,x,z0+120)?-1:1;
  let z=z0+sea*(curving?450:150),prev=sampleHeight(data,x,z),zw:number|undefined;
  for(let s=0;s<(curving?2400:600);s++){const zn=z-sea*.5,h=sampleHeight(data,x,zn);if(prev< -.2&&h>=-.2){zw=zn;break;}prev=h;z=zn;}
  if(zw===undefined||sampleHeight(data,x,zw+sea*12)> -.5)return undefined; // no open water in front (rock shelf, reef flat)
  let zB=zw;for(let s=0;s<200;s++){const h=sampleHeight(data,x,zB-sea*.5);if(h>top)break;zB-=sea*.5;}
  return {x,z:zw,nx:0,nz:-sea,zA:zw+sea*4,zB:zB-sea*1.5};
 });
 // The breaker follows a smoothed waterline: the height data steps a few metres from column to column.
 const raw=cols.map(c=>c?.z);
 cols.forEach((c,i)=>{if(!c)return;let sum=0,n=0;for(let k=-10;k<=10;k++){const z=raw[i+k];if(z!==undefined){sum+=z;n++;}}c.z=sum/n;});
 // Inland normal from the neighbours (the waterline curves).
 cols.forEach((c,i)=>{if(!c)return;const p=cols[i-1]??c,q=cols[i+1]??c;let tx=q.x-p.x,tz=q.z-p.z;const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;
  let nx=-tz,nz=tx;if(nx*0+nz*c.nz<0){nx=-nx;nz=-nz;}c.nx=nx;c.nz=nz;});
 return cols;
}

const WATER_TINT=new THREE.Color(.16,.46,.46);

/** The swash sheet over the wet sand. */
export function buildSwashSheet(data:RealCoastHeights,cols:(Column|undefined)[],uniforms:ShoreUniforms,rows=72){
 const n=cols.length,pos=new Float32Array(n*rows*3),bed=new Float32Array(n*rows),idx:number[]=[];
 cols.forEach((c,i)=>{for(let r=0;r<rows;r++){const k=i*rows+r;const x=c?.x??0,z=c?THREE.MathUtils.lerp(c.zA,c.zB,r/(rows-1)):0;
  pos[k*3]=x;pos[k*3+2]=z;const h=c?sampleHeight(data,x,z):-9;bed[k]=h;pos[k*3+1]=h;}});
 for(let i=0;i+1<n;i++){if(!cols[i]||!cols[i+1])continue;for(let r=0;r+1<rows;r++){const a=i*rows+r,b=a+rows;idx.push(a,b,a+1,a+1,b,b+1);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('bed',new THREE.BufferAttribute(bed,1));g.setIndex(idx);
 g.computeBoundingSphere();
 const m=new THREE.MeshStandardMaterial({color:WATER_TINT,roughness:.06,metalness:0,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
 m.onBeforeCompile=shader=>{Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=`attribute float bed;uniform float swTime,swPeriod;varying vec4 swA;varying float swUp,swY;varying vec2 swP;
${SWASH_GLSL}
`+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   Swash sw=swashAt(position.xz,bed,swTime,swPeriod,1);
   transformed.y=max(sw.surf,bed)+.006;
   swA=vec4(sw.edgeZ,sw.frontZ,sw.film,sw.vel);swUp=sw.up;swY=transformed.y;swP=position.xz;`);
  shader.fragmentShader=`uniform float swTime;varying vec4 swA;varying float swUp,swY;varying vec2 swP;
float shH(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float shN(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(shH(i),shH(i+vec2(1,0)),u.x),mix(shH(i+vec2(0,1)),shH(i+vec2(1,1)),u.x),u.y);}
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   // Dry beyond the edge (it interpolates exactly: a linear height through zero); the sea owns below still water.
   if(swA.x<=0.||swY<.0)discard;
   float film=swA.z,frontK=smoothstep(0.,.008,swA.y)*(1.-smoothstep(.025,.19,swA.y));
   // Foam: a lacy band at the uprush front, streaks carried down in the backwash, clear water between.
   vec2 q=swP+vec2(0.,swTime*.4);
   float lace=shN(q*1.7)*.55+shN(q*4.3+3.1)*.3+shN(q*11.+7.7)*.15;
   float body=frontK*.95+swUp*.28*smoothstep(.0,.05,film)+(1.-swUp)*.18*smoothstep(.01,.03,film);
   float foam=smoothstep(1.-body-.08,1.-body+.08,lace);
   float edge=smoothstep(0.,.012,swA.x);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.95,.95),foam);
   diffuseColor.a=edge*max(mix(.06,.38,smoothstep(.0,.15,film)),foam*.95);`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.7,foam);');
 };
 m.customProgramCacheKey=()=>'shore-swash-v1';
 const mesh=new THREE.Mesh(g,m);mesh.name='Shore swash';mesh.frustumCulled=false;mesh.renderOrder=2;
 return mesh;
}

/** The shorebreak: a ribbon along the waterline bent each frame into the breaking wave's cross-section. */
export function buildShorebreak(cols:(Column|undefined)[],uniforms:ShoreUniforms,height:number,samples=96){
 const n=cols.length,base=new Float32Array(n*samples*4),v=new Float32Array(n*samples),pos=new Float32Array(n*samples*3),idx:number[]=[];
 // How far (in columns) each is from a gap in the beach: the wave tapers off there instead of ending in a wall.
 const run=new Float32Array(n);{let d=0;for(let i=0;i<n;i++){d=cols[i]?d+1:0;run[i]=d;}d=0;for(let i=n-1;i>=0;i--){d=cols[i]?d+1:0;run[i]=Math.min(run[i],d);}}
 cols.forEach((c,i)=>{for(let s=0;s<samples;s++){const k=i*samples+s;if(c){base.set([c.x,c.z,c.nx,c.nz],k*4);pos.set([c.x,0,c.z],k*3);}v[k]=s/(samples-1)*.999+Math.min(run[i],40);}});
 for(let i=0;i+1<n;i++){if(!cols[i]||!cols[i+1])continue;for(let s=0;s+1<samples;s++){const a=i*samples+s,b=a+samples;idx.push(a,a+1,b,a+1,b+1,b);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aBase',new THREE.BufferAttribute(base,4));g.setAttribute('aV',new THREE.BufferAttribute(v,1));g.setIndex(idx);
 const m=new THREE.MeshStandardMaterial({color:WATER_TINT,roughness:.08,metalness:0,transparent:true,depthWrite:false,side:THREE.DoubleSide});
 const shared={...uniforms,swBreaker:{value:height}};
 m.onBeforeCompile=shader=>{Object.assign(shader.uniforms,shared);
  shader.vertexShader=`attribute vec4 aBase;attribute float aV;uniform float swTime,swPeriod,swBreaker;varying vec4 sbA;varying vec2 sbP;varying float sbSteep,sbH0;
${SWASH_GLSL}
${PROFILE}
${WAVE_AT_GLSL}
`+shader.vertexShader.replace('#include <beginnormal_vertex>',`
   // This column's wave: its stage of breaking (0 standing up .. .76 the lip lands .. 1.14 collapsed
   // into the bore that runs up as swash at tau 0) and where its crest is.
   float vv=fract(aV),taper=smoothstep(1.,30.,floor(aV));
   float idx;float tauS=shoreTau(aBase.xy,swTime,swPeriod,idx);
   float Tb=1.9,stage=1.14+tauS/Tb*1.14;
   float H=swBreaker*setSize(idx)*mix(.75,1.2,swNoise(aBase.xy*.05+idx*7.31));
   float L=max(H*16.,10.),Lb=.45*L,Lf=2.4*H,xMax=.12*L+H;
   float dBreak=2.+2.2*H;
   float crest=stage>=0.?mix(dBreak,.2,min(stage/1.14,1.)):dBreak-stage*Tb/1.14*3.2;
   // It rises out of the swell, and goes as the bore becomes swash.
   float show=smoothstep(-3.,-1.,stage)*(1.-smoothstep(1.,1.14,stage))*taper;
   float st=clamp(stage,0.,1.14);
   vec4 pr=breakerProfile(vv,st,H*show,Lb,Lf,xMax),pa=breakerProfile(min(vv+.004,1.),st,H*show,Lb,Lf,xMax),pb=breakerProfile(max(vv-.004,0.),st,H*show,Lb,Lf,xMax);
   vec3 nIn=vec3(aBase.z,0.,aBase.w);
   vec2 dv=pa.xy-pb.xy;vec3 tang=normalize(nIn*dv.x+vec3(0.,dv.y,0.)+1e-5),along=vec3(-nIn.z,0.,nIn.x);
   vec3 objectNormal=normalize(cross(along,tang));
   vec3 sbPos=vec3(aBase.x,0.,aBase.y)+nIn*(pr.x-crest);sbPos.y=pr.y-.06*H*show-.02;
   sbA=vec4(st,pr.z,vv,show);sbSteep=1.-abs(objectNormal.y);sbH0=H*show;sbP=aBase.xy+nIn.xz*pr.x;
   #ifdef USE_TANGENT
   vec3 objectTangent=vec3(tangent.xyz);
   #endif`).replace('#include <begin_vertex>','vec3 transformed=sbPos;');
  shader.fragmentShader=`uniform float swTime;varying vec4 sbA;varying vec2 sbP;varying float sbSteep,sbH0;
float sbH(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float sbN(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(sbH(i),sbH(i+vec2(1,0)),u.x),mix(sbH(i+vec2(0,1)),sbH(i+vec2(1,1)),u.x),u.y);}
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float st=sbA.x,thick=sbA.y,v=sbA.z;
   if(sbA.w<.01)discard;
   // Thin lip: light through it, turquoise; the standing face deep blue-green.
   // Over a sand bottom in clear water the standing face is a light, sand-lit turquoise, not a dark wall.
   diffuseColor.rgb=mix(vec3(.34,.76,.72),vec3(.17,.56,.58),smoothstep(.05,.6,thick));
   // White water: feathering on the pitching lip, everything after it lands, the bore last.
   float lipZone=smoothstep(.22,.3,v)*(1.-smoothstep(.55,.62,v));
   vec2 fq=sbP+vec2(sbN(sbP*.7)*1.5,swTime*.7);
   float n=sbN(fq*2.1)*.4+sbN(fq*5.3+3.7)*.3+sbN(fq*13.+1.3)*.2+sbN(fq*31.+5.)*.1;
   float amt=min(.88,lipZone*smoothstep(.25,.6,st)*.7+smoothstep(.7,.9,st)*(1.-smoothstep(.85,1.,v))*.85+smoothstep(.95,1.1,st)*.45);
   float foam=smoothstep(1.-amt-.05,1.-amt+.05,n);
   // White water is a mass of bubbles, thinner and torn at its edges, never a solid sheet.
   float fa=foam*mix(.55,.95,smoothstep(.45,.75,n));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.96,.96)*(.78+.3*n),foam);
   // Only the standing face and the white water show: the flat back and the trough are the sea's own.
   float face=smoothstep(.3,.65,sbSteep);
   diffuseColor.a=smoothstep(0.,.12,v)*(1.-smoothstep(.85,.95,v))*smoothstep(0.,.3,sbA.w)*max(face*.55*smoothstep(.3,1.,sbH0),fa);`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.75,foam);');
 };
 m.customProgramCacheKey=()=>'shorebreak-v1';
 const mesh=new THREE.Mesh(g,m);mesh.name='Shorebreak';mesh.frustumCulled=false;mesh.renderOrder=1;
 return mesh;
}

/** Column positions along the beach: dense near the break, sparser far along it. */
export function shoreXs(from:number,to:number){const xs:number[]=[];for(let x=from;x<=to;)xs.push(x),x+=Math.abs(x)<700?1:2.5;return xs;}

/** The shallows, on Kelingking's water optics (src/water/water-shader.js underLight, MIT): the sand bed
 * seen through the water, dimmed per channel by its depth along the light's path in and out (red is gone
 * within a few metres, blue carries), the water column's own reflectance (Gordon: F bb / (a + bb)) filling
 * in with depth, suspended sand in the surf zone making it milky turquoise, and reef patches deeper out.
 * It is the effective albedo of a lit standard material, so the scene's sun and sky light it; it fades
 * into the game's sea where the water is too deep for the bed to show. */
export interface ShallowsLook {sand:number;reef:number;slope:number;churn:number}
const OPTICS={absorb:new THREE.Vector3(.30,.06,.04),backscatter:new THREE.Vector3(.004,.0045,.0085),gordonF:.3,sedAbsorb:new THREE.Vector3(.02,.04,.08),sedBack:.1};
export function buildShallows(data:RealCoastHeights,cols:(Column|undefined)[],look:ShallowsLook={sand:0x8f9894,reef:0x2a3a2c,slope:.045,churn:.5},width=110,rows=40){
 const n=cols.length,pos=new Float32Array(n*rows*3),depth=new Float32Array(n*rows),dist=new Float32Array(n*rows),idx:number[]=[];
 const run=new Float32Array(n);{let d=0;for(let i=0;i<n;i++){d=cols[i]?d+1:0;run[i]=d;}d=0;for(let i=n-1;i>=0;i--){d=cols[i]?d+1:0;run[i]=Math.min(run[i],d);}}
 // The strip runs 110 m out: its direction comes from a long stretch of waterline, so neighbouring
 // columns never cross out there (overlapping triangles drew bright lines through the blend).
 const dir=cols.map((c,i)=>{if(!c)return [0,0];let x=0,z=0;for(let k=-45;k<=45;k++){const o=cols[i+k];if(o){x+=o.nx;z+=o.nz;}}const l=Math.hypot(x,z)||1;return [x/l,z/l];});
 cols.forEach((c,i)=>{for(let r=0;r<rows;r++){const k=i*rows+r;if(!c){depth[k]=99;continue;}const t=Math.pow(r/(rows-1),1.5)*width-1.5;
  const x=c.x-dir[i][0]*t,z=c.z-dir[i][1]*t;pos.set([x,.05,z],k*3);depth[k]=Math.max(0,-sampleHeight(data,x,z));dist[k]=t+(run[i]<70?Math.pow((70-run[i])/70,1.5)*110:0);}});
 // (No quads across a jump in the waterline: a reef pass or a river mouth between two columns.)
 for(let i=0;i+1<n;i++){const c0=cols[i],c1=cols[i+1];if(!c0||!c1||Math.hypot(c0.x-c1.x,c0.z-c1.z)>8)continue;for(let r=0;r+1<rows;r++){const a=i*rows+r,b=a+rows;idx.push(a,b,a+1,a+1,b,b+1);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('depth',new THREE.BufferAttribute(depth,1));g.setAttribute('dist',new THREE.BufferAttribute(dist,1));g.setIndex(idx);g.computeBoundingSphere();
 // Screen blend (dst + src (1 - dst)): moves the sea toward the optical colour without ever darkening it,
 // so foam stays white and the sea's own reflections and waves still show.
 const m=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneMinusDstColorFactor,blendDst:THREE.OneFactor});
 const u={shSand:{value:new THREE.Color(look.sand)},shReef:{value:new THREE.Color(look.reef)},shOpt:{value:new THREE.Vector4(look.slope,look.churn,OPTICS.gordonF,OPTICS.sedBack)},
  shAbsorb:{value:OPTICS.absorb},shBack:{value:OPTICS.backscatter},shSedAbs:{value:OPTICS.sedAbsorb}};
 m.onBeforeCompile=shader=>{Object.assign(shader.uniforms,u);
  shader.vertexShader='attribute float depth,dist;varying float shD,shT;varying vec2 shP;varying vec3 shW;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshD=depth;shT=dist;shP=position.xz;shW=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader=`varying float shD,shT;varying vec2 shP;varying vec3 shW;uniform vec3 shSand,shReef,shAbsorb,shBack,shSedAbs;uniform vec4 shOpt;
float shH(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float shN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(shH(i),shH(i+vec2(1,0)),f.x),mix(shH(i+vec2(0,1)),shH(i+vec2(1,1)),f.x),f.y);}
float shF(vec2 p){return shN(p)*.5+shN(p*2.1+5.)*.3+shN(p*4.3+9.)*.2;}
float shA;
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   // Depth: the beach's own slope into the inside (a sand bottom, rippled into bars), never deeper than the data.
   float bars=(shF(shP*vec2(.02,.035))-.5)*1.4;
   float dep=max(.02,min(shD+.15,shOpt.x*shT*(1.+bars*.5)+.1));
   // The refracted view ray down to the bed, and the sun's path down (Kelingking underLight).
   vec3 V=normalize(cameraPosition-shW);vec3 R=refract(-V,vec3(0,1,0),1./1.333);float down=max(-R.y,.02);
   float tRay=min(dep/down,60.),muS=.85;
   // Sand stirred up inside the break (milky turquoise), in drifting clouds.
   float churn=shOpt.y*smoothstep(70.,8.,shT)*(.4+.9*shF(shP*.025+vec2(0.,1.3)));
   vec3 a=shAbsorb+churn*shSedAbs,bb=shBack+churn*shOpt.w,K=a+bb;
   vec3 Td=exp(-K*dep/muS),Tv=exp(-K*tRay);
   // Reef and weed patches on the bed further out.
   float reef=smoothstep(.5,.66,shF(shP*.012+4.))*smoothstep(22.,40.,shT);
   vec3 bed=mix(shSand,shReef,reef)*(.85+.3*shN(shP*.3));
   vec3 column=shOpt.z*bb/K;                      // deep-water reflectance
   vec3 alb=bed*Td*Tv+column*(1.-Tv*Td);
   // Water-leaving light under the day's sun and sky, and the sky the surface reflects (Schlick).
   float fr=.02+.98*pow(1.-max(V.y,0.),5.);
   vec3 target=mix(alb*1.05,vec3(.42,.58,.78),fr);
   // The sea under it (water.ts, realistic): the deep ocean's reflectance under the same light.
   vec3 sea=mix(vec3(.0045,.023,.058),vec3(.42,.58,.78),fr);
   vec3 add=clamp((target-sea)/max(1.-sea,.05),0.,1.);
   shA=(1.-smoothstep(.55,.95,1.-dot(Td*Tv,vec3(.1,.5,.4))))*smoothstep(-1.5,.5,shT)*(1.-smoothstep(80.,105.,shT));
   diffuseColor=vec4(add*shA,1.);`);
 };
 m.customProgramCacheKey=()=>'shore-shallows-optics-v2';
 const mesh=new THREE.Mesh(g,m);mesh.name='Shore shallows';mesh.frustumCulled=false;mesh.renderOrder=3;
 return mesh;
}

/** A beach's surf zone (Angourie's Back Beach: the user's aerial, rows of whitewater lined up along the whole curve of
 * the sand): the waterline traced from the heights along a guide line from `a` to `b` (break frame, m; the sea side
 * found on each cross-section, so a beach at any angle to the ride's own shoreline), and off it, out to `width` m, rows
 * of broken whitewater rolling in to the sand at `speed` m/s, `spacing` m apart: a bore with lace behind it, each row
 * and stretch of beach its own strength, the rows fading into the swash at the sand. A beach break's outer break line
 * wanders along the beach and its rows break in sections; with `peel` (deg) it is a point's: the rows come in at that
 * angle to the sand, the `a` end first, and refract to lie along it as they near it (closer together and slower, as
 * waves do in shallowing water); its break line steps out toward `a` over the first 500 m, so each row peels down the
 * beach from `a`, its lip feathering ahead. Flat foam on the sea (the open sea's own swell runs under it), lit as the
 * sea is. */
export function buildSurfZone(data:RealCoastHeights,a:[number,number],b:[number,number],uniforms:ShoreUniforms,o:{width:number;spacing:number;speed:number;peel?:number},step=5,rows=36){
 const L=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L,px=-dz,pz=dx,n=Math.floor(L/step)+1;
 // The waterline on each cross-section: where the ground crosses -0.2 m nearest the guide line, the sea on its far side.
 const raw:({x:number;z:number;nx:number;nz:number}|undefined)[]=[];
 for(let i=0;i<n;i++){const gx=a[0]+dx*i*step,gz=a[1]+dz*i*step;let hit:{x:number;z:number;nx:number;nz:number}|undefined;
  for(let t=0;t<=320&&!hit;t+=2)for(const sgn of [1,-1]){const x0=gx+px*sgn*t,z0=gz+pz*sgn*t,x1=x0+px*sgn*2,z1=z0+pz*sgn*2,h0=sampleHeight(data,x0,z0),h1=sampleHeight(data,x1,z1);
   if((h0+.2)*(h1+.2)<=0){const seaward=h1<h0?sgn:-sgn;hit={x:(x0+x1)/2,z:(z0+z1)/2,nx:px*seaward,nz:pz*seaward};break;}}
  raw.push(hit);}
 // (Normals smoothed along the beach, so neighbouring rows never cross out at the strip's far edge.)
 const cols=raw.map((c,i)=>{if(!c)return undefined;let nx=0,nz=0;for(let k=-12;k<=12;k++){const o2=raw[i+k];if(o2){nx+=o2.nx;nz+=o2.nz;}}const l=Math.hypot(nx,nz)||1;return {...c,nx:nx/l,nz:nz/l};});
 const pos=new Float32Array(n*rows*3),sea=new Float32Array(n*rows),along=new Float32Array(n*rows),idx:number[]=[];
 cols.forEach((c,i)=>{for(let r=0;r<rows;r++){const k=i*rows+r,t=Math.pow(r/(rows-1),1.2)*o.width-2;if(c)pos.set([c.x+c.nx*t,.06,c.z+c.nz*t],k*3);sea[k]=t;along[k]=i*step;}});
 // (Wound to face up, whichever way the beach runs, the guide line's side the sea lies on: back faces are culled.)
 const up=(i:number)=>{const c=cols[i];return c?(c.nz*dx-c.nx*dz)>0:true;}; // (the face normal's y: seaward x along)
 for(let i=0;i+1<n;i++){const c0=cols[i],c1=cols[i+1];if(!c0||!c1||Math.hypot(c0.x-c1.x,c0.z-c1.z)>step*4)continue;for(let r=0;r+1<rows;r++){const p=i*rows+r,q=p+rows;if(up(i))idx.push(p,p+1,q,p+1,q+1,q);else idx.push(p,q,p+1,p+1,q,q+1);}}
 const nrm=new Float32Array(n*rows*3);for(let k=0;k<n*rows;k++)nrm[k*3+1]=1;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nrm,3));g.setAttribute('aSea',new THREE.BufferAttribute(sea,1));g.setAttribute('aAlong',new THREE.BufferAttribute(along,1));g.setIndex(idx);g.computeBoundingSphere();
 // (Opaque, its thin foam dithered out against screen-space noise: no sorting against the sea under it.)
 const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9,metalness:0,side:THREE.DoubleSide});
 const u={szShape:{value:new THREE.Vector4(o.width,o.spacing,o.speed,Math.tan((o.peel??0)*Math.PI/180))}};
 m.onBeforeCompile=shader=>{Object.assign(shader.uniforms,uniforms,u);
  shader.vertexShader='attribute float aSea,aAlong;varying float szS,szA;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nszS=aSea;szA=aAlong;');
  shader.fragmentShader=`uniform float swTime;uniform vec4 szShape;varying float szS,szA;
float szH(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float szN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(szH(i),szH(i+vec2(1,0)),f.x),mix(szH(i+vec2(0,1)),szH(i+vec2(1,1)),f.x),f.y);}
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float W=szShape.x,sp=szShape.y,v=szShape.z,tn=szShape.w,pl=step(.001,tn),s=szS;
   // The outer break line wanders along the beach (the bars), the rows roll in from it to the sand; a point's holds
   // steady, its rows angled to the sand (further out down the beach) so each peels along it.
   float edge=W*mix(.7+.35*szN(vec2(szA*.004,1.7)),.74+.06*szN(vec2(szA*.004,1.7))+.22*(1.-smoothstep(0.,500.,szA)),pl);
   // (Refraction: the rows' spacing across the zone shrinks to 1/2.5 at the sand, turning them that much nearer it.)
   float rs=1.-clamp(s/W,0.,1.),P=s+1.5*pl*W/3.*(1.-rs*rs*rs);
   float q=(P-tn*szA+swTime*v)/sp,k=floor(q);
   float f=fract(q+(szN(vec2(szA*.018,k*.37))-.5)*.3);k=floor(q+(szN(vec2(szA*.018,k*.37))-.5)*.3);
   float strength=.55+.45*szH(vec2(k,floor(szA/80.)))*(.6+.4*szN(vec2(szA*.01,k)));
   // (A thick white bore, 10-15 m, then lace trailing far behind it: the user's aerial of the Back Beach.)
   float bore=smoothstep(0.,.03,f)*(1.-smoothstep(.12,.42,f))*(.8+.4*szN(vec2(szA*.06,s*.12)));
   float lace=(1.-smoothstep(.2,.8,f))*smoothstep(.3,.7,szN(vec2(szA,s)*.14+k*3.1));
   // (Rows break in sections along the beach, gaps between them where the bar is deeper: not one even line.)
   float gap=mix(smoothstep(.22,.48,szN(vec2(szA*.006+k*1.7,k*.9))),1.,pl);
   float foam=max(bore,lace*.75)*strength*gap;
   foam*=mix(1.-smoothstep(edge-30.,edge,s),(1.-smoothstep(edge-3.,edge+1.,s))*(1.+.35*smoothstep(edge-45.,edge,s)),pl);
   // (A point's peel: just ahead of where each row has broken, its lip feathers along the unbroken shoulder.)
   foam=max(foam,pl*(1.-smoothstep(0.,.05,f))*step(edge,s)*(1.-smoothstep(edge,edge+28.,s))*.7*strength);
   foam*=smoothstep(3.,16.,s);
   if(foam<.08+.82*szH(gl_FragCoord.xy))discard;
   diffuseColor=vec4(vec3(.93,.95,.96),1.);`);
 };
 m.customProgramCacheKey=()=>'shore-surf-zone-v3';
 const mesh=new THREE.Mesh(g,m);mesh.name='Beach break surf zone';mesh.frustumCulled=false;mesh.renderOrder=4;
 return mesh;
}
