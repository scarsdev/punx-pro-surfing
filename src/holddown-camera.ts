import * as THREE from 'three';

/** The wipeout's hold-down, filmed from under the water (the user, Oct 31 2026, so the underwater rendering shows in
 * play; underwater.ts draws it). Once the rider has gone in and is properly under, the shot cuts below the surface a
 * few metres out to sea of him, looking up and in at the tumble with the surface and its whitewater overhead. As he
 * comes back up the lens comes up with him (the user's clip, Nov 1 2026): it rises through the waterline, slowest as it
 * breaks it, to float just over the water looking at him with the wave that went over him behind, the water running off
 * the glass (lens-drops.ts) and the wave's spray still coming down (resurface-spray.ts); then it cuts back to the ride's
 * camera. Not for a body thrown up onto the sand. All in the wave's own frame (the surfer's root: x along the line, z
 * shoreward). */
export const HOLD_DOWN={
 /** Seconds after the impact before it cuts under (the splash reads first), the least it holds, and the most. */
 start:.3,least:1.1,most:6,
 /** The body (the rider's root, lifted this much to his middle) this far under the surface counts as under (m). */
 middle:.5,under:.3,
 /** The lens: out to sea of him (m), along the line (m, to either side), and below the surface there (m); never
  * deeper than this share of the water's depth, nor nearer the surface than `skin`. */
 out:3.4,along:1.6,depth:2,depthShare:.6,skin:.5,
 /** Aims this far above his middle (m), but under the surface: looking up, the broken surface fills the top of the frame. */
 lift:1.1,
 /** Coming up with him: once he's on his way up (his middle within `from` m of the surface, after the least hold) the
  * lens rises over `seconds`, crossing the last `cross` m either side of the waterline in `crossShare` of that (the
  * waterline sweeping down the picture), to float `above` m over the water, aimed `look` m over it at him; the water's
  * height under it followed over `follow` s (it floats, it doesn't shake), but never less than `clear` m over it. It holds
  * there `hold` s, and till he's been back on his board `upset` s, shaking his head (wipeout-upset.ts; the wipeout's end
  * waits for it), never more than `most`; the next wave of the set lifting the water under it `swell` m ends that at
  * once (before it breaks on the lens). */
 rise:{from:.65,seconds:.85,cross:.07,crossShare:.4,above:.32,clear:.12,look:.45,follow:.35,hold:1.7,upset:1.9,most:5,swell:.6},
};

export type HoldDownInput={
 /** A wipeout is on (`finished`: he's back on his board, the wave about to end), its impact has happened this long ago
  * (s; -1 before), and whether it threw him onto the sand. */
 active:boolean;finished?:boolean;impactAge:number;onSand:boolean;
 /** The rider's root, wave-local. */
 rider:THREE.Vector3;
 /** The water's surface and the seabed (undefined off the reef map) at a wave-local point. */
 surface:(x:number,z:number)=>number;seabed:(x:number,z:number)=>number|undefined;
};

const ease=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
/** How far under the water the lens is (m; negative: over it) `k` (0-1) through its rise from `from` m down: up to the
 * waterline's band quickly, through it slowly, then up into the air. */
export function riseDepth(from:number,k:number){
 const R=HOLD_DOWN.rise,a=(1-R.crossShare)*.6,b=a+R.crossShare;
 if(k<a)return R.cross+(from-R.cross)*(1-ease(k/a));
 if(k<b)return R.cross*(1-2*(k-a)/R.crossShare);
 return -R.cross-(R.above-R.cross)*ease((k-b)/(1-b));
}

export function createHoldDownCamera(random:()=>number=Math.random){
 let on=false,held=0,side=1,phase:'under'|'rising'|'up'='under',since=0,from=0,water=0,settled=0,swamped=false,back=0;
 const position=new THREE.Vector3(),target=new THREE.Vector3(),below=new THREE.Vector3();
 return {
  get active(){return on;},
  /** Under, rising through the surface with him, or up over it ('' while off). */
  get phase(){return on?phase:'';},
  /** Coming up with him and holding over the water a moment: the wipeout's end (and the wave's) waits for it. */
  get surfacing(){const R=HOLD_DOWN.rise;return on&&!swamped&&(phase==='rising'||phase==='up'&&(since<R.hold||back<R.upset));},
  /** Where the lens goes and what it looks at, wave-local, while active. */
  position,target,
  /** Steps the shot by dt (s); true while it holds. */
  update(i:HoldDownInput,dt:number){
   const R=HOLD_DOWN.rise,top=i.surface(i.rider.x,i.rider.z),under=top-(i.rider.y+HOLD_DOWN.middle);
   if(!on){
    if(!i.active||i.finished||i.onSand||i.impactAge<HOLD_DOWN.start||under<HOLD_DOWN.under)return false;
    on=true;held=0;since=0;side=random()<.5?-1:1;phase='under';swamped=false;back=0;
   }else{
    held+=dt;since+=dt;if(i.finished)back+=dt;
    if(!i.active||i.onSand||phase==='under'&&held>=HOLD_DOWN.most||phase==='up'&&since>=R.most){on=false;return false;}
   }
   const x=i.rider.x+side*HOLD_DOWN.along,z=i.rider.z-HOLD_DOWN.out,surface=i.surface(x,z),bed=i.seabed(x,z);
   let y=surface-HOLD_DOWN.depth;
   if(bed!==undefined&&bed<surface)y=Math.max(y,surface-(surface-bed)*HOLD_DOWN.depthShare);
   below.set(x,Math.min(y,surface-HOLD_DOWN.skin),z);
   const aim=Math.min(i.rider.y+HOLD_DOWN.middle+HOLD_DOWN.lift,top-.15);
   // On his way up (or back on his board): the lens comes up with him.
   if(phase==='under'&&(i.finished||held>=HOLD_DOWN.least&&under<R.from)){phase='rising';since=0;from=surface-below.y;water=surface;}
   if(phase==='under'){position.copy(below);target.set(i.rider.x,aim,i.rider.z);return true;}
   water+=(surface-water)*(1-Math.exp(-dt/R.follow));
   if(phase==='rising'&&since>=R.seconds){phase='up';since=0;settled=water;}
   if(phase==='up'&&surface>settled+R.swell)swamped=true;
   const k=phase==='rising'?since/R.seconds:1;
   // (Never left under the water by the next wave of the set rising under it: it rides up over it.)
   position.set(x,phase==='up'?Math.max(water+R.above,surface+R.clear):water-riseDepth(from,k),z);
   target.set(i.rider.x,aim+(Math.max(top,i.rider.y)+R.look-aim)*ease(k*1.4),i.rider.z);
   return true;
  },
  reset(){on=false;},
 };
}
