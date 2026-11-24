import type {TrickScore} from './surf-scoring';
import {gradeManeuver,type ManeuverClass} from './surf-wave-judging';
import {airTrickName,isExtensionAir,type AirMove} from './surf-air-tricks';
import {grabLabel} from './surf-aerial-grabs';

/**
 * Stacked bonuses (the user, Nov 13 2026: "a surfer does a 1080 air reverse over a section thats 2 big things in one
 * move so it should be announced visually on screen and awarded bonus points - or 3 different grab airs directly into a
 * barrel then it should be announced as a GNARLY combo ... double alley-opp 720 + M letter + jumped the kayakers
 * CRAZY!!!"). Excellent things done in one move or in a short string of moves are counted up, announced and paid.
 *
 * Excellent, from what the game already knows:
 * - a banked air landed clean or perfect (the judges' execution, surf-wave-judging.ts): any chord trick, a 540+ spin, an
 *   air reverse, a 360 or a grab air (a straight air or a 180 is not one);
 * - a super air (as well as its trick: two things in one move);
 * - a barrel ridden out clean, at least `barrel.seconds` long or `barrel.depth` deep;
 * - a floater (along a section), a carving 360, a tube trick, or any lip move the judges call perfect;
 * - and things done on the way (StackFeat from main): an air over a section, a hurdle cleared or sprayed, a C-O-M-B-O
 *   letter, a beach park's gap.
 * Each thing has a key: the same one again in the string (another mute, a second barrel) adds nothing.
 *
 * Value: in each move, the first new thing counts 1 and each more packed into the same move `packed` (two at once are
 * harder than one after another). A string lasts while each next move starts within `gap` seconds of the last counted
 * one; a wipeout, bail or Lame ends it. Value 2-3 is STACKED, 4 GNARLY, 5+ CRAZY!!!. So the user's examples:
 * 1080 air reverse + over the section = 1+2 = 3 STACKED; mute → indy → stalefish → barrel = 4 GNARLY; a double alley-oop
 * 720 taking the M over the kayakers = 1+2+2 = 5 CRAZY!!!.
 * The bonus is a number of the break's tour-pro waves (timed-run.ts runReference, as the C-O-M-B-O and hurdle bonuses
 * are), paid as the string's value climbs (only the rise is paid each time), into the wave's points.
 *
 * No repeats in a CRAZY!!! (the user, Nov 23 2026: "crazy stacks cant include any repeat moves in a string or its null
 * and void for the combo and no crazy is rewarded"): a string with the same thing done twice in it (another mute, a
 * second barrel) can never be CRAZY!!!. From the repeat on it counts for no more than GNARLY (value `crazy.min` - 1:
 * its call, its bonus, its lift of the judges' mark), told once on the callout's tag (`voidTag`). A CRAZY!!! already
 * called before the repeat stands. A new string (after a `gap`, a bail or a Lame) starts clean.
 */
export const STACK_BONUS={
 /** A string carries on while the next move starts within this many seconds of the last counted one finishing. */gap:5,
 /** A move began this long before its card says (the run-up): things done then belong to it. */lead:.4,
 /** An air with a trick or a super air banks only after its ride-out (SUPER_AIR.rideOut, `heldRideOut`), at most this long
  * after landing (SUPER_AIR.recoveryLimit): things done that long before the card are still its. */rideOut:2.5,heldRideOut:.75,
 /** A thing done between moves (no air, tube or lip move under way) joins the string on its own after this long. */loose:.6,
 /** Value of each more new thing packed into one move (the first counts 1). */packed:2,
 /** A barrel counts this long, or this deep (the B letter's depth). */barrel:{seconds:1,depth:.4},
 /** Spins this big count on their own (deg). */spin:540,
 /** By the string's value: the call and its sound slot. */
 tiers:[
  {id:'stacked',min:2,word:'STACKED',sound:'sfx:stack-bonus'},
  {id:'gnarly',min:4,word:'GNARLY',sound:'sfx:stack-gnarly'},
  {id:'crazy',min:5,word:'CRAZY!!!',sound:'sfx:stack-crazy'},
 ],
 /** The bonus at each value, in the break's tour-pro waves; past the last, `more` a value up to `cap`. */
 waves:[0,0,.5,.8,1.5,2.5],more:.5,cap:6,
 /** The tag of a string that would be CRAZY!!! but for a repeat in it. */voidTag:'REPEAT · NO CRAZY',
 /** The callout's line of what was stacked: no longer than this (the oldest moves give way). */line:64,
 /** The callout's plates: at most this many (the oldest gather into one "N EARLIER"). */plates:5,
 /** The judges' marks (surf-wave-judging.ts judgeSurfWave): the wave's best string lifts its 0-10 mark by its tier's lift,
  * its second best by `second` of its own (the user, Nov 13 2026, "Count it in marks": the one arcade reward that does,
  * a stack being excellent things linked; never past 10). Next to the per-move grades: a STACKED air reverse wave
  * ~6.7 → 7.0, a flip + deep barrel + re-entry string ~8.1 → 8.4 STACKED, that flip over the kayakers taking a letter
  * CRAZY!!! → ~9.1: very special, as 9+ should be. */
 marks:{stacked:.3,gnarly:.6,crazy:1,second:1/3},
} as const;
export type StackTierId=typeof STACK_BONUS.tiers[number]['id'];
export type StackSound=typeof STACK_BONUS.tiers[number]['sound'];

export type StackFeatKind='trick'|'super'|'barrel'|'lip'|'section'|'hurdle'|'spray'|'letter'|'gap';
/** One excellent thing: `key` tells it apart from the same thing done again (variety). Grab airs gather as "3 GRABS". */
export interface StackFeat {readonly kind:StackFeatKind;readonly key:string;readonly label:string;readonly group?:'grab'}
/** A move (or a thing done between moves) in the string, with the new things it counted. */
export interface StackItem {readonly start:number;readonly at:number;readonly feats:readonly StackFeat[];readonly value:number}
export interface StackCall {
 readonly tier:StackTierId;readonly word:string;readonly sound:StackSound;
 /** The string's value, its moves and the newest move's own new things. */readonly value:number;readonly moves:number;readonly packed:number;
 /** All of it in one move. */readonly oneMove:boolean;
 /** What was stacked: "1080 AIR REVERSE + OVER THE SECTION", "3 GRABS → BARREL". */readonly line:string;
 /** The same, thing by thing (oldest first) with what each added: the callout's plates. */readonly parts:readonly StackPart[];
 /** Which string this is (a new one after a break, gap or reset): a climb in the same string re-cuts the callout. */readonly string:number;
 /** The tag by the word: "2 IN ONE", "COMBO". */readonly tag:string;
 /** Paid now, and the string's whole bonus so far. */readonly points:number;readonly total:number;
}

/** One thing in the string as the callout shows it: grab airs one after another gather as "N GRABS"; `worth` is what it
 * added (1 for a move's first new thing, `packed` for each more in the same move); `move` is its move in the string. */
export interface StackPart {readonly text:string;readonly kind:StackFeatKind|'grabs';readonly worth:number;readonly move:number}

const RAIL:ReadonlySet<ManeuverClass>=new Set<ManeuverClass>(['bottom-turn','face-carve','top-carve','grab-rail','tail-flair','face-trick']);
const ALWAYS:ReadonlySet<ManeuverClass>=new Set<ManeuverClass>(['floater','carving-360','tube-trick']);
const upper=(s:string)=>s.toUpperCase();
const side=(name:string)=>name.replace(/^(super air · )?(frontside|backside) /i,'');
function specialLabel(m:Extract<AirMove,{kind:'special'}>){
 const spins=!isExtensionAir(m.id)&&m.id!=='shoveit'&&m.turns>1;
 return upper(airTrickName(m.id,m.turns))+(spins?` ${m.turns*360}`:'');
}
/** An air's own trick, if it is one (landed clean or perfect). */
function airTrick(m:TrickScore,cls:ManeuverClass):StackFeat|undefined{
 const moves=m.moves??[],specials=moves.filter((x):x is Extract<AirMove,{kind:'special'}>=>x.kind==='special');
 const grabs=moves.filter((x):x is Extract<AirMove,{kind:'grab'}>=>x.kind==='grab').map(x=>x.id);
 const rotation=Math.max(0,Math.round(m.rotation||0)),reverse=cls==='air-reverse'||/air reverse/i.test(m.name);
 const grabText=grabs.map(id=>upper(grabLabel(id))).join(' + ');
 if(specials.length){
  const spin=rotation>=STACK_BONUS.spin?` ${rotation}`:'';
  return {kind:'trick',key:`air:${moves.map(x=>x.kind==='special'?`${x.id}x${x.turns}`:x.id).join('+')}${spin}`,label:moves.map(x=>x.kind==='special'?specialLabel(x):upper(grabLabel(x.id))).join(' + ')+spin};
 }
 if(rotation>=360||reverse){
  const what=reverse?'AIR REVERSE':grabText||'AIR';
  return {kind:'trick',key:`spin:${rotation}:${reverse?'reverse':''}:${[...grabs].sort().join('+')}`,label:rotation>=180?`${rotation} ${what}`:what};
 }
 if(grabs.length)return {kind:'trick',key:`grab:${[...new Set(grabs)].sort().join('+')}`,label:grabText,group:'grab'};
 return undefined;
}
/** The excellent things a banked move is in itself (not what was done on the way: those come from main). */
export function moveFeats(m:TrickScore):StackFeat[]{
 if(m.status!=='banked'||m.lame||(m as {join?:boolean}).join)return [];
 const {maneuver:cls,execution}=gradeManeuver(m),out:StackFeat[]=[];
 if(m.kind==='air'){
  if(execution==='sloppy')return out;
  const trick=airTrick(m,cls);if(trick)out.push(trick);
  if(m.superAir)out.push({kind:'super',key:'super',label:'SUPER AIR'});
  return out;
 }
 if(m.kind==='barrel'){
  if(m.duration>=STACK_BONUS.barrel.seconds||(m.depth??0)>=STACK_BONUS.barrel.depth)
   out.push({kind:'barrel',key:'barrel',label:m.backdoor?'BACKDOOR BARREL':(m.depth??0)>=.65?'DEEP BARREL':'BARREL'});
  return out;
 }
 if(cls==='floater')out.push({kind:'lip',key:'lip:floater',label:'FLOATER'});
 else if(cls==='tube-trick')out.push({kind:'lip',key:`tube:${m.name}`,label:upper(m.name)});
 else if(ALWAYS.has(cls)||!RAIL.has(cls)&&execution==='perfect')out.push({kind:'lip',key:`lip:${cls}`,label:`${ALWAYS.has(cls)?'':'PERFECT '}${upper(side(m.name))}`});
 return out;
}

// What main sees on the way (StackBonus.feat): each a thing of its own, told apart by where it was.
const HURDLE_NAMES:Readonly<Record<string,string>>={kayak:'KAYAKERS',dinghy:'DINGHY',jetski:'JET SKI',loneski:'JET SKI',kook:'KOOK'};
const hurdleName=(species:string)=>HURDLE_NAMES[species]??upper(species);
export const sectionFeat=(x:number):StackFeat=>({kind:'section',key:`section:${Math.round(x)}`,label:'OVER THE SECTION'});
export const hurdleFeat=(species:string,x:number):StackFeat=>({kind:'hurdle',key:`hurdle:${species}:${Math.round(x)}`,label:`OVER THE ${hurdleName(species)}`});
export const sprayFeat=(species:string,x:number):StackFeat=>({kind:'spray',key:`spray:${species}:${Math.round(x)}`,label:`SPRAYED THE ${hurdleName(species)}`});
export const letterFeat=(char:string,index:number):StackFeat=>({kind:'letter',key:`letter:${index}`,label:`${upper(char)} LETTER`});
export const gapFeat=(id:string,name:string):StackFeat=>({kind:'gap',key:`gap:${id}`,label:upper(name)});

/** The bonus a string of this value has earned, in points at a break whose tour-pro wave is `reference`. */
export function stackBonusPoints(value:number,reference:number){
 const w=STACK_BONUS.waves,v=Math.floor(Math.max(0,value));
 const waves=v<w.length?w[v]:Math.min(STACK_BONUS.cap,w[w.length-1]+(v-w.length+1)*STACK_BONUS.more);
 return Math.round(Math.max(0,reference)*waves/50)*50;
}
export const stackTier=(value:number)=>[...STACK_BONUS.tiers].reverse().find(t=>value>=t.min);
/** What a wave's stacks add to its judged mark: the peak tier of each string on it (StackBonus.peaks). */
export function stackMarkLift(peaks:readonly StackTierId[]){
 const lifts=peaks.map(t=>STACK_BONUS.marks[t]).sort((a,b)=>b-a);
 return Math.round(((lifts[0]??0)+(lifts[1]??0)*STACK_BONUS.marks.second)*100)/100;
}
/** A call held back to show later (a super air's waits out its instant replay) and a newer one: the newest, counting up
 * from what was shown before when it's the same string (both were paid already), or a new string's on its own. */
export function holdStackCall(held:StackCall|undefined,call:StackCall):StackCall{
 return held&&held.string===call.string?{...call,points:held.points+call.points}:call;
}
const soloGrab=(it:StackItem)=>it.feats.length===1&&it.feats[0].group==='grab';
/** The string thing by thing, oldest first: each move's new things, grab airs one after another as one "N GRABS". */
export function stackParts(items:readonly StackItem[]):StackPart[]{
 const parts:StackPart[]=[];
 for(let i=0;i<items.length;){
  let j=i;while(j<items.length&&soloGrab(items[j]))j++;
  if(j-i>=2){parts.push({text:`${j-i} GRABS`,kind:'grabs',worth:j-i,move:j-1});i=j;continue;}
  items[i].feats.forEach((f,k)=>parts.push({text:f.label,kind:f.kind,worth:k?STACK_BONUS.packed:1,move:i}));i++;
 }
 return parts;
}
/** A plate of the callout's stack: a thing stacked and what it added; `joined` = packed into the same move as the plate
 * under it; `key` tells a plate already down from a new one when the same string climbs. */
export interface StackPlate {readonly text:string;readonly worth:number;readonly joined:boolean;readonly key:string;readonly earlier?:boolean}
/** The callout's plates, oldest first (drawn bottom up): at most `max`, the oldest gathered into one "N EARLIER". */
export function stackPlates(parts:readonly StackPart[],max:number=STACK_BONUS.plates):StackPlate[]{
 const plates=parts.map((p,i):StackPlate=>({text:p.text,worth:p.worth,joined:i>0&&parts[i-1].move===p.move,key:`${p.move}:${p.text}`}));
 if(plates.length<=max)return plates;
 const cut=plates.length-(max-1),gone=plates.slice(0,cut);
 return [{text:`${gone.length} EARLIER`,worth:gone.reduce((s,p)=>s+p.worth,0),joined:false,key:`earlier:${gone.length}`,earlier:true},
  ...plates.slice(cut).map((p,i)=>i?p:{...p,joined:false})];
}
/** The callout's line: each move's new things joined by +, the moves by →; grab airs one after another as "N GRABS". */
export function stackLine(items:readonly StackItem[],max:number=STACK_BONUS.line){
 const parts:string[]=[];
 for(let i=0;i<items.length;){
  let j=i;while(j<items.length&&soloGrab(items[j]))j++;
  if(j-i>=2){parts.push(`${j-i} GRABS`);i=j;continue;}
  parts.push(items[i].feats.map(f=>f.label).join(' + '));i++;
 }
 let line=parts.join(' → ');
 for(let k=1;line.length>max&&k<parts.length;k++)line='… → '+parts.slice(k).join(' → ');
 return line;
}

/**
 * Watches one wave: main feeds it each step's settled move cards (surfScoring.step's events) and the things done on the
 * way (`feat`), in the ride's own clock (TrickScore.at, m.age). Returns a call when the string's value climbs to 2 or
 * more: its tier, its line and the points to pay now.
 */
export function createStackBonus(reference:()=>number){
 let items:StackItem[]=[],counted=new Set<string>(),value=0,paid=0,last=-Infinity,string=0,repeated=false,called=0,voidTold=false;
 const crazyMin=STACK_BONUS.tiers.find(t=>t.id==='crazy')!.min;
 let pending:{at:number;feat:StackFeat}[]=[];
 // The peak tier of each string on this wave (by string), for the judges (stackMarkLift): a bail ends a string, not
 // what it earned; only a new wave (reset) clears them.
 let peaks=new Map<number,StackTierId>();
 const rank=(t:StackTierId)=>STACK_BONUS.tiers.findIndex(x=>x.id===t);
 function clearString(){items=[];counted=new Set();value=0;paid=0;last=-Infinity;string++;repeated=false;called=0;voidTold=false;}
 function endString(){clearString();pending=[];}
 function reset(){endString();peaks=new Map();}
 /** A move (or a loose thing) into the string: what it adds and the call if the value climbed to a tier. */
 function add(start:number,at:number,feats:readonly StackFeat[]):StackCall|undefined{
  if(items.length&&start-last>STACK_BONUS.gap)clearString();
  const fresh:StackFeat[]=[];
  for(const f of feats)if(!counted.has(f.key)&&!fresh.some(g=>g.key===f.key))fresh.push(f);
  // (The same thing done again in the string: no CRAZY!!! for it from here on.)
  if(items.length&&feats.some(f=>counted.has(f.key)))repeated=true;
  // The same thing again keeps the string going, adding nothing to it.
  if(!fresh.length){if(items.length&&feats.length)last=Math.max(last,at);return undefined;}
  fresh.forEach(f=>counted.add(f.key));
  const worth=1+STACK_BONUS.packed*(fresh.length-1);
  items.push({start,at,feats:fresh,value:worth});value+=worth;last=Math.max(last,at);
  // (With a repeat in it, it counts for no more than GNARLY: said once, when it would have been CRAZY!!!.)
  const full=value,worthNow=repeated&&called<crazyMin?Math.min(full,Math.max(called,crazyMin-1)):full,voided=worthNow<full;
  if(voided&&worthNow<=called){if(voidTold)return undefined;}
  if(voided)voidTold=true;
  called=Math.max(called,worthNow);
  const tier=stackTier(worthNow);if(!tier)return undefined;
  const peak=peaks.get(string);if(peak===undefined||rank(tier.id)>rank(peak))peaks.set(string,tier.id);
  const total=stackBonusPoints(worthNow,reference()),points=Math.max(0,total-paid);paid=Math.max(paid,total);
  const newest=items[items.length-1],oneMove=items.length===1;
  return {tier:tier.id,word:tier.word,sound:tier.sound,value:worthNow,moves:items.length,packed:newest.feats.length,oneMove,line:stackLine(items),
   parts:stackParts(items),string,tag:voided?STACK_BONUS.voidTag:oneMove?`${newest.feats.length} IN ONE`:'COMBO',points,total};
 }
 /** Several calls in one step: the newest, paying all they climbed. */
 const merge=(a:StackCall|undefined,b:StackCall|undefined)=>!a?b:!b?a:{...b,points:a.points+b.points};
 function looseBefore(time:number){
  let call:StackCall|undefined;
  const out=pending.filter(p=>p.at<time);pending=pending.filter(p=>p.at>=time);
  for(const p of out)call=merge(call,add(p.at,p.at,[p.feat]));
  return call;
 }
 return {
  /** A new wave: the string, what's pending and the wave's peaks all cleared. */reset,
  /** The string ends here (a new one starts with the next thing); the wave's peaks stay. */endString,
  /** Something done on the way, at ride time `at`: it goes with the move it was done in, or on its own. */
  feat(feat:StackFeat,at:number){if(!pending.some(p=>p.feat.key===feat.key))pending.push({at,feat});},
  /** Once a simulation step, after the scoring and the things done on the way: `moves` are the step's settled cards,
   * `busy` while a move is under way (in the air, the tube or a lip move, or an air's ride-out), `failed` on a wipeout. */
  step(at:number,moves:readonly TrickScore[],busy:boolean,failed=false):StackCall|undefined{
   let call:StackCall|undefined;
   for(const m of moves){
    if(m.status==='bailed'||m.lame){endString();continue;}
    if(m.status!=='banked')continue;
    const end=m.at??at,start=end-Math.max(0,m.duration)-(m.kind==='air'?STACK_BONUS.rideOut:0)-STACK_BONUS.lead;
    call=merge(call,looseBefore(start));
    const own=moveFeats(m),done=pending.filter(p=>p.at<=end+1e-6).map(p=>p.feat);pending=pending.filter(p=>p.at>end+1e-6);
    // (When it took off: a trick or super air's card banks after its ride-out.)
    const began=end-Math.max(0,m.duration)-(m.kind==='air'&&(m.superAir||m.moves?.some(x=>x.kind==='special'))?STACK_BONUS.heldRideOut:0);
    call=merge(call,add(Math.max(start,began),end,[...own,...done]));
   }
   if(failed){endString();return call;}
   if(!busy)call=merge(call,looseBefore(at-STACK_BONUS.loose));
   return call;
  },
  get value(){return value;},/** The same thing was done twice in this string: no CRAZY!!! for it. */get repeated(){return repeated;},get items(){return items as readonly StackItem[];},get paid(){return paid;},
  /** The peak tier of each string on this wave, and what they add to its judged mark (stackMarkLift). */
  get peaks(){return [...peaks.values()];},get lift(){return stackMarkLift([...peaks.values()]);},
  get pending(){return pending.map(p=>p.feat);},
 };
}
export type StackBonus=ReturnType<typeof createStackBonus>;
