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
/** Waterline columns along the beach: where the bed rises through -0.2 m from the sea side. */
export function waterlineColumns(data:RealCoastHeights,xs:number[],runup:number){
 const [a,b]=data.meta.shore,top=runup*1.6+.4;
 const cols:(Column|undefined)[]=xs.map(x=>{
  const z0=a+b*x;
  // The sea side is the lower one.
  const sea=sampleHeight(data,x,z0-120)<sampleHeight(data,x,z0+120)?-1:1;
  let z=z0+sea*150,prev=sampleHeight(data,x,z),zw:number|undefined;
  for(let s=0;s<600;s++){const zn=z-sea*.5,h=sampleHeight(data,x,zn);if(prev< -.2&&h>=-.2){zw=zn;break;}prev=h;z=zn;}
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
   diffuseColor.rgb=mix(vec3(.2,.66,.64),vec3(.08,.42,.5),smoothstep(.05,.6,thick));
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
   diffuseColor.a=smoothstep(0.,.12,v)*(1.-smoothstep(.85,.95,v))*smoothstep(0.,.3,sbA.w)*max(face*.9*smoothstep(.15,.6,sbH0),fa);`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.75,foam);');
 };
 m.customProgramCacheKey=()=>'shorebreak-v1';
 const mesh=new THREE.Mesh(g,m);mesh.name='Shorebreak';mesh.frustumCulled=false;mesh.renderOrder=1;
 return mesh;
}

/** Column positions along the beach: dense near the break, sparser far along it. */
export function shoreXs(from:number,to:number){const xs:number[]=[];for(let x=from;x<=to;)xs.push(x),x+=Math.abs(x)<700?1:2.5;return xs;}

/** The shallows: flat water over sand reads turquoise and sandy near the beach, deepening to the sea's blue.
 * A thin tint just above still water; anything standing above it (the whitewater, the breaking waves) shows through untouched. */
export function buildShallows(data:RealCoastHeights,cols:(Column|undefined)[],width=90,rows=36){
 const n=cols.length,pos=new Float32Array(n*rows*3),depth=new Float32Array(n*rows),dist=new Float32Array(n*rows),idx:number[]=[];
 const run=new Float32Array(n);{let d=0;for(let i=0;i<n;i++){d=cols[i]?d+1:0;run[i]=d;}d=0;for(let i=n-1;i>=0;i--){d=cols[i]?d+1:0;run[i]=Math.min(run[i],d);}}
 cols.forEach((c,i)=>{for(let r=0;r<rows;r++){const k=i*rows+r;if(!c){depth[k]=99;continue;}const t=Math.pow(r/(rows-1),1.6)*width-1.5;
  const x=c.x-c.nx*t,z=c.z-c.nz*t;pos.set([x,.06,z],k*3);dist[k]=t+(run[i]<25?(25-run[i])*3:0);depth[k]=Math.max(0,-sampleHeight(data,x,z))+(run[i]<25?(25-run[i])*.3:0);}});
 for(let i=0;i+1<n;i++){if(!cols[i]||!cols[i+1])continue;for(let r=0;r+1<rows;r++){const a=i*rows+r,b=a+rows;idx.push(a,a+1,b,a+1,b+1,b);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('depth',new THREE.BufferAttribute(depth,1));g.setAttribute('dist',new THREE.BufferAttribute(dist,1));g.setIndex(idx);g.computeBoundingSphere();
 // Screen blend (src*(1-dst)+dst): lifts the sea's blue toward turquoise and sand, leaves white foam white.
 const m=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,color:0xffffff,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneMinusDstColorFactor,blendDst:THREE.OneFactor,toneMapped:false,side:THREE.DoubleSide});
 m.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float depth,dist;varying float shD,shT;varying vec2 shP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshD=depth;shT=dist;shP=position.xz;');
  shader.fragmentShader='varying float shD,shT;varying vec2 shP;\nfloat shH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat shN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(shH(i),shH(i+vec2(1,0)),f.x),mix(shH(i+vec2(0,1)),shH(i+vec2(1,1)),f.x),f.y);}\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   // Sand seen through clear water: pale aqua at the edge, turquoise over a metre or two, then the sea.
   // Over the sand bottom inside the break: sandy aqua at the edge, turquoise out to the reef, then the sea's blue.
   float t=shT+(shN(shP*.03)-.5)*18.+(shN(shP*.11)-.5)*5.;
   vec3 c=mix(vec3(.075,.06,.02),vec3(.0,.06,.03),smoothstep(2.,14.,t)); // linear: small
   c*=1.-smoothstep(40.,85.,t);c*=.65+.6*shN(shP*.05+3.); // patchy: sand and reef
   diffuseColor=vec4(c,1.);`);
 };
 m.customProgramCacheKey=()=>'shore-shallows-v2';
 const mesh=new THREE.Mesh(g,m);mesh.name='Shore shallows';mesh.frustumCulled=false;mesh.renderOrder=3;
 return mesh;
}
