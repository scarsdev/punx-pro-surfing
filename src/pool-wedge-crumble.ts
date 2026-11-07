import * as THREE from 'three';
import {sampleTravellingWaveAt,travellingWaveColumn,waveLifecycle,type WaveSettings} from './wave';
import {createWhitewater} from './whitewater';
import {poolCrossFrame,type PoolCrossFrame} from './wave-pool-wedge';

/**
 * The wave pool's wedge crumbling (wave-pool-wedge.ts): the cross wave breaks as a left coming back at the surfer, its
 * break running back along its crest to the crossing, and the white it throws goes the way it runs, toward him, tumbling
 * down its face onto the ridden wave's: fresh and high at the break front, a lower, thinning wash along the water it has
 * crumbled behind. Drawn with the whitewater's own lit foam and droplets (whitewater.ts), so it is the same water as the
 * curl's. Stateless: every particle is a function of the time, so a replay draws it again as it was.
 */
export const POOL_CRUMBLE={
 /** Particles, and the share of them that are droplets (the rest foam). */
 count:6500,droplets:.32,
 /** Metres out along its crest the white goes to at most (where the cross wave has died out by the ridden wave), how
  * far back from the break front it goes (m), and how many metres back from the front most of it is (the freshest, most
  * of the particles, thrown off where it is breaking now). */
 reach:17,span:4,fresh:2,
 /** Each particle's life (s): thrown off the crest's top forward, the way the cross wave runs, (m/s, relative to the
  * crest), up (m/s), falling at this share of gravity (aerated water hangs) and slowed hard by drag (1/s), so it pours
  * down the face right under the lip instead of flying off as a puff ahead of it (the user, Nov 7 2026); landed, it
  * slides on down the face (m/s). */
 life:[.8,1.8] as const,throw:[.8,2.8] as const,up:[.3,1.6] as const,gravity:.72,drag:1.3,slide:.9,
 /** Sizes against the cross wave's crest height: foam (it swells as it tumbles, by `grow`) and droplets. */
 foamSize:[.38,.9] as const,grow:1.5,dropSize:[.03,.07] as const,
 /** The water's surface is looked up at these stations along the white and these metres ahead of its crest line (behind
  * it too: on the ridden wave's sloping face the top of the two together stands a little behind the cross wave's own
  * crest line, and the white comes off that top). */
 stations:12,ahead:[-2.4,-1.2,0,1,2.2,3.6,5.2] as const,
};
const hash=(n:number)=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
/** The water's height at wave-local (x, z) at the clock `time` (the ridden wave with the cross wave on it): its column at
 * x, searched across for z on the side of the crest z is on. */
function surfaceY(x:number,z:number,crestZ:number,time:number,s:WaveSettings,state:ReturnType<typeof waveLifecycle>){
 const c=travellingWaveColumn(x,time,s,state),front=z>=crestZ;
 const u0=front?0:1,u1=front?.3:.7,n=16;
 let prev=sampleTravellingWaveAt(c,u0);
 for(let i=1;i<=n;i++){
  const p=sampleTravellingWaveAt(c,u0+(u1-u0)*i/n);
  if((prev[2]-z)*(p[2]-z)<=0){const t=Math.abs(prev[2]-p[2])<1e-6?0:(z-prev[2])/(p[2]-prev[2]);return prev[1]+(p[1]-prev[1])*t;}
  prev=p;
 }
 return prev[1];
}
export function createPoolWedgeCrumble(){
 const C=POOL_CRUMBLE,N=C.count,S=C.stations,A=C.ahead.length;
 const pool=createWhitewater({count:N,exterior:false}),points=pool.mesh,geometry=points.geometry,material=pool.material;
 const position=geometry.getAttribute('position') as THREE.BufferAttribute,size=geometry.getAttribute('foamSize') as THREE.BufferAttribute;
 const alpha=geometry.getAttribute('foamAlpha') as THREE.BufferAttribute,kind=geometry.getAttribute('foamKind') as THREE.BufferAttribute;
 const direction=geometry.getAttribute('foamDirection') as THREE.BufferAttribute;
 for(let i=0;i<N;i++)kind.setX(i,hash(i*7.13)<C.droplets?1:0);
 kind.needsUpdate=true;
 points.name='Wave pool wedge crumble';points.visible=false;
 // The surface looked up this frame: station s along the white, `ahead` a in front of the crest.
 const grid=new Float32Array(S*A),topD=new Float32Array(S),topY=new Float32Array(S);
 let last:PoolCrossFrame|undefined;
 return {
  points,material,
  /** Each frame: `time` the wave's clock (waveLifecycle), `pixelScale` the drawing buffer's height (px), and the
   * whitewater's own style (main.ts). */
  update(time:number,s:WaveSettings,pixelScale:number,mistStyle=0,enhanced=false){
   const state=waveLifecycle(time,s),f=s.pool?poolCrossFrame(s,state.peelTime,state.z):undefined;last=f;
   if(!f||f.fade<.3||f.broken>=C.reach-1){points.visible=false;return;}
   const from=f.broken,to=Math.min(C.reach,from+C.span),span=to-from,{k,kc}=f,nx=-k,nz=kc;
   for(let a=0;a<S;a++){
    const sig=from+span*a/(S-1),cx=f.x+kc*sig,cz=f.z+k*sig;
    let best=-Infinity,bestD=0;
    for(let b=0;b<A;b++){const d=C.ahead[b],y=surfaceY(cx+nx*d,cz+nz*d,f.z,time,s,state);grid[a*A+b]=y;if(d<=1.1&&y>best){best=y;bestD=d;}}
    topD[a]=bestD;topY[a]=best;
   }
   const station=(sig:number)=>Math.max(0,Math.min(S-1.001,(sig-from)/span*(S-1)));
   const top=(sig:number,arr:Float32Array)=>{const fa=station(sig),ia=Math.floor(fa),ta=fa-ia;return arr[ia]*(1-ta)+arr[ia+1]*ta;};
   const at=(sig:number,d:number)=>{
    const fa=Math.max(0,Math.min(S-1.001,(sig-from)/span*(S-1))),ia=Math.floor(fa),ta=fa-ia;
    let ib=0;while(ib<A-2&&d>C.ahead[ib+1])ib++;if(d<C.ahead[0])d=C.ahead[0];
    const tb=Math.max(0,Math.min(1,(d-C.ahead[ib])/(C.ahead[ib+1]-C.ahead[ib])));
    const g=(i:number,j:number)=>grid[i*A+j];
    return (g(ia,ib)*(1-tb)+g(ia,ib+1)*tb)*(1-ta)+(g(ia+1,ib)*(1-tb)+g(ia+1,ib+1)*tb)*ta;
   };
   const H=Math.max(.4,f.height),g=9.81*C.gravity,fade=Math.min(1,(f.fade-.3)/.4);
   for(let i=0;i<N;i++){
    const r1=hash(i+.5),r2=hash(i*2.71+5.3),r3=hash(i*3.17+9.7),r4=hash(i*4.43+13.1),r5=hash(i*5.89+17.9),r6=hash(i*6.31+21.7);
    // Where along the white it comes off: most of it at the fresh front, thinning back along the crumbled water.
    const back=r1<.75?r1/.75*C.fresh:C.fresh+(r1-.75)/.25*(span-C.fresh),sig=from+Math.max(0,Math.min(span,back));
    const drop=kind.getX(i)>.5,life=C.life[0]+(C.life[1]-C.life[0])*r2,age=((time/life+r3)%1)*life;
    // Fresh water goes high and far, the crumbled water behind it just tumbles.
    const energy=1-.65*Math.min(1,(sig-from)/Math.max(1,to-from)),v=(C.throw[0]+(C.throw[1]-C.throw[0])*r4)*energy*(drop?1.25:1);
    const up=(C.up[0]+(C.up[1]-C.up[0])*r5)*energy*(drop?1.4:1),fall=Math.exp(-C.drag*age);
    const lateral=(r6-.5)*1.4,d0=top(sig,topD)-.3*r3;
    let d=d0+v*(1-fall)/C.drag;
    const y0=top(sig,topY)+.08*H*energy;
    let y=y0+up*age-.5*g*age*age,surface=at(sig,d);const landed=y<surface+.06;
    if(landed){if(drop){alpha.setX(i,0);size.setX(i,0);continue;}d+=C.slide*age;surface=at(sig,d);y=surface+.06+.1*H*(1-Math.min(1,age/life));}
    const x=f.x+kc*sig+nx*d+kc*lateral,z=f.z+k*sig+nz*d+k*lateral;
    position.setXYZ(i,x,y,z);
    direction.setXYZ(i,nx*v*fall,landed?0:up-g*age,nz*v*fall);
    const fadeIn=Math.min(1,age/.08),fadeOut=1-Math.pow(age/life,drop?2.2:1.5);
    alpha.setX(i,fadeIn*fadeOut*fade*(drop?.9:.88)*(.55+.45*energy));
    size.setX(i,H*(drop?C.dropSize[0]+(C.dropSize[1]-C.dropSize[0])*r6:(C.foamSize[0]+(C.foamSize[1]-C.foamSize[0])*r6)*(1+(C.grow-1)*age/life))*(.6+.4*energy));
   }
   position.needsUpdate=size.needsUpdate=alpha.needsUpdate=direction.needsUpdate=true;
   material.uniforms.pixelScale.value=pixelScale;material.uniforms.foamTime.value=time;
   material.uniforms.mistStyle.value=mistStyle;material.uniforms.enhanced.value=enhanced?1:0;
   points.visible=true;
  },
  /** Dev readout: where the cross wave is now. */
  get frame(){const f=last;return f&&{x:+f.x.toFixed(1),z:+f.z.toFixed(1),fade:+f.fade.toFixed(2),dt:+f.dt.toFixed(2),height:+f.height.toFixed(2),broken:+f.broken.toFixed(1)};},
  dispose(){pool.dispose();},
 };
}
