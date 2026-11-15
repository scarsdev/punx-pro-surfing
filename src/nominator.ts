import type {TrickScore} from './surf-scoring';
import {AERIAL_GRABS,type AerialGrabId} from './surf-aerial-grabs';
import {AIR_TRICKS,isExitAir,type AirTrickId} from './surf-air-tricks';
import {FACE_TRICKS,type FaceTrickId} from './surf-face-trick';
import type {ManeuverClass} from './surf-wave-judging';
import {rotationVoiceEvent} from './surf-air-rotation-milestones';

/**
 * The Nominator (user, Nov 3 2026: "the announcer calls out a trick and it must be performed in X amount of seconds ...
 * If the surfer successfully completes the exact trick within the time frame they survive to the next trick request").
 * A mode of its own, from Free Surf's break screen (?nominator=1). The banner and the announcer's voice call a trick
 * together; land exactly that trick before the clock runs out and you survive to the next call. The clock is riding
 * time (on your feet on a wave; not paddling, paused or in the judges' finish), so a wave that runs out carries the call
 * to the next one with what is left on it. Run out of clock, or wipe out with a call on you after you are up, and you
 * are eliminated.
 * Each call is shorter than the last and the calls get harder as you survive. The calls come from a seed, so every
 * surfer in a later group heat (ghosts of the online field, last one standing wins) can be called the same tricks.
 */
export const NOMINATOR={
 /** The first call's clock (s of riding); each call after it this much shorter, down to the floor. */
 firstClock:30,clockStep:2,minClock:12,
 /** The first call this long into the run (s). Each call after it comes the moment the one before is made. */
 firstCallDelay:1.5,
 /** A session's calls. The last is the finale, an exit air: made (recognised in the air) it completes the session. */
 sessionCalls:12,
 /** The clock ticks out loud over its last seconds. */tickFrom:5,
 /** A tier opens at this call (tier 1 from the first, tier 4 from the tenth). */tierFrom:[1,3,6,10],
 /** The share of calls from the hardest tier open; the rest from the easier ones. */topTierShare:.55,
 /** A call isn't made again within this many calls. */noRepeat:4,
} as const;

export type CallWhere='air'|'face'|'barrel'|'tube';
export type CallNeed=
 |{kind:'air';grabs?:readonly AerialGrabId[];rotation?:number;special?:AirTrickId;reverse?:boolean}
 |{kind:'move';maneuver?:readonly ManeuverClass[];name?:string}
 |{kind:'barrel'};
export interface NominatorCall {
 id:string;
 /** What the banner says, as the voice says it ("INDY 360"). */title:string;
 /** Over the title: "DO AN", "GET". */verb:string;
 tier:1|2|3|4;where:CallWhere;need:CallNeed;
 /** The session's last call: an exit air, made the moment it is recognised in the air. */finale?:boolean;
 /** How to do it, on the banner. */hint:string;
 /** The voice when the call has no recording of its own: these recorded events in turn, the first assigned of each part
  * ("Indy" then "360"). */
 parts:readonly (readonly string[])[];
}
/** The call's own recording (the Nominator's line for the whole call), in the sound editor. */
export const nominatorCallEvent=(id:string)=>`nominator:call:${id}`;
/** Spoken numbers (360 isn't recorded yet): the Nominator's own, then the Super Air's. */
export const nominatorNumberEvent=(degrees:number)=>`nominator:number-${degrees}`;
export const NOMINATOR_NUMBERS=[360,540,720] as const;
export const NOMINATOR_LINES={
 leadIn:'nominator:lead-in',sting:'nominator:sting',tick:'nominator:tick',
 survived:'nominator:survived',eliminated:'nominator:eliminated',complete:'nominator:complete',newBest:'nominator:new-best',
} as const;

const slug=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const numberPart=(n:number)=>[nominatorNumberEvent(n),...(n>=540?[rotationVoiceEvent(n)]:[])];
/** The grabs as the trick recordings say them (grab:indy is "Indy", grab:melon "Melon air"). */
const GRAB_TITLES:Partial<Record<AerialGrabId,string>>={nose:'NOSE GRAB',mute:'MUTE GRAB',indy:'INDY',stalefish:'STALEFISH',tail:'TAIL GRAB',benihana:'BENIHANA',melon:'MELON AIR',method:'METHOD GRAB'};
const BUTTONS:Record<string,string>={square:'□',triangle:'△','circle-triangle':'○ + △','cross-circle':'✕ + ○','square-triangle':'□ + △'};
const verbFor=(title:string)=>/^(ONE|EU|UNI)/.test(title)?'DO A':/^[AEIO]/.test(title)?'DO AN':'DO A';
const SPIN_HINT='L1 / R1 to spin';
function grab(g:AerialGrabId,tier:NominatorCall['tier'],rotation=0):NominatorCall{
 const title=`${GRAB_TITLES[g]}${rotation?' '+rotation:''}`,dir=AERIAL_GRABS.find(a=>a.id===g)!.direction;
 return {id:rotation?`${g}-${rotation}`:g,title,verb:verbFor(title),tier,where:'air',need:{kind:'air',grabs:[g],rotation},
  hint:`✕ off the lip · ○ ${dir}${rotation?' · '+SPIN_HINT:''}`,parts:[['grab:'+g],...(rotation?[numberPart(rotation)]:[])]};
}
function spin(rotation:number,tier:NominatorCall['tier']):NominatorCall{
 const title=String(rotation);
 return {id:`spin-${rotation}`,title,verb:'DO A',tier,where:'air',need:{kind:'air',grabs:[],rotation},hint:`✕ off the lip · ${SPIN_HINT} · no grab`,parts:[numberPart(rotation)]};
}
function special(id:AirTrickId,tier:NominatorCall['tier'],title=AIR_TRICKS[id].name.toUpperCase(),parts:readonly (readonly string[])[]=[['trick:'+id]]):NominatorCall{
 const t=AIR_TRICKS[id];
 return {id,title,verb:verbFor(title),tier,where:'air',need:{kind:'air',special:id},hint:`✕ off the lip · ${BUTTONS[t.family]} ${t.direction}`,parts};
}
function move(id:string,title:string,maneuver:readonly ManeuverClass[],hint:string,tier:NominatorCall['tier'],parts:readonly (readonly string[])[]=[]):NominatorCall{
 return {id,title,verb:verbFor(title),tier,where:'face',need:{kind:'move',maneuver},hint,parts};
}
function poseTrick(id:FaceTrickId,tier:NominatorCall['tier']):NominatorCall{
 const t=FACE_TRICKS[id],title=t.name.toUpperCase();
 return {id,title,verb:verbFor(title),tier,where:t.where,need:{kind:'move',name:t.name},
  hint:`${BUTTONS[t.family]}${t.direction==='*'?'':' '+t.direction} ${t.where==='tube'?'in the tube':'on the face'}${t.hold?', held':''}`,parts:[['move:'+slug(t.name)]]};
}
const arc=(id:'gouge'|'tail-chuck'|'layback-slide'|'rebound'|'revert-cutback'|'chop-hop',tier:NominatorCall['tier'])=>{
 const t=FACE_TRICKS[id],title=t.name.toUpperCase();
 return move(id,title,[id],`□ + △ ${t.direction} on the face`,tier,[['move:'+slug(t.name)]]);
};

/** Every call the Nominator can make, easiest first. Exact means exact: an Indy 360 is the Indy and a 360 and nothing
 * else (not an Indy 540, not an Indy + Mute 360); a special is that special, once round, with no grab added. Stance never
 * matters: a re-entry is either side's. Never called here: the □ + △ exit airs (Pressure Drop, Fist Pump…), which end the
 * ride in the water, so the next call (it comes at once) would find you down (they are the finale, EXIT_CALLS); and the
 * floater, which only some lips allow. */
export const NOMINATOR_CALLS:readonly NominatorCall[]=[
 // Tier 1: one button.
 grab('indy',1),grab('mute',1),grab('nose',1),grab('tail',1),grab('melon',1),
 move('re-entry','RE-ENTRY',['re-entry'],'□ at the lip',1,[['move:frontside-re-entry','move:backside-re-entry']]),
 move('cutback','CUTBACK',['cutback','roundhouse'],'○ held on the face',1,[['move:frontside-cutback','move:backside-cutback']]),
 {id:'barrel',title:'BARRELLED',verb:'GET',tier:1,where:'barrel',need:{kind:'barrel'},hint:'pull in under the lip and come out',parts:[]},
 arc('chop-hop',1),poseTrick('hang-ten',1),
 // Tier 2: a grab and a spin, the one-button specials, the □ + △ turns, style.
 grab('stalefish',2),grab('method',2),grab('benihana',2),spin(360,2),grab('indy',2,360),grab('mute',2,360),
 special('backflip',2),special('madonna',2),special('varial',2),special('christ',2),special('rocket',2),
 special('superman',2,'SUPERMAN'),special('judo',2,'JUDO AIR',[['grab:judo','trick:judo']]),special('cannonball',2),
 arc('tail-chuck',2),arc('gouge',2),
 poseTrick('cheaters-five',2),poseTrick('cruzer',2),poseTrick('manual',2),poseTrick('sitter',2),
 poseTrick('tube-spit',2),poseTrick('christ-tube',2),poseTrick('one-hand-drag',2),poseTrick('two-hand-drag',2),poseTrick('super-stall',2),
 // Tier 3: the big specials, the chord airs, 540s, the hardest turns and tube showpieces.
 grab('nose',3,360),grab('tail',3,360),grab('melon',3,360),grab('stalefish',3,360),grab('method',3,360),spin(540,3),grab('indy',3,540),
 {id:'air-reverse',title:'AIR REVERSE',verb:'DO AN',tier:3,where:'air',need:{kind:'air',reverse:true},hint:`✕ off the lip · ${SPIN_HINT}, held through the landing`,parts:[]},
 special('mctwist',3),special('kickflip-indy',3),special('miller-flip',3),special('alley-oop',3),special('varial-sexchange',3),
 special('truckdriver',3),special('sean-penn',3),special('andrecht',3),
 special('front-flip',3),special('right-flip',3),special('left-flip',3),special('air-walk',3),special('sun-child',3),special('helicopter',3),special('cross-air',3),special('jc-air',3),
 special('lien',3),special('tweaker',3),special('nacnac',3),special('roastbeef',3),special('indian',3),special('heelflip',3),special('monkeyman',3),special('nuclear',3),
 arc('layback-slide',3),arc('rebound',3),arc('revert-cutback',3),
 poseTrick('head-stand',3),poseTrick('dark-slide',3),poseTrick('shove-it-ollie',3),poseTrick('caveman',3),poseTrick('coffin',3),poseTrick('lawndart',3),
 // Tier 4: the biggest spins.
 spin(720,4),grab('indy',4,720),grab('mute',4,540),grab('method',4,540),grab('stalefish',4,540),
];

/** The session's finale (its last call): one of the □ + △ exit airs, bailing off in style into the water. It is made the
 * moment the exit is recognised in the air (Nominator.recognise), so the fall that follows ends the session, not you. */
export const EXIT_CALLS:readonly NominatorCall[]=(Object.keys(AIR_TRICKS) as AirTrickId[]).filter(isExitAir).map(id=>{
 const c=special(id,4);return {...c,finale:true,hint:`${c.hint} · into the water to finish`};
});

const grabsOf=(s:Pick<TrickScore,'moves'>)=>[...new Set((s.moves??[]).filter(m=>m.kind==='grab').map(m=>m.id))].sort();
/** Does this banked move make the call, exactly? */
export function makesCall(call:NominatorCall,s:TrickScore){
 if(s.status!=='banked')return false;
 const n=call.need;
 if(n.kind==='barrel')return s.kind==='barrel';
 if(n.kind==='move')return s.kind==='turn'&&(!!n.maneuver&&!!s.maneuver&&n.maneuver.includes(s.maneuver)||!!n.name&&s.name===n.name);
 if(s.kind!=='air')return false;
 const specials=(s.moves??[]).filter(m=>m.kind==='special');
 if(n.reverse)return s.maneuver==='air-reverse';
 if(n.special)return specials.length===1&&specials[0].id===n.special&&specials[0].turns===1&&grabsOf(s).length===0;
 if(specials.length)return false;
 const want=[...(n.grabs??[])].sort(),have=grabsOf(s);
 return have.length===want.length&&have.every((g,i)=>g===want[i])&&s.rotation===(n.rotation??0);
}

/** A banked move that makes this call exactly (the dev hook's and the tests' stand-in for riding it). */
export function scoreMaking(call:NominatorCall):TrickScore{
 const n=call.need,base:TrickScore={id:-1,kind:'air',name:call.title,points:0,quality:.8,tier:3,rating:'sick bruh',status:'banked',detail:'',duration:1,held:0,rotation:0,landingAngle:5};
 if(n.kind==='barrel')return {...base,kind:'barrel',maneuver:'barrel'};
 if(n.kind==='move')return {...base,kind:'turn',name:n.name??call.title,maneuver:n.maneuver?.[0]};
 if(n.reverse)return {...base,maneuver:'air-reverse',rotation:360};
 if(n.special)return {...base,moves:[{kind:'special',id:n.special,turns:1,timing:'clean'}]};
 return {...base,rotation:n.rotation??0,moves:(n.grabs??[]).map(id=>({kind:'grab' as const,id}))};
}
/** What the break offers: no air calls where it never throws an air section, no tube calls without a barrel. */
export interface CallsAllowed {air:boolean;barrel:boolean}
export const callAllowed=(c:NominatorCall,allowed:CallsAllowed)=>c.where==='face'||(c.where==='air'?allowed.air:allowed.barrel);
/** The clock for the call in this round (1-based). */
export const callClock=(round:number)=>Math.max(NOMINATOR.minClock,NOMINATOR.firstClock-NOMINATOR.clockStep*Math.max(0,round-1));
/** The hardest tier called in this round. */
export const topTier=(round:number)=>NOMINATOR.tierFrom.reduce<number>((top,from,i)=>round>=from?i+1:top,1) as NominatorCall['tier'];

/** A small, fast seeded generator (mulberry32): the same seed draws the same calls. */
export function seededRandom(seed:number){
 let a=seed>>>0;
 return ()=>{a=(a+0x6d2b79f5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
/** The call for this round: mostly from the hardest tier open, never one of the last few. */
export function pickCall(round:number,random:()=>number,allowed:CallsAllowed,recent:readonly string[]=[],calls:readonly NominatorCall[]=NOMINATOR_CALLS){
 const top=topTier(round),open=calls.filter(c=>c.tier<=top&&callAllowed(c,allowed));
 const fresh=open.filter(c=>!recent.slice(-NOMINATOR.noRepeat).includes(c.id)),pool=fresh.length?fresh:open;
 const hardest=pool.filter(c=>c.tier===Math.max(...pool.map(p=>p.tier))),easier=pool.filter(c=>!hardest.includes(c));
 const from=easier.length&&random()>=NOMINATOR.topTierShare?easier:hardest;
 return from[Math.min(from.length-1,Math.floor(random()*from.length))];
}

/** The finale: an exit air. */
export const pickFinale=(random:()=>number,calls:readonly NominatorCall[]=EXIT_CALLS)=>calls[Math.min(calls.length-1,Math.floor(random()*calls.length))];

export type NominatorCause='time'|'wipeout';
export type NominatorEvent=
 |{type:'call';call:NominatorCall;round:number;clock:number}
 |{type:'made';call:NominatorCall;round:number;spare:number}
 |{type:'complete';call:NominatorCall;round:number;spare:number}
 |{type:'tick';seconds:number}
 |{type:'eliminated';call:NominatorCall;round:number;cause:NominatorCause};
export interface NominatorSummary {breakId:string;survived:number;round:number;call?:NominatorCall;cause?:NominatorCause;seed:number;
 /** Every call made, the finale too. */complete?:boolean;
 /** The calls made, in order, with the seconds left on each. */made:readonly {call:NominatorCall;spare:number}[]}

export function createNominator(breakId:string,allowed:CallsAllowed,seed=(Math.random()*4294967296)>>>0){
 const random=seededRandom(seed),recent:string[]=[],made:{call:NominatorCall;spare:number}[]=[];
 let phase:'waiting'|'called'|'complete'|'eliminated'='waiting',wait:number=NOMINATOR.firstCallDelay,round=0,survived=0,clock=0,limit=0,lastTick=Infinity,upThisWave=false,running=false;
 let call:NominatorCall|undefined,cause:NominatorCause|undefined;
 const eliminate=(why:NominatorCause):NominatorEvent=>{phase='eliminated';cause=why;running=false;return {type:'eliminated',call:call!,round,cause:why};};
 const make=(next:NominatorCall):NominatorEvent=>{round++;call=next;recent.push(next.id);clock=limit=callClock(round);lastTick=Infinity;phase='called';running=false;return {type:'call',call:next,round,clock};};
 /** The next round's call: the finale (an exit air) for the session's last, otherwise from the list. */
 const next=()=>round+1>=NOMINATOR.sessionCalls?pickFinale(random):pickCall(round+1,random,allowed,recent);
 /** The open call made: survived, then the next call there and then, or the session complete after its last. */
 const madeIt=():NominatorEvent[]=>{
  survived++;made.push({call:call!,spare:clock});const done:NominatorEvent={type:'made',call:call!,round,spare:clock};
  if(round<NOMINATOR.sessionCalls)return [done,make(next())];
  phase='complete';running=false;return [done,{type:'complete',call:call!,round,spare:clock}];
 };
 return {
  breakId,seed,
  get phase(){return phase;},get round(){return round;},get survived(){return survived;},get call(){return call;},
  /** Seconds left on the call, and what it started with. */get clock(){return clock;},get limit(){return limit;},
  /** The clock is counting down (you are up and riding). */get running(){return running;},
  get eliminated(){return phase==='eliminated';},
  /** Every call made, the finale too. */get complete(){return phase==='complete';},
  /** Out or complete: the run is over. */get finished(){return phase==='eliminated'||phase==='complete';},
  /** A new wave (its paddle-in): a wipeout counts again only once you are up on it. */
  newWave(){upThisWave=false;},
  /** Each frame: `riding` = on your feet on the wave (not paused, not the finish); `wipedOut` = a wipeout's impact now. */
  step(dt:number,riding:boolean,wipedOut=false):NominatorEvent[]{
   const out:NominatorEvent[]=[];if(phase==='eliminated'||phase==='complete')return out;
   dt=Number.isFinite(dt)?Math.max(0,dt):0;
   if(riding)upThisWave=true;
   if(phase==='waiting'){
    wait-=dt;if(wait>0)return out;
    out.push(make(next()));return out;
   }
   if(wipedOut&&upThisWave){out.push(eliminate('wipeout'));return out;}
   running=riding&&dt>0;if(!running)return out;
   clock=Math.max(0,clock-dt);
   const s=Math.ceil(clock);if(s<lastTick&&s>0&&s<=NOMINATOR.tickFrom)out.push({type:'tick',seconds:s});lastTick=s;
   if(clock<=0)out.push(eliminate('time'));
   return out;
  },
  /** A move banked: the call made, if it is exactly the call (and banked once its clock has run: not one already
   * landing as the call is made), and the next call there and then. Nothing when it doesn't make the call. */
  offer(s:TrickScore):NominatorEvent[]{
   if(phase!=='called'||!call||clock>=limit||!makesCall(call,s))return [];
   return madeIt();
  },
  /** An air recognised in flight (its chord read, the trick executing). The finale's exit air is made there and then,
   * before the fall into the water that ends the ride: the session complete. Any other call waits for its landing. */
  recognise(id:AirTrickId):NominatorEvent[]{
   if(phase!=='called'||!call?.finale||clock>=limit||call.need.kind!=='air'||call.need.special!==id)return [];
   return madeIt();
  },
  /** Dev: this call now, as the next round's (or as round `at`: the session's last makes it the finale). */
  force(id:string,at?:number):NominatorEvent|undefined{
   const c=[...NOMINATOR_CALLS,...EXIT_CALLS].find(x=>x.id===id);if(!c||phase==='eliminated'||phase==='complete')return undefined;
   if(at!==undefined)round=Math.max(0,Math.min(NOMINATOR.sessionCalls,at)-1);return make(c);
  },
  summary():NominatorSummary{return {breakId,survived,round,call,cause,seed,made:[...made],complete:phase==='complete'};},
 };
}
export type Nominator=ReturnType<typeof createNominator>;

/** Each break's best (calls survived), kept in the browser. */
export interface NominatorRecord {best:number;runs:number}
export const NOMINATOR_RECORDS_KEY='breakwater-nominator';
export function readNominatorRecords(storage?:Pick<Storage,'getItem'>):Record<string,NominatorRecord>{
 try{
  const raw=JSON.parse(storage?.getItem(NOMINATOR_RECORDS_KEY)??'{}') as unknown;
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
  const out:Record<string,NominatorRecord>={};
  for(const [id,r] of Object.entries(raw as Record<string,Partial<NominatorRecord>>)){
   if(!r||typeof r!=='object'||!Number.isInteger(r.best)||(r.best as number)<0||['__proto__','constructor','prototype'].includes(id))continue;
   out[id]={best:r.best as number,runs:Number.isInteger(r.runs)&&(r.runs as number)>0?r.runs as number:1};
  }
  return out;
 }catch{return {};}
}
export function saveNominatorRecord(storage:Pick<Storage,'getItem'|'setItem'>|undefined,summary:NominatorSummary){
 const all=readNominatorRecords(storage),old=all[summary.breakId];
 const record:NominatorRecord={best:Math.max(old?.best??0,summary.survived),runs:(old?.runs??0)+1};
 all[summary.breakId]=record;
 try{storage?.setItem(NOMINATOR_RECORDS_KEY,JSON.stringify(all));}catch{}
 return {record,newBest:summary.survived>(old?.best??0)};
}
