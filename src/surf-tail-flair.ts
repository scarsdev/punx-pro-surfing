import {faceContact,FACE_MAX} from './surf-contact';
import {sampleTravellingWave,type WaveSettings} from './wave';
import {BOARD} from './surf-board';
import {resetLipCarve} from './surf-lip-carve';
import type {DynamicRide} from './surf-dynamics';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const smooth=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
// Raise the tail centreline another six inches about the midpoint lip pivot.
export const TAIL_FLAIR_SLIDE_PITCH=-Math.asin(Math.sin(.38)+.1524/(BOARD.length/2));
export type TailFlairPhase='idle'|'pivot'|'slide'|'reentry'|'landed'|'failed';
export interface TailFlairControl {held:boolean;eligible:boolean}
export interface TailFlairState {
 phase:TailFlairPhase;time:number;slideTime:number;balance:number;balanceVelocity:number;
 difficulty:number;dangerTime:number;controlSum:number;entryHeading:number;entryU:number;
 entrySpeed:number;exitHeading:number;returnWeight:number;returnPitch:number;returnExposure:number;releaseBalance:number;weight:number;pitch:number;
 exposure:number;id:number;releaseRequired:boolean;
}
export const tailFlairActive=(f:TailFlairState)=>f.phase==='pivot'||f.phase==='slide'||f.phase==='reentry';
export function createTailFlair():TailFlairState{return {phase:'idle',time:0,slideTime:0,balance:0,balanceVelocity:0,difficulty:0,dangerTime:0,controlSum:0,entryHeading:0,entryU:0,entrySpeed:0,exitHeading:0,returnWeight:0,returnPitch:0,returnExposure:0,releaseBalance:0,weight:0,pitch:0,exposure:0,id:0,releaseRequired:false};}
export function stepFlairBalance(f:TailFlairState,steer:number,dt:number){
 if(!(dt>0)||!Number.isFinite(dt))return;
 f.slideTime+=dt;f.difficulty=1+Math.min(5,f.slideTime*1.3);
 const disturbance=(Math.sin(f.slideTime*2.4+.7)+.35*Math.sin(f.slideTime*5.7+1.2))*.22*f.difficulty;
 f.balanceVelocity+=(disturbance+f.balance*(.55+f.slideTime*.55)+clamp(steer,-1,1)*3.6-f.balanceVelocity*1.7)*dt;
 f.balance+=f.balanceVelocity*dt;f.controlSum+=(1-clamp(Math.abs(f.balance),0,1))*dt;
 f.dangerTime=Math.abs(f.balance)>1?f.dangerTime+dt:Math.max(0,f.dangerTime-dt*2);
}
/** Arcade lip-slide carrier. It owns motion only during pivot/slide/reentry;
 * ordinary approach, Square turns and actual aerials retain their own solver. */
export function stepTailFlair(m:DynamicRide,rail:number,dt:number,time:number,s:WaveSettings,control?:TailFlairControl){
 const f=m.tailFlair;
 if(!(dt>0)||!Number.isFinite(dt))return false;
 if(!control?.held)f.releaseRequired=false;
 if(!tailFlairActive(f)){
  if(f.phase==='failed'||m.aerial.phase!=='grounded'||m.aerial.groundGrabBlocked||m.takeoff&&m.takeoff.phase!=='riding')return false;
  if(!control?.held||!control.eligible||f.releaseRequired||m.u<.258||m.speed<7||m.velocityAcross<1.2||rail>-.18)return false;
  Object.assign(f,createTailFlair(),{phase:'pivot',id:f.id+1,entryHeading:m.heading,entryU:m.u,entrySpeed:m.speed,exitHeading:-.8,releaseRequired:true});
  resetLipCarve(m.lipCarve);m.barrelLine.strength=0;m.barrelLine.u=null;
 }
 if(m.aerial.phase!=='grounded'){
  f.phase='failed';f.weight=0;resetLipCarve(m.lipCarve);return false;
 }
 f.time+=dt;
 const held=control?.held&&control.eligible;
 const beginReturn=()=>{f.phase='reentry';f.time=0;f.entryHeading=m.heading;f.entryU=m.u;f.returnWeight=f.weight;f.returnPitch=f.pitch;f.returnExposure=f.exposure;f.releaseBalance=f.balance;};
 if(f.phase==='pivot'){
  const progress=smooth(f.time/.32);
  m.u=f.entryU+(FACE_MAX-f.entryU)*progress;
  // Nose redirects down-face; the tail releases from the rail and comes over.
  m.heading=angle(f.entryHeading+angle(-Math.PI/2-f.entryHeading)*progress);
  f.weight=progress;f.pitch=Math.sin(progress*Math.PI)*.72+TAIL_FLAIR_SLIDE_PITCH*progress;
  f.exposure=.12*Math.sin(progress*Math.PI);
  if(!held&&f.time>.1)beginReturn();
  else if(f.time>=.32){f.phase='slide';f.time=0;f.balance=.035;f.pitch=TAIL_FLAIR_SLIDE_PITCH;f.exposure=0;}
 }else if(f.phase==='slide'){
  stepFlairBalance(f,rail,dt);
  m.u=FACE_MAX;m.heading=-Math.PI/2+clamp(f.balance,-1.1,1.1)*.24;
  f.weight=1;f.pitch=TAIL_FLAIR_SLIDE_PITCH;f.exposure=0;
  if(f.dangerTime>.12){f.phase='failed';m.reason='Tail flair lost balance — keep the pointer centred or release Circle sooner.';}
  else if(!held)beginReturn();
 }else if(f.phase==='reentry'){
  const progress=smooth(f.time/.58);
  m.heading=angle(f.entryHeading+angle(f.exitHeading-f.entryHeading)*progress);
  m.u=f.entryU+(.224-f.entryU)*progress;
  f.weight=f.returnWeight*(1-progress);f.pitch=f.returnPitch*(1-progress);f.exposure=f.returnExposure*(1-progress);
  if(f.time>=.58){f.phase='landed';f.weight=0;f.pitch=0;f.exposure=0;resetLipCarve(m.lipCarve);}
 }
 const c=faceContact(m.x,m.u,time,s);
 const height=Math.max(.4,Math.abs(c.position.y-sampleTravellingWave(m.x,0,time,s)[1]));
 const maxExposure=Math.min(.75,.15*height/(BOARD.length*Math.max(.2,c.across.y)));
 if(tailFlairActive(f))Object.assign(m.lipCarve,{active:true,contact:'partial',overrun:false,exposure:Math.min(maxExposure,f.exposure),support:.55,ghostHeight:Math.min(.15,f.exposure*BOARD.length*Math.max(.2,c.across.y)/height)});
 // Travel remains along the crest while the board points across that motion.
 // On reentry the velocity smoothly realigns with the nose, recovering rail bite.
 const travelAngle=f.phase==='reentry'?f.exitHeading*smooth(f.time/.58):f.phase==='landed'?f.exitHeading:0;
 const speedTarget=Math.max(6.5,f.entrySpeed*(f.phase==='pivot'?.84:f.phase==='slide'?.68:.78));
 m.speed+=(speedTarget-m.speed)*(1-Math.exp(-dt/.22));
 m.velocityAlong=m.speed*Math.cos(travelAngle);m.velocityAcross=m.speed*Math.sin(travelAngle);
 m.course=travelAngle;m.x+=c.along.x*m.velocityAlong*dt;
 m.bank=-.18+clamp(f.balance,-1,1)*.22;m.lean=-.5+clamp(f.balance,-1,1)*.22;
 m.compression=.86;m.rearLoad=.82;m.pressure=rail;m.power=0;m.grab=0;m.pigdog=false;
 m.yawRate=0;m.gripUsage=.65;m.slipTime=0;m.recovery=m.u>.255?'lip':'face';
 m.age+=dt;m.distance+=m.speed*dt;
 const last=m.path.at(-1);if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,spray:f.phase==='pivot'?1:.65});if(m.path.length>128)m.path.shift();}
 return true;
}
