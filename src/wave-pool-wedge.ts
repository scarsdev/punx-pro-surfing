import type {WaveSettings} from './wave';

/**
 * The wave pool's wedge (the user, Nov 7 2026, with PerfectSwell's Riyue Bay pool: "that wedge that comes toward the
 * surfer at like a 45 degree angle", "simply a angled wedge that arrives on the wave face giving the surfer a dreamy
 * launch pad for an air move", "the wedge is raised above normal wave wall height and it appears right when the wave
 * wall is reducing in size so it becomes like a down/speed-ramp to launch-ramp then back to normal wave again"). A
 * pool's wave breaks the same way every time, so on every wave, at the same place down the pool, a second, smaller wave
 * sent across the pool at 45° to the ridden one comes in from down the line ahead of it, its face turned toward the
 * surfer: a soft, crumbling swell, not a barrel (pool-side-wave.ts draws it). Where the two cross slides up the line
 * toward the surfer at about 0.4 of the waves' speed (both run in at the same speed, 45° apart) while the curl runs down
 * the line at him. There the ridden wave's wall changes with it: coming at it down the line, the wall drops away (a
 * speed ramp down), then stands up over the crossing, taller than the wall and soft (the launch ramp), then is the wave
 * again. Hit the ramp and it launches you higher than anything else in the pool. Behind him, as the crossing runs into
 * the curl, the two lips clap and the water shoots straight up (pool-clap-spray.ts).
 *
 * The pool's wave is the lab's own (no break profile): it peels at a steady pace from x = 4 (wave.ts peelPosition), and
 * wave-pool-stage.ts lays the pool along the pocket's track, its top end wall where the wave comes off it WAVE_POOL_LEAD
 * s before the peel starts. Nothing here samples the wave (wave.ts calls poolWedgeWall), so it stands alone.
 */
/** Seconds before the peel starts at which the wave comes off the top end wall (wave-pool-stage.ts lays the pool out by it). */
export const WAVE_POOL_LEAD=13;
/** Where the lab wave's peel starts (wave.ts peelPosition without a break: x = 4 + speed x peel time). */
const PEEL_ORIGIN=4;
const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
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
 /** Metres down the pool from the top end wall to where each wedge's crossing runs into the curl: one, about 20 s into
  * the ride at the riding pace, after room for a few turns. (More go here once it is right: at least 100 m apart, so one
  * has gone before the next comes in.) */
 at:[240] as readonly number[],
 /** The side wave's angle to the ridden wave (rad). */
 angle:Math.PI/4,
 /** Its height against the ridden wave's; its shape against the ridden wave's: soft, a crumbling swell (hollow and
  * throw low, no barrel), its face less steep. */
 share:.85,hollow:.12,throw:.45,steepness:.8,
 /** It crumbles where it runs up onto the ridden wave: its break starts there this many seconds before the clap and
  * runs out along it at this pace (m/s), faster than the crossing slides along it (0.41 of the waves' speed), so a
  * stretch of white, ten metres by the clap, crumbles on its crest by the face. */
 crumble:4,peel:6,
 /** Metres of its crest drawn back from where it crosses the ridden wave, and over how many its far end sinks into the
  * flat. */
 length:58,rise:26,
 /** Seconds before the clap it rises out of the flat (from, fully by), and after the clap it has gone into the ridden
  * wave (from, gone by). */
 appear:[10,6.5] as const,merge:[.2,1.4] as const,
 /** The ridden wave's wall there, going down the line from the surfer: it drops by `dip` of its height, deepest `dipAt`
  * up the line of the crossing, over `dipSpan` either side; then stands up `rise` taller than the wall over the
  * crossing (centred `riseAt` down the line of it), over `riseSpan` either side, soft there (its hollow and throw down
  * by `soften`); then it is the wave again. Smooth mounds, no corners (break-pacing.ts NATURAL): the spans grow with the
  * wave (m a metre of its height, at least the first), so from the drop up the ramp its crest climbs no more than 20 cm a
  * metre (the open wall's mounds 16: a wedge pops up steeper). */
 wall:{dip:.3,dipAt:[16,6] as const,dipSpan:[11,4] as const,rise:.4,riseAt:1,riseSpan:[13,4.6] as const,soften:{hollow:.65,throw:.35}},
 /** The ramp, on the ridden wave's face where they cross: metres either side of the crossing along the line it launches
  * an air off (up-line, down-line), how much harder (x the lift, a backwash ramp's 1.4: about twice a lip air's height),
  * and metres ahead of the curl that air comes down (its long flight would land on the curl's lip otherwise). */
 ramp:[5,6] as const,launch:1.4,landAhead:20,
};
/** The side wave's own settings: the ridden wave's, smaller and soft, peeling at its own pace. */
export function poolSideWaveSettings(s:WaveSettings):WaveSettings{
 const P=POOL_WEDGE;
 return {height:s.height*P.share,steepness:s.steepness*P.steepness,incomingSteepness:s.incomingSteepness*P.steepness,throw:s.throw*P.throw,thickness:s.thickness,
  speed:P.peel,hollow:Math.min(s.hollow,P.hollow),waveSpeed:s.waveSpeed,barrelRoundness:s.barrelRoundness,wallVariance:s.wallVariance};
}
const isPool=(s:WaveSettings)=>!!s.pool&&!s.profile&&!s.secret;
/** Each wedge's clap: where its crossing runs into the curl (crest x) and the ridden wave's peel time then. */
export function poolWedgeClaps(s:WaveSettings){
 return POOL_WEDGE.at.map(at=>{const x=wavePoolCrestX(at,s.speed,s.waveSpeed/3.6);return {x,peelTime:(x-PEEL_ORIGIN)/s.speed};});
}
/** The ridden wave's clock at a peel time (wave.ts waveLifecycle: peel time = time - 40 / swell - 29 / speed). */
export const poolWaveClock=(s:WaveSettings,peelTime:number)=>peelTime+40/(s.waveSpeed/3.6)+29/s.speed;
/** The wedge in at the ridden wave's peel time `peelTime`: its clap, how far up and gone it is (0-1), and where it
 * crosses the ridden wave now (crest x). The crossing slides up the line at c (cos A - 1) / sin A. Undefined between. */
export function poolWedgeCrossing(s:WaveSettings,peelTime:number){
 if(!isPool(s))return undefined;
 const P=POOL_WEDGE,c=s.waveSpeed/3.6,slide=c*(Math.cos(P.angle)-1)/Math.sin(P.angle);
 for(const clap of poolWedgeClaps(s)){
  const dt=peelTime-clap.peelTime,fade=smooth(-P.appear[0],-P.appear[1],dt)*(1-smooth(P.merge[0],P.merge[1],dt));
  if(fade>0)return {clap,fade,dt,x:clap.x+slide*dt};
 }
 return undefined;
}
const bump=(t:number)=>Math.abs(t)>=1?0:.5+.5*Math.cos(Math.PI*t);
/** The ridden wave's wall at crest x and peel time `peelTime` over a wedge: its height (x the wave's), and how much of
 * the ramp's softening it takes (0-1). 1 and 0 away from one. */
export function poolWedgeWall(x:number,peelTime:number,s:WaveSettings){
 const w=poolWedgeCrossing(s,peelTime);if(!w)return {height:1,soft:0};
 const W=POOL_WEDGE.wall,h=s.height,span=(r:readonly [number,number])=>Math.max(r[0],r[1]*h),d=x-w.x;
 const dip=bump((d+span(W.dipAt))/span(W.dipSpan)),rise=bump((d-W.riseAt)/span(W.riseSpan));
 return {height:1+w.fade*(W.rise*rise-W.dip*dip),soft:w.fade*rise};
}
/** The ramp a rider at crest x meets on the ridden wave's face at its peel time `peelTime`: its launch and landing
 * when it is there, undefined elsewhere. */
export function poolWedgeRamp(x:number,peelTime:number,s:WaveSettings){
 const w=poolWedgeCrossing(s,peelTime);
 if(!w||w.fade<.6||x<w.x-POOL_WEDGE.ramp[0]||x>w.x+POOL_WEDGE.ramp[1])return undefined;
 return {launch:POOL_WEDGE.launch,landAhead:POOL_WEDGE.landAhead,crossing:w.x};
}
