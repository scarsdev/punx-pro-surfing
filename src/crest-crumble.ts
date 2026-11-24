import * as THREE from 'three';
import {breakDistance,localWaveSettings,naturalCrest,peelPosition,sampleTravellingWaveAt,smooth,travellingWaveColumn,waveLeft,waveLifecycle,type WaveSettings} from './wave';
import {upThePoint} from './break-profile';
import {createWhitewater} from './whitewater';
import {CALM,TEN_KNOTS,windDrift,type WindVector} from './wind';

/**
 * NATURAL CREST's crumbling lip (wave.ts naturalCrest, ?crest=natural; the user, Nov 15 2026: "the actual lip should
 * have variations of crumbling degrees moving out into no crumbling at all on the shoulder as on the shoulder the lip is
 * not about to break there"). Out on the shoulder the crest is clean. Nearer the curl its top starts to go: a few white
 * bits at first, then, just before the lip throws, white water tumbling off the top and pouring a little way down the
 * face. A hollow lip then pitches clean (the barrel's curtain is its own); a soft one crumbles on into the curl. Along
 * the line it comes in stretches, some crumbling hard, some barely, some not at all, different on every wave; an
 * onshore wind crumbles a crest more, an offshore holds it up (and feathers it instead: crest-spray.ts NATURAL_FEATHER).
 * Real moving whitewater, the whitewater's own fibrous foam and droplets (whitewater.ts, as the wave pool's wedge
 * crumble, pool-wedge-crumble.ts), never white painted on the lip (the user's rule: lip-streaks). How hard it crumbles
 * sets how much of it there is (how many of its particles show), how big they are and how far down the face they pour.
 * Stateless: every particle is a function of the time and its birth, so a replay draws it again as it was.
 * (Made stronger the same day, the user: "Make it stronger": more of it, further out, bigger, pouring further.)
 */
export const CREST_CRUMBLE={
 /** Particles, and the share of them that are droplets (the rest foam). */
 count:7000,droplets:.28,
 /** Metres ahead of the curl (breakDistance): none from `reach` out, all of it by `full`; at the curl (`at`, metres
  * either side) the broken wave's own whitewater takes over. */
 reach:80,full:18,at:[-3,1] as const,
 /** Where the lip throws (the column's curl, 0-1) a hollow wave (local hollow over `hollow`) pitches clean. */
 throw:[.12,.5] as const,hollow:[.25,.7] as const,
 /** The least a stretch crumbles where it crumbles at all (0-1), and the wind: `calm`, all in a 10 kn onshore (up to
  * `onshoreMost`), `offshore` of it in a 10 kn offshore. */
 floor:.25,calm:1,onshoreMost:1.3,offshore:.55,
 /** Where its particles are born: from `window[0]` to `window[1]` m along the line from the curl at their birth. */
 window:[-4,96] as const,
 /** Each particle's life (s); foam tumbling off the top and pouring down the face (`pour`: metres, at a 4.2 m wave and
  * full crumble), tossed up off the top a little (`up`, m/s, falling at `gravity` of g, aerated water hangs); droplets
  * thrown up and forward off it (m/s). */
 life:[.7,1.5] as const,pour:[.6,2.2] as const,up:[.25,1.1] as const,gravity:.7,dropUp:[1,2.8] as const,dropForward:[.3,1.5] as const,
 /** Sizes against the wave's height: foam (it swells as it tumbles, by `grow`) and droplets. */
 foamSize:[.06,.15] as const,grow:1.5,dropSize:[.005,.013] as const,
 /** The surface is looked up every `step` m along the line, its top found among `top` u's and the face below it at
  * `down` steps of `downStep` in u. */
 step:1,top:[2/7,2.5/7,3/7,3.5/7,4/7,4.5/7,5/7] as const,down:5,downStep:.3/7,
};
const hash=(n:number)=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
/** How much a wind crumbles a crest (CREST_CRUMBLE): `calm` in none, more onshore, less offshore. */
export function crumbleWind(wind:WindVector){
 const C=CREST_CRUMBLE,on=wind[1]/TEN_KNOTS;
 return on>=0?C.calm+(C.onshoreMost-C.calm)*Math.min(1,on):C.calm*Math.max(C.offshore/C.calm,1+(1-C.offshore/C.calm)*on);
}
/** 0-1: which stretches of the line crumble (CREST_CRUMBLE), 15-40 m long, fixed in the water, reshaping slowly,
 * different on every wave: some hard, some barely, some not at all. */
export function crumbleStretches(x:number,time:number,s:WaveSettings){
 const p=((s.profile?.seed??1)*.37+(s.waveVariant??0)*.618+1.3)*2.399963;
 const n=.5*Math.sin(x*.171-p+time*.04)+.3*Math.sin(x*.297+p*1.9-time*.07)+.2*Math.sin(x*.433-p*2.6+time*.09);
 return smooth(-.75,.45,n);
}
/** 0-1: how hard the crest crumbles at x, `curl` the column's throw (waveColumn) and `distance` m behind the curl
 * (ahead below 0); 0 when NATURAL CREST is off. */
export function crestCrumbleDegree(x:number,time:number,s:WaveSettings,wind:WindVector,distance:number,curl:number,breaking:number){
 const C=CREST_CRUMBLE;
 if(!naturalCrest(s)||distance<-C.reach||distance>C.at[1])return 0;
 // (Falling away steadily out along the shoulder, so it reads as less and less broken the further from the curl.)
 const along=Math.pow(smooth(-C.reach,-C.full,distance),1.5)*(1-smooth(C.at[0],C.at[1],distance));
 // (A hollow lip pitches clean once it throws; a soft one crumbles on.)
 const hollow=smooth(C.hollow[0],C.hollow[1],localWaveSettings(s,x).hollow),pitched=1-smooth(C.throw[0],C.throw[1],curl)*hollow;
 const stretch=crumbleStretches(x,time,s),patch=stretch>0?C.floor+(1-C.floor)*stretch:0;
 return Math.min(1,smooth(.55,.9,breaking)*along*pitched*patch*crumbleWind(wind)*upThePoint(s.profile?.id,x));
}

export function createCrestCrumble(){
 const C=CREST_CRUMBLE,N=C.count,T=C.top.length,K=C.down+1;
 const pool=createWhitewater({count:N,exterior:false}),points=pool.mesh,geometry=points.geometry,material=pool.material;
 const position=geometry.getAttribute('position') as THREE.BufferAttribute,size=geometry.getAttribute('foamSize') as THREE.BufferAttribute;
 const alpha=geometry.getAttribute('foamAlpha') as THREE.BufferAttribute,kind=geometry.getAttribute('foamKind') as THREE.BufferAttribute;
 const direction=geometry.getAttribute('foamDirection') as THREE.BufferAttribute,air=geometry.getAttribute('foamAir') as THREE.BufferAttribute;
 for(let i=0;i<N;i++)kind.setX(i,hash(i*7.13)<C.droplets?1:0);
 kind.needsUpdate=true;
 points.name='Crest crumble';points.visible=false;
 // Each frame, per station along the line: its x, how hard it crumbles, and the path from the crest's top down the face
 // (points and the metres along it).
 const S=Math.ceil((C.window[1]+26-C.window[0])/C.step)+1;
 const degree=new Float32Array(S),path=new Float32Array(S*K*3),run=new Float32Array(S*K);
 let x0=0;
 // Each particle's birth: its cycle and where along the line (a pure function of its birth time: recomputed alike after
 // a scrub).
 const born=new Int32Array(N).fill(-2147483648),bornX=new Float32Array(N);let key='';
 const hide=(i:number)=>{position.setXYZ(i,0,-1e9,0);alpha.setX(i,0);size.setX(i,0);};
 /** The point `m` metres down station j's path. */
 const down=(j:number,m:number,out:number[])=>{
  let k=0;while(k<K-2&&run[j*K+k+1]<m)k++;
  const a=run[j*K+k],b=run[j*K+k+1],t=b>a?Math.max(0,Math.min(1.5,(m-a)/(b-a))):0,o=(j*K+k)*3;
  out[0]=path[o]+(path[o+3]-path[o])*t;out[1]=path[o+1]+(path[o+4]-path[o+1])*t;out[2]=path[o+2]+(path[o+5]-path[o+2])*t;
 };
 const pa=[0,0,0],pb=[0,0,0],qa=[0,0,0],qb=[0,0,0];
 return {
  points,material,
  /** Each frame: `time` the wave's clock (waveLifecycle), `pixelScale` the drawing buffer's height (px), the wind
   * (visual), and the whitewater's own style (main.ts). */
  update(time:number,s:WaveSettings,pixelScale:number,wind:WindVector=CALM,mistStyle=0,enhanced=false){
   if(!naturalCrest(s)||time<0){points.visible=false;return;}
   // (A new wave or break places its particles afresh: their births are where its curl was.)
   const k=`${s.profile?.id}|${s.waveVariant}|${s.height}|${s.speed}|${s.waveSpeed}`;if(k!==key){born.fill(-2147483648);key=k;}
   const state=waveLifecycle(time,s),pocket=peelPosition(state.peelTime,s),H=Math.max(.5,s.height);
   x0=pocket+C.window[0]-2;let any=false;
   for(let j=0;j<S;j++){
    const x=x0+j*C.step,column=travellingWaveColumn(x,time,s,state),d=breakDistance(x,state.peelTime,s);
    degree[j]=crestCrumbleDegree(x,time,s,wind,d,column.column.curl,state.breaking)*waveLeft(column);
    if(degree[j]>0)any=true;
    // The crest's top (the highest of `top`), then down the face from it.
    let best=-Infinity,bu=C.top[0];
    for(let t=0;t<T;t++){const p=sampleTravellingWaveAt(column,C.top[t]);if(p[1]>best){best=p[1];bu=C.top[t];}}
    let len=0;
    for(let q=0;q<K;q++){
     const p=sampleTravellingWaveAt(column,bu-q*C.downStep),o=(j*K+q)*3;
     if(q>0)len+=Math.hypot(p[0]-path[o-3],p[1]-path[o-2],p[2]-path[o-1]);
     path[o]=p[0];path[o+1]=p[1];path[o+2]=p[2];run[j*K+q]=len;
    }
   }
   if(!any){points.visible=false;return;}
   const g=9.81*C.gravity;
   for(let i=0;i<N;i++){
    const r1=hash(i+.5),r2=hash(i*2.71+5.3),r3=hash(i*3.17+9.7),r4=hash(i*4.43+13.1),r5=hash(i*5.89+17.9),r6=hash(i*6.31+21.7),r7=hash(i*8.09+3.3);
    const drop=kind.getX(i)>.5,life=C.life[0]+(C.life[1]-C.life[0])*r2,clock=time/life+r3,cycle=Math.floor(clock),age=(clock-cycle)*life;
    if(born[i]!==cycle){born[i]=cycle;const birth=time-age;bornX[i]=peelPosition(waveLifecycle(birth,s).peelTime,s)+C.window[0]+(C.window[1]-C.window[0])*hash(i*1.37+cycle*.618);}
    const f=(bornX[i]-x0)/C.step,j=Math.floor(f);
    if(j<0||j>=S-1){hide(i);continue;}
    const t=f-j,deg=degree[j]+(degree[j+1]-degree[j])*t;
    // How hard it crumbles here sets how many of its particles show (a few white tufts on the top, or a band of white);
    // each is still a tuft you can see (a light crumble's tiny bits were a few pixels from the broadcast camera).
    const shown=smooth(r1*.9+.04,r1*.9+.16,deg);
    if(shown<=0){hide(i);continue;}
    // Poured down the face from the top, fast at first, slowing (a 4.2 m wave's metres, scaled to this one): only a hard
    // crumble, by the curl, pours far; a lighter one further out stays a white fringe on the top (poured down the face it
    // read as puffs stuck on it, or as much broken as by the curl).
    const reach=(C.pour[0]+(C.pour[1]-C.pour[0])*r4)*deg*deg*Math.sqrt(H/4.2),slide=reach*(1-Math.exp(-2.2*age));
    down(j,slide,pa);down(j+1,slide,pb);
    const px=pa[0]+(pb[0]-pa[0])*t,py=pa[1]+(pb[1]-pa[1])*t,pz=pa[2]+(pb[2]-pa[2])*t;
    down(j,slide+.15,qa);down(j+1,slide+.15,qb);
    const vx=(qa[0]+(qb[0]-qa[0])*t-px),vy=(qa[1]+(qb[1]-qa[1])*t-py),vz=(qa[2]+(qb[2]-qa[2])*t-pz);
    const along=(r7-.5)*.8;
    let x=px+along,y=py,z=pz,dy:number,dz:number;
    if(drop){
     // Thrown up and forward off the top; gone once it falls back below where it left.
     const up=(C.dropUp[0]+(C.dropUp[1]-C.dropUp[0])*r5)*(.5+.5*deg),fwd=(C.dropForward[0]+(C.dropForward[1]-C.dropForward[0])*r6)*(.5+.5*deg);
     const rise=up*age-4.9*age*age;if(rise<-.05&&age>.1){hide(i);continue;}
     y=path[(j*K)*3+1]+(path[((j+1)*K)*3+1]-path[(j*K)*3+1])*t+rise+.05;z=pz+fwd*age;dy=up-9.81*age;dz=fwd;
     const drift=windDrift(age,.6);x+=wind[0]*drift;z+=wind[1]*drift;
    }else{
     // Tossed a little off the top as it tumbles, hanging (aerated), then riding down the face on it.
     const up=(C.up[0]+(C.up[1]-C.up[0])*r5)*deg,lift=Math.max(0,up*age-.5*g*age*age);
     y+=lift+.02*H;z+=.25*lift;
     // (Streaming down the face where it pours, along the lip where it only fringes the top: a white line, not puffs.)
     const pour=smooth(.2,.7,deg);dy=(vy/.15+up-g*age)*pour;dz=vz/.15*pour;
    }
    position.setXYZ(i,x,y,z);
    direction.setXYZ(i,drop?0:vx/.15*smooth(.2,.7,deg)+(1-smooth(.2,.7,deg))*(r7<.5?-1:1),dy,dz);
    air.setX(i,drop?1:0);
    const fadeIn=Math.min(1,age/.1),fadeOut=1-Math.pow(age/life,drop?2.2:1.6);
    alpha.setX(i,shown*fadeIn*fadeOut*(drop?.85:.82));
    size.setX(i,H*(drop?C.dropSize[0]+(C.dropSize[1]-C.dropSize[0])*r6:(C.foamSize[0]+(C.foamSize[1]-C.foamSize[0])*r6)*(1+(C.grow-1)*age/life)*(.7+.5*deg)));
   }
   position.needsUpdate=size.needsUpdate=alpha.needsUpdate=direction.needsUpdate=air.needsUpdate=true;
   material.uniforms.pixelScale.value=pixelScale;material.uniforms.foamTime.value=time;
   material.uniforms.mistStyle.value=mistStyle;material.uniforms.enhanced.value=enhanced?1:0;
   points.visible=true;
  },
  dispose(){pool.dispose();},
 };
}
