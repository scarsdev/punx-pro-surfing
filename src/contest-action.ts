import {smooth,peelPosition,waveLifecycle,type WaveSettings} from './wave';
import {contestMoveAt,type ContestRide} from './contest-plan';
/** Continuous contact/flight path for a seeded background ride. The same
 * maneuver durations, spins and landing outcomes are used by the judges. */
export function contestAction(ride:ContestRide,elapsed:number,time:number,s:WaveSettings){
 const age=elapsed-ride.start,move=contestMoveAt(ride,elapsed);
 let u=.19,depth=-3,bank=0,heading=0,height=0,spin=0,grab=0,landing=0,failed=false,airProgress=0;
 for(const m of ride.moves){
  const t=age-m.start;
  if(m.kind==='barrel')depth+=8*smooth(-1,0,t)*(1-smooth(m.duration,m.duration+1,t));
  if(m.kind==='turn'&&t>=0&&t<m.duration){const phase=t/m.duration;u+=.042*Math.sin(phase*Math.PI*2);bank=.48*Math.sin(phase*Math.PI*2);heading=.38*Math.sin(phase*Math.PI*2);}
  if(m.kind==='air'){
   u+=.085*smooth(-1,0,t)*(1-smooth(0,m.duration,t));
   if(t>=0&&t<m.duration){airProgress=t/m.duration;height=4*m.height*airProgress*(1-airProgress);spin=m.spin*smooth(0,1,airProgress);grab=smooth(.03,.18,airProgress)*(1-smooth(.72,.94,airProgress));}
   if(t>=m.duration&&t<m.duration+.6){landing=(t-m.duration)/.6;spin=m.spin+(Math.ceil(m.spin/(2*Math.PI))*2*Math.PI-m.spin)*smooth(0,1,landing);}
   if(t>=m.duration&&!m.landed)failed=true;
  }
 }
 const x=peelPosition(waveLifecycle(time,s).peelTime,s)-depth;
 const recent=ride.moves.find(m=>age>=m.start+m.duration&&age<m.start+m.duration+2);
 return {age,x,u,bank,heading,height,spin,grab,landing,failed,airProgress,
  label:failed?'Wipeout':move?.label??(recent?`${recent.label} · landed`:'Driving down the line'),air:move?.kind==='air'};
}
