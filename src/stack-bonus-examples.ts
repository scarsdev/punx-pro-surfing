import {scoreAir,scoreBarrel,scoreTailFlair,type AirPerformance,type TrickScore} from './surf-scoring';
import {createTailFlair,type TailFlairState} from './surf-tail-flair';
import {hurdleFeat,letterFeat,sectionFeat,type StackFeat} from './stack-bonus';

/** One moment of a scripted ride for the stack bonus (stack-bonus.ts): a thing done on the way, a move's card settling,
 * and whether a move is under way then. Times are the ride's clock (s). */
export interface StackScriptStep {readonly at:number;readonly feat?:StackFeat;readonly move?:TrickScore;readonly busy?:boolean}

const rad=(deg:number)=>deg*Math.PI/180;
let ids=9000;
const bank=(card:TrickScore,at:number):TrickScore=>({...card,id:++ids,status:'banked',at});
/** A landed air, as the scorer cards it (clean landing unless `landing` says otherwise, degrees). */
export function stackAir(at:number,o:Partial<AirPerformance>&{landing?:number}={}):TrickScore{
 const {landing=4,...rest}=o;
 return bank(scoreAir({duration:1.2,height:2.6,spin:0,holds:{},landingAngle:rad(landing),impact:4,landed:true,...rest}),at);
}
export const stackGrabAir=(at:number,grab:keyof AirPerformance['holds'],landing=4)=>stackAir(at,{holds:{[grab]:.6},landing});
export function stackBarrel(at:number,duration=3.5,depth=.5):TrickScore{
 return bank(scoreBarrel({duration,danger:.1,slip:.05,exitSpeed:11,clean:true,depth,exitQuality:.85}),at);
}
export function stackLipMove(at:number,mode:TailFlairState['mode'],extra:Partial<TailFlairState>={}):TrickScore{
 return bank(scoreTailFlair({...createTailFlair(),mode,slideTime:.8,phase:'landed',...extra} as TailFlairState),at);
}

/** The user's examples (Nov 13 2026) and the rule that repeats don't stack, as rides the detector and the dev hook
 * (__breakwaterDev.stack) both play. */
export const STACK_EXAMPLES={
 /** "a 1080 air reverse over a section thats 2 big things in one move": STACKED. */
 'reverse-section':():StackScriptStep[]=>[
  {at:1,busy:true},{at:1.3,feat:sectionFeat(212),busy:true},{at:2,busy:true},
  {at:2.4,move:stackAir(2.4,{reverse:'Frontside',duration:1.4,height:3.2,spin:rad(1080)})},
  {at:3.5},
 ],
 /** "3 different grab airs directly into a barrel ... a GNARLY combo". */
 'grabs-barrel':():StackScriptStep[]=>[
  {at:2,move:stackGrabAir(2,'mute')},{at:5.5,move:stackGrabAir(5.5,'indy')},{at:9,move:stackGrabAir(9,'stalefish')},
  {at:11,busy:true},{at:14.5,move:stackBarrel(14.5)},{at:15.5},
 ],
 /** "double alley-opp 720 + M letter + jumped the kayakers CRAZY!!!": all in one air. */
 'alley-m-kayak':():StackScriptStep[]=>[
  {at:1,busy:true},{at:1.5,feat:letterFeat('M',2),busy:true},{at:1.8,feat:hurdleFeat('kayak',318),busy:true},{at:2.6,busy:true},
  {at:3.35,move:stackAir(3.35,{duration:1.6,height:3.4,trick:'alley-oop',trickCaught:true,turns:2,timing:'perfect',moves:[{kind:'special',id:'alley-oop',turns:2,timing:'perfect'}]})},
  {at:4.5},
 ],
 /** The same grab three times: one thing, no bonus. */
 'repeat-grabs':():StackScriptStep[]=>[
  {at:2,move:stackGrabAir(2,'mute')},{at:5.5,move:stackGrabAir(5.5,'mute')},{at:9,move:stackGrabAir(9,'mute')},{at:10},
 ],
} as const;
export type StackExampleId=keyof typeof STACK_EXAMPLES;
