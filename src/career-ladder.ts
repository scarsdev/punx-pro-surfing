import type {BoardId} from './surf-quiver';
import type {BreakId} from './break-profile';
import type {SurferId} from './surf-roster';
import type {RideSummary} from './ride-log';
import {simulateOpponentWave} from './surf-heat';
import type {JudgedWave} from './surf-wave-judging';
import {FORK_WARNING} from './wave-fork';

/**
 * WORLD TOUR's career (user, Oct 2026): a THPS-style ladder that teaches the moveset without a tutorial. GROM → RIPPER
 * → QS → CT. Each venue has its own Goal Tape: five goals that name the move and its button, and a hidden one (THPS's
 * secret tape, shown as ◎). Finishing enough of a tier's goals, its key goals among them, opens the tier's gate; winning the gate
 * wins the tier, unlocks its board and opens the next. Goals are things the ride did (ride-log.ts), never a points
 * total, so they survive a scoring change; the gates' heats and duels go through whichever judge is live.
 * Design: BreakwaterOPUS/design/tiered-career/GOAL-TAPE-LADDER.md.
 */
export const LADDER_TIERS=['grom','qs','ct'] as const;
export type LadderTier=typeof LADDER_TIERS[number];
export type LadderVenue=BreakId|'wave-pool';

export interface TapeGoal {
 id:string;label:string;
 /** The button, said the way the player presses it ('✕ at the lip'), when the goal is a move. */button?:string;
 /** One of the tier's key goals (the user's spec): all of them are needed to open the gate. */key?:boolean;
 /** The tape's hidden goal: shown as ◎ until it is found. */hidden?:boolean;
 /** A hidden goal's clue: cryptic on purpose (the user, Nov 25 2026: an Indy would be "like the sun in the sky"), never the
  * move's name. Shown once the tape's own goals are made (hiddenClue). */riddle?:string;
 target:number;unit?:string;
 /** wave: the best single wave's value counts. collect: distinct values over the waves (both sides of the peak). */
 mode:'wave'|'collect';
 /** A collect goal's values by name ('a right'), so the count can say which is still to get. */wants?:Readonly<Record<string,string>>;
 /** What a wave did toward it (ride-log.ts). */read?:(r:RideSummary)=>number|string;
 /** What a whole heat did toward it, read as the heat ends (a QS heat's result). */readHeat?:(h:HeatOutcome)=>number;
 /** Where the event finished, read as it completes (a CT stop's podium). */readEvent?:(e:EventOutcome)=>number;
}
/** An event on the draw, complete: the player's place (1-8). */
export interface EventOutcome {id:string;place:number}
/** A heat at a venue, as it ended (main.ts): won, how many waves scored, the total and the margin to the next surfer
 * (negative when behind), and a comeback (behind with a minute or less to go, and won). */
export interface HeatOutcome {id:string;won:boolean;scoringWaves:number;total:number;margin:number;comeback:boolean}
export interface TierInfo {
 name:string;title:string;teaches:string;venues:readonly LadderVenue[];
 /** The wave height the tier's sessions run at (free-surf-height.ts names: 2 Menehune's … 6 Swells here). */height:number;
 /** Goals needed (key goals included) before the gate opens. */goalsToGate:number;
 /** contest: a draw on the tour's machinery (tour-career.ts, the tier's own circuit). showdown: `waves` waves at the venue
  * to beat the best local's best wave (localsBest). */
 gate:{label:string;venue:LadderVenue;detail:string;kind:'contest'|'showdown'|'series';waves?:number;
  /** A series gate (the QS): its events in order, on the tour's draw (tour-career.ts, the tier's own circuit). Open from
   * the start of the tier; won by finishing the series ranked first. */events?:readonly LadderVenue[]};
 /** Swell (free-surf-height.ts) for venues that differ from the tier's: the big-wave days. */venueHeights?:Partial<Record<LadderVenue,number>>;
 /** A board lent for a venue whatever the player has earned (the QS's big-wave days on a gun). */loans?:Partial<Record<LadderVenue,BoardId>>;
 reward:BoardId;
 /** A second board the tier's win hands over (the QS's step-up, the RIPPER tier's before that tier went). */extra?:BoardId;
 /** Air assists the tier forces on (surf-air-controls.ts): the forgiving window of the early tiers. */
 assists:{autoCatch:boolean;carry:boolean};
}

const has=(r:RideSummary,...classes:string[])=>r.moves.filter(m=>classes.includes(m.maneuver));
const zone=(r:RideSummary,kind:string,label?:string)=>r.zones.filter(z=>z.kind===kind&&(!label||z.label===label));

/** RIPPER's locals, one at each venue (names are placeholders): THPS's pro challenges, scored as a WSL heat. A local's
 * mark is never a set number: it is their morning of LOCAL_WAVES waves, each run through whichever judge is live
 * (surf-heat.ts simulateOpponentWave at tour level, seeded), and the best two added up, so a change of scoring moves the
 * mark with it. On the WSL-scale judge of Oct 2026: Cooper 7.93, Aris 9.44, Kai 10.29. Each surfs for the country of
 * their break (`flag`, public/flags: user, Oct 2026: "even local have a country they represent"). */
export const LOCALS:Partial<Record<LadderVenue,{name:string;seed:number;skill:0|1|2;flag:string}>>={
 snapper:{name:'Cooper',seed:13,skill:0,flag:'au'},jbay:{name:'Kai',seed:5,skill:1,flag:'za'},macaronis:{name:'Aris',seed:7,skill:0,flag:'id'},
};
export const LOCAL_WAVES=3;
const mornings=new Map<string,JudgedWave[]>();
/** The local's morning at their break: their waves in the order surfed. */
export function localWaves(v:LadderVenue):JudgedWave[]{
 const l=LOCALS[v];if(!l)return [];
 let w=mornings.get(v);if(!w){w=Array.from({length:LOCAL_WAVES},(_,i)=>simulateOpponentWave(l.seed,i+1,l.skill,'tour'));mornings.set(v,w);}
 return w;
}
/** Best two added up, as a heat is scored (to hundredths). */
export const bestTwo=(scores:readonly number[])=>Math.round([...scores].sort((a,b)=>b-a).slice(0,2).reduce((t,x)=>t+x,0)*100)/100;
/** The local's heat total to beat at their break. */
export function localMark(v:LadderVenue){return bestTwo(localWaves(v).map(w=>w.score));}
/** The best local and their total: the RIPPER FINAL's mark (the shelved RIPPER FINAL beat it in three waves). */
export function localsBest(){
 let best={venue:'' as LadderVenue|'',name:'',mark:0};
 for(const [v,l] of Object.entries(LOCALS) as [LadderVenue,NonNullable<typeof LOCALS[LadderVenue]>][])if(localMark(v)>best.mark)best={venue:v,name:l.name,mark:localMark(v)};
 return best;
}
/** A local's duel goal: beat their heat total with the best two waves of a session at their break (the board's total). */
const duel=(v:LadderVenue,id:string,key=false):TapeGoal=>({id,key,mode:'wave',unit:'/ 20',
 get label(){return `Beat ${LOCALS[v]!.name}'s ${localMark(v).toFixed(2)}: your best two waves against his`;},
 // (Totals are hundredths: the mark plus one beats it.)
 get target(){return Math.round(localMark(v)*100+1)/100;},read:r=>Math.round((r.heatTotal??0)*100)/100});
const airs=(r:RideSummary)=>r.moves.filter(m=>m.family==='air');
/** Bottom turn into a move off the top: the rail transfer that drives a surf (counted in one wave). */
const TOP_MOVES=['top-carve','re-entry','snap','cutback','roundhouse','tail-release','tail-blast','carving-360','tail-flair','floater'];
export function railTransfers(r:RideSummary){let n=0;r.moves.forEach((m,i)=>{if(m.maneuver==='bottom-turn'&&TOP_MOVES.includes(r.moves[i+1]?.maneuver))n++;});return n;}

export const GOAL_TAPES:Partial<Record<LadderVenue,readonly TapeGoal[]>>={
 // The lab: perfect identical walls, the place to learn the board.
 'wave-pool':[
  {id:'pool-wall',label:'Ride the pool wall to wall',target:250,unit:'m',mode:'wave',read:r=>r.end==='wall'?Math.round(r.distance):0},
  {id:'pool-pump',label:'Pump for speed: six pumps in one wave',button:'weave rail to rail down the line',target:6,unit:'pumps',mode:'wave',read:r=>r.pumps},
  {id:'pool-rail',label:'Rail to rail: bottom turn into a top turn, three times in one wave',target:3,mode:'wave',read:railTransfers},
  {id:'pool-reentry',label:'Re-entry in the PERFECT window',button:'□ at the lip',target:1,mode:'wave',read:r=>has(r,'re-entry').some(m=>m.timing==='perfect'||m.execution==='perfect')?1:0},
  {id:'pool-cutback',label:'Cutback to the curl and keep the wave',button:'○ on the face',target:1,mode:'wave',read:r=>r.moves.some((m,i)=>(m.maneuver==='cutback'||m.maneuver==='roundhouse')&&(i<r.moves.length-1||r.end!=='wipeout'))?1:0},
  {id:'pool-centre',label:'Hit a hold gauge dead centre',hidden:true,riddle:"The needle has a home. Let go when it is asleep in the middle",target:1,mode:'wave',read:r=>r.deadCentres},
 ],
 // The wedge: an A-frame over sand with an air section and a quick pocket tube.
 duranbah:[
  {id:'dbah-air',label:'First air: launch at the lip and land it',button:'✕ released at the lip',key:true,target:1,mode:'wave',read:r=>airs(r).length},
  // (What counts is said on the goal: the user, Nov 27 2026, got barrelled and was not told why it did not tick.)
  // (Three seconds: the user's call the same day, first five, then "change 5 sec barrell to 3 secs as dbah wedges make
  // it hard to do 5 sec".)
  {id:'dbah-tube',label:'Get covered: a 3-second tube, and come out',button:'out through the mouth on your feet',key:true,target:3,unit:'s',mode:'wave',read:r=>Math.max(0,...r.tubes.map(t=>t.time))},
  {id:'dbah-combo',label:'3-section combo: a move in three sections in a row, no fall',key:true,target:3,unit:'sections',mode:'wave',read:r=>r.sectionChain},
  // (However the wave ends: the user, Nov 27 2026, "most waves finish with user hitting sand or rocks rather than on feet.
  // Make it so they must travel 100m metres minimum to qualify"; the distance is said on the goal.)
  {id:'dbah-sides',label:'Catch a left and a right on the split peak',button:'ride 100 m each way · steer left or right as you paddle in',target:2,unit:'ways',mode:'collect',wants:{left:'a left',right:'a right'},read:r=>r.distance>=100?r.side:''},
  {id:'dbah-indy',label:'Grab an Indy',button:'○ in the air',target:1,mode:'wave',read:r=>airs(r).some(m=>m.grabs.includes('indy'))?1:0},
  {id:'dbah-height',label:'Boost a 1.5 m air',hidden:true,riddle:"Leave the water by more than a grom stands tall",target:1.5,unit:'m',mode:'wave',read:r=>Math.max(0,...airs(r).map(m=>m.airHeight))},
 ],
 // Performance walls: turns and airs, no tube, a quick cover-up on one wave in eight.
 lowers:[
  {id:'lowers-chain',label:'Link five moves without a fall',target:5,unit:'moves',mode:'wave',read:r=>r.moveChain},
  {id:'lowers-floater',label:'Floater over a section',button:'△ held at the lip',target:1,mode:'wave',read:r=>has(r,'floater').length},
  {id:'lowers-variety',label:'Cutback, re-entry and an air in one wave',target:1,mode:'wave',read:r=>has(r,'cutback','roundhouse').length&&has(r,'re-entry').length&&airs(r).length?1:0},
  {id:'lowers-grab',label:'Hold a grab for half a second',button:'○ held in the air',target:.5,unit:'s',mode:'wave',read:r=>Math.max(0,...airs(r).filter(m=>m.grabs.length).map(m=>m.held))},
  {id:'lowers-perfects',label:'Three PERFECT gauges in one wave',target:3,mode:'wave',read:r=>r.perfects},
  {id:'lowers-coverup',label:'Find the Lowers cover-up and come out of it',hidden:true,riddle:"One wave in eight wears a hat here. Get under it",target:1,mode:'wave',read:r=>r.tubes.length},
 ],
 // The rock and the Superbank: a fast, wide opening tube behind the rock, then the sand point's turns and sections.
 snapper:[
  duel('snapper','snapper-local',true),
  // (Ten seconds: the user, Nov 27 2026, "snapper should be 10sec", Duranbah's being three.)
  {id:'snapper-tube',label:'Hold a 10-second tube and come out',button:'out through the mouth on your feet',key:true,target:10,unit:'s',mode:'wave',read:r=>Math.max(0,...r.tubes.map(t=>t.time))},
  {id:'snapper-stall',label:'Stall for the tube: hold back in it, then come out',button:'pull back on the stick (S) in the tube',target:.6,unit:'s stalled',mode:'wave',read:r=>Math.max(0,...r.tubes.map(t=>t.stall))},
  {id:'snapper-backdoor',label:'Backdoor a section: drive in under its lip from behind the peak',target:1,mode:'wave',read:r=>r.tubes.some(t=>t.backdoor)?1:0},
  // (A rider left alone rides the point out: the goal is surfing it all the way.)
  {id:'snapper-point',label:'Rock to the end of the point, with five moves on the way',target:1,mode:'wave',read:r=>r.end==='made'&&r.moves.length>=5?1:0},
  {id:'snapper-drive',label:'Tube drive: pump inside a 3-second tube',hidden:true,riddle:"Three heartbeats in the dark, and still rowing",target:1,mode:'wave',read:r=>r.tubes.some(t=>t.time>=3&&t.pumps>=1)?1:0},
 ],
 // Long walls that change their mind: wedges, mushy patches and racing walls, then the Impossibles.
 jbay:[
  duel('jbay','jbay-local'),
  {id:'jbay-reverse',label:'Full rotation: land an air reverse',button:'L1 / R1 spin, held through the landing',key:true,target:1,mode:'wave',read:r=>has(r,'air-reverse').length},
  // (Left alone the rider runs these out on the autopilot: they ask for moves in them, and still making it.)
  {id:'jbay-impossibles',label:'The Impossibles: two moves in it, and make it out',target:1,mode:'wave',read:r=>zone(r,'stretch','Impossibles').some(z=>z.made&&z.moves.length>=2)?1:0},
  {id:'jbay-race',label:'Racing wall: hit it and still make it',target:1,mode:'wave',read:r=>zone(r,'race').some(z=>z.made&&z.moves.length>=1)?1:0},
  {id:'jbay-mush',label:'Mushy section: cut back to the power',button:'○ on the face',target:1,mode:'wave',read:r=>zone(r,'mush').some(z=>z.moves.some(m=>['cutback','roundhouse','power-carve'].includes(m)))?1:0},
  {id:'jbay-impossible-reverse',label:'Air reverse in the Impossibles',hidden:true,riddle:"Where they say it cannot be done, leave facing east and land facing west",target:1,mode:'wave',read:r=>zone(r,'stretch','Impossibles').some(z=>z.moves.includes('air-reverse'))?1:0},
 ],
 // The reef intro: a ledgy peak into the opening tube, a third of the waves perfect.
 macaronis:[
  duel('macaronis','macas-local'),
  {id:'macas-perfect',label:'Read the set: ride a perfect wave from start to finish',target:1,mode:'wave',read:r=>r.perfectWave&&r.end!=='wipeout'?1:0},
  {id:'macas-tubes',label:'Two tubes in one wave',target:2,unit:'tubes',mode:'wave',read:r=>r.tubes.length},
  {id:'macas-stance',label:'Tube stance: tuck or pigdog in the tube and come out',button:'R3 (N) in the tube',target:1,mode:'wave',read:r=>r.tubes.some(t=>!!t.stance)?1:0},
  {id:'macas-inside-air',label:'Air on the inside shoulder',button:'✕ released at the lip',target:1,mode:'wave',read:r=>zone(r,'stretch','Inside shoulder').some(z=>z.moves.some(m=>m.includes('air')))?1:0},
  {id:'macas-three',label:'Three tubes in one wave',hidden:true,riddle:"One wave, three doors. Walk through them all",target:3,unit:'tubes',mode:'wave',read:r=>r.tubes.length},
 ],
 // QS (the Qualifying Series): heats at Sunset, G-Land, Nias and HT's (their goals come from heat waves and heat
 // results), and a big-wave day on a lent gun at the Beran slab.
 sunset:[
  {id:'sunset-heat',label:'Win a heat with two scoring waves',key:true,target:1,mode:'wave',readHeat:h=>h.won&&h.scoringWaves>=2?1:0},
  {id:'sunset-comeback',label:'Comeback: win a heat you were losing with a minute to go',target:1,mode:'wave',readHeat:h=>h.comeback?1:0},
  {id:'sunset-west',label:'West peak: come out of the takeoff barrel',target:1,mode:'wave',read:r=>zone(r,'stretch','West peak').some(z=>z.tubed&&z.made)?1:0},
  {id:'sunset-wall',label:'Outside wall: two big turns on the slow, wonky wall',target:2,unit:'turns',mode:'wave',read:r=>Math.max(0,...zone(r,'stretch','Outside wall').map(z=>z.moves.filter(m=>!m.includes('air')&&m!=='barrel').length))},
  {id:'sunset-bowl',label:'Inside bowl: a mega-wide barrel, ridden out',target:1,mode:'wave',read:r=>zone(r,'stretch','Inside bowl').some(z=>z.tubed&&z.made)?1:0},
  {id:'sunset-margin',label:'Win a heat by five points or more',hidden:true,riddle:"Do not just win. Leave a full hand of daylight",target:5,unit:'points',mode:'wave',readHeat:h=>h.won?h.margin:0},
 ],
 'g-land':[
  {id:'gland-first',label:'Career first: a deep barrel or an air reverse in a heat',key:true,target:1,mode:'wave',read:r=>r.inHeat&&(r.tubes.some(t=>t.depth>=.65)||has(r,'air-reverse').length)?1:0},
  {id:'gland-kongs',label:'Kongs: two moves on the outside wall',target:2,unit:'moves',mode:'wave',read:r=>Math.max(0,...zone(r,'stretch','Kongs').map(z=>z.moves.length))},
  {id:'gland-trees',label:'Money Trees: in the tube and out',target:1,mode:'wave',read:r=>zone(r,'stretch','Money Trees').some(z=>z.tubed&&z.made)?1:0},
  {id:'gland-pad',label:'Launching Pad: an air off it',button:'✕ released at the lip',target:1,mode:'wave',read:r=>zone(r,'stretch','Launching Pad').some(z=>z.moves.some(m=>m.includes('air')))?1:0},
  {id:'gland-speedies',label:'Speedies: barrelled and out the end',target:1,mode:'wave',read:r=>zone(r,'stretch','Speedies').some(z=>z.tubed&&z.made)?1:0},
  {id:'gland-all',label:'Kongs to Speedies: all four on one wave',hidden:true,riddle:"The ape, the money, the pad and the speed: call on all four without getting off",target:1,mode:'wave',read:r=>zone(r,'stretch','Kongs').some(z=>z.moves.length>0)&&zone(r,'stretch','Money Trees').some(z=>z.tubed)&&zone(r,'stretch','Launching Pad').some(z=>z.moves.some(m=>m.includes('air')))&&zone(r,'stretch','Speedies').some(z=>z.tubed&&z.made)?1:0},
 ],
 nias:[
  {id:'nias-holddown',label:'Hold-down: wipe out heavy, breathe through it, then score a 4 on your next wave',button:'✕ in time with the pulse',key:true,target:1,mode:'wave',read:r=>r.afterHoldDown&&r.score>=4?1:0},
  {id:'nias-wedge',label:'Double-up wedge: get under it and come out',target:1,mode:'wave',read:r=>zone(r,'stretch','Double-up wedge').some(z=>z.tubed&&z.made)?1:0},
  {id:'nias-barrel',label:'The Nias barrel: stay deep and come out',target:1,mode:'wave',read:r=>zone(r,'stretch','The Nias barrel').some(z=>z.tubed&&z.made)&&r.tubes.some(t=>t.depth>=.65)?1:0},
  {id:'nias-heat',label:'Win a heat at Nias',target:1,mode:'wave',readHeat:h=>h.won?1:0},
  {id:'nias-almond',label:'Almond wall: three moves on it',target:3,unit:'moves',mode:'wave',read:r=>Math.max(0,...zone(r,'stretch','Almond wall').map(z=>z.moves.length))},
  {id:'nias-both',label:'The wedge and the Nias barrel on one wave',hidden:true,riddle:"The wedge is the key, the barrel is the lock. One wave opens both",target:1,mode:'wave',read:r=>zone(r,'stretch','Double-up wedge').some(z=>z.tubed)&&zone(r,'stretch','The Nias barrel').some(z=>z.tubed&&z.made)?1:0},
 ],
 hts:[
  {id:'hts-heat',label:'Win a heat at HT’s',target:1,mode:'wave',readHeat:h=>h.won?1:0},
  {id:'hts-reverse',label:'An air reverse in a heat',button:'L1 / R1 spin, held through the landing',target:1,mode:'wave',read:r=>r.inHeat&&has(r,'air-reverse').length?1:0},
  {id:'hts-race',label:'Racing wall: hit it and still make it',target:1,mode:'wave',read:r=>zone(r,'race').some(z=>z.made&&z.moves.length>=1)?1:0},
  {id:'hts-fat',label:'Fat section: cut back to the power',button:'○ on the face',target:1,mode:'wave',read:r=>zone(r,'fat').some(z=>z.moves.some(m=>['cutback','roundhouse','power-carve'].includes(m)))?1:0},
  {id:'hts-very-good',label:'A 6.5 in a heat',target:6.5,unit:'/ 10',mode:'wave',read:r=>r.inHeat?r.score:0},
  {id:'hts-excellent',label:'An excellent wave: an 8 in a heat',hidden:true,riddle:"The judges have a word for eight. Make them say it with a jersey on",target:8,unit:'/ 10',mode:'wave',read:r=>r.inHeat?r.score:0},
 ],
 // Waimea is the CT's (user, Oct 2026: "waimea is for CT only"): its tape waits for the CT tier, on the gun the QS won.
 waimea:[
  {id:'waimea-drop',label:'Make the drop on the gun and ride out of it',target:1,mode:'wave',read:r=>zone(r,'stretch','Waimea').some(z=>z.made)&&r.moves.length>=1?1:0},
  {id:'waimea-mega',label:'Mega barrel: stay deep and come out',target:1,mode:'wave',read:r=>zone(r,'stretch','Mega barrel').some(z=>z.tubed&&z.made)?1:0},
  {id:'waimea-shorey',label:'The shorebreak: out before it closes',target:1,mode:'wave',read:r=>r.end==='shorey'?1:0},
  {id:'waimea-holddown',label:'Hold-down: wipe out heavy and breathe through it',button:'✕ in time with the pulse',target:1,mode:'wave',read:r=>r.wipeout&&r.wipeout.severity>.55&&r.wipeout.breath>=.6?1:0},
  {id:'waimea-eddie',label:'The Eddie: a 6 at the Bay on a day it goes',target:6,unit:'/ 10',mode:'wave',read:r=>r.eddie&&r.end!=='wipeout'?r.score:0},
  {id:'waimea-both',label:'The mega barrel and the shorebreak on one wave',hidden:true,riddle:"Down the giant's throat, then let the sand swallow you too",target:1,mode:'wave',read:r=>r.end==='shorey'&&zone(r,'stretch','Mega barrel').some(z=>z.tubed)?1:0},
 ],
 // The QS's big-wave day: the Beran slab on a gun lent for the day.
 beran:[
  {id:'beran-pass',label:'The pass: commit, tube and out',target:1,mode:'wave',read:r=>zone(r,'stretch','The pass').some(z=>z.tubed&&z.made)?1:0},
  {id:'beran-kirra',label:'Running like Kirra: the long tube, out the end',target:1,mode:'wave',read:r=>zone(r,'stretch','Running like Kirra').some(z=>z.tubed&&z.made)?1:0},
  {id:'beran-trench',label:'The trench: tube through it with the next wave stacking on',target:1,mode:'wave',read:r=>zone(r,'stretch','The trench').some(z=>z.tubed&&z.made)?1:0},
  {id:'beran-closeout',label:'Ride out a closeout clean',target:1,mode:'wave',read:r=>r.end==='closeout'?1:0},
  {id:'beran-reef',label:'Down the reef: two moves on the shallow coral',target:2,unit:'moves',mode:'wave',read:r=>Math.max(0,...zone(r,'stretch','Down the reef').map(z=>z.moves.length))},
  {id:'beran-run',label:'The pass, Kirra and the trench on one wave',hidden:true,riddle:"Three rooms in a row. Do not step outside between them",target:1,mode:'wave',read:r=>['The pass','Running like Kirra','The trench'].every(l=>zone(r,'stretch',l).some(z=>z.tubed&&z.made))?1:0},
 ],
};

/** A CT stop's tape (the THPS 100%: nothing new to learn, records to chase): a podium and the win (from the event),
 * the stop's legendary record, an excellent wave and a big heat total, and a perfect 10 hidden. */
function ctTape(v:LadderVenue,stop:string,record:Omit<TapeGoal,'mode'>&{mode?:TapeGoal['mode']},big:TapeGoal={id:`ct-${v}-fifteen`,label:`A 15 heat total at ${stop}`,target:15,unit:'/ 20',mode:'wave',readHeat:h=>h.total}):TapeGoal[]{
 return [
  {id:`ct-${v}-podium`,label:`Podium at ${stop}: top three in the event`,target:1,mode:'wave',readEvent:e=>e.place<=3?1:0},
  {id:`ct-${v}-win`,label:`Win ${stop}`,key:v==='pipeline',target:1,mode:'wave',readEvent:e=>e.place===1?1:0},
  {mode:'wave',...record},
  {id:`ct-${v}-eight`,label:`An excellent wave: an 8 in a heat at ${stop}`,target:8,unit:'/ 10',mode:'wave',read:r=>r.inHeat?r.score:0},
  big,
  {id:`ct-${v}-ten`,label:`A perfect 10 at ${stop}`,hidden:true,riddle:"The judges only have ten fingers. Use them all",target:10,unit:'/ 10',mode:'wave',read:r=>r.inHeat?r.score:0},
 ];
}
const unbroken=(r:RideSummary,moves=8)=>r.end!=='wipeout'&&r.moves.length>=moves&&r.moveChain===r.moves.length;
/** Tapes a tier has of its own at venues an earlier tier also has (the CT's stops at Snapper, J-Bay and G-Land). */
export const TIER_TAPES:Partial<Record<LadderTier,Partial<Record<LadderVenue,readonly TapeGoal[]>>>>={
 ct:{
  snapper:ctTape('snapper','Snapper',{id:'ct-snapper-superbank',label:'The Superbank in one combo: rock to the end of the point, eight moves, never broken',target:1,read:r=>r.end==='made'&&unbroken(r)?1:0}),
  jbay:ctTape('jbay','J-Bay',{id:'ct-jbay-run',label:'Supertubes through the Impossibles in one combo: eight moves, never broken',target:1,read:r=>zone(r,'stretch','Impossibles').some(z=>z.made)&&unbroken(r)?1:0}),
  'g-land':ctTape('g-land','G-Land',{id:'ct-gland-six',label:'A 6-second tube at G-Land',target:6,unit:'s',read:r=>Math.max(0,...r.tubes.map(t=>t.time))}),
  teahupoo:ctTape('teahupoo','Teahupoʻo',{id:'ct-teahupoo-five',label:'Teahupoʻo: five seconds in the slab and out',target:5,unit:'s',read:r=>Math.max(0,...r.tubes.map(t=>t.time))}),
  cloudbreak:ctTape('cloudbreak','Cloudbreak',{id:'ct-cloudbreak-deep',label:'The deepest exit: out clean from 85% deep',target:85,unit:'% deep',read:r=>Math.round(Math.max(0,...r.tubes.map(t=>t.depth))*100)}),
  // (Pipe's fork once offered two paths, 'ride both ways off the fork'; now every rider goes onto its double-up, wave-fork.ts.)
  pipeline:ctTape('pipeline','Pipeline',{id:'ct-pipe-double-up',label:'The Pipe double-up: get barrelled on it past the split and come out',button:'pull in on the new face',target:1,read:r=>r.fork==='inside'&&r.tubes.some(t=>r.sections.some(s=>s.index===t.section&&s.flags.includes('fork')&&s.label!==FORK_WARNING))?1:0},
   {id:'ct-pipeline-flip',label:'A flip in a final, landed and ridden out',target:1,mode:'wave',read:r=>r.round===2&&has(r,'special-air').length?1:0}),
 },
};

/** The CT's other stops (every location is on the CT): the same tape, their record a wave of eight moves never broken. */
const CT_STOP_NAMES:Partial<Record<LadderVenue,string>>={duranbah:'Duranbah',angourie:'Angourie',lowers:'Lowers','skeleton-bay':'Skeleton Bay',macaronis:'Macaronis',hts:'HT’s',nias:'Nias','desert-point':'Desert Point',sunset:'Sunset',beran:'Beran',temae:'Temae'};
for(const [v,stop] of Object.entries(CT_STOP_NAMES) as [LadderVenue,string][])(TIER_TAPES.ct as Partial<Record<LadderVenue,readonly TapeGoal[]>>)[v]=ctTape(v,stop,{id:`ct-${v}-combo`,label:`${stop} in one combo: eight moves on one wave, never broken`,target:1,read:r=>unbroken(r)?1:0});
/** The Eddie's holding period (the CT's Waimea): it goes on about one day in six, the same day for everyone (UTC). */
export function eddieDay(now=Date.now()){const day=Math.floor(now/86400000);return ((Math.imul(day,2654435761)>>>0)%6)===0;}

/** The QS's eight events, in order, and the CT's: every location but Waimea, its big-wave day (user, Nov 24 2026). */
const QS_EVENTS:readonly LadderVenue[]=['snapper','jbay','macaronis','sunset','g-land','nias','hts','beran'];
const CT_EVENTS:readonly LadderVenue[]=['snapper','duranbah','angourie','lowers','jbay','skeleton-bay','macaronis','hts','nias','desert-point','g-land','sunset','beran','temae','cloudbreak','teahupoo','pipeline'];
export const TIERS:Record<LadderTier,TierInfo>={
 grom:{name:'GROM',title:'Local grom',teaches:'Pump for speed · rail to rail · read the sections',venues:['wave-pool','duranbah','lowers'],height:2,goalsToGate:10,
  // (The wave pool is the series' last event, the user, Nov 25 2026: a proper event, surfed as pool runs, surf-heat.ts POOL_RUNS.)
  gate:{label:'GROM SERIES',venue:'duranbah',detail:'Finish the series ranked first',kind:'series',events:['duranbah','lowers','wave-pool']},reward:'fish',assists:{autoCatch:true,carry:true}},
 // (No RIPPER tier since Nov 24 2026, the user: "remove ripper · give QS 8 events · give pro all locations except …
 // WAIMEA kept as big wave event". Its three stops open the QS.)
 qs:{name:'QS',title:'Qualifying Series',teaches:'Pick your line · wave selection under priority · big-wave commitment',venues:[...QS_EVENTS],height:4,goalsToGate:0,
  gate:{label:'QS SERIES',venue:'snapper',detail:'Finish the series ranked first',kind:'series',events:QS_EVENTS},reward:'gun',extra:'stepup',assists:{autoCatch:false,carry:false},
  venueHeights:{snapper:3,jbay:3,macaronis:3,beran:5},loans:{beran:'gun'}},
 ct:{name:'CT',title:'Championship Tour',teaches:'Nothing new: mastery, records and the world title',venues:[...CT_EVENTS,'waimea'],height:4,goalsToGate:0,
  gate:{label:'WORLD TITLE',venue:'pipeline',detail:'Finish the season ranked first',kind:'series',events:CT_EVENTS},reward:'longboard',assists:{autoCatch:false,carry:false},
  venueHeights:{duranbah:3,lowers:3,teahupoo:5,beran:5,pipeline:5,waimea:6}},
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
/** C-O-M-B-O on every stop's tape (the user, Oct 17 2026: "add combo to career stops as a goal and they are for on one
 * run only not to be earned across multiple runs"): all five letters on one wave; a wipeout loses the wave's letters
 * (ride-log.ts `letters`). Before the tape's hidden goal. */
export const lettersGoal=(v:LadderVenue,tier:LadderTier):TapeGoal=>({id:`letters-${tier}-${v}`,label:'C-O-M-B-O: take all five letters on one wave',target:5,unit:'letters',mode:'wave',read:r=>r.letters??0});
const tapes=new Map<string,readonly TapeGoal[]>();
/** A venue's tape for a tier: the tier's own where it has one (the CT's stops), else the venue's own tape in the tier it
 * belongs to; free sessions read the venue's first tier. Every tape carries C-O-M-B-O (lettersGoal). */
export function tapeFor(v:LadderVenue,tier:LadderTier|undefined=venueTier(v)):readonly TapeGoal[]{
 const goals=(tier&&TIER_TAPES[tier]?.[v])??(tier&&venueTier(v)===tier?GOAL_TAPES[v]:undefined)??[];
 if(!tier||!goals.length)return goals;
 const key=`${tier}:${v}`;let tape=tapes.get(key);
 if(!tape){const hidden=goals.findIndex(g=>g.hidden),letters=lettersGoal(v,tier);tape=hidden<0?[...goals,letters]:[...goals.slice(0,hidden),letters,...goals.slice(hidden)];tapes.set(key,tape);}
 return tape;
}
/** The hidden goal's clue, once it has been earned: every other goal of the tape's own made (C-O-M-B-O, on every tape
 * and the hardest, isn't asked for). Undefined before that, with no hidden goal left to find, or with no riddle written. */
export function hiddenClue(tape:readonly TapeGoal[],goals:Readonly<Record<string,GoalState|undefined>>):string|undefined{
 const secret=tape.find(g=>g.hidden&&!goals[g.id]?.done);
 return secret?.riddle&&tape.every(g=>g.hidden||g.id.startsWith('letters-')||goals[g.id]?.done)?secret.riddle:undefined;
}
export const tierGoals=(t:LadderTier)=>TIERS[t].venues.flatMap(v=>tapeFor(v,t));
export function tierProgress(l:Ladder,t:LadderTier){
 const goals=tierGoals(t),done=goals.filter(g=>l.goals[g.id]?.done),keys=goals.filter(g=>g.key);
 const keysDone=keys.filter(g=>l.goals[g.id]?.done).length;
 // (A series gate is open from the start: the series is the competition the tier is won in, its key goals shown, not
 // required.)
 const series=TIERS[t].gate.kind==='series';
 return {done:done.length,total:goals.length,keysDone,keys:keys.length,gateOpen:tierOpen(l,t)&&!l.won.includes(t)&&(series||done.length>=TIERS[t].goalsToGate&&keysDone===keys.length),won:l.won.includes(t)};
}
/** The warm-up before a stop's event (user, Nov 24 2026: every tour stop is a contest event, and its Goal Tape session
 * comes first: "Goal tape is non-skippable its essential"). The event opens once the tape is complete (the user, Nov 27
 * 2026: "they shouldnt be able to surf the event until the goal tape is complete"; three goals were enough until then):
 * every goal made on the stop's tape in a session there: the tape the session carries (the venue's own tier's), counting only goals a
 * session's wave can make (not a heat's or an event's, nor the hidden one). */
export function warmUp(l:Ladder,venue:LadderVenue){
 const open=tapeFor(venue).filter(g=>!!g.read&&!g.hidden&&!/\b(heat|final)\b/i.test(g.label));
 const need=open.length,done=open.filter(g=>l.goals[g.id]?.done).length;
 return {need:open.length?need:0,done,ready:!open.length||done>=need};
}
/** A new set of waves at a stop whose tape is not complete: its goal list starts again (the user, Nov 27 2026: "each new
 * effort of 10 waves after using a life(HUEY) the goal list resets"). The goals a session makes are cleared (not the
 * hidden one, nor a heat's or an event's); a complete tape is never touched. */
export function resetTape(l:Ladder,venue:LadderVenue):Ladder{
 if(warmUp(l,venue).ready)return l;
 const goals={...l.goals};let changed=false;
 for(const g of tapeFor(venue))if(g.read&&!g.hidden&&!/\b(heat|final)\b/i.test(g.label)&&goals[g.id]){delete goals[g.id];changed=true;}
 return changed?{...l,goals}:l;
}
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
/** A finished wave at a venue: every goal on its tape it moved on, and the ones it completed. Waves at a venue whose
 * tier isn't open yet, or seen before (the same ride delivered twice), change nothing. */
export function recordLadderRide(l:Ladder,venue:LadderVenue,r:RideSummary,tier=venueTier(venue)){return recordOnTape(l,venue,tier,r.id,g=>g.read?.(r));}
/** The wave still being ridden (ride-log.ts peek: what it has made for certain so far): its goals are banked as they are
 * made, so a wave skipped, restarted or lost before its end keeps them (the user, Nov 27 2026: First Air made on three
 * waves, called complete each time and never ticked). The wave's end is still recorded with recordLadderRide. */
export function recordLadderLive(l:Ladder,venue:LadderVenue,r:RideSummary,tier=venueTier(venue)){return recordOnTape(l,venue,tier,r.id,g=>g.read?.(r),true);}
/** A heat at a QS or CT venue has ended: the goals its result moved (the same ride-or-heat id counts once). */
export function recordLadderHeat(l:Ladder,venue:LadderVenue,h:HeatOutcome,tier=venueTier(venue)){return recordOnTape(l,venue,tier,`heat:${h.id}`,g=>g.readHeat?.(h));}
/** An event at a CT stop is complete: its podium and win. */
export function recordLadderEvent(l:Ladder,venue:LadderVenue,e:EventOutcome,tier=venueTier(venue)){return recordOnTape(l,venue,tier,`event:${e.id}`,g=>g.readEvent?.(e));}
function recordOnTape(l:Ladder,venue:LadderVenue,tier:LadderTier|undefined,id:string,pick:(g:TapeGoal)=>number|string|undefined,live=false):{ladder:Ladder;completed:TapeGoal[]}{
 if(!tier||!tierOpen(l,tier)||!id||l.rides.includes(id))return {ladder:l,completed:[]};
 // (Live, mid-wave: the ride is not marked as seen, so its end is still recorded; nothing moved hands the ladder back.)
 const next:Ladder={...l,goals:{...l.goals},rides:live?l.rides:[...l.rides,id].slice(-256)},completed:TapeGoal[]=[];let moved=false;
 for(const g of tapeFor(venue,tier)){
  const prior=next.goals[g.id]??{value:0,done:false};if(prior.done)continue;
  const read=pick(g);if(read===undefined)continue;let state:GoalState;
  if(g.mode==='collect'){const tokens=[...new Set([...(prior.tokens??[]),...(typeof read==='string'&&read?[read]:[])])];state={value:tokens.length,tokens,done:tokens.length>=g.target};}
  else{const v=finite(read)?read:0;state={value:Math.max(prior.value,v),done:Math.max(prior.value,v)>=g.target};}
  if(state.value!==prior.value||state.done!==prior.done){next.goals[g.id]=state;moved=true;}
  if(state.done)completed.push(g);
 }
 return {ladder:live&&!moved?l:next,completed};
}
/** The tier's gate was won: the tier is won and its board earned. Only an open gate can be won. */
export function winTierGate(l:Ladder,t:LadderTier):{ladder:Ladder;reward?:BoardId}{
 if(!tierProgress(l,t).gateOpen)return {ladder:l};
 return {ladder:{...l,won:[...l.won,t]},reward:TIERS[t].reward};
}
export function readLadder(storage:Pick<Storage,'getItem'>|undefined,id:SurferId):Ladder{
 try{
  const raw=JSON.parse(storage?.getItem(LADDER_KEY(id))??'null') as Ladder|null;
  // (A save from before the RIPPER tier went: its win is dropped, the tiers either side kept.)
  if(raw&&Array.isArray(raw.won))raw.won=raw.won.filter(t=>(t as string)!=='ripper');
  if(!raw||raw.version!==1||raw.surferId!==id||!Array.isArray(raw.won)||!raw.won.every(t=>LADDER_TIERS.includes(t))||!Array.isArray(raw.rides)||!raw.rides.every(x=>typeof x==='string')||!raw.goals||typeof raw.goals!=='object')return newLadder(id);
  const goals:Record<string,GoalState>={};
  for(const [k,g] of Object.entries(raw.goals)){if(!g||!finite(g.value)||g.value<0||typeof g.done!=='boolean'||g.tokens!==undefined&&!(Array.isArray(g.tokens)&&g.tokens.every(x=>typeof x==='string')))return newLadder(id);goals[k]={value:g.value,done:g.done,...(g.tokens?{tokens:[...g.tokens]}:{})};}
  // Tiers are won in order: a save claiming a later one without the earlier is damaged.
  const won=LADDER_TIERS.filter(t=>raw.won.includes(t));if(won.some((t,i)=>LADDER_TIERS[i]!==t))return newLadder(id);
  return {version:1,surferId:id,won,goals,rides:raw.rides.slice(-256)};
 }catch{return newLadder(id);}
}
export function writeLadder(storage:Pick<Storage,'setItem'>|undefined,l:Ladder){try{storage?.setItem(LADDER_KEY(l.surferId),JSON.stringify(l));return !!storage;}catch{return false;}}
