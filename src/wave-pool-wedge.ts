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
 /** The cross wave's angle to the ridden wave (rad), the usual. */
 angle:Math.PI/4,
 /** Each wedge's own character, rolled with its size per wedge and per wave (the user, Nov 9 2026: "not every wavepool
  * wedge is identical so some are warped and weirder than others, some smaller some larger, some crazier"). Its
  * wildness (0-1: the roll raised to `wildBias`, so most are mild, near the usual, and a few wild) sets how far the rest
  * stray from the usual:
  * - `angle`: rad either side of the usual angle, mild to wild (it changes how fast the crossing slides up the line).
  * - `face`: its face shortened by up to this share when wild (steeper at the surfer); `back`: its back x this range.
  * - `width`: its width x this range; `trough`: its trough's depth x this range (a deeper or shallower drop first).
  * - `warp`: its crest bent sideways, wavering along it (m a metre of its width, mild to wild), over this length (m)
  *   along it; none at the crossing itself, so the peak stays where it crosses.
  * - `lumps`: its crest's height rippling along it (share, mild to wild), over this length (m); none at the crossing.
  * - `twin`: a wild one (past `from`) may stack a second, smaller crest right behind it (its `chance`, at this share of
  *   its height): a double wedge, two peaks to hit.
  * - `pitch`, `throw`: how hard its top pitches (x the usual, mild to wild: no further, or its top folds through
  *   itself) and how hard it throws its white.
  * - `launch`: a wild one launches this much harder still (x the size's boost).
  * - `delay`: its break comes this many seconds earlier or later (mild to wild): some crumble well before the surfer
  *   gets there, some stand glassy till he is nearly on them.
  * Smooth all of it, no corners: bends and lumps are sines, the twin the same shape as the crest. */
 character:{wildBias:1.7,angle:[.06,.2] as const,face:.4,back:[.85,1.35] as const,width:[.88,1.15] as const,trough:[.65,1.35] as const,
  warp:[.08,.95] as const,warpLength:[12,26] as const,lumps:[.04,.36] as const,lumpLength:[5,12] as const,
  twin:{from:.5,chance:.6,share:[.55,.9] as const},pitch:[.75,1.3] as const,throw:[.85,1.9] as const,launch:.2,delay:[.15,1.3] as const},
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
const lerp=(r:readonly [number,number],t:number)=>r[0]+(r[1]-r[0])*t;
/** A wedge's character on a wave (POOL_WEDGE.character): its size and wildness, angle (rad), face and back (x its
 * width), width (x the usual), trough depth (x the crest's height), crest warp (m, and its wavenumber and phase along
 * the crest), lumps (share, wavenumber, phase), twin (share of its height, 0 for none), pitch (of its height) and throw
 * (x the usual), and its launch (x the lift). */
export interface PoolWedgeCharacter {size:number;wild:number;angle:number;face:number;back:number;width:number;trough:number;
 warp:number;warpK:number;warpPhase:number;lumps:number;lumpK:number;lumpPhase:number;twin:number;pitch:number;throw:number;launch:number;delay:number}
/** Wedge `i`'s character on this wave: rolled from the session's seed and wave number, so a replay is the same. */
export function poolWedgeCharacter(s:WaveSettings,i:number):PoolWedgeCharacter{
 const P=POOL_WEDGE,C=P.character,seed=(s.conditions?.seed??0)%9973,wave=(s.conditions?.waveIndex??0)%9973,base=i*7.31+seed*.137+wave*3.17;
 const r=(j:number)=>j===0?hash(base):hash(base+j*17.13),sign=(j:number)=>r(j)*2-1;
 const size=lerp(P.size,r(0)),wild=Math.pow(r(1),C.wildBias);
 const twin=wild>C.twin.from&&r(13)<C.twin.chance?lerp(C.twin.share,r(14)):0;
 return {size,wild,angle:P.angle+sign(2)*lerp(C.angle,wild),face:P.face*(1-C.face*wild*r(3)),back:P.back*lerp(C.back,r(4)),
  width:lerp(C.width,r(5)),trough:P.trough.depth*lerp(C.trough,r(6)),
  warp:(r(7)<.5?-1:1)*lerp(C.warp,wild)*(.65+.35*r(15)),warpK:2*Math.PI/lerp(C.warpLength,r(8)),warpPhase:r(9)*2*Math.PI,
  lumps:lerp(C.lumps,wild)*r(10),lumpK:2*Math.PI/lerp(C.lumpLength,r(11)),lumpPhase:r(12)*2*Math.PI,
  twin,pitch:P.pitch*lerp(C.pitch,wild),throw:lerp(C.throw,wild),launch:1+C.launch*wild,delay:sign(16)*lerp(C.delay,wild)};
}
/** Each wedge's size on this wave (POOL_WEDGE.size), wedge `i` of it. */
export function poolWedgeSize(s:WaveSettings,i:number){return poolWedgeCharacter(s,i).size;}
export interface PoolWedgeClap {x:number;peelTime:number;size:number;index:number;character:PoolWedgeCharacter}
/** Each wedge's clap: where its crossing runs into the curl (crest x), the ridden wave's peel time then, and its
 * character (its size among it). */
export function poolWedgeClaps(s:WaveSettings):PoolWedgeClap[]{
 return POOL_WEDGE.at.map((at,index)=>{const x=wavePoolCrestX(at,s.speed,s.waveSpeed/3.6),character=poolWedgeCharacter(s,index);return {x,peelTime:(x-PEEL_ORIGIN)/s.speed,size:character.size,index,character};});
}
/** The ridden wave's clock at a peel time (wave.ts waveLifecycle: peel time = time - 40 / swell - 29 / speed). */
export const poolWaveClock=(s:WaveSettings,peelTime:number)=>peelTime+40/(s.waveSpeed/3.6)+29/s.speed;
export interface PoolWedgeCrossing {clap:PoolWedgeClap;fade:number;dt:number;x:number}
const NONE:readonly PoolWedgeCrossing[]=[];
/** The wedges in at the ridden wave's peel time `peelTime` (none, one, or two as one comes in before the last has
 * gone): each one's clap, how far up and gone it is (0-1), seconds from its clap, and where it crosses the ridden wave
 * now (crest x). The crossing slides up the line at c (cos A - 1) / sin A, A its own angle. */
export function poolWedgeCrossings(s:WaveSettings,peelTime:number):readonly PoolWedgeCrossing[]{
 if(!isPool(s))return NONE;
 const P=POOL_WEDGE,c=s.waveSpeed/3.6;let list:PoolWedgeCrossing[]|undefined;
 for(const clap of poolWedgeClaps(s)){
  const dt=peelTime-clap.peelTime;if(dt<=-P.appear[0]||dt>=P.merge[1])continue;
  const fade=smooth(-P.appear[0],-P.appear[1],dt)*(1-smooth(P.merge[0],P.merge[1],dt)),A=clap.character.angle;
  if(fade>0)(list??=[]).push({clap,fade,dt,x:clap.x+c*(Math.cos(A)-1)/Math.sin(A)*dt});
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
export interface PoolCrossFrame {x:number;z:number;fade:number;dt:number;k:number;kc:number;height:number;width:number;broken:number;size:number;
 /** Its character (poolWedgeCharacter), its warp in metres. */
 face:number;back:number;trough:number;warp:number;warpK:number;warpPhase:number;lumps:number;lumpK:number;lumpPhase:number;twin:number;pitch:number;throw:number;wild:number;index:number;
 /** Seconds its break comes late (+) or early (-) against the usual. */
 delay:number}
/** The cross waves in at peel time `peelTime` (undefined when none is), the ridden wave's crest at `crestZ`. Its size
 * makes a wedge taller and wider alike: the same shape, no steeper; its character bends, lumps and steepens it. */
export function poolCrossFrames(s:WaveSettings,peelTime:number,crestZ:number):PoolCrossFrame[]|undefined{
 const list=poolWedgeCrossings(s,peelTime);if(!list.length)return undefined;
 const P=POOL_WEDGE,W=Math.max(P.width[0],P.width[1]*s.height);
 return list.map(w=>{const h=w.clap.character,width=W*h.size*h.width;
  return {x:w.x,z:crestZ,fade:w.fade,dt:w.dt,k:Math.sin(h.angle),kc:Math.cos(h.angle),height:s.height*P.share*h.size*w.fade,width,broken:poolCrossBreak(w.dt-h.delay),size:h.size,
   face:h.face,back:h.back,trough:h.trough,warp:h.warp*width,warpK:h.warpK,warpPhase:h.warpPhase,lumps:h.lumps,lumpK:h.lumpK,lumpPhase:h.lumpPhase,twin:h.twin,pitch:h.pitch,throw:h.throw,wild:h.wild,index:w.clap.index,delay:h.delay};});
}
/** How far its crest is bent sideways (m, the way it runs) at `sigma` m out along it: none at the crossing. */
export const poolCrossCrestOffset=(f:PoolCrossFrame,sigma:number)=>f.warp*(Math.sin(sigma*f.warpK+f.warpPhase)-Math.sin(f.warpPhase));
/** A twin's crest, metres behind its own (x its width): just clear of its back. */
const twinGap=(f:PoolCrossFrame)=>(f.back+f.face)*1.05;
const bump=(t:number)=>Math.abs(t)>=1?0:.5+.5*Math.cos(Math.PI*t);
/** How much of the cross wave is there at `dz` m in front of (+) or behind (-) the ridden wave's crest (0-1). */
export const poolCrossBand=(dz:number)=>crossBand(dz);
const crossBand=(dz:number)=>dz>=0?1-smooth(POOL_WEDGE.front[0],POOL_WEDGE.front[1],dz):1-smooth(POOL_WEDGE.behind[0],POOL_WEDGE.behind[1],-dz);
/** How much it is pitching at `age` m back along its crest from its break front (0-1): where it is breaking now. */
const pitching=(age:number)=>smooth(-2.5,0,age)*(1-smooth(1.5,5,age));
/** The cross wave's water at wave-local (x, z): the height it adds (m: its crest up, the trough ahead of it down; a
 * twin's crest behind it) and how far its pitching top moves (m, x and z: forward the way it runs), into `out`. */
export interface PoolCrossDisplacement {y:number;lx:number;lz:number}
export function poolCrossDisplace(f:PoolCrossFrame,x:number,z:number,out:PoolCrossDisplacement){
 out.y=0;out.lx=0;out.lz=0;
 const dz=z-f.z,band=crossBand(dz);if(band<=0)return out;
 const P=POOL_WEDGE,T=P.trough,W=f.width,ox=x-f.x,sigma=f.kc*ox+f.k*dz,xi=-f.k*ox+f.kc*dz-poolCrossCrestOffset(f,sigma);
 const gap=f.twin>0?twinGap(f):0;
 if(xi<-(f.back+gap)*W||xi>(T.at+T.width)*W)return out;
 const age=sigma-f.broken,spent=1-P.crumble.spent*smooth(0,P.crumble.spentOver,age);
 const lumps=1+f.lumps*.5*(Math.sin(sigma*f.lumpK+f.lumpPhase)-Math.sin(f.lumpPhase));
 const profile=(t:number)=>bump(t/(t<0?f.back*W:f.face*W)),crest=profile(xi),h=f.height*band*spent*lumps;
 out.y=h*(crest+(f.twin>0?f.twin*profile(xi+gap*W):0)-f.trough*bump((xi-T.at*W)/(T.width*W)));
 const lean=f.pitch*h*crest*crest*pitching(age);out.lx=-f.k*lean;out.lz=f.kc*lean;
 return out;
}
const scratch:PoolCrossDisplacement={y:0,lx:0,lz:0};
/** All the cross waves in on the water at (x, z), summed (two crossing waves' heights add): into `out`. */
export function poolCrossDisplaceAll(list:readonly PoolCrossFrame[],x:number,z:number,out:PoolCrossDisplacement){
 let y=0,lx=0,lz=0;for(const f of list){poolCrossDisplace(f,x,z,scratch);y+=scratch.y;lx+=scratch.lx;lz+=scratch.lz;}
 out.y=y;out.lx=lx;out.lz=lz;return out;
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
 const W=f.width,ox=x-f.x,sigma=f.kc*ox+f.k*dz,xi=-f.k*ox+f.kc*dz-poolCrossCrestOffset(f,sigma),gap=f.twin>0?twinGap(f)*W:0;
 if(xi<-.6*W-gap||xi>.5*W)return 0;
 const age=sigma-f.broken;if(age<-2)return 0;
 const line=(t:number)=>Math.exp(-(((t+.04*W)/(.17*W))**2));
 const crest=Math.max(line(xi),f.twin>0?.6*line(xi+gap):0)*smooth(-1.5,.5,age)*(1-smooth(2,6,age));
 const rag=.75+.25*Math.sin(sigma*1.3+xi*.9)*Math.sin(sigma*.47-xi*.31-f.dt*1.7);
 // (Only once its break has started: before, it stands up unbroken.)
 const started=smooth(POOL_WEDGE.crumble.start-.3,POOL_WEDGE.crumble.start+.3,f.dt-f.delay);
 return .6*crest*band*rag*started*smooth(.3,.7,f.fade);
}
/** All the cross waves' white on the water at (x, z): the most of any. */
export function poolCrossFoam(list:readonly PoolCrossFrame[],x:number,z:number){let w=0;for(const f of list)w=Math.max(w,poolCrossFoamAt(f,x,z));return w;}
/** The ramp a rider at crest x meets on the ridden wave's face at its peel time `peelTime`: its launch (a bigger wedge's
 * harder) and landing when it is there, undefined elsewhere. */
export function poolWedgeRamp(x:number,peelTime:number,s:WaveSettings){
 const P=POOL_WEDGE;
 for(const w of poolWedgeCrossings(s,peelTime)){
  if(w.fade<.6)continue;
  const h=w.clap.character,boost=(P.launch-1)*h.size*h.launch;
  if(x>=w.x-P.ramp[0]&&x<=w.x+P.ramp[1])return {launch:1+boost,landAhead:P.landAhead,crossing:w.x,size:h.size};
  // (A twin's peak, where its crest crosses the ridden wave's, just down the line of the first: a second ramp, as big
  // as the twin.)
  if(h.twin>0){const W=Math.max(P.width[0],P.width[1]*s.height)*h.size*h.width,tx=w.x+(h.back+h.face)*1.05*W/Math.sin(h.angle);
   if(x>=tx-P.ramp[0]&&x<=tx+P.ramp[1])return {launch:1+boost*h.twin,landAhead:P.landAhead,crossing:tx,size:h.size*h.twin};}
 }
 return undefined;
}
