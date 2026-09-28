import {hasBarrelLine} from './surf-barrel-line';
import {localWaveSettings} from './wave';
import type {DynamicRide} from './surf-dynamics';
import {startDynamicRide} from './surf-dynamics';
import type {WaveSettings} from './wave';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
export const SURF_LINE_PHASES=['Project down the face','Hold the bottom arc','Extend toward the lip','Power carve on the face','Link the next bottom turn','Drive down the line'];

/** Start on the upper face with enough forward/down-face momentum to set a line. */
export function startV4Ride(time:number,s:WaveSettings){
 const m=startDynamicRide(time,s);
 if(!s.profile)m.x+=10;
 m.u=.233;m.heading=m.course=hasBarrelLine(s)?-.28:-.64;
 m.speed=hasBarrelLine(s)?Math.max(8,localWaveSettings(s,m.x).speed-3):9.8;
 m.velocityAlong=m.speed*Math.cos(m.heading);m.velocityAcross=m.speed*Math.sin(m.heading);
 return m;
}

/** Normal line is calibrated to the reference loading/release rhythm.
 * Extended and grab lines demonstrate the longer arc available at mid-stick.
 * All versions feed the real input/force solver.
 * No position, heading or velocity corrections are made by the demonstration. */
export function createSurfLineDemo(kind:'power'|'grab'|'extended'='power'){
 let phase=0,phaseAge=0,previous=0,continuous=0,origin=0,initialized=false;
 return {get phase(){return phase;},get label(){return SURF_LINE_PHASES[phase];},get finished(){return phase===5&&phaseAge>.85&&Math.abs(previous)<.25;},
  update(m:DynamicRide,dt:number){
   if(!initialized){previous=continuous=m.heading;initialized=true;}
   continuous+=angle(m.heading-previous);previous=m.heading;phaseAge+=dt;
   const next=()=>{phase++;phaseAge=0;origin=continuous;};
   if(phase===0&&m.u<.143)next();
   else if(phase===1&&phaseAge>1.25&&m.heading>.78)next();
   else if(phase===2&&m.u>.222)next();
   else if(phase===3&&(continuous-origin< -2.8||(m.u<.155&&m.velocityAcross<0)))next();
   else if(phase===4&&continuous-origin>1.25)next();
   const rail=phase===0?clamp(angle(-.64-m.heading)*.65-m.yawRate*.40,-.22,.22)
    :phase===1?(kind==='power'?.60:.34):phase===2?clamp(angle(.90-m.heading)*.65-m.yawRate*.40,-.24,.24)
    // Wider Square arcs need a committed cutback and a full opposite rail for
    // the rebound; the previous mid-stick pilot ran too far onto the flats.
    :phase===3?-.60:phase===4?1:clamp(angle(.06-m.heading)*.85-m.yawRate*.70,-.6,.6);
   return {rail,crouch:phase===1?.78:phase===3||phase===4?.72:0,
    foreAft:phase===1?.55:phase===3||phase===4?.65:-.12,
    power:phase===3?1:0,grab:kind==='grab'&&phase===1&&phaseAge>.25?1:0};
  }
 };
}
