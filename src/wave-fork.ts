import type {WaveSettings} from './wave';

/** Pipeline's fork (user, 6 Oct 2026: "a split wave option ... two paths like
 * a fork in the road on divergent angles"). From the split the wave becomes
 * two: the outside line carries on along the reef as it was; the inside
 * branch bends off toward the beach at `angle` (rad), easing into it over
 * `bend` m, and breaks hollower, thicker and a little smaller there. The
 * rider's line as they cross the split picks the path: low on the face or
 * angled down it takes the inside branch, high stays outside. */
export const WAVE_FORK={angle:.35,bend:24,
 /** Crossing the split below this face height (u), or headed further down the face than this (rad), takes the inside branch. */
 choose:{u:.178,heading:-.12},
 /** The inside branch against the wave it left: size, extra hollow, throw and lip, eased in over `grow` m past the split. */
 branch:{height:.9,hollow:.12,throw:1.08,thickness:1.15,grow:20},
 /** How far before the split (m) the rider is told it is coming. */
 warn:45,
};
export interface WaveFork {readonly origin:number;readonly angle:number;/** +1: the branch bends shoreward. */readonly side:1|-1}
/** How far shoreward (m) the inside branch's crest lies from the outside line at x. */
export function forkOffset(f:WaveFork,x:number){
 const d=x-f.origin,L=WAVE_FORK.bend;if(d<=0)return 0;
 return f.side*Math.tan(f.angle)*(d<L?d*d/(2*L):d-L/2);
}
/** The inside branch's character at x (1 past the split, 0 before it). */
export const forkBranchWeight=(f:WaveFork,x:number)=>{const t=Math.max(0,Math.min(1,(x-f.origin)/WAVE_FORK.branch.grow));return t*t*(3-2*t);};
export type ForkPath='outside'|'inside';
/** The rider's path for the wave: built once per wave, chosen at the split. */
export function createWaveFork(){
 let fork:WaveFork|undefined,branch:WaveSettings|undefined,base:WaveSettings|undefined,path:ForkPath|undefined;
 let key='';
 const keyOf=(s:WaveSettings,origin:number)=>[s.profile?.id,s.profile?.seed,s.waveVariant,s.height,s.equipment,origin].join('|');
 return {
  reset(){fork=branch=base=undefined;path=undefined;key='';},
  /** This wave's fork (x of the split from its break, or none), keeping one inside branch per wave. */
  prepare(main:WaveSettings,origin:number|undefined){
   if(origin===undefined||main.secret){if(fork){fork=branch=base=undefined;path=undefined;key='';}return;}
   const k=keyOf(main,origin);
   if(k!==key||base!==main){key=k;base=main;fork={origin,angle:WAVE_FORK.angle,side:1};branch={...main,fork};path=undefined;}
  },
  /** At the split the rider's line picks the path (once per wave). */
  step(m:{x:number;u:number;heading:number}){
   if(!fork||path)return;
   if(m.x>=fork.origin)path=m.u<WAVE_FORK.choose.u||m.heading<WAVE_FORK.choose.heading?'inside':'outside';
  },
  /** The wave under the rider: the inside branch once taken, otherwise the wave given. */
  settings(main:WaveSettings){return path==='inside'&&branch&&base===main?branch:main;},
  get fork(){return fork;},get branch(){return branch;},get path(){return path;},
  /** Metres to the split ahead of x while the path is open (Infinity otherwise). */
  ahead(x:number){return fork&&!path?Math.max(0,fork.origin-x):Infinity;},
 };
}
export type WaveForkState=ReturnType<typeof createWaveFork>;
/** The label the sections just before the split show: the choice ahead. */
export const FORK_WARNING='Fork ahead · stay high for the outside reef, drop low for the inside bowl';
