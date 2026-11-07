import type {WaveSettings} from './wave';

/**
 * The wave pool's wedge (the user, Nov 7 2026, with PerfectSwell's Riyue Bay pool: "that wedge that comes toward the
 * surfer at like a 45 degree angle", "a crumbling wedge of water that becomes a launch pad", "breaking as a left wedge
 * coming back at the surfers incoming path", "the rise in the wave height at the cross wedge should only be due to the
 * cross/angled wave"). A pool's wave breaks the same way every time, so on every wave, at the same place down the pool,
 * a cross wave sent in at 45° to the ridden one runs in from down the line ahead of it, its face turned toward the
 * surfer, and adds to the ridden wave's water where it goes (two waves crossing: their heights add). The ridden wave
 * keeps its own shape; the cross wave is a low swell on it, by it only (in the pool's flat water either side it has
 * died out). Where its crest crosses the ridden wave's the two stack into the wedge, a peak higher than the wall; the
 * trough running in ahead of it takes the wall down on the surfer's side first (a speed ramp down), then its crest
 * stands the wall up (the launch ramp), then it is the wave again. Where the two cross slides up the line toward the
 * surfer at about 0.4 of the waves' speed (both run in at the same speed, 45° apart) while the curl runs down the line
 * at him. The cross wave breaks as a left coming back at him: its break starts out along its crest, down the face, and
 * runs back along it to the crossing, crumbling, its white thrown toward him down its face (pool-wedge-crumble.ts),
 * and the peak itself crumbles as he gets there. Hit the peak's face and it launches you higher than anything else in
 * the pool. Behind him, as the crossing runs into the curl, the two lips clap and the water shoots straight up
 * (pool-clap-spray.ts).
 *
 * The pool's wave is the lab's own (no break profile): it peels at a steady pace from x = 4 (wave.ts peelPosition), and
 * wave-pool-stage.ts lays the pool along the pocket's track, its top end wall where the wave comes off it WAVE_POOL_LEAD
 * s before the peel starts. Nothing here samples the wave (wave.ts adds poolCrossSwellAt), so it stands alone.
 */
/** Seconds before the peel starts at which the wave comes off the top end wall (wave-pool-stage.ts lays the pool out by it). */
export const WAVE_POOL_LEAD=13;
/** Where the lab wave's peel starts (wave.ts peelPosition without a break: x = 4 + speed x peel time). */
const PEEL_ORIGIN=4;
const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const clamp01=(v:number)=>Math.max(0,Math.min(1,v));
/** The crest x (wave-local m) of the pocket when it is `metres` down the pool from its top end wall, for the wave's peel
 * `speed` and its travel toward shore `swell` (m/s). The pocket runs along the pool at their hypotenuse; at the start of
 * the peel (waveLifecycle: peel time = time - 40 / swell - 29 / speed, the surfer's entry at most 45 s in) it is the
 * top end's 4 m plus the shoreward run of the LEAD seconds before, down the pool. */
export function wavePoolCrestX(metres:number,speed:number,swell:number){
 const run=Math.hypot(speed,swell),start=40/swell+29/speed,entry=Math.min(45,start);
 return PEEL_ORIGIN+speed*((metres-4-WAVE_POOL_LEAD*swell*swell/run)/run+entry-start);
}
/** The reverse: metres down the pool from the top end wall where the pocket is at crest x. */
export function wavePoolMetres(x:number,speed:number,swell:number){
 const run=Math.hypot(speed,swell),start=40/swell+29/speed,entry=Math.min(45,start);
 return 4+WAVE_POOL_LEAD*swell*swell/run+run*((x-PEEL_ORIGIN)/speed-entry+start);
}
export const POOL_WEDGE={
 /** Metres down the pool from the top end wall to where each wedge's crossing runs into the curl: one every 75 m (the
  * user, Nov 7 2026: "a wedge every 75m as they really make the wavepool feel like a wavepool"), about every 9 s at the
  * riding pace. The first 165 m down, some 10 s after the peel starts (73 m down), room to get going; the last 615 m
  * down, room to come down off it before the ride ends 24 m short of the far end wall (wave-pool-stage.ts). At 75 m the
  * next comes in before the last has gone into the ridden wave: two can be in at once (poolWedgeCrossings). */
 at:Array.from({length:7},(_,i)=>165+75*i) as readonly number[],
 /** Each wedge's size against the usual (x its height and width, and its launch's boost), rolled per wedge and per wave
  * (the session's seed and wave number): from 20% smaller to 20% larger (the user: "slight variances of the wedge being
  * up to 20% smaller and same size and up to 20% larger"). */
 size:[.8,1.2] as const,
 /** The cross wave's angle to the ridden wave (rad). */
 angle:Math.PI/4,
 /** The cross wave: its crest's height against the ridden wave's; its width across its crest (m: at least the first,
  * else the second a metre of the ridden wave's height), its back that much longer and its face that much shorter: an
  * energetic crest standing up steep at the surfer, not a soft mound (the user, Nov 7 2026: "a little puff of soft
  * whitewater with no energetic wave crest behind the puff"); the trough running in ahead of it: how deep against its
  * crest, how far ahead and how wide (both x the width). Smooth, no corners (break-pacing.ts NATURAL). Where it is
  * breaking its top pitches forward, the way it runs, by `pitch` of its height: the lip it throws its white off. */
 share:.45,width:[4.5,1.15] as const,back:1.25,face:.55,trough:{depth:.6,at:1.9,width:1.25},pitch:.45,
 /** Metres in front of the ridden wave's crest (shoreward) and behind it that it is there to (full, gone by): by the
  * ridden wave only, not across the flat pool (the wave's water ends there: wave-surface-distance.ts feathers it into
  * the sea). */
 front:[5,13] as const,behind:[3,11] as const,
 /** Seconds before the clap it rises (from, fully by), and after the clap it has gone into the ridden wave (from, gone
  * by). */
 appear:[10,6.5] as const,merge:[.2,1.4] as const,
 /** Its break, a left coming back at the surfer: its front, metres out along its crest from the crossing (down the face,
  * shoreward), runs back along it at a steady pace, from `from` m out `start` s before the clap to `to` m (just onto
  * the ridden wave's crest: the peak itself crumbling) by `reach` s before it. (It starts just under the peak's top:
  * starting further out along it, down the face or out over the flat pool, its first white showed there as a puff
  * apart from the peak. The left coming back at the surfer is the peak itself, sliding up the line at him.) Its crumbled water behind the front stands
  * lower, by `spent` of its height over `spentOver` m: it has thrown its water forward as white. */
 crumble:{start:-3.6,reach:-2.2,from:2.5,to:-1,spent:.35,spentOver:8},
 /** The ramp, on the ridden wave's face where they cross: metres either side of the crossing along the line it launches
  * an air off (up-line, down-line), how much harder off a usual-sized wedge (x the lift, a backwash ramp's 1.4: about
  * twice a lip air's height; its boost goes with the wedge's size), and metres ahead of the curl that air comes down
  * (its long flight would land on the curl's lip otherwise). */
 ramp:[5,6] as const,launch:1.4,landAhead:20,
};
const isPool=(s:WaveSettings)=>!!s.pool&&!s.profile&&!s.secret;
const hash=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
/** Each wedge's size on this wave (POOL_WEDGE.size), wedge `i` of it. */
export function poolWedgeSize(s:WaveSettings,i:number){
 const P=POOL_WEDGE,seed=(s.conditions?.seed??0)%9973,wave=(s.conditions?.waveIndex??0)%9973;
 return P.size[0]+(P.size[1]-P.size[0])*hash(i*7.31+seed*.137+wave*3.17);
}
export interface PoolWedgeClap {x:number;peelTime:number;size:number;index:number}
/** Each wedge's clap: where its crossing runs into the curl (crest x), the ridden wave's peel time then, and its size. */
export function poolWedgeClaps(s:WaveSettings):PoolWedgeClap[]{
 return POOL_WEDGE.at.map((at,index)=>{const x=wavePoolCrestX(at,s.speed,s.waveSpeed/3.6);return {x,peelTime:(x-PEEL_ORIGIN)/s.speed,size:poolWedgeSize(s,index),index};});
}
/** The ridden wave's clock at a peel time (wave.ts waveLifecycle: peel time = time - 40 / swell - 29 / speed). */
export const poolWaveClock=(s:WaveSettings,peelTime:number)=>peelTime+40/(s.waveSpeed/3.6)+29/s.speed;
export interface PoolWedgeCrossing {clap:PoolWedgeClap;fade:number;dt:number;x:number}
const NONE:readonly PoolWedgeCrossing[]=[];
/** The wedges in at the ridden wave's peel time `peelTime` (none, one, or two as one comes in before the last has
 * gone): each one's clap, how far up and gone it is (0-1), seconds from its clap, and where it crosses the ridden wave
 * now (crest x). The crossing slides up the line at c (cos A - 1) / sin A. */
export function poolWedgeCrossings(s:WaveSettings,peelTime:number):readonly PoolWedgeCrossing[]{
 if(!isPool(s))return NONE;
 const P=POOL_WEDGE,c=s.waveSpeed/3.6,slide=c*(Math.cos(P.angle)-1)/Math.sin(P.angle);let list:PoolWedgeCrossing[]|undefined;
 for(const clap of poolWedgeClaps(s)){
  const dt=peelTime-clap.peelTime;if(dt<=-P.appear[0]||dt>=P.merge[1])continue;
  const fade=smooth(-P.appear[0],-P.appear[1],dt)*(1-smooth(P.merge[0],P.merge[1],dt));
  if(fade>0)(list??=[]).push({clap,fade,dt,x:clap.x+slide*dt});
 }
 return list??NONE;
}
/** Wedge `index` (POOL_WEDGE.at) in at peel time `peelTime`, undefined when it is not. */
export function poolWedgeCrossing(s:WaveSettings,peelTime:number,index:number){return poolWedgeCrossings(s,peelTime).find(w=>w.clap.index===index);}
/** Where its break front has come back to along its crest at `dt` s from the clap (m out from the crossing). */
export function poolCrossBreak(dt:number){
 const C=POOL_WEDGE.crumble;return C.from+(C.to-C.from)*clamp01((dt-C.start)/(C.reach-C.start));
}
/** The cross wave in at a moment, in the ridden wave's frame: the crossing (crest x, and `z` the ridden wave's crest
 * there: its travelling packet's z), how far up it is, seconds from the clap, its angle's sine and cosine (k, kc), its
 * crest's height (m, faded in) and half-width, and its break front (m out along its crest). A point (x, z) is `xi` = -k
 * (x - x0) + kc (z - z0) ahead of its crest (the way it runs: up the line and shoreward) and `sigma` = kc (x - x0) + k
 * (z - z0) out along it (down the line and shoreward) from the crossing. */
export interface PoolCrossFrame {x:number;z:number;fade:number;dt:number;k:number;kc:number;height:number;width:number;broken:number;size:number}
/** The cross waves in at peel time `peelTime` (undefined when none is), the ridden wave's crest at `crestZ`. Its size
 * makes a wedge taller and wider alike: the same shape, no steeper. */
export function poolCrossFrames(s:WaveSettings,peelTime:number,crestZ:number):PoolCrossFrame[]|undefined{
 const list=poolWedgeCrossings(s,peelTime);if(!list.length)return undefined;
 const P=POOL_WEDGE,k=Math.sin(P.angle),kc=Math.cos(P.angle),W=Math.max(P.width[0],P.width[1]*s.height);
 return list.map(w=>({x:w.x,z:crestZ,fade:w.fade,dt:w.dt,k,kc,height:s.height*P.share*w.clap.size*w.fade,width:W*w.clap.size,broken:poolCrossBreak(w.dt),size:w.clap.size}));
}
const bump=(t:number)=>Math.abs(t)>=1?0:.5+.5*Math.cos(Math.PI*t);
/** How much of the cross wave is there at `dz` m in front of (+) or behind (-) the ridden wave's crest (0-1). */
export const poolCrossBand=(dz:number)=>crossBand(dz);
const crossBand=(dz:number)=>dz>=0?1-smooth(POOL_WEDGE.front[0],POOL_WEDGE.front[1],dz):1-smooth(POOL_WEDGE.behind[0],POOL_WEDGE.behind[1],-dz);
/** How much it is pitching at `age` m back along its crest from its break front (0-1): where it is breaking now. */
const pitching=(age:number)=>smooth(-2.5,0,age)*(1-smooth(1.5,5,age));
/** The cross wave's water at wave-local (x, z): the height it adds (m: its crest up, the trough ahead of it down) and how
 * far its pitching top moves forward the way it runs (m, along (-k, kc)), into `out`. */
export function poolCrossDisplace(f:PoolCrossFrame,x:number,z:number,out:{y:number;lean:number}){
 out.y=0;out.lean=0;
 const dz=z-f.z,band=crossBand(dz);if(band<=0)return out;
 const P=POOL_WEDGE,T=P.trough,W=f.width,ox=x-f.x,xi=-f.k*ox+f.kc*dz;
 if(xi<-P.back*W||xi>(T.at+T.width)*W)return out;
 const sigma=f.kc*ox+f.k*dz,age=sigma-f.broken,spent=1-P.crumble.spent*smooth(0,P.crumble.spentOver,age);
 const crest=bump(xi/(xi<0?P.back*W:P.face*W)),h=f.height*band*spent;
 out.y=h*(crest-T.depth*bump((xi-T.at*W)/(T.width*W)));
 out.lean=P.pitch*h*crest*crest*pitching(age);
 return out;
}
const scratch={y:0,lean:0};
/** All the cross waves in on the water at (x, z), summed (two crossing waves' heights add): into `out`. (All run in at
 * the same angle, so their leans are along the same way.) */
export function poolCrossDisplaceAll(list:readonly PoolCrossFrame[],x:number,z:number,out:{y:number;lean:number}){
 let y=0,lean=0;for(const f of list){poolCrossDisplace(f,x,z,scratch);y+=scratch.y;lean+=scratch.lean;}
 out.y=y;out.lean=lean;return out;
}
/** The height the cross wave adds to the water at wave-local (x, z). */
export function poolCrossSwellAt(f:PoolCrossFrame,x:number,z:number){return poolCrossDisplace(f,x,z,scratch).y;}
/** The white of its break on the water at (x, z) (0-1): a thin line along its crumbling top, from where it is breaking
 * now back a few metres along it, ragged, blue again behind (the reference's far side of the peak is turquoise). Only
 * its top: the white it throws down its face toward the surfer is the billows' (pool-wedge-crumble.ts). On the water the
 * shader turns any patch of foam into solid white with smooth edges, so a patch down the face read as a painted blob
 * apart from the crest (the user, Nov 7 2026: "a little puff of soft whitewater ... misaligned"). */
export function poolCrossFoamAt(f:PoolCrossFrame,x:number,z:number){
 if(f.fade<.3)return 0;
 const dz=z-f.z,band=crossBand(dz);if(band<=0)return 0;
 const W=f.width,ox=x-f.x,xi=-f.k*ox+f.kc*dz;if(xi<-.6*W||xi>.5*W)return 0;
 const sigma=f.kc*ox+f.k*dz,age=sigma-f.broken;if(age<-2)return 0;
 const crest=Math.exp(-(((xi+.04*W)/(.17*W))**2))*smooth(-1.5,.5,age)*(1-smooth(2,6,age));
 const rag=.75+.25*Math.sin(sigma*1.3+xi*.9)*Math.sin(sigma*.47-xi*.31-f.dt*1.7);
 // (Only once its break has started: before, it stands up unbroken.)
 const started=smooth(POOL_WEDGE.crumble.start-.3,POOL_WEDGE.crumble.start+.3,f.dt);
 return .6*crest*band*rag*started*smooth(.3,.7,f.fade);
}
/** All the cross waves' white on the water at (x, z): the most of any. */
export function poolCrossFoam(list:readonly PoolCrossFrame[],x:number,z:number){let w=0;for(const f of list)w=Math.max(w,poolCrossFoamAt(f,x,z));return w;}
/** The ramp a rider at crest x meets on the ridden wave's face at its peel time `peelTime`: its launch (a bigger wedge's
 * harder) and landing when it is there, undefined elsewhere. */
export function poolWedgeRamp(x:number,peelTime:number,s:WaveSettings){
 const P=POOL_WEDGE;
 for(const w of poolWedgeCrossings(s,peelTime)){
  if(w.fade<.6||x<w.x-P.ramp[0]||x>w.x+P.ramp[1])continue;
  return {launch:1+(P.launch-1)*w.clap.size,landAhead:P.landAhead,crossing:w.x,size:w.clap.size};
 }
 return undefined;
}
