import type {TrickScore} from './surf-scoring';
import {gradeManeuver,maneuverClass,type ManeuverClass} from './surf-wave-judging';
import {RIDE_SECTION_METRES} from './ride-log';

/**
 * The flow meter (user's v1 scope, Oct 16 2026): a bar that moves both ways. Flowing surfing heats it (perfect moves,
 * new kinds of move, sections linked, risky lines, clean tube exits); mistakes cool it (speed stalls, wasted pumps, the
 * same move back to back, sloppy landings, a wipeout). Its zone, COLD → WARM → HOT → ON FIRE, changes how the ride
 * feels: a tighter perfect window on the hold gauges, a multiplier on arcade points, and the specials it opens (the tube
 * stall from WARM, the super air from HOT; user, Oct 16: "barrel stall needs Warm or above").
 *
 * Flow demerits are in-wave and touch only this meter and the arcade points. The judges never see it: their marks come
 * from the moves themselves (surf-wave-judging.ts), and heat penalties (interference, drop-ins) are their own system.
 * The meter carries from wave to wave through a session; a new session starts it COLD.
 */
export type FlowZone='cold'|'warm'|'hot'|'fire';
export interface FlowZoneRule {id:FlowZone;label:string;
 /** Where the zone starts on the bar (0-1). */from:number;
 /** Arcade points multiplier (surf-scoring.ts). Never judge marks. */points:number;
 /** The hold gauges' PERFECT band as a share of its full width (surf-hold-gauge.ts): hotter is tighter. */perfectWindow:number;
 /** What the zone gives, for the HUD. */perk:string}
export const FLOW_ZONES:readonly FlowZoneRule[]=[
 {id:'cold',label:'COLD',from:0,points:1,perfectWindow:1,perk:'PERFECT MOVES HEAT IT'},
 {id:'warm',label:'WARM',from:.25,points:1.25,perfectWindow:.9,perk:'TUBE STALL ON · ×1.25 PTS'},
 {id:'hot',label:'HOT',from:.5,points:1.5,perfectWindow:.8,perk:'SUPER AIR READY · ×1.5 PTS'},
 {id:'fire',label:'ON FIRE',from:.8,points:2,perfectWindow:.7,perk:'TWO SUPER AIRS · ×2 PTS'},
];
/** The zone each special needs. */
export const FLOW_SPECIALS={tubeStall:'warm',superAir:'hot'} as const satisfies Record<string,FlowZone>;

/** Fills and drains, in shares of the bar (before difficulty). Small/medium/large demerits per the scope. */
export const FLOW={
 /** A move's fill per point of its judged grade (0-10, surf-wave-judging.ts gradeManeuver): perfect, then clean. Sloppy
  * moves add nothing. */
 perfectPerGrade:.025,cleanPerGrade:.01,
 /** A kind of move not yet done this wave (bottom turns are the joins between moves, not a kind). */variety:.03,
 /** On into a new section with a move banked in the last one, and no stall or mistake in it. */linkedSection:.05,
 /** A tube ridden out clean, plus up to `deepBarrel` more for how deep it was ridden. */cleanExit:.05,deepBarrel:.06,
 /** A late drop (popped between the sweet spot and the latest catchable pop): up to this much. */lateTakeoff:.06,
 /** Each second riding a closeout section under control, up to `closeoutPerWave` a wave. */closeoutPerSecond:.02,closeoutPerWave:.06,
 /** Riding alongside dolphins, whales or turtles (wildlife, not built yet). */wildlife:.03,
 stall:.04,mistimedPump:.03,repeat:.04,sloppy:.1,hazard:.1,wipeout:.35,dropIn:.35,
 /** What one super air spends: about a zone, so HOT gives one and ON FIRE two in a row. */superAirCost:.3,
} as const;
/** A speed stall: on the face (not in the tube or the air) below `speed` m/s for `seconds`; it can't count again until
 * back above `rearm`, and not in the first `grace` seconds after the pop. */
export const FLOW_STALL={speed:4,seconds:.6,rearm:5.5,grace:1.5} as const;
/** A wasted pump: a stroke that loaded at least `minLoad` (surf-drive.ts charge) and put back under `maxReturn` of it as
 * work, ended on the face below `maxSpeed` m/s (above it the drive tops out on purpose). */
export const FLOW_PUMP={minLoad:2,maxReturn:.12,maxSpeed:11} as const;

/** Difficulty scales the fills and the drains. */
export const FLOW_DIFFICULTY={
 easy:{fill:1.3,drain:.75,label:'FILLS FAST'},
 medium:{fill:1,drain:1,label:'STANDARD'},
 hard:{fill:.8,drain:1.25,label:'COOLS FAST'},
} as const;
export type FlowDifficulty=keyof typeof FLOW_DIFFICULTY;
export const isFlowDifficulty=(value:unknown):value is FlowDifficulty=>value==='easy'||value==='medium'||value==='hard';
export function readFlowDifficulty():FlowDifficulty{
 try{const query=new URLSearchParams(location.search).get('difficulty');if(isFlowDifficulty(query))return query;
 const saved=localStorage.getItem('wave-warriors-flow-difficulty');if(isFlowDifficulty(saved))return saved;}catch{}
 return 'easy';
}
export function saveFlowDifficulty(value:FlowDifficulty){try{localStorage.setItem('wave-warriors-flow-difficulty',value);}catch{}}

export type FlowEventKind='perfect'|'clean'|'variety'|'linked'|'tube-exit'|'late-takeoff'|'closeout'|'wildlife'|'bonus'
 |'stall'|'mistimed-pump'|'repeat'|'sloppy'|'lame'|'hazard'|'wipeout'|'drop-in';
/** One change to the meter: `amount` is the signed change actually applied (after difficulty and the bar's ends);
 * `demerit` marks a mistake even when an empty bar had nothing left to take. */
export interface FlowEvent {kind:FlowEventKind;amount:number;label:string;demerit:boolean;moveId?:number}
export interface FlowStepInput {
 dt:number;
 /** On the wave and in control (popped up, not wiped out). */riding:boolean;
 grounded:boolean;inBarrel:boolean;speed:number;x:number;
 /** The section under the rider (ride-log.ts rideSectionAt); none where the break has no sections (the pool). */
 section?:{label:string;flags:readonly string[]};
 /** The board's pump stroke (surf-drive.ts). */drive?:{releasing:boolean;charge:number;work:number};
}

const unit=(n:number)=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
const NONE:readonly FlowEvent[]=Object.freeze([]);
export function flowZoneAt(heat:number):FlowZoneRule{
 let zone=FLOW_ZONES[0];for(const z of FLOW_ZONES)if(unit(heat)>=z.from)zone=z;return zone;
}
const zoneIndex=(id:FlowZone)=>FLOW_ZONES.findIndex(z=>z.id===id);
const reaches=(heat:number,id:FlowZone)=>zoneIndex(flowZoneAt(heat).id)>=zoneIndex(id);
/** How late a drop was: 0 at the takeoff window's sweet spot (or earlier), 1 at its latest catchable pop
 * (surf-takeoff.ts takeoffWindow; `gap` is the board's distance ahead of the lip at the pop). */
export function takeoffLateness(gap:number,w:{late:number;sweet:number}){
 if(!Number.isFinite(gap)||!(w.sweet>w.late))return 0;
 return unit((w.sweet-gap)/(w.sweet-w.late));
}

export function createFlowmeter(difficulty:FlowDifficulty='easy'){
 let heat=0,revision=0,superAirsUsed=0;
 let change:'reset'|'practice'|'spent'='reset';
 // This wave: the moves already counted, the kinds done, the last kind (for back to back), and the section ridden.
 let seen=new Set<number>(),kinds=new Set<ManeuverClass>(),lastKind:string|undefined;
 let section:{label:string;moves:number;clean:boolean}|undefined,sectionsSeen=new Set<string>(),startX=NaN;
 let ridingTime=0,slowTime=0,stalled=false,closeoutTime=0,closeoutPaid=0,wiped=false,tookOff=false;
 let stroke:{load:number;work:number}|undefined,wasReleasing=false,lastCharge=0;
 function apply(kind:FlowEventKind,raw:number,label:string,moveId?:number):FlowEvent|undefined{
  const d=FLOW_DIFFICULTY[difficulty],next=unit(heat+raw*(raw>0?d.fill:d.drain)),amount=next-heat;
  heat=next;
  // A demerit on an empty bar still shows: it is the mistake the player needs to see.
  if(amount===0&&raw>=0)return;
  return {kind,amount,label,demerit:raw<0,...(moveId!==undefined?{moveId}:{})};
 }
 const out=(...events:(FlowEvent|undefined)[])=>events.filter((e):e is FlowEvent=>!!e);
 // step() runs every simulation step: nothing is allocated unless something happened.
 const add=(list:FlowEvent[]|undefined,e:FlowEvent|undefined)=>{if(e)(list??=[]).push(e);return list;};
 let poolIndex=-1,poolLabel='';
 function spoil(){if(section)section.clean=false;}
 function nextWave(){
  superAirsUsed=0;seen=new Set();kinds=new Set();lastKind=undefined;section=undefined;sectionsSeen=new Set();startX=NaN;poolIndex=-1;
  ridingTime=slowTime=closeoutTime=closeoutPaid=0;stalled=wiped=tookOff=false;stroke=undefined;wasReleasing=false;lastCharge=0;
 }
 return {
  get difficulty(){return difficulty;},
  setDifficulty(value:FlowDifficulty){difficulty=value;},
  /** The bar in HUD units: 0-100. */get capacity(){return 100;},get points(){return heat*100;},
  get ratio(){return heat;},get zone(){return flowZoneAt(heat);},
  /** Arcade points multiplier for moves banked now. */get multiplier(){return flowZoneAt(heat).points;},
  /** The hold gauges' PERFECT band share now (surf-hold-gauge.ts setPerfectWindowScale). */get perfectWindow(){return flowZoneAt(heat).perfectWindow;},
  get tubeStallUnlocked(){return reaches(heat,FLOW_SPECIALS.tubeStall);},
  /** A super air is available: the next air launched is one (surf-super-air.ts). */
  get ready(){return reaches(heat,FLOW_SPECIALS.superAir);},
  get superAirsUsed(){return superAirsUsed;},get revision(){return revision;},get change(){return change;},
  /** A move settled (banked, bailed or a Lame), each id once: ride-out bonuses re-send a banked card. Bails that come
   * with a wipeout are left to the wipeout's own demerit. */
  move(card:TrickScore):readonly FlowEvent[]{
   if(card.status==='building'||seen.has(card.id))return NONE;
   seen.add(card.id);
   if(card.status==='bailed'){if(!card.lame)return NONE;spoil();lastKind=undefined;return out(apply('lame',-FLOW.sloppy,'LAME',card.id));}
   const kind=maneuverClass(card),graded=gradeManeuver(card),join=kind==='bottom-turn';
   // (A bottom turn is the join between moves, not a move: no heat, no PERFECT or CLEAN; surf-scoring.ts join.)
   if(join)return NONE;
   if(section)section.moves++;
   // The same kind straight after itself (a bottom turn between doesn't break it): no heat, a small demerit. (Face and
   // tube tricks are told apart by name: a head stand then a dark slide is no repeat.)
   const repeatKey=kind==='face-trick'||kind==='tube-trick'?`${kind}:${card.name}`:kind;
   if(!join&&repeatKey===lastKind)return out(apply('repeat',-FLOW.repeat,'REPEAT',card.id));
   if(!join)lastKind=repeatKey;
   const events:(FlowEvent|undefined)[]=[];
   if(graded.execution==='perfect')events.push(apply('perfect',FLOW.perfectPerGrade*graded.grade,'PERFECT',card.id));
   else if(graded.execution==='clean')events.push(apply('clean',FLOW.cleanPerGrade*graded.grade,'CLEAN',card.id));
   else{spoil();if(graded.family==='air')events.push(apply('sloppy',-FLOW.sloppy,'SLOPPY LANDING',card.id));}
   if(!join&&!kinds.has(kind)){kinds.add(kind);events.push(apply('variety',FLOW.variety,'NEW MOVE'));}
   // Barrels bank only on a clean exit (surf-scoring.ts).
   if(graded.family==='barrel')events.push(apply('tube-exit',FLOW.cleanExit+FLOW.deepBarrel*unit(card.depth??0),'CLEAN EXIT'));
   return out(...events);
  },
  /** The drop was made: `lateness` from takeoffLateness. Once a wave. */
  takeoff(lateness:number):readonly FlowEvent[]{
   if(tookOff)return NONE;tookOff=true;
   return unit(lateness)>.25?out(apply('late-takeoff',FLOW.lateTakeoff*unit(lateness),'LATE DROP')):NONE;
  },
  /** Once a simulation step while the wave is being ridden: sections, speed stalls, pump strokes, closeout lines. */
  step(s:FlowStepInput):readonly FlowEvent[]{
   if(!s.riding||!(s.dt>0)){slowTime=0;stroke=undefined;wasReleasing=false;return NONE;}
   let events:FlowEvent[]|undefined;
   ridingTime+=s.dt;
   if(!Number.isFinite(startX))startX=s.x;
   let label=s.section?.label;
   if(label===undefined){const i=Math.floor(Math.max(0,s.x-startX)/RIDE_SECTION_METRES);if(i!==poolIndex){poolIndex=i;poolLabel=`Section ${i+1}`;}label=poolLabel;}
   if(section?.label!==label){
    // Back into a section already ridden (a cutback over its edge) isn't a new one.
    if(!sectionsSeen.has(label)){
     if(section&&section.moves>0&&section.clean)events=add(events,apply('linked',FLOW.linkedSection,'LINKED'));
     sectionsSeen.add(label);section={label,moves:0,clean:true};
    }else section={label,moves:0,clean:false};
   }
   const onFace=s.grounded&&!s.inBarrel;
   if(onFace&&ridingTime>FLOW_STALL.grace){
    if(s.speed<FLOW_STALL.speed){slowTime+=s.dt;if(slowTime>=FLOW_STALL.seconds&&!stalled){stalled=true;spoil();events=add(events,apply('stall',-FLOW.stall,'STALL'));}}
    else{slowTime=0;if(s.speed>FLOW_STALL.rearm)stalled=false;}
   }else slowTime=0;
   if(s.section?.flags.includes('closeout')&&s.grounded&&s.speed>FLOW_STALL.speed&&closeoutPaid<FLOW.closeoutPerWave){
    closeoutTime+=s.dt;
    if(closeoutTime>=1){closeoutTime-=1;const more=Math.min(FLOW.closeoutPerSecond,FLOW.closeoutPerWave-closeoutPaid);closeoutPaid+=more;events=add(events,apply('closeout',more,'CLOSEOUT LINE'));}
   }
   const d=s.drive;
   if(d){
    if(d.releasing&&!wasReleasing)stroke={load:Math.max(lastCharge,d.charge),work:d.work};
    if(!d.releasing&&wasReleasing&&stroke){
     const returned=(d.work-stroke.work)/Math.max(1e-6,stroke.load);
     if(onFace&&stroke.load>=FLOW_PUMP.minLoad&&returned<FLOW_PUMP.maxReturn&&s.speed<FLOW_PUMP.maxSpeed){spoil();events=add(events,apply('mistimed-pump',-FLOW.mistimedPump,'WASTED PUMP'));}
     stroke=undefined;
    }
    wasReleasing=d.releasing;lastCharge=d.charge;
   }
   return events??NONE;
  },
  /** Fell. Once a wave; a big cut, never all of it. */
  wipeout():readonly FlowEvent[]{if(wiped)return NONE;wiped=true;spoil();lastKind=undefined;return out(apply('wipeout',-FLOW.wipeout,'WIPEOUT'));},
  /** Hit a jellyfish or the like (hazards: not built yet). */
  hazard(label='HAZARD'):readonly FlowEvent[]{spoil();return out(apply('hazard',-FLOW.hazard,label));},
  /** Rode alongside dolphins, whales or turtles (wildlife: not built yet). */
  wildlife(label='WILDLIFE',scale=1):readonly FlowEvent[]{return out(apply('wildlife',FLOW.wildlife*Math.max(0,scale),label));},
  /** A goal's reward (C-O-M-B-O complete: timed-run.ts): `amount` of the bar, before difficulty. */
  bonus(label:string,amount:number):readonly FlowEvent[]{return amount>0&&Number.isFinite(amount)?out(apply('bonus',amount,label)):NONE;},
  /** Dropped in on a rival. The heat's own penalty is separate (surf-heat-priority.ts). */
  dropIn():readonly FlowEvent[]{spoil();return out(apply('drop-in',-FLOW.dropIn,'DROP-IN'));},
  fillForPractice(){heat=1;change='practice';revision++;},
  /** A super air launched: spends about a zone. */
  consume(){if(!reaches(heat,FLOW_SPECIALS.superAir))return false;heat=unit(heat-FLOW.superAirCost);superAirsUsed++;change='spent';revision++;return true;},
  /** A new wave in the same session: the heat carries; this wave's moves, sections and timers start again. */
  nextWave,
  /** A new session: COLD again. */
  reset(){heat=0;nextWave();change='reset';revision++;},
 };
}
export type Flowmeter=ReturnType<typeof createFlowmeter>;
