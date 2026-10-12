import type {DynamicRide} from './surf-dynamics';
import {createTailFlair,type TailFlairState} from './surf-tail-flair';

/** Face tricks: Kelly Slater's Pro Surfer's poses held while trimming along the face (?motion=ksps, where their
 * animation exists; the user, 12 Oct 2026: "add all the missing tricks"). STAB had none. Entered like KSPS's airs with
 * the easy chord: ○ + △ and a direction, riding the face (○ alone is still the cutback and rail grab, △ the snap and
 * floater). A face trick runs as a lip-move mode ('face', surf-tail-flair.ts) so scoring, the HUD and the animation
 * follow it like the other moves, but the board keeps its ordinary riding physics underneath, with the steering
 * damped while the pose is held. It banks once its animation has played (KSPS's own length) and fails if he leaves
 * the water or wipes out. */
export type FaceTrickId='hang-ten'|'cheaters-five'|'cruzer'|'manual'|'sitter'|'dark-slide'|'head-stand'|'shove-it-ollie';
export const FACE_TRICKS:Record<FaceTrickId,{name:string;direction:string;duration:number;difficulty:number}>={
 'hang-ten':{name:'Hang Ten',direction:'↑',duration:2.67,difficulty:520},
 'cheaters-five':{name:"Cheater's Five",direction:'↗',duration:2.67,difficulty:480},
 cruzer:{name:'Cruzer',direction:'→',duration:2.67,difficulty:460},
 manual:{name:'Manual',direction:'↘',duration:2.67,difficulty:440},
 sitter:{name:'Sitter',direction:'↓',duration:2.67,difficulty:420},
 'dark-slide':{name:'Dark Slide',direction:'↙',duration:2.67,difficulty:620},
 'head-stand':{name:'Head Stand',direction:'←',duration:2.67,difficulty:640},
 'shove-it-ollie':{name:'Shove-it Ollie',direction:'↖',duration:2.5,difficulty:560},
};
const DIRECTIONS=['→','↘','↓','↙','←','↖','↑','↗'];
/** The face trick a direction picks (stick or arrows; y down is positive), or null with the stick near centre. */
export function selectFaceTrick(x:number,y:number):FaceTrickId|null{
 if(!Number.isFinite(x)||!Number.isFinite(y)||Math.hypot(x,y)<.45)return null;
 const direction=DIRECTIONS[(Math.round(Math.atan2(y,x)/(Math.PI/4))+8)%8];
 return (Object.keys(FACE_TRICKS) as FaceTrickId[]).find(id=>FACE_TRICKS[id].direction===direction)??null;
}
/** How much of the rider's steering reaches the board while a face trick is held. */
export const FACE_TRICK_STEER=.35;
/** Where on the face a trick can start: trimming along it, below the lip and off the flats. */
export const FACE_TRICK_U=[.17,.235] as const;
export function faceTrickEligible(m:DynamicRide){
 return m.aerial.phase==='grounded'&&(!m.takeoff||m.takeoff.phase==='riding')&&!m.barrel.inside&&!m.reason
  &&m.tailFlair.phase!=='failed'&&(m.tailFlair.phase==='idle'||m.tailFlair.phase==='landed')
  &&m.u>=FACE_TRICK_U[0]&&m.u<=FACE_TRICK_U[1]&&m.speed>=5;
}
export function startFaceTrick(m:DynamicRide,id:FaceTrickId){
 if(!faceTrickEligible(m))return false;
 const f=m.tailFlair;
 Object.assign(f,createTailFlair(),{phase:'pivot',mode:'face',faceTrick:id,id:f.id+1,entryHeading:m.heading,entryU:m.u,entrySpeed:m.speed});
 return true;
}
/** Advance a face trick (never takes the board's motion over: returns false). */
export function stepFaceTrick(m:DynamicRide,f:TailFlairState){
 const trick=f.faceTrick?FACE_TRICKS[f.faceTrick]:undefined;
 if(!trick||m.reason){f.phase='failed';f.weight=0;return false;}
 f.slideTime=f.time;f.weight=Math.min(1,f.time/.2);
 if(f.time>=trick.duration){f.phase='landed';f.weight=0;}
 return false;
}
