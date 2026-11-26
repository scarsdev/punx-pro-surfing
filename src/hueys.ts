import type {LadderTier,LadderVenue} from './career-ladder';

/**
 * HUEYS: the PRO TOUR's continues (user, Nov 24 2026: "tour mode needs to give users max 10 waves to acheive the stage
 * goal and then they need to use a continue. 3 continues (maybe we call them HUEYS…) and your gameover"), named for
 * Huey, the surfers' god of surf. Pure rules and the save; the screens are huey-screens.ts, the HUD huey-hud.ts.
 *
 * - A tour stage gives HUEYS.waves waves to make its goal. A wave is used once it is being ridden (the pop-up made); a
 *   missed paddle costs nothing.
 * - Out of waves without the goal: a HUEY buys another set at the same stage, or the run is given up.
 * - No HUEYS left, or the continue declined: game over. Back to the PRO TOUR with the stage not passed; the HUEYS in
 *   hand go back to HUEYS.start. Goals already made, unlocks and career results are never taken back.
 * - A hidden Gilgamesh statue (GILGAMESH_STATUES) is one more HUEY, to HUEYS.cap at most, found once in a save.
 */
export const HUEYS={/** In hand on a new save, and again after a game over. */start:3,/** The most in hand (statues). */cap:5,
 /** Waves a stage gives to make its goal, and each HUEY buys again. */waves:10} as const;

export const HUEYS_KEY='punx-hueys-v1';
export interface HueySave {version:1;held:number;/** Statues found (GILGAMESH_STATUES ids), each once. */found:string[]}
type ReadStore=Pick<Storage,'getItem'>;
type Store=Pick<Storage,'getItem'|'setItem'>;
export const newHueys=():HueySave=>({version:1,held:HUEYS.start,found:[]});
/** The save, a damaged or missing one read as new. */
export function readHueys(storage:ReadStore|undefined):HueySave{
 try{
  const raw=JSON.parse(storage?.getItem(HUEYS_KEY)??'null') as HueySave|null;
  if(!raw||raw.version!==1||!Number.isInteger(raw.held)||raw.held<0||!Array.isArray(raw.found))return newHueys();
  return {version:1,held:Math.min(HUEYS.cap,raw.held),found:[...new Set(raw.found.filter(id=>GILGAMESH_STATUES.some(s=>s.id===id)))]};
 }catch{return newHueys();}
}
export function writeHueys(storage:Pick<Storage,'setItem'>|undefined,save:HueySave){try{storage?.setItem(HUEYS_KEY,JSON.stringify(save));return !!storage;}catch{return false;}}
/** One HUEY spent on a continue: false with none in hand (nothing changes). */
export function spendHuey(storage:Store|undefined):{spent:boolean;save:HueySave}{
 const save=readHueys(storage);if(save.held<1)return {spent:false,save};
 const next={...save,held:save.held-1};writeHueys(storage,next);return {spent:true,save:next};
}
/** Game over: the HUEYS in hand back to the starting three (more, kept: a statue's HUEY is not lost by giving up). */
export function restoreHueys(storage:Store|undefined):HueySave{
 const save=readHueys(storage),next={...save,held:Math.max(save.held,HUEYS.start)};writeHueys(storage,next);return next;
}

/** Where a statue hides on its wave (the opposite of the stop's secret tape, secret-tapes.ts, so the two never sit
 * together): deep in the wave's last barrel section after a long tube, or high above its last air section, where
 * only a super air goes. */
export type StatueHide='deep-tube'|'super-air';
export interface GilgameshStatue {readonly id:string;readonly tier:LadderTier;readonly venue:LadderVenue;readonly hide:StatueHide;
 /** deep-tube: seconds held in the barrel first. super-air: metres above the lip. */readonly need:number;readonly where:string}
/** Rare (the user: "hide the odd rare gilgemesh throughout the game in very rar locations only"): four in the whole
 * game, each at a stop's warm-up session (pickups are off in heats). */
export const GILGAMESH_STATUES:readonly GilgameshStatue[]=[
 {id:'grom:duranbah',tier:'grom',venue:'duranbah',hide:'deep-tube',need:2,where:'Duranbah · deep in the sandbank pocket after a 2-second tube'},
 {id:'qs:jbay',tier:'qs',venue:'jbay',hide:'super-air',need:3,where:'J-Bay · 3 m above the last air section, on a super air'},
 {id:'qs:beran',tier:'qs',venue:'beran',hide:'super-air',need:3.5,where:'Beran · 3.5 m above the last air section, on a super air'},
 {id:'ct:waimea',tier:'ct',venue:'waimea',hide:'deep-tube',need:3.5,where:'Waimea · deep in the mega barrel after a 3.5-second tube'},
];
export const statueAt=(tier:LadderTier|undefined,venue:LadderVenue|undefined)=>GILGAMESH_STATUES.find(s=>s.tier===tier&&s.venue===venue);
export const GILGAMESH={/** Shown this far ahead down the line (m). */showAhead:50,/** Deep: u at most this. */deepU:.205,reach:{tube:4,air:5}} as const;
export interface StatuePickup {readonly id:string;readonly char:'gilgamesh';readonly spot:'barrel'|'peak';readonly hide:StatueHide;readonly need:number;readonly x:number;readonly u:number;collected:boolean}
/** Where this wave hides the statue: its last barrel section (none on this wave: no statue), or above its last air
 * section (its end section where it has none). */
export function placeStatue(statue:GilgameshStatue,o:{startX:number;endX?:number;air?:readonly number[];barrel?:readonly number[];barrels:boolean}):StatuePickup|undefined{
 const after=(xs:readonly number[]|undefined)=>(xs??[]).filter(x=>Number.isFinite(x)&&x>=o.startX+40).sort((a,b)=>a-b);
 const end=o.endX!==undefined&&Number.isFinite(o.endX)?o.endX:o.startX+400;
 if(statue.hide==='deep-tube'){
  const tubes=o.barrels?after(o.barrel).filter(x=>x<end-12):[];if(!tubes.length)return undefined;
  return {id:statue.id,char:'gilgamesh',spot:'barrel',hide:'deep-tube',need:statue.need,x:tubes.at(-1)!,u:.19,collected:false};
 }
 return {id:statue.id,char:'gilgamesh',spot:'peak',hide:'super-air',need:statue.need,x:after(o.air).filter(x=>x<end-20).at(-1)??end-40,u:.25,collected:false};
}
export interface StatueRider {x:number;u:number;grounded:boolean;airHeight:number;inBarrel:boolean;tubeTime:number;superAir:boolean}
/** The rider takes the statue now. */
export function statueHit(p:StatuePickup,r:StatueRider){
 const dx=Math.abs(r.x-p.x);if(!Number.isFinite(dx))return false;
 if(p.hide==='deep-tube')return r.inBarrel&&r.tubeTime>=p.need&&r.u<=GILGAMESH.deepU&&dx<=GILGAMESH.reach.tube;
 return !r.grounded&&r.superAir&&r.airHeight>=p.need&&dx<=GILGAMESH.reach.air;
}
/** Whether a statue is still there to find: not found yet, and room in hand for its HUEY (at the cap it waits). */
export const statueWaiting=(save:HueySave,statue:GilgameshStatue)=>!save.found.includes(statue.id)&&save.held<HUEYS.cap;
/** A statue found: one more HUEY, the first time only. */
export function findStatue(storage:Store|undefined,statue:GilgameshStatue):{found:boolean;save:HueySave}{
 const save=readHueys(storage);if(!statueWaiting(save,statue))return {found:false,save};
 const next:HueySave={...save,held:Math.min(HUEYS.cap,save.held+1),found:[...save.found,statue.id]};writeHueys(storage,next);return {found:true,save:next};
}

/** A stage's wave budget. `id` names the stage (its address), so a reload mid-stage does not hand the waves back. */
export interface HueyStage {id:string;limit:number;used:number;/** Every wave ridden at the stage, goals made or not: the count shown (the user, Nov 26 2026: "count the whole
 * stage"; the set of waves for a goal still starts again when it is made). */ridden?:number}
export const STAGE_KEY='punx-huey-stage';
export const newHueyStage=(id:string,limit:number=HUEYS.waves):HueyStage=>({id,limit,used:0,ridden:0});
export const wavesLeft=(s:HueyStage)=>Math.max(0,s.limit-s.used);
/** A wave is being ridden: one used. False when there was none left to use. */
export function useWave(s:HueyStage){if(s.used>=s.limit)return false;s.used++;s.ridden=(s.ridden??s.used-1)+1;return true;}
/** The goal made, or a HUEY spent: a fresh set of waves. */
export function refillWaves(s:HueyStage){s.used=0;}
/** Where a stage with its waves gone stands: the continue offered with a HUEY in hand, else game over. */
export const stageVerdict=(s:HueyStage,held:number):'playing'|'continue'|'game-over'=>wavesLeft(s)>0?'playing':held>0?'continue':'game-over';
export function readHueyStage(storage:ReadStore|undefined,id:string,limit:number=HUEYS.waves):HueyStage{
 try{
  const raw=JSON.parse(storage?.getItem(STAGE_KEY)??'null') as HueyStage|null;
  if(raw&&raw.id===id&&Number.isInteger(raw.used)&&raw.used>=0)return {id,limit,used:Math.min(limit,raw.used),ridden:Number.isInteger(raw.ridden)&&raw.ridden!>=raw.used?raw.ridden:raw.used};
 }catch{/* a new stage */}
 return newHueyStage(id,limit);
}
export function writeHueyStage(storage:Pick<Storage,'setItem'>|undefined,s:HueyStage){try{storage?.setItem(STAGE_KEY,JSON.stringify(s));}catch{/* kept in memory */}}
