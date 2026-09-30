/** Riding pace. 'classic' is the original tuning (cruise ~16 m/s, wide sweeping
 * turns) that the air, super-air and hidden-path systems are tuned around.
 * 'tight' is the experiment toward Kelly Slater's Pro Surfer's cadence: cruise
 * ~13 m/s (11 lost the arcade feel) with over-speed bow-wave drag, so the same
 * free physics draws smaller arcs, and a loosened lower-face rail cap so the
 * rider's lean (not a forced broad path) sets how tight a bottom turn is.
 * No steering assists: the rider stays free. The game selects it at startup (?pace=classic to
 * compare); modules and tests default to classic. */
export type RidePace='classic'|'tight';
export const RIDE_PACE={name:'classic' as RidePace,cruise:16,topScale:1,topMax:26,overDrag:0,lowerRail:1};
export function setRidePace(pace:RidePace){
 Object.assign(RIDE_PACE,pace==='tight'
  ?{name:'tight',cruise:13,topScale:.8,topMax:20.8,overDrag:.07,lowerRail:4}
  :{name:'classic',cruise:16,topScale:1,topMax:26,overDrag:0,lowerRail:1});
}
