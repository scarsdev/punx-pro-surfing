import {getBoardHandling,type BoardHandling,type BoardId} from './surf-quiver';
import {SURFER_STATS} from './surf-roster';

/**
 * Stat points (user's v1 scope, Oct 16 2026): hidden pickups (stat-points.ts) a surfer spends on six of his Select
 * Surfer ratings, up to `cap` gold pips each. The user's calls: only the gold pips change how he rides, so every surfer
 * starts out as he does now (the roster's own pips stay display-only, surf-roster.ts); and each surfer keeps his own,
 * so a player who puts the time in can max out every one.
 * A maxed rating is about half of a board swap's difference (surf-quiver.ts QUIVER): it helps, it never replaces the
 * right board.
 * Like RIDER SPEED (ride-pace.ts), the game sets the surfer being ridden (setRiderUpgrades); modules and tests ride
 * with none.
 */
export const STAT_KEYS=['speed','power','control','agility','barrel','air'] as const;
export type StatKey=typeof STAT_KEYS[number];
export type StatPips=Readonly<Record<StatKey,number>>;
/** Each one's rating on the Select Surfer screen (surf-roster.ts SURFER_STATS). */
export const STAT_LABEL:Readonly<Record<StatKey,typeof SURFER_STATS[number]>>={speed:'Speed',power:'Power',control:'Control',agility:'Agility',barrel:'Barrel',air:'Air'};
export const STAT_UPGRADES={
 /** Gold pips a rating can take. */cap:6,
 /** What each pip adds. Speed: the board's drive, the paddle's power and how far a floater carries across the top of
  * the section (twice as far at the cap: user, 4 Nov 2026); Power: the push out of each pump; Control: the
  * landing a rider can still stand up from (degrees off the face, and a harder touchdown); Agility: rail grip and how
  * fast he rolls onto it; Barrel: steadiness in the tube; Air: lift off the lip, spin, and a quicker, tighter air (the
  * user, Oct 19 2026: "pro riders should get less time in the air ... as they're more efficient. Learners should be more
  * lofty and floaty"): `quick` shortens the flight's time scale, and the rating firms up the apex's pull. */
 per:{speed:{drive:.01,paddle:.04,floater:1/6},power:{burst:.03},control:{landingDeg:2,hardLanding:.3},agility:{rail:.015,roll:.02},barrel:{tube:.025},air:{lift:.015,spin:.02,quick:.025}},
 /** The landing limits with no pips (surf-aerial.ts). */landingDeg:65,hardLanding:13,
} as const;
/** What a rating's pips do, for the STATS screen. */
export function statEffect(key:StatKey,pips:number){
 const P=STAT_UPGRADES.per,n=Math.max(0,Math.min(STAT_UPGRADES.cap,pips)),pc=(v:number)=>`+${Math.round(v*n*100)}%`;
 switch(key){
  case 'speed':return `Drive ${pc(P.speed.drive)} · paddle ${pc(P.speed.paddle)} · floater reach ${pc(P.speed.floater)}`;
  case 'power':return `Pump burst ${pc(P.power.burst)}`;
  case 'control':return `Lands up to ${STAT_UPGRADES.landingDeg+P.control.landingDeg*n}° off the face`;
  case 'agility':return `Rail grip ${pc(P.agility.rail)} · roll ${pc(P.agility.roll)}`;
  case 'barrel':return `Tube stability ${pc(P.barrel.tube)}`;
  case 'air':return `Air lift ${pc(P.air.lift)} · spin ${pc(P.air.spin)} · quicker airs ${pc(P.air.quick).replace('+','−')}`;
 }
}

const NONE:StatPips=Object.freeze({speed:0,power:0,control:0,agility:0,barrel:0,air:0});
let pips:StatPips=NONE,revision=0;
const clampPips=(n:unknown)=>Math.max(0,Math.min(STAT_UPGRADES.cap,Math.floor(Number.isFinite(n)?n as number:0)));
/** The surfer being ridden: his spent pips (none: a plain rider). */
export function setRiderUpgrades(next?:Partial<Record<StatKey,number>>){
 const p=Object.freeze(Object.fromEntries(STAT_KEYS.map(k=>[k,clampPips(next?.[k])])) as Record<StatKey,number>);
 if(STAT_KEYS.every(k=>p[k]===pips[k]))return;
 pips=p;revision++;
}
export const riderUpgrades=():StatPips=>pips;
/** Every rating at the cap: a player who put the time in (a fast section's racing tube is his alone, line-sections.ts
 * LINE_SECTIONS.join.race; the user, Nov 11 2026: "only if the players stats are maxxed"). */
export const riderMaxed=()=>STAT_KEYS.every(k=>pips[k]>=STAT_UPGRADES.cap);

const handlingCache=new Map<BoardId,{revision:number;handling:Readonly<BoardHandling>}>();
/** The board's handling with the rider's pips on it: what the ride reads in place of the board's alone. */
export function riderHandling(id?:BoardId,height?:number):Readonly<BoardHandling>{
 const board=getBoardHandling(id,height);
 if(pips===NONE||STAT_KEYS.every(k=>!pips[k]))return board;
 const hit=handlingCache.get(board.id);if(hit&&hit.revision===revision)return hit.handling;
 const P=STAT_UPGRADES.per;
 const handling=Object.freeze({...board,
  drive:board.drive*(1+P.speed.drive*pips.speed),burst:board.burst*(1+P.power.burst*pips.power),
  rail:board.rail*(1+P.agility.rail*pips.agility),rollResponse:board.rollResponse*(1+P.agility.roll*pips.agility),
  tubeStability:board.tubeStability*(1+P.barrel.tube*pips.barrel),
  airLift:board.airLift*(1+P.air.lift*pips.air),spin:board.spin*(1+P.air.spin*pips.air)});
 handlingCache.set(board.id,{revision,handling});return handling;
}
/** The paddle's power (surf-takeoff.ts): 1 with no Speed pips. */
export const paddlePower=()=>1+STAT_UPGRADES.per.speed.paddle*pips.speed;
/** How far a floater carries across the top of the section (surf-floater.ts): 1 with no Speed pips, 2 at the cap. */
export const floaterReach=()=>1+STAT_UPGRADES.per.speed.floater*pips.speed;
/** The landing a rider stands up from (surf-aerial.ts): degrees off the face, and how hard a touchdown. */
export const landingLimitDeg=()=>STAT_UPGRADES.landingDeg+STAT_UPGRADES.per.control.landingDeg*pips.control;
export const hardLandingLimit=()=>STAT_UPGRADES.hardLanding+STAT_UPGRADES.per.control.hardLanding*pips.control;
/** How floaty his airs are (surf-aerial.ts, air-gravity.ts): the flight's time scale (1 with no Air pips, a learner's;
 * shorter as the rating grows), and 0-1 how soft the apex (1 a learner's). */
export const airTimeScale=()=>1-STAT_UPGRADES.per.air.quick*pips.air;
export const airFloat=()=>1-pips.air/STAT_UPGRADES.cap;
