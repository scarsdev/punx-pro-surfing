import type {WaveSettings} from './wave';

/** Pipeline's fork (user, 6 Oct 2026: "a split wave option ... two paths like
 * a fork in the road on divergent angles"). From the split the wave becomes
 * two: the outside line carries on along the reef as it was; the inside
 * branch bends off toward the beach at `angle` (rad), easing into it over
 * `bend` m, and breaks hollower, thicker and a little smaller there: the
 * double-up. Every rider who reaches the split rides on with the inside branch,
 * whatever their line (user, Oct 2026: "the behind wave should not be an option
 * as you cant see the surfer at all as the front wave hides him entirely"); the
 * outside line is only scenery behind it. */
export const WAVE_FORK={angle:.35,bend:24,
 /** Reached past the split (a ride that starts down the line of it), the branch has already bent off shoreward:
  * the rider is carried across onto it at about `speed` m/s sideways (at most `most` s), a drop onto the double-up
  * rather than a jump; under `close` m apart (at the split itself) it steps straight on. */
 handover:{speed:5,most:1,close:.1,steps:48},
 /** The inside branch against the wave it left: size, extra hollow, throw and lip, eased in over `grow` m past the split. */
 branch:{height:.9,hollow:.12,throw:1.08,thickness:1.15,grow:20},
 /** How far before the split (m) the rider is told it is coming. */
 warn:45,
};
export interface WaveFork {readonly origin:number;readonly angle:number;/** +1: the branch bends shoreward. */readonly side:1|-1;
 /** How much of the branch's bend and character the wave has taken on (0-1; a rider part way across onto it). Unset: all of it. */
 readonly reach?:number}
/** How far shoreward (m) the inside branch's crest lies from the outside line at x. */
export function forkOffset(f:WaveFork,x:number){
 const d=x-f.origin,L=WAVE_FORK.bend;if(d<=0)return 0;
 return (f.reach??1)*f.side*Math.tan(f.angle)*(d<L?d*d/(2*L):d-L/2);
}
/** The inside branch's character at x (1 past the split, 0 before it). */
export const forkBranchWeight=(f:WaveFork,x:number)=>{const t=Math.max(0,Math.min(1,(x-f.origin)/WAVE_FORK.branch.grow));return (f.reach??1)*t*t*(3-2*t);};
export type ForkPath='inside';
/** The rider's wave through the fork: built once per wave, taken at the split. */
export function createWaveFork(){
 let fork:WaveFork|undefined,branch:WaveSettings|undefined,base:WaveSettings|undefined,path:ForkPath|undefined;
 let key='',now=0,takenAt=0,handover=0,crossing:WaveSettings[]=[];
 const keyOf=(s:WaveSettings,origin:number)=>[s.profile?.id,s.profile?.seed,s.waveVariant,s.height,s.equipment,origin].join('|');
 const clear=()=>{fork=branch=base=undefined;path=undefined;key='';handover=0;crossing=[];};
 /** How far across onto the branch the rider is (0-1). */
 const reach=()=>{if(handover<=0)return 1;const t=Math.max(0,Math.min(1,(now-takenAt)/handover));return t*t*(3-2*t);};
 return {
  reset:clear,
  /** This wave's fork (x of the split from its break, or none), keeping one inside branch per wave. */
  prepare(main:WaveSettings,origin:number|undefined){
   if(origin===undefined||main.secret){if(fork)clear();return;}
   const k=keyOf(main,origin);
   if(k!==key||base!==main){clear();key=k;base=main;fork={origin,angle:WAVE_FORK.angle,side:1};branch={...main,fork};}
  },
  /** At the split the rider goes onto the inside branch (once per wave): high, low, turning or in the air. */
  step(m:{x:number;age?:number}){
   if(m.age!==undefined)now=m.age;
   if(!fork||path||m.x<fork.origin)return;
   path='inside';takenAt=now;
   // (Already this far bent off: carried across, not jumped.)
   const h=WAVE_FORK.handover,offset=Math.abs(forkOffset(fork,m.x));handover=offset<h.close?0:Math.min(h.most,offset/h.speed);
  },
  /** The wave under the rider: the inside branch once taken (part way to it while carried across), otherwise the wave given. */
  settings(main:WaveSettings){
   if(path!=='inside'||!branch||!fork||base!==main)return main;
   const r=reach();if(r>=1)return branch;
   const steps=WAVE_FORK.handover.steps,k=Math.round(r*steps);if(k>=steps)return branch;
   return crossing[k]??={...main,fork:{...fork,reach:k/steps}};
  },
  get fork(){return fork;},get branch(){return branch;},get path(){return path;},
  /** How far across onto the inside branch the rider is (0-1; 0 before the split). */
  get taken(){return path==='inside'?reach():0;},
  /** Metres to the split ahead of x until it is reached (Infinity after). */
  ahead(x:number){return fork&&!path?Math.max(0,fork.origin-x):Infinity;},
 };
}
export type WaveForkState=ReturnType<typeof createWaveFork>;
/** The label the sections just before the split show: what is coming. */
export const FORK_WARNING='Fork ahead · the wave splits and doubles up toward the beach: ride the new face';
