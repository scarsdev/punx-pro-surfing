import {Matrix4,Quaternion,Vector3} from 'three';
import {faceContact,FACE_MAX} from './surf-contact';
import {resetLipCarve} from './surf-lip-carve';
import {boardBottom} from './surf-board';
import {shoalExtent,sectionLeadAt} from './line-sections';
import {breakDistance,breakFrontAt,impactAge,sampleTravellingWave,sectionAhead,waveLifecycle,type WaveSettings} from './wave';
import {FLOATER,LIP_IMPACT,faceUAt,fallGround,floaterLanding,lipFall,lipReach,lipUnder,sectionTop} from './surf-floater';
import type {DynamicRide} from './surf-dynamics';
import type {TailFlairState} from './surf-tail-flair';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const smooth=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
/** Cubic Hermite 0 -> 1 over p (0-1), leaving at slope s0 and arriving at s1 (of the mean rate). */
const hermite=(p:number,s0:number,s1:number)=>{p=clamp(p,0,1);const p2=p*p,p3=p2*p;return (p3-2*p2+p)*s0+(3*p2-2*p3)+(p3-p2)*s1;};

/** The closeout turn (user, 1 Nov 2026, with a photo of a natural-footer's frontside hit on a right): a section
 * down the line closes out in front of the rider (line-sections.ts). Instead of floating it, airing it or racing
 * for its backdoor, he hits the apex of its lip as it newly pitches, projects off it out toward the beach with the
 * lip, lands standing over the middle of the board, and uses the momentum to carry on past the section and surf the
 * rest of the wave. Frontside for now (a natural-footer on a right, a goofy-footer on a left: the stance mirrors
 * it); backside later.
 *
 * Square at the lip, as for the re-entry: climbing at a section whose lip is pitching at the rider's column, the
 * re-entry is this move instead (the re-entry there was ridden back down a face about to be landed on).
 * - pivot, the hit: one swing from the climb up through along the crest and on round to the nose pointing at the
 *   beach (`aim` toward down the line), the board up onto the apex of the lip as it comes round, on the lip's face;
 * - slide, the projection: off the lip with it, out toward the beach (the projection's own speed, or the lip's
 *   throw, whichever is further), falling as heavily as the floater's fall (lipFall), held up by the lip's outer face
 *   while it is under the board;
 * - reentry, the landing: in front of the lip, centred over the board, absorbed deep, the nose coming round down the
 *   line, riding on at the speed brought into it.
 * The landing follows the floater's rules (floaterLanding: the user's): made beach side of the lip, before or clear
 * of its explosion; still up on it as it connects, short of it or in its explosion is a wipeout. The skill is the
 * timing: the hit graded on how the lip at the rider's column had pitched (breakDistance: it throws from some 16 m
 * before 0, falls from about -5.5 and connects at the contact, 4): the apex newly formed is perfect; feathering or
 * already throwing far out, good; barely started or falling, sloppy (and late it is hard to get out in front). */
export const CLOSEOUT_TURN={
 /** The lip at the rider's column (m past its breaking front) that makes the hit a closeout turn: from `early` to
  * `late`; perfect between `perfect`, good between `good`, sloppy either side of that. */
 early:-13,late:3,perfect:[-7.5,-2.5] as const,good:[-10.5,.5] as const,
 /** The hit (s), the climb's swing round to pointing at the beach `aim` rad off straight down toward down the line:
  * leaving at `load` and arriving at `arrive` times its mean rate; up onto the apex by `apexAt` of it. */
 hit:.36,aim:.32,load:.55,arrive:.7,apexAt:.6,
 /** Off the lip toward the beach (m/s): `outShare` of the speed into it, at least `outMin`; down the line with the lip at
  * `alongShare` of the speed into it; the longest down (s). Straight on out and down off the hit's apex, no pop up off it
  * (user, 4 Nov 2026: it "hops up a tad like the surfer does the turn then jumps up off the lip"). */
 outShare:.4,outMin:3.4,alongShare:.35,dropMax:1.5,
 /** How far the lip throws him out with it, by how it had pitched at the hit (m past its breaking front): from none
  * (`from[0]`, not yet throwing) to all of it (`from[1]`), all of it through to `to[0]`, none again by `to[1]` (falling,
  * already coming down: he hits into its curtain). Carried, he leaves the apex as fast as lands him in front of it
  * (FLOATER.clear beach side of the furthest-thrown lip beside him) by the time it connects or he touches down, up to
  * `rate` m/s on top of his own (a heavy lip throws further, faster: Beran's some 9 m in under a second): one speed out
  * from the apex all the way down (closeoutProjection; user, 4 Nov 2026: pulled out "like a magnet 1m-1.5m" first,
  * then down, it wasn't natural). */
 carry:{from:[-13,-10.5] as const,to:[-1,2.5] as const,rate:9},
 /** Through the hit the board stands on the lip as on a wall, its deck out to the beach tilted up this much (rad: the
  * photo's; the face itself is curling over at the top of a hollow section, and its own facing turned the deck down). */
 wallTilt:.25,
 /** Nose down (rad) riding the lip down at the beach, easing level as the water comes up to it (m above it). Off the
  * lip's wall to level over the first `level` m of the fall (less on a short one: level by the touchdown), so it swings
  * under him as he drops; levelled by the clock (0.18 s) it swung him up off the lip first. */
 pitch:-.5,flare:1.2,level:1.2,
 /** The landing absorbed (s), the nose coming round to `exitHeading` (down the line, toward the beach); the touchdown
  * eased into the ride's own place over `settle` s. */
 absorb:.5,exitHeading:-.4,settle:.3,
 /** Riding on at this share of the speed into it, by the hit's timing, never under `minExit` (m/s). */
 keep:{perfect:1.03,good:.95,sloppy:.82} as const,minExit:8,
 /** After it the section's whitewater can't knock him off while he rides out past the section's end at the exit
  * speed (s, plus `margin`), at least `grace[0]`, at most `grace[1]`. */
 grace:[1.8,4.5] as const,margin:.6,
 /** Square at a closeout comes first (user, 2 Nov 2026: "if the user is hitting square at the closeout the game
  * prioritizes the closeout turn"): pressed anywhere on the face (above `minU`, at `minSpeed` m/s, heading between
  * `heading[0]` and `heading[1]` rad) as the section's lip pitches at the rider, or in his first `covered` s under it.
  * Below the lip or not yet climbing at it, he carves up to it first: the nose up to `climbHeading` (at `turn` rad/s),
  * up the face to `hitU` (at `rise` per s), bleeding `bleed` of his speed, `climbMax` s at most, and only while the
  * lip connects there more than `beforeImpact` s later (the hit and the projection out in front need that: closer, he
  * hits it from where he is). Pressed as it comes (its lip to pitch where he'll be
  * within `soon` s), the press waits for it, `wait` s at most. The carve up is the ride's own bottom turn (the body
  * too: surfer-lab, closeoutClimbing), its rail set to `bank` (lean, compression and rail pressure as the dynamics'
  * own bottom turn has them). */
 lead:{minU:.06,minSpeed:6,heading:[-1.2,1.5] as const,covered:.35,climbHeading:1.1,turn:4.5,hitU:.25,rise:.4,bleed:.05,climbMax:.32,beforeImpact:1.1,soon:1.2,wait:1.4,
  bank:.65,lean:.95,compression:.62},
};
export type CloseoutTiming='perfect'|'good'|'sloppy';
export const CLOSEOUT_WIPEOUT={
 over:'Still up on the lip as it hit — hit it as it pitches, with speed to get out in front.',
 under:'The lip landed on you — hit the apex sooner and project out toward the beach.',
 explosion:'Landed in the explosion — hit it as it pitches so you land before it detonates.',
};
/** The hit's timing from the lip at the rider's column (m past its breaking front). */
export function closeoutTiming(d:number):CloseoutTiming{
 const C=CLOSEOUT_TURN;
 return d>=C.perfect[0]&&d<=C.perfect[1]?'perfect':d>=C.good[0]&&d<=C.good[1]?'good':'sloppy';
}
/** 0-1 how far the lip throws him out in front of it, from how it had pitched at the hit (CLOSEOUT_TURN.carry). */
export function closeoutCarry(d:number){
 const C=CLOSEOUT_TURN.carry;
 return smooth((d-C.from[0])/(C.from[1]-C.from[0]))*(1-smooth((d-C.to[0])/(C.to[1]-C.to[0])));
}
/** The section closing out at the rider's column, its lip pitching now (line-sections.ts), and how far it has
 * pitched (m past its breaking front); undefined on a face the curl breaks, before a section's lip starts or once it
 * has connected. */
export function closeoutSectionHere(x:number,time:number,s:WaveSettings){
 if(s.secret||!s.profile)return undefined;
 const pt=waveLifecycle(time,s).peelTime,section=sectionAhead(x,pt,s,2,4);
 if(!section||sectionLeadAt(section,x)<=1)return undefined;
 const d=breakDistance(x,pt,s);
 if(d<CLOSEOUT_TURN.early||d>CLOSEOUT_TURN.late||impactAge(x,time,s)>=0)return undefined;
 return {section,d};
}
/** Still carving up to the lip before the hit (CLOSEOUT_TURN.lead): the ride's own bottom turn, body and board. */
export const closeoutClimbing=(f:TailFlairState)=>f.mode==='closeout'&&f.phase==='pivot'&&(f.climb??0)>0;
/** Riding so a closeout turn can start (CLOSEOUT_TURN.lead): frontside, on the board, on the face going down the line
 * or up it, with speed; out of any tube, or only just covered. */
function closeoutRideable(m:DynamicRide){
 const L=CLOSEOUT_TURN.lead;
 if(m.backside||m.aerial.phase!=='grounded'||m.barrel.inside&&m.barrel.time>L.covered)return false;
 return m.u>=L.minU&&m.speed>=L.minSpeed&&m.heading>=L.heading[0]&&m.heading<=L.heading[1];
}
/** Can Square start a closeout turn here: riding (closeoutRideable) at a section's lip as it pitches. */
export function closeoutTurnEligible(m:DynamicRide,time:number,s:WaveSettings){
 return closeoutRideable(m)&&!!closeoutSectionHere(m.x,time,s);
}
/** Is a section coming to close out on him: its lip to pitch where he'll be, riding on as he is, within
 * CLOSEOUT_TURN.lead.soon s? (Square pressed then waits for it.) */
export function closeoutTurnComing(m:DynamicRide,time:number,s:WaveSettings){
 if(!closeoutRideable(m))return false;
 for(let t=.2;t<=CLOSEOUT_TURN.lead.soon+1e-6;t+=.2)if(closeoutSectionHere(m.x+m.velocityAlong*t,time+t,s))return true;
 return false;
}
export function startCloseoutTurn(m:DynamicRide,fresh:TailFlairState,time:number,s:WaveSettings){
 const here=closeoutSectionHere(m.x,time,s);if(!here)return false;
 m.u=Math.min(m.u,FACE_MAX);
 // Below the lip or not yet climbing at it: the carve up to it first, if there's time before the lip connects there.
 const L=CLOSEOUT_TURN.lead,atLip=m.u>=L.hitU-.01&&m.velocityAcross>m.speed*.7;
 let climb=atLip?0:Math.min(L.climbMax,Math.max(Math.max(0,L.climbHeading-m.heading)/L.turn,Math.max(0,L.hitU-m.u)/L.rise));
 climb=Math.min(climb,-impactAge(m.x,time,s)-L.beforeImpact);
 if(climb<.05)climb=0;
 // (Just covered: out from under it again, to hit it.)
 if(m.barrel.inside){const b=m.barrel;b.inside=false;b.danger=0;b.foamDanger=0;b.lipContactTime=0;b.foamPush=0;}
 Object.assign(m.tailFlair,fresh,{phase:'pivot',mode:'closeout',yawDir:-1,id:m.tailFlair.id+1,entryHeading:m.heading,entryU:m.u,entrySpeed:m.speed,startSpeed:m.speed,
  exitHeading:CLOSEOUT_TURN.exitHeading,heading:m.heading,travel:m.course,releaseRequired:false,extra:0,quality:1,backside:!!m.backside,
  timing:closeoutTiming(here.d),lipAt:here.d,carry:Math.max(0,m.velocityAlong),peakU:FACE_MAX,sweep:0,out:0,fallY:undefined,fallV:0,landing:undefined,climb,climbFor:climb,entryBank:m.bank});
 resetLipCarve(m.lipCarve);m.barrelLine.strength=0;m.barrelLine.u=null;
 return true;
}

const height=(x:number,u:number,time:number,s:WaveSettings)=>sampleTravellingWave(x,u,time,s)[1];
const at=(x:number,u:number,time:number,s:WaveSettings)=>new Vector3(...sampleTravellingWave(x,u,time,s));
/** The heading the hit swings round to: the nose at the beach, `aim` toward down the line. */
const aimed=()=>-Math.PI/2+CLOSEOUT_TURN.aim;
/** Seconds of grace from the section's whitewater: to ride out past its end at `speed`. */
function graceFor(x:number,time:number,s:WaveSettings,speed:number){
 const C=CLOSEOUT_TURN,sec=breakFrontAt(x,waveLifecycle(time,s).peelTime,s).section;
 if(!sec)return C.grace[0];
 const [,end]=shoalExtent(sec.shoal);
 return clamp((end-x)/Math.max(6,speed)+C.margin,C.grace[0],C.grace[1]);
}
/** One step. `f.extra` is the board's height off the apex as the projection starts; `f.sweep` 1 once it has landed. */
export function stepCloseoutTurn(m:DynamicRide,f:TailFlairState,rail:number,dt:number,time:number,s:WaveSettings){
 const C=CLOSEOUT_TURN,F=FLOATER,before=m.heading,end=aimed();
 let speed=m.speed,heading=m.heading,along=0,across=0,climbU:number|undefined;
 if(f.phase==='pivot'&&(f.climb??0)>0){
  // The carve up to the lip (pressed below it or not yet climbing at it): the nose up the face and up it, loaded low,
  // the hit's clock held at its start. At the top the hit starts from here, timed by the lip as it is now.
  const L=C.lead;f.time=0;f.climb=Math.max(0,(f.climb??0)-dt);
  const g=smooth(1-(f.climb??0)/Math.max(1e-3,f.climbFor??1));
  heading=f.entryHeading+Math.max(0,L.climbHeading-f.entryHeading)*g;speed=f.entrySpeed*(1-L.bleed*g);
  along=speed*Math.cos(heading);across=speed*Math.sin(heading);climbU=f.entryU+Math.max(0,L.hitU-f.entryU)*g;
  if(!f.climb){
   const here=closeoutSectionHere(m.x,time,s);
   Object.assign(f,{entryHeading:heading,entryU:climbU,entrySpeed:speed,startSpeed:speed,travel:Math.atan2(across,along),carry:Math.max(0,along),entryBank:C.lead.bank});
   if(here){f.timing=closeoutTiming(here.d);f.lipAt=here.d;}
  }
 }else if(f.phase==='pivot'){
  // The hit: one swing from the climb round to the nose at the beach, slow as the rail loads, whipped through the
  // apex; up onto the lip as it comes round, the climb dying, carried a little on down the line.
  const g=clamp(f.time/C.hit,0,1),span=Math.max(.3,f.entryHeading-end);
  heading=f.entryHeading-span*hermite(g,C.load,C.arrive);
  speed=f.entrySpeed*(1-.25*smooth(g));
  along=(f.carry??0)*(1-smooth(g/.8));across=f.entrySpeed*Math.max(0,Math.sin(f.travel??Math.PI/2))*Math.pow(1-smooth(g/C.apexAt),2);
  f.weight=smooth(g/.35);
  if(f.time>=C.hit){
   // Off the apex, from where the hit left the board on it (closeoutApex): on out and down.
   const apex=closeoutApex(m.x,time,s);
   f.phase='slide';f.time=0;f.slideTime=0;f.out=apex.out;f.extra=apex.y;f.fallY=apex.y;f.fallV=0;f.startSpeed=speed;f.peakU=F.tipU;
   f.projection=closeoutProjection(f,m.x,time,s);
  }
 }else if(f.phase==='slide'){
  // Projecting off the apex toward the beach, at the one speed it left with (closeoutProjection: thrown in front of the
  // lip, timed as it pitched), falling all the way: held up on the lip's outer face only while it is under the board
  // (coming down as it does), to the water.
  f.slideTime+=dt;f.controlSum+=dt;heading=end;
  const out=f.projection??Math.max(C.outMin,C.outShare*f.entrySpeed),run=C.alongShare*f.entrySpeed,connecting=impactAge(m.x,time,s);
  f.out=(f.out??0)+out*dt;
  const was=f.fallY??f.extra??0,held=lipUnder(m.x,f.out,time,s);
  f.fallV=(f.fallV??0)+lipFall(f.fallV??0)*dt;let y=was-f.fallV*dt;
  if(y<held){y=Math.min(was,held);f.fallV=Math.max(0,(was-y)/dt);}
  const water=height(m.x,F.exitU,time,s);
  f.fallY=Math.max(water,y);f.fallTo=water;
  along=run;across=-out;speed=Math.hypot(along,across);
  const ground=fallGround(f,m.x,time,s);
  // As the lip connects under him he must be out in front of it; clear of it, he comes on down in front of the
  // explosion (as long as he keeps ahead of it), judged again as he lands.
  const judged=connecting>=0&&connecting<LIP_IMPACT.delay,down=ground.y<=water+.3||f.slideTime>=C.dropMax;
  if(judged||down){
   const landing=floaterLanding(m.x,f.out??0,time,s);
   if(landing!=='clear'){f.phase='failed';m.reason=CLOSEOUT_WIPEOUT[landing];return true;}
  }
  if(down){
   f.peakU=faceUAt(m.x,f.out??0,time,s);
   f.landing=ground.sub(at(m.x,f.peakU,time,s)).toArray();
   f.phase='reentry';f.time=0;f.sweep=1;
  }
 }else if(f.phase==='reentry'){
  // The landing: centred over the board, absorbed deep, the nose coming round down the line, riding on.
  const r=clamp(f.time/C.absorb,0,1);
  heading=end+(C.exitHeading-end)*smooth(r);
  speed=Math.max(C.minExit,f.entrySpeed*C.keep[(f.timing as CloseoutTiming|undefined)??'good']);
  along=speed*Math.cos(heading);across=speed*Math.sin(heading);
  if(r>=1){f.phase='landed';f.weight=0;f.exitHeading=heading;m.barrel.floatGrace=graceFor(m.x,time,s,speed);}
 }
 // (The ride's own face position: up to the crest line through the hit, then where it is handed back.)
 const from=Math.min(FACE_MAX,f.entryU);
 m.u=climbU??(f.phase==='pivot'?from+(FACE_MAX-from)*smooth(f.time/(C.hit*C.apexAt)):Math.min(FACE_MAX,f.peakU??FACE_MAX));
 m.heading=angle(heading);f.heading=m.heading;f.pitch=0;f.exposure=0;
 if(m.lipCarve.active)resetLipCarve(m.lipCarve);
 m.velocityAlong=along;m.velocityAcross=across;m.speed=Math.max(speed,Math.hypot(along,across));m.course=Math.atan2(across,along);
 const c=faceContact(m.x,m.u,time,s);m.x+=c.along.x*along*dt;
 const absorbing=f.phase==='reentry'||f.phase==='landed';
 // Carving up to it on the bottom turn's rail (its body: closeoutClimbing); the rail brought in eased off through the
 // hit, exploding up through it, tall over the board off the lip, folded deep landing.
 if(climbU!==undefined){
  const g=smooth(1-(f.climb??0)/Math.max(1e-3,f.climbFor??1));
  m.bank=(f.entryBank??0)+(C.lead.bank-(f.entryBank??0))*Math.min(1,g*2);m.lean=C.lead.lean*Math.min(1,m.bank/C.lead.bank);m.compression=C.lead.compression;
  m.rollRate=0;m.rearLoad=.5;m.pressure=1;m.power=0;m.grab=0;m.pigdog=false;
 }else{
  m.bank=f.phase==='pivot'?(f.entryBank??0)*(1-smooth(f.time/C.hit)):0;m.lean=m.bank*1.4;
  m.compression=f.phase==='pivot'?.85-.25*smooth((f.time/C.hit-.4)/.6):f.phase==='slide'?.55:absorbing?.95-.3*smooth(f.time/C.absorb):.6;
  m.rollRate=0;m.rearLoad=f.phase==='pivot'?.75:.5;m.pressure=rail;m.power=0;m.grab=0;m.pigdog=false;
 }
 m.yawRate=f.phase==='landed'?0:angle(m.heading-before)/dt;
 m.gripUsage=.3;m.slipTime=0;m.recovery=f.phase==='pivot'?'lip':'face';
 m.age+=dt;m.distance+=m.speed*dt;
 const last=m.path.at(-1);if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,spray:closeoutFan(f)*.6});if(m.path.length>128)m.path.shift();}
 return true;
}

/** The apex of the hit, where it leaves the board on the lip: up to `out` m beach side of the crest line (at most 1.2,
 * onto the top of the lip: sectionTop), `y` m high (a little over the lip's top, or the crest's). The projection starts
 * there. */
export function closeoutApex(x:number,time:number,s:WaveSettings){
 const top=sectionTop(x,time,s);
 return {out:Math.min(1.2,top.out),y:Math.max(top.y,height(x,2/7,time,s))+.15};
}
/** How fast he goes out toward the beach off the apex (m/s), the one speed all the way down: his own projection
 * (`outShare` of the speed into the hit, at least `outMin`), or, as far as the lip carries him (closeoutCarry), as fast as
 * lands him FLOATER.clear beach side of the furthest-thrown lip beside him when it connects or he touches down,
 * whichever comes first, and keeps his fall clear of the lip's outer face all the way (riding down it, the fall was out
 * and then down again), at most `carry.rate` m/s more. (The wave is known ahead: where it will be then.) */
export function closeoutProjection(f:TailFlairState,x:number,time:number,s:WaveSettings){
 const C=CLOSEOUT_TURN,own=Math.max(C.outMin,C.outShare*f.entrySpeed),carry=closeoutCarry(f.lipAt??0);
 if(!(carry>0))return own;
 const step=1/120,touch=height(x,FLOATER.exitU,time,s)+.3,run=C.alongShare*f.entrySpeed,y0=f.fallY??f.extra??0,out0=f.out??0;
 // The fall from the apex to the touchdown (lipFall): how long; at `speed` out, whether it stays over the lip's outer face.
 const fall=(speed?:number)=>{let y=y0,v=f.fallV??0,t=0;
  for(let k=1;y>touch&&t<C.dropMax;k++){v+=lipFall(v)*step;y-=v*step;t+=step;
   if(speed!==undefined&&k%4===0&&y<lipUnder(x+run*t,out0+speed*t,time+t,s))return -1;}
  return t;};
 const t=fall(),connects=-impactAge(x,time,s),by=connects>0?Math.min(t,connects):t;
 const needed=(lipReach(x+run*by,time+by,s)+FLOATER.clear-out0)/Math.max(.1,by);
 let speed=own+clamp(needed-own,0,C.carry.rate);
 for(let i=1;i<=8&&fall(speed)<0;i++)speed=own+clamp(needed-own,0,C.carry.rate)+(C.carry.rate-clamp(needed-own,0,C.carry.rate))*i/8;
 return own+carry*(speed-own);
}
/** The FrontsideCloseout clip timeline (s): the hit 0-0.4, off the lip toward the beach 0.4-1.1, the landing
 * absorbed 1.1-1.45, rising to ride on 1.45-1.7. */
export const CLOSEOUT_CLIP={hit:.4,land:1.1,absorbed:1.45,end:1.7};
export function closeoutClip(f:TailFlairState){
 const C=CLOSEOUT_TURN,K=CLOSEOUT_CLIP;
 if(f.phase==='pivot')return {time:K.hit*clamp(f.time/C.hit,0,1),slide:0};
 // (Off the lip, timed by how far down it has come: a fall's distance grows with its time squared.)
 if(f.phase==='slide'){const from=f.extra??0,to=f.fallTo??from-1,down=clamp((from-(f.fallY??from))/Math.max(.3,from-to),0,1);
  return {time:K.hit+(K.land-K.hit)*Math.sqrt(down),slide:0};}
 return {time:K.land+(K.end-K.land)*clamp(f.time/C.absorb,0,1),slide:0};
}
/** 0-1 impact (the slow-motion accent): building into the hit, peaking at the apex, gone a quarter second after. */
export function closeoutImpact(f:TailFlairState){
 const C=CLOSEOUT_TURN;
 if(f.phase==='pivot'){const t=f.time-C.hit*C.apexAt;return t<0?smooth(f.time/(C.hit*C.apexAt)):Math.exp(-t/.12);}
 return 0;
}
/** 0-1 how much spray it throws: building up the climb, a burst off the tail as it whips round the apex, a little
 * off the rail riding the lip down, a splash as it lands. */
export function closeoutFan(f:TailFlairState){
 const C=CLOSEOUT_TURN;
 if(f.phase==='pivot'){const g=f.time/C.hit;return g<C.apexAt?.5+.5*smooth(g/C.apexAt):1.35-.35*smooth((g-C.apexAt)/(1-C.apexAt));}
 if(f.phase==='slide')return .15;
 if(f.phase==='reentry')return .25*(1-smooth(f.time/.25));
 return 0;
}
/** The board through the closeout turn, on its own path (the ride's face position stops at the crest line): up the
 * face and onto the apex of the lip through the hit, turning on the lip's face (deck out toward the beach) from the
 * nose up it round to the nose down it; off the lip riding it down toward the beach, nose down and deck up, levelling
 * for the touchdown; then the landing easing into the ride's own place. Weight 0-1 against the ride's own frame. */
export function closeoutFrame(f:TailFlairState,x:number,time:number,s:WaveSettings){
 const C=CLOSEOUT_TURN;
 const weight=f.phase==='pivot'?smooth(f.time/(C.hit*.3)):f.phase==='slide'?1:f.phase==='reentry'?1-smooth(f.time/C.absorb):0;
 if(weight<=0)return undefined;
 const heading=f.heading??0,up=new Vector3(0,1,0),foot=at(x,FLOATER.exitU,time,s);
 const lineAlong=at(x+.05,FLOATER.exitU,time,s).sub(foot);lineAlong.y=0;lineAlong.normalize();
 // (Toward the beach: from the crest line to the flat water in front, as the floater measures it; just under the crest
 // a hollow face curls back out to sea.)
 const crest=at(x,2/7,time,s),beach=at(x,0,time,s).sub(crest);beach.y=0;
 if(beach.lengthSq()<1e-6)beach.set(0,0,1);beach.normalize();
 // On the lip (the hit): standing on it as on a wall, the nose turned by the heading in its plane, the deck out to
 // the beach.
 const onFace=()=>{const wall=beach.clone().multiplyScalar(Math.cos(C.wallTilt)).addScaledVector(up,Math.sin(C.wallTilt)).normalize(),upWall=new Vector3().crossVectors(wall,lineAlong).normalize();
  const nose=lineAlong.clone().multiplyScalar(Math.cos(heading)).addScaledVector(upWall,Math.sin(heading)).normalize();
  const side=new Vector3().crossVectors(nose,wall).normalize(),deck=new Vector3().crossVectors(side,nose).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(nose,deck,side));};
 // Off it (the projection): level by the heading toward the beach, nose down by `pitch`, deck up.
 const offFace=(pitch:number)=>{const level=lineAlong.clone().multiplyScalar(Math.cos(heading)).addScaledVector(beach,-Math.sin(heading)).normalize();
  const nose=level.multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch)).normalize();
  const side=new Vector3().crossVectors(nose,up).normalize(),deck=new Vector3().crossVectors(side,nose).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(nose,deck,side));};
 let ground:Vector3,orientation:Quaternion;
 if(f.phase==='pivot'){
  // Up the face to the crest, over it onto the apex of the lip (sectionTop) as the board comes round.
  const g=smooth(clamp(f.time/(C.hit*C.apexAt),0,1)),apex=closeoutApex(x,time,s);
  const a=at(x,f.entryU,time,s),b=crest.clone().add(new Vector3(0,.3,0)),c=crest.clone().addScaledVector(beach,apex.out).setY(apex.y);
  ground=a.multiplyScalar((1-g)*(1-g)).addScaledVector(b,2*(1-g)*g).addScaledVector(c,g*g);
  orientation=onFace();
 }else if(f.phase==='slide'){
  ground=fallGround(f,x,time,s);
  // Nose down riding the lip, levelling as the water comes up to it; off the lip's face as it falls (`level`).
  const water=height(x,FLOATER.exitU,time,s),flare=smooth(1-(ground.y-water)/C.flare),from=f.extra??ground.y;
  orientation=onFace().slerp(offFace(C.pitch*(1-flare)),smooth((from-ground.y)/clamp(from-water-.4,.3,C.level)));
 }else{
  ground=at(x,f.peakU??FLOATER.exitU,time,s);
  if(f.landing)ground.add(new Vector3(...f.landing).multiplyScalar(1-smooth(f.time/C.settle)));
  orientation=offFace(0);
 }
 const position=ground.clone().sub(new Vector3(0,boardBottom(0),0).applyQuaternion(orientation));
 return {position,orientation,weight};
}
