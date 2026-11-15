import {Vector3} from 'three';

/** Jetski filmer (the player, Oct 21 2026: "a jetski filmer angle that is like this angle of this clip like a beach angle
 * but as its moving on the jetski it never loses the angle entirely like beach zoom and beach filmer do"). The beach
 * filmer's front-on angle, filmed from a ski out on the flats in front of the wave: it sits `standoffHeights` wave heights
 * (at least `standoff`, at most `standoffMost` m) in from the wave's front, never nearer than `nearest` m (or
 * `nearestHeights` wave heights: clear of the lip's landing and the whitewater), and halfway to the next wave in when that
 * is closer. The front is the foot of the face, `face` wave heights in from the crest or the throwing lip (whichever is
 * further in), or the rider where he is further in still (paddling out in front of the wave, or thrown ahead of it):
 * so the ski doesn't surge in and out with every bottom turn and top turn. It keeps pace down the line, `ahead` of the
 * standoff down the line of the rider (abreast to a little ahead), and in a tube slides on to `tubeAhead` of it (eased
 * over `tubeEase` s) to see into the mouth. The filmer sits on the ski: eye `eye` m over the water, plus `eyeHeights`
 * per metre of wave, at most `eyeMost`.
 *
 * Framing: at least `half` m (or `halfHeights` wave heights, and `across` m across a narrow screen) of frame either side
 * of the rider, the aim `rise` of the half frame above him (headroom, as the beach filmer's) and `lead` of the half width
 * on down the line; and always the whole wave, measured by angle from the ski: the top of the wave (its crest or its lip,
 * `headroom` wave heights over it) no higher than `topAt` of the half frame above the middle, and the rider's feet (or the
 * lip, if they are over it) no lower than `footAt` below it, the lens opened as far as that takes. In the air the
 * rider's head joins the top: the air framed against the lip it came off, the view easing up after him, no whip. A
 * paddler waiting a wave height or more out in front of the wave is framed `waitTight` tighter (the reference's
 * paddling shots: the paddler large, the set standing up behind him).
 *
 * Motion: the ski follows critically damped springs (rates `follow` along the line and `settle` in and out, rad/s) fed the
 * pace of where it is heading (smoothed at `pace` 1/s, at most `fastest` m/s): no lag behind a fast wave, no jitter. A ski
 * can only speed up or slow down so hard: `accel` m/s^2 along the line, `accelIn` in and out (a rider's cutback is the
 * aim's to follow, not the ski's). The aim follows the rider the same way, faster (`aim`); the lens zooms at `zoom` 1/s. A gentle bob (`bob`
 * m) and roll (`roll` rad) on the swell.
 *
 * Water only: it keeps `beach` m off where the sand begins (break-profile.ts breakShoreZ) and the shoreline estimate,
 * and off rocks (ground over `dry` m): out toward the wave first, then on down the line. Squeezed against the beach
 * at the end of a ride, the filmer stands up on the ski (up to `squeezeLift` wave heights) to see over the whitewater. The
 * rider or the wave's front jumping more than `jump` m in a frame (a new wave) moves it there at once. */
export const JETSKI_FILMER={
 face:1.5,standoff:14,standoffHeights:5,standoffMost:50,nearest:8,nearestHeights:1.5,
 ahead:.22,tubeAhead:.6,tubeEase:.9,
 eye:1.8,eyeHeights:.1,eyeMost:2.5,
 half:4.5,halfHeights:1.3,across:3.5,rise:.16,lead:.2,headroom:.1,topAt:.75,footAt:.55,waitTight:.4,
 follow:1.8,settle:1.4,lift:1.6,aim:5,pace:2.5,fastest:30,accel:9,accelIn:7,zoom:3,
 bob:.11,roll:.014,
 beach:8,dry:-.3,squeezeLift:.5,jump:4,
 /** Down the line as a share of the standoff actually kept (so the angle holds when the beach or the next wave pulls the
  * ski in), rather than of the full reach. */
 keepAngle:false,
 /** Framed as a waiting paddler (`waitTight`) only below this speed (m/s; half of it in full): 0, by where he is alone. */
 waitSpeed:0,
 /** The filmer working the zoom with the action: the frame `punchLip` tighter as the rider climbs to the lip (from
  * `punchFrom` to `punchTo` of the way up the face), `punchAir` tighter in the air, and `punchLow` wider (negative) down
  * at the bottom of the face, the zoom easing at `punchEase` 1/s (slow enough not to pump with every turn): 0, none. */
 punchLip:0,punchAir:0,punchLow:0,punchFrom:.45,punchTo:.85,punchEase:1.6,
 /** A drone rather than a ski (DRONE_ANGLED): it keeps its place over the sand and the rocks instead of being pushed off
  * them, at least `clearance` m over the ground there. */
 flies:false,clearance:2.5,
 /** Its sightline to the rider kept `sightClear` m over the rocks and the sand between (the shown ground sampled along
  * it), the eye rising for it as far as `sightMost` m over the water: 0, none (a filmer sat on a ski looks where it can). */
 sightClear:0,sightMost:24,
};
/** A jetski filmer's tuning (JETSKI_FILMER's fields). */
export type JetskiTuning={readonly [K in keyof typeof JETSKI_FILMER]:(typeof JETSKI_FILMER)[K] extends boolean?boolean:number};

/** Jetski angled (the player, Oct 21 2026, of the jetski filmer: "isnt quite angled enough ... its too front on .... but
 * i like it as another view, so keep that view please and add another by tweaking current jetski filmer and called it
 * jetski angled so it matches that angle i gave you earlier"). The angle of the player's clip, the beach filmer's
 * (shoreline-spot.ts): measured at Skeleton Bay (4 m, the scripted ride), its stand held while the rider rode on past
 * it, 125-175 m up the line of him and 190-130 m in from the face, 5 m up, its lens framing ~4.5 m either side of him
 * (~11 m just after a cut, as it zooms in: the clip's frames), the sightline 33-53 degrees off the face's normal, from
 * up the line: the curl and its whitewater at one side of the frame, the shoulder running away to the other, open
 * water under the wave and sky over it. The ski holds that geometry as it rides along: `ahead` up the line as a share of
 * the standoff kept (45 degrees from the foot of the face: ~40 from a rider on the face, ~45 from one out in front),
 * further out, higher (a filmer stood up on the ski) and through a longer lens, framed as wide as the clip's frames
 * (`half`, `halfHeights`: ~13 m either side of the rider on a 4 m wave, the rider small to mid-size; a waiting paddler
 * `waitTight` tighter, ~6 m, as the clip's paddling shots), the aim a little up the line toward the curl (`lead`). */
export const JETSKI_ANGLED:JetskiTuning={...JETSKI_FILMER,
 standoff:45,standoffHeights:14,standoffMost:140,nearest:16,nearestHeights:4,
 ahead:-1.25,tubeAhead:-1.25,keepAngle:true,
 eye:2.6,eyeHeights:.3,eyeMost:5,
 half:7.5,halfHeights:2.8,across:5,lead:-.1,waitTight:.55,
 // (A rider carving out on the flats ahead of the face isn't a paddler waiting: no zoom in on him.)
 waitSpeed:6,
 // A tad more angled and a tad tighter (the player, Oct 21 2026: "sometimes ... this new angle is a tad more zoomed in
 // and a tad more angled and it looks even better that way - its almost as if it was zooming in a tad more for the
 // airs and zooming out a bit when just surfing the wave and bottom turning ... can we alter the new view to do that
 // more often"; then "make the air punch-in a bit stronger and add tad more angled"): ~48-50 degrees off the face
 // from a rider on it (`ahead` -1.25: it had been ~40, 45 only with him out in front), a little nearer (`standoffHeights` 14, was 16) and tighter (`half`, `halfHeights`: ~11 m either side of the
 // rider on a 4 m wave, was ~13), and the zoom working with the action: in on the lip, further in on an air, out a
 // little on the bottom turn.
 punchLip:.14,punchAir:.36,punchLow:-.06,
};
/** Drone angled (the player, Oct 24 2026, for Angourie, where jetski angled ran up onto the headland: first "the drone
 * flying low at around 2.5m above sea level filming the surfer at that same angle of the jetski angled"; then, of that,
 * "isnt working ... lets try use the fly around view that the screen is on now", a little closer). The view they flew
 * to: from the shore side and on down the line of the rider, 17 m up, looking back up the line at the wave peeling toward
 * the camera (150 m down the line of him and 75 m in: ~63 degrees off the face's normal, `ahead` 2 as far down the line
 * as it is in). Here at about 60% of that distance (`standoff`: ~44 m in on a 4 m wave), 14 m up (`eye`), the lens
 * opened to the wave around him (`half`, `halfHeights`: ~20 m either side) rather than their 60 degrees, so he reads.
 * It keeps its place over the rock and the headland's bush, at least `clearance` m over them. Steadier than a ski. */
export const DRONE_ANGLED:JetskiTuning={...JETSKI_ANGLED,
 standoff:30,standoffHeights:11,standoffMost:60,nearest:14,nearestHeights:3,
 ahead:2,tubeAhead:2,keepAngle:true,
 eye:14,eyeHeights:0,eyeMost:14,
 half:12,halfHeights:5,across:8,lead:-.12,
 bob:.05,roll:.004,
 flies:true,clearance:3,
};

/** The extreme trick cam's ski (trick-cam.ts): Jetski angled, but a crash zoom onto a rider behind a rock is a frame of
 * rock (Snapper's point, up the line of the takeoff), so it stands up over what is between it and him. */
export const TRICK_ANGLED:JetskiTuning={...JETSKI_ANGLED,sightClear:1.5};

/** What the jetski filmer reads each frame (game-camera.ts GameCameraInput supplies it), wave-local before mirroring:
 * x along the line (the way it peels), z shoreward. */
export interface JetskiFilmerInput {
 rider:Vector3;crest:Vector3;lip?:Vector3;
 /** A flat-water point on the wave's forewater ahead: the water level the ski rides. */
 shoulder:Vector3;
 /** The shoreline estimate (the beach cameras' spot). */
 shore:Vector3;
 height:number;aspect:number;time:number;airborne?:boolean;airHeight:number;tube?:number;
 /** The rider's speed (m/s): a paddler's is low. */
 speed?:number;
 /** The set's crests rolling in ahead of the ridden wave (z, height pairs). */
 foreground?:readonly number[];
 /** Where dry sand begins at x (break-profile.ts breakShoreZ; Infinity where there is none). */
 beachZ?:(x:number)=>number;
 /** The shown coast's ground height at a point (undefined where none is known). */
 seenGround?:(x:number,z:number)=>number|undefined;
}

const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const smoothstep=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

/** One axis of a critically damped follow toward a moving goal, fed the goal's own (smoothed) pace so it keeps up with
 * steady motion without lag. Closed form (stable at any frame time), its change of speed held to `accel` m/s^2. */
class Follow {
 p=0;v=0;private last=0;private pace=0;private fresh=true;
 /** Straight to the goal; the next step picks up its pace (a view chosen mid-ride starts already moving with it). */
 snap(goal:number){this.p=goal;this.v=0;this.last=goal;this.pace=0;this.fresh=true;}
 /** Carry the axis along a jump of the goal (a new wave far off). */
 shift(d:number){this.p+=d;this.last+=d;}
 step(goal:number,dt:number,rate:number,J:JetskiTuning,accel=Infinity){
  if(dt<=0)return this.p;
  const raw=clamp((goal-this.last)/dt,-J.fastest,J.fastest);this.last=goal;
  if(this.fresh){this.fresh=false;this.pace=this.v=raw;this.p=goal;return goal;}
  this.pace+=(raw-this.pace)*(1-Math.exp(-J.pace*dt));
  // e'' = -w^2 e - 2w e' about the goal moving at its pace: e(t) = (e0 + (e0' + w e0) t) exp(-w t).
  const e0=this.p-(goal-this.pace*dt),ev0=this.v-this.pace,c=ev0+rate*e0,k=Math.exp(-rate*dt);
  let p=goal+(e0+c*dt)*k,v=this.pace+(ev0-rate*c*dt)*k;
  const most=accel*dt;
  if(Math.abs(v-this.v)>most){v=this.v+Math.sign(v-this.v)*most;p=this.p+(this.v+v)*.5*dt;}
  this.p=p;this.v=v;
  return p;
 }
}

/** The furthest in (wave-local z) the ski goes at x: short of the sand and of the shoreline estimate. */
function beachLimit(i:JetskiFilmerInput,x:number,J:JetskiTuning){return Math.min(i.beachZ?i.beachZ(x):Infinity,i.shore.z)-J.beach;}
/** Land (or a rock) at a wave-local point. */
function dry(i:JetskiFilmerInput,x:number,z:number,J:JetskiTuning){const g=i.seenGround?.(x,z);return g!==undefined&&g>J.dry;}

/** The jetski filmer's ski and aim, on a tuning (JETSKI_FILMER, JETSKI_ANGLED). `update` writes its world position, aim
 * and up (roll) and returns the lens (vertical degrees) that frames the rider; nothing is allocated per frame. */
export class JetskiFilmer {
 constructor(readonly tuning:JetskiTuning=JETSKI_FILMER){}
 private x=new Follow();private z=new Follow();private y=new Follow();
 private ax=new Follow();private ay=new Follow();private az=new Follow();
 private tube=0;private punch=0;private goalX=0;private goalZ=0;private riderX=0;private front=0;private started=false;
 /** The last frame's lens (rad), wave front and nearest (for a paused frame). */
 private lens=0;private frontAt=0;private nearestAt=0;
 private forward=new Vector3();private side=new Vector3();private upward=new Vector3();private rider=new Vector3();
 reset(){this.started=false;}
 update(i:JetskiFilmerInput,handedness:number,dt:number,snap:boolean,position:Vector3,aim:Vector3,up:Vector3){
  const J=this.tuning,H=Math.max(.5,i.height),step=clamp(dt,0,.1),first=snap||!this.started;
  const aspect=Math.max(.45,i.aspect),airborne=!!i.airborne;
  // Paused (no time passing): it holds where it is, rather than jumping to its goal.
  if(!first&&step<=0)return this.place(i,handedness,position,aim,up,this.lens,this.frontAt,this.nearestAt,this.goalZ);
  // Out in front of the wave: in from the foot of the face (or the rider, further in still).
  const lip=i.lip??i.crest,foot=Math.max(i.crest.z,lip.z)+J.face*H,front=Math.max(foot,i.rider.z);
  // (A paddler waiting out in front of the wave, a wave height or more: framed tighter, as the filmer zooms in on him.)
  const waiting=clamp((i.rider.z-foot)/H,0,1)*(J.waitSpeed>0?clamp(2-2*(i.speed??0)/J.waitSpeed,0,1):1);
  const reach=clamp(J.standoffHeights*H,J.standoff,J.standoffMost),nearest=Math.max(J.nearest,J.nearestHeights*H);
  let standoff=reach;
  const fg=i.foreground;
  if(fg)for(let k=0;k+1<fg.length;k+=2)if(fg[k]>front+1)standoff=Math.min(standoff,(fg[k]-front)*.5);
  standoff=Math.max(standoff,nearest);
  // Abreast to a little ahead down the line; on into the barrel's mouth in a tube.
  const tube=airborne?0:clamp(i.tube??0,0,1);
  this.tube=first?tube:this.tube+(tube-this.tube)*(1-Math.exp(-step/J.tubeEase));
  const along=J.ahead+(J.tubeAhead-J.ahead)*this.tube;
  // Water only: off the sand and the shoreline estimate, then off rocks (out toward the wave, then on down the line).
  // (Holding the angle: the ski's place along the line goes with how far out it is kept.)
  // (A drone keeps its place over the sand and the rocks, lifting over them below.)
  let gx=i.rider.x+(J.keepAngle?standoff:reach)*along,gz=Math.min(front+standoff,J.flies?Infinity:beachLimit(i,gx,J));
  if(J.keepAngle)gx=i.rider.x+(gz-front)*along;
  if(!J.flies&&dry(i,gx,gz,J)){
   for(let k=0;k<30&&dry(i,gx,gz,J)&&gz>front+nearest*.5;k++)gz-=1.5;
   for(let k=0;k<30&&dry(i,gx,gz,J);k++)gx+=1.5;
  }
  // Squeezed against the beach (the wave reaching the sand): stand up on the ski to see over the whitewater.
  const squeeze=clamp(1-(gz-front)/nearest,0,1);
  const water=Math.max(i.shoulder.y,0),eye=Math.min(J.eyeMost,J.eye+J.eyeHeights*H)+squeeze*J.squeezeLift*H;
  let eyeY=Math.max(water+eye,this.overGround(i,gx,gz));
  if(J.sightClear>0&&i.seenGround){
   // (Up over the rocks between it and him: high enough that its sightline to his middle clears each by sightClear.)
   const ry=i.rider.y+.9;
   for(let k=1;k<16;k++){
    const t=k/16,g=i.seenGround(gx+(i.rider.x-gx)*t,gz+(i.rider.z-gz)*t);
    if(g!==undefined&&g>J.dry)eyeY=Math.max(eyeY,Math.min(water+J.sightMost,(g+J.sightClear-ry*t)/(1-t)));
   }
  }
  // The frame (angles from where the ski is heading): the rider at least `half` m either side, and the whole wave.
  const dR=Math.max(4,Math.hypot(gx-i.rider.x,gz-i.rider.z)),dC=Math.max(4,Math.hypot(gx-i.crest.x,gz-i.crest.z));
  const crown=Math.max(i.crest.y,lip.y)+J.headroom*H;
  const top=Math.max(Math.atan2(crown-eyeY,dC),Math.atan2(i.rider.y+2.1-eyeY,dR)),feet=Math.atan2(Math.min(i.rider.y-.4,lip.y-.5)-eyeY,dR);
  // The zoom with the action (`punchLip`, `punchAir`, `punchLow`): eased, so it doesn't pump with every turn.
  const water0=Math.max(i.shoulder.y,0),share=clamp((i.rider.y-water0)/Math.max(.5,i.crest.y-water0),0,1.2);
  const punchGoal=airborne?J.punchAir:J.punchLow+(J.punchLip-J.punchLow)*smoothstep(J.punchFrom,J.punchTo,share);
  this.punch=first?punchGoal:this.punch+(punchGoal-this.punch)*(1-Math.exp(-step*J.punchEase));
  const least=Math.max(J.half,J.halfHeights*H,J.across/aspect)*(1-J.waitTight*waiting)*(1-this.punch);
  const half=Math.max(Math.atan(least/dR),(top-feet)/(J.topAt+J.footAt));
  const pitch=clamp(Math.atan2(i.rider.y+.85-eyeY,dR)+J.rise*half,top-J.topAt*half,feet+J.footAt*half);
  const ax=i.rider.x+J.lead*Math.tan(half)*dR*aspect,ay=eyeY+Math.tan(pitch)*dR,az=i.rider.z;
  if(first){
   this.x.snap(gx);this.z.snap(gz);this.y.snap(eyeY);this.ax.snap(ax);this.ay.snap(ay);this.az.snap(az);
  }else{
   // A new wave far off (or the rider placed: further in a frame than anyone rides): straight there, keeping the ski's
   // place relative to it. (The standoff changing is eased as usual.)
   const leap=Math.max(J.jump,2*J.fastest*step);
   if(Math.abs(i.rider.x-this.riderX)>leap||Math.abs(front-this.front)>leap){
    const jx=gx-this.goalX,jz=gz-this.goalZ;this.x.shift(jx);this.z.shift(jz);this.ax.shift(jx);this.az.shift(jz);
   }
   this.x.step(gx,step,J.follow,J,J.accel);this.z.step(gz,step,J.settle,J,J.accelIn);this.y.step(eyeY,step,J.lift,J);
   this.ax.step(ax,step,J.aim,J);this.ay.step(ay,step,J.aim,J);this.az.step(az,step,J.aim,J);
  }
  this.goalX=gx;this.goalZ=gz;this.riderX=i.rider.x;this.front=front;this.started=true;
  this.lens=2*half;this.frontAt=front;this.nearestAt=nearest;
  return this.place(i,handedness,position,aim,up,this.lens,front,nearest,gz);
 }
 /** The least height a drone flies at over a wave-local point (its clearance over the ground there); -Infinity for a ski. */
 private overGround(i:JetskiFilmerInput,x:number,z:number){
  const g=this.tuning.flies?i.seenGround?.(x,z):undefined;return g===undefined?-Infinity:g+this.tuning.clearance;
 }
 /** The ski and the aim as they are now, in the world (mirrored), with the bob and the roll; returns the lens. */
 private place(i:JetskiFilmerInput,handedness:number,position:Vector3,aim:Vector3,up:Vector3,frame:number,front:number,nearest:number,gz:number){
  const J=this.tuning,aspect=Math.max(.45,i.aspect);
  // Hard limits on the smoothed ski: never overrun by the wave, never up on the sand.
  let cz=Math.max(this.z.p,Math.min(gz,front+nearest*.6));
  if(!J.flies)cz=Math.min(cz,beachLimit(i,this.x.p,J));
  const t=i.time,bob=J.bob*(.65*Math.sin(t*1.3)+.35*Math.sin(t*.77+1.1));
  // (A drone's eased height can lag a rock edge it flies over: never under its clearance there.)
  position.set(this.x.p*handedness,Math.max(this.y.p+bob,this.overGround(i,this.x.p,cz)),cz);
  aim.set(this.ax.p*handedness,this.ay.p,this.az.p);
  // The lens: the frame, opened if the rider (lagged by the aim's follow) would leave it.
  let lens=frame;
  const f=this.forward.subVectors(aim,position).normalize(),s=this.side.crossVectors(f,up.set(0,1,0)).normalize(),u=this.upward.crossVectors(s,f);
  const R=this.rider.set(i.rider.x*handedness,i.rider.y+.9,i.rider.z).sub(position);
  const depth=Math.max(1,R.dot(f)),vertical=Math.abs(R.dot(u))+1.1,across=Math.abs(R.dot(s))+1.1;
  lens=Math.max(lens,2*Math.atan(Math.max(vertical,across/aspect)/(depth*.85)));
  // A gentle roll on the swell (about the view axis).
  const roll=J.roll*(.7*Math.sin(t*.93+.4)+.3*Math.sin(t*1.71));
  up.set(0,Math.cos(roll),0).addScaledVector(s,Math.sin(roll));
  return clamp(lens*180/Math.PI,6,70);
 }
}
