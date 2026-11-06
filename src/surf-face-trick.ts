import type {DynamicRide} from './surf-dynamics';
import {createTailFlair,type TailFlairState} from './surf-tail-flair';
import {ARC_MOVES,arcMoveDuration,isArcMove,startArcMove,type ArcMoveId} from './surf-arc-moves';
import type {WaveSettings} from './wave';

/** Face and tube tricks: poses held while riding, animated by STAB's own key poses (tools/stab-tricks; the user, 12 Oct
 * 2026: "add all the missing tricks"). STAB had none. Entered like the chord airs with two-button
 * chords and a direction (the user: ○ + △ first, then ✕ + ○): on the face ○ + △; in the tube ○ + △ and ✕ + ○ (✕ + ○
 * only in the tube, so on the face a crouch with the rail grab stays a rail grab). ○ alone is still the cutback, rail
 * grab and pigdog, △ alone the snap and floater.
 *
 * A trick runs as a lip-move mode ('face', surf-tail-flair.ts) so scoring, the HUD and the animation follow it like the
 * other moves, but the board keeps its ordinary riding physics underneath, with the steering damped while the pose is
 * held. A one-shot trick banks once its animation has played (its clip's length); a held one (the tube's drags and
 * stances) lasts while the chord is held in the tube and banks when let go, if held long enough. Leaving the water or
 * wiping out fails it.
 *
 * □ + △ riding (the user, Oct 18 2026: KSPS's moves STAB never had, "the two button hold tricks that arent active yet"):
 * on the face the turn moves (surf-arc-moves.ts: Gouge, Revert Cutback, Rebound, Tail Chuck, Layback Slide, which own
 * the board's turn while they run) and the Chop Hop (a pose, the board popped under him); in the tube, any direction,
 * the Super Stall (held: it brakes him hard, as the tube stall does, once the stall is open). In the air □ + △ stays
 * the exits. Keyboard: Q + T with the arrows. */
export type FaceTrickId='hang-ten'|'cheaters-five'|'cruzer'|'manual'|'sitter'|'dark-slide'|'head-stand'|'shove-it-ollie'
 |'caveman'|'coffin'|'lawndart'|'tube-spit'|'christ-tube'|'grab-n-drag'|'foot-drag'|'layback-drag'
 |'one-hand-drag'|'two-hand-drag'|'one-hand-roof-drag'|'two-hand-roof-drag'|'quick-cut-left'|'quick-cut-right'|'tube-tailslide'
 |ArcMoveId|'chop-hop'|'super-stall';
export type PoseTrickFamily='circle-triangle'|'cross-circle'|'square-triangle';
interface PoseTrick {name:string;where:'face'|'tube';family:PoseTrickFamily;direction:string;
 /** One-shot: its animation's length (s). Held: the loop's length; it banks once held HELD_TRICK_BANK s. */
 duration:number;hold?:boolean;difficulty:number;
 /** A turn move that owns the board's motion (surf-arc-moves.ts), or the held tube stall that brakes him. */
 arc?:boolean;stall?:boolean}
export const FACE_TRICKS:Record<FaceTrickId,PoseTrick>={
 'hang-ten':{name:'Hang Ten',where:'face',family:'circle-triangle',direction:'↑',duration:2.67,difficulty:520},
 'cheaters-five':{name:"Cheater's Five",where:'face',family:'circle-triangle',direction:'↗',duration:2.67,difficulty:480},
 cruzer:{name:'Cruzer',where:'face',family:'circle-triangle',direction:'→',duration:2.67,difficulty:460},
 manual:{name:'Manual',where:'face',family:'circle-triangle',direction:'↘',duration:2.67,difficulty:440},
 sitter:{name:'Sitter',where:'face',family:'circle-triangle',direction:'↓',duration:2.67,difficulty:420},
 'dark-slide':{name:'Dark Slide',where:'face',family:'circle-triangle',direction:'↙',duration:2.67,difficulty:620},
 'head-stand':{name:'Head Stand',where:'face',family:'circle-triangle',direction:'←',duration:2.67,difficulty:640},
 'shove-it-ollie':{name:'Shove-it Ollie',where:'face',family:'circle-triangle',direction:'↖',duration:2.5,difficulty:560},
 // Tube, ○ + △: the showpieces (one-shot) and the stances (held).
 caveman:{name:'Caveman',where:'tube',family:'circle-triangle',direction:'↑',duration:2.67,difficulty:560},
 coffin:{name:'Coffin',where:'tube',family:'circle-triangle',direction:'↓',duration:3.17,difficulty:640},
 lawndart:{name:'Lawndart',where:'tube',family:'circle-triangle',direction:'↗',duration:2.17,difficulty:600},
 'tube-spit':{name:'Tube Spit',where:'tube',family:'circle-triangle',direction:'→',duration:1.0,difficulty:420},
 'christ-tube':{name:'Christ Tube',where:'tube',family:'circle-triangle',direction:'←',duration:1.0,hold:true,difficulty:460},
 'grab-n-drag':{name:"Grab 'n' Drag",where:'tube',family:'circle-triangle',direction:'↖',duration:1.0,hold:true,difficulty:440},
 'foot-drag':{name:'Foot Drag',where:'tube',family:'circle-triangle',direction:'↙',duration:1.0,hold:true,difficulty:420},
 'layback-drag':{name:'Layback Drag',where:'tube',family:'circle-triangle',direction:'↘',duration:1.0,hold:true,difficulty:480},
 // Tube, ✕ + ○: the hand drags (held) and the quick cuts and tailslide (one-shot).
 'one-hand-drag':{name:'One Hand Drag',where:'tube',family:'cross-circle',direction:'←',duration:1.0,hold:true,difficulty:380},
 'two-hand-drag':{name:'Two Hand Drag',where:'tube',family:'cross-circle',direction:'→',duration:1.0,hold:true,difficulty:440},
 'one-hand-roof-drag':{name:'One Hand Roof Drag',where:'tube',family:'cross-circle',direction:'↖',duration:1.0,hold:true,difficulty:460},
 'two-hand-roof-drag':{name:'Two Hand Roof Drag',where:'tube',family:'cross-circle',direction:'↗',duration:1.0,hold:true,difficulty:520},
 'quick-cut-left':{name:'Quick Cut Left',where:'tube',family:'cross-circle',direction:'↙',duration:1.0,difficulty:400},
 'quick-cut-right':{name:'Quick Cut Right',where:'tube',family:'cross-circle',direction:'↘',duration:1.0,difficulty:400},
 'tube-tailslide':{name:'Tube Tailslide',where:'tube',family:'cross-circle',direction:'↓',duration:.6,difficulty:480},
 // □ + △ on the face: the turn moves (their own legs and lengths, surf-arc-moves.ts) and the Chop Hop.
 'tail-chuck':{name:ARC_MOVES['tail-chuck'].name,where:'face',family:'square-triangle',direction:'↑',duration:arcMoveDuration('tail-chuck'),arc:true,difficulty:520},
 'layback-slide':{name:ARC_MOVES['layback-slide'].name,where:'face',family:'square-triangle',direction:'↗',duration:arcMoveDuration('layback-slide'),arc:true,difficulty:600},
 'chop-hop':{name:'Chop Hop',where:'face',family:'square-triangle',direction:'→',duration:.9,difficulty:300},
 gouge:{name:ARC_MOVES.gouge.name,where:'face',family:'square-triangle',direction:'↘',duration:arcMoveDuration('gouge'),arc:true,difficulty:460},
 'revert-cutback':{name:ARC_MOVES['revert-cutback'].name,where:'face',family:'square-triangle',direction:'←',duration:arcMoveDuration('revert-cutback'),arc:true,difficulty:620},
 rebound:{name:ARC_MOVES.rebound.name,where:'face',family:'square-triangle',direction:'↙',duration:arcMoveDuration('rebound'),arc:true,difficulty:580},
 // □ + △ in the tube, any direction: held.
 'super-stall':{name:'Super Stall',where:'tube',family:'square-triangle',direction:'*',duration:1.0,hold:true,stall:true,difficulty:400},
};
/** A held trick banks once held this long (s). */
export const HELD_TRICK_BANK=.6;
const DIRECTIONS=['→','↘','↓','↙','←','↖','↑','↗'];
/** The trick a chord and direction pick on the face or in the tube (y down is positive), or null. */
export function selectPoseTrick(where:'face'|'tube',family:PoseTrickFamily,x:number,y:number):FaceTrickId|null{
 // (A trick for any direction, the stick held or not: the Super Stall.)
 const any=(Object.keys(FACE_TRICKS) as FaceTrickId[]).find(id=>{const t=FACE_TRICKS[id];return t.where===where&&t.family===family&&t.direction==='*';});
 if(any)return any;
 if(!Number.isFinite(x)||!Number.isFinite(y)||Math.hypot(x,y)<.45)return null;
 const direction=DIRECTIONS[(Math.round(Math.atan2(y,x)/(Math.PI/4))+8)%8];
 return (Object.keys(FACE_TRICKS) as FaceTrickId[]).find(id=>{const t=FACE_TRICKS[id];return t.where===where&&t.family===family&&t.direction===direction;})??null;
}
/** The face trick a direction picks with ○ + △ (kept for callers that only know the face). */
export const selectFaceTrick=(x:number,y:number)=>selectPoseTrick('face','circle-triangle',x,y);
/** How much of the rider's steering reaches the board while a face or tube trick is held. */
export const FACE_TRICK_STEER=.35;
/** Where on the face a face trick can start: trimming along it, below the lip and off the flats. */
export const FACE_TRICK_U=[.17,.235] as const;
export function faceTrickEligible(m:DynamicRide,id?:FaceTrickId){
 const where=id?FACE_TRICKS[id].where:'face';
 if(m.aerial.phase!=='grounded'||m.takeoff&&m.takeoff.phase!=='riding'||m.reason||m.speed<4)return false;
 if(m.tailFlair.phase==='failed'||!(m.tailFlair.phase==='idle'||m.tailFlair.phase==='landed'))return false;
 return where==='tube'?m.barrel.inside:!m.barrel.inside&&m.u>=FACE_TRICK_U[0]&&m.u<=FACE_TRICK_U[1];
}
export function startFaceTrick(m:DynamicRide,id:FaceTrickId,time?:number,s?:WaveSettings){
 // A turn move starts where its turn can (surf-arc-moves.ts arcMoveRefusal), not only trimming along the face.
 if(isArcMove(id)){const f=m.tailFlair;if(time===undefined||!s||!(f.phase==='idle'||f.phase==='landed'))return false;return startArcMove(m,createTailFlair(),id,time,s);}
 if(!faceTrickEligible(m,id))return false;
 const f=m.tailFlair;
 Object.assign(f,createTailFlair(),{phase:'pivot',mode:'face',faceTrick:id,id:f.id+1,entryHeading:m.heading,entryU:m.u,entrySpeed:m.speed,backside:!!m.backside});
 return true;
}
/** Advance a face or tube trick (never takes the board's motion over: returns false). `request` is this step's
 * chord (a held trick lasts while it asks for the same trick). */
export function stepFaceTrick(m:DynamicRide,f:TailFlairState,request:FaceTrickId|null=null){
 const trick=f.faceTrick?FACE_TRICKS[f.faceTrick]:undefined;
 if(!trick||m.reason){f.phase='failed';f.weight=0;return false;}
 f.slideTime=f.time;f.weight=Math.min(1,f.time/.2);
 if(trick.hold){
  // Let go, or out of the tube: banked if held long enough, else simply over.
  if(request!==f.faceTrick||!m.barrel.inside){f.phase=f.time>=HELD_TRICK_BANK?'landed':'idle';f.weight=0;}
 }else if(f.time>=trick.duration){f.phase='landed';f.weight=0;}
 return false;
}
/** The time a trick's animation clip is sampled at: a held trick's pose loops. */
export const faceTrickClipTime=(f:TailFlairState)=>{const t=f.faceTrick?FACE_TRICKS[f.faceTrick]:undefined;return t?.hold?f.time%t.duration:f.time;};
/** Face tricks the rider is handed into, and back out of, over this long (s): from the whole pose on screen, eased
 * (surf-pose-handoff.ts), not cross-faded in over a frame or two with the riding clip's layers dropping off and coming
 * back on at once. The hang ten (the user, 6 Nov 2026: "did a hang ten and the arms are going wild"): its arms were
 * thrown into the clip at up to 700 deg/s and back out of it at up to 1,500. */
export const FACE_TRICK_HANDOFF:Partial<Record<FaceTrickId,number>>={'hang-ten':.4};
/** The hand-over (s) into or out of a face trick's clip, by the clip's name (FaceTrick_<id>), if it has one. */
export const faceTrickHandoff=(clip:string)=>clip.startsWith('FaceTrick_')?FACE_TRICK_HANDOFF[clip.slice('FaceTrick_'.length) as FaceTrickId]:undefined;
