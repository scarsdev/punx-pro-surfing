import {Vector3,type Box3} from 'three';

/** The FPV drone (the user, Nov 15 2026: "lets add SOTA drone optimal angled rotational camera angle ducking and weaving
 * and rotating around the surfer showing the user/viewer the most exciting angle at all times"). A racing quad flown by
 * a cinema pilot round the rider all ride: it picks its angle by what is happening now and flies there. One shot, the
 * horizon level (the user, Nov 15 2026: "lets remove the tilting and we cant have camera cuts all one shot"): it never
 * cuts, never jumps, never rolls.
 * - Trimming: low and fast, ahead down the line, looking back at him with the wave face behind (and, held long, a front-
 *   on rise and a chase from behind in turn, so a long wall never sits on one angle).
 * - The takeoff: low in front looking up at the paddler, the wave standing up behind him; the drop from the shoulder.
 * - A bottom turn: down low in the flats, wide, the lip he is turning for over him.
 * - A lip hit or re-entry: round in front at the lip to catch the spray, or (the next one) up over the lip looking down.
 * - A cutback: it keeps ahead of his line, so as he turns back to the curl it arcs round the front of the turn.
 * - An air: it rises with him and orbits part of the way round through the rotation, then frames the landing.
 * - The tube (the lip over him, by the wave's shape or the ride's say): lined up just outside the barrel's mouth, a little
 *   in front of his line, looking back into it (the FPV tube shot), then in up the tube toward him, weaving with the lip,
 *   straight on in up his line if the curtain or the barrel's curve hides him; always from the mouth, down the line, even
 *   turned back up into the curl; it pulls back out of the mouth as he comes out. Riding near the barrel it keeps down the
 *   line of the mouth, never where the lip lands.
 * - Close in, as FPV is flown, and never so wide that he is small: him a good share of every frame.
 * - A section coming (section-cue.ts): up behind him to show it down the line (in front, looking back, at one behind).
 * - A wipeout: it pulls up and back.
 *
 * Its place is held round the rider (the angle round him, the distance, the height) and flown there with capped speed and
 * acceleration (no whip, no jolt: an S-curve from one angle to the next, the way round the rider's front, never through
 * him or behind the wave), its look on a critically damped spring whose turn is capped (`turn` rad/s, more only as far as
 * keeps him in frame). Its horizon is always level: no banking, no roll.
 * It never goes into the water, the lip, the rocks or the land: it keeps `clear` m over the ridden wave's surface and the
 * ground (the barrel's hollow counted solid), its sightline to him over them (rising for that gently, and only so far),
 * except in the tube, where it keeps to the barrel's open air (`tubeClear` m off the water every way) and draws in toward
 * him where the curtain closes. It goes between the open air and the tube's only by a way clear of the water. */
export const DRONE_CAM={
 /** Each shot: its angle round the rider (rad, from down the line toward the beach, for a rider going down the line:
  * mirrored up the line for one going the other way), its distance (m, plus `distH` per metre of wave), its height
  * (`up` m over `ref`: the water under the drone, the rider's feet or the lip), how far its aim leans from him toward the
  * lip (`lip`, share) and along the line (`lead` m), its lens (vertical degrees; narrower as far as keeps him at least
  * `size` of the frame's height), how much it weaves (`weave`, share) and how quick it is to get there (`pace`: share of
  * the top speeds). Close in, as FPV is flown: him a good share of every frame. */
 shots:{
  paddle:{az:1.2,dist:5.5,distH:.3,up:1.3,ref:'water',lip:.35,lead:0,lens:56,size:.2,weave:.4,pace:.8},
  drop:{az:.75,dist:5.5,distH:.4,up:1.2,ref:'water',lip:.35,lead:.4,lens:62,size:.2,weave:.2,pace:1},
  trim:{az:.42,dist:4.5,distH:.35,up:1,ref:'water',lip:.1,lead:-.9,lens:60,size:.22,weave:1,pace:.85},
  'trim-front':{az:.98,dist:6,distH:.5,up:2.3,ref:'water',lip:.18,lead:-.3,lens:56,size:.2,weave:.8,pace:.7},
  'trim-chase':{az:2.5,dist:4.5,distH:.3,up:1.9,ref:'water',lip:.08,lead:2.4,lens:60,size:.22,weave:.8,pace:.7},
  bottom:{az:.95,dist:6,distH:.6,up:.7,ref:'water',lip:.4,lead:.5,lens:64,size:.17,weave:.3,pace:1},
  lip:{az:.32,dist:4.5,distH:.3,up:1,ref:'lip',lip:.1,lead:-.2,lens:62,size:.22,weave:0,pace:1.4},
  'over-lip':{az:.14,dist:4,distH:.2,up:2.4,ref:'lip',lip:0,lead:0,lens:64,size:.22,weave:0,pace:1.4},
  cutback:{az:.62,dist:5.5,distH:.4,up:1.9,ref:'water',lip:.08,lead:0,lens:62,size:.2,weave:0,pace:1.1},
  air:{az:NaN,dist:6,distH:.25,up:.35,ref:'rider',lip:0,lead:0,lens:66,size:0,weave:0,pace:1.25},
  landing:{az:NaN,dist:5,distH:.4,up:1.4,ref:'water',lip:.08,lead:1.6,lens:60,size:.2,weave:.2,pace:.9},
  tube:{az:.1,dist:4,distH:0,up:.7,ref:'rider',lip:0,lead:0,lens:72,size:.24,weave:1,pace:1.3},
  exit:{az:.38,dist:6.5,distH:.4,up:1.6,ref:'rider',lip:.08,lead:-.8,lens:62,size:.2,weave:0,pace:.9},
  section:{az:2.45,dist:5.5,distH:.3,up:3.6,ref:'water',lip:.1,lead:2,lens:60,size:.15,weave:.2,pace:1},
  wipeout:{az:NaN,dist:12,distH:.6,up:5,ref:'rider',lip:0,lead:0,lens:62,size:0,weave:0,pace:.8},
 },
 /** Top speeds round the rider (rad/s), in and out (m/s) and up and down (m/s), and the most each changes per second. */
 orbit:1.25,orbitAccel:3,reach:8,reachAccel:14,climb:6,climbAccel:18,
 /** The rider's spot it flies round: followed on a critically damped spring of rate `follow` (1/s), fed his own pace (no
  * lag behind a fast wave). Which way along the line he is going (which side of him is ahead): eased over `side` s,
  * reading `sideSpeed` m/s along the line as all the way. */
 follow:5,side:.45,sideSpeed:3,
 /** The look: its spring rate on him (1/s), its lean off him flown at `lean` m/s (at most `leanAccel` m/s^2), the most it
  * turns (rad/s), and as far as `turnMost` while he is past `edge` of the half frame from the middle, or as fast as he
  * crosses its view. The lens eases at `zoom` 1/s (never faster than `lensRate` deg/s: no zoom pops) between `lensLeast` and
  * `lensMost`, opened as far as keeps his body (`body` m round his middle; in the air the air's bounds, at least `airBody`)
  * inside `frame` of the frame; it keeps far enough off for his body to fit a `fitLens`-degree lens. And never so wide
  * that his body (`bodyHeight` m) is under the shot's `size` of the frame's height (from the barrel's mouth, a long lens).
  * */
 aim:6,lean:10,leanAccel:30,turn:1.6,turnMost:3.4,edge:.55,zoom:5,lensRate:180,lensLeast:20,bodyHeight:1.8,lensMost:96,body:1.15,airBody:2.3,frame:.8,fitLens:60,
 /** Clearance (m, plus `clearH` per metre of wave) over the water and the land, and its sightline's over them; the drone
  * rises off the water at once, and for its sightline over `sightRise` s and no higher than `sightMost` m (plus `sightMostH`
  * per metre of wave) over his middle; it settles back over `settle` s, at most `liftMost` m. In the tube: `tubeClear` m
  * off the water every way, drawn in toward him over `tubeIn` s and back out over `tubeSettle` s, never nearer him than
  * `tubeNear` m where the air there allows. */
 clear:.85,clearH:.05,tubeNear:1.8,sight:.45,sightRise:.35,sightMost:3,sightMostH:.8,settle:.6,liftMost:14,tubeClear:.32,tubeIn:.1,tubeSettle:.35,
 /** Shots held: at least `hold` s before an everyday change (a lip hit, an air, the tube or a wipeout start at once, flown there);
  * after their moment the landing `landing` s, the tube's exit `exit` s, a lip hit `afterLip` s and a cutback
  * `afterCutback` s. A long trim moves on to the next angle every `trimEvery` s. The takeoff's drop shot `drop` s into the
  * ride. A bottom turn starts at `bottomIn` (lipFocus) with him turning up the face at `turnIn` rad/s or more, and ends
  * under `bottomOut` or `turnOut`, or after `bottomMost` s; a section shows from `sectionIn`. */
 hold:.8,landing:.9,exit:1.3,afterLip:.7,afterCutback:.5,trimEvery:5.5,drop:1,bottomIn:.5,bottomOut:.22,bottomMost:2.2,turnIn:.6,turnOut:.15,sectionIn:.35,
 /** The air: it orbits `sweep` rad round him over `sweepTime` s (toward his front), and leans its look `landingLean` m down
  * toward where he will land as he falls. A wipeout pulls back `wipeBack` m and up `wipeUp` m from where it was. */
 sweep:1.05,sweepTime:1.3,landingLean:1.1,wipeBack:6,wipeUp:5,
 /** The section coming: aim this share of the way to it, lens to fit both inside `sectionFrame`, up to `sectionLens`. */
 sectionAim:.3,sectionFrame:.85,sectionLens:64,
 /** The weave (rad round, m up) and its periods (s); the tube's weave with the lip (m across, m up). */
 weaveAz:.13,weaveUp:.38,weavePeriods:[11.4,7.9] as const,tubeWeave:[.18,.2] as const,
 /** The hover bob (m). */
 bob:.05,
 /** The rider moved further than this (m) in a frame (placed: a new wave, a dev jump): it starts afresh there. Nowhere,
  * or out of the heights anyone rides (`glitch`, m: a glitch in where he is, seen at Snapper's lip line as -1600 m to
  * -1e9 m for a frame), it holds that frame instead, never cuts there and back. */
 jump:6,glitch:[-60,300] as const,
 /** One shot, never a jump nor a jolt: round his followed spot its speed changes no faster than `jolt` m/s^2; past that (a
  * lift off the water, into or out of the tube's air, backing off for an air) the rest is eased out on a critically
  * damped spring of `glide` s, its speed carried on (never into the water, but in the tube's air and `tubeWet` s after:
  * a tube closing out on him and it, the lens doused a moment rather than jump). In the tube's air it stays till out from
  * under the lip `tubeOut` s. */
 jolt:90,glide:.1,tubeOut:.15,tubeWet:.3,
 /** Into the tube: lined up `mouth` m outside its mouth (looked for every `mouthEvery` frames, as far as `mouthScan` m down
  * the line of where the lip starts to pitch, but no more than `mouthFar` m ahead of him) and `mouthOut` m in front of his
  * line, then in up it, over `dive` s. That spot is in the open and sees him: with the lip thrown on over it (a long tube)
  * or the face there in the way, on down the line (as far as `spotScan` m more), out from the face (as far as `spotOut` m
  * more) to the first open air there (up to `spotRise` m over his height, kept off the water), never the curtain's front. */
 mouth:2.5,mouthOut:1.2,dive:.8,mouthEvery:4,mouthScan:24,mouthFar:10,spotScan:30,spotOut:8,spotRise:1,
 /** Hidden from him by the water in the tube's shot (from outside it: over the lip, the curtain between): it hurries to
  * where it sees him, at this share more of its pace (flown, never cut). */
 hiddenPace:2.2,
 /** The lip over him this long (s, by the wave's shape) is the tube's shot. */
 coveredIn:.08,
 /** Low in front of the face, it keeps this far (m) down the line of the barrel's mouth. */
 clearOfLip:3,
} as const;
export const DRONE_CAM_VIEW='drone';
export type DroneShotKind=keyof typeof DRONE_CAM.shots;
const LABELS:Record<DroneShotKind,string>={paddle:'takeoff',drop:'the drop',trim:'tracking down the line','trim-front':'out front','trim-chase':'chasing',
 bottom:'bottom turn',lip:'the spray','over-lip':'over the lip',cutback:'round the cutback',air:'air',landing:'the landing',tube:'in the tube',exit:'out of the tube',
 section:'section coming',wipeout:'pulling out'};
export const droneShotLabel=(shot:DroneShotKind)=>LABELS[shot];

/** What the ride is doing now, for the drone to choose its angle by (main.ts supplies it). */
export interface DroneMoment {
 /** The takeoff: paddling for the wave, the pop-up, riding (undefined: no paddle-in). */entry?:'paddling'|'popup'|'riding'|'missed';
 /** Seconds since the feet were planted. */rideAge:number;
 /** His speed along the line (m/s: + down the line) and across the face (+ up it). */along:number;across?:number;
 /** A lip move or turn under way (surf-tail-flair.ts modes: 'cutback', 'snap', 'reo', 'floater', ...). */move?:string;
 /** How deep in the tube (0-1). */tubeDepth?:number;
 wipeout:boolean;
}
/** The ridden wave and the land, for the drone to keep out of (main.ts): the wave's cross-section at wave-local x, (z, y)
 * pairs in order up it (from the water in front, up the face and, under a throwing lip, out under it to its edge and back
 * over its top, then down the back), into `out`; and the land's height at a wave-local point, if any. */
export interface DroneWater {column(x:number,out:number[]):void;ground(x:number,z:number):number|undefined}
export interface DroneCamInput {
 /** Wave-local, before mirroring: x along the line (the way it peels), z toward the beach. */
 rider:Vector3;crest:Vector3;lip?:Vector3;height:number;aspect:number;time:number;
 airborne?:boolean;airBounds?:Box3;tube?:number;
 /** 0-1: a bottom turn loading toward the lip. */lipFocus?:number;
 /** Where the lip first pitches (wave-local): the barrel's mouth. */apex?:Vector3;
 sectionAt?:Vector3;sectionCue?:number;
 moment?:DroneMoment;
 water?:DroneWater;
}
/** The heights a cross-section's polyline ((z, y) pairs, in order up it) has at z: half-open, so a vertex counts once. */
export function columnCrossings(points:readonly number[],z:number,out:number[]){
 out.length=0;
 for(let k=0;k+3<points.length;k+=2){
  const za=points[k],zb=points[k+2];
  if((za<=z)!==(zb<=z)){const t=(z-za)/(zb-za);out.push(points[k+1]+(points[k+3]-points[k+1])*t);}
 }
 return out;
}

/** Whether the 2D segment (az, ay)-(bz, by) crosses a cross-section's polyline ((z, y) pairs), the sea carried on level
 * past its ends. */
export function segmentCrossesColumn(points:readonly number[],az:number,ay:number,bz:number,by:number){
 const n=points.length;if(n<4)return false;
 const cut=(pz:number,py:number,qz:number,qy:number)=>{
  const d=(bz-az)*(qy-py)-(by-ay)*(qz-pz);if(Math.abs(d)<1e-12)return false;
  const t=((pz-az)*(qy-py)-(py-ay)*(qz-pz))/d,u=((pz-az)*(by-ay)-(py-ay)*(bz-az))/d;
  return t>=0&&t<=1&&u>=0&&u<=1;
 };
 for(let k=0;k+3<n;k+=2)if(cut(points[k],points[k+1],points[k+2],points[k+3]))return true;
 // (The sea on past each end.)
 const out0=points[0]+Math.sign(points[0]-points[2]||1)*1e4,out1=points[n-2]+Math.sign(points[n-2]-points[n-4]||-1)*1e4;
 return cut(out0,points[1],points[0],points[1])||cut(points[n-2],points[n-1],out1,points[n-1]);
}

const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const UP=new Vector3(0,1,0);
const LIP_MOVES=new Set(['snap','reo','release','blast','carve360','floater','arc','flair']);
const TRIMS:readonly DroneShotKind[]=['trim','trim-front','trim','trim-chase'];
/** Each moment's after-shot and how long it holds (DRONE_CAM's field). */
const AFTER:Partial<Record<DroneShotKind,DroneShotKind>>={air:'landing',tube:'exit',lip:'lip','over-lip':'over-lip',cutback:'cutback'};
const AFTER_HOLD:Partial<Record<DroneShotKind,'landing'|'exit'|'afterLip'|'afterCutback'>>={air:'landing',tube:'exit',lip:'afterLip','over-lip':'afterLip',cutback:'afterCutback'};

/** One axis flown to a goal at capped speed and acceleration, braking in time (no overshoot), the last of the way eased
 * in exponentially (rate `k`): an S-curve from rest to rest. With `feed`, the goal's own pace (read smoothly, slower than
 * `feed`; a faster jump is a new goal) is added, so it keeps up with a goal on the move. */
class Mover {
 p=0;v=0;private goal=NaN;private pace=0;
 snap(goal:number){this.p=goal;this.v=0;this.goal=goal;this.pace=0;}
 step(goal:number,dt:number,vMax:number,aMax:number,k=3,feed=0){
  if(feed>0&&Number.isFinite(this.goal)){const raw=(goal-this.goal)/dt;if(Math.abs(raw)<feed)this.pace+=(raw-this.pace)*(1-Math.exp(-dt/.1));}
  this.goal=goal;
  const e=goal-this.p,s=Math.sign(e),d=Math.abs(e);
  const want=this.pace+s*Math.min(vMax,Math.sqrt(2*aMax*.8*d),k*d);
  this.v+=clamp(want-this.v,-aMax*dt,aMax*dt);
  this.p+=this.v*dt;
  return this.p;
 }
}
/** A critically damped follow of a moving goal, fed the goal's own (smoothed) pace: no lag on steady motion, no jitter. */
class Follow {
 p=0;v=0;private last=0;private pace=0;private fresh=true;
 /** Straight to the goal; the next step picks up its pace (a view chosen mid-ride starts already moving with it). */
 snap(goal:number){this.p=goal;this.v=0;this.last=goal;this.pace=0;this.fresh=true;}
 step(goal:number,dt:number,rate:number){
  const raw=(goal-this.last)/dt;this.last=goal;
  if(this.fresh){this.fresh=false;this.pace=this.v=clamp(raw,-40,40);this.p=goal;return goal;}
  this.pace+=(clamp(raw,-40,40)-this.pace)*(1-Math.exp(-8*dt));
  const e0=this.p-(goal-this.pace*dt),ev0=this.v-this.pace,c=ev0+rate*e0,k=Math.exp(-rate*dt);
  this.p=goal+(e0+c*dt)*k;this.v=this.pace+(ev0-rate*c*dt)*k;
  return this.p;
 }
}

/** The FPV drone's rig, wave-local before mirroring (GameCameraRig mirrors it to the break). */
export class DroneCam {
 readonly position=new Vector3();readonly target=new Vector3();readonly up=new Vector3(0,1,0);
 fov:number=DRONE_CAM.shots.trim.lens;
 /** The shot it is flying now. */
 shot:DroneShotKind='trim';
 private held=0;private after=0;private live=false;private afterShot:DroneShotKind='trim';private trimAge=0;private trimTurn=0;private lips=0;private lipShot:DroneShotKind='lip';
 private airAge=0;private airFrom=0;private airDir=1;private riderVy=0;private lastY=0;private heading=0;private turning=0;private covered=0;
 private side=1;private ready=false;
 private az=new Mover();private dist=new Mover();private y=new Mover();private lens=new Mover();
 private ax=new Follow();private az0=new Follow();
 private lx=new Follow();private ly=new Follow();private lz=new Follow();private ox=new Mover();private oy=new Mover();private oz=new Mover();
 private lift=0;private pull=0;private back=0;private sweepRate=0;private toRider=new Vector3(1,0,0);private lastRider=new Vector3(Infinity,0,0);
 private look=new Vector3(1,0,0);
 private P=new Vector3();private A=new Vector3();private R=new Vector3();private Q=new Vector3();private f=new Vector3();private right=new Vector3();private upward=new Vector3();private v=new Vector3();
 private hits:number[]=[];
 /** This frame's cross-sections, by x (to a quarter metre), and spare arrays for them. */
 private columns=new Map<number,number[]>();private spare:number[][]=[];
 /** In the tube's open air (under the lip) rather than the open air over the water. */
 private cavity=false;private uncovered=0;private dive=0;private shut=false;private mouthX=NaN;private mouthAge=0;private spotKnown=false;private spot=new Vector3();private spotAt=new Vector3();private spotProbe=new Vector3();
 private C1=new Vector3();private C2=new Vector3();private C3=new Vector3();
 private rel=new Vector3();private tubeAge=0;private glideBy=new Vector3();private glideVel=new Vector3();private lastStep=new Vector3();private stepped=false;private wipeDist=0;private wipeY=0;
 reset(){this.ready=false;}
 get label(){return droneShotLabel(this.shot);}

 /** The shot for this moment, and its start-up (the air's orbit, a new lip hit's angle). The moments (a wipeout, an
  * air, the tube, a lip hit, a cutback) start at once (flown to, never cut) and hold their after-shot when over; between them, the takeoff,
  * a section coming, a bottom turn (held at least `hold`) and the trims in turn. */
 private direct(i:DroneCamInput,dt:number,first:boolean){
  const C=DRONE_CAM,m=i.moment,move=m?.move,lipMove=!!move&&LIP_MOVES.has(move);
  if(first){this.held=this.after=this.trimAge=0;this.trimTurn=0;}
  this.held+=dt;this.after=Math.max(0,this.after-dt);
  const was=this.shot;let next:DroneShotKind;
  if(m?.wipeout)next='wipeout';
  else if(i.airborne)next='air';
  else if((i.tube??0)>0||this.covered>C.coveredIn)next='tube';
  else if(lipMove){if(was!==this.lipShot||first)this.lipShot=this.lips++%2?'over-lip':'lip';next=this.lipShot;}
  else if(move==='cutback')next='cutback';
  else if(this.after>0)next=this.afterShot;
  else if(m&&(m.entry==='paddling'||m.entry==='missed'))next='paddle';
  else if(m&&(m.entry==='popup'||m.entry==='riding'&&m.rideAge<C.drop))next='drop';
  else{
   const cue=i.sectionAt?clamp(i.sectionCue??0,0,1):0,bottom=clamp(i.lipFocus??0,0,1);
   if(cue>C.sectionIn||was==='section'&&cue>.1)next='section';
   // (A bottom turn: low on the face, loading toward the lip and turning up it; held while he comes round, at most
   // `bottomMost` s.)
   else if(bottom>C.bottomIn&&this.turning>C.turnIn&&was!=='bottom'||was==='bottom'&&this.held<C.bottomMost&&(this.held<C.hold||bottom>C.bottomOut&&this.turning>C.turnOut))next='bottom';
   else{
    // (A long trim moves on round him: ahead, out front, ahead again, then chasing.)
    if(!was.startsWith('trim'))this.trimAge=0;
    this.trimAge+=dt;if(this.trimAge>C.trimEvery){this.trimAge=0;this.trimTurn++;}
    next=TRIMS[this.trimTurn%TRIMS.length];
   }
  }
  // A moment over (the shot was its own, not its after-shot): its after-shot, unless another moment follows straight on.
  const end=AFTER[was],live=next==='wipeout'||next==='air'||next==='tube'||lipMove||move==='cutback';
  if(end&&this.live&&!live&&!first){this.afterShot=end;this.after=C[AFTER_HOLD[was]!];next=end;}
  this.live=live;
  // The air's orbit: from where it is now, on round toward his front (and past it).
  if(next==='air'&&was!=='air'){this.airAge=0;this.airFrom=this.az.p;this.airDir=this.az.p<Math.PI/2?1:-1;}
  // (A wipeout: back and up from where it was as it starts, held there.)
  if(next==='wipeout'&&(was!=='wipeout'||first)){this.wipeDist=this.dist.p+C.wipeBack;this.wipeY=this.y.p+C.wipeUp;}
  if(next!==was){this.held=0;this.shot=next;}
 }

 update(i:DroneCamInput,dt:number,snap=false){
  // (The rider placed somewhere new, further in a frame than anyone rides: a new shot there, not a flight.)
  const C=DRONE_CAM,r0=i.rider;
  if(!Number.isFinite(r0.x+r0.y+r0.z)||r0.y<C.glitch[0]||r0.y>C.glitch[1])return;
  const first=snap||!this.ready||this.lastRider.distanceTo(r0)>Math.max(C.jump,40*dt);dt=clamp(dt,0,.1);
  this.lastRider.copy(i.rider);
  // Paused (no time passing): it holds where it is.
  if(!first&&dt<=0)return;
  for(const c of this.columns.values())this.spare.push(c);this.columns.clear();
  const H=Math.max(.6,i.height),r=i.rider,lip=i.lip??i.crest,t=i.time,m=i.moment;
  // How long the lip has been over him (the water over his head twice: its underside and its top): in the barrel by its
  // shape, before the ride says so (or as he turns back up into the curl).
  // (Placed under the lip, a fresh start: in the tube's shot at once.)
  if(i.water&&!i.airborne){let over=0;for(const h of this.crossings(i,r.x,r.z))if(h>r.y+1.3)over++;this.covered=over>=2&&over%2===0?(first?DRONE_CAM.coveredIn+dt:this.covered+dt):0;}
  else this.covered=0;
  // How fast his line is turning up the face (rad/s, eased): a bottom turn coming round.
  if(m&&!i.airborne){
   const heading=Math.atan2(m.across??0,Math.abs(m.along));
   const rate=first?0:(heading-this.heading)/dt;this.heading=heading;
   this.turning=first?0:this.turning+(rate-this.turning)*(1-Math.exp(-dt/.15));
  }
  this.direct(i,dt,first);
  const shot=C.shots[this.shot],kind=this.shot;
  // Which way along the line he is going: the side of him that is ahead (the angles mirror up the line for a rider
  // going that way; between, a cutback, it arcs round his front).
  if(!i.airborne&&!m?.wipeout&&m){const goal=clamp(m.along/C.sideSpeed,-1,1);this.side=first?(Math.sign(goal)||1):this.side+(goal-this.side)*(1-Math.exp(-dt/C.side));}
  const side=this.side;
  // His vertical speed (the air: rising or falling).
  this.riderVy=first?0:this.riderVy+((r.y-this.lastY)/Math.max(dt,1e-3)-this.riderVy)*(1-Math.exp(-dt/.08));this.lastY=r.y;
  // The goal round him: its angle (mirrored for his side), distance, height.
  const weave=shot.weave,[pa,pu]=C.weavePeriods;
  // (The tube's shots are filmed from its mouth, down the line, whichever way he is pointing: turned back up into the
  // closing curl he is still in the barrel that opens down the line.)
  let az=Math.PI/2+(shot.az-Math.PI/2)*(kind==='tube'||kind==='exit'?1:side);
  if(kind==='air'){this.airAge+=dt;az=this.airFrom+this.airDir*C.sweep*smooth(0,C.sweepTime,this.airAge);}
  else if(kind==='landing'||kind==='wipeout')az=this.az.p;
  az+=weave*C.weaveAz*Math.sin(2*Math.PI*t/pa);
  az=clamp(az,-.35,Math.PI+.35);
  let dist=shot.dist+shot.distH*H,hurry=false;
  if(kind==='tube')dist-=clamp(m?.tubeDepth??0,0,1)*1.1;
  if(kind==='wipeout')dist=Math.max(dist,this.wipeDist);
  const water=this.waterUnder(i,r.x+Math.cos(this.az.p)*this.dist.p,r.z+Math.sin(this.az.p)*this.dist.p,r.y-1);
  // (At the lip: level with him at least, as he climbs past its edge to hit it, so it never looks up at empty face.)
  const ref=shot.ref==='water'?water:shot.ref==='lip'?Math.max(lip.y,r.y+.4):r.y;
  let yGoal=ref+shot.up+weave*C.weaveUp*Math.sin(2*Math.PI*t/pu+1.1);
  if(kind==='tube'){
   yGoal+=C.tubeWeave[1]*Math.sin(t*1.7+.4);az+=C.tubeWeave[0]/Math.max(2,dist)*Math.sin(t*1.13);
   // Into the barrel by its mouth, as a pilot flies it: first lined up just outside the mouth (where the lip starts to
   // throw: the apex) at his height on his line, then back up the tube toward him (over `dive` s), never in through the
   // curtain; backing out to line up again if the way in is shut.
   // (Not seen from there, the curtain or the barrel's curve between: straight on in, on his line, flown, never cut.)
   const P0=this.position,hidden=!first&&!this.cavity&&this.hidden(i,P0,r);hurry=hidden;
   // (Its tube bent round with the crest where that turns toward land, Teahupoʻo's: measured from his line there.)
   const bend=(x:number)=>this.faceZ(i,x)-this.faceZ(i,r.x),out=hidden?0:C.mouthOut;
   // (A long tube's mouth may be far off down the line: never further than `mouthFar` m ahead of him, but in the open and
   // seeing him: under the lip or the face it is held up over their top (it gets under a lip only from inside the tube), so
   // it sat on top of the barrel with him hidden under it, never lined up.)
   const spot=this.openSpot(i,r,Math.min(this.mouth(i,r,first),r.x+C.mouthFar)+C.mouth,yGoal,out,bend,H,first);
   const inTube=r.x+Math.cos(az)*dist,mouth=Math.max(inTube,spot.x),wait=mouth>inTube?spot.z-r.z:out+bend(mouth);
   const lined=P0.x>mouth-C.mouth-.3&&Math.abs(P0.y-yGoal)<1.2&&P0.z-r.z<wait+1;
   this.dive=first||this.cavity?1:clamp(this.dive+(lined&&!this.shut?1:-1)*dt/C.dive,0,1);
   // (Outside the mouth a little in front of his line, the barrel's opening square to the lens; then in up the tube.)
   const x=r.x+Math.cos(az)*dist,z=Math.sin(az)*dist,w=this.dive<1?smooth(0,1,this.dive):1;
   const along=this.dive<1?mouth+(x-mouth)*w:x,across=this.dive<1?wait+(z+bend(along)-wait)*w:z+bend(along);
   az=Math.atan2(across,along-r.x);dist=Math.hypot(along-r.x,across);
  }else{this.dive=0;this.shut=false;}
  if(i.apex&&kind!=='tube'&&kind!=='air'&&kind!=='wipeout'&&kind!=='over-lip'){
   // Never hovering where the lip lands: low in front of the face (or at the lip for his hit) with the barrel throwing, it
   // keeps `clearOfLip` m down the line of the barrel's mouth (looking back into the pocket), as far as he is ahead of it:
   // there already if the lip comes over him, never behind the curtain.
   const x=r.x+Math.cos(az)*dist,z=Math.sin(az)*dist,least=Math.min(this.mouth(i,r,first)+C.clearOfLip,r.x+Math.max(dist,C.clearOfLip)+1.5);
   if(z>0&&(kind==='lip'||yGoal<lip.y+.5)&&x<least){const along=least-r.x;az=Math.atan2(z,along);dist=Math.hypot(along,z);}
  }
  if(kind==='air'&&this.riderVy<0)yGoal=r.y+shot.up*.4;
  if(kind==='wipeout')yGoal=Math.max(yGoal,this.wipeY,r.y+C.wipeUp+.4*H);
  // The air: far enough off to hold his whole body (and its tricks) in the lens.
  if(kind==='air'||kind==='landing'){const half=Math.atan(Math.tan(shot.lens*Math.PI/360)*Math.min(1,Math.max(.45,i.aspect))*C.frame);dist=Math.max(dist,this.airRadius(i)/Math.sin(half));}
  // The look: his middle, leaning toward the lip and along the line; in the air down toward the landing as he falls.
  const A=this.A.set(r.x+shot.lead*side,r.y+.9,r.z);
  if(shot.lip>0)A.lerp(this.Q.set(lip.x,lip.y,lip.z),shot.lip);
  if(kind==='air'&&this.riderVy<0){const fall=smooth(0,4,-this.riderVy);A.x+=C.landingLean*side*fall;A.y-=C.landingLean*fall;}
  // (Never so wide that he is small: his body at least `size` of the frame's height, by its distance from him now.)
  let lens:number=shot.size>0?Math.min(shot.lens,2*Math.atan(C.bodyHeight/(2*shot.size*Math.max(1,this.position.distanceTo(r))))*180/Math.PI):shot.lens;
  const cue=i.sectionAt&&kind==='section'?clamp(i.sectionCue??0,0,1):0;
  if(cue>0){
   // What's coming: behind him to show it down the line, or (behind him: a closeout standing up) in front looking back.
   const behind=(i.sectionAt!.x-r.x)*side<0;
   if(behind)az=Math.PI/2+(.35-Math.PI/2)*side;
   A.lerp(this.Q.copy(i.sectionAt!),C.sectionAim*cue);
  }
  const pace=shot.pace*(hurry?C.hiddenPace:1);
  if(first){
   this.az.snap(az);this.dist.snap(dist);this.y.snap(yGoal);this.lens.snap(lens);
   this.ax.snap(r.x);this.az0.snap(r.z);this.lx.snap(r.x);this.ly.snap(r.y+.9);this.lz.snap(r.z);
   this.ox.snap(A.x-r.x);this.oy.snap(A.y-r.y-.9);this.oz.snap(A.z-r.z);
   this.lift=0;this.pull=0;
  }else{
   this.az.step(az,dt,C.orbit*pace,C.orbitAccel*pace,3);
   this.dist.step(dist,dt,C.reach*pace,C.reachAccel*pace,3);
   // (Height: kept up with the rider's own climb, the goal's pace fed in.)
   this.y.step(yGoal,dt,C.climb*pace,C.climbAccel*pace+10,3.5,25);
   this.ax.step(r.x,dt,C.follow);this.az0.step(r.z,dt,C.follow);
   // (The look: on him, followed as he moves, and its lean off him (toward the lip, along the line) flown there.)
   this.lx.step(r.x,dt,C.aim);this.ly.step(r.y+.9,dt,C.aim);this.lz.step(r.z,dt,C.aim);
   this.ox.step(A.x-r.x,dt,C.lean,C.leanAccel,4);this.oy.step(A.y-r.y-.9,dt,C.lean,C.leanAccel,4);this.oz.step(A.z-r.z,dt,C.lean,C.leanAccel,4);
  }
  // Where that puts it, round his followed spot.
  const P=this.P.set(this.ax.p+Math.cos(this.az.p)*this.dist.p,this.y.p,this.az0.p+Math.sin(this.az.p)*this.dist.p);
  P.y+=C.bob*(.6*Math.sin(t*1.9)+.4*Math.sin(t*3.1+.7));
  const R=this.R.set(r.x,r.y+.95,r.z),aspect=Math.max(.45,i.aspect);
  // Far enough off that his whole body (in the air, the air's bounds) fits a `fitLens` lens (the rest of the lens is
  // headroom for the look's lag): out at once, eased back in.
  const air=kind==='air'||kind==='landing',radius=air?this.airRadius(i):C.body;
  const fits=radius/Math.sin(Math.atan(Math.tan(C.fitLens*Math.PI/360)*Math.min(1,aspect)*C.frame));
  const away=this.v.subVectors(P,R);away.y=Math.max(0,away.y);
  const gap=away.length(),back=Math.max(0,fits-gap);
  this.back=first||back>this.back?back:this.back+(back-this.back)*(1-Math.exp(-dt/C.settle));
  if(this.back>0&&gap>1e-3)P.addScaledVector(away,this.back/gap);
  // Out of the water and off the land (or, in the tube, in its open air), its sightline to him clear.
  this.keepClear(i,P,R,H,dt,first,kind==='tube');
  // One shot: what moved it further in a frame than it flies is flown off over `glide` s instead (along the straight way
  // from where it was, round his followed spot, which keepClear found clear), never into the water.
  const rel=this.v.subVectors(P,this.C2.set(this.ax.p,this.ly.p,this.az0.p));
  if(first){this.glideBy.set(0,0,0);this.glideVel.set(0,0,0);this.stepped=false;this.tubeAge=0;}
  else{
   // (The offset eased out, critically damped: its speed carried on.)
   const w=1/C.glide,k=Math.exp(-w*dt),c=this.Q.copy(this.glideVel).addScaledVector(this.glideBy,w);
   this.glideBy.addScaledVector(c,dt).multiplyScalar(k);this.glideVel.addScaledVector(c,-w*dt).multiplyScalar(k);
   // (A change of its speed past `jolt`: the rest taken up by the offset.)
   const step=this.C3.subVectors(rel,this.rel);
   if(this.stepped){
    const dv=this.Q.subVectors(step,this.lastStep),most=C.jolt*dt*dt,len=dv.length();
    if(len>most){dv.multiplyScalar((len-most)/len);this.glideBy.sub(dv);step.sub(dv);}
   }
   this.lastStep.copy(step);this.stepped=true;
   // (Never into the water for it, but in the tube's air and just out of it: where the tube closes out on him, the lip
   // landing on it too, the lens is doused a moment rather than jump.)
   this.tubeAge=this.cavity?C.tubeWet:Math.max(0,this.tubeAge-dt);
   for(let n=0;n<5&&this.tubeAge<=0&&this.glideBy.lengthSq()>1e-8;n++){
    const G=this.C1.copy(P).add(this.glideBy);
    if(!this.solid(i,G.x,G.y,G.z,.1))break;
    const keep=n<4?.5:0;this.glideBy.multiplyScalar(keep);this.glideVel.multiplyScalar(keep);
   }
  }
  this.rel.copy(rel);P.add(this.glideBy);
  // The look, turned at a capped rate (more only while he is near the frame's edge), and the lens to hold him.
  this.target.set(this.lx.p+this.ox.p,this.ly.p+this.oy.p,this.lz.p+this.oz.p);
  const f=this.f.subVectors(this.target,P);const reach=Math.max(1,f.length());f.divideScalar(reach);
  const off=this.v.subVectors(R,P).normalize();
  if(first){this.look.copy(f);this.sweepRate=0;}
  else{
   // (As fast as he crosses its view, too: a launch is followed, never lost. Only its own swings are held to `turn`.)
   this.sweepRate+=(Math.acos(clamp(off.dot(this.toRider),-1,1))/dt-this.sweepRate)*(1-Math.exp(-dt/.05));
   const edge=Math.acos(clamp(off.dot(this.look),-1,1))/Math.max(.2,Math.atan(Math.tan(this.fov*Math.PI/360)*Math.min(1,aspect)));
   const most=Math.max(C.turn+(C.turnMost-C.turn)*smooth(C.edge,1,edge),Math.min(C.turnMost*1.5,this.sweepRate*1.15))*dt,angle=Math.acos(clamp(this.look.dot(f),-1,1));
   if(angle>most){
    // (Turned exactly `most` toward it, about the axis between: a chord's lerp turns further than its share.)
    const axis=this.Q.crossVectors(this.look,f);
    if(axis.lengthSq()>1e-12)this.look.applyAxisAngle(axis.normalize(),most).normalize();else this.look.copy(f);
   }else this.look.copy(f);
  }
  this.toRider.copy(off);
  let need=this.fit(i,P,R,aspect,air);
  // (Only so smooth as keeps him in the air in frame: where no lens would hold his air, it stands off as far as it must, at
  // once, if that holds him better.)
  if(air&&need>C.lensMost&&this.glideBy.lengthSq()>0){
   const raw=this.fit(i,this.C1.copy(P).sub(this.glideBy),R,aspect,air);
   if(raw<need){P.sub(this.glideBy);this.glideBy.set(0,0,0);this.glideVel.set(0,0,0);need=raw;}
  }
  this.target.copy(P).addScaledVector(this.look,reach);
  lens=clamp(Math.max(lens,need),C.lensLeast,C.lensMost);
  if(cue>0)lens=Math.max(lens,lens+(Math.min(C.sectionLens,this.fitPoint(P,this.Q.copy(i.sectionAt!),aspect)/C.sectionFrame*2*180/Math.PI)-lens)*cue);
  if(first)this.lens.snap(lens);else this.lens.step(lens,dt,60,240,C.zoom);
  // (Never narrower than holds him now: the lens opens as fast as it may, eases back in.)
  const open=clamp(Math.max(this.lens.p,need),C.lensLeast,C.lensMost);
  // (Faster only as far as holds him inside the frame's very edge.)
  this.fov=first?open:Math.max(clamp(open,this.fov-C.lensRate*dt,this.fov+C.lensRate*dt),Math.min(open,need*C.frame));
  // (The horizon level: no roll.)
  this.up.copy(UP);
  this.position.copy(P);this.ready=true;
 }

 /** Where the barrel's mouth is on his line (wave-local x): down the line of the last stretch the lip is over a point at
  * his height on his line, looked for round where it starts to pitch (the apex) every `mouthEvery` frames; the apex
  * itself where it is open. */
 private mouth(i:DroneCamInput,r:Vector3,first:boolean){
  const C=DRONE_CAM,a=i.apex?.x;
  if(a===undefined||!i.water)return a??-Infinity;
  if(first||--this.mouthAge<=0||!Number.isFinite(this.mouthX)){
   this.mouthAge=C.mouthEvery;
   // (Along his line in the tube, bent round with the crest where it turns.)
   const y=r.y+.9,z=r.z+.35-this.faceZ(i,r.x);let last=-Infinity;
   for(let x=a-6;x<=a+C.mouthScan;x+=1.5){let over=0;for(const h of this.crossings(i,x,z+this.faceZ(i,x)))if(h>y)over++;if(over>=2&&over%2===0)last=x;}
   // (Kept relative to the apex in between: the barrel runs on down the line with it.)
   this.mouthX=(Number.isFinite(last)?last+1.5:a)-a;
  }
  return a+this.mouthX;
 }
 /** Where it waits at the barrel's mouth (wave-local; y given): from x on down the line (every 1.5 m, at most `spotScan` m
  * on), the first spot in the open at height y that sees him: out from `out` m in front of his line (bent with the crest)
  * every metre, as far as `spotOut` m more, to the first open air there (off the face, nothing over it), never out from
  * under the lip (the curtain's front). None: the nearest open air. Looked for with the mouth (every `mouthEvery` frames, not
  * from inside the tube), kept relative to him in between. */
 private openSpot(i:DroneCamInput,r:Vector3,x:number,y:number,out:number,bend:(x:number)=>number,H:number,first:boolean){
  const C=DRONE_CAM,S=this.spot;
  if(!i.water||!Number.isFinite(x))return S.set(x,y,r.z+out);
  if(first||!this.spotKnown||(!this.cavity&&this.mouthAge===C.mouthEvery)){
   const clearance=C.clear+C.clearH*H;let found=false,open=false;
   for(let on=0;on<=C.spotScan&&!found;on+=1.5){
    const sx=x+on,z0=r.z+out+bend(sx);let lip=false;
    for(let dz=0;dz<=C.spotOut;dz++){
     // (Off the face out to the open air: from under the lip, it is the curtain's front there, on down the line.)
     if(this.waterUnder(i,sx,z0+dz,-Infinity)+clearance>y+C.spotRise){if(!lip){let over=0;for(const h of this.crossings(i,sx,z0+dz))if(h>y)over++;lip=over>=2&&over%2===0;}continue;}
     if(lip)break;
     const sees=!this.hidden(i,this.spotProbe.set(sx,y,z0+dz),r);
     if(sees||!open){this.spotAt.set(sx-r.x,0,z0+dz-r.z);open=true;found=sees;}
     break;
    }
   }
   if(!open)this.spotAt.set(x-r.x,0,out+bend(x));
   this.spotKnown=true;
  }
  return S.set(r.x+this.spotAt.x,y,r.z+this.spotAt.z);
 }
 /** Where the wave's face is at x, as z (its first rise to half its height, from the water in front): the tube runs
  * along it, bent where the crest turns toward land. */
 private faceZ(i:DroneCamInput,x:number){
  if(!i.water)return 0;
  const c=this.column(i,x);let top=-Infinity;
  for(let k=1;k<c.length;k+=2)top=Math.max(top,c[k]);
  const half=c.length>=2?c[1]+(top-c[1])/2:0;
  for(let k=0;k+3<c.length;k+=2)if(c[k+1]<half&&c[k+3]>=half)return c[k]+(c[k+2]-c[k])*(half-c[k+1])/(c[k+3]-c[k+1]);
  return c.length>=2?c[0]:0;
 }
 /** The wave's cross-section at x (to a quarter metre), once a frame. */
 private column(i:DroneCamInput,x:number){
  const key=Math.round(x*4);let c=this.columns.get(key);
  if(!c){c=this.spare.pop()??[];c.length=0;i.water!.column(key/4,c);this.columns.set(key,c);}
  return c;
 }
 /** The heights where the wave's surface crosses a wave-local point's vertical (the sea's level past its ends). */
 private crossings(i:DroneCamInput,x:number,z:number){
  const c=this.column(i,x),out=columnCrossings(c,z,this.hits),n=c.length;
  if(!out.length&&n>=4)out.push(Math.abs(z-c[0])<Math.abs(z-c[n-2])?c[1]:c[n-1]);
  return out;
 }
 /** The water's (or land's) top under a wave-local point: the highest of the surface's heights and the ground there. */
 private waterUnder(i:DroneCamInput,x:number,z:number,fallback:number){
  if(!i.water)return Math.max(0,fallback);
  let top=i.water.ground(x,z)??-Infinity;
  for(const h of this.crossings(i,x,z))top=Math.max(top,h);
  return top>-Infinity?top:fallback;
 }
 /** Inside the water (under an odd number of the surface's heights) or the land at a point, or within `margin` m of it. */
 private solid(i:DroneCamInput,x:number,y:number,z:number,margin:number){
  if(!i.water)return y<margin;
  const g=i.water.ground(x,z);
  if(g!==undefined&&y-margin<g)return true;
  const hits=this.crossings(i,x,z);
  let above=0;for(const h of hits){if(h>y)above++;if(Math.abs(h-y)<margin)return true;}
  return (above&1)===1;
 }
 /** Water or land across the straight way from a to b (the wave's cross-sections at both ends and halfway, the land at
  * a few points along it). */
 private wet(i:DroneCamInput,a:Vector3,b:Vector3){
  for(const x of [a.x,(a.x+b.x)/2,b.x])if(segmentCrossesColumn(this.column(i,x),a.z,a.y,b.z,b.y))return true;
  for(let k=0;k<=4;k++){const s=k/4,g=i.water!.ground(a.x+(b.x-a.x)*s,a.z+(b.z-a.z)*s);if(g!==undefined&&a.y+(b.y-a.y)*s<g)return true;}
  return false;
 }
 /** It can fly from a (where it was) to b without going through water or land (from inside the water: any way out). */
 private reach(i:DroneCamInput,a:Vector3,b:Vector3){return this.solid(i,a.x,a.y,a.z,0)||!this.wet(i,a,b);}
 /** How far it must rise (m, at once) to keep `clear` over the water and the land there, and its sightline to him clear of
  * them (over the top of the water where the way to him is wet). */
 private openLift(i:DroneCamInput,P:Vector3,R:Vector3,H:number,sight:boolean){
  const C=DRONE_CAM,clearance=C.clear+C.clearH*H,floor=this.waterUnder(i,P.x,P.z,-Infinity);
  let need=floor+clearance;
  if(sight&&this.wet(i,P,R)){
   let see=need;
   for(let k=1;k<5;k++){
    // (As far as 85% of the way: his own wave is under him.)
    const s=k/5*.85,x=P.x+(R.x-P.x)*s,z=P.z+(R.z-P.z)*s,top=this.waterUnder(i,x,z,-Infinity);
    if(top>-Infinity)see=Math.max(see,(top+C.sight-R.y*s)/(1-s));
   }
   // (Only so far for a sight of him: a lip about to cover him isn't seen over.)
   need=Math.max(need,Math.min(see,R.y+C.sightMost+C.sightMostH*H));
  }
  return {lift:clamp(need-P.y,0,C.liftMost),floor,clear:clamp(floor+clearance-P.y,0,C.liftMost)};
 }
 /** The water between it and both his head and his hips (by the wave's sections). */
 private hidden(i:DroneCamInput,P:Vector3,r:Vector3){
  if(!i.water)return false;
  return this.wet(i,P,this.C3.set(r.x,r.y+1.5,r.z))&&this.wet(i,P,this.C3.set(r.x,r.y+.9,r.z));
 }
 /** In the tube's air: from him out toward P as far as stays in the air with its margin (0-1 of the way). */
 private inside(i:DroneCamInput,R:Vector3,P:Vector3){
  const steps=8;
  for(let k=1;k<=steps;k++){const s=k/steps;if(this.solid(i,R.x+(P.x-R.x)*s,R.y+(P.y-R.y)*s,R.z+(P.z-R.z)*s,DRONE_CAM.tubeClear*Math.min(1,s*3)))return (k-1)/steps;}
  return 1;
 }
 /** Out of the water and off the land. Over the open water: `clear` m over the top (a lip's hollow counted solid), its
  * sightline to him over it, rising at once and settling back. In the tube (under the lip, in its air): as far out from him
  * toward its spot as stays in the air (`tubeClear` m off the water every way), eased back out. It goes from the one to the
  * other only where it can fly there without passing through water: into the tube for the tube's shot (or when lifting
  * over the lip would mean going through it), out once its spot is clear of the lip. */
 private keepClear(i:DroneCamInput,P:Vector3,R:Vector3,H:number,dt:number,first:boolean,tube:boolean){
  const C=DRONE_CAM;
  if(!i.water){P.y=Math.max(P.y,C.clear);this.cavity=false;return;}
  let over=0;const hits=this.crossings(i,P.x,P.z);for(const h of hits)if(h>P.y)over++;
  const covered=over>=2&&over%2===0&&!this.solid(i,P.x,P.y,P.z,0);
  // (In the tube's shot he is under the lip: no rising over it sees him; it comes in under it instead.)
  const open=this.openLift(i,P,R,H,!tube),prev=this.position;
  let cavity=this.cavity;
  if(first)cavity=covered&&tube;
  else if(!cavity&&covered){
   const inP=this.C1.lerpVectors(R,P,Math.max(.12,this.inside(i,R,P))),outP=this.C2.copy(P);outP.y+=open.lift;
   // (Where it is, not lifted, and the lip come over it there: it is in the tube's air already.)
   const already=this.lift<.05&&!this.solid(i,P.x,P.y,P.z,C.tubeClear);
   if(tube?already||this.reach(i,prev,inP):!this.reach(i,prev,outP)&&this.reach(i,prev,inP))cavity=true;
   // (The tube's way in shut: it backs out to line up again.)
   this.shut=tube&&!cavity;
  }else{
   this.shut=false;
   // (Out of the tube only by a clear way: never up through the lip, even with the water closed over where it was.)
   this.uncovered=cavity&&!covered?this.uncovered+dt:0;
   if(cavity&&this.uncovered>C.tubeOut){const outP=this.C2.copy(P);outP.y+=open.lift;if(!this.solid(i,prev.x,prev.y,prev.z,0)&&!this.wet(i,prev,outP))cavity=false;}
  }
  if(cavity!==this.cavity&&!first){this.lift=0;this.pull=0;}
  this.cavity=cavity;
  if(cavity){
   // (Drawn in toward him as the water closes in, quickly but not at once, unless it is in the water now.)
   const pull=1-this.inside(i,R,P);
   this.pull=first||this.solid(i,P.x,P.y,P.z,0)?Math.max(pull,this.pull):this.pull+(pull-this.pull)*(1-Math.exp(-dt/(pull>this.pull?C.tubeIn:C.tubeSettle)));
   // (No nearer him than `tubeNear` m where the air there allows: he fits the lens.)
   if(this.pull>0){
    const far=this.C3.copy(P),gap=far.distanceTo(R),least=Math.min(1,C.tubeNear/Math.max(gap,1e-3));
    P.lerpVectors(R,far,Math.max(least,1-this.pull));
    if(this.solid(i,P.x,P.y,P.z,0))P.lerpVectors(R,far,Math.max(.12,1-this.pull));
   }
   this.lift=0;return;
  }
  this.pull=0;
  // (Up for a sight of him eased over `sightRise` s; up off the water at once.)
  this.lift=first?open.lift:this.lift+(open.lift-this.lift)*(1-Math.exp(-dt/(open.lift>this.lift?C.sightRise:C.settle)));
  this.lift=Math.max(this.lift,open.clear);
  P.y+=this.lift;
  // (Never under the water's top, however the lift is easing.)
  P.y=Math.max(P.y,open.floor+.3);
 }
 /** His body's reach round his middle (m): in the air, the air's bounds. */
 private airRadius(i:DroneCamInput){
  let radius:number=DRONE_CAM.airBody;const b=i.airBounds;
  if(b&&!b.isEmpty()){const c=this.Q.set(i.rider.x,i.rider.y+.9,i.rider.z);for(let n=0;n<8;n++)radius=Math.max(radius,this.v.set(n&1?b.max.x:b.min.x,n&2?b.max.y:b.min.y,n&4?b.max.z:b.min.z).distanceTo(c));}
  return radius;
 }
 /** The lens (vertical degrees) that holds his body inside `frame` of the frame, looking along `look`. */
 private fit(i:DroneCamInput,P:Vector3,R:Vector3,aspect:number,air:boolean){
  const radius=air?this.airRadius(i):DRONE_CAM.body;
  const right=this.right.crossVectors(this.look,UP).normalize(),up=this.upward.crossVectors(right,this.look);
  const v=this.v.subVectors(R,P),z=Math.max(.6,v.dot(this.look)),grow=Math.asin(clamp(radius/Math.max(radius+.05,v.length()),0,.99));
  const vertical=Math.atan(Math.abs(v.dot(up))/z)+grow,sideways=Math.min(1.45,Math.atan(Math.abs(v.dot(right))/z)+grow);
  const half=Math.max(vertical,Math.atan(Math.tan(sideways)/aspect))/DRONE_CAM.frame;
  return 2*Math.min(1.45,half)*180/Math.PI;
 }
 /** The half angle (rad, by the vertical) that a point needs from the look's middle. */
 private fitPoint(P:Vector3,S:Vector3,aspect:number){
  const right=this.right.crossVectors(this.look,UP).normalize(),up=this.upward.crossVectors(right,this.look);
  const v=this.v.subVectors(S,P),z=Math.max(.6,v.dot(this.look));
  return Math.max(Math.atan(Math.abs(v.dot(up))/z),Math.atan(Math.abs(v.dot(right))/z/aspect));
 }
}
