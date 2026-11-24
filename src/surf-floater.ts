import {Matrix4,Quaternion,Vector3} from 'three';
import {faceContact,FACE_MAX} from './surf-contact';
import {resetLipCarve} from './surf-lip-carve';
import {boardBottom} from './surf-board';
import {barrelDimensions,breakDistance,impactAge,sampleTravellingWave,sampleTravellingWaveAt,sectionAhead,travellingWaveColumn,waveLifecycle,type WaveSettings} from './wave';
import {sectionLeadAt} from './line-sections';
import {floaterReach} from './rider-upgrades';
import type {DynamicRide} from './surf-dynamics';
import type {BoardHandling} from './surf-quiver';
import type {SurferStats} from './surf-roster';
import type {TailFlairState} from './surf-tail-flair';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const smooth=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));

/** The floater (user, 8 Oct 2026; ~/Downloads/floater example.mp4): eyeing a section about to throw down the
 * line, the rider climbs at it, rides up over its crest onto the roof of the barrel it is throwing, slides along
 * the top of the breaking lip down the line, then comes down with the lip as it falls and absorbs the landing
 * low in the whitewater at the bottom, riding away into the next move. From the clip: the climb ~0.4 s, on the
 * roof ~1.4 s (board flat, knees bent, arms wide), down with the lip ~0.8 s (standing tall, arms up), the
 * landing absorbed in a deep crouch ~0.8 s.
 *
 * Triangle at a section's lip (line-sections.ts), like a grind: held climbing at it (or, once its lip pitches where
 * he is, anywhere on the face: user, 2 Nov 2026), the board locks on, and it
 * rides along the top of the section, the lip and then its whitewater as it breaks under it, as long as Triangle
 * is held, letting go to come down (user, 8 Oct 2026); off the end of the section it comes down the open face. A
 * good surfer on a good board pumps (drive) to accelerate along it, and stays on up to twice as long
 * (floaterSkill); Speed pips carry it up to twice as far again (rider-upgrades.ts floaterReach). Let go over the lip's explosion, it comes down into it. The board's path follows the wave's
 * own cross-section: up to the outer top of the lip (the roof) and along it (sectionTop: once the lip has gone to
 * whitewater and its roof has spread back out to sea, over the crest line); then, as the lip falls away under
 * it, down with it: over its outer face and out in front of it toward the beach, as far as its speed carries
 * it, dropping to the water; the ride is handed back where it lands. Made (user, 8 Oct 2026) never inside the
 * lip and never in its explosion: beach side of the lip, of the furthest-thrown beside it (up the line it broke
 * first and threw further: a board in front of its own lip only shows inside that curtain), as the lip first
 * connects with the bottom of the face, before the explosion starts, or before it lands. A wipeout when the lip
 * connects with the rider still up on it or inside it (too late onto the section, or too slow to get out in
 * front), when it lands on the rider, or in the explosion of the lip that landed just behind (floaterLanding).
 * On a stretch that has not broken (past the section) it comes down the face instead. The ride's face position stops at the crest line, so the path's own (`f.peakU`, past it) places the
 * board (floaterFrame). */
export const FLOATER={
 /** Up over the crest onto the roof (s); along it, at least, and at most for an unskilled rider (s: twice that
  * at full floaterSkill; Triangle let go comes down sooner); the quickest over the top out in front of the lip
  * (s); down with the lip, at most (s); the absorb at the bottom (s). */
 mount:.3,roofMin:.2,roofMax:1.4,over:.3,dropMax:1.6,absorb:.5,
 /** Along the lip: the foam's drag (m/s², all of it unskilled, 40% at full skill); pumping it with drive held
  * (m/s², unskilled to full skill); the fastest (of the speed it climbed on at). */
 roofDrag:1.5,pump:[.6,3.2] as const,topSpeed:1.3,
 /** On the cross-section: the roof (the lip's outer top), the outer lip tip it rides down on, and the face it
  * rides away on. */
 roofU:5/7,tipU:4/7,exitU:.16,
 /** Speed kept climbing onto the roof, of the entry speed; the least riding away. */
 roofSpeed:.8,minExitSpeed:7,
 /** Heading along the roof (rad; 0 down the line, + up the face) and as it comes down. */
 roofHeading:.05,dropHeading:-.25,
 /** Off the end of the section's whitewater onto the open face (the column there this far from breaking, m),
  * having ridden the top at least `openMin` s, it comes down over the crest and the face in this long (s). With Speed
  * pips (floaterReach: up to 2) it rides the top that much longer, on along the crest past the section's end for up
  * to `openMin` s more (user, 4 Nov 2026: at Duranbah it rode a couple of metres across before coming down; a
  * maxed Speed rating goes twice as far). */
 openFace:-6,openMin:.2,offEnd:.9,
 /** Down with the lip: out toward the beach at this share of its speed (off the lip's outer face quickly: while it
  * is under the board it holds him up), at least `outMin` m/s, to this far (m) in front of the lip thrown furthest
  * within this far (m) up the line; the landing eased into the ride's own place over this long (s). (`outMin` 6, Nov 11
  * 2026: at 5 a fast section's racing tube, line-sections.ts LINE_SECTIONS.join.race, its lip young and still throwing
  * out as he came down, carried him on its outer face a fifth of a second: floatier than a plain fall.) */
 outRate:.5,outMin:6,clear:.45,lipLook:8,settle:.3,
 /** The fall to the water, heavy: a plain g as he leaves the lip, building to `fallG` g by `fallBlend` m/s down (user,
  * 3 Nov 2026: a plain g from the roof "floats through the air like an astronaut on the moon"). The closeout turn's
  * projection falls the same way (surf-closeout-turn.ts). */
 fallG:2,fallBlend:3,
 /** On the way up: this high on the face, climbing at least this share of its speed, this fast (m/s). Or anywhere
  * on the face (user, 2 Nov 2026: Triangle at a closeout is the floater first) once the section's lip pitches where he
  * is (`pitching`): `anyU` high on it, at most `drop` of his speed down it; the mount carries him up onto the roof. */
 minU:.2,minClimb:.3,minSpeed:6,anyU:.08,drop:.35,
 /** The section near enough: its whitewater or lip within this far ahead (m), breaking within this long (s). */
 ahead:12,soon:1.5,
 /** Or the lip pitching where he is, this far (m) past its breaking front (CLOSEOUT_TURN.early). */
 pitching:-13,
 /** After it, its whitewater can't knock the rider off for this long (s): riding out of the landing. */
 grace:2.2,
};

/** 0-1 how well a surfer on a board rides a floater's lip: the surfer's Control and Agility (surf-roster.ts, 1-5;
 * the roster's best, 4.5 between them, in full), scaled by the board's glide along it (surf-quiver.ts): its drive
 * against its drag, or its pump bursts (a fish's), whichever carries it, less for a long board slow to turn on the lip
 * (the shortboard half way, a fish in full, a log or gun well, the step-up between). */
export function floaterSkill(stats:SurferStats,board:BoardHandling){
 const rider=clamp(((stats[1]+stats[7])/2-2.5)/2,0,1);
 const glide=clamp(Math.max(.5+(board.drive/board.drag-1)*2,.5+(board.burst-1)*1.6),0,1)*Math.min(1,1.3-.3*board.yawInertia);
 return rider*(.5+.5*glide);
}
/** Can Triangle start a floater here: climbing at a section down the line that is about to throw or
 * throwing, not yet collapsed under the rider, with time to get up onto it and come down with its lip before it
 * connects where the rider gets to (too late is too late: the rider runs into it, or airs it)? */
export function floaterEligible(m:DynamicRide,time:number,s:WaveSettings){
 const F=FLOATER;
 if(s.secret||!s.profile||m.aerial.phase!=='grounded'||m.barrel.inside)return false;
 if(m.u<F.anyU||m.speed<F.minSpeed||m.velocityAcross<-m.speed*F.drop)return false;
 const climbing=m.u>=F.minU&&m.velocityAcross>=m.speed*F.minClimb;
 const pt=waveLifecycle(time,s).peelTime;
 const section=sectionAhead(m.x,pt,s,F.ahead,F.soon);
 if(!section)return false;
 // Climbing at it, its lip within reach ahead (throwing or about to); from anywhere on the face, its lip pitching where
 // he is (the closeout turn's window: △ there is the floater as □ is the turn). Not yet collapsed where he is.
 const here=breakDistance(m.x,pt,s),closure=barrelDimensions(s,m.x).closure,pitching=here>=F.pitching&&sectionLeadAt(section,m.x)>1;
 if(!(here<closure&&(climbing&&Math.max(breakDistance(m.x+4,pt,s),breakDistance(m.x+8,pt,s))>-10||pitching)))return false;
 const quickest=F.mount+F.roofMin+F.over,there=m.x+m.velocityAlong*F.roofSpeed*quickest;
 return impactAge(there,time+quickest,s)<0;
}
export function startFloater(m:DynamicRide,fresh:TailFlairState){
 Object.assign(m.tailFlair,fresh,{phase:'pivot',mode:'floater',yawDir:-1,id:m.tailFlair.id+1,entryHeading:m.heading,entryU:m.u,entrySpeed:m.speed,
  startSpeed:m.speed,exitHeading:FLOATER.dropHeading,heading:m.heading,travel:m.course,releaseRequired:false,extra:0,quality:1,backside:m.backside,peakU:FLOATER.roofU,
  sweep:0,release:false,out:0,fallY:undefined,fallV:0,landing:undefined,openAt:undefined});
 resetLipCarve(m.lipCarve);m.barrelLine.strength=0;m.barrelLine.u=null;
 return true;
}
const height=(x:number,u:number,time:number,s:WaveSettings)=>sampleTravellingWave(x,u,time,s)[1];
const at=(x:number,u:number,time:number,s:WaveSettings)=>new Vector3(...sampleTravellingWave(x,u,time,s));
/** Level unit vector from the crest line toward the beach, across the face to the flat water in front of it. (Not
 * to the foot of the face: on a hollow face, Beran's heavy sections, the foot is drawn out to sea right under the
 * crest, and the direction to it flipped from one frame to the next: the board on its way down jumped twice as
 * far as it was out, and was handed back on the flats.) */
function faceward(x:number,time:number,s:WaveSettings){
 const v=at(x,0,time,s).sub(at(x,2/7,time,s));v.y=0;
 return v.lengthSq()>1e-6?v.normalize():v.set(0,0,1);
}
const across=(x:number,u:number,time:number,s:WaveSettings,face:Vector3)=>{const v=at(x,u,time,s).sub(at(x,2/7,time,s));return v.x*face.x+v.z*face.z;};
/** A landed lip's explosion (barrel-exterior-impact.ts: it starts a moment after the lip connects with the bottom
 * of the face and pushes out toward the beach as it grows): it reaches this far (m) beach side of where the lip
 * landed, then out this fast (m/s), from this long after it connects until this long after (s), and takes in a
 * board up to this far (m) down the line of a lip that landed just behind it. Landing this long (s) or more before
 * the lip connects is landing in front of it: beach side of where it lands, as far out as the lip within this far
 * (m) up the line, further through the same throw, has got. */
export const LIP_IMPACT={reach:1,spread:2.5,delay:.15,life:2,look:1};
export const FLOATER_WIPEOUT={
 over:'Still up on the lip as it hit — get onto the section as it pitches, with speed to get out in front.',
 under:'The lip landed on you — carry more speed out beach side of it.',
 explosion:'Landed in the explosion — let go as the lip connects, or ride it out to the end of the section.',
};
type Landing='clear'|keyof typeof FLOATER_WIPEOUT;
/** How far out toward the beach (m from the crest line) the lip has thrown, the furthest within lipLook up the
 * line (it broke first there and threw further). */
export function lipReach(x:number,time:number,s:WaveSettings){
 const face=faceward(x,time,s);let reach=0;
 for(let d=0;d<=FLOATER.lipLook;d++)reach=Math.max(reach,across(x-d,FLOATER.tipU,time,s,face));
 return reach;
}
/** How a floater comes down to the water here, `out` m beach side of the crest line: 'clear' beach side of the
 * lip (as it first connects, before the explosion, or before it lands); 'over' the lip connected with it still up
 * on it or inside it; 'under' landing under a lip still to land; 'explosion' in the explosion of the lip here or
 * of one that landed just behind. */
export function floaterLanding(x:number,out:number,time:number,s:WaveSettings):Landing{
 const L=LIP_IMPACT,face=faceward(x,time,s);
 if(out<lipReach(x,time,s))return impactAge(x,time,s)>=0?'over':'under';
 for(let d=0;d<=L.look;d++){
  const c=x-d,landed=impactAge(c,time,s);
  if(landed>=L.delay&&landed<=L.life&&out<=across(c,FLOATER.tipU,time,s,face)+L.reach+L.spread*(landed-L.delay))return 'explosion';
 }
 return 'clear';
}
/** The face below the crest line `out` m toward the beach from it (u, from the foot of the face down to the
 * trough): where the ride is handed back after a floater, in front of the lip's impact. */
export function faceUAt(x:number,out:number,time:number,s:WaveSettings){
 const face=faceward(x,time,s);let lo=0,hi=FLOATER.exitU;
 if(across(x,hi,time,s,face)>=out)return hi;
 for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(across(x,mid,time,s,face)>=out)lo=mid;else hi=mid;}
 return lo;
}
/** The top of the lip's outer face `out` m beach side of the crest line here (m), while the lip reaches out past
 * it: what holds the board up on the way down. */
export function lipUnder(x:number,out:number,time:number,s:WaveSettings){
 const F=FLOATER,face=faceward(x,time,s);
 if(across(x,F.tipU,time,s,face)<=out)return -Infinity;
 let a=F.roofU,b=F.tipU;
 for(let i=0;i<20;i++){const mid=(a+b)/2;if(across(x,mid,time,s,face)>=out)b=mid;else a=mid;}
 return height(x,b,time,s);
}
/** Where the board rides along the top of the section: `out` m beach side of the crest line, and how high (m). On
 * the roof (the lip's outer top) while it is over the crest line or beach side of it. Once the lip has landed and
 * gone to whitewater the roof spreads back out to sea behind the crest line (some 6 m by the end of a long slide),
 * while the ride stays at the crest line (its face position stops there) and the way down is measured from it
 * (fallGround): there the board stays over the crest line, as high as the roof and no lower than the crest. (Riding
 * the roof out there, the way down started 6 m in front of it: the board jumped.) */
export function sectionTop(x:number,time:number,s:WaveSettings){
 const c=travellingWaveColumn(x,time,s),crest=sampleTravellingWaveAt(c,2/7),roof=sampleTravellingWaveAt(c,FLOATER.roofU),face=faceward(x,time,s);
 const out=(roof[0]-crest[0])*face.x+(roof[2]-crest[2])*face.z;
 return out>=0?{out,y:roof[1]}:{out:0,y:Math.max(roof[1],crest[1])};
}
/** The board along the top of the section (wave space; sectionTop). */
function topGround(x:number,time:number,s:WaveSettings){
 const top=sectionTop(x,time,s);
 return at(x,2/7,time,s).addScaledVector(faceward(x,time,s),top.out).setY(top.y);
}
/** The pull on the way down off a lip (m/s², falling at `v` m/s): FLOATER.fallG. */
export const lipFall=(v:number)=>9.81*(1+(FLOATER.fallG-1)*smooth(v/FLOATER.fallBlend));
/** Where the board is on the way down with the lip (wave space): `f.out` m beach side of the crest line, at its
 * own height (`f.fallY`, stepped by stepFloater). */
export function fallGround(f:TailFlairState,x:number,time:number,s:WaveSettings){
 return at(x,2/7,time,s).addScaledVector(faceward(x,time,s),f.out??0).setY(f.fallY??f.extra??height(x,FLOATER.roofU,time,s));
}

/** One step. `f.extra` holds the board's height as it starts down; `f.sweep` 1 once it has landed and is
 * absorbing. */
export function stepFloater(m:DynamicRide,f:TailFlairState,rail:number,dt:number,time:number,s:WaveSettings){
 const F=FLOATER,before=m.heading,pt=waveLifecycle(time,s).peelTime;
 let speed=m.speed,heading=m.heading;
 if(f.phase==='pivot'){
  // Up over the crest onto the roof.
  const g=clamp(f.time/F.mount,0,1);
  f.peakU=f.entryU+(F.roofU-f.entryU)*smooth(g);
  heading=f.entryHeading+(F.roofHeading-f.entryHeading)*smooth(g);
  speed=f.entrySpeed*(1-(1-F.roofSpeed)*smooth(g));
  f.weight=smooth(g/.4);
  if(f.time>=F.mount){f.phase='slide';f.time=0;f.slideTime=0;}
 }else if(f.phase==='slide'){
  // Along the top of the section down the line while Triangle is held, the foam dragging, pumped with drive (a
  // good surfer on a good board gains speed), until it is let go, the most it can ride or the section ending (Speed
  // pips ride on further: floaterReach).
  f.slideTime+=dt;f.peakU=F.roofU;heading=F.roofHeading;
  const skill=clamp(m.floaterSkill??0,0,1),pump=clamp(m.floaterDrive??0,0,1)*(F.pump[0]+(F.pump[1]-F.pump[0])*skill);
  speed=clamp(m.speed+(pump-F.roofDrag*(1-.6*skill))*dt,F.minSpeed,f.entrySpeed*F.topSpeed);
  const open=breakDistance(m.x,pt,s)<F.openFace,reach=clamp(floaterReach(),1,2);
  // (Kept up there longer, the section's break can come under him again: then he rides it on, as anyone would.)
  f.openAt=open?f.openAt??f.slideTime:undefined;
  const past=open&&f.slideTime>=F.openMin*reach&&f.slideTime-(f.openAt??0)>=F.openMin*(reach-1);
  if((f.slideTime>=F.roofMin&&!m.triangle)||f.slideTime>=F.roofMax*(1+skill)*reach||past){
   // The way down starts where the board is on the top (sectionTop).
   const top=sectionTop(m.x,time,s);
   f.phase='reentry';f.time=0;f.sweep=0;f.out=top.out;f.extra=top.y;f.fallY=f.extra;f.fallV=0;f.release=open;f.startSpeed=speed;
  }
 }else if(f.phase==='reentry'){
  if((f.sweep??0)<1){
   speed=f.startSpeed??speed;heading=F.roofHeading+(F.dropHeading-F.roofHeading)*smooth(f.time/.4);
   if(f.release){
    // Off the end onto the open face: off the roof over the crest (floaterFrame), then down the face.
    const g=smooth(f.time/F.offEnd);f.peakU=g<.3?F.roofU:2/7+(F.exitU-2/7)*(g-.3)/.7;
    if(f.time>=F.offEnd){f.sweep=1;f.slideTime=0;}
   }else{
    // Down with the lip (fallGround): out in front of it as far as its speed carries it, to the water, or until
    // the lip connects with the bottom of the face under it.
    f.peakU=F.tipU;f.out=Math.min((f.out??0)+Math.max(F.outRate*speed,F.outMin)*dt,Math.max(f.out??0,lipReach(m.x,time,s)+F.clear));
    // Falling (lipFall), held up on the lip's outer face while it is still under the board (going down as it does), no
    // lower than the water at the foot of the face; touching down a little above it (`f.fallTo`).
    const was=f.fallY??f.extra??0,held=lipUnder(m.x,f.out,time,s),water=height(m.x,F.exitU,time,s);
    f.fallV=(f.fallV??0)+lipFall(f.fallV??0)*dt;let y=was-f.fallV*dt;
    if(y<held){y=Math.min(was,held);f.fallV=Math.max(0,(was-y)/dt);}
    f.fallY=Math.max(water,Math.min(f.extra??y,y));f.fallTo=water+.3;
    const ground=fallGround(f,m.x,time,s);
    const connecting=impactAge(m.x,time,s);
    if((connecting>=0&&connecting<LIP_IMPACT.delay)||ground.y<=f.fallTo||f.time>=F.dropMax){
     const landing=floaterLanding(m.x,f.out,time,s);
     if(landing!=='clear'){f.phase='failed';m.reason=FLOATER_WIPEOUT[landing];return true;}
     f.peakU=faceUAt(m.x,f.out,time,s);
     f.landing=ground.sub(at(m.x,f.peakU,time,s)).toArray();f.sweep=1;f.slideTime=0;
    }
   }
  }else{
   // The landing absorbed low in the whitewater, in front of the impact (f.peakU), riding away down the line.
   f.slideTime+=dt;
   heading=F.dropHeading*(1-smooth(f.slideTime/F.absorb));
   speed=Math.max(F.minExitSpeed,f.startSpeed??speed);
   if(f.slideTime>=F.absorb){f.phase='landed';f.weight=0;f.exitHeading=heading;m.barrel.floatGrace=F.grace;}
  }
  f.weight=f.sweep?1-smooth(f.slideTime/F.absorb):1;
 }
 // (The ride's own face position, up to the crest line; on the climb, eased up to it as the board's frame comes in
 // (floaterFrame): set there at once, the ride's own place under the board jumped up the face.)
 const from=Math.min(FACE_MAX,f.entryU);
 m.u=f.phase==='pivot'?from+(FACE_MAX-from)*smooth(f.time/F.mount):Math.min(FACE_MAX,f.peakU??F.roofU);
 m.heading=angle(heading);f.heading=m.heading;f.pitch=0;f.exposure=0;
 if(m.lipCarve.active)resetLipCarve(m.lipCarve);
 const along=speed*Math.cos(m.heading),up=speed*Math.sin(m.heading);
 m.velocityAlong=along;m.velocityAcross=f.phase==='reentry'&&!f.sweep?Math.min(0,up):up;m.speed=speed;m.course=m.heading;
 // (Along the line where the path is: on the climb, at the crest line it heads for.)
 const c=faceContact(m.x,Math.min(FACE_MAX,f.peakU??F.roofU),time,s);m.x+=c.along.x*along*dt;
 const absorbing=f.phase==='reentry'&&(f.sweep??0)>=1;
 m.bank=0;m.lean=0;m.compression=absorbing?.95:f.phase==='reentry'?.25:f.phase==='slide'?.55:.75;
 m.rollRate=0;m.rearLoad=.5;m.pressure=rail;m.power=0;m.grab=0;m.pigdog=false;
 m.yawRate=f.phase==='landed'?0:angle(m.heading-before)/dt;
 m.gripUsage=.3;m.slipTime=0;m.recovery='face';
 m.age+=dt;m.distance+=m.speed*dt;
 const last=m.path.at(-1);if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,spray:floaterFan(f)*.6});if(m.path.length>128)m.path.shift();}
 return true;
}

/** Coming down from the floater (the way down and the landing): at the ride's own speed, its showcase slow motion
 * over (main.ts; user, 3 Nov 2026: at half speed the fall "floats through the air like an astronaut on the moon"). */
export const floaterComingDown=(f:TailFlairState)=>f.mode==='floater'&&f.phase==='reentry';
/** The floater clip timeline (s): up onto the roof 0-0.3, along it 0.3-1.4 (stretched to however long it rides
 * it), down with the lip 1.4-2.2 (to the touchdown, however long the fall), the absorb 2.2-2.7. */
export const FLOATER_CLIP={mount:.3,roof:1.4,drop:2.2,end:2.7};
export function floaterClip(f:TailFlairState){
 const F=FLOATER,K=FLOATER_CLIP;
 if(f.phase==='pivot')return {time:K.mount*clamp(f.time/F.mount,0,1),slide:0};
 if(f.phase==='slide')return {time:K.mount+(K.roof-K.mount)*clamp(f.slideTime/F.roofMax,0,1),slide:0};
 if(!f.sweep&&f.release)return {time:K.roof+(K.drop-K.roof)*clamp(f.time/FLOATER.offEnd,0,1),slide:0};
 // (Down with the lip, timed by how far down it has come to the touchdown: a fall's distance grows with its time squared.)
 if(!f.sweep){const from=f.extra??0,to=f.fallTo??from-1,down=clamp((from-(f.fallY??from))/Math.max(.3,from-to),0,1);
  return {time:K.roof+(K.drop-K.roof)*Math.sqrt(down),slide:0};}
 return {time:K.drop+(K.end-K.drop)*clamp(f.slideTime/F.absorb,0,1),slide:0};
}
/** 0-1 how much whitewater it throws: a burst climbing onto the lip, a trail along the roof, a splash on landing
 * (low: the turn fan stands up as a sheet that hides the rider). */
export function floaterFan(f:TailFlairState){
 if(f.phase==='pivot')return .4+.4*smooth(f.time/FLOATER.mount);
 if(f.phase==='slide')return .25;
 if(f.phase==='reentry')return f.sweep?.25*(1-smooth(f.slideTime/.25)):.1;
 return 0;
}
/** The board through the floater, on the path's own place on the cross-section (f.peakU; the ride's face position
 * stops at the crest line): up over the crest onto the roof and along it, then down with the lip (fallGround), deck
 * up and nose down the line, to the water at the foot of the face, the landing easing into the ride's own place
 * there. Weight 0-1 against the ride's own frame: in over the climb, out over the absorb. */
export function floaterFrame(f:TailFlairState,x:number,time:number,s:WaveSettings){
 const F=FLOATER;
 const weight=f.phase==='pivot'?smooth(f.time/F.mount):f.phase==='slide'?1:f.phase==='reentry'?f.sweep?1-smooth((f.slideTime??0)/F.absorb):1:0;
 if(weight<=0)return undefined;
 const falling=f.phase==='reentry'&&!f.sweep&&!f.release,landing=f.phase==='reentry'&&f.sweep&&f.landing;
 // Climbing on: up the face, over the crest and onto the roof (not round by the lip's tips, which the
 // cross-section passes on its way from the crest to the roof).
 const climb=(g:number)=>{const a=at(x,f.entryU,time,s),c=at(x,2/7,time,s).add(new Vector3(0,.4,0)),b=topGround(x,time,s);
  return a.multiplyScalar((1-g)*(1-g)).addScaledVector(c,2*(1-g)*g).addScaledVector(b,g*g);};
 // Off the end of the section: off the roof over the crest, then down the open face.
 const off=f.phase==='reentry'&&!f.sweep&&f.release?smooth(f.time/F.offEnd):1;
 const ground=f.phase==='pivot'?climb(smooth(f.time/F.mount)):falling?fallGround(f,x,time,s):f.phase==='slide'?topGround(x,time,s):off<.3?topGround(x,time,s).lerp(at(x,2/7,time,s),off/.3):at(x,f.peakU??F.roofU,time,s);
 if(landing)ground.add(new Vector3(...f.landing!).multiplyScalar(1-smooth((f.slideTime??0)/F.settle)));
 const foot=at(x,F.exitU,time,s),along=at(x+.05,F.exitU,time,s).sub(foot);along.y=0;along.normalize();
 const up=new Vector3(0,1,0),face=faceward(x,time,s);
 // Nose down the line, turned up or down the face by its heading, a touch nose-down on the way down.
 const heading=f.heading??0,pitch=f.phase==='reentry'&&!f.sweep?-.12:0;
 const level=along.clone().multiplyScalar(Math.cos(heading)).addScaledVector(face,-Math.sin(heading)).normalize();
 const nose=level.multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch)).normalize();
 const side=new Vector3().crossVectors(nose,up).normalize(),deck=new Vector3().crossVectors(side,nose).normalize();
 const orientation=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(nose,deck,side));
 const position=ground.clone().sub(new Vector3(0,boardBottom(0),0).applyQuaternion(orientation));
 return {position,orientation,weight};
}
