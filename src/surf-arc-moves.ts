import {faceContact} from './surf-contact';
import {resetLipCarve} from './surf-lip-carve';
import {reoLipU} from './surf-backside-reo';
import {cutbackRefusal} from './surf-cutback';
import {sampleTravellingWave,type WaveSettings} from './wave';
import type {DynamicRide} from './surf-dynamics';
import type {TailFlairState} from './surf-tail-flair';

/** The □ + △ turn moves (the user, Oct 18 2026: "the two button hold tricks that arent active yet", KSPS's face moves
 * STAB never had): Gouge, Revert Cutback, Rebound, Tail Chuck and Layback Slide. Each is a lip-move mode ('arc') that
 * owns the board's motion while it runs, as the cutback does: the heading carried round the top-turn way through a few
 * legs, the board going (or skidding) where it points across the face, speed bled and won back, the rail leaned; then
 * the ride is handed back. Their bodies are STAB's own clips (FaceTrick_<id>, tools/stab-tricks/moves.py).
 * Headings are wave-local: 0 down the line, +pi/2 straight up the face, -pi back at the curl. */
export type ArcMoveId='gouge'|'revert-cutback'|'rebound'|'tail-chuck'|'layback-slide';
interface ArcLeg {
 /** Where the heading ends (absolute: the short way there, or `around` the top-turn way however far that is) or how
  * far it turns (rad, the top-turn way). */
 to?:number;around?:boolean;turn?:number;
 /** Seconds; the share of the entry speed held at the leg's end; the rail leaned (bank); 0-1 how far the board skids
  * (its travel lagging where it points: the tail let go); how loaded the legs are. */
 time:number;speed:number;bank:number;skid?:number;compression?:number;
}
interface ArcMove {name:string;
 /** Where it starts: on the open face carving, at the lip coming up to it, or where a cutback could start. */
 from:'face'|'lip'|'cutback';legs:readonly ArcLeg[]}
export const ARC_MOVES:Record<ArcMoveId,ArcMove>={
 // A deep, hard carve high on the face, the rail buried: up and round and back down, a wall of spray.
 // (Started climbing; it comes round to a line back down the face, however steep the climb was.)
 gouge:{name:'Gouge',from:'face',legs:[{to:-1.15,around:true,time:.66,speed:.86,bank:-.62,compression:.88},{to:-.65,time:.34,speed:.92,bank:-.3,compression:.6}]},
 // The cutback, then the tail lets go and the board spins on round on the water to point down the line again.
 'revert-cutback':{name:'Revert Cutback',from:'cutback',legs:[
  {to:-Math.PI+.05,around:true,time:.82,speed:.84,bank:-.62,compression:.82},
  {to:.05,around:true,time:.5,speed:.6,bank:-.15,skid:.85,compression:.55},
  {to:-.22,time:.32,speed:.78,bank:-.2,skid:.3,compression:.6}]},
 // The cutback, on round into the foam (up the face, into the whitewater) and bounced back down off it.
 rebound:{name:'Rebound',from:'cutback',legs:[
  {to:-Math.PI+.05,around:true,time:.82,speed:.84,bank:-.62,compression:.82},
  {to:Math.PI/2-.25,around:true,time:.32,speed:.7,bank:-.5,skid:.25,compression:.85},
  {to:-.8,around:true,time:.46,speed:1,bank:-.4,compression:.7}]},
 // At the lip, the tail flicked out hard and the board thrown down the face, sliding, then biting again.
 'tail-chuck':{name:'Tail Chuck',from:'lip',legs:[{to:-Math.PI/2-.2,around:true,time:.28,speed:.8,bank:-.5,skid:.6,compression:.9},{to:-1.2,time:.35,speed:.95,bank:-.25,skid:.2,compression:.65}]},
 // At the lip, laid back onto the face as the tail slides out way past straight down, then pulled back round.
 'layback-slide':{name:'Layback Slide',from:'lip',legs:[
  {to:-Math.PI/2-.9,around:true,time:.45,speed:.66,bank:-.55,skid:.75,compression:.8},
  {turn:0,time:.25,speed:.6,bank:-.5,skid:.8,compression:.8},
  {to:-1.3,time:.4,speed:.9,bank:-.25,skid:.3,compression:.65}]},
};
export const isArcMove=(id:string|undefined):id is ArcMoveId=>!!id&&id in ARC_MOVES;
/** The whole move's length (s): its clip's length. */
export const arcMoveDuration=(id:ArcMoveId)=>ARC_MOVES[id].legs.reduce((sum,l)=>sum+l.time,0);
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const smooth=(v:number)=>{const t=clamp(v,0,1);return t*t*(3-2*t);};
/** How far (rad, > 0) the heading turns the top-turn way (decreasing) from `from` to reach `to`. */
const topTurnTo=(from:number,to:number)=>{let d=angle(from-to);if(d<=1e-3)d+=Math.PI*2;return d;};
/** Why an arc move can't start here (undefined: it can). */
export function arcMoveRefusal(m:DynamicRide,id:ArcMoveId,time:number,s:WaveSettings){
 const move=ARC_MOVES[id];
 if(m.aerial.phase!=='grounded'||m.reason)return 'not riding';
 if(m.takeoff&&m.takeoff.phase!=='riding')return 'taking off';
 if(m.barrel.inside)return 'in the tube';
 if(move.from==='cutback')return cutbackRefusal(m,time,s);
 if(move.from==='lip'){
  if(m.speed<7)return 'too slow';
  if(m.u<.215)return 'not up at the lip';
  if(m.velocityAcross<m.speed*.45)return 'not climbing';
  return undefined;
 }
 if(m.speed<6.5)return 'too slow';
 if(m.u<.165||m.u>.25)return 'off the face';
 if(m.heading<.15||m.heading>1.5)return 'not climbing the face';
 return undefined;
}
export function startArcMove(m:DynamicRide,fresh:TailFlairState,id:ArcMoveId,time:number,s:WaveSettings){
 if(arcMoveRefusal(m,id,time,s)!==undefined)return false;
 Object.assign(m.tailFlair,fresh,{phase:'pivot',mode:'arc',arcMove:id,id:m.tailFlair.id+1,entryHeading:m.heading,entryU:m.u,entrySpeed:m.speed,
  heading:m.heading,travel:m.course,yawDir:-1,arcLeg:0,arcLegAt:0,arcFrom:m.heading,arcFromSpeed:m.speed,arcFromBank:m.bank,releaseRequired:false,startSpeed:m.speed,backside:!!m.backside});
 resetLipCarve(m.lipCarve);m.barrelLine.strength=0;m.barrelLine.u=null;
 return true;
}
/** One step: the heading follows the leg under way, the board carving (or skidding) across the face at its speed. */
export function stepArcMove(m:DynamicRide,f:TailFlairState,rail:number,dt:number,time:number,s:WaveSettings){
 const move=f.arcMove?ARC_MOVES[f.arcMove]:undefined;
 if(!move){f.phase='failed';f.weight=0;return false;}
 const before=m.heading;
 let leg=move.legs[f.arcLeg??0];
 let p=(f.time-(f.arcLegAt??0))/leg.time;
 // On to the next leg (a step's time past one leg's end carries into the next).
 while(p>=1&&(f.arcLeg??0)<move.legs.length-1){
  const done=leg,from=f.arcFrom??m.heading;
  f.arcFrom=done.to!==undefined?from-(done.around?topTurnTo(from,done.to):angle(from-done.to)):from-(done.turn??0);
  f.arcFromSpeed=(f.startSpeed??f.entrySpeed)*done.speed;f.arcFromBank=done.bank;
  f.arcLegAt=(f.arcLegAt??0)+done.time;f.arcLeg=(f.arcLeg??0)+1;
  leg=move.legs[f.arcLeg];p=(f.time-f.arcLegAt)/leg.time;
 }
 const from=f.arcFrom??m.heading,sweep=leg.to!==undefined?leg.around?topTurnTo(from,leg.to):angle(from-leg.to):leg.turn??0,e=smooth(p);
 const heading=from-sweep*e;
 const entry=f.startSpeed??f.entrySpeed,legSpeed=f.arcFromSpeed??entry;
 const speed=legSpeed+(entry*leg.speed-legSpeed)*e;
 // The board goes where it points, or skids on where it was going while the tail is loose.
 const lag=(leg.skid??0)>0?.06+.3*(leg.skid??0):.03;
 const travel=(f.travel??m.course)+angle(heading-(f.travel??m.course))*(1-Math.exp(-dt/lag));
 f.travel=travel;f.slideTime=f.time;f.weight=smooth(f.time/.15);f.heading=angle(heading);
 m.heading=angle(heading);
 if(p>=1&&(f.arcLeg??0)>=move.legs.length-1){f.phase='landed';f.weight=0;f.exitHeading=m.heading;}
 // Across the face through its own x/u Jacobian, as the ride integrates it (surf-cutback.ts).
 const course=angle(travel),along=speed*Math.cos(course),across=speed*Math.sin(course);
 m.velocityAlong=along;m.velocityAcross=across;m.speed=speed;m.course=course;
 const c=faceContact(m.x,m.u,time,s),d=.0001,hi=sampleTravellingWave(m.x,m.u+d,time,s),lo=sampleTravellingWave(m.x,m.u-d,time,s);
 const tx=(hi[0]-lo[0])/(2*d),ty=(hi[1]-lo[1])/(2*d),tz=(hi[2]-lo[2])/(2*d);
 const du=across/Math.max(1,tx*c.across.x+ty*c.across.y+tz*c.across.z);
 m.x+=(c.along.x*along+c.across.x*across-tx*du)*dt;
 m.u=clamp(m.u+du*dt,1/7+.005,reoLipU(m.x,time,s,m.u));
 const bank=(f.arcFromBank??0)+(leg.bank-(f.arcFromBank??0))*smooth(p/.5);
 m.bank=f.phase==='landed'?bank*.5:bank;m.lean=m.bank*1.45;m.compression=leg.compression??.7;
 m.rollRate=0;m.rearLoad=(leg.skid??0)>.4?.75:.6;
 m.pressure=rail;m.power=0;m.grab=0;m.pigdog=false;
 m.yawRate=f.phase==='landed'?0:angle(m.heading-before)/dt;
 m.gripUsage=(leg.skid??0)>.4?1:.75;m.slipTime=0;m.recovery='face';
 m.age+=dt;m.distance+=m.speed*dt;
 const last=m.path.at(-1);if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,spray:Math.min(1,Math.abs(m.bank)/.62+(leg.skid??0))});if(m.path.length>128)m.path.shift();}
 return true;
}
/** How hard the move throws spray now (0-1): the rail buried in a carve, the tail let go in a slide. */
export function arcMoveFan(f:TailFlairState){
 const move=f.arcMove?ARC_MOVES[f.arcMove]:undefined;if(!move||f.phase!=='pivot')return 0;
 const leg=move.legs[f.arcLeg??0],p=clamp((f.time-(f.arcLegAt??0))/leg.time,0,1);
 return clamp(Math.abs(leg.bank)/.62*.7+(leg.skid??0)*.6,0,1)*Math.sin(Math.PI*Math.min(1,.15+p*.85));
}
