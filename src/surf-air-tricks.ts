import {grabLabel,type AerialGrabId} from './surf-aerial-grabs';
import {airTrickFeel,airTrickPace} from './air-trick-pace';
import {EXIT_SAVE} from './exit-save';
/** Player-driven specials. Super airs permit up to three rotations and linked
 * catches. No special adds lift or automatically completes another move. */
export type AirTrickId='backflip'|'rodeo'|'christ'|'shoveit'|'superman'|'mctwist'|'madonna'|'kickflip-indy'|'varial'|'miller-flip'|'alley-oop'|'varial-sexchange'|'rocket'|'sean-penn'|'andrecht'|'judo'|'cannonball'|'truckdriver'
 |ChordAirTrickId;
/** The chord airs (the classic arcade surf airs STAB had no move for, animated by STAB's own key poses in
 * tools/stab-tricks). Every button + direction was taken (□ flips/spins, △ signatures, ○ grabs), so these
 * are two-button chords + direction (the user, 12 Oct 2026): ○ + △ first, the adjacent pair that is easiest on a pad,
 * then ✕ + ○ ("x+circle is the next easiest"; ✕ only launches, so it is free in the air). □ + △ ("harder") and the
 * opposite pairs are not used. */
export type ChordAirTrickId='front-flip'|'right-flip'|'left-flip'|'air-walk'|'helicopter'|'sun-child'|'tweaker'|'nacnac'|'cross-air'|'indian'|'monkeyman'|'jc-air'|'heelflip'|'lien'|'nuclear'|'roastbeef'
 |'pressure-drop'|'fist-pump'|'back-flop'|'tuck-and-roll'|'nose-dive'|'cannonball-exit'|'flapper'|'indy-bail';
export type AirTrickFamily='square'|'triangle'|'circle-triangle'|'cross-circle'|'square-triangle';
export type AirCatchMode='auto'|'manual';
export type AirTrickTiming='sloppy'|'clean'|'perfect';
export interface AirTrickResult {id:AirTrickId;turns:1|2|3;timing:AirTrickTiming}
export type AirMove=({kind:'special'}&AirTrickResult)|{kind:'grab';id:AerialGrabId};
export const SAFE_AIR_SPECIALS=4;
export const MAX_AIR_SPECIALS=5;
/** Shared by judging and the meter. Rotation values are degrees, extension
 * values are seconds. The original 335–385 degree clean window is unchanged. */
export const AIR_TRICK_TIMING={
 rotation:{cleanMin:335,cleanMax:385,buffer:15,perfectHalf:4,max:405},
 extension:{cleanMin:.38,cleanMax:.54,buffer:.06,perfectHalf:.012,max:.66},
} as const;
export interface AirTrickInput {held:boolean;id:AirTrickId|null;strength?:number}
export const AIR_TRICKS={
 backflip:{name:'Backflip',family:'square',direction:'↓',key:'1',rate:Math.PI*2/.86,points:850},
 mctwist:{name:'McTwist',family:'square',direction:'↑',key:'2',rate:Math.PI*2/1.04,points:1200},
 madonna:{name:'Madonna',family:'square',direction:'←',key:'3',rate:Math.PI*2/.90,points:950},
 varial:{name:'Varial',family:'square',direction:'→',key:'4',rate:Math.PI*2/.76,points:850},
 'kickflip-indy':{name:'Kickflip Indy',family:'square',direction:'↗',key:'5',rate:Math.PI*2/1.00,points:1250},
 'miller-flip':{name:'Miller Flip',family:'square',direction:'↖',key:'6',rate:Math.PI*2/1.06,points:1250},
 'alley-oop':{name:'Alley Oop',family:'square',direction:'↘',key:'7',rate:Math.PI*2/.82,points:1000},
 'varial-sexchange':{name:'Varial Sexchange',family:'square',direction:'↙',key:'8',rate:Math.PI*2/.92,points:1300},
 christ:{name:'Christ Air',family:'triangle',direction:'↑',key:'Alt+1',rate:0,points:900},
 rocket:{name:'Rocket Air',family:'triangle',direction:'↗',key:'Alt+2',rate:0,points:1000},
 'sean-penn':{name:'Sean Penn',family:'triangle',direction:'→',key:'Alt+3',rate:Math.PI*2/.92,points:1100},
 andrecht:{name:'Andrecht',family:'triangle',direction:'↘',key:'Alt+4',rate:0,points:1150},
 cannonball:{name:'Cannonball',family:'triangle',direction:'↓',key:'Alt+5',rate:0,points:1000},
 judo:{name:'Judo',family:'triangle',direction:'↙',key:'Alt+6',rate:0,points:950},
 superman:{name:'Superman air',family:'triangle',direction:'←',key:'Alt+7',rate:0,points:1100},
 truckdriver:{name:'Truckdriver',family:'triangle',direction:'↖',key:'Alt+8',rate:0,points:950},
 // Existing replays and saved sequences retain their original moves.
 rodeo:{name:'Rodeo clown',family:'legacy',direction:'—',key:'9',rate:Math.PI*2/1.04,points:1150},
 shoveit:{name:'360 shove-it',family:'legacy',direction:'—',key:'0',rate:Math.PI*2/.66,points:750},
 // Two-button chords + direction: one cycle is the whole of the trick's animation (1.06 s at most, STAB's longest,
 // so every trick fits a basic air). The flips spin the rider like the backflip; the rest leave him upright while the board does the work under
 // him. Points sit in STAB's range by how big the trick is. Keyboard: E + T or Shift + E, with the arrows.
 // ○ + △ (the easy chord): the flips and the biggest moves.
 'front-flip':{name:'Front Flip',family:'circle-triangle',direction:'↑',key:'—',rate:Math.PI*2/1.0,points:1250},
 'right-flip':{name:'Right Flip',family:'circle-triangle',direction:'→',key:'—',rate:Math.PI*2/1.0,points:1250},
 'left-flip':{name:'Left Flip',family:'circle-triangle',direction:'←',key:'—',rate:Math.PI*2/1.0,points:1250},
 'air-walk':{name:'Air Walk',family:'circle-triangle',direction:'↓',key:'—',rate:Math.PI*2/1.0,points:1250},
 'sun-child':{name:'Sun Child',family:'circle-triangle',direction:'↗',key:'—',rate:Math.PI*2/1.06,points:1300},
 helicopter:{name:'Helicopter',family:'circle-triangle',direction:'↘',key:'—',rate:Math.PI*2/1.0,points:1300},
 'cross-air':{name:'Cross Air',family:'circle-triangle',direction:'↙',key:'—',rate:Math.PI*2/1.06,points:1250},
 'jc-air':{name:'JC Air',family:'circle-triangle',direction:'↖',key:'—',rate:Math.PI*2/1.0,points:1250},
 // ✕ + ○.
 lien:{name:'Lien Air',family:'cross-circle',direction:'↑',key:'—',rate:Math.PI*2/1.0,points:1000},
 tweaker:{name:'Tweaker Air',family:'cross-circle',direction:'→',key:'—',rate:Math.PI*2/1.0,points:1250},
 nacnac:{name:'Nac Nac',family:'cross-circle',direction:'←',key:'—',rate:Math.PI*2/1.0,points:1250},
 roastbeef:{name:'Roastbeef Grab',family:'cross-circle',direction:'↓',key:'—',rate:Math.PI*2/1.0,points:1000},
 indian:{name:'Indian Air',family:'cross-circle',direction:'↗',key:'—',rate:Math.PI*2/1.0,points:1250},
 heelflip:{name:'Heelflip',family:'cross-circle',direction:'↘',key:'—',rate:Math.PI*2/1.0,points:800},
 monkeyman:{name:'Monkeyman',family:'cross-circle',direction:'↙',key:'—',rate:Math.PI*2/1.0,points:1250},
 nuclear:{name:'Nuclear Grab',family:'cross-circle',direction:'↖',key:'—',rate:Math.PI*2/1.0,points:1000},
 // □ + △: the exits, ending the ride on purpose: he bails off the board in style and hits the water (no catch; the
 // pose holds until touchdown, which ends the ride as an exit, banked, not a wipeout).
 'pressure-drop':{name:'Pressure Drop',family:'square-triangle',direction:'→',key:'—',rate:Math.PI*2/1.0,points:1100,exit:true},
 'fist-pump':{name:'Fist Pump',family:'square-triangle',direction:'←',key:'—',rate:Math.PI*2/1.0,points:1000,exit:true},
 'back-flop':{name:'Back Flop',family:'square-triangle',direction:'↓',key:'—',rate:Math.PI*2/1.0,points:1000,exit:true},
 'tuck-and-roll':{name:'Tuck & Roll',family:'square-triangle',direction:'↑',key:'—',rate:Math.PI*2/1.0,points:1100,exit:true},
 'nose-dive':{name:'Nose Dive',family:'square-triangle',direction:'↗',key:'—',rate:Math.PI*2/1.0,points:900,exit:true},
 'cannonball-exit':{name:'Cannonball Exit',family:'square-triangle',direction:'↖',key:'—',rate:Math.PI*2/1.0,points:900,exit:true},
 flapper:{name:'Flapper',family:'square-triangle',direction:'↘',key:'—',rate:Math.PI*2/1.0,points:900,exit:true},
 'indy-bail':{name:'Indy Bail',family:'square-triangle',direction:'↙',key:'—',rate:Math.PI*2/1.0,points:900,exit:true},
} as const;
export const isChordAirTrick=(id:AirTrickId|null):id is ChordAirTrickId=>!!id&&(AIR_TRICKS[id].family==='circle-triangle'||AIR_TRICKS[id].family==='cross-circle'||AIR_TRICKS[id].family==='square-triangle');
/** An exit (□ + △): no catch; touchdown ends the ride on purpose (surf-aerial.ts). */
export const isExitAir=(id:AirTrickId|null)=>!!id&&'exit' in AIR_TRICKS[id];
/** The two-button chords are on in the game (?chords=off turns them off, leaving the single-button tricks only). */
export function chordTricksEnabled(search:string=typeof location!=='undefined'?location.search:''){return new URLSearchParams(search).get('chords')!=='off';}
/** Which trick family the held face buttons select: a two-button chord (with the chords on) before a single
 * button. Circle alone is a grab and Cross alone the launch, so neither selects a trick here. */
export function airTrickChordFamily(square:boolean,circle:boolean,triangle:boolean,cross=false,chords=chordTricksEnabled()):AirTrickFamily|null{
 if(chords&&circle&&triangle)return 'circle-triangle';
 if(chords&&cross&&circle)return 'cross-circle';
 if(chords&&square&&triangle)return 'square-triangle';
 return triangle?'triangle':square?'square':null;
}
/** Chords are never pressed in one instant. A △ pressed a moment before its ○ has already started the signature: within
 * this long (s) of starting, it gives way to the chord's trick (stepAirTrick), so no button waits and timing-critical
 * presses (manual catch, last chance) stay exact. */
export const AIR_CHORD_WINDOW=.12;
/** The two buttons of a chord must go down within this long (s) of each other: a ✕ still held from a held launch,
 * then ○ for a grab, stays a grab. */
export const AIR_CHORD_TOGETHER=.25;
export function createAirChordGate(together=AIR_CHORD_TOGETHER){
 const down={square:-1,circle:-1,triangle:-1,cross:-1};let latched:AirTrickFamily|null=null;
 return (square:boolean,circle:boolean,triangle:boolean,now:number,chords=chordTricksEnabled(),cross=false):AirTrickFamily|null=>{
  for(const [k,v] of [['square',square],['circle',circle],['triangle',triangle],['cross',cross]] as const){if(!v)down[k]=-1;else if(down[k]<0)down[k]=now;}
  if(!chords){latched=null;return airTrickChordFamily(square,circle,triangle,false,false);}
  // A chord, once made, holds until either of its buttons is let go.
  if(latched==='circle-triangle'&&circle&&triangle||latched==='cross-circle'&&cross&&circle||latched==='square-triangle'&&square&&triangle)return latched;
  latched=null;
  const pair=(a:keyof typeof down,b:keyof typeof down)=>down[a]>=0&&down[b]>=0&&Math.abs(down[a]-down[b])<=together;
  if(chords&&pair('circle','triangle'))return latched='circle-triangle';
  if(chords&&pair('cross','circle'))return latched='cross-circle';
  if(chords&&pair('square','triangle'))return latched='square-triangle';
  const family=airTrickChordFamily(square,circle,triangle,false,false);
  return family;
 };
}
const keyboardChordGate=createAirChordGate();
/** Keyboard chords for the chord airs (E = ○, T = △, Shift = ✕, Q = □, with the arrows), or null when not chording. */
export function keyboardAirChord(keys:ReadonlySet<string>,chords=chordTricksEnabled(),now=typeof performance!=='undefined'?performance.now()/1000:0):AirTrickInput|null{
 const family=keyboardChordGate(keys.has('KeyQ'),keys.has('KeyE'),keys.has('KeyT'),now,chords,keys.has('ShiftLeft')||keys.has('ShiftRight'));
 if(family!=='circle-triangle'&&family!=='cross-circle'&&family!=='square-triangle')return null;
 const x=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')),y=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
 return selectAirTrick(true,x,y,family);
}
export const AIR_DIRECTIONS=[['→',1,0],['↘',1,1],['↓',0,1],['↙',-1,1],['←',-1,0],['↖',-1,-1],['↑',0,-1],['↗',1,-1]] as const;
export function airTrickBinding(id:AirTrickId){
 const trick=AIR_TRICKS[id],direction=AIR_DIRECTIONS.find(([label])=>label===trick.direction);
 return direction?{family:trick.family,x:direction[1],y:direction[2]}:null;
}
export function airTrickKeyboardKeys(id:AirTrickId){
 if(AIR_TRICKS[id].key==='—')return [];
 const parts=AIR_TRICKS[id].key.split('+');return parts.length>1?['AltLeft',`Digit${parts[1]}`]:[`Digit${parts[0]}`];
}
/** The half-turn specials, caught tail first. (The alley-oop is a full backside 360 since Oct 2026, landing forward:
 * the user's reference clip: an alley-oop.) */
export const airTrickAllowsTailLanding=(id:AirTrickId|null)=>id==='mctwist'||id==='madonna'||id==='sean-penn'||id==='varial-sexchange';
/** Air reverse (the user's reference clips, Oct 2026: a frontside air reverse and a backside
 * one at the Oi Rio Pro 2018): a plain spin (L1 / R1, no special) still held at touchdown, at least `minSpin` round and
 * coming in sideways to backwards (`minAngle` or more off its line: on a steep face a spin about the vertical rarely
 * brings the nose round past ~90 degrees in the face's own plane) lands as a reverse instead of washing out sideways;
 * the fins then slide the board round the rest of the way on the water, the same way it spun (surf-dynamics spinOut),
 * at about `spinOutRate` rad/s. Past square to its line it counts as clean. */
export const AIR_REVERSE={minSpin:150*Math.PI/180,minAngle:65*Math.PI/180,spinOutRate:6.5};
export function airReverseLanding(id:AirTrickId|null,steering:boolean,scoringSpin:number,rawAngle:number){
 return !id&&steering&&Math.abs(scoringSpin)>=AIR_REVERSE.minSpin&&rawAngle>=AIR_REVERSE.minAngle;
}
/** How far off a clean air reverse landed (radians): none from square to tail first, the shortfall short of square. */
export const airReverseLandingAngle=(rawAngle:number)=>Math.max(0,Math.PI/2-rawAngle);
export function airTrickLandingAlignment(id:AirTrickId|null,caught:boolean,rawAngle:number){
 const tailFirst=caught&&airTrickAllowsTailLanding(id)&&rawAngle>Math.PI/2;
 return {tailFirst,angle:tailFirst?Math.PI-rawAngle:rawAngle};
}
export interface AirTrickState {
 catchMode:AirCatchMode;inputGrace?:number;queuedTrick?:{id:AirTrickId;ttl:number};autoDuration?:number;
 mermaidGrace?:boolean;id:AirTrickId|null;phase:'idle'|'executing'|'recovering'|'caught'|'failed'|'retry';
 wasHeld:boolean;rotation:number;releaseRotation:number;heldTime:number;recovery:number;weight:number;message:string;
 timing?:AirTrickTiming;multi?:boolean;completed?:AirTrickResult[];catchTurns?:1|2|3;remainingTime?:number;
 retryUsed?:boolean;lastChance?:boolean;
 /** The air's last trick (AIR_TRICK_ARC): its turn carried on to just before touchdown. */arc?:boolean;
 retryReset?:{rotation:number;turns:1|2|3;weight:number;duration:number;elapsed:number;releaseValue?:number};
 /** An exit taken back (saveExitAir): where its turn stood, and how long it has been running back to the board. */
 exitSave?:{from:number;elapsed:number};
}
// Rocket moves both feet to the tail before the nose grip locks in. (Longer at a novice's pace: air-trick-pace.ts.)
export const airTrickAcquisitionTime=(id:AirTrickId|null,pace=airTrickPace())=>(id==='rocket'?.24:.14)*pace;
export const createAirTrick=(held=false,catchMode:AirCatchMode='auto'):AirTrickState=>({catchMode,id:null,phase:'idle',wasHeld:held,rotation:0,releaseRotation:0,heldTime:0,recovery:0,weight:0,message:'',completed:[]});
export function selectAirTrick(held:boolean,x:number,y:number,family:AirTrickFamily='square'):AirTrickInput {
 if(!held||!Number.isFinite(x)||!Number.isFinite(y)||Math.hypot(x,y)<.45)return {held,id:null};
 const sector=(Math.round(Math.atan2(y,x)/(Math.PI/4))+8)%8,direction=AIR_DIRECTIONS[sector][0];
 const id=(Object.keys(AIR_TRICKS) as AirTrickId[]).find(id=>AIR_TRICKS[id].family===family&&AIR_TRICKS[id].direction===direction)??null;
 return {held,id,strength:Math.min(1,Math.hypot(x,y))};
}
export function keyboardAirTrick(keys:ReadonlySet<string>):AirTrickInput {
 const alt=keys.has('AltLeft')||keys.has('AltRight');
 const id=(Object.keys(AIR_TRICKS) as AirTrickId[]).find(id=>{
  const chord=airTrickKeyboardKeys(id);return chord.length>0&&(chord.length>1)===alt&&keys.has(chord.at(-1)!);
 })??null;
 return {id,held:id!==null,strength:1};
}
export const AIR_TRICK_CATCH_TIME=.24;
export const MERMAID_TRICK_SPEED=.9;
const full=Math.PI*2,clamp=(v:number)=>Math.max(0,Math.min(1,v));
/** A special's turn (rad/s) and automatic duration (s) at the rider's pace (air-trick-pace.ts): AIR_TRICKS' own and
 * automaticAirDuration's for a maxed pro, slower below. */
export const airTrickRate=(id:AirTrickId,pace=airTrickPace())=>AIR_TRICKS[id].rate/pace;
export const pacedAirDuration=(id:AirTrickId,pace=airTrickPace())=>automaticAirDuration(id)*pace;
export const isExtensionAir=(id:AirTrickId|null)=>!!id&&AIR_TRICKS[id].rate===0;
export const airTrickTimingWindow=(id:AirTrickId|null)=>AIR_TRICK_TIMING[isExtensionAir(id)?'extension':'rotation'];
/** Advance only after the previous late buffer. Between windows is not a make.
 * The last window never wraps into an unearned fourth rotation. */
export function airTrickTargetTurns(t:Pick<AirTrickState,'id'|'rotation'|'multi'|'catchTurns'|'retryReset'>):1|2|3{
 if(t.catchTurns)return t.catchTurns;
 if(t.retryReset)return t.retryReset.turns;
 if(!t.multi||isExtensionAir(t.id)||!Number.isFinite(t.rotation))return 1;
 return Math.max(1,Math.min(3,Math.ceil((t.rotation*180/Math.PI-40-1e-9)/360))) as 1|2|3;
}
export function airTrickName(id:AirTrickId,turns=1){
 if(isExtensionAir(id)||turns===1)return AIR_TRICKS[id].name;
 return id==='shoveit'?`${turns*360}° shove-it`:`${turns===2?'Double':'Triple'} ${AIR_TRICKS[id].name.toLowerCase()}`;
}
export const airMoveLabel=(move:AirMove)=>move.kind==='grab'?grabLabel(move.id):airTrickName(move.id,move.turns);
export function airSequenceTiming(moves:readonly AirMove[],current?:AirTrickTiming):AirTrickTiming|undefined{
 const grades=moves.flatMap(m=>m.kind==='special'?[m.timing]:[]);if(current)grades.push(current);
 return grades.includes('sloppy')?'sloppy':grades.includes('clean')?'clean':grades.length?'perfect':undefined;
}
export function airTrickTimingValue(t:AirTrickState,frozen=false){
 if(t.retryReset)return frozen&&t.retryReset.releaseValue!==undefined?t.retryReset.releaseValue:t.retryReset.elapsed/t.retryReset.duration*360;
 return isExtensionAir(t.id)?t.heldTime:(frozen&&t.timing?t.releaseRotation:t.rotation)*180/Math.PI;
}
export function airTrickTimingGrade(t:AirTrickState):AirTrickTiming|null{
 if(!t.id)return null;
 const value=airTrickTimingValue(t)-(isExtensionAir(t.id)||t.retryReset?0:(airTrickTargetTurns(t)-1)*360),w=airTrickTimingWindow(t.retryReset?'backflip':t.id),epsilon=1e-9;
 if(!Number.isFinite(value)||value<w.cleanMin-w.buffer-epsilon)return null;
 // A held Christ air cannot over-rotate. Beyond its timing target it remains
 // catchable, but no longer earns clean/perfect timing.
 if((!isExtensionAir(t.id)||t.retryReset)&&value>w.cleanMax+w.buffer+epsilon)return null;
 if(Math.abs(value-(w.cleanMin+w.cleanMax)/2)<=w.perfectHalf+epsilon)return 'perfect';
 return value>=w.cleanMin-epsilon&&value<=w.cleanMax+epsilon?'clean':'sloppy';
}
export const airTrickCanCatch=(t:AirTrickState)=>airTrickTimingGrade(t)!==null;
export const airTrickReady=(t:AirTrickState)=>!t.id||t.phase==='caught';
export const airTrickLastChance=(t:AirTrickState)=>!!t.lastChance&&(t.phase==='failed'&&!!t.retryReset&&t.retryReset.releaseValue===undefined||t.phase==='retry'||t.phase==='recovering');
/** A trick started by a △ or □ that has just become a chord gives way to the chord's trick (AIR_CHORD_WINDOW). */
function chordTakesOver(t:AirTrickState,input:AirTrickInput|undefined){
 const family=t.id?AIR_TRICKS[t.id].family:null;
 if(t.phase!=='executing'||!t.id||family!=='triangle'&&family!=='square'||!input?.held||!input.id||!isChordAirTrick(input.id))return;
 const elapsed=isExtensionAir(t.id)?t.heldTime:t.rotation/airTrickRate(t.id);
 if(elapsed>AIR_CHORD_WINDOW)return;
 Object.assign(t,{id:input.id,rotation:0,heldTime:0,weight:0,autoDuration:t.catchMode==='auto'?pacedAirDuration(input.id):t.autoDuration});
}
/** An exit taken back in the air (exit-save.ts: its code made in time): the bail runs backwards to the board over
 * EXIT_SAVE `retract` s, and it's caught, a trick like any other, still to be landed. No other trick starts in what's left of the
 * air (the code's last press is no trick). False when no exit is running. */
export function saveExitAir(t:AirTrickState){
 if(t.phase!=='executing'||!isExitAir(t.id))return false;
 t.exitSave={from:t.rotation,elapsed:0};t.phase='recovering';t.recovery=0;t.timing='perfect';t.catchTurns=1;t.queuedTrick=undefined;
 t.message='SAVED · back on the board';return true;
}
export function stepAirTrick(t:AirTrickState,input:AirTrickInput|undefined,dt:number,flightTime:number,height:number,mermaidGrace=false,remainingTime=Infinity,canStart=true){
 if(t.exitSave){
  t.remainingTime=remainingTime;t.wasHeld=!!input?.held;
  if(t.phase==='recovering'&&dt>0){
   // (Quicker if the water is nearer than foreseen: back on the board before it, always.)
   t.exitSave.elapsed+=dt;const p=clamp(Math.max(t.exitSave.elapsed/EXIT_SAVE.retract,1-(remainingTime-.04)/EXIT_SAVE.retract)),e=p*p*(3-2*p);
   t.rotation=Math.max(1e-4,t.exitSave.from*(1-e));t.weight=1-e*e;
   if(p>=1){t.phase='caught';t.weight=0;t.rotation=0;(t.completed??=[]).push({id:t.id!,turns:1,timing:'perfect'});t.message='SAVED · land it';}
  }
  return;
 }
 chordTakesOver(t,input);
 // An exit plays through and holds its last pose: there is no catch, touchdown ends the ride (surf-aerial.ts).
 if(t.phase==='executing'&&isExitAir(t.id)&&dt>0){
  t.remainingTime=remainingTime;t.heldTime+=dt;t.weight=1;t.rotation=full*Math.min(.999,t.heldTime*airTrickRate(t.id!)/full);
  t.message='Exit · ride it into the water';return;
 }
 if(t.catchMode==='auto'){stepAutomaticAirTrick(t,input,dt,flightTime,height,remainingTime,canStart);return;}
 if(!(dt>0)||!Number.isFinite(dt))return;
 t.remainingTime=remainingTime;
 const held=!!input?.held,pressed=held&&!t.wasHeld;t.wasHeld=held;
 if((t.phase==='idle'||t.phase==='caught'&&t.multi)&&pressed&&input?.id){
  if((t.completed?.length??0)>=MAX_AIR_SPECIALS){t.message='Five tricks caught — land this sequence';return;}
  if(t.phase==='caught'&&(t.completed?.length??0)<SAFE_AIR_SPECIALS&&remainingTime<.5){t.message='Too close to the face — land this sequence';return;}
  if(flightTime<.16||height<.65){t.message='Need clearance — release and try again higher';return;}
  const completed=t.completed??[],multi=t.multi,retryUsed=t.retryUsed;
  Object.assign(t,createAirTrick(true,'manual'),{completed,multi,remainingTime,retryUsed,lastChance:false,retryReset:undefined,timing:undefined,catchTurns:undefined});
  t.id=input.id;t.mermaidGrace=mermaidGrace;t.phase='executing';t.message='';
 }
 if(t.phase==='executing'&&t.id){
  if(held){
   const trickDt=dt*(t.mermaidGrace?MERMAID_TRICK_SPEED:1);
   t.heldTime+=trickDt;t.weight=clamp(t.heldTime/airTrickAcquisitionTime(t.id));
   const strength=Number.isFinite(input?.strength)?clamp(input!.strength!):1;
   t.rotation+=airTrickRate(t.id)*(.8+.2*strength)*trickDt;
   t.message=airTrickCanCatch(t)?'RELEASE TO CATCH':isExtensionAir(t.id)?'Extend — then release to catch':`${Math.round(t.rotation*180/Math.PI)}° · catch near ${airTrickTargetTurns(t)*360}°${t.multi?' · max 3 rotations':''}`;
  }else{
   t.releaseRotation=t.rotation;
   const timing=airTrickTimingGrade(t);
   if(timing){t.catchTurns=airTrickTargetTurns(t);t.timing=timing;t.phase='recovering';t.recovery=0;t.message=`${timing.toUpperCase()} catch — keep your landing aligned`;}
   else{
    t.phase='failed';t.message=isExtensionAir(t.id)?'Released before extension':t.rotation<full?'Under-rotated — no catch':'Over-rotated — no catch';
    if(!t.retryUsed&&Number.isFinite(t.rotation)){
     // One urgent re-catch offer, not a second automatically credited trick.
     // Finish an under-rotation / unwind an overshoot continuously while the
     // return sweep runs. The meter rebounds now, never behind another hold.
     const turns=Math.max(1,Math.min(t.multi?3:1,Math.round(t.rotation/full))) as 1|2|3;
     const distance=isExtensionAir(t.id)?0:Math.abs(turns*full-t.rotation);
     const duration=Math.max(.48,distance/Math.max(1,airTrickRate(t.id))/.85)/(t.mermaidGrace?MERMAID_TRICK_SPEED:1);
     if(remainingTime>=duration*((AIR_TRICK_TIMING.rotation.cleanMin-AIR_TRICK_TIMING.rotation.buffer)/360)+AIR_TRICK_CATCH_TIME*airTrickPace()){
      t.retryReset={rotation:t.rotation,turns,weight:t.weight,duration,elapsed:0};
      t.recovery=0;t.lastChance=true;t.retryUsed=true;
      t.message='LAST CHANCE — press the trick button in the band to re-catch';
     }else t.message='No airtime for another catch';
    }
   }
  }
 }else if(t.phase==='recovering'){
  t.recovery+=dt;const p=clamp(t.recovery/(AIR_TRICK_CATCH_TIME*airTrickPace())),e=p*p*(3-2*p);
  t.weight=t.retryReset?0:1-e;t.rotation=isExtensionAir(t.id)?0:t.releaseRotation+(full*(t.catchTurns??1)-t.releaseRotation)*e;
  if(p>=1){
   t.phase='caught';t.weight=0;
   if(t.id)(t.completed??=[]).push({id:t.id,turns:t.catchTurns??1,timing:t.timing??'clean'});
   t.message=`${t.timing?.toUpperCase()??'CLEAN'} catch — ${t.multi?'new trick-button press or Circle grab if time allows':'land and ride out'}`;
  }
 }else if((t.phase==='failed'||t.phase==='retry')&&t.retryReset&&t.retryReset.releaseValue===undefined){
  const reset=t.retryReset;t.phase='retry';reset.elapsed+=dt;
  const p=clamp(reset.elapsed/(reset.duration*.85)),e=p*p*(3-2*p);
  t.rotation=isExtensionAir(t.id)?0:reset.rotation+(reset.turns*full-reset.rotation)*e;t.weight=reset.weight*(1-e);
  const value=airTrickTimingValue(t),timing=airTrickTimingGrade(t);
  if(pressed||value>AIR_TRICK_TIMING.rotation.cleanMax+AIR_TRICK_TIMING.rotation.buffer){
   reset.releaseValue=value;
   if(pressed&&timing){
    t.phase='recovering';t.releaseRotation=t.rotation;t.catchTurns=reset.turns;t.timing=timing;t.recovery=0;
    t.message=`${timing.toUpperCase()} re-catch — land to save your combo`;
   }else{t.phase='failed';t.lastChance=false;t.message='Last chance missed — no catch';}
  }
 }
}
/** Automatic moves have fixed animation speed. Inputs never add lift or extend flight. */
export const AUTO_AIR={inputBuffer:.25,chordGrace:.20,catchTime:.10,landingMargin:.08,minFlight:.06,minHeight:.18,rideOutBonus:.10} as const;
/** The two-button chord airs play STAB clips keyed as one 1.0 s cycle (tools/stab-tricks), so an automatic catch gives
 * them all of it: squeezed into three quarters of their turn, they played a third fast, the heelflip twice as fast
 * (user, Oct 2026: "rushing through their animations far too fast"). Their turns are a second for the same reason. */
export const CHORD_AIR_SECONDS=1.0;
const CHORD_AIR_FAMILIES:ReadonlySet<string>=new Set<AirTrickFamily>(['circle-triangle','cross-circle','square-triangle']);
export function automaticAirDuration(id:AirTrickId){
 if(CHORD_AIR_FAMILIES.has(AIR_TRICKS[id].family))return Math.max(CHORD_AIR_SECONDS,full/AIR_TRICKS[id].rate);
 return isExtensionAir(id)?.42:Math.max(.48,Math.min(.80,full/AIR_TRICKS[id].rate*.75));
}
/** An air's last trick is carried through the arc (the user, Nov 1 2026: "we fly up and then we do a back flip and the
 * surfer floats at the apex finishing the flip and then the surfer thuds down hard - we need the whole move to continue
 * through the arc"): its turn runs on to finish, caught, `lead` s before touchdown (time to line the board up for the
 * landing: "a little tricky for new users" when it was caught right at the face), never slower than `stretch` x its own
 * duration at his pace, never quicker than that pace while the air allows, and quicker if the air comes down sooner
 * than foreseen. Ask for another trick mid-turn and it goes back to his pace, making room, the ask waiting for it. */
export const AIR_TRICK_ARC={stretch:1.6,lead:.25};
/** Accept either input order and remember a short tap until the next safe start.
 * Expired ground inputs cannot turn an old power-turn hold into an aerial. */
export function bufferAirTrick(t:AirTrickState,input:AirTrickInput|undefined,dt:number){
 if(!(dt>0)||!Number.isFinite(dt))return;
 const held=!!input?.held,pressed=held&&!t.wasHeld;t.wasHeld=held;
 if(t.queuedTrick){t.queuedTrick.ttl-=dt;if(t.queuedTrick.ttl<=0)t.queuedTrick=undefined;}
 t.inputGrace=Math.max(0,(t.inputGrace??0)-dt);
 if(pressed)t.inputGrace=AUTO_AIR.chordGrace;
 if(t.inputGrace>0&&input?.id){t.queuedTrick={id:input.id,ttl:AUTO_AIR.inputBuffer};t.inputGrace=0;}
}
function stepAutomaticAirTrick(t:AirTrickState,input:AirTrickInput|undefined,dt:number,flightTime:number,height:number,remainingTime:number,canStart:boolean){
 if(!(dt>0)||!Number.isFinite(dt))return;
 t.remainingTime=remainingTime;bufferAirTrick(t,input,dt);
 if(t.queuedTrick&&canStart&&(t.phase==='idle'||t.phase==='caught')&&flightTime>=AUTO_AIR.minFlight&&height>=AUTO_AIR.minHeight){
  const id=t.queuedTrick.id,pace=airTrickPace(),duration=pacedAirDuration(id,pace);t.queuedTrick=undefined;
  if(t.multi&&(t.completed?.length??0)>=MAX_AIR_SPECIALS){t.message='Five tricks caught — land this sequence';return;}
  // The fifth is an explicit timing gamble. It cannot add lift, slow gravity,
  // or bypass the normal uncaught-trick wipeout at touchdown.
  const risk=t.multi&&(t.completed?.length??0)===SAFE_AIR_SPECIALS;
  if(!risk&&remainingTime<duration+AUTO_AIR.catchTime*pace+AUTO_AIR.landingMargin){t.message='Too low for another trick — land this air';return;}
  const completed=t.completed??[],wasHeld=t.wasHeld,multi=t.multi;
  Object.assign(t,createAirTrick(wasHeld,'auto'),{completed,multi,id,phase:'executing',remainingTime,autoDuration:duration,timing:undefined,catchTurns:undefined,inputGrace:0,retryReset:undefined,lastChance:false,arc:airTrickFeel()&&!isExtensionAir(id)?true:undefined});
 }
 if(t.phase==='executing'&&t.id){
  const pace=airTrickPace(),duration=t.autoDuration??pacedAirDuration(t.id,pace);
  t.heldTime+=dt;t.weight=clamp(t.heldTime/airTrickAcquisitionTime(t.id,pace));
  let finished=t.heldTime+1e-9>=duration,overshoot=Math.max(0,t.heldTime-duration);
  if(isExtensionAir(t.id))t.rotation=0;
  else if(t.arc!==undefined){
   // (Carried through the arc, AIR_TRICK_ARC: another trick asked for puts this one back on his pace, the ask kept.)
   if(t.queuedTrick){t.arc=false;t.queuedTrick.ttl=AUTO_AIR.inputBuffer;}
   const done=t.rotation/full,left=remainingTime-AUTO_AIR.catchTime*pace-AUTO_AIR.landingMargin;
   const spread=Math.min(1/duration,Math.max(1/(duration*AIR_TRICK_ARC.stretch),(1-done)/Math.max(left-AIR_TRICK_ARC.lead,dt)));
   const rate=t.arc?Math.max(spread,(1-done)/Math.max(left,dt)):1/duration;
   t.rotation=full*Math.min(1,done+rate*dt);finished=t.rotation>=full-1e-9;overshoot=0;
  }else t.rotation=full*clamp(t.heldTime/duration);
  // Signature holds add style time, but open automatically before the landing.
  const extend=isExtensionAir(t.id)&&input?.held&&input.id===t.id&&!t.queuedTrick&&t.heldTime<1.1&&remainingTime>.32;
  t.message=extend?'Hold for style · automatic catch':'Completing trick · automatic catch';
  if(finished&&!extend){
   t.phase='recovering';t.recovery=Math.min(dt,overshoot);t.releaseRotation=t.rotation;t.catchTurns=1;t.timing='clean';
  }
 }else if(t.phase==='recovering')t.recovery+=dt;
 if(t.phase==='recovering'){
  const amount=clamp(t.recovery/(AUTO_AIR.catchTime*airTrickPace()));t.weight=1-amount*amount*(3-2*amount);
  t.message='Catching board · release spin to line up';
  if(amount>=1){t.phase='caught';t.weight=0;(t.completed??=[]).push({id:t.id!,turns:1,timing:'clean'});t.message='Caught · tap another trick if there is time';}
 }
}

/** Replays issue the same hold/release inputs; they never set a result/pose. */
export type AirTrickDemoTiming='clean'|'perfect'|'sloppy-early'|'sloppy-late';
export function airTrickDemoInput(id:AirTrickId|null,t:AirTrickState,flightTime:number,height:number,timing:AirTrickDemoTiming='clean',turns:1|2|3=1):AirTrickInput {
 if(t.catchMode==='auto')return {id,held:!!id&&flightTime>.15&&height>.25&&t.phase==='idle'&&!t.wasHeld,strength:1};
 const start=flightTime>.32&&height>.8;
 const w=airTrickTimingWindow(id),target=(isExtensionAir(id)?0:(turns-1)*360)+(timing==='perfect'?(w.cleanMin+w.cleanMax)/2-w.perfectHalf:
  timing==='sloppy-early'?w.cleanMin-w.buffer:timing==='sloppy-late'?w.cleanMax+1e-6:w.cleanMin);
 return {id,held:!!id&&(t.phase==='idle'?start:t.phase==='executing'&&airTrickTimingValue(t)<target),strength:1};
}
