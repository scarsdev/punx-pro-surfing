import {breakPacingLayout,breakPosition,breakProgress,sampleBreak,type BreakSection} from './break-profile';
import {randomSections} from './section-callouts';
import {SECTION_CALLS} from './section-call-events';
import {LINE_SECTIONS,lineSectionShapeAt} from './line-sections';
import {waveLineSections,type WaveSettings} from './wave';
import {executionOf,maneuverClass,MANEUVER_BANDS,type Execution,type ManeuverClass,type ManeuverFamily} from './surf-wave-judging';
import type {TrickScore} from './surf-scoring';
import type {BarrelExit} from './surf-barrel';
import type {AerialGrabId} from './surf-aerial-grabs';

/** What one wave did, for the career's goal tapes (career-ladder.ts): every banked move by the judges' own class
 * (surf-wave-judging.ts), the sections ridden through and what happened in each, clean tube exits, pumps, top speed
 * and how the wave ended. Built from the ride as it happens, not from points, so the goals survive a scoring change. */
export type SectionFlag='fat'|'race'|'closeout'|'whitewater'|'backdoor'|'heavy'|'fork'|'shorebreak'|'fast-section'|'backdoor-section'|'wedge-section'|'ramp-section';
export interface RideSectionLog {index:number;label:string;flags:SectionFlag[];moves:number;tubed:boolean;wiped:boolean}
export interface RideMove {id:number;maneuver:ManeuverClass;family:ManeuverFamily;name:string;execution:Execution;
 /** The hold gauge's or an air trick's own grade, when the move has one. */timing?:string;
 rotation:number;held:number;airHeight:number;grabs:AerialGrabId[];backdoor:boolean;section:number;at:number}
/** A named stretch of the wave in wave metres (rideZones): one of the break's pacing stretches ('stretch': J-Bay's
 * Impossibles) or a section that formed on this wave (its commentator call's kind: race, mush, wedge, backdoorSection…). */
export interface RideZone {kind:string;label:string;start:number;end:number}
/** What happened in a zone the rider got to: made (rode out past its end without falling), wiped out in it, tubed in
 * it, and the moves banked in it. */
export interface RideZoneLog {kind:string;label:string;made:boolean;wiped:boolean;tubed:boolean;moves:ManeuverClass[]}
export interface RideTube {time:number;depth:number;stall:number;pumps:number;stance?:'crouch'|'noHands';backdoor:boolean;section:number}
/** made: rode it to the end of the break · wall: the pool's end or side wall · closeout: rode out a closeout clean ·
 * shorey: out of Waimea's shorebreak in time · wipeout: fell (or was swallowed). */
export type RideEnd='made'|'wall'|'closeout'|'shorey'|'wipeout';
export interface RideSummary {
 id:string;breakId:string;side:'left'|'right';board:string;height:number;perfectWave:boolean;
 moves:RideMove[];bailed:number;lames:number;perfects:number;deadCentres:number;
 tubes:RideTube[];sections:RideSectionLog[];
 /** Most sections in a row with a move banked in each and no fall, bail or Lame between them. */sectionChain:number;
 /** Most banked moves in a row with no fall, bail or Lame between them. */moveChain:number;
 pumps:number;topSpeed:number;distance:number;end:RideEnd;
 wipeout?:{reason:string;severity:number;breath:number};fork?:'inside'|'outside';
 /** The wave's named stretches and sections the rider got to (rideZones). */zones:RideZoneLog[];
 /** The judges' score for the wave (whichever scoring is live). */score:number;
 /** The session's best two waves added up after this one, as the board shows it (set by the game, a WSL heat total). */heatTotal?:number;
 /** Ridden in a heat (set by the game). */inHeat?:boolean;
 /** The heat's round when it was (0 quarterfinal, 1 semifinal, 2 final; set by the game). */round?:0|1|2;
 /** Ridden at Waimea on a day the Eddie goes (career-ladder.ts eddieDay; set by the game). */eddie?:boolean;
 /** The wave after a heavy hold-down breathed through (wipeout severity over .55, breath .5 or more; set by the game). */afterHoldDown?:boolean;
 /** C-O-M-B-O letters this wave held at its end: 5 once all are taken, none after a wipeout (set by the game). */letters?:number;
}
export interface RideStep {
 x:number;speed:number;riding:boolean;section?:{label:string;flags:SectionFlag[]};
 drive?:{releasing:boolean;work:number};exit?:BarrelExit|null;stance?:'crouch'|'noHands';backdoor?:boolean;
}
/** A pump: one release of the board's compression (surf-drive.ts) that put at least this much work (J/kg) in. */
export const RIDE_PUMP_WORK=.4;
/** Where a break has no sections of its own (the wave pool), a new one every this many metres down the line. */
export const RIDE_SECTION_METRES=60;
const FLAG_KEYS=['fat','race','closeout','whitewater','backdoor','fork','shorebreak'] as const;

/** The section of the break at x: its label and what it is (break-profile.ts sampleBreak, a section down the line from
 * line-sections.ts taking over where one is breaking). Undefined without a break profile (the pool). */
export function rideSectionAt(s:WaveSettings,x:number):RideStep['section']{
 const p=s.profile;if(!p)return undefined;
 const sample:BreakSection=sampleBreak(p,breakProgress(p,x));
 const flags:SectionFlag[]=FLAG_KEYS.filter(k=>(sample[k]??0)>.5);
 if((sample.heavy??1)>1.2)flags.push('heavy');
 const line=s.secret?undefined:lineSectionShapeAt(waveLineSections(s),x);
 if(line&&line.weight>.5){flags.push(line.section.kind==='backdoor'?'backdoor-section':line.section.kind==='wedge'?'wedge-section':line.section.kind==='ramp'?'ramp-section':'fast-section');return {label:LINE_SECTIONS.kinds[line.section.kind].label,flags};}
 return {label:sample.label,flags};
}

/** This wave's zones (RideZone): the break's pacing stretches and the sections that formed on it. None without a break
 * profile (the pool). */
export function rideZones(s:WaveSettings):RideZone[]{
 const p=s.profile;if(!p||s.secret)return [];
 const stretches=(breakPacingLayout(p)?.stretches??[]).map(z=>({kind:'stretch',label:z.stretch.label.split(' · ')[0],start:breakPosition(p,z.from),end:breakPosition(p,z.to)}));
 return [...stretches,...randomSections(p,s).map(c=>({kind:c.kind,label:SECTION_CALLS[c.kind].name,start:c.start,end:c.end}))];
}
export interface RideStart {id:string;breakId:string;side:'left'|'right';board:string;height:number;x:number;perfectWave?:boolean;zones?:readonly RideZone[]}
export function createRideLog(){
 let ride:RideStart|undefined,moves:RideMove[]=[],tubes:RideTube[]=[],sections:RideSectionLog[]=[],seen=new Set<number>(),exits=new Set<number>();
 let bailed=0,lames=0,perfects=0,deadCentres=0,pumps=0,topSpeed=0,lastX=0,poolStart=0;
 let moveRun=0,moveChain=0,sectionRun=0,sectionChain=0,runLast=-1;
 let zones:{zone:RideZone;log:RideZoneLog;entered:boolean}[]=[];
 let cur=-1,strokeFrom=NaN,wasReleasing=false,fork:'inside'|'outside'|undefined,wipeout:RideSummary['wipeout'],pendingEnd:RideEnd|undefined;
 const current=()=>cur>=0?sections[cur]:undefined;
 const breakRun=()=>{moveRun=0;sectionRun=0;runLast=-1;};
 // Back into a section already ridden (a cutback over its edge) is the same section again, not a new one.
 function enter(label:string,flags:SectionFlag[]){const known=sections.findIndex(x=>x.label===label);if(known>=0){cur=known;return;}sections.push({index:sections.length,label,flags,moves:0,tubed:false,wiped:false});cur=sections.length-1;}
 function bank(card:TrickScore,step:RideStep,at:number){
  const cls=maneuverClass(card),section=current()?.index??0;
  const grabs=(card.moves??[]).flatMap(m=>m.kind==='grab'?[m.id]:[]);
  moves.push({id:card.id,maneuver:cls,family:MANEUVER_BANDS[cls].family,name:card.name,execution:executionOf(card,cls),timing:typeof card.timing==='string'?card.timing:undefined,
   rotation:card.rotation,held:card.held,airHeight:card.airHeight??0,grabs,backdoor:!!card.backdoor||!!step.backdoor&&card.kind==='barrel',section,at});
  if(card.timing==='perfect')perfects++;
  const s=current();if(s)s.moves++;
  for(const z of zones)if(z.entered&&!z.log.made&&lastX<=z.zone.end)z.log.moves.push(cls);
  moveRun++;moveChain=Math.max(moveChain,moveRun);
  // The next section on continues the run; one skipped (nothing banked in it) starts a new one; a move back in a
  // section already in the run (a cutback) keeps it going.
  if(section>runLast||runLast<0){sectionRun=runLast>=0&&section===runLast+1?sectionRun+1:1;runLast=section;}
  sectionChain=Math.max(sectionChain,sectionRun);
 }
 return {
  get active(){return !!ride;},
  /** A new wave. Anything logged for an unfinished one is dropped (a skipped wave earns nothing). */
  begin(start:RideStart){
   ride={...start};moves=[];tubes=[];sections=[];seen=new Set();exits=new Set();
   bailed=lames=perfects=deadCentres=pumps=topSpeed=0;lastX=poolStart=start.x;cur=-1;breakRun();moveChain=sectionChain=0;
   strokeFrom=NaN;wasReleasing=false;fork=undefined;wipeout=undefined;pendingEnd=undefined;
   zones=(start.zones??[]).map(zone=>({zone,entered:false,log:{kind:zone.kind,label:zone.label,made:false,wiped:false,tubed:false,moves:[]}}));
  },
  /** The way the wave is being ridden, changed after it began: an A-frame's shoulder can still be switched on the drop
   * (a-frame-mirror.ts shoulderChoiceOpen), and the ride is the way it went, not the way it was set up. */
  side(side:'left'|'right'){if(ride)ride.side=side;},
  /** Once per simulation step while the wave is under way, with the moves that settled this step. */
  step(step:RideStep,cards:readonly TrickScore[],at=0){
   if(!ride)return;
   if(step.riding){
    const label=step.section?.label??`Section ${Math.floor(Math.max(0,step.x-poolStart)/RIDE_SECTION_METRES)+1}`;
    const last=current();
    if(!last||last.label!==label)enter(label,step.section?.flags??[]);
    else for(const f of step.section?.flags??[])if(!last.flags.includes(f))last.flags.push(f);
    if(Number.isFinite(step.speed))topSpeed=Math.max(topSpeed,step.speed);
    if(Number.isFinite(step.x))lastX=step.x;
    for(const z of zones){if(!z.entered&&lastX>=z.zone.start)z.entered=true;if(z.entered&&!z.log.made&&!z.log.wiped&&lastX>z.zone.end)z.log.made=true;}
   }
   for(const card of cards){
    if(card.status==='building'||seen.has(card.id)&&card.status==='banked')continue;
    if(card.status==='banked'){seen.add(card.id);bank(card,step,at);}
    else{bailed++;if(card.lame)lames++;breakRun();}
   }
   if(step.drive){
    if(step.drive.releasing&&!wasReleasing)strokeFrom=step.drive.work;
    if(!step.drive.releasing&&wasReleasing&&step.drive.work-strokeFrom>=RIDE_PUMP_WORK)pumps++;
    wasReleasing=step.drive.releasing;
   }
   const exit=step.exit;
   if(exit&&!exits.has(exit.id)){
    exits.add(exit.id);
    // Only exits the scoring banked as a clean barrel count (surf-scoring.ts).
    if(cards.some(c=>c.kind==='barrel'&&c.status==='banked')){
     const s=current();if(s)s.tubed=true;
     for(const z of zones)if(z.entered&&!z.log.made&&lastX<=z.zone.end+5)z.log.tubed=true;
     tubes.push({time:exit.time,depth:exit.depth,stall:exit.stallTime,pumps:exit.pumpCycles,stance:step.stance,backdoor:cards.some(c=>c.kind==='barrel'&&!!c.backdoor),section:s?.index??0});
    }
   }
  },
  /** The hold gauge's dead centre (surf-hold-gauge-hud.ts). */
  deadCentre(){if(ride)deadCentres++;},
  fork(path:'inside'|'outside'|null|undefined){if(ride&&path)fork=path;},
  /** The wave ended a particular way (the pool's wall, a closeout ridden out, the shorey). */
  ended(end:Exclude<RideEnd,'wipeout'|'made'>){if(ride)pendingEnd=end;},
  wipedOut(reason:string,severity:number,breath:number){
   if(!ride)return;wipeout={reason,severity,breath};const s=current();if(s)s.wiped=true;breakRun();
   for(const z of zones)if(z.entered&&!z.log.made)z.log.wiped=true;
  },
  /** The wave so far, still being ridden, read as if it ended in a fall now: what it has already made for certain
   * (the next-objective bar moves on mid-wave: the user, Nov 26 2026). Nothing is ended. */
  peek():RideSummary|undefined{
   if(!ride)return;const r=ride;
   return {id:r.id,breakId:r.breakId,side:r.side,board:r.board,height:r.height,perfectWave:!!r.perfectWave,
    moves,bailed,lames,perfects,deadCentres,tubes,sections,sectionChain,moveChain,pumps,topSpeed,distance:Math.max(0,lastX-r.x),
    end:'wipeout',fork,zones:zones.filter(z=>z.entered).map(z=>z.log),score:0};
  },
  /** The wave is over: its summary, and the log stands idle until the next begin. */
  finish(score:number,reason?:string,severity=0,breath=0):RideSummary|undefined{
   if(!ride)return;
   if(reason&&!wipeout)this.wipedOut(reason,severity,breath);
   // Ridden to the end of the wave: whatever it ended in was made too (the last stretch runs to the end).
   if(!wipeout)for(const z of zones)if(z.entered&&!z.log.wiped)z.log.made=true;
   const r=ride;ride=undefined;
   return {id:r.id,breakId:r.breakId,side:r.side,board:r.board,height:r.height,perfectWave:!!r.perfectWave,
    moves,bailed,lames,perfects,deadCentres,tubes,sections,sectionChain,moveChain,pumps,topSpeed,distance:Math.max(0,lastX-r.x),
    end:wipeout?'wipeout':pendingEnd??'made',wipeout,fork,zones:zones.filter(z=>z.entered).map(z=>z.log),score:Number.isFinite(score)?score:0};
  },
 };
}
export type RideLog=ReturnType<typeof createRideLog>;
