import {createHeatPriority,advancePriority,claimPriority,releasePriority,restorePriority,type HeatPriority} from './surf-heat-priority';
import {validJudgeCriteria} from './surf-wave-judging';
import {contestPlan,cpuExecution,judgeContestRide,judgeCpuWave,type ContestDifficulty,type ContestRide} from './contest-plan';
import {surferProfile,surferForName,heatRivals,isSurferId,GROM_FIELD,type SurferId} from './surf-roster';
import {judgePanelForHeat,type JudgeCountry} from './surf-judge-panel';
import {isBreakId,type BreakId} from './break-profile';
import {scoreAir,scoreBarrel,scoreTurn,type TrickScore} from './surf-scoring';
import {averageJudgeCards,judgeSurfWave,type JudgedWave,type JudgeCards} from './surf-wave-judging';
import type {PaddleEntry} from './surf-takeoff';

export const HEAT_SECONDS=180;
export const HEAT_WAVE_LIMIT=10;
/** The wave pool's heat (the user, Nov 25 2026: "pool runs, best two"): no clock and no priority, as a pool contest is run.
 * Each surfer takes POOL_RUNS waves in turn and the best two count; the rival's wave is scored as the player's ends. */
export const POOL_RUNS=4;
export type OpponentCount=1|2|3;
export interface HeatHighlight {name:string;points:number}
export interface HeatWave extends JudgedWave {id:string;number:number}
interface Entrant {id:string;surferId:SurferId;name:string;computer:boolean;waves:HeatWave[]}
export interface HeatState {version:2;priority?:HeatPriority;breakId:BreakId;seed:number;opponents:OpponentCount;elapsed:number;finished:boolean;entrants:Entrant[];bestMove:HeatHighlight|null;bestCombo:HeatHighlight|null;/** Challenger learner heats use a separate scoring calibration. */difficulty?:ContestDifficulty;
 /** The GROM COMP's field (surf-roster.ts GROM_FIELD): every surfer but the player is a grom. */field?:'groms';
 /** Interferences (drop-ins without priority) by entrant (heatInterferenceTotal). */interference?:Record<string,number>;
 /** Scheduled rival rides taken early, on the player's wave (rivalTakesWave): the heat time each started, by ride id. */early?:Record<string,number>;
 /** A pool-runs heat (POOL_RUNS): the waves each surfer gets. It ends on the player's last, with `elapsed` set to the
  * clock's end so a finished heat reads the same everywhere. */runs?:number;
 /** An entrant who is an event's wildcard (tour-career.ts WILDCARDS): the NPC's name, worn over a roster surfer's slot. */npc?:{entrant:string;name:string}}
export interface HeatStanding extends Entrant {best:HeatWave[];/** His drop-ins without priority (interferencePenalty). */interferences:number;total:number;rank:number}
export interface HeatSnapshot {judges:JudgeCountry[];remaining:number;complete:boolean;standings:HeatStanding[];bestMove:HeatHighlight|null;bestCombo:HeatHighlight|null}
export function newSurfHeat(breakId:BreakId,opponents:OpponentCount=1,seed=1,playerSurferId:SurferId='cletus-rawlins',difficulty:ContestDifficulty='tour'):HeatState{
 const player=surferProfile(playerSurferId);
 return {version:2,breakId,seed,opponents,elapsed:0,finished:false,bestMove:null,bestCombo:null,difficulty,entrants:[{id:'player',surferId:player.id,name:player.name,computer:false,waves:[]},...heatRivals(player.id,opponents).map((surfer,i)=>({id:`cpu-${i}`,surferId:surfer.id,name:surfer.name,computer:true,waves:[]}))]};
}
/** The WSL's interference penalty, kept simple: one halves a surfer's second counting wave, a second leaves only his best. */
export const INTERFERENCE={halve:1,lose:2,max:3} as const;
export function heatInterferenceTotal(best:readonly {score:number}[],interferences=0){
 return best.reduce((sum,w,i)=>sum+(i===1&&interferences>=INTERFERENCE.lose?0:i===1&&interferences>=INTERFERENCE.halve?w.score/2:w.score),0);
}
/** A drop-in (surf-heat-priority.ts interferePriority) on this entrant's record. */
/** How a board shows a surfer's second counting wave under his interferences: what of it counts, and the words for it
 * (the user, Nov 26 2026: 8.05 + 7.75 shown as a total of 8.05 "doesnt add up": the penalty was never on the board). */
export function interferencePenalty(second:{score:number}|undefined,interferences=0){
 if(!second||interferences<INTERFERENCE.halve)return undefined;
 const lost=interferences>=INTERFERENCE.lose;
 return {counts:lost?0:Math.round(second.score/2*100)/100,note:lost?`INTERFERENCE ×${interferences} · 2ND WAVE NOT COUNTED`:'INTERFERENCE · 2ND WAVE HALVED'};
}
export function addInterference(heat:HeatState,id:string){const now=Math.min(INTERFERENCE.max,(heat.interference?.[id]??0)+1);heat.interference={...heat.interference,[id]:now};return now;}
export function heatStandings(heat:HeatState):HeatSnapshot{
 const standings=heat.entrants.map(e=>{const best=[...e.waves].sort((a,b)=>b.score-a.score||a.number-b.number).slice(0,2);return {...e,waves:[...e.waves],best,interferences:heat.interference?.[e.id]??0,total:Math.round(heatInterferenceTotal(best,heat.interference?.[e.id])*100)/100,rank:0};}).sort((a,b)=>b.total-a.total);
 standings.forEach((e,i)=>e.rank=i&&e.total===standings[i-1].total?standings[i-1].rank:i+1);
 return {judges:judgePanelForHeat(heat.seed),remaining:Math.max(0,HEAT_SECONDS-heat.elapsed),complete:heat.finished,standings,bestMove:heat.bestMove,bestCombo:heat.bestCombo};
}
export interface HeatChase {kind:'unscored'|'leading'|'one-wave'|'two-waves'|'perfect-tie'|'tied';score?:number}
/** A new wave replaces the lower counting score; the total gap alone is misleading. */
export function scoreNeededToLead(snapshot:HeatSnapshot,entrantId='player'):HeatChase{
 const surfer=snapshot.standings.find(e=>e.id===entrantId);
 if(!surfer)throw new Error('Surfer is not in this heat');
 const rival=Math.max(0,...snapshot.standings.filter(e=>e.id!==entrantId).map(e=>Math.round(e.total*100)));
 const own=Math.round(surfer.total*100);
 if(!rival&&!own)return {kind:'unscored'};
 if(own>rival)return {kind:'leading'};
 if(rival===2000)return {kind:own===2000?'tied':'perfect-tie'};
 const needed=rival-Math.round((surfer.best[0]?.score??0)*100)+1;
 return needed>1000?{kind:'two-waves'}:{kind:'one-wave',score:needed/100};
}
/** Local CPU opponents simulate a wave of maneuvers, judged by the same panel. */
export function simulateOpponentWave(seed:number,round:number,index:number,difficulty:ContestDifficulty='tour'):JudgedWave{
 let state=(seed+round*104729+index*7919)>>>0;
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const skill=.50+index*.09+random()*.2,moves:TrickScore[]=[];
 const count=3+Math.floor(random()*5);
 for(let i=0;i<count;i++){
  const q=Math.max(.2,Math.min(1,skill+(random()-.5)*.4)),kind=random();
  const m=kind<.55?scoreTurn({duration:1.1+q*1.1,arc:1+q*2,bank:.25+q*.45,slip:(1-q)*.4,entrySpeed:12,exitSpeed:9+q*4,power:1,grab:0,minU:.16,maxU:.85}):kind<.7?scoreAir({duration:2+q*2,height:1.5+q*2.5,spin:Math.PI*(q>.9&&random()<.4?3:q>.72?2:1),holds:{indy:.3+q},landingAngle:(1-q)*.55,impact:4+random()*3,landed:true}):scoreBarrel({duration:2+q*5,danger:(1-q)*.5,slip:(1-q)*.3,exitSpeed:8+q*5,clean:true});
  moves.push({...m,status:random()<(1-q)*.16?'bailed':'banked',execution:cpuExecution(q,random()),at:i*5+m.duration,waveHeight:4.2});
 }
 return judgeCpuWave(judgeSurfWave(moves),difficulty);
}
/** When a rival's ride is over: on its schedule, or sooner where he took it early (HeatState.early). */
const rivalRideEnd=(heat:HeatState,ride:ContestRide)=>{const at=heat.early?.[ride.id];return at===undefined?ride.end:at+(ride.end-ride.start);};
/** The rival's next scheduled ride not yet begun. */
export function nextRivalRide(heat:HeatState,index=0){
 if(heat.runs||heat.finished)return undefined;
 return contestPlan(heat.breakId,heat.seed,heat.opponents,heat.difficulty??'tour').rides.find(r=>r.index===index&&r.start>heat.elapsed&&!(heat.early&&Object.hasOwn(heat.early,r.id))
  &&!(heat.priority&&(Object.hasOwn(heat.priority.claims,r.id)||heat.priority.missed.includes(r.id))));
}
/** The rival, holding priority in the lineup, takes the wave the player is sitting on (the user, Nov 26 2026: "have the
 * CPU NPC there in the line trying to paddle for a wave and using their priority"): his next scheduled ride, begun at
 * heat time `at` instead, so he rides and scores as many waves as before. Only with priority, and only a ride that
 * still fits before the horn. */
export function rivalTakesWave(heat:HeatState,index:number,at:number):ContestRide|undefined{
 const ride=heat.priority&&Number.isFinite(at)&&at>=heat.elapsed?nextRivalRide(heat,index):undefined;
 if(!ride||at+(ride.end-ride.start)>HEAT_SECONDS)return undefined;
 if(!claimPriority(heat.priority!,`cpu-${index}`,ride.id,at+(ride.end-ride.start)+3))return undefined;
 heat.early={...heat.early,[ride.id]:at};return ride;
}
/** CPU rides run on the heat clock, independently of player wipeouts and wave count. */
export function advanceSurfHeat(heat:HeatState,dt:number){
 if(heat.runs)return;
 if(heat.finished||!Number.isFinite(dt)||dt<=0)return;
 const previousTime=heat.elapsed;
 heat.elapsed=Math.min(HEAT_SECONDS,heat.elapsed+dt);
 const plan=contestPlan(heat.breakId,heat.seed,heat.opponents,heat.difficulty??'tour');
 if(heat.priority){
  // Resolve every scheduled start at its own clock time. Returning everyone at
  // the frame end first would change priority when a frame spans two waves.
  for(const ride of [...plan.rides].sort((a,b)=>a.start-b.start||a.index-b.index)){
   if(heat.elapsed<ride.start||Object.hasOwn(heat.priority.claims,ride.id)||heat.priority.missed.includes(ride.id))continue;
   if(ride.start<previousTime-1e-8){heat.priority.missed.push(ride.id);continue;}
   advancePriority(heat.priority,ride.start);
   if(!claimPriority(heat.priority,`cpu-${ride.index}`,ride.id,ride.end+3))heat.priority.missed.push(ride.id);
  }
  advancePriority(heat.priority,heat.elapsed);
 }
 heat.entrants.slice(1).forEach((e,index)=>{
  for(const ride of plan.rides.filter(r=>r.index===index)){
   if(heat.priority&&heat.priority.claims[ride.id]!==e.id)continue;
   if(heat.elapsed+1e-8<rivalRideEnd(heat,ride)||e.waves.some(w=>w.id===ride.id))continue;
   e.waves.push({...judgeContestRide(ride,heat.difficulty??'tour'),id:ride.id,number:e.waves.length+1});
  }
 });
}
/** One wave is recorded once. The final call seals the report after the horn. */
/** Seal an already-scored last wave if the horn sounds during its run-out. */
export function sealSurfHeat(heat:HeatState):boolean{
 if(heat.finished||heat.elapsed<HEAT_SECONDS)return false;
 heat.finished=true;return true;
}
export function recordHeatWave(heat:HeatState,wave:JudgedWave,id:string,highlights:{move?:HeatHighlight;combo?:HeatHighlight}={},final=false):boolean{
 const recorded=recordWave(heat,wave,id,highlights);
 // The final call ends the heat whether or not there was a wave to record: the horn can sound with the player still
 // paddling, no wave his (the heat then never finished and the game sat stopped, waiting on a result: Nov 27 2026).
 if(final&&!heat.runs&&heat.elapsed>=HEAT_SECONDS)heat.finished=true;
 return recorded;
}
function recordWave(heat:HeatState,wave:JudgedWave,id:string,highlights:{move?:HeatHighlight;combo?:HeatHighlight}):boolean{
 if(heat.finished)return false;
 const player=heat.entrants[0];
 if(player.waves.length>=(heat.runs??HEAT_WAVE_LIMIT))return false;
 if(player.waves.some(w=>w.id===id))return false;
 if(heat.runs){
  // A pool run: the player's wave, then each rival's answer to it (seeded: the same heat scores the same).
  player.waves.push({...averageJudgeCards(wave.cards),...(validJudgeCriteria(wave.criteria)?{criteria:{...wave.criteria}}:{}),id,number:player.waves.length+1});
  const n=player.waves.length;
  heat.entrants.slice(1).forEach((e,i)=>{if(e.waves.length<n)e.waves.push({...simulateOpponentWave(heat.seed,n,i,heat.difficulty??'tour'),id:`run-${i}-${n}`,number:n});});
  for(const key of ['move','combo'] as const){const value=highlights[key],target=key==='move'?'bestMove':'bestCombo';if(value&&Number.isFinite(value.points)&&value.points>0&&value.points>(heat[target]?.points??0))heat[target]={...value};}
  if(n>=heat.runs){heat.finished=true;heat.elapsed=HEAT_SECONDS;}
  return true;
 }
 const claim=heat.priority?.riding.player;
 if(heat.priority&&(!claim||claim.waveId!==id||claim.recorded||heat.priority.claims[claim.waveId]!=='player'||player.waves.length>=heat.priority.limit))return false;
 player.waves.push({...averageJudgeCards(wave.cards),...(validJudgeCriteria(wave.criteria)?{criteria:{...wave.criteria}}:{}),id,number:player.waves.length+1});
 if(heat.priority&&claim){claim.recorded=true;releasePriority(heat.priority,'player',heat.elapsed);}
 for(const key of ['move','combo'] as const){const value=highlights[key],target=key==='move'?'bestMove':'bestCombo';if(value&&Number.isFinite(value.points)&&value.points>0&&value.points>(heat[target]?.points??0))heat[target]={...value};}
 return true;
}
export function restoreSurfHeat(raw:string|null):HeatState|null{
 try{
  const h=JSON.parse(raw??'null');
  if(h?.version!==2||!isBreakId(h.breakId)||![1,2,3].includes(h.opponents)||h.difficulty!==undefined&&!['tour','challenger','qs'].includes(h.difficulty)||!Number.isInteger(h.seed)||!Number.isFinite(h.elapsed)||h.elapsed<0||h.elapsed>HEAT_SECONDS||typeof h.finished!=='boolean'||h.finished&&h.elapsed<HEAT_SECONDS||!Array.isArray(h.entrants)||h.entrants.length!==h.opponents+1)return null;
  const playerId=h.entrants[0]?.surferId;if(playerId!==undefined&&!isSurferId(playerId))return null;
  const restored=newSurfHeat(h.breakId,h.opponents,h.seed,playerId??surferForName(h.entrants[0]?.name)?.id,h.difficulty??'tour');restored.elapsed=h.elapsed;restored.finished=h.finished;if(h.field==='groms')restored.field='groms';
  if(h.runs!==undefined){if(!Number.isInteger(h.runs)||h.runs<1||h.runs>HEAT_WAVE_LIMIT||h.priority!==undefined)return null;restored.runs=h.runs;}
  h.entrants.forEach((e:Entrant,i:number)=>{
   if(e.surferId!==undefined){if(!isSurferId(e.surferId))throw new Error('Invalid surfer');const identity=surferProfile(e.surferId);restored.entrants[i].surferId=identity.id;restored.entrants[i].name=h.field==='groms'&&restored.entrants[i].id!=='player'?GROM_FIELD[identity.id].name:identity.name;}
   if(!Array.isArray(e.waves)||e.waves.length>1000||new Set(e.waves.map(w=>w.id)).size!==e.waves.length)throw new Error('Invalid heat');
   restored.entrants[i].waves=e.waves.map((w,n)=>{if(typeof w.id!=='string'||!Array.isArray(w.cards)||w.cards.length!==5)throw new Error('Invalid wave');return {...averageJudgeCards(w.cards as JudgeCards),...(validJudgeCriteria(w.criteria)?{criteria:{...w.criteria}}:{}),id:w.id,number:n+1};});
  });
  if(new Set(restored.entrants.map(e=>e.surferId)).size!==restored.entrants.length)return null;
  if(h.npc&&typeof h.npc.name==='string'&&h.npc.name.length>0&&h.npc.name.length<=40){const worn=restored.entrants.find(e=>e.id===h.npc.entrant);if(worn){worn.name=h.npc.name;restored.npc={entrant:worn.id,name:h.npc.name};}}
  if(h.early&&typeof h.early==='object'&&!Array.isArray(h.early))for(const [id,at] of Object.entries(h.early as Record<string,unknown>))
   if(typeof at==='number'&&Number.isFinite(at)&&at>=0&&at<=HEAT_SECONDS&&/^cpu-\d-\d+$/.test(id))restored.early={...restored.early,[id]:at};
  if(h.interference&&typeof h.interference==='object'&&!Array.isArray(h.interference))for(const [id,n] of Object.entries(h.interference as Record<string,unknown>))
   // (The player's are no longer given, main.ts: one saved before that is let go.)
   if(id!=='player'&&restored.entrants.some(e=>e.id===id)&&Number.isInteger(n)&&(n as number)>0&&(n as number)<=INTERFERENCE.max)restored.interference={...restored.interference,[id]:n as number};
  for(const key of ['bestMove','bestCombo'] as const){const v=h[key];if(v&&typeof v.name==='string'&&Number.isFinite(v.points)&&v.points>=0)restored[key]={name:v.name,points:v.points};}
  if(h.priority!==undefined){const priority=restorePriority(h.priority,restored.entrants.map(e=>e.id));if(!priority||restored.entrants.some(e=>e.waves.length>10||e.waves.length>(priority.attempts[e.id]??0)||e.waves.some(w=>priority.claims[w.id]!==e.id)))return null;restored.priority=priority;}
  return restored;
 }catch{return null;}
}


/** The horn closes entry to another wave, but a caught wave runs to completion.
 * Sample takeoffPhase before advancing the horn frame so a late pop-up cannot
 * sneak into the final-wave allowance. No takeoff state means a direct ride. */
export function competitionRideAction(heat:HeatState,state:{waveEnded:boolean;failed:boolean;settled:boolean;hasFailure:boolean;takeoffPhase?:PaddleEntry['phase'];missedEntry?:boolean}):'continue'|'next-wave'|'retry'|'judges'{
 if(heat.elapsed>=HEAT_SECONDS){
  const onWave=state.takeoffPhase===undefined||state.takeoffPhase==='popup'||state.takeoffPhase==='riding';
  return state.failed||state.waveEnded||!onWave&&!state.hasFailure&&state.settled?'judges':'continue';
 }
 if(state.waveEnded)return 'next-wave';
 if(state.failed)return state.missedEntry?'retry':'next-wave';
 return 'continue';
}

export function enableHeatPriority(heat:HeatState){
 // (A pool-runs heat has no priority: the surfers take their waves in turn.)
 if(heat.runs)return undefined;
 if(!heat.priority){
  const p=createHeatPriority(heat.entrants.map(e=>e.id));
  // Migrating a legacy in-progress heat must retain already used attempts.
  for(const entrant of heat.entrants){for(const wave of entrant.waves)p.claims[wave.id]=entrant.id;p.attempts[entrant.id]=entrant.waves.length;}
  p.queue=p.queue.filter(id=>(p.attempts[id]??0)<p.limit);
  p.missed=contestPlan(heat.breakId,heat.seed,heat.opponents,heat.difficulty??'tour').rides.filter(r=>r.start<heat.elapsed&&!Object.hasOwn(p.claims,r.id)).map(r=>r.id);
  heat.priority=p;
 }
 return heat.priority;
}
