import {isDynamic} from './surf-dynamics';
import type {SurfMotion} from './surf-motion';

export type SurfAchievement='air'|'turn'|'barrel';
export const GOOD_TURN_RADIANS=Math.PI/4;
export const GOOD_BARREL_SECONDS=1.2;

/** Observe actual ride outcomes without changing the physics or scoring.
 * Called at the fixed physics step; one cue per landing, turn arc, or tube. */
export function createSurfAchievements(){
 let age=0,course:number|undefined,landings=0,tubeAwarded=false;
 let direction=0,arc=0,turnTime=0,turnAwarded=false;
 function resetTurn(){direction=0;arc=0;turnTime=0;turnAwarded=false;}
 function reset(){age=0;course=undefined;landings=0;tubeAwarded=false;resetTurn();}
 return {reset,step(m:SurfMotion,dt:number):SurfAchievement[]{
  if(dt<=0||!Number.isFinite(dt))return [];
  if(m.age<age)reset();
  const delta=course===undefined?0:Math.atan2(Math.sin(m.course-course),Math.cos(m.course-course));
  course=m.course;age=m.age;
  const dynamic=isDynamic(m),air=dynamic?m.aerial:undefined,tube=dynamic?m.barrel:undefined;
  const landed=(air?.landings??0)>landings;landings=air?.landings??0;
  if(!tube?.inside)tubeAwarded=false;
  if(m.reason||air?.phase==='wipeout'){resetTurn();return [];}
  const events:SurfAchievement[]=[];
  if(landed)events.push('air');
  if(tube?.inside&&tube.time>=GOOD_BARREL_SECONDS&&tube.danger<.9&&!tubeAwarded){
   tubeAwarded=true;events.push('barrel');
  }
  const slip=Math.abs(Math.atan2(Math.sin(m.heading-m.course),Math.cos(m.heading-m.course)));
  const carving=(!air||air.phase==='grounded')&&!tube?.inside&&m.speed>=5
   &&m.u>1/7&&m.u<.27&&Math.abs(m.pressure)>=.25&&Math.abs(m.bank)>=.12&&slip<.65;
  if(!carving){resetTurn();return events;}
  const sign=Math.sign(m.pressure);
  if(sign!==direction){resetTurn();direction=sign;}
  // Count travel redirection, not body lean, stick wiggles, or a stationary spin.
  arc=Math.max(0,arc+delta*direction);turnTime+=dt;
  if(!turnAwarded&&arc>=GOOD_TURN_RADIANS&&turnTime>=.35){turnAwarded=true;events.push('turn');}
  return events;
 }};
}
