import {barrelDimensions,breakDistance,localWaveSettings,peelPosition,sampleTravellingWave,sampleTravellingWaveAt,smooth,travellingWaveColumn,waveLifecycle,GIANT_LIP_LEAD,type WaveSettings} from './wave';
import {REEF_DRAIN_SPEED,reefForewaterDraw} from './reef-draw';
import type {DynamicRide} from './surf-dynamics';
import type {EntryZoneId,SurfEntryZone} from './surf-entry-zones';
import type {BreakId} from './break-profile';
import type {BoardId} from './surf-quiver';
import {paddlePower} from './rider-upgrades';
import {renderedSurfaceBandExtent,renderedSurfaceContact} from './surf-water-contact';
import {faceContact} from './surf-contact';
import {APRON_NEUTRAL_FLOOR_U} from './surf-dynamics';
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
/** How much sooner (s) on the wave's clock a takeoff well behind the peak is laid out (startPaddleEntry): 2-4 s keeps
 * both a timely and the latest pop clear of the breaking peak at Angourie; at 6 the swell passed before it could be
 * caught. */
export const DEEP_TAKEOFF_LEAD=3;
/** The breaks whose takeoff behind the peak is laid out that much sooner (Angourie's): at Pipeline, 40 m deeper, the
 * face still meets the paddler after the reef's draw-down has pulled them out to it, as it should. */
const DEEP_TAKEOFF_BREAKS:ReadonlySet<BreakId>=new Set(['angourie']);
export const takeoffSpotShift=(s:WaveSettings)=>tubeTakeoff(s)?-16.5:!s.secret&&s.profile?TAKEOFF_SPOT_SHIFT[s.profile.id]??0:0;
/** A break's take-off spot up the line of its peak zone (m): Waimea's 4 m, so the pop lands before the ride's start; Nias's 6 m, up into its big fat paddle-in (break-pacing.ts),
 * whose wide face picks the paddler up sooner (it was 3 m for the old fast heavy ledge); G-Land's 3 m too, its freight train 1.5x since it went expert-only; Angourie's
 * 50 m, the paddle-in dropped behind the peak (the user, Oct 23: "taking off behind the peak - so 50m deeper than
 * current takeoff"; "dont change anything but just move the drop location for the users paddle in"); Pipeline's 40 m,
 * up into the peak (the user, Oct 26: "takeoff position at pipe is way too wide -push our guy 40m deeper"). */
export const TAKEOFF_SPOT_SHIFT:Readonly<Partial<Record<BreakId,number>>>={waimea:-4,nias:-6,'g-land':-3,angourie:-50,pipeline:-40};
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
/** Paddling is steered freely (the user, Oct 25 2026: "freely choose direction to paddle when about to catch a
 * wave"): left/right turns the board's nose all the way round at this rate (rad/s), each stroke drives the board
 * where the nose points, and nothing pulls it back onto a preset line. */
export const PADDLE_TURN_RATE=1.6;
/** The nose a paddle-in starts with, ~45 deg toward the beach down the line: the line the old fixed paddle settled
 * on, so an unsteered paddle still meets the face where and when it did. */
export const PADDLE_START_HEADING=-.76;
/** Share of the board's speed through the water (stepPaddleEntry's movementResponse) a full stroke drives along the nose. */
export const PADDLE_STROKE_GLIDE=.66;
/** The wave only picks up a board pointed toward the beach: at least this sine of the angle from along the wave.
 * Along the face or out to sea it lifts under the board and passes. */
export const PADDLE_CATCH_SHOREWARD=.2;
export const paddleFacesBeach=(heading:number)=>-Math.sin(heading)>=PADDLE_CATCH_SHOREWARD;
const wrapAngle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** The pop-up's speed along the line: from the paddle's (popAlong) to the drop's `along` by the share `built`. */
const alongFrom=(e:PaddleEntry,along:number,built:number)=>(e.popAlong??along)+(along-(e.popAlong??along))*built;
/** Popping before the wave can lift the board (the user, Oct 26 2026: "the game gives you a warning on the screen and an
 * audio event ... saying Too early! Not Yet!"): called, and a tap dropped rather than held over to stand the rider up
 * later under a throwing lip (the "Caught inside" it used to end in). A held press still commits once the wave is there. */
export const TOO_EARLY_MESSAGE='TOO EARLY · not yet — wait for the wave to lift you';
/** Early takeoffs (the user, Oct 26: "allow surfers to take off earlier as the wave begins to suck up around them"):
 * the forewater drawn up into the face within this far (m) of its foot can be stood up on, whatever the peak is doing.
 * Not at the heavy drops (HEAVY_TAKEOFF) or Teahupoʻo's tube takeoff, which have their own timing. */
export const PADDLE_EARLY_REACH=3;
/** A pop with the board lower on the face than this share (0 lip, 1 foot), or still in front of it, is an early takeoff:
 * the rider stands where the board is, realises there's no drop yet and pumps the board along the rising face for
 * speed, instead of being put up at the crest to free-fall down it. */
export const EARLY_TAKEOFF_SHARE=.6;
/** The pumps of an early takeoff, once up, and the share of a full drop's speed they build to (at least
 * EARLY_TAKEOFF_PUMP_GAIN m/s more than the face first carried the rider). */
export const EARLY_TAKEOFF_PUMPS=3,EARLY_TAKEOFF_SPEED=.85,EARLY_TAKEOFF_PUMP_GAIN=3;
/** The face picking an early riser up carries them along the line this much (m/s) faster than the curl comes, so
 * standing early is never by itself overtaken by the lip (in play at Angourie, popped 21 m ahead of the curl, a
 * stand at paddling speed was caught inside within 1.3 s). */
export const EARLY_TAKEOFF_CARRY=1.5;
const earlyTakeoffAllowed=(s:WaveSettings)=>!tubeTakeoff(s)&&!(s.profile&&HEAVY_TAKEOFF[s.profile.id]);
export const TAKEOFF_PLANT_SECONDS=.85;
/** The pop-up keeps the nose where it was paddled, straight at the beach or angled (the user, Nov 9 2026: "every single
 * takeoff i try to take off deep and pointed directly at the beach like good surfers do IRL but the game always
 * rearranges me and points me down the line towards the shoulder ... Let the user takeoff any angle they choose"): no
 * preset drop or trim line, early or not. Left/right turns it from there at up to POPUP_TURN_RATE (rad/s), coming in
 * over POPUP_STEER (s into the pop-up) as his feet come under him, and where it's turned to stays. */
export const POPUP_TURN_RATE=1.2,POPUP_STEER=[.3,TAKEOFF_PLANT_SECONDS] as const;
export const popupHeading=(heading:number,rail:number,time:number,dt:number)=>wrapAngle(heading+rail*POPUP_TURN_RATE*smooth(POPUP_STEER[0],POPUP_STEER[1],time)*dt);
/** The pop-up, s from the press to riding (the user, Nov 14 2026: "the popup doesnt take that long iRL its a very fast
 * process irl and it should be the same in the game"; it was 1.95 s, the rest of the drop held off till it ended): up
 * on his feet by .46 s (surf-popup-pose.ts, timed off a Backdoor late drop at full speed), hands off the rails and
 * riding by TAKEOFF_DURATION, mid-face, the rest of the drop his own. An early takeoff (EARLY_TAKEOFF_SHARE) gets up
 * as fast, then pumps the board on for speed (from TAKEOFF_PLANT_SECONDS) till EARLY_TAKEOFF_DURATION. */
export const TAKEOFF_DURATION=.8,EARLY_TAKEOFF_DURATION=1.95;
export const popupLength=(e:Pick<PaddleEntry,'early'>)=>e.early?EARLY_TAKEOFF_DURATION:TAKEOFF_DURATION;
/** Seconds into the takeoff, carried on from the pop-up's clock into the ride (the drop's poses, surf-takeoff-pose.ts). */
export const takeoffClock=(e:Pick<PaddleEntry,'phase'|'popupTime'|'plantedAge'|'early'>,age:number)=>e.phase==='popup'?e.popupTime:popupLength(e)+Math.max(0,age-e.plantedAge);
export const takeoffDrop=(time:number)=>smooth(.12,TAKEOFF_DURATION,time);
export const takeoffRush=(time:number)=>Math.sin(Math.PI*takeoffDrop(time));
/** The pop-up's handover (s) from the paddle's spot on the water to the moving face (surfer-lab). */
export const POPUP_HANDOVER=.48;
/** How much of the board's support is the riding planing contact (surfer-lab): none paddling, all of it from the end of
 * the pop-up's handover on, so the board planes in the water through the drop and into the ride, never lifted clear. */
export const popupPlaningShare=(entry:Pick<PaddleEntry,'phase'|'popupTime'>|undefined)=>entry?.phase==='popup'?smooth(0,POPUP_HANDOVER,entry.popupTime):0;
/** The paddler is anchored where he paddles, and the face sweeping in under him draws him up it; the pop-up carries
 * on from where he is and how he's moving (the user, Nov 4 2026: "anchor the paddlers location so that he gradually is
 * sucked up the face like IRL"; the pop used to put him up at a set spot by the crest and throw him along the line at
 * the drop's speed at once, "like a magnet pulling them"). Popping, he carries on up the face at the rate it was drawing
 * him up (the face jacking under him as he gets to his feet), easing off over POPUP_CLIMB_SECONDS and never past
 * TAKEOFF_CREST_U; the board tips over into the drop from POPUP_DROP_START s in, as his feet land (surf-popup-pose.ts). */
export const POPUP_CLIMB_SECONDS=.45,POPUP_DROP_START=.3;
/** Got up low on the face, he still drops at least this far down it (u) by the end of the pop-up. */
export const POPUP_MIN_DROP=.045;
/** A pop pressed low on the face stands him up at once, and the face draws him up it as he gets to his feet as far as his
 * last strokes used to take him before he was let up, plus the pop-up's own climb from there (the user, Nov 10 2026:
 * "there seems to be a delay in the process now from paddling to standing up"; Nov 4: "putting all his effort in right
 * to the last second"): to POPUP_DRAW_U at the rate it was drawing him, or as far as that rate gets in
 * POPUP_DRAW_SECONDS, then the pop-up's own climb from there: all of it while his hands push him up and his feet come
 * under him (POPUP_DRAW_RISE s), so the drop starts and ends as high on the face as it did, and is as long. Not an early takeoff, a heavy pop off the late part of its band, Teahupoʻo's tube takeoff (its slab stands up
 * under him rather than sweeping past), under breaking water, nor with the curl on him within POPUP_DRAW_LIP_LOOK s. */
export const POPUP_DRAW_U=.22,POPUP_DRAW_SECONDS=1.2,POPUP_DRAW_RISE=.3,POPUP_DRAW_LIP_LOOK=.6,POPUP_DRAW_BAND=.04;
/** The pop-up's climb rate (u/s, popupFaceU over POPUP_DRAW_RISE) for a pop at `startU` the face draws up at `climb`
 * (POPUP_DRAW_U). */
export function popupDrawClimb(startU:number,climb:number){
 const rate=Math.max(0,climb);if(!(rate>1e-6))return rate;
 const release=Math.min(TAKEOFF_CREST_U,startU+rate*clamp((POPUP_DRAW_U-startU)/rate,0,POPUP_DRAW_SECONDS));
 const top=release+rate*Math.min(POPUP_CLIMB_SECONDS,Math.max(0,TAKEOFF_CREST_U-release)/rate);
 return Math.max(rate,(top-startU)/POPUP_DRAW_RISE);
}
function popupDrawn(e:PaddleEntry,local:PaddleLocalWaveState,heavy:{band:readonly [number,number]}|undefined,earlyAllowed:boolean,breaking:boolean,tube:boolean,lipNear:boolean){
 if(tube||breaking||lipNear||e.worldZ===undefined)return false;
 const share=takeoffFaceShare(e.worldZ,local);
 if(earlyAllowed&&share>EARLY_TAKEOFF_SHARE)return false;
 if(heavy)return share<=heavy.band[1]&&share>heavy.band[0]+POPUP_DRAW_BAND;
 return !local.wavePresent||(e.faceU??local.contactU??0)<POPUP_DRAW_U;
}
/** The pop-up's speed along the line builds from the paddle's own across this span of it (s), as the board tips into
 * the drop and his feet land: never a jump onto the line. Much slower and the curl overtakes a Waimea takeoff popped
 * some 24 m ahead of it, 7 m clear of the lip's throw (built over 1.6 s it was caught inside; over .8 s it gives up some
 * 3.5 m of that, the old jump 1); an early takeoff's carry along the face (EARLY_TAKEOFF_CARRY) builds quicker still. */
export const POPUP_ALONG_BUILD=[0,.8] as const,EARLY_ALONG_BUILD=[0,.55] as const;
/** How far along the wave (u) from where the board was on the face its spot there is looked for: near the top of a
 * steep face, the water at the board's spot is both the face it's lying on and the lip leaning out over it, and the
 * highest of the two (renderedSurfaceContact's choice) put a board climbing the face up on the lip, to drop back half
 * a metre at the pop. */
export const PADDLE_U_TRACK=.04;
/** The water the board lies on at (x, z): on the front of the wave, the face it was on (`nearU`, its u last time:
 * PADDLE_U_TRACK); off it (the wave past, or not yet there), the highest water there, over u in [0, `hi`]. */
export function paddleBoardContact(x:number,z:number,time:number,s:WaveSettings,nearU?:number,hi=1){
 if(nearU!==undefined&&nearU<=PADDLE_FRONT_FACE_MAX_U){
  const near=renderedSurfaceContact(x,z,time,s,Math.max(0,nearU-PADDLE_U_TRACK),Math.min(PADDLE_FRONT_FACE_MAX_U,nearU+PADDLE_U_TRACK));
  if(near&&near.distance<=PADDLE_CONTACT_ROOT_TOLERANCE)return near;
 }
 return renderedSurfaceContact(x,z,time,s,0,hi);
}
/** Where on the wave (u) the pop-up has the board `time` s in: from `startU`, still drawn up at `climb` (u/s) easing to a
 * stop under TAKEOFF_CREST_U, then down toward `targetU` by the share `fall` of the drop made (and at least `minDrop`
 * below the highest he got). */
export function popupFaceU(startU:number,climb:number,time:number,targetU:number,fall:number,minDrop?:number,rise:number=POPUP_CLIMB_SECONDS){
 const room=Math.max(0,TAKEOFF_CREST_U-startU),rate=Math.max(0,climb);
 const lag=rate>1e-6?Math.min(rise,room/rate):0,top=startU+rate*lag;
 const up=startU+rate*lag*(lag>0?1-Math.exp(-time/lag):0),bottom=minDrop===undefined?targetU:Math.min(targetU,top-minDrop);
 return up+(bottom-up)*fall;
}
/** The pop-up's run down the face goes where the board points at the speed it's building, from the pop on, built up
 * as its speed along the line is (POPUP_ALONG_BUILD; an early takeoff's over POPUP_EARLY_COMMIT as it pumps): the user,
 * Nov 14 2026, "when the surfer stands up theres a pause of movement then a rush of downward momentum as the surfer
 * takes off". The drop used to be scripted on top of the face's draw: held up the face as he got up, eased down it,
 * then let go at the riding solver's full speed down the face at the hand-over. Now the face's draw (popupFaceU's
 * climb) is only added to the board's own run, which the ride carries on with unchanged. */
export const POPUP_EARLY_COMMIT=[TAKEOFF_PLANT_SECONDS,EARLY_TAKEOFF_DURATION] as const;
/** The board's run this tick on the face: `along` the line and `down` it (m/s, as the riding solver's velocityAlong
 * and velocityAcross), stepped onto x and u as the riding solver steps them (its face tangents, metres per u and
 * x/u Jacobian), plus the face's own `lift` (u), and held off the flats at APRON_NEUTRAL_FLOOR_U as a neutral ride is,
 * eased onto it over the last POPUP_FLOOR_EASE (u) rather than stopped dead there. */
export const POPUP_FLOOR_EASE=.025;
/** The face at (x, u): its tangents, x/u slant and metres per u, as the riding solver works them out. */
function faceStep(x:number,u:number,time:number,s:WaveSettings){
 const c=faceContact(x,u,time,s),d=1e-4,p=sampleTravellingWave(x,u+d,time,s),q=sampleTravellingWave(x,u-d,time,s);
 const tx=(p[0]-q[0])/(2*d);
 return {c,tx,scale:Math.max(1,tx*c.across.x+(p[1]-q[1])/(2*d)*c.across.y+(p[2]-q[2])/(2*d)*c.across.z)};
}
function popupRun(m:DynamicRide,along:number,down:number,lift:number,dt:number,time:number,s:WaveSettings){
 const {c,tx,scale:faceScale}=faceStep(m.x,m.u,time,s);
 const du=down/faceScale*(down<0?.2+.8*smooth(APRON_NEUTRAL_FLOOR_U,APRON_NEUTRAL_FLOOR_U+POPUP_FLOOR_EASE,m.u):1);
 m.x+=(c.along.x*along+c.across.x*down-tx*du)*dt;
 m.u=Math.max(APRON_NEUTRAL_FLOOR_U,m.u+du*dt+lift);
}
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
 /** Presses called TOO EARLY this paddle-in (TOO_EARLY_MESSAGE): the game calls and voices each new one. */tooEarly:number;
 /** Popped early (EARLY_TAKEOFF_SHARE): standing, then pumping; `pumps` counts the pump strokes made (fractional). */early?:boolean;pumps?:number;
 /** Where on the wave the board is (u, any part of it from the forewater to its back; undefined off it), and how fast
  * the face is drawing it up (u/s): the pop-up carries on from both (popupFaceU). */faceU?:number;climb?:number;
 /** At the pop: how fast it was drawing him up (u/s) and his paddle's speed along the line (m/s). */popClimb?:number;popAlong?:number;
 /** Drawn on up the face as he gets to his feet (POPUP_DRAW_U): over how long the pop-up's climb comes in (s). */popRise?:number;
}
/** A wave that simply passed the paddler: a calm retry, no wipeout to play out. */
export const calmTakeoffMiss=(e:PaddleEntry|undefined)=>!!e&&e.phase==='missed'&&!e.wipedOut;
export const createPaddleEntry=():PaddleEntry=>({phase:'paddling',popBuffer:0,entryHeading:0,elapsed:0,plantedAge:0,strokeTime:0,popupTime:0,speed:.8,gap:60,quality:0,noticeUntil:0,message:'Hold Up to paddle · steer left / right · hold Cross / Shift to catch the peak',wasPop:false,blockAir:true,entryGap:0,startU:.259,faceSeen:false,surfaceLostTime:0,waveDistance:Infinity,arrived:false,shoreSpeed:0,alongSpeed:0,drain:0,tooEarly:0});
export function beginPaddleEntry(m:DynamicRide,zone?:SurfEntryZone,worldZ?:number){
 const entry=createPaddleEntry();
 if(zone){entry.zoneId=zone.id;entry.zoneProgress=zone.progress;entry.section=zone.section;entry.startU=zone.paddleU;}
 if(worldZ!==undefined){entry.worldZ=worldZ;entry.initialWorldZ=worldZ;}
 m.takeoff=entry;m.u=zone?.paddleU??.259;m.speed=.8;m.heading=m.course=PADDLE_START_HEADING;
 m.velocityAlong=.8*Math.cos(m.heading);m.velocityAcross=.8*Math.sin(m.heading);
}
/** Shared launch placement for Free Surf, heat entries and retries. The
 * Atlas dot is the intended takeoff, with paddling taking place upstream.
 * Time and rider position stay continuous through the eventual pop-up. */
export function startPaddleEntry(m:DynamicRide,entryClock:number,s:WaveSettings,zone?:SurfEntryZone){
 const raw=entryClock-PADDLE_ENTRY_LEAD_TIME,time=Math.max(0,raw),deep=!!s.profile&&DEEP_TAKEOFF_BREAKS.has(s.profile.id)&&takeoffSpotShift(s)<-20;
 m.x=(zone?.x??m.x)-PADDLE_ENTRY_RUNUP;
 // The lineup is a place on the reef: measure it from the packet's
 // constant-speed travel, not from a heavy reef's faster-arriving swell.
 // (A takeoff well behind the peak (Angourie's, TAKEOFF_SPOT_SHIFT) is out where the wave stood DEEP_TAKEOFF_LEAD s
 // sooner: there the face reaches the paddler before the peak breaks, so even the latest pop is up and away; behind
 // the peak, once it breaks the lip has overtaken the spot.)
 beginPaddleEntry(m,zone,waveLifecycle(deep?Math.max(-DEEP_TAKEOFF_LEAD,raw):time,s).travel+PADDLE_APPROACH_DISTANCE);
 // (And the wave held back by what the clamp cut off, as the set's next wave is, main.ts startNextSetWave: clamped,
 // it was already breaking past the paddler as they arrived.)
 return deep?Math.min(time,raw):time;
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
export interface PaddleEntryInput {/** 0..1 stroke (Up): drives the board where its nose points. */effort:number;/** Turns the nose (PADDLE_TURN_RATE). */rail:number;pop:boolean;
 /** S / Down backs the board off tail-first, at the old retreat's scale (.85 for a full press). */back?:number;
 /** Legacy aliases of `back`: only a value below zero counts, as a retreat. */depth?:number;crossShore?:number}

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
 // (Popping up, the board's run this tick along the line and down the face (m/s): what the ride carries on with.)
 let run:number|undefined,down:number|undefined;
 if(e.worldZ===undefined){e.worldZ=state.travel+PADDLE_APPROACH_DISTANCE;e.initialWorldZ=e.worldZ;}
 const w=takeoffWindow(s),lip=peelPosition(state.peelTime,s);
 const lipNext=peelPosition(nextState.peelTime,s);
 const peelSpeed=Math.max(1,(lipNext-lip)/dt);
 e.elapsed+=dt;e.gap=m.x-lip;
 const pressed=input.pop&&!e.wasPop;e.wasPop=input.pop;
 e.popBuffer=input.pop?TAKEOFF_BUFFER_SECONDS:Math.max(0,e.popBuffer-dt);
 const back=clamp(input.back??-Math.min(0,input.crossShore??input.depth??0),0,1);
 if(!input.pop&&back>.2)e.popBuffer=0;
 const waveBefore=e.popBuffer>0?paddleLocalWaveState(m.x,e.worldZ,time,s):undefined;
 const rail=clamp(input.rail,-1,1);
 if(e.phase==='paddling'){
  const effort=clamp(input.effort,0,1);
  // The nose is the player's (PADDLE_TURN_RATE): any direction, never steered back onto a line.
  m.heading=m.course=wrapAngle(m.heading+rail*PADDLE_TURN_RATE*dt);
  // Stroke power responds quickly enough to be felt, while the board's actual
  // world movement remains a separate, inspectable velocity. S/Down can move
  // the board back out and animate a stroke without building catch speed
  // because only positive effort charges this scalar.
  // Speed's pips (rider-upgrades.ts) put more into each stroke and a little more top paddle speed.
  const power=paddlePower();e.speed=clamp(e.speed+(effort*5.2*power-.52*e.speed)*dt,.3,6.8*power);
  // (A one-armed stroke turns the board, so turning paddles too.)
  e.strokeTime+=Math.max(effort,back*.35,Math.abs(rail)*.35)*dt*(.65+e.speed*.13);
  m.speed=e.speed;
  const movementResponse=1.7+.30*Math.min(6.8,e.speed);
  // Strokes drive the board along its nose, backing off runs it tail-first: never a sideways strafe.
  const travel=(effort*PADDLE_STROKE_GLIDE-back)*movementResponse;
  e.alongSpeed=travel*Math.cos(m.heading);e.shoreSpeed=-travel*Math.sin(m.heading);
  // No-input waiting is stationary in world space, except where a heavy reef
  // drains the water back out toward the rising face. Only a real stroke moves
  // the board, along the selected section or across it, before any
  // face-relative u coordinate exists.
  m.x+=e.alongSpeed*dt;
  e.drain=reefDrain(m.x,e.worldZ,time,s);
  // A heavy wave's face draws the board back up it (HEAVY_TAKEOFF).
  const heavy=s.profile?HEAVY_TAKEOFF[s.profile.id]:undefined,faceUnder=heavy?.suck?paddleLocalWaveState(m.x,e.worldZ,time,s):undefined;
  e.suck=heavy&&faceUnder?.wavePresent&&nextState.breaking>.8?heavy.suck*SUCK_BY_BOARD[s.equipment??'shortboard']:0;
  e.worldZ+=(e.shoreSpeed-e.drain-e.suck)*dt;
  e.waveDistance=e.worldZ-nextState.z;
  const localWave=paddleLocalWaveState(m.x,e.worldZ,time+dt,s);
  // Where on the wave he is now, and how fast it's drawing him up (smoothed over the contact's root-finding).
  const onWave=e.faceSeen||localWave.wavePresent||e.waveDistance<PADDLE_EARLY_REACH+2?paddleBoardContact(m.x,e.worldZ,time+dt,s,e.faceU,PADDLE_BACK_MAX_U):undefined;
  const faceU=onWave&&onWave.distance<=PADDLE_CONTACT_ROOT_TOLERANCE?onWave.u:undefined;
  if(faceU!==undefined&&e.faceU!==undefined){const raw=(faceU-e.faceU)/dt;e.climb=(e.climb??raw)+(raw-(e.climb??raw))*(1-Math.exp(-dt/.08));}else e.climb=0;
  e.faceU=faceU;
  // A paddle stroke can move the board across a narrow face edge during this
  // same tick. Preserve a contact that was physically present at the start of
  // the tick so a pop pressed in that window cannot be lost to integration
  // order or frame rate.
  const wavePresent=localWave.wavePresent||!!waveBefore?.wavePresent;
  const reach=clamp(s.waveSpeed/3.6*1.4,4.5,12);
  const approaching=!localWave.passed&&e.worldZ>=localWave.faceMaxZ-PADDLE_CONTACT_ROOT_TOLERANCE
   &&e.worldZ-localWave.faceMaxZ<=reach&&nextState.breaking>.8&&!localWave.breaking;
  // The forewater being drawn up into the face (PADDLE_EARLY_REACH): an early takeoff, at any stage of the peak.
  const early=earlyTakeoffAllowed(s)&&!localWave.passed&&!localWave.breaking&&e.worldZ>=localWave.faceMaxZ-PADDLE_CONTACT_ROOT_TOLERANCE
   &&e.worldZ-localWave.faceMaxZ<=PADDLE_EARLY_REACH;
  const catchable=localWave.catchable||!!waveBefore?.catchable||approaching||early;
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
  const facingBeach=paddleFacesBeach(m.heading);
  const popping=e.popBuffer>0&&catchable&&e.speed>=w.minSpeed&&facingBeach;
  if(e.phase!=='missed'&&!popping&&heavy?.suck&&e.suck>0&&e.shoreSpeed-e.drain-e.suck<0&&localWave.wavePresent&&e.worldZ<localWave.faceMinZ+(localWave.faceMaxZ-localWave.faceMinZ)*OVER_THE_FALLS_SHARE){
   e.phase='missed';e.wipedOut=true;e.message=heavy.overFalls;m.reason=e.message;
  }
  if(e.phase!=='missed'){
   if(e.elapsed>=e.noticeUntil){
    e.message=e.popBuffer>0&&!catchable?'Catch ready · keep paddling — the wave will lift you':shorewardTravel>=PADDLE_INSIDE_WARNING&&!e.faceSeen?'Too deep — press S / hold Down to paddle back out':breakingWater?'Wave is breaking · pop up now or retreat':catchable?!facingBeach?'Turn toward the beach to catch it':heavy?heavyTakeoffCue(takeoffFaceShare(e.worldZ,localWave),heavy.band):'Catch the peak · press or hold Cross / Shift':!e.faceSeen?'Wave approaching · hold your line':e.speed<w.minSpeed?'Paddle harder · match the wave':localWave.passed?'Wave passed — paddle earlier and pop up before the lip':'Off the takeoff face · paddle to reposition';
   }
   if(e.popBuffer>0){
    if(!catchable&&!e.faceSeen){
     // Too early (TOO_EARLY_MESSAGE): each press called once, and a tap dropped; a held press waits for the wave.
     if(pressed){e.tooEarly++;e.popBuffer=0;}
     e.message=TOO_EARLY_MESSAGE;e.noticeUntil=e.elapsed+1;
    }
    else if(!facingBeach){e.message='Turn toward the beach to catch it';e.noticeUntil=e.elapsed+1;}
    else if(e.speed<w.minSpeed){e.message='Not enough paddle speed · keep paddling';e.noticeUntil=e.elapsed+1;}
    else if(!catchable){e.message='Face has moved past · retry the wave';e.noticeUntil=e.elapsed+1;}
    else{
     // Up on the press, wherever on the face he is (POPUP_DRAW_U). A press low on the face used to hold him paddling his
     // "last strokes" till the face drew him up: up to 1.2 s after the press at Pipeline, .3-.4 s mid-face at Angourie
     // and Desert Point. Now the face draws him up that far while he gets to his feet.
     e.phase='popup';e.popupTime=0;e.entryGap=e.gap;e.entryHeading=m.heading;e.popBuffer=0;
     // Up early (EARLY_TAKEOFF_SHARE): stood where the board is, on the forewater or low on the face, not put up at the crest.
     e.early=earlyTakeoffAllowed(s)&&takeoffFaceShare(e.worldZ,localWave)>EARLY_TAKEOFF_SHARE;e.pumps=e.early?0:undefined;
     // Stood up where the board is on the wave (POPUP_CLIMB_SECONDS), still rising with it at the rate it drew him up.
     const at=e.faceU!==undefined&&e.faceU<=PADDLE_FRONT_FACE_MAX_U?e.faceU:renderedSurfaceContact(m.x,e.worldZ,time+dt,s,0,PADDLE_FRONT_FACE_MAX_U)?.u;
     e.startU=e.early?clamp(at??PADDLE_FRONT_FACE_MIN_U,0,TAKEOFF_CREST_U):clamp(at??TAKEOFF_CREST_U,0,PADDLE_FRONT_FACE_MAX_U);m.u=e.startU;
     e.popClimb=clamp(e.climb??0,0,.4);e.popAlong=e.alongSpeed;
     // (Drawn on up the face as he gets up, as far as his last strokes took him: POPUP_DRAW_U.)
     if(popupDrawn(e,localWave,heavy,earlyTakeoffAllowed(s),breakingWater,tubeTakeoff(s),
      takeoffBehindLip(m.x+e.alongSpeed*POPUP_DRAW_LIP_LOOK,time+dt+POPUP_DRAW_LIP_LOOK,s,true))){e.popClimb=popupDrawClimb(e.startU,e.popClimb);e.popRise=POPUP_DRAW_RISE;}
     else e.popRise=undefined;
     // A chosen section should be legible in the handover: a shallow/early
     // pop remains catchable, but gives up enough timing quality to carry a
     // visibly different line into the real solver.
     // (Later than the sweet spot, up to the apex, is a chosen late drop: LATE_TAKEOFF_TIMING.)
     const timing=(e.gap<w.sweet?1-(1-LATE_TAKEOFF_TIMING)*clamp((w.sweet-e.gap)/w.sweet,0,1):clamp(1-(e.gap-w.sweet)/14,0,1))*(e.early?.8:1);
     // (Any line from a trim along the face (-.24) round to straight at the beach is a full-marks drop: a straight-in
     // one used to lose all of this. Flatter than the trim or turned on round past straight in, it falls off as before.)
     const off=m.heading>-.24?m.heading+.24:m.heading<-Math.PI/2?-Math.PI/2-m.heading:0;
     const angle=clamp(1-off/1.1,0,1);
     e.quality=timing*.78+angle*.22;
     // A heavy drop popped off the band of the face: taken part way down.
     const heavyPop=s.profile?HEAVY_TAKEOFF[s.profile.id]:undefined,share=takeoffFaceShare(e.worldZ,localWave);
     e.doomed=heavyPop?share<heavyPop.band[0]?heavyPop.late:share>heavyPop.band[1]?heavyPop.early:undefined:undefined;
     e.message=e.early?'EARLY TAKEOFF · not much wave under you yet':'WAVE CAUGHT · ride the lift!';
    }
   }
  }
  if(e.phase==='paddling'&&e.faceSeen&&localWave.passed&&e.surfaceLostTime>=PADDLE_PASS_GRACE){
   e.phase='missed';e.message='Wave passed — paddle earlier and pop up before the lip';m.reason=e.message;
  }
 }else{
  e.popupTime=Math.min(popupLength(e),e.popupTime+dt);
  const drop=takeoffDrop(e.popupTime),rush=takeoffRush(e.popupTime);
  // Keep the pop-up moving downhill on the open face. The body animation
  // plants its feet while momentum carries the board beside the moving apex.
  const target=Math.max(8,Math.min(20,peelSpeed+e.speed*.55));
  // Speed keeps building down the face (it used to fade with the rush and stall mid-face).
  const targetU=.193+(1-e.quality)*.018;
  if(e.early){
   // An early takeoff (EARLY_TAKEOFF_SHARE): up on its feet where the board is, then pumping it along the face, each
   // pump a step more speed, while the wave lifts it onto its line. No drop to free-fall down.
   const pumping=clamp((e.popupTime-TAKEOFF_PLANT_SECONDS)/(EARLY_TAKEOFF_DURATION-TAKEOFF_PLANT_SECONDS),0,1)*EARLY_TAKEOFF_PUMPS;
   const made=Math.min(EARLY_TAKEOFF_PUMPS-1,Math.floor(pumping)),stroke=pumping-made;e.pumps=pumping;
   // (Getting up costs the stroke's drive, but the face carries the board along ahead of the curl, EARLY_TAKEOFF_CARRY,
   // whichever way its nose points: the nose stays the rider's, POPUP_TURN_RATE.)
   const carried=peelSpeed+EARLY_TAKEOFF_CARRY;
   const start=Math.max(Math.hypot(e.alongSpeed,e.shoreSpeed),carried,w.minSpeed),top=Math.max(target*EARLY_TAKEOFF_SPEED,start+EARLY_TAKEOFF_PUMP_GAIN);
   const goal=start+(top-start)*(made+smooth(.25,.75,stroke))/EARLY_TAKEOFF_PUMPS;
   m.speed+=(goal-m.speed)*(1-Math.exp(-dt/.12));
   m.heading=m.course=popupHeading(m.heading,rail,e.popupTime,dt);
   const built=smooth(EARLY_ALONG_BUILD[0],EARLY_ALONG_BUILD[1],e.popupTime);
   // The wave lifting the board onto its line, and his run down it along the nose as he commits to it pumping
   // (POPUP_EARLY_COMMIT): all of it by the hand-over, so the ride carries on at the same pace.
   const lifted=(t:number)=>popupFaceU(e.startU,e.popClimb??0,t,targetU,smooth(.1,EARLY_TAKEOFF_DURATION,t));
   run=Math.max(alongFrom(e,m.speed*Math.cos(m.heading),built),alongFrom(e,carried,built));
   down=m.speed*Math.sin(m.heading)*smooth(POPUP_EARLY_COMMIT[0],POPUP_EARLY_COMMIT[1],e.popupTime);
   popupRun(m,run,down,lifted(e.popupTime)-lifted(Math.max(0,e.popupTime-dt)),dt,time+dt,s);
   m.compression=.28+(pumping>0?.32*(.5-.5*Math.cos(2*Math.PI*stroke)):0);
   e.message=e.popupTime<TAKEOFF_PLANT_SECONDS?'EARLY TAKEOFF · not much wave under you yet':'PUMP IT · build speed along the face';
  }else{
   const launchSpeed=target*(.92+.08*drop)+3.5*smooth(.25,1.2,e.popupTime);
   m.speed+=(launchSpeed-m.speed)*(1-Math.exp(-dt/.14));
   // The drop goes the way the paddle pointed (paddleFacesBeach), straight at the beach or angled down the line, and
   // only the rider's own steering turns it (POPUP_TURN_RATE): it used to swing every drop onto a preset nose ~35 deg
   // down the line toward the shoulder.
   m.heading=m.course=popupHeading(m.heading,rail,e.popupTime,dt);
   // A late drop, in the pocket nearer the curl than takeoffApexGap, is carried down the line with it (the wave's push),
   // built up from the paddle's speed as the drop's own is: the curl doesn't gain on the slot he chose. (Not Teahupoʻo's,
   // dropped straight down under the lip it waits for.)
   const built=smooth(POPUP_ALONG_BUILD[0],POPUP_ALONG_BUILD[1],e.popupTime),along=alongFrom(e,m.speed*Math.cos(m.heading),built);
   if(tubeTakeoff(s)){
    // (Teahupoʻo's tube takeoff stays up under the lip it waits for, not dropped to the flats ahead of it: its path is
    // set as it was. What the ride carries on with is how the board is moving on it, not a dive down the face.)
    const from=m.u,fall=Math.pow(Math.max(0,Math.min(1,(e.popupTime-POPUP_DROP_START)/(TAKEOFF_DURATION-POPUP_DROP_START))),1.5);
    m.x+=along*dt;run=along;
    m.u=popupFaceU(e.startU,e.popClimb??0,e.popupTime,targetU,fall,undefined,e.popRise);
    down=(m.u-from)/dt*faceStep(m.x,m.u,time+dt,s).scale;
   }else{
    // The drop: down the face along the nose from the pop on, at the speed it builds (POPUP_EARLY_COMMIT's note), with
    // the face's draw on him as he gets up on top.
    run=e.gap<takeoffApexGap(s)?Math.max(along,alongFrom(e,peelSpeed,built)):along;down=m.speed*Math.sin(m.heading)*built;
    const lifted=(t:number)=>popupFaceU(e.startU,e.popClimb??0,t,0,0,undefined,e.popRise);
    popupRun(m,run,down,lifted(e.popupTime)-lifted(Math.max(0,e.popupTime-dt)),dt,time+dt,s);
   }
   m.compression=.28+.18*rush;
   e.message=e.popupTime<.48?'WAVE CAUGHT · your line, steer the drop':drop<.85?'DROP IN! · stay beside the curling lip':'CARRY THAT SPEED · lean into the turn';
  }
  // (The board's spot on the water followed through the pop-up, for the handover from the paddle's (surfer-lab).)
  e.worldZ=sampleTravellingWave(m.x,m.u,time+dt,s)[2];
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
  if(e.phase==='popup'&&e.popupTime>=popupLength(e)){
   e.phase='riding';e.plantedAge=m.age+dt;
   e.blockAir=true;
   // Hand over on the same line and speed: the physics carries the drop on (at the board's own run: POPUP_EARLY_COMMIT).
   if(run!==undefined&&down!==undefined)m.speed=Math.hypot(run,down);
   if(s.profile?.id==='teahupoo'||s.profile?.id==='desert-point')m.barrelLine.u=m.u;
  }
 }
 m.velocityAlong=run??m.speed*Math.cos(m.heading);m.velocityAcross=down??m.speed*Math.sin(m.heading);
 m.age+=dt;m.distance+=m.speed*dt;
 e.gap=m.x-lipNext;
}
