import type {DynamicRide} from './surf-dynamics';
import {createTailFlair,type TailFlairState} from './surf-tail-flair';

/** Face and tube tricks: Kelly Slater's Pro Surfer's poses held while riding (?motion=ksps, where their animation
 * exists; the user, 12 Oct 2026: "add all the missing tricks"). STAB had none. Entered like KSPS's airs with two-button
 * chords and a direction (the user: ○ + △ first, then ✕ + ○): on the face ○ + △; in the tube ○ + △ and ✕ + ○ (✕ + ○
 * only in the tube, so on the face a crouch with the rail grab stays a rail grab). ○ alone is still the cutback, rail
 * grab and pigdog, △ alone the snap and floater.
 *
 * A trick runs as a lip-move mode ('face', surf-tail-flair.ts) so scoring, the HUD and the animation follow it like the
 * other moves, but the board keeps its ordinary riding physics underneath, with the steering damped while the pose is
 * held. A one-shot trick banks once its animation has played (KSPS's own length); a held one (the tube's drags and
 * stances) lasts while the chord is held in the tube and banks when let go, if held long enough. Leaving the water or
 * wiping out fails it. */
export type FaceTrickId='hang-ten'|'cheaters-five'|'cruzer'|'manual'|'sitter'|'dark-slide'|'head-stand'|'shove-it-ollie'
 |'caveman'|'coffin'|'lawndart'|'tube-spit'|'christ-tube'|'grab-n-drag'|'foot-drag'|'layback-drag'
 |'one-hand-drag'|'two-hand-drag'|'one-hand-roof-drag'|'two-hand-roof-drag'|'quick-cut-left'|'quick-cut-right'|'tube-tailslide';
export type PoseTrickFamily='circle-triangle'|'cross-circle';
interface PoseTrick {name:string;where:'face'|'tube';family:PoseTrickFamily;direction:string;
 /** One-shot: its animation's length (s). Held: the loop's length; it banks once held HELD_TRICK_BANK s. */
 duration:number;hold?:boolean;difficulty:number}
export const FACE_TRICKS:Record<FaceTrickId,PoseTrick>={
 'hang-ten':{name:'Hang Ten',where:'face',family:'circle-triangle',direction:'↑',duration:2.67,difficulty:520},
 'cheaters-five':{name:"Cheater's Five",where:'face',family:'circle-triangle',direction:'↗',duration:2.67,difficulty:480},
 cruzer:{name:'Cruzer',where:'face',family:'circle-triangle',direction:'→',duration:2.67,difficulty:460},
 manual:{name:'Manual',where:'face',family:'circle-triangle',direction:'↘',duration:2.67,difficulty:440},
 sitter:{name:'Sitter',where:'face',family:'circle-triangle',direction:'↓',duration:2.67,difficulty:420},
 'dark-slide':{name:'Dark Slide',where:'face',family:'circle-triangle',direction:'↙',duration:2.67,difficulty:620},
 'head-stand':{name:'Head Stand',where:'face',family:'circle-triangle',direction:'←',duration:2.67,difficulty:640},
 'shove-it-ollie':{name:'Shove-it Ollie',where:'face',family:'circle-triangle',direction:'↖',duration:2.5,difficulty:560},
 // Tube, ○ + △: KSPS's showpieces (one-shot) and its stances (held).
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
};
/** A held trick banks once held this long (s). */
export const HELD_TRICK_BANK=.6;
const DIRECTIONS=['→','↘','↓','↙','←','↖','↑','↗'];
/** The trick a chord and direction pick on the face or in the tube (y down is positive), or null. */
export function selectPoseTrick(where:'face'|'tube',family:PoseTrickFamily,x:number,y:number):FaceTrickId|null{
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
export function startFaceTrick(m:DynamicRide,id:FaceTrickId){
 if(!faceTrickEligible(m,id))return false;
 const f=m.tailFlair;
 Object.assign(f,createTailFlair(),{phase:'pivot',mode:'face',faceTrick:id,id:f.id+1,entryHeading:m.heading,entryU:m.u,entrySpeed:m.speed});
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
