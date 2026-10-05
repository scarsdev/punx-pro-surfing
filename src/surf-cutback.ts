import {faceContact} from './surf-contact';
import {resetLipCarve} from './surf-lip-carve';
import {reoLipU} from './surf-backside-reo';
import type {WaveSettings} from './wave';
import type {DynamicRide} from './surf-dynamics';
import type {TailFlairState} from './surf-tail-flair';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const smooth=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
/** Cubic Hermite 0 -> 1 over p (0-1), leaving at slope s0 and arriving at s1. */
const hermite=(p:number,s0:number,s1:number)=>{p=clamp(p,0,1);const p2=p*p,p3=p2*p;return (p3-2*p2+p)*s0+(3*p2-2*p3)+(p3-p2)*s1;};

/** Frontside and backside roundhouse cutbacks, from the player's clips (Oct
 * 2026, ~/Downloads/FS cutback.mp4 and backside cutback.mp4), the board's
 * path tracked frame by frame (height up the face: crest 1, bottom 0; heading
 * on the face). Circle out on the face going down the line: the rider lays over onto
 * the top-turn rail (the heels frontside, the toes backside) and carves a long
 * arc back toward the curl:
 *
 *   s     height  heading   the clips
 *   0     .66     +.15      over the top of the shoulder, still along the line
 *   .4    .58     -.35      slow at first, the rail biting
 *   .6    .45     -1.0      then round hard (~3 rad/s), spray arcing up off the tail
 *   .8    .30     -1.6      nose straight down the face
 *   1.05  .15     -3.1      at the bottom, pointing back at the curl
 *   +.3   .15-.2  -3.3      driving at the foam
 *   +.4   .8      -4.6      up into the whitewater, board pointing up it: the rebound
 *   +.35  .32     -6.6      knocked round by it, back down the line, crossing
 *                           the drive's track (the figure 8), into the next turn
 *
 * The rebound always comes (the player's: without it the move was a C,
 * ending at the bottom pointing at the pocket, and turning back down from
 * there took him into the flats): off the whitewater where it has reached
 * him, else off the face where the foam line would be.
 * Kinematic like the other shaped moves, but the board travels the arc at its
 * speed, so the turn has real width. Wave-local heading: 0 down the line,
 * +pi/2 straight up the face; it always turns the top-turn way (heading
 * decreasing). */
export const CUTBACK={
 /** A Circle press on the face (u) at least this high and this far under the lip... */minU:.19,belowLip:.008,
 /** ...travelling along the line (heading, rad; climbing steeply at the lip is the snap or reo)... */minHeading:-.5,maxHeading:.85,
 /** ...at least this fast (m/s). */minSpeed:7.5,
 /** The arc (s), from the entry heading round to pointing back at the curl:
  * leaving slow (slope, times the mean rate) over the top, still turning at
  * the bottom as he drives off it. */arc:1.05,arcIn:.35,arcOut:.8,
 /** Height (shares of the face) it rises over the top first, then where the arc bottoms out. */crestRise:.02,low:.15,
 /** Speed through the arc, as a share of the entry speed (it bleeds a little). */bleed:.8,
 /** Driving at the foam (s), the nose lifting this far (rad) toward it, rising to this height. */drive:.3,driveLift:.22,driveHigh:.2,
 /** The rebound, always (the roundhouse's second loop of the figure 8: off
  * the whitewater where it has reached him, else off the face where the foam
  * line would be; ending after the drive left him pointing at the pocket at
  * the bottom, and turning back down from there took him into the flats): up
  * into the foam (s) to this height, board pointing up it; then knocked round
  * (s) back down the line, crossing the drive's track, this far past along the
  * line (rad) down the face, to this height, flowing into the next turn. */climb:.4,foamHigh:.82,knock:.45,exitHigh:.32,exitTurn:.3,
 /** Top-turn rail roll (rad) through the arc, the drive and the rebound. */railArc:.6,railDrive:.35,railRebound:.5,
 /** Speed (m/s) at least, riding away. */exitSpeed:9,
};
/** The u at a share of the face's height on this wave at x (0 bottom, 1 crest line). */
export function cutbackShareU(x:number,time:number,s:WaveSettings,share:number){
 const y=(u:number)=>faceContact(x,u,time,s).position.y,base=y(1/7),height=Math.max(.1,y(2/7)-base);
 for(let k=2/7;k>1/7;k-=.002)if((y(k)-base)/height<=share)return k;
 return 1/7;
}
/** The face height share at u. */
export function cutbackShare(x:number,time:number,s:WaveSettings,u:number){
 const y=(v:number)=>faceContact(x,v,time,s).position.y,base=y(1/7);
 return (y(u)-base)/Math.max(.1,y(2/7)-base);
}
/** The spray (same meaning as SNAP_RELEASE_SPRAY): the bottom turn's curtain
 * and a few droplets off the rail, and the streaky thrown mass
 * (surf-spray-cloud.ts) swept round off the outside of the turn: the big
 * arcing fan in the backside clip. */
export const CUTBACK_SPRAY={curtainLoad:1.5,dropletLoad:.3,density:.5,dropletSize:.35,cloud:.85,tailArm:.85};
/** Can a Circle press start a cutback here? (The caller has checked it is
 * grounded and not mid-move.) */
export function cutbackEligible(m:DynamicRide,time:number,s:WaveSettings){
 const C=CUTBACK;
 if(m.speed<C.minSpeed||m.u<C.minU||m.barrel.inside||m.lipCarve.active)return false;
 if(m.heading<C.minHeading||m.heading>C.maxHeading||m.velocityAcross>m.speed*.75)return false;
 return m.u<=reoLipU(m.x,time,s,m.u)-C.belowLip;
}
export function startCutback(m:DynamicRide,fresh:TailFlairState,time:number,s:WaveSettings){
 const C=CUTBACK,top=cutbackShare(m.x,time,s,m.u);
 Object.assign(m.tailFlair,fresh,{phase:'pivot',mode:'cutback',yawDir:-1,id:m.tailFlair.id+1,entryHeading:m.heading,entryU:m.u,entrySpeed:m.speed,startSpeed:m.speed,
  exitHeading:-Math.PI-C.driveLift,heading:m.heading,travel:m.course,releaseRequired:false,extra:0,quality:1,
  backside:m.backside,peakU:cutbackShareU(m.x,time,s,Math.min(.98,top+C.crestRise)),pathU:[cutbackShareU(m.x,time,s,C.low),cutbackShareU(m.x,time,s,C.driveHigh),cutbackShareU(m.x,time,s,C.foamHigh)],rebound:false});
 resetLipCarve(m.lipCarve);m.barrelLine.strength=0;m.barrelLine.u=null;
 return true;
}

/** The cutback clip timeline (s): the arc, the drive at the foam, the rebound
 * (knocked round off the whitewater), or without one the ride out. */
export const CUTBACK_CLIP={arc:1.05,drive:.4,rebound:.75};
export function cutbackClip(f:TailFlairState){
 const C=CUTBACK,K=CUTBACK_CLIP;
 if(f.phase==='pivot')return {time:K.arc*clamp(f.time/C.arc,0,1),slide:0};
 if(f.phase==='slide')return {time:K.arc+K.drive*clamp(f.slideTime/C.drive,0,1),slide:0};
 const r=f.phase==='reentry'?clamp(f.time/(C.climb+C.knock),0,1):1;
 return {time:K.arc+K.drive+(f.rebound||f.phase==='reentry'?K.rebound*r:0),slide:0};
}
/** 0-1 how hard spray is thrown off the rail: building as it bites, strongest
 * round the bottom of the arc, again up into the foam. */
export function cutbackFan(f:TailFlairState){
 const C=CUTBACK;
 if(f.phase==='pivot'){const g=f.time/C.arc;return .35+.65*smooth((g-.15)/.35);}
 if(f.phase==='slide')return 1-.5*smooth(f.slideTime/C.drive);
 if(f.phase==='reentry'){const t=f.time;return t<C.climb?.5+.5*smooth(t/C.climb):1-smooth((t-C.climb)/C.knock);}
 return 0;
}
/** Top-turn rail roll (rad). */
export function cutbackRail(f:TailFlairState){
 const C=CUTBACK;
 if(f.phase==='pivot')return C.railArc*smooth(f.time/C.arc/.25);
 if(f.phase==='slide')return C.railArc+(C.railDrive-C.railArc)*smooth(f.slideTime/C.drive);
 if(f.phase==='reentry')return f.time<C.climb?C.railDrive+(C.railRebound-C.railDrive)*smooth(f.time/C.climb):C.railRebound*(1-smooth((f.time-C.climb)/C.knock));
 return 0;
}
/** 0-1 how fully the shaped-move board frame owns the board: in off the ride's
 * own frame, back out at the end. */
export function cutbackFrameWeight(f:TailFlairState){
 const C=CUTBACK;
 if(f.phase==='pivot')return smooth(f.time/.12);
 if(f.phase==='slide')return f.rebound?1:1-smooth((f.slideTime/C.drive-.7)/.3);
 if(f.phase==='reentry')return 1-smooth((f.time/(C.climb+C.knock)-.8)/.2);
 return 0;
}

/** One step: heading and face height follow the clips' path while the board
 * travels the arc at its speed. */
export function stepCutback(m:DynamicRide,f:TailFlairState,rail:number,dt:number,time:number,s:WaveSettings){
 const before=m.heading,C=CUTBACK,[lowU,driveU,foamU]=f.pathU??[.16,.17,.26];
 let speed=f.entrySpeed,heading=m.heading;
 if(f.phase==='pivot'){
  const g=clamp(f.time/C.arc,0,1),start=f.entryHeading,end=-Math.PI;
  heading=start+(end-start)*hermite(g,C.arcIn,C.arcOut);
  // Over the top first (a touch higher), then down the face to the bottom.
  const rise=Math.sin(Math.PI*clamp(g/.4,0,1));
  m.u=f.entryU+((f.peakU??f.entryU)-f.entryU)*rise+(lowU-f.entryU)*Math.pow(smooth((g-.2)/.8),1.15);
  speed=f.entrySpeed*(1-(1-C.bleed)*smooth(g));
  f.weight=smooth(g/.2);
  if(f.time>=C.arc){f.phase='slide';f.time=0;f.slideTime=0;f.entryU=m.u;}
 }else if(f.phase==='slide'){
  f.slideTime+=dt;
  // Driving at the foam, the nose lifting toward it, speed coming back.
  const p=clamp(f.slideTime/C.drive,0,1);
  heading=-Math.PI-C.driveLift*smooth(p);
  m.u=f.entryU+(driveU-f.entryU)*smooth(p);
  speed=f.entrySpeed*(C.bleed+(.95-C.bleed)*smooth(p));
  f.weight=1;
  if(p>=1){
   // Whitewater in reach back toward the pocket: the rebound; else he rides it out.
   // The roundhouse always comes back round: off the whitewater where it has
   // reached him, else off the face where the foam line would be.
   f.rebound=true;
   // (peakU now holds where the knock round drops him.)
   if(f.rebound){f.phase='reentry';f.time=0;f.entryU=m.u;f.entryHeading=heading;f.entrySpeed=speed;f.peakU=cutbackShareU(m.x,time,s,C.exitHigh);}
   else{f.phase='landed';f.weight=0;f.exitHeading=heading;}
  }
 }else if(f.phase==='reentry'){
  if(f.time<C.climb){
   // Up into the whitewater, board pointing up it.
   const q=f.time/C.climb;
   heading=f.entryHeading+(-1.5*Math.PI-.1-f.entryHeading)*hermite(q,1,.6);
   m.u=f.entryU+(foamU-f.entryU)*smooth(q);
   speed=f.entrySpeed*(1-.2*smooth(q));
  }else{
   // Knocked round by it, back down the line and dropping.
   const q=clamp((f.time-C.climb)/C.knock,0,1),from=-1.5*Math.PI-.1,to=-2*Math.PI-C.exitTurn;
   heading=from+(to-from)*hermite(q,1.2,.2);
   m.u=foamU+((f.peakU??foamU)-foamU)*smooth(q);
   speed=f.entrySpeed*.8+(Math.max(C.exitSpeed,(f.startSpeed??0)*.9)-f.entrySpeed*.8)*smooth(q);
  }
  f.weight=1-smooth((f.time-C.climb-C.knock*.6)/(C.knock*.4));
  if(f.time>=C.climb+C.knock){f.phase='landed';f.weight=0;f.exitHeading=angle(heading);}
 }
 m.heading=angle(heading);f.heading=m.heading;f.extra=Math.max(0,-heading-Math.PI);f.pitch=0;f.exposure=0;
 if(m.lipCarve.active)resetLipCarve(m.lipCarve);
 // The board runs the arc along its heading (the face height is the path's).
 const along=speed*Math.cos(m.heading),across=speed*Math.sin(m.heading);
 m.velocityAlong=along;m.velocityAcross=across;m.speed=speed;m.course=m.heading;
 const c=faceContact(m.x,m.u,time,s);m.x+=c.along.x*along*dt;
 // The top-turn rail (negative bank), leaned into hard and compressed.
 const rail01=cutbackRail(f)/C.railArc;
 m.bank=-.62*rail01;m.lean=m.bank*1.45;
 m.compression=.7+.25*rail01;m.rearLoad=f.phase==='pivot'?.7:.55;
 m.pressure=rail;m.power=0;m.grab=0;m.pigdog=false;
 m.yawRate=f.phase==='landed'?0:angle(m.heading-before)/dt;
 m.gripUsage=.7;m.slipTime=0;m.recovery='face';
 m.age+=dt;m.distance+=m.speed*dt;
 const last=m.path.at(-1);if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,spray:.6*rail01});if(m.path.length>128)m.path.shift();}
 return true;
}
