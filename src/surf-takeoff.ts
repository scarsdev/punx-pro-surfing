import {barrelDimensions,breakDistance,localWaveSettings,peelPosition,sampleTravellingWaveAt,smooth,travellingWaveColumn,waveLifecycle,GIANT_LIP_LEAD,type WaveSettings} from './wave';
import {REEF_DRAIN_SPEED,reefForewaterDraw} from './reef-draw';
import type {DynamicRide} from './surf-dynamics';
import type {EntryZoneId,SurfEntryZone} from './surf-entry-zones';
import type {BreakId} from './break-profile';
import type {BoardId} from './surf-quiver';
import {paddlePower} from './rider-upgrades';
import {renderedSurfaceBandExtent,renderedSurfaceContact} from './surf-water-contact';
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
/** The rider waits in the outer lineup, outside the future reefline and ahead
 * of the moving packet so it can approach from behind. Distances are
 * world-space metres on the +Z shoreward axis, independent of the profile's
 * along-break peel. */
export const PADDLE_APPROACH_DISTANCE=26;
/** The moving face is already travelling along the selected section when the
 * jetski lets go. Keep a short, readable offshore setup before the Atlas
 * takeoff coordinate; the along-break run-up is reserved separately. */
export const PADDLE_ENTRY_LEAD_TIME=11;
/** Along-break approach distance reserved before the intended takeoff. A normal
 * paddle, feet plant and downhill drop cover roughly 20–30 m, so the opening section
 * starts at or beyond the feet-plant point, including the latest catch on the slab. */
export const PADDLE_ENTRY_RUNUP=32;
export const PADDLE_WAVE_REACH=2.5;
/** Shoreward travel from the drop line before the face arrives. This is an
 * actual world-space threshold, so a rider who keeps driving in can get caught
 * inside while one who retreats remains eligible for the same wave. */
export const PADDLE_INSIDE_TRAVEL=6;
export const PADDLE_INSIDE_WARNING=4.2;
/** The first visible local closure is the breaking gate. The packet-wide
 * lifecycle can already be fully formed while the selected section is still
 * an unbroken face, so entry must wait for this same cross-section blend. */
export const PADDLE_LOCAL_BREAKING_BLEND=.2;
/** A nearby fallback sample keeps the waiting renderer on small mesh gaps, but
 * gameplay only treats an exact profile root as breaking-water contact. */
export const PADDLE_CONTACT_ROOT_TOLERANCE=.12;
/** The rendered cross-section's incoming face is the only catchable surface.
 * u=0..1/7 is forewater; u=2/7..5/7 is the roof/fold; u>5/7 is backside. */
export const PADDLE_FRONT_FACE_MIN_U=1/7;
export const PADDLE_FRONT_FACE_MAX_U=2/7;
/** A breaking contact is the roof/fold that actually throws over the board;
 * the flat forewater and outer backside never count as an inside hit. */
export const PADDLE_BREAKING_CONTACT_MIN_U=1/7;
export const PADDLE_BREAKING_CONTACT_MAX_U=5/7;
/** The packet a waiting board can still be on: the face, fold and back down to
 * where an ordinary wave meets the sea (u=6/7). Beyond lies level apron — at
 * heavy reefs a long one behind the full back — which is open sea, not the wave. */
export const PADDLE_BACK_MAX_U=6/7;
/** A short physical hysteresis prevents a tessellation seam or a moving board
 * from turning one skipped sample into an immediate pass. */
export const PADDLE_PASS_GRACE=.18;
/** Buffered intent buys timing forgiveness; the wave still has to arrive. */
export const TAKEOFF_BUFFER_SECONDS=2;
/** Upper open face: feet never plant on the roof/crest join. */
export const TAKEOFF_CREST_U=.255;
/** sampleWave begins throwing its lip 16 m ahead of peelPosition. Include
 * half a board length: pop-ups belong on the shoulder side of that boundary. */
export const TAKEOFF_APEX_CLEARANCE=1;
/** Teahupoo is taken off inside the throw: the lip is already pitching over the
 * rider as they stand (the slab lip throws from 16 m ahead of the peel). */
export const TEAHUPOO_TUBE_TAKEOFF=6;
const tubeTakeoff=(s:WaveSettings)=>!s.secret&&s.profile?.id==='teahupoo';
/** Where the peel sits (metres short of the chosen takeoff spot) when a paddle
 * entry starts. Teahupoo's peel is 4 m past it, so the face arrives with the
 * lip already throwing over the paddler. */
/** Teahupoo's takeoff sits up the reef at the peak, where the wave first heaves:
 * the paddler pops as it starts to break and the lip pitches over them. 16.5 m (10 m until the user, Oct 30 2026:
 * "it shoulve been 10m diagonal along the rref"): the entry clock follows the peel (main.ts), so each metre up the
 * line also starts the paddler ~1.2 m further out to sea, and 6.5 m more is 10 m along the reef's diagonal. The lip
 * still covers them ~3 s after they stand; the wave there has only just begun to break as they pop. */
export const takeoffSpotShift=(s:WaveSettings)=>tubeTakeoff(s)?-16.5:!s.secret&&s.profile?TAKEOFF_SPOT_SHIFT[s.profile.id]??0:0;
/** A break's take-off spot up the line of its peak zone (m): Waimea's 4 m, so the pop lands before the ride's start. */
export const TAKEOFF_SPOT_SHIFT:Readonly<Partial<Record<BreakId,number>>>={waimea:-4};
/** Where the peel sits (metres short of the takeoff spot) as a paddle entry's clock is set: 16 m, unless set here. */
export const ENTRY_PEEL_LEAD:Readonly<Partial<Record<BreakId,number>>>={waimea:0};
/** Seconds later than ENTRY_PEEL_LEAD's clock the paddle entry starts, for a break whose curl must meet the takeoff at
 * a set moment whatever each wave's pace. Waimea (user, Nov 5 2026: "upon takeoff the surfer has 1-2 seconds to pull
 * themselves under the lip of a huge fast peeling barrel"): clocked with the curl at the takeoff spot itself, where he
 * stands, the curl is ~0.4-1 s (5-14 m) behind him as he gets up from a POP NOW pop and over him ~1.5-2.5 s later if
 * he stalls, ~0.2-0.75 s off a late one. (The old lead, 25 m past the spot, set the clock for the curl ~65 m and ~4.5 s
 * on from where he stood: each wave's own pace through there put it 2-17 m behind him; under 2 the lip lands on him.) */
export const ENTRY_PEEL_DELAY:Readonly<Partial<Record<BreakId,number>>>={waimea:5.4};
export const entryPeelDelay=(s:WaveSettings)=>!s.secret&&s.profile?ENTRY_PEEL_DELAY[s.profile.id]??0:0;
export const entryPeelLead=(s:WaveSettings)=>tubeTakeoff(s)?-4:!s.secret&&s.profile?ENTRY_PEEL_LEAD[s.profile.id]??16:16;
export const takeoffApexGap=(s:WaveSettings)=>(s.secret?GIANT_LIP_LEAD:tubeTakeoff(s)?TEAHUPOO_TUBE_TAKEOFF:16)+TAKEOFF_APEX_CLEARANCE;
export function takeoffBehindLip(x:number,time:number,s:WaveSettings,standing=false){
 const w=waveLifecycle(time,s);
 // Once standing in Teahupoo's throw, only the lip landing on the board ends it.
 return w.breaking>.96&&x-peelPosition(w.peelTime,s)<(standing&&tubeTakeoff(s)?-3:takeoffApexGap(s));
}
/** A late takeoff is the surfer's call, at every break (the user, Nov 5 2026: "remove the strictness of a late takeoff
 * that doesnt even look too late at all. Surfers purposely like to take off late as it provides an opportunity to
 * re-time them entering the wave face"): popping beside the pitching lip, or getting up as it comes, is caught inside
 * only once the lip is landing on the board, this far (m) behind the peel (Teahupoʻo's standing rule, now everywhere). */
export const TAKEOFF_LIP_LANDS=3;
export function takeoffLipLands(x:number,time:number,s:WaveSettings){
 const w=waveLifecycle(time,s);
 return w.breaking>.96&&x-peelPosition(w.peelTime,s)<-TAKEOFF_LIP_LANDS;
}
/** The timing a late pop keeps at the apex: later than the sweet spot is still a good drop, not a bad one. */
export const LATE_TAKEOFF_TIMING=.8;
export const TAKEOFF_PLANT_SECONDS=.85;
export const TAKEOFF_DURATION=1.95;
export const takeoffDrop=(time:number)=>smooth(.12,TAKEOFF_DURATION,time);
export const takeoffRush=(time:number)=>Math.sin(Math.PI*takeoffDrop(time));
/** The pop-up's handover (s) from the paddle's spot on the water to the moving face (surfer-lab). */
export const POPUP_HANDOVER=.48;
/** How much of the board's support is the riding planing contact (surfer-lab): none paddling, all of it from the end of
 * the pop-up's handover on, so the board planes in the water through the drop and into the ride, never lifted clear. */
export const popupPlaningShare=(entry:Pick<PaddleEntry,'phase'|'popupTime'>|undefined)=>entry?.phase==='popup'?smooth(0,POPUP_HANDOVER,entry.popupTime):0;
export interface PaddleEntry {
 phase:'paddling'|'popup'|'riding'|'missed';
 popBuffer:number;entryHeading:number;
 elapsed:number;plantedAge:number;strokeTime:number;popupTime:number;speed:number;gap:number;
 quality:number;noticeUntil:number;message:string;wasPop:boolean;blockAir:boolean;entryGap:number;startU:number;faceSeen:boolean;surfaceLostTime:number;
 worldZ?:number;initialWorldZ?:number;waveDistance:number;arrived:boolean;shoreSpeed:number;alongSpeed:number;
 /** Seaward reef drain at the board this tick (m/s, see reefDrain). */drain:number;
 /** A heavy drop the pop didn't make (HEAVY_TAKEOFF): the reason the lip takes them part way down. */doomed?:string;
 /** Seaward suck up the face at the board this tick (m/s, HEAVY_TAKEOFF). */suck?:number;
 /** The miss is a wipeout on the takeoff (caught inside, a heavy drop pitched, over the falls),
  * played out like any wipeout, rather than a wave that simply passed. */wipedOut?:boolean;
 zoneId?:EntryZoneId;zoneProgress?:number;section?:string;
}
/** A wave that simply passed the paddler: a calm retry, no wipeout to play out. */
export const calmTakeoffMiss=(e:PaddleEntry|undefined)=>!!e&&e.phase==='missed'&&!e.wipedOut;
export const createPaddleEntry=():PaddleEntry=>({phase:'paddling',popBuffer:0,entryHeading:0,elapsed:0,plantedAge:0,strokeTime:0,popupTime:0,speed:.8,gap:60,quality:0,noticeUntil:0,message:'Hold Up to paddle · hold Cross / Shift to catch the peak',wasPop:false,blockAir:true,entryGap:0,startU:.259,faceSeen:false,surfaceLostTime:0,waveDistance:Infinity,arrived:false,shoreSpeed:0,alongSpeed:0,drain:0});
export function beginPaddleEntry(m:DynamicRide,zone?:SurfEntryZone,worldZ?:number){
 const entry=createPaddleEntry();
 if(zone){entry.zoneId=zone.id;entry.zoneProgress=zone.progress;entry.section=zone.section;entry.startU=zone.paddleU;}
 if(worldZ!==undefined){entry.worldZ=worldZ;entry.initialWorldZ=worldZ;}
 m.takeoff=entry;m.u=zone?.paddleU??.259;m.speed=.8;m.heading=m.course=-.28;
 m.velocityAlong=.8*Math.cos(m.heading);m.velocityAcross=.8*Math.sin(m.heading);
}
/** Shared launch placement for Free Surf, heat entries and retries. The
 * Atlas dot is the intended takeoff, with paddling taking place upstream.
 * Time and rider position stay continuous through the eventual pop-up. */
export function startPaddleEntry(m:DynamicRide,entryClock:number,s:WaveSettings,zone?:SurfEntryZone){
 const time=Math.max(0,entryClock-PADDLE_ENTRY_LEAD_TIME);
 m.x=(zone?.x??m.x)-PADDLE_ENTRY_RUNUP;
 // The lineup is a place on the reef: measure it from the packet's
 // constant-speed travel, not from a heavy reef's faster-arriving swell.
 beginPaddleEntry(m,zone,waveLifecycle(time,s).travel+PADDLE_APPROACH_DISTANCE);
 return time;
}
/** Seaward drain (m/s, >=0) at a waiting board. Under a heavy reef's draw-down
 * the water in front of the rising face runs back out toward it, so a paddler
 * sitting there sinks and is pulled toward the wave; nothing moves on a flat
 * sea or at breaks that do not draw. Scaled by how hard the reef is sucking
 * and where the board sits on the drained forewater (shallow reef water runs
 * out just as hard, so the seabed cap on depth does not weaken it). */
export function reefDrain(x:number,worldZ:number,time:number,s:WaveSettings){
 const c=travellingWaveColumn(x,time,s),share=c.column.drawShare;
 if(!(share>0))return 0;
 const edge=sampleTravellingWaveAt(c,0)[2],trough=sampleTravellingWaveAt(c,1/7)[2];
 if(worldZ>edge)return 0;
 // Board on the lower face: still drawn up it, fading as the face lifts it clear.
 if(worldZ<=trough)return REEF_DRAIN_SPEED*share*(1-smooth(0,3,trough-worldZ));
 return REEF_DRAIN_SPEED*share*reefForewaterDraw((worldZ-trough)/(1.65+(1-1.65)*c.state.build),c.column.drawSlope);
}
/** Heavy drops (user, 6 Oct 2026). Pipeline: surfers don't make the drop
 * until they've learned it: the pop must come with the board in the `band` of
 * the face (shares of it from the lip down): too early, low on it, and the
 * wave jacks up under the board and pitches it; too late, up at the lip, and
 * the lip takes it. Either way part way down the pop-up. Waimea: the steepest
 * takeoff in the world, the same band a little wider, and once the face is
 * under the board its water draws the board back up it (`suck`, m/s, scaled
 * by board: a gun or a longboard paddles through it); a board drawn up near
 * the lip goes over the falls with it. */
export const HEAVY_TAKEOFF:Partial<Record<BreakId,{band:readonly [number,number];suck:number;early:string;late:string;overFalls:string}>>={
 pipeline:{band:[.22,.62],suck:0,early:'Pitched on the drop — too early: Pipeline jacked up under you. Wait for the face to stand up, then pop',late:'Pitched on the drop — too late: the lip took you. Pop before you reach the top of the face',overFalls:''},
 waimea:{band:[.15,.7],suck:2.6,early:'Too early on the Waimea drop — it jacked up under you',late:'Too late on the Waimea drop — the lip took you',overFalls:'Sucked back up the face and over the falls — paddle harder and pop sooner, or ride a gun'},
};
/** A heavy drop's timing, read out while the wave is catchable: still low on
 * the face (wait), in the band (pop now), past it (too late). The plain "catch
 * the peak" prompt asked for the pop too early here (the player, Oct 2026: the
 * wave seemed to reset whenever they stood up). */
export function heavyTakeoffCue(share:number,band:readonly [number,number]){
 return share>band[1]?'Wait · let the face stand up under you':share<band[0]?'Too late to pop · the lip is coming':'POP NOW · Cross / Shift';
}
/** Dev review (?autoPop=1): pop at the first chance, or on a heavy drop
 * (HEAVY_TAKEOFF) once the board is mid-face, as a skilled player times it. */
export function autoPopNow(m:DynamicRide,time:number,s:WaveSettings){
 const heavy=s.profile?HEAVY_TAKEOFF[s.profile.id]:undefined,e=m.takeoff;if(!heavy)return true;
 if(!e||e.worldZ===undefined)return false;
 const local=paddleLocalWaveState(m.x,e.worldZ,time,s);
 return local.wavePresent&&takeoffFaceShare(e.worldZ,local)<=(heavy.band[0]+heavy.band[1])/2;
}
/** Where a board sits on the face it is catching: 0 at the lip, 1 at its foot (1 before it is on the face). */
export function takeoffFaceShare(worldZ:number,local:{wavePresent:boolean;faceMinZ:number;faceMaxZ:number}){
 return local.wavePresent?clamp((worldZ-local.faceMinZ)/Math.max(1e-6,local.faceMaxZ-local.faceMinZ),0,1):1;
}
/** How much of a heavy wave's suck reaches each board (length and paddle power). */
export const SUCK_BY_BOARD:Record<BoardId,number>={shortboard:1,fish:1.3,stepup:.65,gun:.35,longboard:.2};
/** Share of the face from the crest at which a sucked-up board goes over the falls. */
export const OVER_THE_FALLS_SHARE=.12;
/** Seconds into the pop-up a doomed heavy drop is taken by the lip. */
export const PITCHED_AT=.6;
export function takeoffWindow(s:WaveSettings){
 const deep=s.profile?.id==='teahupoo'||s.profile?.id==='desert-point';
 // Teahupoo/Desert Point: stand up close to the throwing lip, not 38 m out on the shoulder.
 if(tubeTakeoff(s))return {early:takeoffApexGap(s)+8,late:takeoffApexGap(s),sweet:takeoffApexGap(s)+3,minSpeed:1.25};
 return {early:deep?27:46,late:takeoffApexGap(s),sweet:takeoffApexGap(s)+5,minSpeed:1.25};
}
export interface PaddleEntryInput {effort:number;rail:number;pop:boolean;/** +1 moves shoreward; -1 moves back offshore. */depth?:number;crossShore?:number}

export interface PaddleLocalWaveState {
 localDistance:number;
 collapse:number;
 breaking:boolean;
 boardContact:boolean;
 /** True while the actual incoming front-face root is at the board. */
 frontFace:boolean;
 /** True only for an exact root on the breaking face/crest/lip band. */
 breakingWater:boolean;
 /** True while any exact root of the rendered packet still crosses the board. */
 wavePresent:boolean;
 /** True while the board is on the physical incoming face window. */
 catchable:boolean;
 /** True after the face extent has reached the board and no rendered water root
  * remains. This is a physical pass, independent of along-break closure. */
 passed:boolean;
 faceMinZ:number;
 faceMaxZ:number;
 crestZ:number;
 contactU?:number;
 surfaceBranch:'front-face'|'breaking-water'|'roof-fold'|'backside'|'none';
}

/** Read the local selected-section state from the rendered wave and the
 * rider's actual world-Z. `waveLifecycle().breaking` is intentionally not
 * used here: it describes the incoming packet globally, while this query
 * waits for the local cross-section to begin closing at the chosen X. */
export function paddleLocalWaveState(x:number,worldZ:number,time:number,s:WaveSettings):PaddleLocalWaveState{
 const state=waveLifecycle(time,s),local=localWaveSettings(s,x),barrel=barrelDimensions(local);
 const localDistance=breakDistance(x,state.peelTime,s);
 // Mirror the visible closure envelope in sampleWave. Local along-break
 // closure alone is not enough: before the packet is actually formed the
 // selected section must remain an unbroken face.
 const formation=smooth(.96,1,state.breaking);
 const collapse=smooth(barrel.closure,barrel.closure+barrel.closureLength,localDistance)*formation;
 const breaking=collapse>=PADDLE_LOCAL_BREAKING_BLEND;
 // The old broad query accepted the flat forewater root first and then the
 // backside root after the face had passed. Keep gameplay on the same rendered
 // surface, but bound each decision to its physical u band.
 const front=renderedSurfaceContact(x,worldZ,time,s,PADDLE_FRONT_FACE_MIN_U,PADDLE_FRONT_FACE_MAX_U);
 const breakingContact=renderedSurfaceContact(x,worldZ,time,s,PADDLE_BREAKING_CONTACT_MIN_U,PADDLE_BREAKING_CONTACT_MAX_U);
 const full=renderedSurfaceContact(x,worldZ,time,s,PADDLE_FRONT_FACE_MIN_U,PADDLE_BACK_MAX_U);
 const exact=(contact:ReturnType<typeof renderedSurfaceContact>)=>!!contact&&contact.distance<=PADDLE_CONTACT_ROOT_TOLERANCE;
 const frontFace=exact(front),exactBreaking=exact(breakingContact),exactFull=exact(full);
 const breakingWater=breaking&&exactBreaking&&exactFull&&full!.u<=PADDLE_BREAKING_CONTACT_MAX_U;
 const boardContact=frontFace||breakingWater;
 const face=renderedSurfaceBandExtent(x,time,s,PADDLE_FRONT_FACE_MIN_U,PADDLE_FRONT_FACE_MAX_U);
 const crestZ=sampleCrestZ(x,time,s);
 // A board can be just outside a tessellated join for one frame. The same
 // tolerance used by the contact query makes the reached/pass boundary stable
 // at 30, 60 and 120 Hz without inventing a catch surface.
 const faceReached=worldZ<=face.maxZ+PADDLE_CONTACT_ROOT_TOLERANCE;
 const passed=faceReached&&!exactFull;
 const contactU=exactFull?full!.u:undefined;
 const surfaceBranch=frontFace?'front-face':breakingWater?'breaking-water':exactFull?(full!.u<5/7?'roof-fold':'backside'):'none';
 return {localDistance,collapse,breaking,boardContact,frontFace,breakingWater,wavePresent:exactFull,catchable:frontFace,passed,faceMinZ:face.minZ,faceMaxZ:face.maxZ,crestZ,contactU,surfaceBranch};
}

function sampleCrestZ(x:number,time:number,s:WaveSettings){
 // The crest join is the boundary between the incoming face and folded roof;
 // expose it explicitly so the pass window stays tied to rendered geometry.
 return renderedSurfaceBandExtent(x,time,s,2/7,2/7).centerZ;
}

/** First playable catch model, constrained to the existing moving face. The
 * real advancing peel sets timing; no frozen wave or reset at feet plant.
 * Paddle speed and chosen angle carry into the drop. Coefficients are tuning. */
export function stepPaddleEntry(m:DynamicRide,dt:number,time:number,s:WaveSettings,input:PaddleEntryInput){
 const e=m.takeoff;if(!e||e.phase==='riding'||e.phase==='missed'||dt<=0)return;
 const state=waveLifecycle(time,s),nextState=waveLifecycle(time+dt,s);
 if(e.worldZ===undefined){e.worldZ=state.travel+PADDLE_APPROACH_DISTANCE;e.initialWorldZ=e.worldZ;}
 const w=takeoffWindow(s),lip=peelPosition(state.peelTime,s);
 const lipNext=peelPosition(nextState.peelTime,s);
 const peelSpeed=Math.max(1,(lipNext-lip)/dt);
 e.elapsed+=dt;e.gap=m.x-lip;
 e.wasPop=input.pop;
 e.popBuffer=input.pop?TAKEOFF_BUFFER_SECONDS:Math.max(0,e.popBuffer-dt);
 if(!input.pop&&(input.crossShore??input.depth??0)<-.2)e.popBuffer=0;
 const waveBefore=e.popBuffer>0?paddleLocalWaveState(m.x,e.worldZ,time,s):undefined;
 const rail=clamp(input.rail,-1,1);
 m.heading=clamp(m.heading+rail*.7*dt,-1.2,.4);m.course=m.heading;
 if(e.phase==='paddling'){
  const effort=clamp(input.effort,0,1);
  // A plain paddle stroke advances toward the packet a little; an explicit
  // cross-shore value (keyboard/gamepad) can retreat before the wave arrives.
  // Keep the old depth field as a test/API alias for callers outside main.
  const crossShore=clamp(input.crossShore??input.depth??effort*.42,-1,1);
  // Stroke power responds quickly enough to be felt, while the board's actual
  // world movement remains a separate, inspectable velocity. S/Down can move
  // the board back out and animate a stroke without building shoreward catch
  // speed because only positive effort charges this scalar.
  // Speed's pips (rider-upgrades.ts) put more into each stroke and a little more top paddle speed.
  const power=paddlePower();e.speed=clamp(e.speed+(effort*5.2*power-.52*e.speed)*dt,.3,6.8*power);
  e.strokeTime+=Math.max(effort,Math.abs(crossShore)*.35)*dt*(.65+e.speed*.13);
  m.speed=e.speed;
  const movementResponse=1.7+.30*Math.min(6.8,e.speed);
  e.shoreSpeed=crossShore*movementResponse;
  e.alongSpeed=effort*e.speed*.38*Math.max(.25,Math.cos(m.heading));
  // Keep the board nose aligned with the resultant paddle travel. This is a
  // heading response, not an auto-steer: rail input still biases the line,
  // while the travel vector prevents a stronger cross-shore stroke from
  // rendering as a sideways strafe.
  const travelHeading=Math.atan2(-e.shoreSpeed,Math.max(.15,e.alongSpeed));
  m.heading=clamp(m.heading+(travelHeading-m.heading)*(1-Math.exp(-dt*4)),-1.2,.4);m.course=m.heading;
  // No-input waiting is stationary in world space, except where a heavy reef
  // drains the water back out toward the rising face. Only a real stroke moves
  // along the selected section; cross-shore steering moves the rider through
  // the water before any face-relative u coordinate exists.
  m.x+=e.alongSpeed*dt;
  e.drain=reefDrain(m.x,e.worldZ,time,s);
  // A heavy wave's face draws the board back up it (HEAVY_TAKEOFF).
  const heavy=s.profile?HEAVY_TAKEOFF[s.profile.id]:undefined,faceUnder=heavy?.suck?paddleLocalWaveState(m.x,e.worldZ,time,s):undefined;
  e.suck=heavy&&faceUnder?.wavePresent&&nextState.breaking>.8?heavy.suck*SUCK_BY_BOARD[s.equipment??'shortboard']:0;
  e.worldZ+=(e.shoreSpeed-e.drain-e.suck)*dt;
  e.waveDistance=e.worldZ-nextState.z;
  const localWave=paddleLocalWaveState(m.x,e.worldZ,time+dt,s);
  // A paddle stroke can move the board across a narrow face edge during this
  // same tick. Preserve a contact that was physically present at the start of
  // the tick so a pop pressed in that window cannot be lost to integration
  // order or frame rate.
  const wavePresent=localWave.wavePresent||!!waveBefore?.wavePresent;
  const reach=clamp(s.waveSpeed/3.6*1.4,4.5,12);
  const approaching=!localWave.passed&&e.worldZ>=localWave.faceMaxZ-PADDLE_CONTACT_ROOT_TOLERANCE
   &&e.worldZ-localWave.faceMaxZ<=reach&&nextState.breaking>.8&&!localWave.breaking;
  const catchable=localWave.catchable||!!waveBefore?.catchable||approaching;
  const breakingWater=localWave.breakingWater||!!waveBefore?.breakingWater;
  e.arrived=e.arrived||wavePresent;
  e.faceSeen=e.faceSeen||wavePresent;
  e.surfaceLostTime=wavePresent?0:e.faceSeen?e.surfaceLostTime+dt:0;
  const shorewardTravel=e.initialWorldZ===undefined?0:e.worldZ-e.initialWorldZ;
  // (A late pop is his to make right up beside the pitching lip: only the lip landing on the board, TAKEOFF_LIP_LANDS.)
  const underLip=e.popBuffer>0&&catchable&&takeoffLipLands(m.x,time+dt,s);
  const insideAtBreak=underLip||e.faceSeen&&breakingWater&&shorewardTravel>PADDLE_INSIDE_TRAVEL;
  // Keep u at the chosen offshore drop while the world-space packet closes;
  // local closure and the actual board world-Z decide when the rider can be
  // caught inside. A global packet arrival alone is never a wipeout.
  m.u=e.startU;
  if(insideAtBreak){e.phase='missed';e.wipedOut=true;e.message=underLip?'Caught inside — the lip landed on you before you got up':'Caught inside — start farther out';m.reason=e.message;}
  // Drawn up near the lip before the pop (the suck winning over the paddling):
  // over the falls with it. A board out-paddling the suck lets the wave pass;
  // a pop going this very tick wins.
  const popping=e.popBuffer>0&&catchable&&e.speed>=w.minSpeed;
  if(e.phase!=='missed'&&!popping&&heavy?.suck&&e.suck>0&&e.shoreSpeed-e.drain-e.suck<0&&localWave.wavePresent&&e.worldZ<localWave.faceMinZ+(localWave.faceMaxZ-localWave.faceMinZ)*OVER_THE_FALLS_SHARE){
   e.phase='missed';e.wipedOut=true;e.message=heavy.overFalls;m.reason=e.message;
  }
  if(e.phase!=='missed'){
   if(e.elapsed>=e.noticeUntil){
    e.message=e.popBuffer>0&&!catchable?'Catch ready · keep paddling — the wave will lift you':shorewardTravel>=PADDLE_INSIDE_WARNING&&!e.faceSeen?'Too deep — press S / hold Down to paddle back out':breakingWater?'Wave is breaking · pop up now or retreat':catchable?heavy?heavyTakeoffCue(takeoffFaceShare(e.worldZ,localWave),heavy.band):'Catch the peak · press or hold Cross / Shift':!e.faceSeen?'Wave approaching · hold your line':e.speed<w.minSpeed?'Paddle harder · match the wave':localWave.passed?'Wave passed — paddle earlier and pop up before the lip':'Off the takeoff face · paddle to reposition';
   }
   if(e.popBuffer>0){
    if(e.speed<w.minSpeed){e.message='Not enough paddle speed · keep paddling';e.noticeUntil=e.elapsed+1;}
    else if(!catchable){
     e.message=!e.faceSeen?'Catch ready · keep paddling — hold Cross / Shift':'Face has moved past · retry the wave';e.noticeUntil=e.elapsed+1;
    }else{
     e.phase='popup';e.popupTime=0;e.entryGap=e.gap;e.entryHeading=m.heading;e.startU=TAKEOFF_CREST_U;m.u=TAKEOFF_CREST_U;e.popBuffer=0;
     // A chosen section should be legible in the handover: a shallow/early
     // pop remains catchable, but gives up enough timing quality to carry a
     // visibly different line into the real solver.
     // (Later than the sweet spot, up to the apex, is a chosen late drop: LATE_TAKEOFF_TIMING.)
     const timing=e.gap<w.sweet?1-(1-LATE_TAKEOFF_TIMING)*clamp((w.sweet-e.gap)/w.sweet,0,1):clamp(1-(e.gap-w.sweet)/14,0,1);
     const angle=clamp(1-Math.abs(m.heading+.24)/1.1,0,1);
     e.quality=timing*.78+angle*.22;
     // A heavy drop popped off the band of the face: taken part way down.
     const heavyPop=s.profile?HEAVY_TAKEOFF[s.profile.id]:undefined,share=takeoffFaceShare(e.worldZ,localWave);
     e.doomed=heavyPop?share<heavyPop.band[0]?heavyPop.late:share>heavyPop.band[1]?heavyPop.early:undefined:undefined;
     e.message='WAVE CAUGHT · ride the lift!';
    }
   }
  }
  if(e.phase==='paddling'&&e.faceSeen&&localWave.passed&&e.surfaceLostTime>=PADDLE_PASS_GRACE){
   e.phase='missed';e.message='Wave passed — paddle earlier and pop up before the lip';m.reason=e.message;
  }
 }else{
  e.popupTime=Math.min(TAKEOFF_DURATION,e.popupTime+dt);
  const drop=takeoffDrop(e.popupTime),rush=takeoffRush(e.popupTime);
  // Keep the pop-up moving downhill on the open face. The body animation
  // plants its feet while momentum carries the board beside the moving apex.
  const target=Math.max(8,Math.min(20,peelSpeed+e.speed*.55));
  // Speed keeps building down the face (it used to fade with the rush and stall mid-face).
  const launchSpeed=target*(.92+.08*drop)+3.5*smooth(.25,1.2,e.popupTime);
  m.speed+=(launchSpeed-m.speed)*(1-Math.exp(-dt/.14));
  const exitHeading=clamp(e.entryHeading*.45,-.55,.18);
  // Nose down the face and kept there (photo: the lean straight down the face);
  // it no longer flattens back along the shoulder half way down.
  const noseDown=smooth(.35,.85,e.popupTime);
  // Tube breaks drop steeper (the late, straight-down Teahupoo drop) so the pop-up
  // doesn't run away from the curl along the line.
  // Teahupoo is dropped straight down under the pitching lip.
  const nose=tubeTakeoff(s)?-1.25:s.profile?.id==='teahupoo'||s.profile?.id==='desert-point'?-.78:-.62;
  m.heading=m.course=exitHeading+(nose-exitHeading)*noseDown+rail*.55*rush;
  // A late drop, in the pocket nearer the curl than takeoffApexGap, is carried down the line with it (the wave's push),
  // built up over the pop as the drop's own speed is: the curl doesn't gain on the slot he chose. (Not Teahupoʻo's,
  // dropped straight down under the lip it waits for.)
  const along=m.speed*Math.cos(m.heading);
  m.x+=(e.gap<takeoffApexGap(s)&&!tubeTakeoff(s)?Math.max(along,peelSpeed*smooth(0,.8,e.popupTime)):along)*dt;
  const targetU=.193+(1-e.quality)*.018;
  // Accelerating descent: gravity takes over, no easing to a stop mid-face.
  const fall=Math.pow(Math.max(0,Math.min(1,(e.popupTime-.12)/(TAKEOFF_DURATION-.12))),1.6);
  m.u=TAKEOFF_CREST_U+(targetU-TAKEOFF_CREST_U)*fall;
  m.compression=.28+.18*rush;
  e.message=e.popupTime<.48?'WAVE CAUGHT · angle along the shoulder':drop<.85?'DROP IN! · stay beside the curling lip':'CARRY THAT SPEED · lean into the turn';
  // Never snap a bad line back to safety, but a late drop is no bad line: only the lip landing on the board
  // (TAKEOFF_LIP_LANDS) ends the pop-up.
  if(takeoffLipLands(m.x,time+dt,s)){
   e.phase='missed';e.message='Caught inside — the lip landed on your board';m.reason=e.message;
  }else if(e.doomed&&e.popupTime>=PITCHED_AT){e.phase='missed';e.wipedOut=true;e.message=e.doomed;m.reason=e.message;}
  // Carry a dense rail wake through the drop using the existing water-bound
  // foam/spray system; it decays naturally after the entry.
  const last=m.path.at(-1);
  if(e.popupTime>=.48&&(!last||m.age-last.age>=.06)){
   m.path.push({x:m.x,u:m.u,age:m.age,bank:0,speed:m.speed,drive:rush,spray:.65*rush});
   if(m.path.length>128)m.path.shift();
  }
  if(e.phase==='popup'&&e.popupTime>=TAKEOFF_DURATION){
   e.phase='riding';e.plantedAge=m.age+dt;
   e.blockAir=true;
   // Hand over on the same line and speed: the physics carries the drop on.
   if(s.profile?.id==='teahupoo'||s.profile?.id==='desert-point')m.barrelLine.u=m.u;
  }
 }
 m.velocityAlong=m.speed*Math.cos(m.heading);m.velocityAcross=m.speed*Math.sin(m.heading);
 m.age+=dt;m.distance+=m.speed*dt;
 e.gap=m.x-lipNext;
}
