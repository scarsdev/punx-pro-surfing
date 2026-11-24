import {Vector3} from 'three';
import type {SurfCameraInput} from './surf-camera';
import {POV_CAMERA,POV_LABEL,POV_WIDE_CAMERA,POV_WIDE_LABEL,isPovCamera} from './pov-camera';
import {SECTION_CUE} from './section-cue';
import {DRONE_ANGLED,JETSKI_ANGLED,JetskiFilmer,TRICK_ANGLED} from './jetski-filmer';
import {TRICK_CAM,TRICK_CAM_VIEW,trickCamLens} from './trick-cam';
import {SKATE_CAM_VIEW,SkateCam} from './skate-cam';
import {DRONE_CAM_VIEW,DroneCam,type DroneMoment,type DroneWater} from './drone-cam';
const UP=new Vector3(0,1,0);

export const GAME_CAMERA_PRESETS=[
 {value:SKATE_CAM_VIEW,label:'Skate cam · locked in behind, just above; holds through spins'},
 {value:'follow-close',label:'Close follow behind'},
 {value:'follow-medium',label:'Medium follow behind'},
 {value:'line-follow',label:'Down the line · see sections coming'},
 {value:'lip-follow',label:'Lip follow · eyes the lip'},
 {value:'beach-follow',label:'From the beach'},
 {value:'beach-filmer',label:'Beach filmer · zoom lens'},
 {value:'judges-tower',label:"Judges' tower · on the reef tower (Teahupoʻo, Cloudbreak), else up on the beach"},
 {value:'beach-zoom',label:'Beach zoom · tight long lens'},
 {value:'carpark',label:'Carpark · 600 mm, up over the main car park'},
 {value:'jetski-filmer',label:'Jetski filmer · beach angle, rides along'},
 {value:'jetski-angled',label:'Jetski angled · the beach filmer\'s angle, rides along'},
 {value:'drone-angled',label:'Drone angled · up high down the line, looking back at the wave'},
 {value:TRICK_CAM_VIEW,label:'Extreme trick cam · the angled filmer, crash-zooms in and slows time through every trick'},
 {value:'barrel-drone',label:'Drone into the barrel · face-on'},
 {value:'paddle-out',label:'Paddling out'},
 {value:'shore-drone',label:'Shoreline drone'},
 {value:'drone-follow',label:'Drone follow from above'},
 {value:'drone-close',label:'Close drone'},
 {value:DRONE_CAM_VIEW,label:'FPV drone · flies round you, always the best angle'},
 {value:'jetski',label:'From the jetski'},
 {value:'shoulder-jetski',label:'Shoulder jetski'},
 {value:'set-jetski',label:'Jetski on the wave ahead · zoom'},
] as const;
/** Shoulder jetski: further onto the shoulder than the jetski, up on the wave's
 * unbroken face ahead of the surfer (at least `ahead` m down the line, or this
 * many wave heights; this far up the face, u), eye height above the water there
 * (m), a wider lens (deg) and the aim swung this share of the half frame toward
 * the shore, so the beach and the coast behind it fill the background. */
export const SHOULDER_JETSKI={ahead:16,aheadHeights:3.5,u:.2,eye:2.2,fov:48,shoreward:.4};
/** Jetski on the wave ahead (the player, Oct 13: "a camera man that rides on a jetski on the crest (near the lip
 * to barrel apex) of the wave prior", with a zoom lens, staying on that wave): on the back of the next wave in,
 * `back` m seaward of its crest, `ahead` m down the line of the rider, eye `eye` m over its crest, filming back at
 * the rider's face (the zoom keeps the lip and barrel behind him in frame). The set's waves travel together, so it keeps its place on that wave all ride; with none in
 * view (not yet built, or gone short of the beach) it holds the same gap in from the rider's wave (`standoff` m
 * to start), eased over `ease` s. The zoom, as the beach filmer's: about `half` m of frame either side of the rider
 * (or `halfHeights` wave heights), opening `punch` times wider and zooming in over `punchTime` s, then creeping
 * `creep` tighter over `creepTime` s. */
export const SET_JETSKI={back:3,ahead:4,eye:1.8,nearest:6,standoff:45,ease:.6,half:5.5,halfHeights:1.3,punch:2.2,punchTime:1.2,creep:.15,creepTime:8};
/** Shoreline drone: eye height over the water (m) with nothing in the way; how far its sightline to the
 * rider keeps above a foreground crest (m, plus this share of the wave height); the most it climbs
 * (wave heights above its eye); and how fast it climbs over a wave / settles back after (time constants, s). */
export const SHORE_DRONE={eye:2,clearance:1.2,clearanceHeights:.15,maxLiftHeights:3,rise:.3,settle:1.8,
 /** It hovers inshore of the ride (never further than the shore), this far (m) inside the wave's crest, or
  * halfway to the next wave in when that is closer, and never nearer than `nearest` (m). */
 standoff:55,nearest:22,
 /** Down the line from the rider (m): side-on from the unbroken side, as behind the rider its own wave's
  * whitewater rolls in between. */
 ahead:6};
/** Down the line (user, Oct 2026: "somewhere between medium from behind + drone follow from above but aimed more down
 * the line so user can really see closeout sections better"; then, flying the camera to it: "heres the drone cam
 * angle im looking for user needs to be able to see right down the line and also see the barrel" and "have it
 * focused on the surfer"). Measured from that frame: a low drone `back` m (plus wave heights) behind the rider up the
 * line, `shoreward` m to the beach side of them and `up` m (plus wave heights) over the water, looking on down the
 * line turned `yaw` rad toward the wave and `pitch` rad down, through a `lens`-degree lens: the rider large in the
 * near corner, the barrel beside the camera on the wave's side of the frame, the wall running away down the line to
 * the horizon across the rest. */
export const LINE_VIEW={back:6,backHeights:.3,shoreward:1.6,up:4,upHeights:.25,yaw:.38,pitch:.15,lens:52,
 /** With the barrel near (the rider within `barrel` m down the line of it; then: "i cant see barrel at the same time
  * as down the line like i could with my reference framing"), the camera keeps at least `barrelBack` m up the line
  * of it and `barrelGap` m (plus wave heights) to the beach side, and turns midway between it and the wall running
  * away (as far as `turnMost` rad), its lens just wide enough (`lensLeast` to `lensMost` degrees), so the barrel, the
  * rider and the line all share the frame and the rider stays as large as that allows. */
 barrel:25,barrelBack:6,barrelGap:8,barrelGapHeights:.5,turnMost:1,lensLeast:36,lensMost:66,start:3};
/** How far the follow lens swings toward the lip in a bottom turn (0-1). */
export const LIP_FOCUS=.45;
/** Lip follow: how far the aim leans from the rider to the lip ahead (0-1), and its lens. */
export const LIP_FOLLOW_EYE=.55,LIP_FOLLOW_FOV=56;
/** Lip follow in a bottom turn: share of the aim moved to the apex/rider
 * midpoint, where the camera swings to (wave-local, ahead/shoreward), widest lens. */
export const LIP_FOLLOW_APEX_PAN=.45,LIP_FOLLOW_APEX_SWING_X=-3.8,LIP_FOLLOW_APEX_SWING_Z=5.6,LIP_FOLLOW_FOV_MAX=64,LIP_FOLLOW_APEX_REACH=8;
/** Lip follow: seconds to ease into / out of the apex view, and its reframing rate (1/s). */
export const LIP_FOLLOW_EASE_IN=.55,LIP_FOLLOW_EASE_OUT=.8,LIP_FOLLOW_REFRAME=3.2;
/** The beach cameras frame the rider this share of the half frame below the middle: headroom for the coast
 * behind (Temae: Papeete and Tahiti's hills above the wave, as in the user's photos), which a raised camera's
 * long lens otherwise pushes out of the top of the frame. */
export const BEACH_HEADROOM=.3;
/** Beach filmer (user, Oct 2026: "a zoom lens effect which may dramatize the closeness of the papeete background"):
 * far up the beach through a very long lens, so the far coast looms behind the rider (telephoto compression). The
 * frame's half height (m: at least this, or this many wave heights); each new spot opens `punch` times wider and
 * zooms in over `punchTime` s, then creeps `creep` tighter over `creepTime` s, as a filmer on a zoom lens does.
 * With a backdrop (the far coast's town) the rider sits `riderAt` up the frame and the lens never closes in so
 * far that the backdrop's waterline rises past `backdropAt` up it: the town and its hills fill the top of the
 * frame (from a raised spot a long lens looks down on the rider and the far coast leaves the top of it). */
export const BEACH_FILMER={half:4.2,halfHeights:1.15,punch:2.4,punchTime:1.5,creep:.14,creepTime:9,riderAt:.36,backdropAt:.74};
/** Judges' tower (the broadcast's main camera, broadcast-director.ts): the beach spot raised `up` m on the judges'
 * scaffold, framing `half` m (or `halfHeights` wave heights) either side of the rider, wide enough for the wave and
 * the lineup around them. */
export const JUDGES_TOWER={up:11,half:10,halfHeights:2.6};
/** Drone into the barrel on the open face: `ahead` m down the line of the rider, `eye` m over the water (or the rider's
 * feet), `out` m to the open side, a `fov`-degree lens; in a tube, barrel-camera.ts flies it face-on inside. */
export const BARREL_DRONE_OPEN={ahead:8,eye:1.6,out:1.8,fov:58};
/** Beach zoom: the beach filmer's spot on a tight long lens, `half` m (or `halfHeights` wave heights) of frame either
 * side of the rider; a cut to it crash-zooms in from the filmer's framing (`from` times wider) over `crash` s. */
export const BEACH_ZOOM={half:2.1,halfHeights:.6,from:2,crash:.4};
/** Carpark (the user, Oct 24: "the famous angourie view ... a carpark view that zooms in from a telephoto 600m lens when
 * the surfer does a move and zooms out a little between moves ... from the height of the main carpark"): a filmer on a
 * tripod at a fixed spot up on the land (coast-profiles.ts carpark) through a long lens. Between moves the frame holds
 * `half` m (or `halfHeights` wave heights) above and below the rider; a move (input.move) zooms in to `tight` of that (the
 * user: "the full zoom is a little too much pull it back 15%", from .62; then "still feels too close pull out zoom more
 * again", another 15%; then "widen both but widen the regular zoom level more it needs to feel distant", and "see the
 * reference images i gave you for carpark view i want that but little closer": in the user's car park photos the surfer
 * stands 2-3% of the frame's height among the lines stacking up, 6% in the telephoto one. Between moves here ~4.5%, about
 * a 375 mm lens from there; a move eases in to about the 600 mm frame of the telephoto photo), holds `hold` s after it ends, then eases back
 * out. The zoom rides a critically damped spring ("have the zoom in and out smoothened"): no jolt as it starts, stops or
 * turns round, settling in with time constant `zoomIn` s (half way in ~.4 s) and out with `zoomOut` s. The rider sits `headroom` of the half frame
 * below the middle (the lines stacking up beyond, as in the photos); the hand on the tripod sways `sway` as much as the handheld beach cameras. Its depth of field (air-lens.ts
 * steady strength): focused on the rider, the point behind and the bush in front soft (a 600 mm f/4 a few hundred metres
 * off; Temae's beach cam, .6, films from ~150 m). */
export const CARPARK={half:17,halfHeights:3.6,tight:.6,zoomIn:.25,hold:.9,zoomOut:.55,headroom:.3,sway:.4,blur:.3};
/** Whether a view is the Carpark view (a fixed spot up on the land, where the location has one). */
export const isCarparkView=(value:unknown)=>value==='carpark';
export type GameCameraPreset=typeof GAME_CAMERA_PRESETS[number]['value'];
export const isGameCameraPreset=(value:unknown):value is GameCameraPreset=>GAME_CAMERA_PRESETS.some(p=>p.value===value);
/** The broadcast camera: a TV director cutting between the views as the ride unfolds (broadcast-director.ts). */
export const BROADCAST_CAMERA='broadcast';
export const GAME_CAMERA_OPTIONS=[{value:'surf',label:'Automatic surf camera'},{value:BROADCAST_CAMERA,label:'Broadcast · TV director'},...GAME_CAMERA_PRESETS,{value:POV_CAMERA,label:POV_LABEL},{value:POV_WIDE_CAMERA,label:POV_WIDE_LABEL}] as const;
/** The filmed views' near plane (the player, Oct 14: Papeete's houses across the channel at Temae striped with the
 * hill behind them). The depth buffer resolves about z^2 / (near x 2^24) m at z: at 0.1 m and 20 km, ~240 m, so a
 * house and the hillside a few metres behind it fought. A filmed view has nothing right at its lens: the near plane
 * goes out to `share` of where the bottom of its frame meets the water or sand (taking the eye as at most `eye` m
 * up, so it never clips what is in frame), at most `rider` of the way to the rider, and never past `most` m. */
export const FILMED_NEAR={share:.5,eye:2.5,rider:.3,most:25,least:.1};
/** The near plane (m) for a filmed view at `position` looking along unit `direction` through `fov` (degrees). */
export function filmedNear(position:Vector3,direction:Vector3,fov:number,seaLevel:number,rider:Vector3){
 const N=FILMED_NEAR,half=fov*Math.PI/360,eye=clamp(position.y-seaLevel,.3,N.eye);
 const bottom=Math.asin(clamp(-direction.y,-1,1))+half;
 const ground=bottom>.005?eye/Math.sin(bottom)*Math.cos(half):Infinity;
 const toRider=(rider.x-position.x)*direction.x+(rider.y-position.y)*direction.y+(rider.z-position.z)*direction.z;
 return clamp(Math.min(N.share*ground,N.rider*Math.max(0,toRider),N.most),N.least,N.most);
}
/** The jetskis film the tube from outside it, from the water (like real Teahupoo footage). */
export const filmsFromWater=(value:unknown)=>value==='jetski'||value==='shoulder-jetski'||value==='set-jetski'||value==='jetski-filmer';
/** Views that keep their own shot through the tube, filming it from outside: the jetskis from the water, and the
 * judges' tower from up on its deck (the user, Oct 30 2026: "can we make it so that judges tower doesnt switch to barrel
 * view"); and the FPV drone, which flies its own tube shot (drone-cam.ts). Every other view hands the tube to the barrel
 * camera (main.ts). */
export const keepsShotThroughTube=(value:unknown)=>filmsFromWater(value)||value==='judges-tower'||value===DRONE_CAM_VIEW;
/** A view the player picked (a framed preset or the surfer's own eyes), as opposed to the automatic camera. */
export const isPlayerCameraView=(value:unknown)=>isGameCameraPreset(value)||isPovCamera(value)||value===BROADCAST_CAMERA;
export interface GameCameraInput extends SurfCameraInput {
 /** Fixed world geography and a sampled flat-water shoulder, before mirroring. */
 shore:Vector3;shoulder:Vector3;time:number;
 /** The shoreline cameras' narrowest lens (degrees), if the coast sets one (Temae: the photos' long lens). */
 lensFloor?:number;
 /** 0-1: the rider is loading a bottom turn toward the lip (lens eyes the lip). */
 lipFocus?:number;
 /** A landmark the jetski frames behind the barrel (Waimea's church), before mirroring. */
 landmark?:Vector3;
 /** The far coast the beach filmer keeps in the top of its frame (Temae: Papeete), before mirroring. */
 backdrop?:Vector3;
 /** The shore point is a filming spot chosen clear of the scenery (beach-film.ts): the beach cameras cut to each
  * new one rather than walk there (the way along the sand runs through the beachfront houses and palms). */
 shoreCuts?:boolean;
 /** The wave's own shoulder ahead, on its unbroken face (SHOULDER_JETSKI), before mirroring. */
 shoulderFace?:Vector3;
 /** Where the lip first pitches to form the barrel (wave-local): the pro's
  * target for the hardest turn or the launch. */
 apex?:Vector3;
 /** 0-1: how hard the rider is carving (camera pulls in during turns). */
 carveFocus?:number;
 /** Crests between the beach and the rider (wave-local z, height pairs: the set's waves rolling in ahead
  * of the ridden one, lineup-waves.ts lineupCrestsAhead). The shoreline drone climbs to see over them. */
 foreground?:readonly number[];
 /** The ridden wave's own crest where the shoreline drone hovers (wave-local z, height): it stays inshore
  * of it and, once it has rolled past a rider waiting behind it, sees over it. */
 waveFront?:readonly [number,number];
 /** The shown coast's ground height (m) at a wave-local point (break-environment.ts groundAt), where it has one: a
  * low drone keeps off the rocks and the sand (Snapper's point). */
 ground?:(x:number,z:number)=>number|undefined;
 /** Wave-local x where the ride's wave starts breaking (the takeoff): up the line of it a point break's rocks stand
  * (Snapper's, right beside the takeoff), so Down the line keeps no more than LINE_VIEW.start m up the line of it. */
 lineStart?:number;
 /** Where dry sand begins at wave-local x (break-profile.ts breakShoreZ; Infinity where none): the jetski filmer keeps off it. */
 beachZ?:(x:number)=>number;
 /** The shown coast's ground height at a wave-local point, as the player sees it (break-environment.ts groundSeenAt):
  * the jetski filmer keeps off the rocks. */
 seenGround?:(x:number,z:number)=>number|undefined;
 /** A move under way (a lip move, power carve, air or the tube): the Carpark view zooms in on it. */
 move?:boolean;
 /** The extreme trick cam's crash zoom (trick-cam.ts TrickCamZoom: 0 out, 1 all the way in) and its frame, m either side
  * of the rider. */
 trickZoom?:number;trickHalf?:number;
 /** The skate cam (skate-cam.ts): which way the rider is travelling over the wave (wave-local, before mirroring; m/s,
  * y ignored), on the water; and the highest water or ground at a wave-local point, for it to keep clear of. */
 travel?:Vector3;floor?:(x:number,z:number)=>number|undefined;
 /** The FPV drone (drone-cam.ts): what the ride is doing now, and the ridden wave's surface and the land, to keep out of. */
 drone?:DroneMoment;droneWater?:DroneWater;
}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const PADDLE_FOLLOW=.55,PADDLE_KEEP_CLEAR=.8,BEACH_WALK_SPEED=3,BEACH_STAND=25;
/** A shore point further than this (m) from the last one is a new beach (the real coast loaded under the
 * camera, as at Temae, or a new wave far back up the line): the tripod sets up there instead of walking. */
const BEACH_JUMP=120;

/** Optional player-selected views. The established cinematic rig stays separate. */
export class GameCameraRig {
 readonly position=new Vector3();readonly target=new Vector3();
 /** Where the lens actually points: the target, plus handheld sway on the beach. */
 readonly aim=new Vector3();
 /** The lens's up: straight up, but for the jetski filmer's roll on the swell. */
 readonly up=new Vector3(0,1,0);
 readonly desiredPosition=new Vector3();readonly desiredTarget=new Vector3();
 fov=48;
 private preset?:GameCameraPreset;
 private lipOpen=0;
 /** The shoreline drone's climb over foreground waves (m above its eye height), eased. */
 private droneLift=0;
 /** The jetski on the wave ahead: its gap in from the rider's wave's crest (m) and the height it rides at (m), eased. */
 private setGap=0;private setLift=0;
 /** The jetski filmer's ski and aim, on their own springs (jetski-filmer.ts); the angled one's, on its tuning. */
 private jetskiFilmer=new JetskiFilmer();private jetskiAngled=new JetskiFilmer(JETSKI_ANGLED);private droneAngled=new JetskiFilmer(DRONE_ANGLED);
 /** The extreme trick cam: Jetski angled on a ski of its own (standing up over rocks in its way: TRICK_ANGLED), its own lens (eased as the ski's) under the crash zoom, and
  * the crash zoom's lens this frame (degrees). */
 private trickSki=new JetskiFilmer(TRICK_ANGLED);private trickBase=48;private trickTight=48;
 /** The skate cam: its own chase rig, wave-local (skate-cam.ts). */
 private skate=new SkateCam();
 /** The FPV drone: its own rig, wave-local (drone-cam.ts). */
 private drone=new DroneCam();
 private zoomAge=0;
 /** The Carpark view's zoom (0 between moves, 1 in on a move), its rate (1/s) and the time since the last move (s). */
 private carparkZoom=0;private carparkZoomRate=0;private sinceMove=Infinity;
 private initialized=false;
 private anchor=new Vector3();private previous=new Vector3();private delta=new Vector3();
 private beach=new Vector3();private lastShore=new Vector3();private riderStart=new Vector3();private walker=new Vector3();private step=new Vector3();private offset=new Vector3();private point=new Vector3();
 private mark=new Vector3();private across=new Vector3();private upward=new Vector3();
 reset(){this.initialized=false;}
 /** The FPV drone's shot now (for the readout). */
 get droneShot(){return this.drone.label;}
 /** A section coming (section-cue.ts): a follow camera swings round behind the rider, so what is breaking down
  * the line comes into view; returns how far (0-1), for the aim to lead toward it too. (A closeout standing up
  * behind the rider is left to the automatic camera: a follow camera would have to turn right round.) */
 private sectionTurn(input:GameCameraInput,h:number){
  const w=this.sectionWeight(input);
  if(w>0)this.offset.applyAxisAngle(UP,-h*SECTION_CUE.swing*w);
  return w;
 }
 /** How far to turn to a section coming down the line ahead of the rider (0-1); none behind them. */
 private sectionWeight(input:GameCameraInput){return input.sectionAt&&input.sectionAt.x>input.rider.x?clamp(input.sectionCue??0,0,1):0;}
 /** A section coming (section-cue.ts), for the chase cameras: aim between the rider and it, then open the lens (to
  * SECTION_CUE.chaseLens at most) and past that back off, until both sit inside SECTION_CUE.chaseFrame of the frame,
  * so the player sees it coming all the way in. A drone favours the rider (SECTION_CUE.drone): it leans only a
  * little toward it, opens the lens less and never backs off. Returns the lens. */
 private frameSection(input:GameCameraInput,h:number,lens:number,w:number,drone=false){
  if(w<=0)return lens;
  const c=SECTION_CUE,R=this.point.set(input.rider.x*h,input.rider.y+.9,input.rider.z),S=this.mark.set(input.sectionAt!.x*h,input.sectionAt!.y,input.sectionAt!.z);
  this.desiredTarget.lerp(this.step.copy(R).lerp(S,drone?c.drone.aim:c.chaseAim),w);
  // The lens each needs: across (by the aspect) and up, in the camera's own axes.
  const aspect=Math.max(.45,input.aspect),P=this.desiredPosition;
  const need=()=>{
   const f=this.delta.subVectors(this.desiredTarget,P).normalize(),right=this.across.crossVectors(f,UP).normalize(),up=this.upward.crossVectors(right,f);
   let t=0;
   for(const q of [R,S]){const v=this.step.subVectors(q,P),z=Math.max(.5,v.dot(f));t=Math.max(t,Math.abs(v.dot(up))/z,Math.abs(v.dot(right))/(z*aspect));}
   return t/c.chaseFrame;
  };
  let t=need();
  const most=Math.tan((drone?c.drone.lens:c.chaseLens)*Math.PI/360);
  if(t>most&&!drone){
   // Wider than the lens goes: back off along the view until both fit.
   const away=this.delta.subVectors(P,this.desiredTarget),k=Math.min(2.2,1+(t/most-1)*w);
   P.copy(this.desiredTarget).addScaledVector(away,k);t=need();
  }
  const needed=2*Math.atan(Math.min(t,most))*180/Math.PI;
  return Math.max(lens,lens+(needed-lens)*w);
 }
 /** The jetski where a landmark stands over the break (Waimea's church on the point, ~280 m inshore
  * of the barrel): it backs off down the line and a little out to sea (a quarter as far again), the
  * channel shot, to the nearest spot where the barrel and the landmark fit side by side (at most
  * 160 m), rising as it goes so the land shows over the swell; it aims between the two and widens the
  * lens to hold both. Returns the lens. */
 private frameLandmark(landmark:Vector3,h:number,aspect:number,lens:number,down:number){
  const R=this.desiredTarget,L=this.mark.set(landmark.x*h,landmark.y,landmark.z),water=this.desiredPosition.y-1.7;
  if(Math.hypot(L.x-R.x,L.z-R.z)>900)return lens; // (out of sight: the usual jetski)
  const at=(d:number,out:Vector3)=>out.set(R.x+down*d,0,R.z-.25*d);
  const spread=(C:Vector3)=>{let a=Math.abs(Math.atan2(R.z-C.z,R.x-C.x)-Math.atan2(L.z-C.z,L.x-C.x));return a>Math.PI?2*Math.PI-a:a;};
  // (Binary search: the spread narrows steadily as the jetski backs off, so the distance moves smoothly.)
  const FIT=46*Math.PI/180;let lo=35,hi=160;
  if(spread(at(lo,this.point))<=FIT)hi=lo;else for(let k=0;k<14;k++){const m=(lo+hi)/2;if(spread(at(m,this.point))>FIT)lo=m;else hi=m;}
  const C=at(hi,this.desiredPosition);C.y=water+1.7+hi*.05;
  const yawR=Math.atan2(R.z-C.z,R.x-C.x),dR=Math.hypot(R.x-C.x,R.z-C.z),dL=Math.hypot(L.x-C.x,L.z-C.z);
  let dy=Math.atan2(L.z-C.z,L.x-C.x)-yawR;if(dy>Math.PI)dy-=2*Math.PI;if(dy<-Math.PI)dy+=2*Math.PI;
  const pitchR=Math.atan2(R.y-C.y,dR),pitchL=Math.atan2(L.y-C.y,dL),yaw=yawR+dy*.5,pitch=(pitchR+pitchL)*.5;
  this.desiredTarget.set(C.x+Math.cos(yaw)*Math.cos(pitch)*dR,C.y+Math.sin(pitch)*dR,C.z+Math.sin(yaw)*Math.cos(pitch)*dR);
  const hHalf=Math.abs(dy)*.5+.13,vHalf=Math.abs(pitchL-pitchR)*.5+.1;
  return clamp(Math.max(lens,2*vHalf*180/Math.PI,2*Math.atan(Math.tan(hHalf)/Math.max(.45,aspect))*180/Math.PI),20,72);
 }
 update(preset:GameCameraPreset,input:GameCameraInput,dt:number,snap=false){
  const {rider,crest,height,handedness:h}=input;
  const first=!this.initialized||this.preset!==preset;
  this.preset=preset;
  if(preset===SKATE_CAM_VIEW){
   // (Locked in behind the line of travel, on its own rig: mirrored to the break here, nothing eased again.)
   const s=this.skate;s.update({rider,travel:input.travel,airborne:!!input.airborne,airBounds:input.airBounds,aspect:input.aspect,floor:input.floor},dt,first||snap);
   this.position.copy(s.position).x*=h;this.target.copy(s.target).x*=h;this.aim.copy(this.target);this.up.copy(UP);
   this.desiredPosition.copy(this.position);this.desiredTarget.copy(this.target);this.fov=s.fov;
   this.previous.set(rider.x*h,rider.y,rider.z);this.initialized=true;
   return;
  }
  if(preset===DRONE_CAM_VIEW){
   // (Flown round the rider on its own rig: mirrored to the break here, nothing eased again; paused, it holds.)
   const d=this.drone;d.update({rider,crest,lip:input.lip,height,aspect:input.aspect,time:input.time,airborne:input.airborne,airBounds:input.airBounds,tube:input.tube,
    lipFocus:input.lipFocus,apex:input.apex,sectionAt:input.sectionAt,sectionCue:input.sectionCue,moment:input.drone,water:input.droneWater},dt,first||snap&&dt>0);
   this.position.copy(d.position).x*=h;this.target.copy(d.target).x*=h;this.aim.copy(this.target);this.up.copy(d.up).x*=h;
   this.desiredPosition.copy(this.position);this.desiredTarget.copy(this.target);this.fov=d.fov;
   this.previous.set(rider.x*h,rider.y,rider.z);this.initialized=true;
   return;
  }
  const airborne=!!input.airborne;
  const tube=!airborne?clamp(input.tube??0,0,1):0;
  const lipFollow=preset==='lip-follow';
  const follow=preset==='follow-close'||preset==='follow-medium'||lipFollow;
  // Fixed tripods: the shoreline, or halfway out to the rider at paddler eye height.
  const zoomIn=preset==='beach-zoom',tower=preset==='judges-tower';
  const filmer=preset==='beach-filmer'||zoomIn,beachCam=preset==='beach-follow'||filmer||tower;
  // (The Carpark view: a tripod up on the land.)
  const carpark=isCarparkView(preset);
  const tripod=beachCam||carpark||preset==='paddle-out';
  // Views far from the rider frame with the lens (zoom) rather than by moving closer.
  const shoulderJetski=preset==='shoulder-jetski',setJetski=preset==='set-jetski';
  // (The jetski filmer, or the angled one, or the angled drone: the same filmer on another tuning; the trick cam, the
  // angled one on a ski of its own.)
  const trickCam=preset===TRICK_CAM_VIEW,trickZoom=trickCam?clamp(input.trickZoom??0,0,1):0;
  const ski=preset==='jetski-filmer'?this.jetskiFilmer:preset==='jetski-angled'?this.jetskiAngled:preset==='drone-angled'?this.droneAngled:trickCam?this.trickSki:undefined,jetskiFilmer=!!ski;
  // (Down the line, a low drone out in front of the wave, zooms out to an air rather than climbing after it.)
  const zoomLens=tripod||preset==='jetski'||shoulderJetski||setJetski||jetskiFilmer||preset==='shore-drone'||preset==='line-follow'&&airborne;
  const lead=follow&&!airborne?.8:0;
  this.desiredTarget.set((rider.x+lead)*h,rider.y+.85,rider.z);
  this.anchor.set(rider.x*h,rider.y,rider.z);
  let lens=48,recut=false;
  this.up.copy(UP);
  if(tripod){
   // A shoreline tripod pans and zooms, but never travels with the wave.
   // Paddling out sits halfway between the shore and the rider, just above the water.
   // (The beach filmer, and the beach camera on a chosen spot, cut to each new one: shoreCuts.)
   const cuts=filmer||carpark||(beachCam&&!!input.shoreCuts);
   recut=!first&&this.point.set(input.shore.x*h,input.shore.y,input.shore.z).distanceTo(this.lastShore)>(cuts?1:BEACH_JUMP);
   this.lastShore.set(input.shore.x*h,input.shore.y,input.shore.z);
   if(first||recut||cuts){
    // (A spot that moves without jumping is the sand under it sliding, Duranbah's false travel: it goes with it.)
    this.beach.set(input.shore.x*h,input.shore.y,input.shore.z);
    if((first||recut)&&preset==='paddle-out'){this.beach.lerp(this.point.set(rider.x*h,rider.y,rider.z),.5);this.beach.y=Math.max(input.shoulder.y,0)+1.4;this.riderStart.copy(this.point);}
   }
   this.desiredPosition.copy(this.beach);
   if(preset==='paddle-out'){
    // A paddler drifts along with the ride (40% of the rider's travel, eased
    // by the blend below) so the surfer never slides to the frame edge, and
    // rises and falls on the swell. Mostly it still zooms from one spot.
    this.desiredPosition.x+=(rider.x*h-this.riderStart.x)*PADDLE_FOLLOW;
    this.desiredPosition.z+=(rider.z-this.riderStart.z)*PADDLE_FOLLOW;
    // The wave travels shoreward and would roll over a fixed spot, burying the
    // view in whitewater. Back in ahead of it: keep most of the starting gap
    // between the camera and whichever is further in, the rider or the crest.
    const gap=(this.beach.z-this.riderStart.z)*PADDLE_KEEP_CLEAR;
    this.desiredPosition.z=Math.max(this.desiredPosition.z,Math.max(rider.z,input.crest.z)+gap);
    this.desiredPosition.y+=.22*Math.sin(input.time*1.15)+.1*Math.sin(input.time*.61+1);
   }
   if((preset==='beach-follow'||tower)&&!input.shoreCuts){
    // Someone filming from the sand: they stand and pan while the surfer is
    // near, and only walk (a person's pace, never the surfer's) once the ride
    // is well past them, so a long ride isn't filmed back through whitewater.
    if(first||recut)this.walker.copy(this.beach);
    this.step.set(input.shore.x*h,input.shore.y,input.shore.z).sub(this.walker);
    const gap=this.step.length();
    if(gap>BEACH_STAND)this.walker.addScaledVector(this.step,Math.min(gap-BEACH_STAND,BEACH_WALK_SPEED*clamp(dt,0,.1))/gap);
    this.desiredPosition.copy(this.walker);
   }
   // The judges' tower: the same spot up on the scaffold.
   if(tower)this.desiredPosition.y=input.shore.y+JUDGES_TOWER.up;
   const distance=this.desiredPosition.distanceTo(this.desiredTarget),aspect=Math.max(.45,input.aspect);
   if(carpark){
    // The zoom: in once a move starts, held a moment after it ends, then back out a little. (Paused, it holds.)
    const step=clamp(dt,0,.1);
    if(first||recut){this.carparkZoom=this.carparkZoomRate=0;this.sinceMove=Infinity;}
    this.sinceMove=input.move?0:this.sinceMove+step;
    // (The spring, stepped exactly: x = goal + (e + (v + w e) t) exp(-w t).)
    const goal=this.sinceMove<=CARPARK.hold?1:0,w=1/(goal?CARPARK.zoomIn:CARPARK.zoomOut),e=this.carparkZoom-goal,k=Math.exp(-w*step),c=this.carparkZoomRate+w*e;
    this.carparkZoom=goal+(e+c*step)*k;this.carparkZoomRate=(this.carparkZoomRate-w*c*step)*k;
   }
   const zoom=clamp(this.carparkZoom,0,1);
   const halfFrame=carpark?Math.max(Math.max(CARPARK.half,height*CARPARK.halfHeights)*Math.pow(CARPARK.tight,zoom),2.4/aspect)
    :zoomIn?Math.max(BEACH_ZOOM.half,height*BEACH_ZOOM.halfHeights,1.7/aspect)
    :filmer?Math.max(BEACH_FILMER.half,height*BEACH_FILMER.halfHeights,3.4/aspect)
    :tower?Math.max(JUDGES_TOWER.half,height*JUDGES_TOWER.halfHeights,8/aspect):Math.max(6,height*1.7,5/aspect);
   lens=clamp(2*Math.atan(halfFrame/distance)*180/Math.PI,input.lensFloor??.2,65);
   if(filmer){
    // The zoom: a new spot opens wide and zooms in on the rider, then creeps in tighter while they ride.
    if(first||recut)this.zoomAge=0;else this.zoomAge+=clamp(dt,0,.1);
    // (The beach zoom crash-zooms in from the filmer's framing.)
    const punch=zoomIn?BEACH_ZOOM.from:BEACH_FILMER.punch,k=clamp(this.zoomAge/(zoomIn?BEACH_ZOOM.crash:BEACH_FILMER.punchTime),0,1),ease=1-Math.pow(1-k,3);
    lens*=1-BEACH_FILMER.creep*clamp(this.zoomAge/BEACH_FILMER.creepTime,0,1);
    if(input.backdrop&&!zoomIn){
     // Wide enough for the drop from the rider (below the lens) up to the backdrop's waterline (degrees).
     const P=this.desiredPosition,T=this.desiredTarget,B=this.mark.set(input.backdrop.x*h,input.backdrop.y,input.backdrop.z);
     const down=Math.atan2(P.y-T.y,Math.hypot(T.x-P.x,T.z-P.z)),up=Math.atan2(B.y-P.y,Math.hypot(B.x-P.x,B.z-P.z));
     lens=Math.max(lens,Math.min(65,(down+up)*180/Math.PI/(BEACH_FILMER.backdropAt-BEACH_FILMER.riderAt)));
    }
    lens*=1+(punch-1)*(1-ease);
   }
   const cue=(beachCam||carpark)&&input.sectionAt?clamp(input.sectionCue??0,0,1):0;
   if(cue>0){
    // A section coming (section-cue.ts): the filmer pans toward it and zooms out until it and the rider share the
    // frame (a long lens on a tripod can't swing round behind the rider).
    const P=this.desiredPosition,S=this.mark.set(input.sectionAt!.x*h,input.sectionAt!.y,input.sectionAt!.z);
    this.step.subVectors(this.desiredTarget,P).normalize();this.point.subVectors(S,P).normalize();
    const apart=Math.acos(clamp(this.step.dot(this.point),-1,1)),half=apart*Math.max(SECTION_CUE.pan,1-SECTION_CUE.pan)/SECTION_CUE.frame;
    const need=Math.min(65,2*Math.atan(Math.tan(half)/Math.max(.45,input.aspect))*180/Math.PI);
    this.desiredTarget.lerp(S,cue*SECTION_CUE.pan);
    if(need>lens)lens+=(need-lens)*cue;
   }
   if(beachCam||carpark){
    // Headroom: the rider a little below the middle, the coast behind above the wave.
    // (The tight zoom keeps the rider nearer the middle: its frame is the turn and its spray. So does the Carpark view,
    // looking down on the wave.)
    const v=Math.tan(lens*Math.PI/360)*distance;this.desiredTarget.y+=v*(carpark?CARPARK.headroom:zoomIn?BEACH_HEADROOM*.5:filmer?1-2*BEACH_FILMER.riderAt:BEACH_HEADROOM);
   }
  }else if(preset==='shore-drone'){
   // Flies 2 m above the water on the beach side of the ride, keeping pace just
   // down the line from the rider and filming the ride side-on.
   const eye=Math.max(input.shoulder.y,0)+SHORE_DRONE.eye;
   // From the beach (hundreds of metres off at some breaks) the set rolling in hid the rider. It hovers in
   // the flat water between the ridden wave and the next one in, backing in ahead of the ride.
   const front=input.waveFront,inside=Math.max(rider.z,crest.z,front?front[0]:-Infinity);
   let standoff=SHORE_DRONE.standoff;
   const fg=input.foreground;
   if(fg)for(let k=0;k+1<fg.length;k+=2)if(fg[k]>inside)standoff=Math.min(standoff,(fg[k]-inside)*.5);
   const hover=Math.min(input.shore.z-6,inside+Math.max(SHORE_DRONE.nearest,standoff));
   this.desiredPosition.set((rider.x+SHORE_DRONE.ahead)*h,eye,hover);
   // From 2 m up a long way off, any wave rolling in between is a wall in front of the rider. Climb just
   // enough that the sightline to the rider clears each crest between (a pilot hopping the drone over the
   // set), then settle back down to the water once they have passed beneath.
   let goal=shoreDroneClimb(eye,this.desiredPosition.z,this.desiredTarget.y,this.desiredTarget.z,height,input.foreground);
   // A rider waiting behind their wave as it rolls past (missed, or not caught yet): it is in the way too.
   if(front&&front[0]>rider.z+2)goal=Math.max(goal,shoreDroneClimb(eye,this.desiredPosition.z,this.desiredTarget.y,this.desiredTarget.z,height,front,.97));
   const ease=first||snap?1:1-Math.exp(-clamp(dt,0,.1)/(goal>this.droneLift?SHORE_DRONE.rise:SHORE_DRONE.settle));
   this.droneLift+=(goal-this.droneLift)*ease;
   this.desiredPosition.y+=this.droneLift;
   // Zoom right in on the surfer (about 7 m of frame, wider on portrait);
   // the air-framing pass below still widens the lens for airs.
   const halfFrame=Math.max(3.5,height*.8,3/Math.max(.45,input.aspect));
   lens=clamp(2*Math.atan(halfFrame/this.desiredPosition.distanceTo(this.desiredTarget))*180/Math.PI,.2,65);
  }else if(lipFollow&&!airborne&&tube===0){
   // the classic console surf game: low and close behind on the face side, so the
   // face rises as a wall beside the rider, aimed past the rider at the
   // critical section (the throwing lip just ahead) so the next turn or launch
   // can be lined up. The rider sits low and to the trailing side of frame.
   this.offset.set(-5.6*h,2.1,4.2);
   const carve=clamp(input.carveFocus??0,0,1);
   this.offset.y*=1-.2*carve;this.offset.x*=1-.12*carve;
   const climbing=clamp(Math.sin(input.course)/.5,-1,1);
   const lip=input.lip??crest;
   // Where to look: low on the face, up at the lip; climbing, keep the lip at
   // the top of frame; coming off the top, down the face toward the landing.
   this.point.set(lip.x*h,lip.y,lip.z);
   const eyeLip=climbing>=0?LIP_FOLLOW_EYE*(1-.35*climbing):LIP_FOLLOW_EYE*(1+climbing);
   this.desiredTarget.lerp(this.point,clamp(eyeLip,0,1));
   if(climbing<0)this.desiredTarget.y+=(rider.y-.6-this.desiredTarget.y)*-climbing*.6;
   this.desiredTarget.x+=1.6*h;
   // Bottom turn: swing out onto the open face and pan back toward the pocket
   // so the apex (where the lip starts to pitch into the barrel) and the
   // rider share the frame, opening the lens as needed to fit both.
   // Eased with its own slow time constant: the turn signals jump on and off,
   // and a camera that follows them directly whips around (motion sickness).
   const openGoal=clamp(Math.max(input.lipFocus??0,carve*.7),0,1)*(input.apex?1:0);
   const k=first||snap?1:1-Math.exp(-clamp(dt,0,.1)/(openGoal>this.lipOpen?LIP_FOLLOW_EASE_IN:LIP_FOLLOW_EASE_OUT));
   this.lipOpen+=(openGoal-this.lipOpen)*k;
   const open=this.lipOpen*this.lipOpen*(3-2*this.lipOpen);
   if(open>0){
    // The face nearest the barrel: the apex itself when the rider is close to
    // the pocket, otherwise the stretch of face toward it (at most
    // LIP_FOLLOW_APEX_REACH back along the wave), so the rider never leaves frame.
    const apex=input.apex!,back=clamp(apex.x-rider.x,-LIP_FOLLOW_APEX_REACH,LIP_FOLLOW_APEX_REACH),t=Math.abs(apex.x-rider.x)>1e-3?back/(apex.x-rider.x):1;
    this.point.set((rider.x+back)*h,rider.y+(apex.y+.4-rider.y)*t,rider.z+(apex.z-rider.z)*t);
    this.step.set(rider.x*h,rider.y+.9,rider.z).lerp(this.point,.55);
    this.desiredTarget.lerp(this.step,open*LIP_FOLLOW_APEX_PAN);
    this.offset.x+=(LIP_FOLLOW_APEX_SWING_X*h-this.offset.x)*open;
    this.offset.z+=(LIP_FOLLOW_APEX_SWING_Z-this.offset.z)*open;
    this.offset.y+=(2.6-this.offset.y)*open;
   }
   const section=this.sectionTurn(input,h);
   this.offset.z=Math.max(this.offset.z,crest.z-this.desiredTarget.z+2);
   this.desiredPosition.copy(this.anchor).add(this.offset);this.desiredPosition.y+=.85;
   lens=LIP_FOLLOW_FOV;
   if(open>0){
    // Lens wide enough that rider and apex both sit inside the frame.
    this.step.subVectors(this.desiredTarget,this.desiredPosition).normalize();
    let half=0;
    for(const q of [this.point,this.delta.set(rider.x*h,rider.y+.9,rider.z)]){
     const v=q.clone().sub(this.desiredPosition).normalize();half=Math.max(half,Math.acos(clamp(v.dot(this.step),-1,1)));
    }
    const aspect=Math.max(.45,input.aspect);
    const need=2*Math.atan(Math.tan(half)/Math.min(1,aspect)/.8)*180/Math.PI;
    lens=Math.min(LIP_FOLLOW_FOV_MAX,Math.max(lens,lens+(need-lens)*open));
   }
   lens=this.frameSection(input,h,lens,section);
  }else if(jetskiFilmer){
   // Out on the flats in front of the wave, keeping pace down the line with the beach angle (jetski-filmer.ts); its own
   // springs smooth the ski and the aim. (Paused, it holds where it is rather than jumping to its goal.)
   lens=ski!.update(input,h,dt,first||snap&&dt>0,this.desiredPosition,this.desiredTarget,this.up);
   if(trickCam){
    // The crash zoom: the aim onto the rider's middle (in the air, the middle of him and his board as they turn over),
    // the lens in to TRICK_CAM's frame either side of him, opened for a narrow screen and for all of him in the air.
    const aspect=Math.max(.45,input.aspect),R=this.trickCentre(input,h,airborne);
    let half=Math.max(input.trickHalf??TRICK_CAM.half,TRICK_CAM.across/aspect);
    if(airborne&&input.airBounds&&!input.airBounds.isEmpty())half=Math.max(half,1.1*.5*Math.hypot(input.airBounds.max.x-input.airBounds.min.x,input.airBounds.max.y-input.airBounds.min.y,input.airBounds.max.z-input.airBounds.min.z));
    this.desiredTarget.lerp(R,trickZoom);
    this.trickTight=2*Math.atan(half/Math.max(1,this.desiredPosition.distanceTo(R)))*180/Math.PI;
   }
  }else if(preset==='jetski'){
   // Look back from ahead of the surfer, through the open barrel mouth.
   this.desiredPosition.set(input.shoulder.x*h,input.shoulder.y+1.7+Math.sin(input.time*1.8)*.08,input.shoulder.z);
   this.anchor.copy(input.shoulder);this.anchor.x*=h;
   if(input.landmark)lens=this.frameLandmark(input.landmark,h,input.aspect,lens,Math.sign(input.shoulder.x*h-this.desiredTarget.x)||1);
  }else if(preset==='barrel-drone'){
   // The drone into the barrel on the open face: low over the water down the line ahead of the rider, filming back at
   // them (in a tube the barrel camera flies it face-on inside: barrel-camera.ts BARREL_DRONE).
   const D=BARREL_DRONE_OPEN;
   this.desiredPosition.set((rider.x+D.ahead)*h,Math.max(Math.max(input.shoulder.y,0),rider.y)+D.eye,rider.z+D.out);
   lens=D.fov;
  }else if(setJetski){
   // On the back of the next wave in, just behind its crest (input.foreground: the set's crests ahead of the
   // ridden one), filming back at the rider's face; the nearest wave ahead is the same wave all ride.
   const fg=input.foreground,J=SET_JETSKI;let crestZ=Infinity,crestY=0;
   if(fg)for(let k=0;k+1<fg.length;k+=2)if(fg[k]>rider.z+J.nearest&&fg[k]<crestZ){crestZ=fg[k];crestY=fg[k+1];}
   const water=Math.max(input.shoulder.y,0),seen=crestZ<Infinity;
   if(first){this.setGap=seen?crestZ-J.back-crest.z:J.standoff;this.setLift=seen?crestY:water;}
   const ease=first||snap?1:1-Math.exp(-clamp(dt,0,.1)/J.ease);
   if(seen)this.setGap+=(crestZ-J.back-crest.z-this.setGap)*ease;
   this.setLift+=((seen?crestY:water)-this.setLift)*ease;
   this.desiredPosition.set((rider.x+J.ahead)*h,Math.max(water,this.setLift)+J.eye+Math.sin(input.time*1.8)*.08,crest.z+this.setGap);
   // The zoom: a fresh view opens wide and zooms in on the rider, then creeps in tighter while they ride.
   const halfFrame=Math.max(J.half,height*J.halfHeights,3/Math.max(.45,input.aspect));
   lens=clamp(2*Math.atan(halfFrame/this.desiredPosition.distanceTo(this.desiredTarget))*180/Math.PI,input.lensFloor??.2,65);
   if(first)this.zoomAge=0;else this.zoomAge+=clamp(dt,0,.1);
   const k=clamp(this.zoomAge/J.punchTime,0,1);
   lens*=(1-J.creep*clamp(this.zoomAge/J.creepTime,0,1))*(1+(J.punch-1)*Math.pow(1-k,3));
  }else if(shoulderJetski){
   // Up on the shoulder ahead, riding it like the jetski rides the flats.
   const s=input.shoulderFace??input.shoulder;
   this.desiredPosition.set(s.x*h,s.y+SHOULDER_JETSKI.eye+Math.sin(input.time*1.8)*.08,s.z);
   this.anchor.copy(s);this.anchor.x*=h;
   lens=SHOULDER_JETSKI.fov;
   // Swing the aim toward the shore (wave-local +z, never mirrored): the surfer
   // sits to the sea side of frame and the beach takes the rest.
   this.step.subVectors(this.desiredTarget,this.desiredPosition);
   const distance=this.step.length();
   this.offset.set(-this.step.z,0,this.step.x).normalize(); // screen right, level
   const shore=Math.sign(this.offset.z)||1,halfWidth=distance*Math.tan(lens*Math.PI/360)*Math.max(.45,input.aspect);
   this.desiredTarget.addScaledVector(this.offset,shore*SHOULDER_JETSKI.shoreward*halfWidth);
  }else{
   const lineView=preset==='line-follow';
   if(preset==='follow-close'||lipFollow)this.offset.set(-6.8*h,2.7,5.5);
   else if(preset==='follow-medium')this.offset.set(-11.5*h,5.2,10);
   else if(preset==='drone-close')this.offset.set(-5*h,10+height*.35,7);
   else this.offset.set(-9*h,23+height*.7,13);
   // In a loaded turn the follow lens pulls in closer and lower so the whole
   // arc and its spray curtain fill the frame (the classic console surf game).
   const carve=follow&&!airborne&&tube===0?clamp(input.carveFocus??0,0,1):0;
   if(carve>0){this.offset.x*=1-.28*carve;this.offset.z*=1-.22*carve;this.offset.y*=1-.38*carve;}
   const section=!airborne&&tube===0?follow?this.sectionTurn(input,h):this.sectionWeight(input):0;
   const drone=preset==='drone-follow'||preset==='drone-close';
   // (A drone leans in on the rider as a section comes: SECTION_CUE.drone.)
   if(drone&&section>0)this.offset.multiplyScalar(1-SECTION_CUE.drone.closer*section);
   if(follow&&tube>0){
    // Keep the lens inside the curtain, looking out alongside the rider.
    this.offset.lerp(this.point.set(-(preset==='follow-close'||lipFollow?6:10)*h,.5,.7),tube);
   }else if(!airborne)this.offset.z=Math.max(this.offset.z,crest.z-this.desiredTarget.z+2.5);
   this.desiredPosition.copy(this.desiredTarget).add(this.offset);
   if(lineView){
    // Low, close behind the rider, looking on down the line (LINE_VIEW); with the barrel near, up the line of it too.
    const barrel=input.apex,near=!!barrel&&rider.x-barrel.x<LINE_VIEW.barrel;
    let camX=rider.x-LINE_VIEW.back-LINE_VIEW.backHeights*height,camZ=rider.z+LINE_VIEW.shoreward;
    if(near){camX=Math.min(camX,barrel!.x-LINE_VIEW.barrelBack);camZ=Math.max(camZ,barrel!.z+LINE_VIEW.barrelGap+LINE_VIEW.barrelGapHeights*height);}
    if(input.lineStart!==undefined)camX=Math.max(camX,input.lineStart-LINE_VIEW.start);
    camX=Math.min(camX,rider.x-LINE_VIEW.start); // (never down the line of the rider)
    let camY=LINE_VIEW.up+LINE_VIEW.upHeights*height;
    // Off the rocks and the sand (Snapper's point, up the line of its takeoff): down the line toward the rider, then in
    // toward the wave, until it is over water; up off them if it still is not.
    if(input.ground){
     const dry=()=>{const g=input.ground!(camX,camZ);return g!==undefined&&g>-.3;};
     for(let k=0;k<40&&dry()&&camX<rider.x-3;k++)camX+=1.5;
     for(let k=0;k<40&&dry()&&camZ>crest.z+4;k++)camZ-=1.5;
     const g=input.ground(camX,camZ);if(g!==undefined)camY=Math.max(camY,g+3);
     // And high enough that its sightline to the rider clears the rocks between (a pilot lifting over them).
     for(let k=1;k<10;k++){
      const t=k/10,gk=input.ground(camX+(rider.x-camX)*t,camZ+(rider.z-camZ)*t);
      if(gk!==undefined&&gk>-.3)camY=Math.max(camY,Math.min(30,(gk+1.2-(rider.y+.9)*t)/(1-t)));
     }
    }
    this.desiredPosition.set(camX*h,camY,camZ);
    // On down the line, turned toward the wave (seaward, -z) and down: with the barrel near, midway between it and
    // the wall 80 m on down the line, the lens opened as far as that takes.
    let yaw=LINE_VIEW.yaw;lens=LINE_VIEW.lens;
    if(near){
     const toBarrel=Math.atan2(camZ-barrel!.z,barrel!.x-camX),toLine=Math.atan2(camZ-crest.z,rider.x+80-camX);
     yaw=clamp((toBarrel+toLine)/2,LINE_VIEW.yaw,LINE_VIEW.turnMost);
     const half=Math.max(toBarrel-yaw,yaw-toLine)/.85,aspect=Math.max(.45,input.aspect);
     // (Only as wide as that takes: the longer lens keeps the rider large.)
     lens=clamp(2*Math.atan(Math.tan(Math.min(half,1.4))/aspect)*180/Math.PI,LINE_VIEW.lensLeast,LINE_VIEW.lensMost);
    }
    const c=Math.cos(LINE_VIEW.pitch)*20;
    this.desiredTarget.set((camX+Math.cos(yaw)*c)*h,camY-Math.sin(LINE_VIEW.pitch)*20,camZ-Math.sin(yaw)*c);
    // In the air it looks up at the rider (and zooms out: zoomLens). On the wave the rider stays inside the frame on
    // a narrow screen: the aim swings back toward them as far as it takes.
    const R=this.point.set(rider.x*h,rider.y+.9,rider.z),B=this.mark.set(rider.x*h,rider.y+.2,rider.z);
    if(airborne)this.desiredTarget.copy(R);
    const aspect=Math.max(.45,input.aspect),tanV=Math.tan(lens*Math.PI/360)*.8,tanH=tanV*aspect;
    for(let k=0;k<14&&!airborne;k++){
     const f=this.delta.subVectors(this.desiredTarget,this.desiredPosition).normalize(),right=this.across.crossVectors(f,UP).normalize(),up=this.upward.crossVectors(right,f);
     let out=false;
     for(const q of [R,B]){const v=this.step.subVectors(q,this.desiredPosition),z=v.dot(f);if(z<=.5||Math.abs(v.dot(right))/z>tanH||Math.abs(v.dot(up))/z>tanV)out=true;}
     if(!out)break;
     this.desiredTarget.lerp(R,.2);
    }
   }else if(!follow)this.desiredPosition.y=Math.max(this.desiredPosition.y,crest.y+7);
   // Through the bottom turn the lens swings up to eye the lip it is about to
   // hit (the camera stays put; only its aim moves), then returns to the
   // rider as the carve comes back down the face.
   const lipFocus=clamp(input.lipFocus??0,0,1);
   if(follow&&!airborne&&tube===0&&input.lip&&lipFocus>0){
    this.point.set(input.lip.x*h,input.lip.y,input.lip.z);
    // Pulled in close for a carve, eyeing the lip pushed the rider out of the
    // bottom of the frame; keep the aim mostly on the rider then.
    this.desiredTarget.lerp(this.point,LIP_FOCUS*lipFocus*(1-.7*clamp(input.carveFocus??0,0,1)));
   }
   lens=this.frameSection(input,h,lens,section,drone);
  }
  // A sphere around the rendered carrier keeps board spins and inverted poses
  // framed at narrow aspect ratios without orbiting with each trick rotation.
  let radius=2.5;
  if(airborne){
   radius=3.2;
   if(input.airBounds&&!input.airBounds.isEmpty()){
    const {min,max}=input.airBounds;
    for(let n=0;n<8;n++){
     this.point.set((n&1?max.x:min.x)*h,n&2?max.y:min.y,n&4?max.z:min.z);
     radius=Math.max(radius,this.point.distanceTo(this.desiredTarget));
    }
   }
   // (The trick cam's crash zoom frames him tighter than the safety sphere: its own frame holds all of him.)
   if(trickZoom>0)radius+=(Math.min(radius,(input.trickHalf??TRICK_CAM.airHalf)*.84)-radius)*trickZoom;
  }
  const aspect=Math.max(.45,input.aspect),margin=.84;
  let distance=this.desiredPosition.distanceTo(this.desiredTarget);
  if(zoomLens){
   const half=Math.asin(clamp(radius/Math.max(radius+.1,distance),0,.99));
   lens=Math.max(lens,2*Math.atan(Math.tan(half)/Math.min(1,aspect)/margin)*180/Math.PI);
  }else{
   const half=Math.atan(Math.tan(lens*Math.PI/360)*Math.min(1,aspect)*margin);
   const safe=radius/Math.sin(half);
   if(safe>distance){this.desiredPosition.sub(this.desiredTarget).multiplyScalar(safe/distance).add(this.desiredTarget);distance=safe;}
  }
  if(first||snap||recut){this.position.copy(this.desiredPosition);this.target.copy(this.desiredTarget);this.fov=this.trickBase=lens;if(trickCam)this.fov=trickCamLens(lens,this.trickTight,trickZoom);}
  else if(jetskiFilmer){
   // (Smoothed already: the ski and the aim as they are; the lens zooms gently. The trick cam's crash zoom rides on top,
   // on its own spring: trick-cam.ts.)
   this.position.copy(this.desiredPosition);this.target.copy(this.desiredTarget);
   const k=1-Math.exp(-clamp(dt,0,.1)*ski!.tuning.zoom);
   if(trickCam){this.trickBase+=(lens-this.trickBase)*k;this.fov=trickCamLens(this.trickBase,this.trickTight,trickZoom);}
   else this.fov+=(lens-this.fov)*k;
  }
  else if(filmer&&this.zoomAge<BEACH_FILMER.punchTime+.5){
   // (The zoom is the lens itself, not eased again.)
   const blend=1-Math.exp(-clamp(dt,0,.1)*7);this.position.lerp(this.desiredPosition,blend);this.target.lerp(this.desiredTarget,blend);this.fov=lens;
  }
  else{
   // Translate with the rider first; only damp reframing, never lag behind a fast wave.
   if(!tripod){
    this.delta.subVectors(this.anchor,this.previous);this.position.add(this.delta);this.target.add(this.delta);
   }
   const blend=1-Math.exp(-clamp(dt,0,.1)*(preset==='lip-follow'?LIP_FOLLOW_REFRAME:7));
   this.position.lerp(this.desiredPosition,blend);this.target.lerp(this.desiredTarget,blend);
   this.fov+=(lens-this.fov)*blend;
  }
  if(airborne){
   // Smoothing may still be at the tighter ground framing on the launch frame.
   // Expand immediately if needed; easing back in is safe once the pose fits.
   const safeRadius=radius+this.target.distanceTo(this.desiredTarget);
   const currentDistance=this.position.distanceTo(this.target);
   if(zoomLens){
    const half=Math.asin(clamp(safeRadius/Math.max(safeRadius+.1,currentDistance),0,.99));
    this.fov=Math.max(this.fov,2*Math.atan(Math.tan(half)/Math.min(1,aspect)/.92)*180/Math.PI);
   }else{
    const half=Math.atan(Math.tan(this.fov*Math.PI/360)*Math.min(1,aspect)*.92);
    const safe=safeRadius/Math.sin(half);
    if(safe>currentDistance)this.position.sub(this.target).multiplyScalar(safe/currentDistance).add(this.target);
   }
  }
  this.aim.copy(this.target);
  if(beachCam||carpark){
   // Handheld: slow breathing drift plus a little hand tremor, as a share of
   // the frame so it reads the same at any zoom and never loses the surfer.
   // (The Carpark view's tripod, less: a hand on its pan bar.)
   const t=input.time,half=this.position.distanceTo(this.target)*Math.tan(this.fov*Math.PI/360)*(carpark?CARPARK.sway:1);
   const sway=handheldSway(t);
   this.step.subVectors(this.target,this.position).normalize();
   this.offset.set(-this.step.z,0,this.step.x).normalize(); // screen right, level
   this.point.crossVectors(this.offset,this.step).normalize(); // screen up
   this.aim.addScaledVector(this.offset,sway[0]*half).addScaledVector(this.point,sway[1]*half);
  }else if(trickZoom>0){
   // Crash-zoomed in on a long lens off a ski: a little of a hand's sway.
   const half=this.position.distanceTo(this.target)*Math.tan(this.fov*Math.PI/360)*TRICK_CAM.sway*trickZoom,sway=handheldSway(input.time);
   this.step.subVectors(this.target,this.position).normalize();
   this.offset.set(-this.step.z,0,this.step.x).normalize();this.point.crossVectors(this.offset,this.step).normalize();
   this.aim.addScaledVector(this.offset,sway[0]*half).addScaledVector(this.point,sway[1]*half);
  }
  this.previous.copy(this.anchor);this.initialized=true;
 }
 /** The trick cam's aim at full zoom: the rider's middle, or in the air the middle of his rendered pose (airBounds). */
 private trickCentre(input:GameCameraInput,h:number,airborne:boolean){
  const b=input.airBounds;
  if(airborne&&b&&!b.isEmpty())return this.mark.set((b.min.x+b.max.x)*.5*h,(b.min.y+b.max.y)*.5,(b.min.z+b.max.z)*.5);
  return this.mark.set(input.rider.x*h,input.rider.y+.85,input.rider.z);
 }
}

/** How far (m) the shoreline drone, at eye height `eye` and wave-local z `cameraZ`, must climb for its
 * sightline to the rider's (targetY, targetZ) to pass SHORE_DRONE.clearance over every crest between
 * (z, height pairs). Crests past `nearest` of the way are the rider's own wave: not in the way. */
export function shoreDroneClimb(eye:number,cameraZ:number,targetY:number,targetZ:number,height:number,crests?:readonly number[],nearest=.75){
 if(!crests?.length)return 0;
 const span=cameraZ-targetZ,margin=SHORE_DRONE.clearance+SHORE_DRONE.clearanceHeights*height;
 if(Math.abs(span)<1)return 0;
 let need=eye;
 for(let k=0;k+1<crests.length;k+=2){
  // Share of the way from the camera to the rider; the line there is eye+(targetY-eye)*f.
  const f=(cameraZ-crests[k])/span;
  if(f<-.04||f>nearest)continue;
  const g=Math.max(0,f);
  need=Math.max(need,(crests[k+1]+margin-targetY*g)/(1-g));
 }
 return clamp(need-eye,0,SHORE_DRONE.maxLiftHeights*height);
}

/** Handheld sway as a fraction of the half frame [right, up]: breathing
 * (~0.25 Hz), slow weight shifts, and a faint tremor. Stays within ±5%. */
export function handheldSway(t:number):[number,number]{
 const x=.022*Math.sin(t*.43+.7)+.012*Math.sin(t*1.57+2.1)+.004*Math.sin(t*7.3)+.004*Math.sin(t*11.1+1.3);
 const y=.018*Math.sin(t*1.62)+.01*Math.sin(t*.37+2.4)+.004*Math.sin(t*8.9+.4)+.003*Math.sin(t*12.7);
 return [x,y];
}
