import type {BoardId} from './surf-quiver';
import type {BreakId} from './break-profile';
import type {SurferId} from './surf-roster';
import type {RideSummary} from './ride-log';

/**
 * WORLD TOUR's career (user, Oct 2026): a THPS-style ladder that teaches the moveset without a tutorial. GROM → RIPPER
 * → QS → CT. Each venue has its own Goal Tape: five goals that name the move and its button, and a hidden one (THPS's
 * secret tape). Finishing enough of a tier's goals, its key goals among them, opens the tier's gate; winning the gate
 * wins the tier, unlocks its board and opens the next. Goals are things the ride did (ride-log.ts), never a points
 * total, so they survive a scoring change; the gates' heats and duels go through whichever judge is live.
 * Design: BreakwaterOPUS/design/tiered-career/GOAL-TAPE-LADDER.md.
 */
export const LADDER_TIERS=['grom','ripper','qs','ct'] as const;
export type LadderTier=typeof LADDER_TIERS[number];
export type LadderVenue=BreakId|'wave-pool';

export interface TapeGoal {
 id:string;label:string;
 /** The button, said the way the player presses it ('✕ at the lip'), when the goal is a move. */button?:string;
 /** One of the tier's key goals (the user's spec): all of them are needed to open the gate. */key?:boolean;
 /** The tape's hidden goal: shown as ★ ??? until it is found. */hidden?:boolean;
 target:number;unit?:string;
 /** wave: the best single wave's value counts. collect: distinct values over the waves (both sides of the peak). */
 mode:'wave'|'collect';
 read:(r:RideSummary)=>number|string;
}
export interface TierInfo {
 name:string;title:string;teaches:string;venues:readonly LadderVenue[];
 /** The wave height the tier's sessions run at (free-surf-height.ts names: 2 Menehune's … 6 Swells here). */height:number;
 /** Goals needed (key goals included) before the gate opens. */goalsToGate:number;
 gate:{label:string;venue:LadderVenue;detail:string};
 reward:BoardId;
 /** Assists the tier forces on (surf-air-controls.ts) and how much wider the hold-gauge windows are (surf-hold-gauge.ts). */
 assists:{autoCatch:boolean;carry:boolean;gaugeWidth:number};
}

const has=(r:RideSummary,...classes:string[])=>r.moves.filter(m=>classes.includes(m.maneuver));
const airs=(r:RideSummary)=>r.moves.filter(m=>m.family==='air');
/** Bottom turn into a move off the top: the rail transfer that drives a surf (counted in one wave). */
const TOP_MOVES=['top-carve','re-entry','snap','cutback','roundhouse','tail-release','tail-blast','carving-360','tail-flair','floater'];
export function railTransfers(r:RideSummary){let n=0;r.moves.forEach((m,i)=>{if(m.maneuver==='bottom-turn'&&TOP_MOVES.includes(r.moves[i+1]?.maneuver))n++;});return n;}

export const GOAL_TAPES:Partial<Record<LadderVenue,readonly TapeGoal[]>>={
 // The lab: perfect identical walls, the place to learn the board.
 'wave-pool':[
  {id:'pool-wall',label:'Ride the pool wall to wall',target:250,unit:'m',mode:'wave',read:r=>r.end==='wall'?Math.round(r.distance):0},
  {id:'pool-pump',label:'Pump it up to 32 km/h',button:'pump: compress and extend',target:32,unit:'km/h',mode:'wave',read:r=>r.pumps>=3?Math.round(r.topSpeed*3.6):0},
  {id:'pool-rail',label:'Rail to rail: bottom turn into a top turn, three times in one wave',target:3,mode:'wave',read:railTransfers},
  {id:'pool-reentry',label:'Re-entry in the PERFECT window',button:'□ at the lip',target:1,mode:'wave',read:r=>has(r,'re-entry').some(m=>m.timing==='perfect'||m.execution==='perfect')?1:0},
  {id:'pool-cutback',label:'Cutback to the curl and keep the wave',button:'○ on the face',target:1,mode:'wave',read:r=>r.moves.some((m,i)=>(m.maneuver==='cutback'||m.maneuver==='roundhouse')&&(i<r.moves.length-1||r.end!=='wipeout'))?1:0},
  {id:'pool-centre',label:'Hit a hold gauge dead centre',hidden:true,target:1,mode:'wave',read:r=>r.deadCentres},
 ],
 // The wedge: an A-frame over sand with an air section and a quick pocket tube.
 duranbah:[
  {id:'dbah-air',label:'First air: launch at the lip and land it',button:'✕ released at the lip',key:true,target:1,mode:'wave',read:r=>airs(r).length},
  {id:'dbah-tube',label:'Get covered: ride the sandbank pocket and come out',key:true,target:1,mode:'wave',read:r=>r.tubes.length},
  {id:'dbah-combo',label:'3-section combo: a move in three sections in a row, no fall',key:true,target:3,unit:'sections',mode:'wave',read:r=>r.sectionChain},
  {id:'dbah-sides',label:'Go left and go right off the peak',button:'steer to a shoulder as you paddle',target:2,unit:'ways',mode:'collect',read:r=>r.distance>=30&&r.end!=='wipeout'?r.side:''},
  {id:'dbah-indy',label:'Grab an Indy',button:'○ in the air',target:1,mode:'wave',read:r=>airs(r).some(m=>m.grabs.includes('indy'))?1:0},
  {id:'dbah-height',label:'Boost a 1.5 m air',hidden:true,target:1.5,unit:'m',mode:'wave',read:r=>Math.max(0,...airs(r).map(m=>m.airHeight))},
 ],
 // Performance walls: turns and airs, no tube, a quick cover-up on one wave in eight.
 lowers:[
  {id:'lowers-chain',label:'Link five moves without a fall',target:5,unit:'moves',mode:'wave',read:r=>r.moveChain},
  {id:'lowers-floater',label:'Floater over a section',button:'△ held at the lip',target:1,mode:'wave',read:r=>has(r,'floater').length},
  {id:'lowers-variety',label:'Cutback, re-entry and an air in one wave',target:1,mode:'wave',read:r=>has(r,'cutback','roundhouse').length&&has(r,'re-entry').length&&airs(r).length?1:0},
  {id:'lowers-grab',label:'Hold a grab for half a second',button:'○ held in the air',target:.5,unit:'s',mode:'wave',read:r=>Math.max(0,...airs(r).filter(m=>m.grabs.length).map(m=>m.held))},
  {id:'lowers-perfects',label:'Three PERFECT gauges in one wave',target:3,mode:'wave',read:r=>r.perfects},
  {id:'lowers-coverup',label:'Find the Lowers cover-up and come out of it',hidden:true,target:1,mode:'wave',read:r=>r.tubes.length},
 ],
};

export const TIERS:Record<LadderTier,TierInfo>={
 grom:{name:'GROM',title:'Local grom',teaches:'Pump for speed · rail to rail · read the sections',venues:['wave-pool','duranbah','lowers'],height:2,goalsToGate:10,
  gate:{label:'GROM COMP',venue:'duranbah',detail:'Win a heat at Duranbah'},reward:'fish',assists:{autoCatch:true,carry:true,gaugeWidth:1.4}},
 ripper:{name:'RIPPER',title:'Regional ripper',teaches:'Pick your line · stall for the tube · risk or reward',venues:['snapper','jbay','macaronis'],height:3,goalsToGate:10,
  gate:{label:'RIPPER FINAL',venue:'snapper',detail:'Beat the best local, one on one'},reward:'stepup',assists:{autoCatch:true,carry:true,gaugeWidth:1.2}},
 qs:{name:'QS',title:'Qualifying Series',teaches:'Wave selection under priority · big-wave commitment',venues:['sunset','g-land','nias','hts','waimea','beran'],height:4,goalsToGate:12,
  gate:{label:'QS SERIES',venue:'sunset',detail:'Win the Qualifying Series'},reward:'gun',assists:{autoCatch:false,carry:false,gaugeWidth:1}},
 ct:{name:'CT',title:'Championship Tour',teaches:'Nothing new: mastery, records and the world title',venues:['snapper','jbay','g-land','teahupoo','cloudbreak','pipeline'],height:4,goalsToGate:0,
  gate:{label:'WORLD TITLE',venue:'pipeline',detail:'Win the Championship Tour'},reward:'longboard',assists:{autoCatch:false,carry:false,gaugeWidth:1}},
};

export interface GoalState {value:number;tokens?:string[];done:boolean}
export interface Ladder {version:1;surferId:SurferId;won:LadderTier[];goals:Record<string,GoalState>;rides:string[]}
export const LADDER_KEY=(id:SurferId)=>`breakwater-world-tour-ladder-v1:${id}`;
export const newLadder=(surferId:SurferId):Ladder=>({version:1,surferId,won:[],goals:{},rides:[]});

/** The tier being climbed: the first not yet won (CT once all are). */
export function currentTier(l:Ladder):LadderTier{return LADDER_TIERS.find(t=>!l.won.includes(t))??'ct';}
export const tierOpen=(l:Ladder,t:LadderTier)=>LADDER_TIERS.indexOf(t)<=LADDER_TIERS.indexOf(currentTier(l));
/** The lowest tier a venue belongs to (a CT stop surfed earlier keeps its first tape). */
export function venueTier(v:LadderVenue):LadderTier|undefined{return LADDER_TIERS.find(t=>TIERS[t].venues.includes(v));}
export function tapeFor(v:LadderVenue):readonly TapeGoal[]{return GOAL_TAPES[v]??[];}
export const tierGoals=(t:LadderTier)=>TIERS[t].venues.flatMap(v=>tapeFor(v));
export function tierProgress(l:Ladder,t:LadderTier){
 const goals=tierGoals(t),done=goals.filter(g=>l.goals[g.id]?.done),keys=goals.filter(g=>g.key);
 const keysDone=keys.filter(g=>l.goals[g.id]?.done).length;
 return {done:done.length,total:goals.length,keysDone,keys:keys.length,gateOpen:tierOpen(l,t)&&!l.won.includes(t)&&done.length>=TIERS[t].goalsToGate&&keysDone===keys.length,won:l.won.includes(t)};
}
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
/** A finished wave at a venue: every goal on its tape it moved on, and the ones it completed. Waves at a venue whose
 * tier isn't open yet, or seen before (the same ride delivered twice), change nothing. */
export function recordLadderRide(l:Ladder,venue:LadderVenue,r:RideSummary):{ladder:Ladder;completed:TapeGoal[]}{
 const tier=venueTier(venue);
 if(!tier||!tierOpen(l,tier)||!r.id||l.rides.includes(r.id))return {ladder:l,completed:[]};
 const next:Ladder={...l,goals:{...l.goals},rides:[...l.rides,r.id].slice(-256)},completed:TapeGoal[]=[];
 for(const g of tapeFor(venue)){
  const prior=next.goals[g.id]??{value:0,done:false};if(prior.done)continue;
  const read=g.read(r);let state:GoalState;
  if(g.mode==='collect'){const tokens=[...new Set([...(prior.tokens??[]),...(typeof read==='string'&&read?[read]:[])])];state={value:tokens.length,tokens,done:tokens.length>=g.target};}
  else{const v=finite(read)?read:0;state={value:Math.max(prior.value,v),done:Math.max(prior.value,v)>=g.target};}
  if(state.value!==prior.value||state.done!==prior.done)next.goals[g.id]=state;
  if(state.done)completed.push(g);
 }
 return {ladder:next,completed};
}
/** The tier's gate was won: the tier is won and its board earned. Only an open gate can be won. */
export function winTierGate(l:Ladder,t:LadderTier):{ladder:Ladder;reward?:BoardId}{
 if(!tierProgress(l,t).gateOpen)return {ladder:l};
 return {ladder:{...l,won:[...l.won,t]},reward:TIERS[t].reward};
}
export function readLadder(storage:Pick<Storage,'getItem'>|undefined,id:SurferId):Ladder{
 try{
  const raw=JSON.parse(storage?.getItem(LADDER_KEY(id))??'null') as Ladder|null;
  if(!raw||raw.version!==1||raw.surferId!==id||!Array.isArray(raw.won)||!raw.won.every(t=>LADDER_TIERS.includes(t))||!Array.isArray(raw.rides)||!raw.rides.every(x=>typeof x==='string')||!raw.goals||typeof raw.goals!=='object')return newLadder(id);
  const goals:Record<string,GoalState>={};
  for(const [k,g] of Object.entries(raw.goals)){if(!g||!finite(g.value)||g.value<0||typeof g.done!=='boolean'||g.tokens!==undefined&&!(Array.isArray(g.tokens)&&g.tokens.every(x=>typeof x==='string')))return newLadder(id);goals[k]={value:g.value,done:g.done,...(g.tokens?{tokens:[...g.tokens]}:{})};}
  // Tiers are won in order: a save claiming a later one without the earlier is damaged.
  const won=LADDER_TIERS.filter(t=>raw.won.includes(t));if(won.some((t,i)=>LADDER_TIERS[i]!==t))return newLadder(id);
  return {version:1,surferId:id,won,goals,rides:raw.rides.slice(-256)};
 }catch{return newLadder(id);}
}
export function writeLadder(storage:Pick<Storage,'setItem'>|undefined,l:Ladder){try{storage?.setItem(LADDER_KEY(l.surferId),JSON.stringify(l));return !!storage;}catch{return false;}}
