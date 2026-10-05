import {faceContact} from './surf-contact';
import {resetLipCarve} from './surf-lip-carve';
import {reoLipU,reoVerticality} from './surf-backside-reo';
import type {WaveSettings} from './wave';
import type {DynamicRide} from './surf-dynamics';
import type {TailFlairState} from './surf-tail-flair';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const smooth=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));

/** Frontside snap to tail release, from the player's clip and notes (Oct
 * 2026). Up the face facing the wave, then in the top of the face, the lip
 * still above him, a snap of commanding power: the heel rail loads and buries,
 * him folded deep and driving into it, the nose swinging 12 ->
 * 9 -> 6 o'clock and a wall of spray coming off the rail. The load is too much
 * for the fins: the tail lets go for a moment and kicks on round past 180 deg
 * (to ~270 in the clip, the nose back at the pocket), hung there with his
 * projection all but halted, the loose tail just skidding him a metre or two
 * sideways toward the shoulder. Then the fins grab again: he
 * drops, still pointing back for an instant, and they swing the board round to
 * the line as he drives off, picking up his speed.
 *
 * Unlike the backside reo the board never leaves the face, so the fins
 * re-grabbing and swinging it round is part of the move.
 * Wave-local heading: 0 down the line, +pi/2 straight up the face; the snap
 * always turns the top-turn way (heading decreasing). */
export const SNAP_RELEASE={
 /** Seconds for the snap, 12 o'clock to straight down the face (the clip: ~.42 s). */
 snap:.4,
 /** Swing rate as the rail loads (slow: the power is going in) and as the nose
  * comes down (still hard round: the load is what breaks the tail free), as
  * multiples of the snap's mean rate. */
 load:.6,carrySpin:1.1,
 /** It snaps in the top of the face, the lip still well above his head (u below
  * the lip), never higher than the climb takes it... */
 below:.025,rise:.01,
 /** Never above this (u), just under the crest line (2/7). */
 maxU:.27,
 /** The release: the tail kicks round extraFlick rad past 180 deg (extraMax
  * with the push held) in releaseTime s; a held push keeps it out up to
  * holdMax s longer. */
 extraFlick:1.05,extraMax:Math.PI/2,releaseTime:.18,holdMax:.15,
 /** Stick past which the push drives the tail on round. */
 push:.5,
 /** The fins grab again: seconds to drive off; the share of that he drops
  * still pointing back before they swing it round; the aim they leave it on
  * (rad from straight down toward the line); where it hands back (u); and how
  * much of the nose's sideways aim the drop follows before the fins bite. */
 regrab:.45,holdBack:.3,exitLine:.3,dropU:.2,dropFollow:.45,
 /** Speed (m/s) hung in the snap and release, and at least exitSpeed driving off. */
 hangSpeed:.6,exitSpeed:11,
 /** The loose tail skids him sideways toward the shoulder (down the line) at
  * this speed (m/s): a metre or two before the fins grab. */
 skid:5,
 /** Heel-rail roll (rad): set hard through the snap (more laid him flat on top
  * of the wave; the clip's board is near edge-on there), near flat loose. */
 railLoad:.55,railLoose:.12,
 /** How far the board lies over flat at the lip itself mid-snap: not at all;
  * in the clip it stays on the face (its deck and bottom in view throughout),
  * and laid flat on top he read as standing on top of the wave. */
 top:0,
};
/** Share of the snap's swing done at progress g (0-1): a cubic leaving at
 * SNAP_RELEASE.load times the mean rate and ending at carrySpin times it. */
export function snapReleaseSwing(g:number){g=clamp(g,0,1);const s=SNAP_RELEASE.load,e=SNAP_RELEASE.carrySpin;return s*g+(3-2*s-e)*g*g+(s+e-2)*g*g*g;}
/** Share of the release's kick done at progress p (0-1), leaving at the snap's
 * own spin (start slope `s0`) and stopping dead. */
const kick=(p:number,s0:number)=>{p=clamp(p,0,1);return s0*p+(3-2*s0)*p*p+(s0-2)*p*p*p;};
/** Frontside riders snap a little under the lip line. */
export const snapReleaseU=(x:number,time:number,s:WaveSettings,from:number)=>reoLipU(x,time,s,from)-SNAP_RELEASE.below;

/** Start it (the caller has checked the approach: frontside, steep, steering into the top turn). */
export function startSnapRelease(m:DynamicRide,fresh:TailFlairState){
 let sweep=angle(m.heading+Math.PI/2);if(sweep<=0)sweep+=Math.PI*2;
 // The step may have carried the climb past the crest line this frame.
 m.u=Math.min(m.u,.28);
 Object.assign(m.tailFlair,fresh,{phase:'pivot',mode:'release',yawDir:-1,id:m.tailFlair.id+1,entryHeading:m.heading,entryU:m.u,entrySpeed:m.speed,
  exitHeading:-Math.PI/2+SNAP_RELEASE.exitLine,heading:m.heading,travel:m.course,releaseRequired:false,extra:0,quality:reoVerticality(m.course),sweep,carry:Math.max(0,m.velocityAlong),spin:0});
 resetLipCarve(m.lipCarve);m.barrelLine.strength=0;m.barrelLine.u=null;
 return true;
}

/** The FrontsideSnapRelease clip timeline (s): the snap (authored over .42 s),
 * then the fins grabbing and driving off. Through the release the snap's last
 * pose holds while the loose-tail pose blends in, more the further it kicks. */
export const SNAP_RELEASE_CLIP={snap:.42,recover:.45};
const releasePose=(f:TailFlairState)=>smooth(f.slideTime/.06)*(.6+.4*clamp((f.extra??0)/SNAP_RELEASE.extraMax,0,1));
export function snapReleaseClip(f:TailFlairState){
 if(f.phase==='pivot')return {time:SNAP_RELEASE_CLIP.snap*clamp(f.time/SNAP_RELEASE.snap,0,1),slide:0};
 if(f.phase==='slide')return {time:SNAP_RELEASE_CLIP.snap,slide:releasePose(f)};
 const r=f.phase==='reentry'?clamp(f.time/SNAP_RELEASE.regrab,0,1):1;
 return {time:SNAP_RELEASE_CLIP.snap+SNAP_RELEASE_CLIP.recover*r,slide:(f.hangPose??0)*(1-smooth(r/.5))};
}
/** 0-1 impact (slow-motion accent, camera jolt): building as the rail loads,
 * peaking as the tail lets go. */
export function snapReleaseImpact(f:TailFlairState){
 const q=.6+.4*(f.quality??1);
 if(f.phase==='pivot')return q*smooth((f.time/SNAP_RELEASE.snap-.15)/.35);
 if(f.phase==='slide')return q*(1-smooth(f.slideTime/.14));
 return 0;
}
/** The spray: a wall off the buried rail right through the snap, the burst as
 * the tail lets go, dying as the fins grab. Same meaning as REO_SPRAY. */
export const SNAP_RELEASE_SPRAY={load:2.4,dropletFan:.9,sheetLoad:.35,sheetFan:.25,throwSpeed:13,mist:.08,density:.9,
 /** Droplets small and crisp: a fine texture over the wall, not clumps. */dropletSize:.5,
 /** The continuous white wall (surf-spray-wall.ts) carries the mass: separate
  * droplets, however many, read as clumps. They only accent it now. */wall:1,
 /** Thick and white like the clip: droplets drawn toward the mist's white and
  * soft edge (still flying as droplets), hanging in the air ~1.5x longer. */whiten:.45,linger:1.5,
 /** The wall spreads across the face toward the pocket more than up (the
  * clip's stills): this much back along the face per up. It is droplets: a
  * strong sheet read as a flat pane of glass across the face. */aimBack:2.6};
export function snapReleaseFan(f:TailFlairState){
 const q=.7+.3*(f.quality??1);
 if(f.phase==='pivot')return q*smooth(f.time/SNAP_RELEASE.snap/.15);
 if(f.phase==='slide')return q;
 if(f.phase==='reentry')return q*.7*(1-smooth(f.time/SNAP_RELEASE.regrab/.3));
 return 0;
}
/** Heel-rail roll (rad; the top-turn rail): loaded and buried through the
 * snap, easing as the nose comes down, gone the moment the tail lets go,
 * flattening out as the fins grab. */
export function snapReleaseRail(f:TailFlairState){
 const S=SNAP_RELEASE;
 if(f.phase==='pivot'){const g=f.time/S.snap;return S.railLoad*smooth(g/.35)*(1-.5*smooth((g-.7)/.3));}
 if(f.phase==='slide')return S.railLoose+(S.railLoad*.5-S.railLoose)*(1-smooth(f.slideTime/.05));
 return S.railLoose*(1-smooth(f.time/S.regrab/.4));
}
/** 0-1 how far the board lies over at the lip itself through the snap. */
export function snapReleaseTop(f:TailFlairState){
 if(f.phase!=='pivot')return 0;
 const g=f.time/SNAP_RELEASE.snap,along=Math.max(0,Math.cos(f.heading??0));
 return SNAP_RELEASE.top*Math.min(1,along*1.4)*smooth(g/.2)*(1-smooth((g-.72)/.28));
}
/** 0-1 how fully the lip-move board frame owns the board. */
export function snapReleaseFrameWeight(f:TailFlairState){
 if(f.phase==='pivot')return smooth(f.time/.06);
 if(f.phase==='slide')return 1;
 if(f.phase==='reentry')return 1-smooth((f.time/SNAP_RELEASE.regrab-.6)/.4);
 return 0;
}

/** One step. Kinematic like the other lip moves: heading and face height
 * follow the move. Hung there through the snap and release (projection all
 * but halted), then dropping and driving off as the fins grab. */
export function stepSnapRelease(m:DynamicRide,f:TailFlairState,rail:number,dt:number,time:number,s:WaveSettings){
 const before=m.heading,down=-Math.PI/2,S=SNAP_RELEASE;
 const push=smooth((-rail-.3)/.4);
 // Push held through the snap or into the release takes the tail all the way round.
 if(f.phase!=='reentry')f.pushMax=Math.max(f.pushMax??0,push);
 // The fins grab (unwrapped heading, so the swing round turns the short way).
 const grab=()=>{f.phase='reentry';f.time=0;f.entryHeading=down-(f.extra??0);f.entryU=m.u;f.returnWeight=f.weight;f.hangPose=releasePose(f);};
 let along=0,across=0;
 if(f.phase==='pivot'){
  const g=clamp(f.time/S.snap,0,1),swing=snapReleaseSwing(g);
  m.heading=angle(f.entryHeading-(f.sweep??Math.PI)*swing);
  // Carried a touch higher by the climb, never past just under the lip; hit
  // from up in the lip already (a Square carve into it) it settles to the cap.
  const lip=snapReleaseU(m.x,time,s,f.entryU-.01),peak=Math.min(S.maxU,f.entryU+S.rise,Math.max(f.entryU-.02,lip));
  m.u=f.entryU+(peak-f.entryU)*smooth(g/.35);
  // Projection down the line all but stops as the rail loads and he comes round.
  along=(f.carry??0)*(1-smooth(g/.4));across=f.entrySpeed*Math.sin(f.travel??Math.PI/2)*(1-smooth(g/.35));
  // The rail holds until the load breaks the tail free at the end of the snap.
  f.weight=smooth((g-.8)/.2);
  if(f.time>=S.snap){f.phase='slide';f.time=0;f.entryU=m.u;f.entryHeading=down;m.heading=down;f.spin=S.carrySpin*(f.sweep??Math.PI)/S.snap;}
 }else if(f.phase==='slide'){
  f.slideTime+=dt;f.controlSum+=dt;
  // The tail lets go and kicks on round with the snap's own spin, stopping
  // dead (further with the push held), held out a moment longer while pushed.
  const target=S.extraFlick+(S.extraMax-S.extraFlick)*clamp(f.pushMax??0,0,1);
  const extra=target*kick(f.slideTime/S.releaseTime,clamp((f.spin??0)*S.releaseTime/target,0,3));
  f.extra=extra;f.entryHeading=down-extra;m.heading=angle(f.entryHeading);
  m.u=f.entryU-.004*smooth(f.slideTime/S.releaseTime);
  // Traction gone, the board skids sideways toward the shoulder.
  along=S.skid*smooth(f.slideTime/.06);across=-S.hangSpeed;
  f.weight=1;
  if(f.slideTime>=S.releaseTime+(push>.05?S.holdMax:0))grab();
 }else if(f.phase==='reentry'){
  const r=clamp(f.time/S.regrab,0,1),k=smooth((r-S.holdBack)/(1-S.holdBack));
  // Dropping, still pointing back an instant, then the fins swing it round to
  // the line as he drives off.
  m.heading=angle(f.entryHeading+(f.exitHeading-f.entryHeading)*k);
  m.u=f.entryU+(S.dropU-f.entryU)*Math.pow(r,1.4);
  const v=S.hangSpeed+(Math.max(S.exitSpeed,f.entrySpeed*.9)-S.hangSpeed)*Math.pow(r,1.1);
  const follow=S.dropFollow+(1-S.dropFollow)*k,sideways=follow*Math.cos(m.heading);
  // The skid toward the shoulder dies out as the fins grab.
  along=v*sideways+S.skid*(1-smooth(r/S.holdBack));across=-v*Math.sqrt(Math.max(0,1-sideways*sideways));
  f.weight=f.returnWeight*(1-smooth(r/.5));
  if(r>=1){f.phase='landed';f.weight=0;m.heading=f.exitHeading;}
 }
 f.pitch=0;f.heading=m.heading;f.exposure=0;
 if(m.lipCarve.active)resetLipCarve(m.lipCarve);
 m.velocityAlong=along;m.velocityAcross=across;m.speed=Math.hypot(along,across);m.course=Math.atan2(across,along);
 const c=faceContact(m.x,m.u,time,s);m.x+=c.along.x*m.velocityAlong*dt;
 const set=f.phase==='reentry'?smooth(clamp(f.time/S.regrab,0,1)):f.phase==='landed'?1:0;
 // The heel rail (the top-turn rail, negative bank) loaded through the snap,
 // let go as the tail breaks free, then rolled level as the fins grab.
 m.bank=f.phase==='pivot'?-.6:f.phase==='slide'?-.12:-.12*(1-set)+.05*set;
 m.lean=m.bank*1.45;
 // Compressing as the power goes in, deepest as it lets go, then driving off.
 m.compression=f.phase==='pivot'?.7+.25*smooth(f.time/S.snap):f.phase==='slide'?.95:.95-.2*set;
 // Through the control phase the weight goes onto the front foot.
 m.rearLoad=f.phase==='slide'?.9:f.phase==='pivot'?.85:.85-.45*set;
 m.pressure=rail;m.power=0;m.grab=0;m.pigdog=false;
 m.yawRate=f.phase==='landed'?0:angle(m.heading-before)/dt;
 m.gripUsage=.65;m.slipTime=0;m.recovery=m.u>.255?'lip':'face';
 m.age+=dt;m.distance+=m.speed*dt;
 // Wake foam stays light while he is hung there: stations stacked on one spot
 // piled into a cotton-wool blob (the spray systems carry the throw).
 const last=m.path.at(-1);if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,spray:f.phase==='reentry'?.45*set:.15});if(m.path.length>128)m.path.shift();}
 return true;
}
