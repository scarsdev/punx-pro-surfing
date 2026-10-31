import * as THREE from 'three';
import {FACE_MAX} from './surf-contact';
import {sampleTravellingWaveAt,travellingWaveColumn,waveLifecycle,type WaveSettings} from './wave';

/**
 * The water's play round a rock standing in the surf (Waimea's Rock; the player, Oct 2026: "give the
 * wave fluid dynamics around the rock"). The travelling wave itself stops where it meets the rock
 * (break-profile.ts setBreakShoreline); round it runs a small linear shallow-water field with the rock
 * a solid wall and the beach soaking up what reaches it:
 *  - each wave running into the rock piles up against its face and flanks, surges up the face and
 *    drains back down, and the pile radiates back out as reflected and diffracted swell;
 *  - the churn whitens the water round the rock into foam that drains away and fades;
 *  - the hardest hits burst up the face as spray that falls back on the rock and the water.
 * Between the main waves the coast's own shorebreak drives it, on the same clock as the beach's
 * (shore-water.ts), so the Rock takes each wave as the sand beside it does.
 * Wave-local and unmirrored, like the surfer (the game's wave world mirrors it).
 */
export const ROCK_SURGE={
 /** The field: cell size (m) and how far it reaches past the rock on every side (m). */cell:.8,margin:24,
 /** Shallow-water wave speed (m/s, about sqrt(g x 3 m)), damping (1/s), and the absorbing edge (cells). */speed:5.4,damp:.4,sponge:8,
 /** How much of the water rising against the rock piles up there (m per m of rise). */pile:.85,
 /** The fastest the water rises against the rock (m/s, a big set breaking on it): faster is the main wave's
  * plunging face read from its mesh, or the clock jumping to a new wave, not water. */riseCap:4.5,
 /** The surge up the face (thrown up it as spray): how high it runs for the water's height against it, and how
  * fast it climbs and drains (s). */runup:1.2,runupRise:.18,runupDrain:1.1,
 /** Foam from water rising against the rock (per m/s of rise past the first `foamFrom`: a swell sliding up the
  * face leaves little, a breaking wave a lot) and the field's churn (per m/s); its fade (1/s). */foamRise:1,foamFrom:.4,foamChurn:.8,foamFade:.55,
 /** Foam keeps to the rock: full within the first distance of it, none past the second (m); it fades out over the field's last metres. */foamNear:[4,13] as const,rim:9,
 /** A burst of spray where the water against the face rises faster than this (m/s: a wave breaking on the rock,
  * or a big set's swell; not every swell sliding past); its launch (m/s up per m/s of rise, out from the face),
  * the drops kept, each cell's rest between bursts (s) and the most new drops a frame. */
 splashRise:1.3,splashUp:2.6,splashOut:1.6,particles:2400,splashRest:.35,splashBudget:90,
 /** The fastest any drop leaves the face (m/s): about 20 m up at most, off the biggest set. */splashTop:20,
 /** The sets (the player, Oct 2026: "make the spray bigger on the big set waves"): a wave's size against the
  * coast's average one (its breaker height's share `meanSet`) launches its spray faster by this power of it,
  * throws more of it and bigger, longer-hanging mist. */
 setLift:1.15,meanSet:.76,
 /** Of the spray, this share is mist (wide puffs, m, that billow and hang) and the rest drops (m) thrown higher. */
 mist:.4,mistSize:[2,3.4] as const,dropSize:[.25,.55] as const,
 /** The travelling wave is read every this many metres (the field interpolates it), across this many face samples. */sample:3,faceSamples:48,
 /** The shorebreak (shore-water.ts's, extended out to sea): each wave stands up and breaks over `Tb` s, coming in
  * at `approach` m/s where it breaks and faster further out (`accel`, 1/s); far out it is `far` of its breaking
  * height, shoaling to it over `shoal` m, its front `front` m wide there and at the break, its back `back` m.
  * Broken, it collapses to `bore` of its height and fades up the sand over `boreFade` s; white as it breaks
  * (foam per m/s of rise, within `whiteFrom` m of the waterline). */
 shore:{Tb:1.9,approach:3.2,accel:.05,far:.7,shoal:60,front:[2.5,7] as const,back:9,bore:.45,boreFade:.5,whiten:.8,whiteFrom:20},
};

// The coast's shore clock, as the beach's shorebreak and swash run it on the GPU (shore-water.ts, after
// the Kelingking swash, src/vendor/kelingking-water/swash.js): the same waves at the same moments.
const fract=(x:number)=>x-Math.floor(x);
function swHash(x:number,y:number){let a=fract(x*.1031),b=fract(y*.1031),c=a;const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);a+=d;b+=d;c+=d;return fract((a+b)*c);}
function swNoise(x:number,y:number){const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
 const a=swHash(i,j),b=swHash(i+1,j),c=swHash(i,j+1),d=swHash(i+1,j+1),lo=a+(b-a)*u;return lo+(c+(d-c)*u-lo)*v;}
const waveClock=(t:number)=>{t+=.3;return t+1.6*Math.sin(t*.0937)+.9*Math.sin(t*.2167+1.3);};
const waveRate=(t:number)=>{t+=.3;return 1+.15*Math.cos(t*.0937)+.195*Math.cos(t*.2167+1.3);};
const setSize=(i:number)=>(.78+.3*Math.sin(i*.861+.7))*(.75+.5*swHash(i,3.1));
const shoreJag=(x:number,z:number)=>swNoise(x*.012,z*.012)*.45+swNoise(x*.035,z*.035)*.16+swNoise(x*.11,z*.11)*.03;

/** The coast's shorebreak, for the rock's water: its shore clock's period (s) and breaker height (m)
 * (real-coast.ts look.shore), the rock's root on the waterline and the unit way out to sea along it
 * (wave-local), and that root in the real coast's own frame (where the beach's waves are timed). */
export interface RockShore {period:number;height:number;root:readonly [number,number];seaward:readonly [number,number];p:readonly [number,number]}
/** One shore wave: seconds since its bore reached the waterline (negative: still coming), where its crest
 * is (m seaward of the root), its height (m), the half-widths of its steep front and long back (m), and
 * its size (its breaker height for the coast's: sets come bigger). */
export interface ShoreWave {id:number;tau:number;crest:number;height:number;front:number;back:number;size:number}
/** The shore waves in flight at this time, newest last. */
export function shoreWaves(time:number,shore:RockShore,o=ROCK_SURGE.shore):ShoreWave[]{
 const [px,pz]=shore.p,clock=waveClock(time)/shore.period,jag=shoreJag(px,pz),rate=waveRate(time),i0=Math.floor(clock+jag),waves:ShoreWave[]=[];
 for(let id=i0;id<=i0+2;id++){
  // As shore-water.ts times and sizes the beach's: its bore reaches the waterline at tau 0, standing up Tb
  // before. When is that: where the clock reads its arrival (the beach's shader takes the clock's rate as
  // steady, which agrees as each wave breaks; far out it would run waves backwards).
  const wob=swNoise(px*.03+id*5.13,pz*.03+id*5.13)-.5,arrive=id-jag-.12*wob;
  let at=time-(clock-arrive)*shore.period/rate;for(let k=0;k<3;k++)at-=(waveClock(at)/shore.period-arrive)*shore.period/waveRate(at);
  const tau=time-at;
  const size=setSize(id)*(.75+.45*swNoise(px*.05+id*7.31,pz*.05+id*7.31)),H=shore.height*size,dBreak=2+2.2*H,stage=1.14+tau/o.Tb*1.14;
  let crest:number,height:number,front:number=o.front[0];
  if(stage<0){const s=-stage*o.Tb/1.14,from=o.approach/o.accel*(Math.exp(o.accel*s)-1),far=Math.min(1,from/o.shoal);
   crest=dBreak+from;height=H*(1-(1-o.far)*far);front=o.front[0]+(o.front[1]-o.front[0])*far;}
  else if(stage<=1.14){const k=stage/1.14;crest=dBreak+(.2-dBreak)*k;height=H*(1-(1-o.bore)*k);}
  else {crest=.2-tau*1.5;height=H*o.bore*Math.exp(-tau/o.boreFade);}
  waves.push({id,tau,crest,height,front,back:o.back,size});
 }
 return waves;
}
/** The shorebreak's height (m) `out` metres seaward of the root, from the waves in flight. */
export function shoreSwellAt(out:number,waves:readonly ShoreWave[]){
 let height=0;for(const w of waves){const d=out-w.crest,s=1/Math.cosh(d/(d<0?w.front:w.back));height=Math.max(height,w.height*s*s);}return height;
}
export function shoreSwell(out:number,time:number,shore:RockShore){return shoreSwellAt(out,shoreWaves(time,shore));}

/** A rock's outline (x, z pairs, wave-local), the box round it, and the ground round it (m above the
 * sea: the beach, dry above the swash, takes no foam and soaks up what reaches it). */
export interface RockOutline {poly:Float32Array;bounds:readonly [number,number,number,number];ground?:(x:number,z:number)=>number|undefined}

export function insideOutline(poly:Float32Array,x:number,z:number){
 let inside=false;const n=poly.length/2;
 for(let i=0,j=n-1;i<n;j=i++){const xi=poly[2*i],zi=poly[2*i+1],xj=poly[2*j],zj=poly[2*j+1];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;}
 return inside;
}
/** Ground this high above the sea is beach, not water (m). */
const DRY=.1;

/** The shallow-water field round the rock: pure numbers, no rendering. `incident(x, z)` is the
 * travelling wave's height there (set each step); the field holds what the rock adds to it. */
export function createRockField(rock:RockOutline,o=ROCK_SURGE){
 const [bx0,bx1,bz0,bz1]=rock.bounds,dx=o.cell;
 const x0=bx0-o.margin,z0=bz0-o.margin,nx=Math.ceil((bx1-bx0+2*o.margin)/dx)+1,nz=Math.ceil((bz1-bz0+2*o.margin)/dx)+1,n=nx*nz;
 const h=new Float32Array(n),v=new Float32Array(n),foam=new Float32Array(n),rise=new Float32Array(n),rest=new Float32Array(n);
 const solid=new Uint8Array(n),land=new Uint8Array(n),edge=new Uint8Array(n),nxs=new Float32Array(n),nzs=new Float32Array(n),sponge=new Float32Array(n),near=new Float32Array(n);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i,x=x0+i*dx,z=z0+j*dx;
  if(insideOutline(rock.poly,x,z))solid[k]=1;else{const g=rock.ground?.(x,z);if(g!==undefined&&g>DRY)land[k]=1;}}
 // Fluid cells against the rock, and the way out of it (the face's outward normal, from the solid round them).
 for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){const k=j*nx+i;if(solid[k]||land[k])continue;
  let gx=0,gz=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)if(solid[k+b*nx+a]){gx-=a;gz-=b;}
  if(gx||gz){edge[k]=1;const l=Math.hypot(gx,gz);nxs[k]=gx/l;nzs[k]=gz/l;}}
 // How far each cell is from the rock (m; chamfer), for keeping the foam to it.
 const dist=new Float32Array(n).fill(1e9);for(let k=0;k<n;k++)if(solid[k])dist[k]=0;
 const relax=(k:number,m:number,c:number)=>{if(dist[m]+c<dist[k])dist[k]=dist[m]+c;},d1=dx,d2=dx*Math.SQRT2;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i;if(i>0)relax(k,k-1,d1);if(j>0){relax(k,k-nx,d1);if(i>0)relax(k,k-nx-1,d2);if(i<nx-1)relax(k,k-nx+1,d2);}}
 for(let j=nz-1;j>=0;j--)for(let i=nx-1;i>=0;i--){const k=j*nx+i;if(i<nx-1)relax(k,k+1,d1);if(j<nz-1){relax(k,k+nx,d1);if(i<nx-1)relax(k,k+nx+1,d2);if(i>0)relax(k,k+nx-1,d2);}}
 const [n0,n1]=o.foamNear;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i,d=Math.min(i,j,nx-1-i,nz-1-j),t=Math.min(1,Math.max(0,(dist[k]-n0)/(n1-n0)));
  // The open edges soak up what reaches them, and so does the beach.
  sponge[k]=land[k]?6:d<o.sponge?Math.pow(1-d/o.sponge,2)*6:0;
  near[k]=land[k]?0:1-t*t*(3-2*t);}
 let first=true;
 return {nx,nz,x0,z0,dx,h,v,foam,solid,land,edge,nxs,nzs,
  /** How much foam a cell takes (1 against the rock, 0 far from it or on the beach). */near,
  /** The rate the travelling wave rises at each cell (m/s), as last stepped. */rise,
  /** Advance by dt with the travelling wave's height now (incidentNow) and at the last step (incidentThen);
   * `burst(k, rate)` is called where the face is hit hard enough to throw spray. */
  step(dt:number,incidentNow:Float32Array,incidentThen:Float32Array,burst?:(k:number,rate:number)=>void){
   if(!(dt>0))return;
   if(first){first=false;incidentThen=incidentNow;}
   for(let k=0;k<n;k++)rise[k]=Math.min(o.riseCap,(incidentNow[k]-incidentThen[k])/dt);
   const sub=Math.max(1,Math.ceil(dt/(.6*dx/o.speed))),h_=dt/sub,c2=o.speed*o.speed/(dx*dx);
   for(let s=0;s<sub;s++){
    for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){const k=j*nx+i;if(solid[k])continue;
     const hc=h[k],l=(solid[k-1]?hc:h[k-1])+(solid[k+1]?hc:h[k+1])+(solid[k-nx]?hc:h[k-nx])+(solid[k+nx]?hc:h[k+nx])-4*hc;
     v[k]=(v[k]+c2*l*h_)*Math.exp(-(o.damp+sponge[k])*h_);}
    for(let k=0;k<n;k++){if(solid[k])continue;h[k]+=v[k]*h_;
     // Water rising against the rock piles up on it (the reflection's source).
     if(edge[k]&&rise[k]>0)h[k]+=o.pile*rise[k]*h_;}
   }
   const fade=Math.exp(-o.foamFade*dt);
   for(let k=0;k<n;k++){
    if(solid[k]||land[k]){foam[k]=0;continue;}
    let f=foam[k]*fade+o.foamChurn*near[k]*Math.abs(v[k])*dt;
    if(edge[k]&&rise[k]>0){f+=o.foamRise*Math.max(0,rise[k]-o.foamFrom)*dt;rest[k]=Math.max(0,rest[k]-dt);
     if(rise[k]>o.splashRise&&rest[k]<=0){rest[k]=o.splashRest;burst?.(k,rise[k]);}}
    else rest[k]=Math.max(0,rest[k]-dt);
    foam[k]=Math.min(1.6,f);
   }
  },
  reset(){h.fill(0);v.fill(0);foam.fill(0);rest.fill(0);first=true;},
 };
}
export type RockField=ReturnType<typeof createRockField>;

/** The rock's water rendered: a foam sheet on the water round the rock, the surge up its face and the
 * spray thrown up it. */
export function createRockSurge(rock:RockOutline,shore?:RockShore,o=ROCK_SURGE){
 const field=createRockField(rock,o),{nx,nz,x0,z0,dx,solid,land,edge,near}=field,n=nx*nz;
 // How far out to sea each cell is from the rock's root (for the shorebreak).
 const out=new Float32Array(n);
 if(shore)for(let k=0;k<n;k++){const x=x0+(k%nx)*dx,z=z0+Math.floor(k/nx)*dx;out[k]=(x-shore.root[0])*shore.seaward[0]+(z-shore.root[1])*shore.seaward[1];}
 const root=new THREE.Group();root.name='Rock surge';
 // The travelling wave's water at every cell (what the game's sea shows there), and the water driving
 // the field (the shorebreak too), now and at the last step; the wave is read coarsely and interpolated.
 const wave=new Float32Array(n),sets=new Float32Array(n).fill(1);let now=new Float32Array(n),then=new Float32Array(n),biggest=1;
 const cx=Math.max(2,Math.ceil((nx-1)*dx/o.sample)+1),cz=Math.max(2,Math.ceil((nz-1)*dx/o.sample)+1),coarse=new Float32Array(cx*cz);
 const faceZ=new Float32Array(o.faceSamples+1),faceY=new Float32Array(o.faceSamples+1);
 let waves:ShoreWave[]=[];
 function readIncident(time:number,s:WaveSettings){
  const state=waveLifecycle(time,s);
  for(let i=0;i<cx;i++){
   const x=x0+Math.min((nx-1)*dx,i*o.sample),c=travellingWaveColumn(x,time,s,state);
   for(let k=0;k<=o.faceSamples;k++){const p=sampleTravellingWaveAt(c,FACE_MAX*k/o.faceSamples);faceZ[k]=p[2];faceY[k]=p[1];}
   for(let j=0;j<cz;j++){
    // The water's height at z: the first stretch of the wave's sheet that spans it, from its front; still water beyond.
    const z=z0+Math.min((nz-1)*dx,j*o.sample);let y=0;
    for(let k=0;k<o.faceSamples;k++){const za=faceZ[k],zb=faceZ[k+1];if((za-z)*(zb-z)<=0&&za!==zb){y=faceY[k]+(faceY[k+1]-faceY[k])*(z-za)/(zb-za);break;}}
    coarse[j*cx+i]=y;
   }
  }
  const swap=then;then=now;now=swap;
  for(let j=0;j<nz;j++){const fz=Math.min(cz-1.001,j*dx/o.sample),j0=Math.floor(fz),tz=fz-j0;
   for(let i=0;i<nx;i++){const fx=Math.min(cx-1.001,i*dx/o.sample),i0=Math.floor(fx),tx=fx-i0,a=j0*cx+i0,k=j*nx+i;
    wave[k]=(coarse[a]*(1-tx)+coarse[a+1]*tx)*(1-tz)+(coarse[a+cx]*(1-tx)+coarse[a+cx+1]*tx)*tz;now[k]=wave[k];}}
  // The shorebreak running in on the beach's clock (the main wave's water stays where it is higher), and
  // how big the wave there is for the coast's average one (the main wave's counts as average).
  sets.fill(1);biggest=1;
  if(shore){waves=shoreWaves(time,shore);for(const w of waves)biggest=Math.max(biggest,w.size/o.meanSet);
   for(let k=0;k<n;k++){let top=0,size=1;for(const w of waves){const d=out[k]-w.crest,s=1/Math.cosh(d/(d<0?w.front:w.back)),h=w.height*s*s;if(h>top){top=h;size=w.size/o.meanSet;}}
    if(top>now[k]){now[k]=top;sets[k]=size;}}}
 }
 // Inside the rock, the sheet carries on from the nearest face cell, so the foam runs right up to the
 // rock's foot instead of thinning out beside it.
 const inner=new Int32Array(n).fill(-1);
 for(let m=0;m<n;m++)if(solid[m]){const i=m%nx,j=Math.floor(m/nx);let best=9;
  for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){const ii=i+a,jj=j+b;if(ii<0||jj<0||ii>=nx||jj>=nz)continue;const k=jj*nx+ii;if(edge[k]&&a*a+b*b<best){best=a*a+b*b;inner[m]=k;}}}
 const rim=new Float32Array(n);
 for(let k=0;k<n;k++){const i=k%nx,j=Math.floor(k/nx),d=Math.min(i,j,nx-1-i,nz-1-j)*dx/o.rim,t=Math.min(1,d);rim[k]=t*t*(3-2*t);}
 const run=new Float32Array(n);
 // Foam: a sheet on the water, white where the water has churned (solid whitewater, no lace), lit by the scene.
 const sheet=new THREE.PlaneGeometry((nx-1)*dx,(nz-1)*dx,nx-1,nz-1);sheet.rotateX(-Math.PI/2);
 const sp=sheet.attributes.position as THREE.BufferAttribute;
 for(let k=0;k<n;k++){const i=k%nx,j=Math.floor(k/nx);sp.setXYZ(k,x0+i*dx,0,z0+j*dx);}
 const colours=new Float32Array(n*4).fill(1);sheet.setAttribute('color',new THREE.BufferAttribute(colours,4));
 const foamMaterial=new THREE.MeshStandardMaterial({color:0xf1f6f6,roughness:.85,metalness:0,vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 // Whitewater, not a painted sheet: where it is thick, solid white; as it drains it breaks into patches
 // (soft blobs of value noise, as the beach's shorebreak foam: no lace or net), lumpy in its light.
 const foamTime={value:0};
 foamMaterial.onBeforeCompile=shader=>{shader.uniforms.rsTime=foamTime;
  // Drawn 0.6 m nearer the eye than it is, so the sea's chop does not poke through it.
  shader.vertexShader='varying vec2 rsP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrsP=position.xz;')
   .replace('#include <project_vertex>','#include <project_vertex>\nmvPosition.xyz*=1.-.6/max(length(mvPosition.xyz),1.);gl_Position=projectionMatrix*mvPosition;');
  shader.fragmentShader=`uniform float rsTime;varying vec2 rsP;
float rsH(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float rsN(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(rsH(i),rsH(i+vec2(1,0)),u.x),mix(rsH(i+vec2(0,1)),rsH(i+vec2(1,1)),u.x),u.y);}
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float amt=diffuseColor.a,fw=length(fwidth(rsP));
   vec2 q=rsP+vec2(rsN(rsP*.21+rsTime*.05)*2.,rsN(rsP*.21-rsTime*.04+7.3)*2.);
   float n=rsN(q*.55)*.5+rsN(q*1.7+3.1)*.3+rsN(q*4.6+9.7)*.2*(1.-smoothstep(.08,.3,fw));
   diffuseColor.a=smoothstep(1.-amt-.07,1.-amt+.07,n)*min(1.,amt*2.2)*.96;
   diffuseColor.rgb*=.84+.2*n;`);
 };
 foamMaterial.customProgramCacheKey=()=>'rock-surge-foam-v2';
 const foamMesh=new THREE.Mesh(sheet,foamMaterial);foamMesh.name='Rock surge foam';foamMesh.frustumCulled=false;foamMesh.renderOrder=3;root.add(foamMesh);
 // Spray thrown up the face: mist that billows and hangs, and drops thrown higher that fall back.
 const P=o.particles,pp=new Float32Array(P*3),pv=new Float32Array(P*3),pa=new Float32Array(P),pl=new Float32Array(P),pc=new Float32Array(P*4),ps=new Float32Array(P);
 const size=new Float32Array(P),most=new Float32Array(P),drag=new Float32Array(P);let next=0,budget=0;
 pa.fill(1);pl.fill(0);
 const spray=new THREE.BufferGeometry();spray.setAttribute('position',new THREE.BufferAttribute(pp,3));spray.setAttribute('color',new THREE.BufferAttribute(pc,4));spray.setAttribute('aSize',new THREE.BufferAttribute(ps,1));
 const sprite=(()=>{if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!,r=g.createRadialGradient(32,32,0,32,32,32);
  r.addColorStop(0,'#ffffffff');r.addColorStop(.3,'#ffffffaa');r.addColorStop(.65,'#ffffff30');r.addColorStop(1,'#ffffff00');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
 const sprayMaterial=new THREE.PointsMaterial({size:1,map:sprite,color:0xf4f8f8,vertexColors:true,transparent:true,depthWrite:false});
 sprayMaterial.onBeforeCompile=shader=>{shader.vertexShader='attribute float aSize;\n'+shader.vertexShader.replace('gl_PointSize = size;','gl_PointSize = size*aSize;');};
 sprayMaterial.customProgramCacheKey=()=>'rock-surge-spray-v1';
 const sprayPoints=new THREE.Points(spray,sprayMaterial);sprayPoints.name='Rock surge spray';sprayPoints.frustumCulled=false;sprayPoints.renderOrder=4;root.add(sprayPoints);
 let seed=1;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
 // Up the face and fanning out from it, carried on a little the way the wave runs.
 const inX=shore?-shore.seaward[0]:0,inZ=shore?-shore.seaward[1]:0;
 const burst=(k:number,rate:number)=>{
  // From the water up the height the surge climbs the face; a set wave throws it higher, thicker and wider.
  const big=Math.max(.5,Math.min(2.2,sets[k])),lift=Math.pow(big,o.setLift);
  const i=k%nx,j=Math.floor(k/nx),x=x0+i*dx,z=z0+j*dx,top=Math.max(field.h[k],run[k]),count=Math.min(budget,Math.round(Math.min(40,10+rate*8)*big));
  budget-=count;
  // It fans out as wide as it is thrown high: off the face and along it (tx, tz).
  const tx=-field.nzs[k],tz=field.nxs[k];
  for(let c=0;c<count;c++){const q=next,mist=rand()<o.mist*(.8+.3*big);next=(next+1)%P;
   pp[q*3]=x+(rand()-.5)*dx;pp[q*3+1]=wave[k]+top*rand();pp[q*3+2]=z+(rand()-.5)*dx;
   const up=Math.min(o.splashTop,(o.splashUp*rate*(.5+rand()*.8)+1.2)*lift)*(mist?.75:1);
   const away=o.splashOut*(.2+rand()*.9)*Math.sqrt(big)+up*(.1+.3*rand()),along=(rand()-.5)*(1.4+up*.5),on=.8*rand();
   pv[q*3]=field.nxs[k]*away+tx*along+inX*on;pv[q*3+1]=up;pv[q*3+2]=field.nzs[k]*away+tz*along+inZ*on;
   pa[q]=0;
   if(mist){pl[q]=(1.4+rand()*1.2)*(.7+.3*big);size[q]=(o.mistSize[0]+rand()*(o.mistSize[1]-o.mistSize[0]))*(.6+.4*big);most[q]=.3;drag[q]=1.6;}
   else {pl[q]=(.8+rand()*.9)*Math.sqrt(big);size[q]=o.dropSize[0]+rand()*(o.dropSize[1]-o.dropSize[0]);most[q]=.85;drag[q]=.15;}}
 };
 const centre=new THREE.Vector3(x0+(nx-1)*dx/2,0,z0+(nz-1)*dx/2),reach=Math.hypot((nx-1)*dx,(nz-1)*dx)/2+12;
 const sphere=new THREE.Sphere(),frustum=new THREE.Frustum(),viewProjection=new THREE.Matrix4(),eye=new THREE.Vector3();
 let quiet=0,clock=Number.NaN;
 return {root,field,
  /** Each frame: dt (s, 0 while paused), the wave's clock and settings, and the camera (it rests when out of view). */
  update(dt:number,time:number,s:WaveSettings,camera?:THREE.Camera){
   if(camera){
    root.updateWorldMatrix(true,false);sphere.center.copy(centre).applyMatrix4(root.matrixWorld);sphere.radius=reach;
    viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(viewProjection,camera.coordinateSystem,camera.reversedDepth);
    const seen=frustum.intersectsSphere(sphere)&&sphere.center.distanceTo(camera.getWorldPosition(eye))<900;
    root.visible=seen;if(!seen){quiet+=dt;if(quiet>4){field.reset();run.fill(0);quiet=0;}return;}quiet=0;
   }
   if(!(dt>0))return;
   const step=Math.min(dt,1/20);foamTime.value=time;
   // A new wave restarts the game's clock: the water jumps to the new moment, it does not rise to it.
   const cut=!(Math.abs(time-clock-dt)<.25);clock=time;
   readIncident(time,s);if(cut)then.set(now);
   budget=Math.round(o.splashBudget*Math.min(2.2,biggest));field.step(step,now,then,burst);
   const up=1-Math.exp(-step/o.runupRise),down=1-Math.exp(-step/o.runupDrain);
   for(let k=0;k<n;k++){
    if(solid[k]||land[k])continue;
    // The shorebreak's bore is white water where it runs in beside the rock (solid white, as the player likes whitewater).
    if(shore&&near[k]>0&&out[k]<o.shore.whiteFrom){const r=(now[k]-then[k])/step;if(r>0)field.foam[k]=Math.min(1.6,field.foam[k]+o.shore.whiten*near[k]*near[k]*r*step);}
    // The surge up the face: climbs with the water against it, drains back down slower.
    if(edge[k]){const target=o.runup*Math.max(0,now[k]-wave[k]+field.h[k]);run[k]+=(target-run[k])*(target>run[k]?up:down);}
   }
   // The sheet rides the sea the game shows (the shorebreak's swell is the beach's to draw) with the rock's
   // own pile-up, white where it has churned. (The surge up the face goes up it as spray.)
   for(let k=0;k<n;k++){
    const m=solid[k]?inner[k]:k;
    if(m<0){sp.setY(k,wave[k]);colours[k*4+3]=0;continue;}
    const f=field.foam[m],ripple=Math.min(.3,Math.abs(field.v[m])*.25)*near[m];
    sp.setY(k,wave[m]+field.h[m]+.1);
    colours[k*4+3]=land[m]?0:Math.min(.95,f*.9+ripple)*rim[m];
   }
   sp.needsUpdate=true;(sheet.attributes.color as THREE.BufferAttribute).needsUpdate=true;
   for(let q=0;q<P;q++){
    if(pa[q]>=pl[q]){pc[q*4+3]=0;continue;}
    // The air slows the mist (its fall too) more than the drops; the mist billows out as it goes.
    const slow=Math.exp(-drag[q]*step),billows=drag[q]>1;pa[q]+=step;
    pv[q*3]*=slow;pv[q*3+2]*=slow;pv[q*3+1]=pv[q*3+1]*slow-9.81*step*(billows?.45:1);
    pp[q*3]+=pv[q*3]*step;pp[q*3+1]+=pv[q*3+1]*step;pp[q*3+2]+=pv[q*3+2]*step;
    // Back into the sea: gone.
    const ci=Math.min(nx-1,Math.max(0,Math.round((pp[q*3]-x0)/dx))),cj=Math.min(nz-1,Math.max(0,Math.round((pp[q*3+2]-z0)/dx)));
    if(pv[q*3+1]<0&&pp[q*3+1]<wave[cj*nx+ci]-.2){pa[q]=pl[q];pc[q*4+3]=0;continue;}
    const life=pa[q]/pl[q];pc[q*4]=pc[q*4+1]=pc[q*4+2]=1;pc[q*4+3]=most[q]*(1-life)*Math.min(1,pa[q]*8);
    ps[q]=size[q]*(billows?1+pa[q]*.9:1);
   }
   (spray.attributes.position as THREE.BufferAttribute).needsUpdate=true;(spray.attributes.color as THREE.BufferAttribute).needsUpdate=true;(spray.attributes.aSize as THREE.BufferAttribute).needsUpdate=true;
  },
  /** For checking: the water driving the field at its highest, the field's own, the surge up the face, its foam,
   * live spray and its highest drop (m), and the shore wave due next (s to its bore reaching the waterline, and
   * its size for the coast's average). */
  get stats(){let drive=-Infinity,pile=0,surge=0,whitest=0,live=0,sprayTop=0;
   for(let k=0;k<n;k++){drive=Math.max(drive,now[k]);pile=Math.max(pile,Math.abs(field.h[k]));surge=Math.max(surge,run[k]);whitest=Math.max(whitest,field.foam[k]);}
   for(let q=0;q<P;q++)if(pa[q]<pl[q]){live++;sprayTop=Math.max(sprayTop,pp[q*3+1]);}
   const due=waves.find(w=>w.tau<0);
   return {visible:root.visible,drive:+drive.toFixed(2),pile:+pile.toFixed(3),surge:+surge.toFixed(2),foam:+whitest.toFixed(2),spray:live,sprayTop:+sprayTop.toFixed(1),
    nextWave:due?+(-due.tau).toFixed(1):null,nextSize:due?+(due.size/o.meanSet).toFixed(2):null};},
  dispose(){sheet.dispose();foamMaterial.dispose();spray.dispose();sprayMaterial.dispose();sprite?.dispose();root.removeFromParent();},
 };
}
