import {createFlowWindow,stepFlowWindow,flowSection} from './surf-flow';
import {FACE_TRICKS} from './surf-face-trick';
import type {ArcMoveId} from './surf-arc-moves';
import {SCORE_DIFFICULTY as D,createScoreDiscipline,createRideScoreTelemetry,formulaPoints,type ScoreBasis,type ScoreFactors} from './surf-score-formula';
import {scoreForPlaystyle,type SurfPlaystyle} from './surf-playstyle';
import {barrelDisciplinePoints,type BarrelRhythm} from './surf-barrel';
import {isExtensionAir} from './surf-air-tricks';
import {isLipBlast,tailFlairActive,type TailFlairState} from './surf-tail-flair';
import {qualifiesForMermaidKiss,MERMAID_KISS_POINTS} from './surf-mermaid-reward';
import {isDynamic} from './surf-dynamics';
import type {SurfMotion} from './surf-motion';
import {grabLabel,type AerialGrabId} from './surf-aerial-grabs';
import {SUPER_AIR,cleanSuperAirContact} from './surf-super-air';
import {AUTO_AIR,AIR_TRICKS,airMoveLabel,airTrickTargetTurns,airSequenceTiming,type AirMove,type AirTrickId,type AirTrickTiming} from './surf-air-tricks';
import {createSurfCombo} from './surf-combo';
import {squareArcMeterState,squareArcMultiplier,squareArcTiming,type SquareArcMeterState,type SquareArcTiming} from './surf-arc-meter';
import {cutbackHoldMeter} from './surf-cutback';
import {isFrontsideReentry,isFrontsideSnap,isGaugedReentry,reentryHoldMeter,reentryPressMeter,snapHoldMeter} from './surf-frontside-snap';
import {tailslideHoldMeter} from './surf-backside-reo';
import {HOLD_GAUGES,LAME} from './surf-hold-gauge';
import type {Execution,ManeuverClass} from './surf-wave-judging';

export const PERFORMANCE_RATINGS=['kookin','who cares','yeah bruh','sick bruh','wow dawg'] as const;
export type ScoreKind='turn'|'air'|'barrel';
export interface TrickScore {
 id:number;kind:ScoreKind;name:string;points:number;quality:number;tier:number;
 rating:typeof PERFORMANCE_RATINGS[number];status:'building'|'banked'|'bailed';
 detail:string;duration:number;held:number;rotation:number;landingAngle:number|null;
 provisional?:boolean;rawPoints?:number;rideOutBonus?:number;superAir?:boolean;multiplier?:number;hiddenPath?:boolean;mermaidBonus?:number;
 /** A barrel entered through a double-up's back door (break-pacing.ts): BACKDOOR_BONUS. */backdoor?:boolean;
 timing?:AirTrickTiming|SquareArcTiming|'spun';moves?:readonly AirMove[];
 /** A gauged move held past its last sloppy (surf-hold-gauge.ts): points taken off (`points` negative), the combo ended. */
 lame?:boolean;
 /** A Lame's move, by its own name (the HUD shows which move was lame). */
 lameOf?:string;
 /** A plain bottom turn: the join between moves, not a move (the user, Oct 26 2026: "lets not note bottom turns as a
  * move at all", after they were called perfect): no points, not counted or the last move, not in the combo, the HUD
  * or the flow meter's heat; still the judges' and the ride log's. */
 join?:boolean;
 basis?:ScoreBasis;factors?:ScoreFactors;airHeight?:number;barrelRiskBase?:number;
 /** For the judges (surf-wave-judging.ts): the kind of move, an authored execution (CPU rides), ride time when it banked,
  * the wave's height, a barrel's depth and time near its limit, and a Plan B move performed but lost to a wipeout. */
 maneuver?:ManeuverClass;execution?:Execution;at?:number;waveHeight?:number;depth?:number;riskSeconds?:number;flowLost?:boolean;
 /** A barrel's tube rhythm (tube-rhythm.ts): how well its prompts were hit (0-1), how many, the hardest level. */
 rhythm?:{accuracy:number;judged:number;level:number};
 /** The flow meter's zone multiplier on this move's arcade points when it banked (surf-flowmeter.ts). Never judge marks. */
 flowMultiplier?:number;
}
const clamp=(n:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(n)?n:lo));
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
const degrees=(n:number)=>n*180/Math.PI;
export const performanceTier=(quality:number)=>quality<.20?0:quality<.42?1:quality<.65?2:quality<.84?3:4;
type Result=Omit<TrickScore,'id'|'tier'|'rating'|'points'>&{points?:number};
function card(result:Result,id=0):TrickScore{
 const quality=clamp(result.quality),tier=performanceTier(quality);
 // Standalone maneuvers and authored CPU moves use the same formula, with
 // neutral flow until a real ride supplies continuous telemetry and history.
 const factors=result.factors??(result.basis?{...createScoreDiscipline().factors(result as TrickScore),tracked:false}:undefined);
 const points=factors&&result.status!=='bailed'?formulaPoints(factors)*(result.multiplier??1):result.points??0;
 return {...result,...(factors?{factors}:{}),id,quality,tier,rating:PERFORMANCE_RATINGS[tier],points:Math.max(0,Math.round(points))};
}

export interface TurnPerformance {duration:number;arc:number;bank:number;slip:number;entrySpeed:number;exitSpeed:number;power:number;grab:number;minU:number;maxU:number;timing?:SquareArcTiming}
export function scoreTurn(t:TurnPerformance):TrickScore {
 const power=t.power>=.12,grab=t.grab>=.12;
 const arc=clamp(Math.abs(degrees(t.arc)),0,270);
 const retention=clamp(t.exitSpeed/Math.max(1,t.entrySpeed));
 const control=1-clamp(t.slip/.7),commitment=clamp((arc-25)/110);
 const quality=.3*control+.30*clamp((retention-.4)/.6)+.25*commitment+.15*clamp(t.bank/.55);
 const bottom=t.minU<.19;
 const name=power?(arc>=150?'Roundhouse cutback':'Power carve'):grab?(bottom?'Grab-rail bottom turn':'Grab-rail carve'):bottom?'Bottom turn':t.maxU>.224?'Top carve':'Face carve';
 const maneuver:ManeuverClass=power?(arc>=150?'roundhouse':'power-carve'):grab?'grab-rail':bottom?'bottom-turn':t.maxU>.224?'top-carve':'face-carve';
 const timingMultiplier=power?squareArcMultiplier(t.timing):1;
 const timingText=t.timing?` · ${t.timing[0].toUpperCase()}${t.timing.slice(1)} release`:'';
 const difficulty=(power?D.powerCarve:grab?D.grabRail:D.turn)+arc*D.arcDegree+Math.min(5,t.duration)*D.turnSecond;
 return card({basis:{difficulty,input:clamp(t.bank/.65),risk:clamp((t.maxU-.2)/.085),fullness:quality,section:'wall'},kind:'turn',name,maneuver,quality,status:'building',duration:t.duration,held:Math.max(t.power,t.grab),rotation:arc,landingAngle:null,
  ...(t.timing?{timing:t.timing,multiplier:timingMultiplier}:{}),
  detail:`${t.duration.toFixed(1)} s arc · ${Math.round(arc)}° · ${Math.round(retention*100)}% speed kept${timingText}`});
}


/** How far round each □ + △ turn move carries the board (deg), for its card. */
const ARC_ROTATION:Record<ArcMoveId,number>={gouge:125,'revert-cutback':360,rebound:360,'tail-chuck':160,'layback-slide':210};
/** The kind of lip move a tail flair is, for the judges (surf-wave-judging.ts). */
function flairManeuver(f:TailFlairState,name:string):ManeuverClass{
 // A snap the game calls a tail release (every frontside snap since its own hold gauge) is judged as one.
 if(f.mode==='release')return f.release===false||isFrontsideReentry(f)?'re-entry':/tail release/i.test(name)?'tail-release':'snap';
 const kinds:Partial<Record<NonNullable<TailFlairState['mode']>,ManeuverClass>>={carve360:'carving-360',reo:'tail-release',cutback:f.speedCarve?'speed-carve':'cutback',floater:'floater',closeout:'closeout-turn',snap:'snap',blast:'tail-blast'};
 if(f.mode==='arc'&&f.arcMove)return f.arcMove;
 if(f.mode==='face'&&f.faceTrick)return f.faceTrick==='chop-hop'?'chop-hop':FACE_TRICKS[f.faceTrick].where==='tube'?'tube-trick':'face-trick';
 return (f.mode&&kinds[f.mode])||'tail-flair';
}
export function scoreTailFlair(f:TailFlairState):TrickScore{const card=tailFlairCard(f);return {...card,maneuver:flairManeuver(f,card.name)};}
function tailFlairCard(f:TailFlairState):TrickScore{
 // A □ + △ turn move (surf-arc-moves.ts): graded by the speed he brought into it.
 if(f.mode==='arc'&&f.arcMove){const t=FACE_TRICKS[f.arcMove],entry=f.startSpeed??f.entrySpeed,execution=entry>=10?'perfect':entry>=7.5?'clean':'sloppy';
  return card({basis:{difficulty:D.tailFlair+t.difficulty,input:1,risk:.35,fullness:1,section:'wall'},kind:'turn',name:t.name,quality:execution==='perfect'?.95:execution==='clean'?.85:.6,execution,status:'building',duration:f.slideTime,held:f.slideTime,rotation:ARC_ROTATION[f.arcMove],landingAngle:null,
   detail:`${Math.round(entry*3.6)} km/h in · ${f.phase==='landed'?'Rode it out':'Ride it out to bank'}`});}
 if(f.mode==='face'&&f.faceTrick){const t=FACE_TRICKS[f.faceTrick];
  return card({basis:{difficulty:D.tailFlair+t.difficulty,input:1,risk:.2,fullness:1,section:'wall'},kind:'turn',name:t.name,quality:.85,status:'building',duration:f.slideTime,held:f.slideTime,rotation:0,landingAngle:null,
   detail:`Held on the face · ${f.phase==='landed'?'Rode it out':'Hold it to bank'}`});}
 if(f.mode==='carve360')return card({basis:{difficulty:D.tailFlair+520,input:1,risk:.45,fullness:1,section:'wall'},kind:'turn',name:'Carving 360',quality:.9,status:'building',duration:f.slideTime,held:f.slideTime,rotation:360,landingAngle:null,
   detail:`Carried round by the lip · ${f.phase==='landed'?'Rode it out':'Ride it out to bank'}`});
 // Named for the trick feed; values reuse the snap's until scoring is redesigned.
 // The backside tailslide's Triangle hold (HOLD_GAUGES.tailslide) boosts or costs it like the snap's.
 if(f.mode==='reo'){
  const timing=f.timing==='lame'||f.timing==='spun'?undefined:f.timing;
  return card({basis:{difficulty:D.tailFlair+300,input:1,risk:.3,fullness:1,section:'wall'},kind:'turn',name:(f.extra??0)>.3?'Backside fin blast to tailslide':'Backside fin blast',
   quality:timing==='perfect'?.95:timing==='sloppy'?.6:.85,...(timing?{timing,multiplier:squareArcMultiplier(timing)}:{}),status:'building',duration:f.slideTime,held:f.slideTime,rotation:180+Math.round((f.extra??0)*180/Math.PI),landingAngle:null,
   detail:`${timing==='perfect'?'Tail slid in the lip, timed':timing==='sloppy'?((f.held??0)<HOLD_GAUGES.tailslide.good?'Let go too soon · barely slid':'Held too long · stalled in the lip'):(f.extra??0)>.3?'Tail slid past 180':'Tail out the top'} · ${f.phase==='landed'?'Re-entry made':'Re-enter to bank'}`});
 }
 // The re-entry's Square hold (HOLD_GAUGES.reentry), either side, boosts or costs it like the cutback's.
 if(isGaugedReentry(f)){
  const timing=f.timing==='lame'||f.timing==='spun'?undefined:f.timing;
  return card({basis:{difficulty:D.tailFlair+300,input:1,risk:.3,fullness:1,section:'wall'},kind:'turn',name:`${f.backside?'Backside':'Frontside'} re-entry`,
   quality:timing==='perfect'?.95:timing==='sloppy'?.6:.85,...(timing?{timing,multiplier:squareArcMultiplier(timing)}:{}),status:'building',duration:f.slideTime,held:f.slideTime,rotation:180+Math.round((f.extra??0)*180/Math.PI),landingAngle:null,
   detail:`${timing==='perfect'?'Tail out the top, timed':timing==='sloppy'?((f.held??0)<.3?'Let go too soon · barely off the lip':'Held too long · over-cooked'):'Hit the lip, straight back down'} · ${f.phase==='landed'?'Fins back in':'Ride it out to bank'}`});
 }
 // The frontside snap's Triangle hold (HOLD_GAUGES.snap) boosts or costs it the same way.
 if(isFrontsideSnap(f)){
  const timing=f.timing==='lame'||f.timing==='spun'?undefined:f.timing;
  return card({basis:{difficulty:D.tailFlair+300,input:1,risk:.3,fullness:1,section:'wall'},kind:'turn',name:'Frontside snap to tail release',
   quality:timing==='perfect'?.95:timing==='sloppy'?.6:.85,...(timing?{timing,multiplier:squareArcMultiplier(timing)}:{}),status:'building',duration:f.slideTime,held:f.slideTime,rotation:180+Math.round((f.extra??0)*180/Math.PI),landingAngle:null,
   detail:`${timing==='perfect'?'Pivoted in the lip, tail driven out, timed':timing==='sloppy'?((f.held??0)<HOLD_GAUGES.snap.good?'Let go too soon · barely snapped':'Held too long · tail thrown out'):'Snapped off the top'} · ${f.phase==='landed'?'Fins back in':'Ride it out to bank'}`});
 }
 if(f.mode==='release')return card({basis:{difficulty:D.tailFlair+300,input:1,risk:.3,fullness:1,section:'wall'},kind:'turn',name:f.release===false?`${f.backside?'Backside':'Frontside'} re-entry`:'Frontside snap to tail release',quality:.85,status:'building',duration:f.slideTime,held:f.slideTime,rotation:180+Math.round((f.extra??0)*180/Math.PI),landingAngle:null,
   detail:`${f.release===false?'Hit the lip, straight back down':'Snapped off the top, fins out, down the line'} · ${f.phase==='landed'?'Fins back in':'Ride it out to bank'}`});
 // The cutback's hold gauge (surf-cutback.ts CUTBACK_HOLD) boosts or costs it like the Square carve's release.
 if(f.mode==='cutback')return card({basis:{difficulty:D.tailFlair+(f.speedCarve?150:300),input:1,risk:.3,fullness:1,section:'wall'},kind:'turn',name:`${f.backside?'Backside':'Frontside'} ${f.speedCarve?'speed carve':'cutback'}`,
  quality:f.timing==='perfect'?.95:f.timing==='sloppy'?.6:f.timing==='spun'?.4:.85,...(f.timing?{timing:f.timing,multiplier:squareArcMultiplier(f.timing)}:{}),status:'building',duration:f.slideTime,held:f.slideTime,rotation:f.speedCarve?Math.round(Math.abs((f.entryHeading??0)-(f.exitFrom??0))*180/Math.PI):180+Math.round((f.extra??0)*180/Math.PI),landingAngle:null,
   detail:`${f.timing==='spun'?'Held too long · late release':f.timing==='sloppy'?'Let go too soon · a speed carve':'Carved back to the curl'} · ${f.phase==='landed'?'Rode it out':'Ride it out to bank'}`});
 if(f.mode==='floater')return card({basis:{difficulty:D.tailFlair+300,input:1,risk:.3,fullness:1,section:'wall'},kind:'turn',name:`${f.backside?'Backside':'Frontside'} floater`,quality:.85,status:'building',duration:f.slideTime,held:f.slideTime,rotation:0,landingAngle:null,
   detail:`Over the section on its roof, down with the lip · ${f.phase==='landed'?'Rode it out':'Ride it out to bank'}`});
 // The closeout turn (surf-closeout-turn.ts): graded on when it hit the section's lip, the apex newly pitched perfect.
 if(f.mode==='closeout'){const timing=f.timing==='perfect'||f.timing==='good'||f.timing==='sloppy'?f.timing:'good',late=(f.lipAt??0)>-5;
  return card({basis:{difficulty:D.tailFlair+380,input:1,risk:.45,fullness:1,section:'wall'},kind:'turn',name:`${f.backside?'Backside':'Frontside'} closeout turn`,
   quality:timing==='perfect'?.95:timing==='sloppy'?.6:.85,timing,multiplier:squareArcMultiplier(timing),status:'building',duration:f.slideTime,held:f.slideTime,rotation:150,landingAngle:null,
   detail:`${timing==='perfect'?'Hit the apex as it pitched':timing==='good'?late?'Late · the lip already throwing':'Early · the lip just feathering':late?'Very late · the lip coming down':'Very early · the lip barely started'} · ${f.phase==='landed'?'Rode on past the section':'Land it in front to bank'}`});}
 if(f.mode==='snap')return card({basis:{difficulty:D.tailFlair+300,input:1,risk:.3,fullness:1,section:'wall'},kind:'turn',name:'Vertical snap',quality:.85,status:'building',duration:f.slideTime,held:f.slideTime,rotation:170,landingAngle:null,
   detail:`Snapped off the lip · ${f.phase==='landed'?'Re-entry made':'Re-enter to bank'}`});
 if(f.mode==='blast'){
  // An over-committed Square carve blasted out over the lip: always under
  // control (no balance game), scored on how far round it came.
  return card({basis:{difficulty:D.tailFlair+420,input:1,risk:.35,fullness:1,section:'wall'},kind:'turn',name:'Tail blast',quality:.85,status:'building',duration:f.slideTime,held:f.slideTime,rotation:200,landingAngle:null,
   detail:`Fins-out blast over the lip · ${f.phase==='landed'?'Re-entry made':'Re-enter to bank'}`});
 }
 const control=f.slideTime>0?clamp(f.controlSum/f.slideTime):0;
 const quality=clamp(.7*control+.3*(1-Math.abs(f.releaseBalance)));
 return card({basis:{difficulty:D.tailFlair+Math.min(6,f.slideTime)*240+Math.min(6,f.slideTime)**2*65,input:1,risk:clamp(Math.abs(f.releaseBalance)),fullness:quality,section:'wall'},kind:'turn',name:'Tail flair',quality,status:'building',duration:f.slideTime,held:f.slideTime,rotation:180,landingAngle:null,
  detail:`${f.slideTime.toFixed(1)} s fins-out slide · ${Math.round(control*100)}% balance · ${f.phase==='landed'?'Re-entry made':'Re-enter to bank'}`});
}

const grabBase:Record<AerialGrabId,number>={nose:320,mute:340,indy:300,stalefish:380,tail:320,judo:460,benihana:460,melon:340,method:420};
export interface AirPerformance {/** Landed tail first off a held spin and slid round (surf-air-tricks AIR_REVERSE): the side it was ridden on. */reverse?:'Frontside'|'Backside';autoCatch?:boolean;duration:number;height:number;spin:number;holds:Partial<Record<AerialGrabId,number>>;landingAngle:number;/** The impact as the plain arc would have hit (surf-aerial.ts). */judgedImpact?:number;impact:number;landed:boolean;superAir?:boolean;superAirMultiplier?:number;rideOut?:number;trick?:AirTrickId;trickCaught?:boolean;timing?:AirTrickTiming;turns?:1|2|3;moves?:AirMove[]}
export function scoreAir(a:AirPerformance):TrickScore {
 const grabs=(Object.keys(a.holds) as AerialGrabId[]).filter(id=>(a.holds[id]??0)>=.10);
 const held=grabs.reduce((sum,id)=>sum+Math.min(2.5,a.holds[id]??0),0);
 // Award completed half-turns; 7.2 degrees of tolerance covers fixed-step contact.
 // Opposite-direction wiggles cancel in the signed spin accumulator.
 const rotation=Math.floor(clamp(Math.abs(degrees(a.spin)),0,2880)/180+.04)*180;
 const alignment=1-clamp(degrees(a.landingAngle)/65)*.85-clamp((a.impact-7)/6)*.18;
 const landing=clamp(alignment);
 let quality=.48*landing+.20*clamp(held/1.1)+.18*clamp(rotation/540)+.14*clamp(a.height/4);
 if(a.landed&&landing<.4)quality=Math.min(quality,.38);
 const bases=grabs.reduce((sum,id)=>sum+grabBase[id],0);
 const moves:AirMove[]=a.moves?.length?[...a.moves]:grabs.map(id=>({kind:'grab',id}));
 if(a.trick&&(!a.trickCaught||!moves.some(move=>move.kind==='special'))){
  moves.push({kind:'special',id:a.trick,turns:a.turns??1,timing:a.timing??'clean'});
 }
 const hasSpecial=moves.some(move=>move.kind==='special');
 const uncaught=hasSpecial&&(a.trick?!a.trickCaught:a.trickCaught===false);
 // One sequence settles once. Rotations earn base trick value; the launch
 // reward multiplier is applied once to the complete air, never per move.
 const specialPoints=moves.reduce((sum,move)=>sum+(move.kind==='special'?AIR_TRICKS[move.id].points*move.turns*(1+.1*(move.turns-1)):0),0);
 const difficulty=D.air+bases+specialPoints+Math.min(3,held)*D.grabSecond+rotation/180*D.halfRotation+Math.min(6,a.height)*D.airMetre;
 const names=grabs.map(grabLabel).join(' + ')||'Straight air';
 const landingText=!a.landed?'Land to bank':degrees(a.landingAngle)<15?'Clean landing':degrees(a.landingAngle)<35?'Solid landing':'Sketchy landing';
 // (A clean contact as the plain arc would have hit: the shaped flight's slam into the face never costs the bonus.)
 const multiplier=a.superAir&&(!a.landed||cleanSuperAirContact(a.landingAngle,a.judgedImpact??a.impact))?(a.superAirMultiplier??SUPER_AIR.multiplier):1;
 const baseName=hasSpecial?`${moves.map(airMoveLabel).join(' + ')}${rotation?` + ${rotation}°`:''}`:a.reverse&&a.landed?`${a.reverse} Air Reverse${grabs.length?` · ${names}`:''}`:rotation?`${rotation}° ${grabs.length?names:'Air'}`:names;
 const maneuver:ManeuverClass=hasSpecial?'special-air':rotation>=540?'air-540':a.reverse&&a.landed?'air-reverse':rotation>=360?'air-360':rotation>=180?'air-180':moves.length?'grab-air':'straight-air';
 const reward=a.superAir?multiplier>1?`×${multiplier} · ${a.landed?a.autoCatch?'banked':`${Math.min(SUPER_AIR.rideOut,a.rideOut??0).toFixed(2)}/${SUPER_AIR.rideOut} s ride-out`:'provisional'}`:'Bonus lost · imperfect contact':'';
 return card({basis:{difficulty:a.landed&&uncaught?0:difficulty,input:clamp(Math.max(held/1.1,rotation/540)),risk:clamp(a.height/6),fullness:landing,section:'air'},airHeight:a.height,maneuver,kind:'air',name:a.superAir?`Super air · ${baseName}`:baseName,quality,status:'building',duration:a.duration,held,rotation,landingAngle:a.landed?degrees(a.landingAngle):null,superAir:a.superAir,multiplier,timing:hasSpecial?airSequenceTiming(moves,a.timing):undefined,...(moves.length?{moves:[...moves]}:{ }),
  detail:`${reward?reward+' · ':''}${hasSpecial?`${a.trickCaught?'Caught':'Catch before landing'} · ${a.landed&&!a.superAir&&!a.autoCatch?`${Math.min(SUPER_AIR.rideOut,a.rideOut??0).toFixed(2)}/${SUPER_AIR.rideOut} s ride-out · `:''}`:''}${held>0?`${held.toFixed(1)} s held`:`${a.duration.toFixed(1)} s air`} · ${landingText}${a.landed?` ${Math.round(degrees(a.landingAngle))}°`:''}`});
}

/** Effective completed turns for the high-spin cue. Horizontal spin can be
 * signed, while caught multi-turn specials add their completed rotations even
 * when the horizontal card rotation is zero. Christ extension is not a spin. */
export function highSpinRotation(score:Pick<TrickScore,'kind'|'rotation'|'moves'>){
 if(score.kind!=='air')return 0;
 const horizontal=Number.isFinite(score.rotation)?Math.abs(score.rotation):0;
 const special=(score.moves??[]).reduce((sum,move)=>move.kind==='special'&&!isExtensionAir(move.id)?sum+move.turns*360:sum,0);
 return horizontal+special;
}
export const isHighSpinAir=(score:Pick<TrickScore,'kind'|'status'|'rotation'|'moves'>)=>score.kind==='air'&&score.status==='banked'&&highSpinRotation(score)>=540;
export function shouldPlayHighSpinCue(score:Pick<TrickScore,'id'|'kind'|'status'|'rotation'|'moves'>,handledId:number){
 return score.id!==handledId&&isHighSpinAir(score);
}

export interface BarrelPerformance {duration:number;danger:number;slip:number;exitSpeed:number;clean:boolean;depth?:number;stallTime?:number;pumpCycles?:number;exitQuality?:number;riskSeconds?:number;riskPoints?:number;
 /** The tube rhythm's tally (tube-rhythm.ts), when it ran. */rhythm?:BarrelRhythm}
export function scoreBarrel(b:BarrelPerformance):TrickScore {
 const quality=.35*(1-clamp(b.danger))+.2*(1-clamp(b.slip/.8))+.3*clamp(b.duration/5)+.15*clamp(b.exitSpeed/12);
 const depth=clamp(b.depth??0),stall=b.stallTime??0,pumps=b.pumpCycles??0,rhythm=b.rhythm?.judged?b.rhythm:undefined;
 // (Prompts hit on the beat are control: up to .35 more of it, in full from a dozen judged.)
 const beat=rhythm?.35*clamp(rhythm.accuracy)*clamp(rhythm.judged/12):0;
 return card({basis:{difficulty:barrelDisciplinePoints(b.duration,depth,stall,pumps,b.exitQuality??quality,b.riskPoints??0,rhythm?.points??0),input:clamp(.35+pumps*.1+stall*.15+beat),risk:Math.max(depth,clamp(b.danger)),fullness:clamp(b.exitQuality??quality),section:'barrel'},barrelRiskBase:clamp(b.riskPoints??0,0,27000),maneuver:'barrel',depth,riskSeconds:b.riskSeconds??0,kind:'barrel',name:depth>=.65?'Deep barrel':'Barrel ride',quality,status:'building',duration:b.duration,held:b.duration,rotation:0,landingAngle:null,
  ...rhythm?{rhythm:{accuracy:clamp(rhythm.accuracy),judged:rhythm.judged,level:rhythm.level}}:{},
  detail:`${b.duration.toFixed(1)} s · ${Math.round(depth*100)}% deep · ${stall.toFixed(1)} s precision stall · ${pumps} pumps${rhythm?` · ${rhythm.hits}/${rhythm.judged} on the beat`:''}${b.riskSeconds?` · ${b.riskSeconds.toFixed(1)} s near the limit`:''} · ${b.clean?'Clean exit':'Exit to bank'}`});
}

/** The risk share of the actual scored card, including its judging factors.
 * Failed cover has no payout; Flow's clean exit still joins its normal combo. */
export function barrelRiskReward(score:TrickScore|null|undefined){
 if(score?.kind!=='barrel'||score.status==='bailed')return 0;
 return Math.round(score.points*clamp((score.barrelRiskBase??0)/Math.max(1,score.basis?.difficulty??1)));
}

interface Turn extends TurnPerformance {bonus:number;direction:number;quiet:number;bankSum:number;slipSum:number;square:boolean}
interface Air extends AirPerformance {bonus:number;lastGrab:AerialGrabId|null;lastHold:number;recoveryAge:number}
interface Tube extends BarrelPerformance {bonus:number;dangerSum:number;slipSum:number;backdoor?:boolean}
/** A tube's card: its barrel, any backdoor bonus, then any secret-wave bonus. */
const scoreTube=(tube:Tube)=>hiddenPathScore(backdoorScore(scoreBarrel(tube),tube.backdoor),tube.bonus);
export interface SurfScoringInput {squareHeld?:boolean;intensity?:number;risk?:number;stalled?:boolean;
 /** The wave's height (m): bigger waves raise what each move is worth to the judges. */waveHeight?:number;
 /** The rider is in a double-up's barrel this step (BreakSection.backdoor). */backdoor?:boolean}
/** Points multiplier for a backdoor barrel: one ridden in a double-up the
 * rider got into from behind the peak, under the falling lip (user, 6 Oct 2026). */
export const BACKDOOR_BONUS=2;
export function backdoorScore(value:TrickScore,backdoor:boolean|undefined):TrickScore{
 if(!backdoor||value.kind!=='barrel')return value;
 return {...value,name:`Backdoor ${value.name.toLowerCase()}`,points:Math.round(value.points*BACKDOOR_BONUS),backdoor:true,multiplier:(value.multiplier??1)*BACKDOOR_BONUS,detail:`Backdoor ×${BACKDOOR_BONUS} · ${value.detail}`};
}

export function hiddenPathScore(value:TrickScore,bonus:number):TrickScore{
 if(bonus!==3)return value;
 return {...value,points:Math.round(value.points*3),hiddenPath:true,multiplier:(value.multiplier??1)*3,detail:`Secret wave ×3 · ${value.detail}`};
}

/** Observes finished physics steps. It never changes ride forces, pose, input or
 * clocks. Plan B holds completed maneuvers until their combo banks once.
 * The separate barrel simulation score is legacy telemetry, not added here.
 * `pointsMultiplier` is the flow meter's zone (surf-flowmeter.ts): it scales a move's arcade points as it banks and
 * nothing the judges read (surf-wave-judging.ts grades moves, never points). */
export function createSurfScoring(style:()=>SurfPlaystyle|undefined=()=>undefined,flowMode:()=>boolean=()=>false,pointsMultiplier:()=>number=()=>1){
 const flowWindow=createFlowWindow(),flowAllowed={turn:false,air:false,barrel:false};
 const combo=createSurfCombo(flowMode),discipline=createScoreDiscipline(),telemetry=createRideScoreTelemetry();let comboBonus=0;
 let total=0,count=0,id=0,age=-1,course:number|undefined,completedBarrels=0,lastFaceAge=-Infinity;
 let turn:Turn|undefined,air:Air|undefined,tube:Tube|undefined;
 let active:TrickScore|null=null,last:TrickScore|null=null,activeSource:TrickScore|null=null,activeResult:TrickScore|null=null;
 let rideOutBonus:{move:TrickScore;time:number;age:number}|undefined;
 let flairId=0,flairPending=false;
 let balanceMeter:TailFlairState|null=null;
 let arcMeter:SquareArcMeterState=squareArcMeterState(0,false);
 const completed:TrickScore[]=[],recent:TrickScore[]=[],byKind:Record<ScoreKind,number>={turn:0,air:0,barrel:0};
 // Everything the judges see (surf-wave-judging.ts): banked moves plus bailed ones, Lames and the wipeout.
 const judged:TrickScore[]=[];let waveHeight:number|undefined,wipedOut=false;
 function reset(){Object.assign(flowWindow,createFlowWindow());flowAllowed.turn=flowAllowed.air=flowAllowed.barrel=false;discipline.reset();telemetry.reset();rideOutBonus=undefined;flairId=0;flairPending=false;balanceMeter=null;combo.reset();comboBonus=0;total=0;count=0;id=0;age=-1;course=undefined;completedBarrels=0;lastFaceAge=-Infinity;turn=air=tube=undefined;active=last=null;arcMeter=squareArcMeterState(0,false);completed.length=0;recent.length=0;judged.length=0;waveHeight=undefined;wipedOut=false;byKind.turn=byKind.air=byKind.barrel=0;}
 function bankCombo(reward:number){
  if(reward<=0)return;
  total+=reward;
  if(!flowMode()){comboBonus+=reward;return;}
  comboBonus+=reward-combo.base;
  // Settle only this chain, preserving earlier payouts. Cumulative rounding
  // keeps the discipline breakdown equal to the full multiplied payout.
  let base=0,paid=0;
  for(const move of combo.members){
   base+=move.points;const share=Math.round(base*combo.multiplier)-paid;
   if(move.provisional){move.provisional=false;byKind[move.kind]+=share;}
   paid+=share;
  }
 }
 function updateCombo(events:TrickScore[],dt:number,failed=false){
  // (A Lame ends the combo run as a wipeout does.)
  const lamed=events.some(e=>e.lame),broken=failed||lamed||!flowMode()&&events.some(e=>e.status==='bailed');
  if(flowMode()&&broken){
   for(const move of completed)if(move.provisional){move.provisional=false;move.points=0;move.status='bailed';move.flowLost=true;move.detail=lamed?'Lame · unbanked flow lost':'Wipeout · unbanked flow lost';}
   for(let i=completed.length-1;i>=0;i--)if(completed[i].status==='bailed')completed.splice(i,1);
   count=completed.length;
  }
  // A completed Flow move gets its full new window, including a completion
  // on the last tick of the previous window. Plan A retains its own ordering.
  const linked=flowMode()&&!broken&&events.some(e=>e.status==='banked'&&e.points>0);
  if(flowMode()&&!broken)events.forEach(e=>combo.add(e));
  bankCombo(combo.step(linked?0:dt,active,broken));
  if(broken)combo.finish(true);
  else if(!flowMode())events.forEach(e=>combo.add(e));
  return events;
 }
 function scored(value:TrickScore,bank=false){
  const input=telemetry.input,risk=Math.max(telemetry.risk??0,value.basis?.risk??0);
  const factors=bank?discipline.bank(value,telemetry.flow,input,risk):discipline.factors(value,telemetry.flow,input,risk);
  return {...value,factors,points:Math.round(formulaPoints(factors)*(value.multiplier??1)),waveHeight};
 }
 function settle(value:TrickScore,failed=false,detail?:string){
  if(!failed)value=scored({...value,status:'banked'},true);
  const result=card({...value,status:failed?'bailed':'banked',points:failed?0:value.points,quality:failed?0:value.quality,detail:detail??value.detail},++id);
  result.at=Math.max(0,age);result.waveHeight=waveHeight;judged.push(result);
  if(!failed&&result.maneuver==='bottom-turn'){result.join=true;result.points=0;recent.unshift(result);if(recent.length>5)recent.pop();return result;}
  if(!failed&&style()&&style()!=='balanced'){result.rawPoints=result.points;result.points=scoreForPlaystyle(style(),result);}
  const flowX=failed?1:pointsMultiplier();
  if(flowX!==1&&Number.isFinite(flowX)&&flowX>0){result.points=Math.round(result.points*flowX);result.flowMultiplier=flowX;result.detail+=` · Flow ×${flowX}`;}
  if(flowMode()&&!failed){
   if(!flowAllowed[result.kind]){result.points=0;result.detail='No section window · enter with speed and a clean line';}
   result.provisional=result.points>0;
  }else{total+=result.points;byKind[result.kind]+=result.points;}
  if(!failed&&(!flowMode()||result.points>0))count++;
  last=result;if(!failed&&(!flowMode()||result.points>0))completed.push(result);recent.unshift(result);if(recent.length>5)recent.pop();return result;
 }
 /** A gauged move held past its last sloppy (surf-hold-gauge.ts): a Lame. Points come off the ride (never below
  * nothing) and the combo run ends (updateCombo). */
 function lame(value:TrickScore,what:string){
  const penalty=Math.min(LAME.penalty,Math.max(0,total));total-=penalty;
  const result:TrickScore={...card({...value,name:'Lame',status:'bailed',quality:0,points:0,detail:`${what} · -${penalty} pts · combo over`},++id),points:-penalty,lame:true,lameOf:value.name};
  result.at=Math.max(0,age);judged.push(result);
  last=result;recent.unshift(result);if(recent.length>5)recent.pop();return result;
 }
 /** The ride ended in a wipeout: one error for the judges, unless a move it ended already bailed. */
 function wipeout(events:readonly TrickScore[],reason:string){
  if(wipedOut)return;wipedOut=true;
  if(events.some(e=>e.status==='bailed'))return;
  const result=card({kind:'turn',name:'Wipeout',status:'bailed',quality:0,detail:reason||'Wipeout',duration:0,held:0,rotation:0,landingAngle:null},++id);
  result.at=Math.max(0,age);judged.push(result);
 }
 function finishTurn(failed=false,released=false){
  if(!turn)return null;
  // Carved on past the gauge's last sloppy with Square still held: over-cooked, a Lame.
  if(!failed&&turn.square&&degrees(turn.arc)>=HOLD_GAUGES.carve.lame){
   const result=lame(scoreTurn(turn),'Held the carve too long · over-cooked');turn=undefined;arcMeter=squareArcMeterState(0,false);return result;
  }
  const timing=released&&turn.square?squareArcTiming(degrees(turn.arc)):undefined;
  const scored=timing?{...turn,timing}:turn;
  const result=turn.duration>=.35&&degrees(turn.arc)>=25?settle(hiddenPathScore(scoreTurn(scored),turn.bonus),failed,failed?'Lost the rail · move not banked':undefined):null;
  turn=undefined;arcMeter=squareArcMeterState(0,false);return result;
 }
 function refreshArcMeter(){
  if(!turn?.square)return;
  const meter=squareArcMeterState(turn.arc,true),eligible=turn.duration>=.35&&meter.eligible;
  arcMeter=eligible?meter:{...meter,timing:null,eligible:false};
 }
 return {
  reset,
  endSection(failed=false){
   rideOutBonus=undefined;const events:TrickScore[]=[],result=finishTurn(failed);if(result)events.push(result);
   if(failed&&air)events.push(settle(hiddenPathScore(scoreAir(air),air.bonus),true,'Wipeout · air not banked'));
   if(tube)events.push(settle(scoreTube(tube),true,failed?'Wipeout · barrel not banked':'Return current · exit the barrel before the timer to bank'));
   if(failed)wipeout(events,'Wipeout');
   turn=air=tube=undefined;active=null;course=undefined;return updateCombo(events,0,failed);
  },
  finishRide(){
   rideOutBonus=undefined;bankCombo(combo.finish());
  },
  get flowWindow(){return flowMode()?flowWindow:null;},
  get flowFactor(){return telemetry.flow;},get flowSeconds(){return telemetry.seconds;},get combo(){return combo;},get comboBonus(){return comboBonus;},
  /** A bonus for the whole wave (Waimea's shorey, waimea-shorey.ts): straight onto the ride's total. */
  awardWaveBonus(points:number){if(points>0&&Number.isFinite(points))total+=Math.round(points);return total;},
  awardMermaidKiss(moveId:number){const move=recent.find(m=>m.id===moveId);if(!move||!qualifiesForMermaidKiss(move))return null;if(flowMode())return null;move.mermaidBonus=MERMAID_KISS_POINTS;total+=MERMAID_KISS_POINTS;byKind[move.kind]+=MERMAID_KISS_POINTS;return move;},
  /** The judges' view of the ride: banked moves plus bails, Lames and the wipeout (judgeSurfWave). */
  get judged(){return judged as readonly TrickScore[];},
  get awaitingRideOut(){return !!(air?.superAir||air?.trick);},get total(){return total;},get count(){return count;},get active(){if(active!==activeSource){activeSource=active;activeResult=active?scored(active):null;}return activeResult?.maneuver==='bottom-turn'?null:activeResult;},get last(){return last;},get arcMeter(){return arcMeter;},get balanceMeter(){return balanceMeter;},get recent(){return recent as readonly TrickScore[];},get completed(){return completed as readonly TrickScore[];},get byKind(){return byKind as Readonly<typeof byKind>;},
  step(m:SurfMotion,dt:number,bonus=1,input?:SurfScoringInput):TrickScore[]{
   if(dt<=0||!Number.isFinite(dt)||!Number.isFinite(m.age))return [];
   if(m.age<age-1e-6)reset();
   if(m.age<=age)return [];
   if(input?.waveHeight!==undefined&&Number.isFinite(input.waveHeight))waveHeight=input.waveHeight;
   const elapsed=age<0?dt:Math.min(dt,m.age-age);age=m.age;
   const delta=course===undefined?0:angle(m.course-course);course=m.course;
   const dynamic=isDynamic(m),a=dynamic?m.aerial:undefined,b=dynamic?m.barrel:undefined;
   if(flowMode()){
    const alignment=Math.cos(angle(m.heading-m.course)),flying=a?.phase==='launch'||a?.phase==='flight';
    stepFlowWindow(flowWindow,elapsed,flowSection(m.u,!!b?.inside,flying,b?.danger??0),m.speed,alignment,!!input?.stalled);
    combo.setFlowLink(m.speed>=4.5&&alignment>.75&&!m.reason,!!input?.stalled);
    if(!turn)flowAllowed.turn=flowWindow.open&&['bottom','wall','lip','closeout'].includes(flowWindow.section);
    if(!air)flowAllowed.air=flowWindow.open&&['lip','air','closeout'].includes(flowWindow.section);
    // Stalling deliberately trades entry speed for cover. Actual tube contact
    // qualifies the attempt; only the existing clean-exit gate can pay it out.
    if(!tube)flowAllowed.barrel=!!b?.inside&&!flying&&!m.reason&&alignment>.75;
   }
   telemetry.sample({eligible:!m.reason&&(!m.takeoff||m.takeoff.phase==='riding')&&a?.phase!=='wipeout',grounded:!a||a.phase==='grounded'||a.phase==='landing',speed:m.speed,bank:m.bank,slip:angle(m.heading-m.course),input:input?.intensity??Math.max(Math.abs(m.pressure),dynamic?m.power:0),risk:input?.risk??Math.max(b?.danger??0,b?.depth??0,clamp((m.u-.21)/.075),dynamic?clamp(m.gripUsage)*.5:0)},elapsed);
   // A post-landing bonus only ever adds to a banked move. Wipeouts, relaunches
   // and section changes cancel the bonus, never the already-earned air.
   if(rideOutBonus){
    const pending=rideOutBonus;pending.age+=elapsed;
    if(m.reason||!a||a.phase==='wipeout'||a.phase==='launch'||a.phase==='flight'||pending.age>SUPER_AIR.recoveryLimit)rideOutBonus=undefined;
    else{
     const controlled=dynamic&&m.u>.075&&m.u<2/7&&m.speed>=4.5&&Math.abs(angle(m.heading-m.course))<.45&&m.slipTime<.12;
     pending.time=controlled?pending.time+elapsed:0;
     if(pending.time+1e-8>=SUPER_AIR.rideOut){
      const extra=Math.round(pending.move.points*AUTO_AIR.rideOutBonus);
      if(pending.move.rawPoints!==undefined)pending.move.rawPoints+=Math.round(pending.move.rawPoints*AUTO_AIR.rideOutBonus);
      pending.move.rideOutBonus=extra;pending.move.points+=extra;pending.move.detail+=` · Smooth ride-out +${extra}`;
      total+=extra;byKind.air+=extra;rideOutBonus=undefined;
     }
    }
   }
   const exited=(b?.completed??0)>completedBarrels;completedBarrels=b?.completed??0;
   const events:TrickScore[]=[];active=null;arcMeter=squareArcMeterState(0,false);
   const add=(value:TrickScore|null)=>{if(value)events.push(value);};
   balanceMeter=null;
   const flair=dynamic?m.tailFlair:undefined;
   if(flair&&tailFlairActive(flair)&&flair.id!==flairId){add(finishTurn());flairId=flair.id;flairPending=true;}
   if(flairPending&&flair){
    if(m.reason||flair.phase==='failed'||a?.phase==='wipeout'){
     add(settle(scoreTailFlair(flair),true,m.reason||'Lost balance · tail flair not banked'));flairPending=false;
     if(m.reason||a?.phase==='wipeout')wipeout(events,m.reason);
     return updateCombo(events,elapsed,true);
    }
    if(flair.phase==='landed'){
     // Held past the gauge's last sloppy (the cutback's Circle, the re-entry's Square, the snap's or tailslide's Triangle): a Lame.
     if(flair.timing==='lame'){add(lame(scoreTailFlair(flair),flair.mode==='cutback'?'Held the cutback too long':isFrontsideSnap(flair)?'Held the snap too long':flair.mode==='reo'?'Held the tailslide too long':'Held the re-entry too long'));flairPending=false;return updateCombo(events,elapsed);}
     if(isLipBlast(flair.mode)||flair.slideTime>=.12)add(settle(hiddenPathScore(scoreTailFlair(flair),bonus)));
     flairPending=false;return updateCombo(events,elapsed);
    }
    if(tailFlairActive(flair)){
     balanceMeter=isLipBlast(flair.mode)||flair.mode==='face'?null:flair;active=hiddenPathScore(scoreTailFlair(flair),bonus); // a blast has no balance game
     // Their hold gauges (surf-hold-gauge.ts) on the HUD.
     if(flair.mode==='cutback')arcMeter=cutbackHoldMeter(flair);
     else if(isGaugedReentry(flair))arcMeter=reentryHoldMeter(flair);
     else if(flair.mode==='reo')arcMeter=tailslideHoldMeter(flair);
     else if(isFrontsideSnap(flair))arcMeter=snapHoldMeter(flair);
     return updateCombo(events,elapsed);
    }
   }

   if(m.reason||a?.phase==='wipeout'){
    // An exit ends the ride on purpose: the air banks, the combo is kept.
    const exit=!!a?.exitMove;
    add(finishTurn(!exit));
    if(air){add(settle(hiddenPathScore(scoreAir(air),air.bonus),!exit,exit?`${a!.failure} · into the water on purpose`:'Missed landing · air not banked'));air=undefined;}
    if(tube){add(settle(scoreTube(tube),true,'Wipeout · barrel not banked'));tube=undefined;}
    if(!exit)wipeout(events,m.reason);
    return updateCombo(events,elapsed,!exit);
   }
   const flying=a?.phase==='launch'||a?.phase==='flight';
   if(flying&&a){
    add(finishTurn());
    if(air?.landed){add(settle(hiddenPathScore(scoreAir(air),air.bonus),true,'Launched again before controlled ride-out · air lost'));air=undefined;}
    if(!air)air={autoCatch:a.trick.catchMode==='auto',bonus,duration:0,height:0,spin:0,holds:{},landingAngle:0,impact:0,landed:false,lastGrab:null,lastHold:0,superAir:!!a.superAir,superAirMultiplier:a.superAir?.multiplier,rideOut:0,recoveryAge:0};
    air.duration+=elapsed;air.height=Math.max(air.height,a.height);air.spin=a.scoringSpin;air.trick=a.trick.id??undefined;air.trickCaught=a.trick.phase==='caught';
    air.moves=a.moves;air.turns=airTrickTargetTurns(a.trick);air.timing=airSequenceTiming(a.moves,a.trick.timing);
    // heldTime only advances once the actual contact blend exceeds 90%.
    if(a.grab.id&&a.grab.heldTime>0){
     const increase=Math.min(elapsed,Math.max(0,a.grab.heldTime-(air.lastGrab===a.grab.id?air.lastHold:0)));
     air.holds[a.grab.id]=(air.holds[a.grab.id]??0)+increase;
    }
    air.lastGrab=a.grab.id;air.lastHold=a.grab.heldTime;active=hiddenPathScore(scoreAir(air),air.bonus);
   }else if(air&&a&&(a.phase==='landing'||air.landed&&a.phase==='grounded')){
    air.spin=a.scoringSpin;air.landingAngle=a.landingAngle;air.impact=a.impact;air.judgedImpact=a.judgedImpact;air.landed=true;air.trickCaught=a.trick.phase==='caught';air.reverse=a.airReverse;
    air.moves=a.moves;air.turns=airTrickTargetTurns(a.trick);air.timing=airSequenceTiming(a.moves,a.trick.timing);
    if(air.trick&&!air.trickCaught){add(settle(hiddenPathScore(scoreAir(air),air.bonus),true,'Board not caught · trick not banked'));air=undefined;}
    else if(air.autoCatch){
     const result=settle(hiddenPathScore(scoreAir(air),air.bonus));add(result);
     if(!flowMode())rideOutBonus={move:result,time:0,age:0};air=undefined;
    }
    else if(!air.superAir&&!air.trick){add(settle(hiddenPathScore(scoreAir(air),air.bonus)));air=undefined;}
    else{
     air.recoveryAge+=elapsed;
     // A made air can run down the face into the supported bottom-turn apron;
     // demanding upper-face position for .75 s falsely rejects that ride-out.
     const controlled=dynamic&&m.u>.075&&m.u<2/7&&m.speed>=4.5&&Math.abs(angle(m.heading-m.course))<.45&&m.slipTime<.12;
     air.rideOut=controlled?(air.rideOut??0)+elapsed:0;
     if(air.rideOut+1e-8>=SUPER_AIR.rideOut){add(settle(hiddenPathScore(scoreAir(air),air.bonus)));air=undefined;}
     else if(air.recoveryAge>=SUPER_AIR.recoveryLimit){add(settle(hiddenPathScore(scoreAir(air),air.bonus),true,'No controlled ride-out · air lost'));air=undefined;}
     else active=hiddenPathScore(scoreAir(air),air.bonus);
    }
   }
   // Preserve the provisional super-air card and exclude double-scoring its
   // recovery as a turn/tube. Physics and player steering remain fully active.
   if(air?.landed)return updateCombo(events,elapsed);
   if(b?.inside&&!flying){
    add(finishTurn());
    if(!tube)tube={bonus,duration:0,danger:0,slip:0,exitSpeed:m.speed,clean:false,dangerSum:0,slipSum:0};
    if(input?.backdoor)tube.backdoor=true;
    tube.duration+=elapsed;tube.dangerSum+=b.danger*elapsed;tube.slipSum+=Math.abs(angle(m.course))*elapsed;
    tube.danger=tube.dangerSum/tube.duration;tube.slip=tube.slipSum/tube.duration;tube.exitSpeed=m.speed;
    tube.depth=b.maxDepth;tube.stallTime=b.stallTime;tube.pumpCycles=b.pumpCycles;tube.exitQuality=b.exitWindow;tube.riskPoints=b.riskPoints;tube.riskSeconds=b.riskSeconds;tube.rhythm=b.rhythm;
    active=scoreTube(tube);
   }else if(tube){
    tube.clean=exited;tube.exitSpeed=m.speed;
    if(exited&&b?.lastExit){tube.duration=b.lastExit.time;tube.depth=b.lastExit.depth;tube.stallTime=b.lastExit.stallTime;tube.pumpCycles=b.lastExit.pumpCycles;tube.exitQuality=b.lastExit.exitQuality;tube.riskPoints=b.lastExit.riskPoints;tube.riskSeconds=b.lastExit.riskSeconds;tube.rhythm=b.lastExit.rhythm;}
    if(tube.duration>=.35)add(settle(scoreTube(tube),!exited,exited?undefined:'Left cover · no clean barrel exit'));
    tube=undefined;
   }
   if(flying||a&&a.phase!=='grounded'||b?.inside)return updateCombo(events,elapsed);
   const slip=Math.abs(angle(m.heading-m.course));
   const onFace=m.u>1/7&&m.u<2/7;
   if(onFace)lastFaceAge=age;
   // The projected bottom arc crosses the apron before climbing back onto the
   // face. Admit that connected arc, but never start scoring isolated flat spins.
   const bottomContinuation=m.u>=.075&&m.u<=1/7&&(!turn||turn.power<.12)&&(!dynamic||m.power<.35)
    &&(age-lastFaceAge<.7||!!turn&&turn.duration<5);
   const engaged=m.speed>=4.5&&(onFace||bottomContinuation)&&Math.abs(m.pressure)>=.20&&Math.abs(m.bank)>=.10&&slip<.9;
   // Prefer the raw control state when the input layer supplies it. The
   // filtered physics power is retained as the backwards-compatible fallback.
   const squareHeld=dynamic&&(input?.squareHeld??m.power>.35);
   const direction=Math.sign(m.pressure);
   // A grounded Square carve may be carried through the physics worker's
   // bounded lip/ghost extension. That extension is a continuation of the
   // same move, not a new turn and not a reason to bank early.
   const supportedLip=dynamic&&a?.phase==='grounded'&&m.lipCarve.active&&!!turn?.square&&squareHeld;
   if(turn?.square&&!squareHeld){add(finishTurn(false,true));return updateCombo(events,elapsed);}
   // A Square press starts a fresh arc. Do not let a preceding neutral rail
   // turn donate its course delta to an otherwise easy timing grade.
   if(turn&&!turn.square&&squareHeld){
    if(turn.duration>=.35&&degrees(turn.arc)>=25)add(finishTurn());
    else turn=undefined;
   }
   if(turn&&engaged&&direction!==turn.direction)add(finishTurn());
   if(!engaged){
    // A loaded Square carve can briefly leave the ordinary pressure/bank
    // engagement band as its support fades. Keep the grounded, connected
    // Square arc alive until the raw button release so an overhold is graded
    // from its real accumulated course travel instead of silently banking a
    // partial move on the generic quiet timeout.
    const squareCarry=!!turn?.square&&squareHeld&&dynamic&&a?.phase==='grounded'&&(!m.takeoff||m.takeoff.phase==='riding')
     &&(supportedLip||(m.u>=.08&&m.u<=2/7));
    if(squareCarry&&turn){
     turn.quiet=0;turn.duration+=elapsed;turn.arc=Math.max(0,turn.arc+delta*turn.direction);
     turn.minU=Math.min(turn.minU,m.u);turn.maxU=Math.max(turn.maxU,m.u);turn.exitSpeed=m.speed;
     turn.bankSum+=Math.abs(m.bank)*elapsed;turn.slipSum+=slip*elapsed;
     turn.bank=turn.bankSum/turn.duration;turn.slip=turn.slipSum/turn.duration;turn.power+=elapsed;
     refreshArcMeter();
    }else if(turn){turn.quiet+=elapsed;if(turn.quiet>=.12||m.u<.025||m.u>=2/7||turn.power>=.12&&m.u<=1/7)add(finishTurn());}
   }else{
    if(!turn&&delta*direction>=0){if(flowMode())flowAllowed.turn=flowWindow.open&&['bottom','wall','lip','closeout'].includes(flowWindow.section);turn={bonus,duration:0,arc:0,bank:0,slip:0,entrySpeed:m.speed,exitSpeed:m.speed,power:0,grab:0,minU:m.u,maxU:m.u,direction,quiet:0,bankSum:0,slipSum:0,square:false};}
    if(turn){
     turn.quiet=0;turn.duration+=elapsed;turn.arc=Math.max(0,turn.arc+delta*turn.direction);
     turn.minU=Math.min(turn.minU,m.u);turn.maxU=Math.max(turn.maxU,m.u);turn.exitSpeed=m.speed;
     turn.bankSum+=Math.abs(m.bank)*elapsed;turn.slipSum+=slip*elapsed;
     turn.bank=turn.bankSum/turn.duration;turn.slip=turn.slipSum/turn.duration;
     if(squareHeld){turn.square=true;turn.power+=elapsed;}
     refreshArcMeter();
    }
   }
   if(turn&&turn.duration>=.25&&degrees(turn.arc)>=15){
    const timing=turn.square&&turn.duration>=.35&&degrees(turn.arc)>=25?squareArcTiming(degrees(turn.arc)):undefined;
    active=hiddenPathScore(scoreTurn(timing?{...turn,timing}:turn),turn.bonus);
   }
   // Square pressed climbing the face, frontside: the re-entry's gauge from the press, before the hit (a tap let go
   // already: its result).
   if(dynamic&&m.reentryArmed)arcMeter=m.square?reentryPressMeter(m.squareHeld??0):reentryPressMeter(m.squareLastHold??0,true);
   return updateCombo(events,elapsed);
  }
 };
}
export type SurfScoring=ReturnType<typeof createSurfScoring>;
