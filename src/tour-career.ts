import {TOUR_BREAK_IDS as BREAK_IDS,hasBreakFinale,isBreakId,type BreakId} from './break-profile';
import {GROM_FIELD,SURFER_IDS,isSurferId,surferProfile,type SurferId} from './surf-roster';
import {POOL_RUNS,heatStandings,newSurfHeat,restoreSurfHeat,simulateOpponentWave,type HeatState} from './surf-heat';
import {CHALLENGER_SCORE_SCALE} from './contest-plan';

/** World Tour event points. Every one of the eight draw places is unique. */
export const EVENT_POINTS={1:1000,2:400,3:250,4:200,5:150,6:120,7:90,8:60,/** Out in the opening round. */9:30} as const;
/** Difficulty used for CPU-only bracket matches in the learner circuit. */
export const CHALLENGER_CPU_DIFFICULTY=CHALLENGER_SCORE_SCALE;
export type Placing=keyof typeof EVENT_POINTS;
/** The CT ('tour'), its relegation series, and the career ladder's circuits (career-ladder.ts): the GROM COMP, the
 * Qualifying Series and the ladder's own CT season ('ct', the tour's rules on a save of its own). */
export const CAREER_CIRCUITS=['tour','challenger','grom','qs','ct'] as const;
/** The circuit with three lives: the old tour. (The ladder's CT is points only, with a mid-season cut: midSeasonCut;
 * the user, Nov 24 2026.) */
const livesCircuit=(c:CareerCircuit)=>c==='tour';
/** The circuits that meet the tour's own field. */
const tourField=(c:CareerCircuit)=>c==='tour'||c==='ct';
export type CareerCircuit=typeof CAREER_CIRCUITS[number];
export const isCareerCircuit=(c:unknown):c is CareerCircuit=>typeof c==='string'&&(CAREER_CIRCUITS as readonly string[]).includes(c);
/** The CT meets the tour's field and the QS a field between that and the learners every other circuit meets. */
export const circuitDifficulty=(c:CareerCircuit|undefined)=>c===undefined||tourField(c)?'tour' as const:c==='qs'?'qs' as const:'challenger' as const;
/** `round` -1 is an event's opening round (TourEvent.opening): the player against a wildcard (`npc`). */
export interface DrawMatch {id:string;round:-1|0|1|2;slot:number;surfers:SurferId[];winner?:SurferId;heat?:HeatState;attempt:number;npc?:Wildcard}
/** Every event opens with a round before the quarterfinals (user, Nov 24 2026: "add opening round and add some NPC's as
 * required"): each of the eight seeds meets a wildcard, a local trialist who is not on the tour. Only the player's
 * opening heat is surfed and kept; the other seeds go through. Win it for the quarterfinal; lose it and you are out in
 * ninth, the wildcard taking your quarterfinal and going no further. A wildcard wears a roster surfer's slot (`surfers[1]`:
 * his look in the water) under his own name. Events begun before this have no opening round. */
/** Where an event is held: a break, or the wave pool (the GROM tour's last event, the user, Nov 25 2026). A pool event's
 * heats are pool runs (surf-heat.ts POOL_RUNS); their reports carry a break all the same, for the judges and the rival's
 * waves: Lowers stands in, a performance wall too (as timed-run.ts poolStandIn). */
export type EventVenue=BreakId|'wave-pool';
export const POOL_HEAT_BREAK:BreakId='lowers';
export const isEventVenue=(v:unknown):v is EventVenue=>v==='wave-pool'||isBreakId(v);
export const heatBreak=(v:EventVenue):BreakId=>v==='wave-pool'?POOL_HEAT_BREAK:v;
export interface TourEvent {id:string;breakId:EventVenue;seed:number;matches:DrawMatch[];complete:boolean;circuit?:CareerCircuit;opening?:DrawMatch;
 /** Round Two (the user, Nov 25 2026: every event, the GROM tour's too, runs "R1 R2 QF SF F minimum"): a second round
  * before the quarterfinals, against another wildcard, surfed once Round One is won. Events begun before it have none. */opening2?:DrawMatch}
export interface Wildcard {name:string;country:string;flag:string}
/** The wildcards: made-up names, no one real. */
export const WILDCARDS:readonly Wildcard[]=[
 {name:'Rusty Mackle',country:'Australia',flag:'au'},{name:'Tane Wirihana',country:'New Zealand',flag:'nz'},{name:'Jojo Baptiste',country:'France',flag:'fr'},
 {name:'Kimo Halvorsen',country:'Hawaii',flag:'haw'},{name:'Deco Farias',country:'Brazil',flag:'br'},{name:'Sipho Dlamini',country:'South Africa',flag:'za'},
 {name:'Wayan Putra',country:'Indonesia',flag:'id'},{name:'Beto Carvalho',country:'Brazil',flag:'br'},{name:'Baz Kettering',country:'Australia',flag:'au'},
 {name:'Kenji Morita',country:'Japan',flag:'jp'},{name:'Remy Castaing',country:'France',flag:'fr'},{name:'Koa Makani',country:'Hawaii',flag:'haw'},
];
export const OPENING_ID='r1',OPENING2_ID='r2';
/** An event's rounds before its quarterfinals, in order. */
export const openingRounds=(event:TourEvent):DrawMatch[]=>[event.opening,event.opening2].filter((o):o is DrawMatch=>!!o);
/** A match's round as the menus say it. */
export const roundLabel=(m:Pick<DrawMatch,'round'>&{id?:string})=>m.round<0?m.id===OPENING2_ID?'ROUND TWO':'ROUND ONE':['QUARTERFINAL','SEMIFINAL','FINAL'][m.round];
/** Who the player meets in a match: the wildcard, a grom (the GROM COMP's field) or the tour surfer. */
export function rivalName(event:TourEvent,match:DrawMatch,player:SurferId){
 const id=match.surfers.find(s=>s!==player);
 return match.npc?.name??(id?event.circuit==='grom'?GROM_FIELD[id].name:surferProfile(id).name:'');
}
/** The player went out in the opening round. */
const lostOpening=(event:TourEvent)=>openingRounds(event).find(o=>!!o.winner&&o.winner!==o.surfers[0]);
const outInOpening=(event:TourEvent)=>!!lostOpening(event);
/** `circuit` was added without changing the v1 save format. Old Tour saves
 * omit it and are normalized to `tour` when read. */
export interface Career {version:1;year:number;surferId:SurferId;events:TourEvent[];heats:HeatState[];circuit?:CareerCircuit}
export type CareerStorage=Pick<Storage,'getItem'|'setItem'>;
/** Keep the original Tour key so existing v1 saves remain discoverable. */
export const careerKey=(id:SurferId,circuit:CareerCircuit='tour')=>circuit==='tour'?`breakwater-career-v1:${id}`:`breakwater-career-v1:${circuit}:${id}`;
export const newCareer=(surferId:SurferId,year=new Date().getFullYear(),circuit:CareerCircuit='tour'):Career=>({version:1,year,surferId,events:[],heats:[],circuit});
export const heatIdentity=(h:HeatState)=>JSON.stringify([h.breakId,h.seed,h.entrants[0].surferId,h.entrants[0].waves.map(w=>w.id)]);
export function readCareer(storage:CareerStorage|undefined,id:SurferId,circuit:CareerCircuit='tour'):{career:Career;status:'ready'|'unavailable'|'damaged'}{
 const empty=newCareer(id,new Date().getFullYear(),circuit);if(!storage)return {career:empty,status:'unavailable'};
 let raw:string|null;try{raw=storage.getItem(careerKey(id,circuit));}catch{return {career:empty,status:'unavailable'};}
 if(raw===null)return {career:empty,status:'ready'};
 try{
  const c=JSON.parse(raw) as Career;
  if(c.version!==1||c.surferId!==id||!Number.isInteger(c.year)||c.year<2000||!Array.isArray(c.events)||c.events.length>BREAK_IDS.length||!Array.isArray(c.heats)||c.circuit!==undefined&&c.circuit!==circuit)throw Error('Invalid career');
  if(c.circuit===undefined){if(circuit!=='tour')throw Error('Missing challenger circuit');c.circuit='tour';}
  c.heats=c.heats.map(h=>{const restored=restoreSurfHeat(JSON.stringify(h));if(!restored?.finished||restored.entrants[0].surferId!==id)throw Error('Invalid heat');return gromNames(restored,id);});
  if(new Set(c.heats.map(heatIdentity)).size!==c.heats.length)throw Error('Duplicate heat');
  const breaks=new Set<EventVenue>();let active=0;
  for(const e of c.events){
   if(!isEventVenue(e.breakId)||breaks.has(e.breakId)||e.id!==`${c.year}-${e.breakId}-${e.seed}`||!Number.isInteger(e.seed)||typeof e.complete!=='boolean'||e.circuit!==undefined&&e.circuit!==c.circuit||!Array.isArray(e.matches)||e.matches.length!==7)throw Error('Invalid event');
   breaks.add(e.breakId);if(!e.complete)active++;
   const template=makeMatches(id);
   e.matches.forEach((m,i)=>{
    const t=template[i];
    if(m.id!==t.id||m.round!==t.round||m.slot!==t.slot||!Array.isArray(m.surfers)||![0,2].includes(m.surfers.length)||new Set(m.surfers).size!==m.surfers.length||!m.surfers.every(isSurferId)||!Number.isInteger(m.attempt)||m.attempt<0)throw Error('Invalid match');
    if(m.round===0&&m.surfers.join()!==t.surfers.join())throw Error('Invalid seeding');
    if(m.round>0){const previous=e.matches.filter(p=>p.round===m.round-1).slice(m.slot*2,m.slot*2+2);const expected=previous.every(p=>p.winner)?previous.map(p=>p.winner!):[];if(m.surfers.join()!==expected.join())throw Error('Invalid progression');}
    if(m.winner){const h=restoreSurfHeat(JSON.stringify(m.heat));if(!h?.finished||!m.surfers.includes(m.winner)||h.breakId!==heatBreak(e.breakId)||h.seed!==matchSeed(e,m)||h.entrants.length!==2||!h.entrants.every(p=>m.surfers.includes(p.surferId))||heatWinner(h)!==m.winner)throw Error('Invalid winner');m.heat=gromNames(h,id);}
    else if(m.heat)throw Error('Unfinished match has a report');
   });
   for(const [o,oid] of [[e.opening,OPENING_ID],[e.opening2,OPENING2_ID]] as const){
    if(!o)continue;
    if(o.id!==oid||o.round!==-1||!Array.isArray(o.surfers)||o.surfers.length!==2||o.surfers[0]!==id||!isSurferId(o.surfers[1])||o.surfers[1]===id||!Number.isInteger(o.attempt)||o.attempt<0||!o.npc||typeof o.npc.name!=='string'||!o.npc.name||o.npc.name.length>40)throw Error('Invalid opening round');
    if(o.winner){const h=restoreSurfHeat(JSON.stringify(o.heat));if(!h?.finished||!o.surfers.includes(o.winner)||h.breakId!==heatBreak(e.breakId)||h.seed!==matchSeed(e,o)||heatWinner(h)!==o.winner)throw Error('Invalid opening result');o.heat=h;}
    // (Round Two is surfed only once Round One is won; lost there, the event was played out without it.)
    else if(o.heat||e.matches.some(m=>m.winner)&&!(o===e.opening2&&outInOpening(e)))throw Error('Opening round not surfed');
    if(o===e.opening2&&(o.winner||o.heat)&&e.opening?.winner!==id)throw Error('Round two before round one');
    if(o===e.opening2&&!e.opening)throw Error('Round two without round one');
   }
   if(e.complete!==!!e.matches[6].winner)throw Error('Invalid event status');
   // Older v1 saves used shared 5th/3rd-place buckets. Keep those saves
   // readable; eventPlacings derives the current unique ordering on demand.
   if(e.complete&&Object.keys(eventPlacings(e)).length!==SURFER_IDS.length)throw Error('Invalid event places');
  }
  if(active>1)throw Error('Multiple active events');
  return {career:c,status:'ready'};
 }catch{return {career:empty,status:'damaged'};}
}
/** A GROM COMP heat read back: everyone but the player is a grom (a heat between two CPU groms has no player in it). */
function gromNames(h:HeatState,player:SurferId){if(h.field==='groms')for(const e of h.entrants)if(e.surferId!==player&&h.npc?.entrant!==e.id)e.name=GROM_FIELD[e.surferId].name;return h;}
export function writeCareer(storage:CareerStorage|undefined,career:Career){
 if(!storage)return false;
 const circuit=career.circuit??'tour';if(!isCareerCircuit(circuit))return false;
 try{storage.setItem(careerKey(career.surferId,circuit),JSON.stringify({...career,circuit}));return true;}catch{return false;}
}
function makeMatches(player:SurferId):DrawMatch[]{
 const field=[player,...SURFER_IDS.filter(id=>id!==player)];
 return [0,1,2].flatMap(round=>Array.from({length:4>>round},(_,slot)=>({id:`r${round}-${slot}`,round:round as 0|1|2,slot,surfers:round===0?field.slice(slot*2,slot*2+2):[],attempt:0})));
}
/** `opening` false: an event of the old format, straight into the quarterfinals. */
export function startTourEvent(career:Career,breakId:EventVenue,seed:number,opening=true):TourEvent|null{
 const circuit=career.circuit??'tour';
 if(!isCareerCircuit(circuit)||livesCircuit(circuit)&&tourStatus(career).losses>=3||breakId!=='wave-pool'&&!hasBreakFinale(breakId)||!Number.isInteger(seed)||career.events.length>=BREAK_IDS.length||career.events.some(e=>!e.complete||e.breakId===breakId))return null;
 const event:TourEvent={id:`${career.year}-${breakId}-${seed}`,breakId,seed,matches:makeMatches(career.surferId),complete:false,circuit};
 if(opening){
  const others=SURFER_IDS.filter(id=>id!==career.surferId),n=(seed>>>0);
  event.opening={id:OPENING_ID,round:-1,slot:0,surfers:[career.surferId,others[n%others.length]],attempt:0,npc:WILDCARDS[n%WILDCARDS.length]};
  // Round Two: another wildcard, in another surfer's slot.
  event.opening2={id:OPENING2_ID,round:-1,slot:0,surfers:[career.surferId,others[(n+3)%others.length]],attempt:0,npc:WILDCARDS[(n+1+Math.floor(n/WILDCARDS.length)%(WILDCARDS.length-1))%WILDCARDS.length]};
 }
 career.events.push(event);return event;
}
// (The rounds before the quarterfinals are not in `matches`: Round One seeds from -1, Round Two from -2.)
export const matchSeed=(event:TourEvent,match:DrawMatch)=>(event.seed+(match.round<0&&match.id===OPENING2_ID?-2:event.matches.indexOf(match))*7919+match.attempt*104729)>>>0;
export function nextPlayerMatch(event:TourEvent,player:SurferId){
 if(event.complete)return undefined;
 // Round One, then Round Two: each must be won to go on.
 for(const o of openingRounds(event)){if(!o.winner)return o.surfers[0]===player?o:undefined;if(o.winner!==o.surfers[0])return undefined;}
 return event.matches.find(m=>m.surfers.includes(player)&&!m.winner);
}
export function createDrawHeat(event:TourEvent,match:DrawMatch,player:SurferId):HeatState{
 if(match.winner||match.surfers.length!==2||!match.surfers.includes(player))throw Error('Match is not ready');
 const heat=newSurfHeat(heatBreak(event.breakId),1,matchSeed(event,match),player,circuitDifficulty(event.circuit)),rival=surferProfile(match.surfers.find(id=>id!==player));
 heat.entrants[1].surferId=rival.id;heat.entrants[1].name=rival.name;
 if(event.breakId==='wave-pool')heat.runs=POOL_RUNS;
 // The GROM COMP meets groms (surf-roster.ts GROM_FIELD), in the same slots.
 if(event.circuit==='grom'){heat.field='groms';heat.entrants[1].name=GROM_FIELD[rival.id].name;}
 // An opening-round heat: the wildcard, in that surfer's slot.
 if(match.npc){heat.entrants[1].name=match.npc.name;heat.npc={entrant:heat.entrants[1].id,name:match.npc.name};}
 return heat;
}
export function heatWinner(heat:HeatState):SurferId|undefined{
 const standings=heatStandings(heat).standings;
 return standings.length===2&&standings[0].total>standings[1].total?standings[0].surferId:undefined;
}
/** `wildcard`: the player went out in the opening round, so the wildcard surfs this quarterfinal in his slot and loses it. */
function simulateMatch(event:TourEvent,match:DrawMatch,wildcard?:Wildcard){
 // A tied CPU heat is replayed too. Use the same judged-wave simulator as gameplay.
 for(let replay=0;replay<100;replay++){
  const h=createDrawHeat(event,match,match.surfers[0]);
  // (Two groms when it's the GROM COMP: neither is the player.)
  if(h.field==='groms')h.entrants[0].name=GROM_FIELD[h.entrants[0].surferId].name;
  h.entrants.forEach((e,i)=>{e.waves=Array.from({length:4},(_,n)=>({...simulateOpponentWave(h.seed,n+1,i,circuitDifficulty(event.circuit)),id:`${match.id}-${match.attempt}-${i}-${n}`,number:n+1}));});h.elapsed=180;h.finished=true;
  if(wildcard){h.entrants[0].name=wildcard.name;h.npc={entrant:h.entrants[0].id,name:wildcard.name};}
  const winner=heatWinner(h);if(winner&&!(wildcard&&winner===match.surfers[0])){match.heat=h;match.winner=winner;return;}match.attempt++;
 }
 throw Error('CPU match could not resolve');
}
function seedNextRound(event:TourEvent,round:number){
 const prior=event.matches.filter(m=>m.round===round);
 if(prior.some(m=>!m.winner))return;
 event.matches.filter(m=>m.round===round+1).forEach((m,i)=>{m.surfers=[prior[i*2].winner!,prior[i*2+1].winner!];});
}
export function recordCareerHeat(career:Career,heat:HeatState,eventId?:string,matchId?:string):'ignored'|'duplicate'|'recorded'|'advanced'|'replay'|'event-complete'{
 if(!heat.finished||heat.entrants[0].surferId!==career.surferId||!heat.entrants[0].waves.length)return 'ignored';
 const normalized=restoreSurfHeat(JSON.stringify(heat));if(!normalized)return 'ignored';
 if(career.heats.some(h=>heatIdentity(h)===heatIdentity(heat)))return 'duplicate';
 if(eventId||matchId){
  const e=career.events.find(e=>e.id===eventId),m=e&&nextPlayerMatch(e,career.surferId);
  if(!e||!m||m.id!==matchId||heat.breakId!==heatBreak(e.breakId)||heat.seed!==matchSeed(e,m)||heat.entrants.length!==2||!heat.entrants.every(p=>m.surfers.includes(p.surferId)))return 'ignored';
  career.heats.push(normalized);const winner=heatWinner(normalized);
  if(!winner){m.attempt++;return 'replay';}
  m.heat=normalized;m.winner=winner;
  if(m.round<0){
   if(winner===career.surferId)return 'advanced';
   // Out in the opening round: the event is played out without him, the wildcard in his quarterfinal.
   for(let round=0;round<=2;round++){for(const match of e.matches.filter(x=>x.round===round))if(!match.winner)simulateMatch(e,match,match.surfers.includes(career.surferId)?m.npc:undefined);seedNextRound(e,round);}
   e.complete=true;return 'event-complete';
  }
  for(let round=m.round;round<=2;round++){
   const matches=e.matches.filter(match=>match.round===round);
   for(const match of matches)if(!match.winner){if(match.surfers.includes(career.surferId)&&winner===career.surferId)continue;simulateMatch(e,match);}
   seedNextRound(e,round);
   if(winner===career.surferId)break;
  }
  e.complete=!!e.matches[6].winner;return e.complete?'event-complete':'advanced';
 }
 career.heats.push(normalized);return 'recorded';
}
/** The losers of one decided round, in placing order: heat total, then best wave, then roster order. */
function roundLosers(event:TourEvent,round:0|1):SurferId[]{
 type Loser={id:SurferId;total:number;best:number;roster:number};
 const stats=(match:DrawMatch,id:SurferId):Loser=>{
  let total=0,best=0;
  if(match.heat){try{const standing=heatStandings(match.heat).standings.find(row=>row.surferId===id);total=standing?.total??0;best=standing?.best[0]?.score??0;}catch{}}
  return {id,total,best,roster:Math.max(0,SURFER_IDS.indexOf(id))};
 };
 // (Out in the opening round, the player is not one of the quarterfinals' losers: the wildcard surfed his.)
 const gone=lostOpening(event)?.surfers[0];
 const losers=event.matches.filter(match=>match.round===round&&match.winner).flatMap(match=>match.surfers.filter(id=>id!==match.winner&&id!==gone).map(id=>stats(match,id)));
 losers.sort((a,b)=>b.total-a.total||b.best-a.best||a.roster-b.roster);
 return losers.map(loser=>loser.id);
}
export function eventPlacings(event:TourEvent):Partial<Record<SurferId,Placing>>{
 if(!event.complete)return {};
 const places:Partial<Record<SurferId,Placing>>={};
 const final=event.matches.find(match=>match.round===2),finalWinner=final?.winner;
 if(!finalWinner)return {};
 places[finalWinner]=1;
 if(final){for(const id of final.surfers)if(id!==finalWinner)places[id]=2;}
 for(const round of [1,0] as const){const first=round===1?3:5;roundLosers(event,round).forEach((id,index)=>{places[id]=(first+index) as Placing;});}
 {const lost=lostOpening(event);if(lost)places[lost.surfers[0]]=9;}
 return places;
}
/** Each surfer's place in an event as it stands: the final places once it is complete; while it runs, an
 * eliminated surfer's place (exact once their whole round is decided, else the lowest it can be) and, for a
 * surfer still in, the lowest place they can now finish. `alive` lists the surfers still in. */
export function provisionalPlacings(event:TourEvent):{places:Partial<Record<SurferId,Placing>>;alive:SurferId[]}{
 if(event.complete)return {places:eventPlacings(event),alive:[]};
 const places:Partial<Record<SurferId,Placing>>={},alive:SurferId[]=[];
 const band={0:{first:5,count:4},1:{first:3,count:2},2:{first:1,count:2}} as const;
 const lowest=(round:0|1|2)=>(band[round].first+band[round].count-1) as Placing;
 for(const id of event.matches.filter(m=>m.round===0).flatMap(m=>m.surfers)){
  const last=event.matches.filter(m=>m.surfers.includes(id)).sort((a,b)=>b.round-a.round)[0];
  if(!last)continue;
  if(last.winner&&last.winner!==id){
   const round=last.round as 0|1|2;
   if(round<2&&event.matches.filter(m=>m.round===round).every(m=>m.winner)){const order=roundLosers(event,round as 0|1);places[id]=(band[round].first+order.indexOf(id)) as Placing;}
   else places[id]=lowest(round);
  }else{alive.push(id);places[id]=last.winner===id?lowest(Math.min(2,last.round+1) as 0|1|2):lowest(last.round as 0|1|2);}
 }
 // (The opening round still to surf: the player can yet finish ninth.)
 for(const o of openingRounds(event))if(!o.winner)places[o.surfers[0]]=9;
 return {places,alive};
}
export interface LiveRanking {id:SurferId;name:string;points:number;rank:number;/** Places up (+) or down (−) since the standings before the latest event. */move:number;/** Still in the event under way (undefined when none is). */alive?:boolean}
/** The live tour rankings: completed events plus each surfer's guaranteed result in the event under way,
 * with movement against the standings before that event (or before the last event, between events). */
export function liveRankings(career:Career):LiveRanking[]{
 const live=career.events.find(e=>!e.complete),done=career.events.filter(e=>e.complete);
 const before=seasonStandings({...career,events:live?done:done.slice(0,-1)});
 const now=seasonStandings({...career,events:done});
 const current=live?provisionalPlacings(live):undefined;
 if(current){
  for(const [id,place] of Object.entries(current.places) as [SurferId,Placing][]){const row=now.find(r=>r.id===id)!;row.points+=EVENT_POINTS[place];row.events++;}
  now.sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
  now.forEach((row,i)=>row.rank=row.events?(i&&row.points===now[i-1].points?now[i-1].rank:i+1):0);
 }
 const hadRank=before.some(r=>r.rank>0);
 return now.map(row=>{const prior=before.find(r=>r.id===row.id)!;return {id:row.id,name:row.name,points:row.points,rank:row.rank,move:hadRank&&prior.rank&&row.rank?prior.rank-row.rank:0,alive:current?current.alive.includes(row.id):undefined};});
}
export interface TourStatus {lives:number;losses:number;division:CareerCircuit;complete:boolean}
/** Derive the Tour gate from completed event placings. Heat ties and
 * non-contest/wipeout reports never create a completed event, so they cannot
 * consume a life. A Challenger save is isolated and has no Tour lives. */
export function tourStatus(career:Career):TourStatus{
 const completed=career.events.filter(event=>event.complete),losses=completed.reduce((count,event)=>count+(eventPlacings(event)[career.surferId]===1?0:1),0);
 const circuit=career.circuit??'tour',relegated=livesCircuit(circuit)&&losses>=3;
 return {lives:livesCircuit(circuit)?Math.max(0,3-losses):0,losses,division:relegated?'challenger':circuit,complete:completed.length>=BREAK_IDS.length||relegated};
}
/** The mid-season cut (user, Nov 24 2026: "let pro be points based but if your in the bottom half of leaderboard at
 * midway season you get booted off tour"): once half a season's events are complete (rounded up), a surfer ranked in the
 * bottom half of the field on points at that moment is off the tour. Judged once, on the standings as they stood after
 * that event, so nothing later changes it. `rank` is the player's then (or now, before the cut is reached). */
export function midSeasonCut(career:Career,seasonEvents:number){
 const at=Math.ceil(seasonEvents/2),done=career.events.filter(e=>e.complete),reached=done.length>=at;
 const rows=seasonStandings({...career,events:reached?done.slice(0,at):done}),rank=rows.find(r=>r.id===career.surferId)?.rank??0,safe=Math.floor(SURFER_IDS.length/2);
 return {at,done:done.length,reached,rank,safe,cut:reached&&(rank===0||rank>safe)};
}
export function seasonStandings(career:Career){
 const rows=SURFER_IDS.map(id=>({id,name:surferProfile(id).name,points:0,wins:0,events:0,rank:0,results:{} as Partial<Record<EventVenue,{place:Placing;points:number}>>}));
 for(const e of career.events)for(const [id,p] of Object.entries(eventPlacings(e)) as [SurferId,Placing][]){const row=rows.find(r=>r.id===id)!;row.points+=EVENT_POINTS[p];row.events++;if(p===1)row.wins++;row.results[e.breakId]={place:p,points:EVENT_POINTS[p]};}
 rows.sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
 rows.forEach((row,i)=>row.rank=row.events?(i&&row.points===rows[i-1].points?rows[i-1].rank:i+1):0);return rows;
}
export function saveFinishedCareerHeat(storage:CareerStorage|undefined,heat:HeatState,eventId?:string,matchId?:string,circuit:CareerCircuit='tour'){
 const {career,status}=readCareer(storage,heat.entrants[0].surferId,circuit);if(status!=='ready')return status;
 const result=recordCareerHeat(career,heat,eventId,matchId);
 if(result==='ignored'||result==='duplicate')return result;
 return writeCareer(storage,career)?result:'unavailable';
}
