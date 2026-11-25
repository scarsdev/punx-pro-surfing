import {LADDER_TIERS,TIERS,type LadderTier,type LadderVenue} from './career-ladder';
import {isRiderId,type RiderId} from './surf-roster';

/**
 * Secret tapes (the user's v1 scope; Oct 17 2026: "secret tapes in very hard to reach locations"): THPS's secret tape,
 * one at every stop of the World Tour career (18), the user's VHS cassette (collectibles.ts) hidden in the hardest
 * place its wave has, so finding one is an achievement:
 * - deep tube: deep in the wave's last barrel section, taken only after holding the barrel for `tubeSeconds`;
 * - super air: far above the lip off the wave's last air section, only a super air (a full Flowmeter's air) gets there;
 * - closeout tube: in the barrel at the very end of the wave, where it closes out on the sand (Waimea's shorebreak).
 * A venue the career visits twice hides its second tape the other way. Waves are laid out fresh every takeoff, so a
 * tape belongs to a feature of the wave, not a fixed spot; it shows only when close. Each surfer finds his own.
 */
export type TapeHide='deep-tube'|'super-air'|'closeout-tube';
export interface SecretTape {readonly id:string;readonly tier:LadderTier;readonly venue:LadderVenue;readonly hide:TapeHide}
/** How each stop hides its tape (the barrelling breaks in the tube, the air breaks up top). */
const HIDES:Readonly<Record<LadderTier,Partial<Record<LadderVenue,TapeHide>>>>={
 grom:{'wave-pool':'super-air',duranbah:'super-air',lowers:'super-air'},
 qs:{snapper:'deep-tube',jbay:'deep-tube',macaronis:'deep-tube',sunset:'deep-tube','g-land':'deep-tube',nias:'deep-tube',hts:'deep-tube',beran:'deep-tube'},
 ct:{duranbah:'deep-tube',snapper:'super-air',jbay:'super-air','g-land':'super-air',teahupoo:'deep-tube',cloudbreak:'deep-tube',pipeline:'deep-tube',waimea:'closeout-tube'},
};
export const SECRET_TAPES:readonly SecretTape[]=LADDER_TIERS.flatMap(tier=>TIERS[tier].venues.map(venue=>({id:`${tier}:${venue}`,tier,venue,hide:HIDES[tier][venue]??'super-air'})));
export const tapeAt=(tier:LadderTier|undefined,venue:LadderVenue|undefined)=>SECRET_TAPES.find(t=>t.tier===tier&&t.venue===venue);

export const SECRET_TAPE={
 /** Shown this far ahead down the line (m): found, not aimed at. */showAhead:50,
 /** The deep tube: held at least this long in the barrel, within `reach.tube` m, deep (u at most `deepU`). */tubeSeconds:2.5,deepU:.205,
 /** The super air: airborne in a super air at least this high (m), within `reach.air` m. */airHeight:2.5,
 reach:{tube:4,air:5,closeout:6},
 /** The closeout tube: this far short of the wave's end. */closeoutMargin:12,
} as const;
export interface TapePickup {readonly id:string;readonly char:'tape';readonly spot:'barrel'|'peak';readonly hide:TapeHide;readonly x:number;readonly u:number;collected:boolean}
/** Where this wave hides the stop's tape: the deep tube in its last barrel section (a super air where it has none),
 * the super air off its last air section (its end section where it has none), the closeout tube at its end. */
export function placeTape(tape:SecretTape,o:{startX:number;endX?:number;air?:readonly number[];barrel?:readonly number[];barrels:boolean}):TapePickup{
 const after=(xs:readonly number[]|undefined)=>(xs??[]).filter(x=>Number.isFinite(x)&&x>=o.startX+40).sort((a,b)=>a-b);
 const end=o.endX!==undefined&&Number.isFinite(o.endX)?o.endX:o.startX+400;
 const tubes=o.barrels?after(o.barrel).filter(x=>x<end-SECRET_TAPE.closeoutMargin):[],airs=after(o.air).filter(x=>x<end-20);
 const hide:TapeHide=tape.hide==='deep-tube'&&!tubes.length?'super-air':tape.hide;
 const x=hide==='deep-tube'?tubes.at(-1)!:hide==='closeout-tube'?end-SECRET_TAPE.closeoutMargin:airs.at(-1)??end-40;
 return {id:tape.id,char:'tape',spot:hide==='super-air'?'peak':'barrel',hide,x,u:hide==='super-air'?.25:.19,collected:false};
}
export interface TapeRider {x:number;u:number;grounded:boolean;airHeight:number;inBarrel:boolean;
 /** Seconds in the barrel this time in. */tubeTime:number;superAir:boolean}
/** The rider takes the tape now. */
export function tapeHit(t:TapePickup,r:TapeRider){
 const T=SECRET_TAPE,dx=Math.abs(r.x-t.x);if(!Number.isFinite(dx))return false;
 if(t.hide==='deep-tube')return r.inBarrel&&r.tubeTime>=T.tubeSeconds&&r.u<=T.deepU&&dx<=T.reach.tube;
 if(t.hide==='closeout-tube')return r.inBarrel&&dx<=T.reach.closeout;
 return !r.grounded&&r.superAir&&r.airHeight>=T.airHeight&&dx<=T.reach.air;
}

export const SECRET_TAPES_KEY='breakwater-secret-tapes';
type Store=Pick<Storage,'getItem'>;
function readAll(storage:Store|undefined):Partial<Record<RiderId,string[]>>{
 try{
  const raw=JSON.parse(storage?.getItem(SECRET_TAPES_KEY)??'{}'),out:Partial<Record<RiderId,string[]>>={};
  if(raw&&typeof raw==='object'&&!Array.isArray(raw))for(const [id,list] of Object.entries(raw)){
   // (A tape found at a RIPPER stop, before that tier went: its stop is the QS's now.)
   if(isRiderId(id)&&Array.isArray(list))out[id]=[...new Set(list.map((t:unknown)=>typeof t==='string'?t.replace(/^ripper:/,'qs:'):t).filter((t:unknown)=>SECRET_TAPES.some(x=>x.id===t)))] as string[];
  }
  return out;
 }catch{return {};}
}
/** The tapes this surfer has found. */
export const readTapes=(storage:Store|undefined,rider:RiderId)=>readAll(storage)[rider]??[];
/** A tape found: true the first time this surfer finds it. */
export function findTape(storage:Pick<Storage,'getItem'|'setItem'>|undefined,rider:RiderId,tape:SecretTape){
 const all=readAll(storage),mine=all[rider]??[];if(mine.includes(tape.id))return false;
 all[rider]=[...mine,tape.id];try{storage?.setItem(SECRET_TAPES_KEY,JSON.stringify(all));}catch{}return true;
}
