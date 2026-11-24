/** Riding pace. 'classic' is the original tuning (cruise ~16 m/s, wide sweeping
 * turns) that the air, super-air and hidden-path systems are tuned around.
 * 'tight' keeps the classic speed and projection (slowing to 11-13 m/s lost the
 * rocket for big airs) but loosens the lower-face rail cap 2.5x (4x pivoted too fast; the reference's
 * turns run ~150 deg/s), so the rider's
 * lean, not a forced broad path, sets how tight a bottom turn is (classic
 * console-surf-game-style cadence). No steering assists: the rider is free. The game selects it at startup (?pace=classic to
 * compare); modules and tests default to classic. */
export type RidePace='classic'|'tight';
export const RIDE_PACE={name:'classic' as RidePace,cruise:16,topScale:1,topMax:26,overDrag:0,lowerRail:1,
 /** J-Bay-style pocket surfing: vertical snaps at the lip and projecting bottom turns. */
 snap:false,
 /** The rider's speed on the wave: the cruise the wave drives him up to riding along the line, scaled (the player,
  * Oct 14: "it feels a tad too fast", then 90% as the default). Not projecting up the face to the lip, and not the
  * power line's top speed: there the wave drives him as at full pace, so launches keep their run-up and their rocket
  * (scaling those cost airtime and landed super airs back in the curl). The game sets it from its RIDER SPEED setting
  * (setRideSpeed, 90% by default); 1 for modules and tests. */
 speedScale:1};
/** RIDER SPEED (the pause menu, ?speed=): the share of the pace's own cruise he rides at. */
export const RIDE_SPEEDS=[1,.95,.9,.85] as const;
export function setRideSpeed(scale:number){RIDE_PACE.speedScale=Math.max(.7,Math.min(1.1,Number.isFinite(scale)?scale:1));}
/** The speed (m/s) the wave drives him up to cruising, at the rider speed. */
export const rideCruise=()=>RIDE_PACE.cruise*RIDE_PACE.speedScale;
export function setRidePace(pace:RidePace){
 Object.assign(RIDE_PACE,pace==='tight'
  ?{name:'tight',cruise:16,topScale:1,topMax:26,overDrag:0,lowerRail:2.5,snap:true}
  :{name:'classic',cruise:16,topScale:1,topMax:26,overDrag:0,lowerRail:1,snap:false});
}
