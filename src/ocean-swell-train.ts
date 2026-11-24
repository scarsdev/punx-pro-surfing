import {waveLifecycle,type WaveSettings} from './wave';
import type {BreakId} from './break-profile';

/** The rest of the set: long, parallel swell lines seaward of the ridden wave,
 * travelling shoreward at its speed so a new line reaches the lineup every
 * 18-27 s. Visual only, on the open-sea mesh: nothing here is surfable, and it
 * fades to zero just before the ridden wave's own mesh (no seam) and around the rider. */
// The game wave travels ~6.7 m/s, slower than open-ocean swell, so realistic
// 12-18 s periods put lines only ~80-120 m apart and read as crowded. The
// range starts at 18 s so the spacing looks right (~120-180 m).
export const SWELL_PERIOD_RANGE=[18,27] as const;
/** Breaks whose set stacks closer than the open sea's lines: Snapper's Superbank, where photographs show the
 * lines 60-80 m apart down the point (9.5-12.5 s at the game's wave speed); Angourie at half the open sea's period,
 * twice the waves (the user, Oct 23: "wave period looks really unrealistic for angourie double it so theres twice as
 * many waves in the same period"). The next wave of the set comes that much sooner too. */
export const SET_PERIOD_RANGE:Partial<Record<BreakId,readonly [number,number]>>={snapper:[9.5,12.5],angourie:[9,13.5]};
export const setPeriodRange=(id:BreakId|undefined):readonly [number,number]=>(id&&SET_PERIOD_RANGE[id])||SWELL_PERIOD_RANGE;
/** Bigger swell has a longer period (and so wider spacing): about 18 s for
 * 1.5 m surf rising to 27 s at 6 m, with a little variety per session. */
export function swellPeriod(s:WaveSettings){
 const seed=s.profile?.seed??1,r=Math.sin(seed*91.7+13.1)*43758.5453,jitter=(r-Math.floor(r)-.5)*1.2;
 const size=Math.max(0,Math.min(1,(s.height-1.5)/4.5));
 const [lo,hi]=setPeriodRange(s.profile?.id);
 return Math.max(lo,Math.min(hi,lo+size*(hi-lo)+jitter));
}
/** Crest-to-trough height of the open-sea lines: smaller than the breaking
 * wave (they have not shoaled yet), but clearly more than a lake. */
// (A third more than before, Nov 24 2026: from the air the sea out the back read flat, the ridden wave the only one that
// ever came; the user, "add some swell lines ... looks silly and fake".)
export const swellHeight=(s:WaveSettings)=>Math.min(2.4,Math.max(.45,s.height*.4));

export interface SwellTrainFrame {crestZ:number;spacing:number;height:number;edge:number;riderX:number;riderZ:number;
 /** Where a line is drawn as a breaking wave instead (lineup-waves.ts): centre z, half-width, weight (0..1)
  * triples. The line makes way there as the wave stands up out of it. */
 quiet?:readonly number[]}
/** Per-frame constants. `crestZ`: where the set's lead crest is (the ridden
 * wave while it runs; see createSwellClock). `edge`: the wave mesh's seaward z. */
export function swellTrainFrame(crestZ:number,s:WaveSettings,edge:number,rider?:{x:number;z:number}):SwellTrainFrame{
 const spacing=s.waveSpeed/3.6*swellPeriod(s);
 return {crestZ,spacing,height:swellHeight(s),edge,riderX:rider?.x??NaN,riderZ:rider?.z??NaN};
}
/** The set keeps rolling shoreward after the ridden wave's own clock stops
 * (wave passed, wipeout, ride over). While the wave time runs, the lead crest
 * is locked to the ridden wave; once it stops, the lines carry on at the same
 * speed from there. `dt` is real elapsed time (0 while paused). A new wave
 * (the wave time jumps) re-locks. */
export function createSwellClock(){
 let clock=0,offset=NaN,lastTime=NaN;
 return {crestZ(time:number,s:WaveSettings,dt:number){
  const speed=s.waveSpeed/3.6;clock+=dt;
  // Lock to the constant-speed travel clock: a heavy reef's ridden wave
  // hesitates on the ledge, but the lines behind it are still in deep water.
  if(time!==lastTime||offset!==offset){offset=waveLifecycle(time,s).travel-speed*clock;lastTime=time;}
  return offset+speed*clock;
 }};
}
const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
export function swellTrain(x:number,z:number,f:SwellTrainFrame){
 const behind=f.edge-z;
 if(!(behind>6))return 0;
 // Fade in slowly beyond the wave mesh (over ~50 m, so the trough before the
 // next line tapers in instead of leaving a ditch behind the wave's back);
 // fade out before the stretched horizon rows.
 let envelope=smooth(6,56,behind)*(1-smooth(520,700,behind));
 if(f.riderX===f.riderX){const d=Math.hypot(x-f.riderX,z-f.riderZ);envelope*=smooth(10,28,d);}
 if(f.quiet)for(let i=0;i+2<f.quiet.length;i+=3)envelope*=1-f.quiet[i+2]*(1-smooth(f.quiet[i+1],f.quiet[i+1]*1.75,Math.abs(z-f.quiet[i])));
 if(envelope<=0)return 0;
 // Line k sits k spacings behind the ridden crest. Each line bends and swells
 // along its length a little differently, so the set is not a ruled pattern.
 // Varied smoothly with distance back (not per line index, which would kink
 // every trough).
 const along=(f.crestZ-z)/f.spacing;
 const bend=(5*Math.sin(x*.006+along*.35)+2.5*Math.sin(x*.017-along*.8))/f.spacing;
 const phase=(along+bend)*Math.PI*2;
 const group=.72+.28*Math.sin(x*.009+along*1.7);
 // Peaked crests and long flat troughs (mean ~0 over a cycle).
 const c=(1+Math.cos(phase))/2;
 return f.height*group*envelope*(Math.pow(c,1.6)-.37);
}

/** Seconds until the next line of the set (one spacing behind the lead crest)
 * reaches `startZ`, where a new ride's wave begins. <=0: it is here. */
export function nextSetWaveEta(f:SwellTrainFrame,startZ:number,s:WaveSettings){
 return (startZ-(f.crestZ-f.spacing))/(s.waveSpeed/3.6);
}
/** A blown takeoff (as opposed to a finished ride): the wave passed, caught
 * inside, or a wipeout before or just after standing. Like a real session,
 * the next wave in the set is the second chance. */
export const TAKEOFF_GRACE_SECONDS=3;
/** Seconds a blown takeoff holds still, its reason on screen, before the next
 * wave of the set (the player, Oct 2026: an instant cut read as the wave
 * resetting for no reason). A wipeout plays out first. */
export const STUFFED_TAKEOFF_HOLD=1.5;
export function takeoffStuffed(phase:'paddling'|'popup'|'riding'|'missed'|undefined,reason:string,ridingFor:number){
 if(!reason||!phase)return false;
 return phase!=='riding'||ridingFor<TAKEOFF_GRACE_SECONDS;
}
