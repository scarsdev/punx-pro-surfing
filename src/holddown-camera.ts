import * as THREE from 'three';

/** The wipeout's hold-down, filmed from under the water (the user, Oct 31 2026, so the underwater rendering shows in
 * play; underwater.ts draws it). Once the rider has gone in and is properly under, the shot cuts below the surface a
 * few metres out to sea of him, looking up and in at the tumble with the surface and its whitewater overhead; when he
 * comes back up it cuts back to the ride's camera. Not for a body thrown up onto the sand. All in the wave's own frame
 * (the surfer's root: x along the line, z shoreward). */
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
};

export type HoldDownInput={
 /** A wipeout is on, its impact has happened this long ago (s; -1 before), and whether it threw him onto the sand. */
 active:boolean;impactAge:number;onSand:boolean;
 /** The rider's root, wave-local. */
 rider:THREE.Vector3;
 /** The water's surface and the seabed (undefined off the reef map) at a wave-local point. */
 surface:(x:number,z:number)=>number;seabed:(x:number,z:number)=>number|undefined;
};

export function createHoldDownCamera(random:()=>number=Math.random){
 let on=false,held=0,side=1;
 const position=new THREE.Vector3(),target=new THREE.Vector3();
 return {
  get active(){return on;},
  /** Where the lens goes and what it looks at, wave-local, while active. */
  position,target,
  /** Steps the shot by dt (s); true while it holds. */
  update(i:HoldDownInput,dt:number){
   const top=i.surface(i.rider.x,i.rider.z),under=top-(i.rider.y+HOLD_DOWN.middle);
   if(!on){
    if(!i.active||i.onSand||i.impactAge<HOLD_DOWN.start||under<HOLD_DOWN.under)return false;
    on=true;held=0;side=random()<.5?-1:1;
   }else{
    held+=dt;
    if(!i.active||i.onSand||held>=HOLD_DOWN.most||held>=HOLD_DOWN.least&&under<HOLD_DOWN.under*.5){on=false;return false;}
   }
   const x=i.rider.x+side*HOLD_DOWN.along,z=i.rider.z-HOLD_DOWN.out,surface=i.surface(x,z),bed=i.seabed(x,z);
   let y=surface-HOLD_DOWN.depth;
   if(bed!==undefined&&bed<surface)y=Math.max(y,surface-(surface-bed)*HOLD_DOWN.depthShare);
   position.set(x,Math.min(y,surface-HOLD_DOWN.skin),z);
   target.set(i.rider.x,Math.min(i.rider.y+HOLD_DOWN.middle+HOLD_DOWN.lift,top-.15),i.rider.z);
   return true;
  },
  reset(){on=false;},
 };
}
