import type {BreakId,BreakSection} from './break-profile';
import {FORK_WARNING,WAVE_FORK} from './wave-fork';
import {waveQuality} from './wave-quality';

/** Per-location pacing, from the user's brief (6 Oct 2026): what each real
 * wave does down the line, as stretches in shares of the ride. No two waves
 * are ever the same: every wave (its variant) moves the stretch boundaries,
 * scales their strength, sizes the wave and scatters each stretch's own
 * barrels, sections and wobble anew. Without a variant (tests, tools, demo
 * rides) the break is exactly as authored. */
export type PacingShape=readonly [pace:number,height:number,wall:number,steepness:number,projection:number,hollow:number,pitch:number,box:number];
export interface PacingStretch {
 /** Share of the ride where it starts (it runs to the next stretch). */
 from:number;label:string;shape:PacingShape;
 /** The shape it has grown into by its end (the wave building through it). */
 grow?:PacingShape;
 cue?:'barrel'|'air';
 /** Where its air wedges sit, as shares of the stretch (an air cue without these sits at its middle). */
 airs?:readonly number[];
 /** Barrels scattered through it, rolled per wave: how many, how long (m), and their shape. */
 pulses?:{count:readonly [number,number];width:readonly [number,number];shape:PacingShape;label:string;cue?:'barrel'|'air';
  /** Chance a wave gets any. */chance?:number;
  /** The kind of section its commentator call names (section-call-events.ts; a barrel unless set). */call?:PacingEventKind};
 /** Rolling whitewater, rolled per wave: stretches where the wave isn't
  * barrelling at all, only spilling foam down the face (user: J-Bay, Sunset
  * and Snapper have many such moments), each followed, by this chance, by the
  * wave sucking up and barrelling again. */
 crumbles?:{count:readonly [number,number];width:readonly [number,number];reform:number};
 /** More sections, rolled per wave from a pool (PACING_EVENTS): how many, and
  * how often each kind comes up. The stretch's order and character stay; what
  * happens inside it is never the same twice (user: keep it fresh). */
 events?:{count:readonly [number,number];pool:Partial<Record<PacingEventKind,number>>;
  /** Chance a wave gets any here (rolled only where set). */chance?:number;
  /** How hard its sections hit against their PACING_EVENTS shapes: each departs from a neutral wave this many
   * times as far (wedges jack higher, double-ups throw wider, slow sections slow further and fast ones run
   * faster), within PACING_DEFAULTS.punch (Duranbah, user, Oct 2026: "needs more exxagerated wave variety"). */
  punch?:number};
 /** Sectiony: alternating stretches of its own shape and this one, each half a period (m) long. */
 alternate?:{period:readonly [number,number];shape:PacingShape;label:string};
 /** An uneven, wonky wall: share of correlated wobble in its height, face and lip. */
 wonky?:number;
 /** The wave is broken here: whitewater only, no face or barrel to ride. */
 whitewater?:boolean;
 /** The wave forks here into two paths on divergent angles. */
 fork?:boolean;
 /** It ends breaking onto dry sand. */
 shorebreak?:boolean;
 /** A heavy wave here: its lip this many times its usual thickness (Waimea's shorebreak: SHOREBREAK.thickness). */
 heavy?:number;
 /** How hard the reef sucks here against the break's draw (reef-draw.ts REEF_DRAW): under 1 the draw and its thick lip
  * ease off (a fat wall), over 1 the trough drains deeper below sea level (Nias's triple suck). */
 suck?:number;
}
export interface BreakPacing {
 stretches:readonly PacingStretch[];
 /** Per-wave variation: boundaries move up to this far (m), strength +-share, size range. */
 jitter?:number;strength?:number;size?:readonly [number,number];
 /** Share of the generic peel surges and per-wave fat/racing sections it keeps (its own pacing carries the speed changes). */
 surges?:number;moods?:number;
 /** Chance a wave is perfect (user: "some waves are perfect, some waves aren't"): it peels clean down the
  * whole line, at least as strong as authored, its stretches' own barrels and only the tube kinds of their
  * pools (PACING_DEFAULTS.perfect), no rolling whitewater, and an evener peel. */
 perfect?:number;
 /** The whole wave peels this much faster than its stretches say (Beran Island: "really really fast", user). */
 pace?:number;
 /** The wave's travel speed toward shore on this break's rides (km/h; the riding default is 24, right for a ~2 m
  * wave). A bigger, heavier wave breaks faster: about √(2.3 g H) at breaking, ~36 km/h for a 5 m face (user, Oct
  * 2026: "is our wave speed high enough? wave travel speed"). */
 travel?:number;
 /** Whole-wave characters (Duranbah, user, Oct 2026: "dbah needs more exxagerated wave variety its too boring"):
  * every wave is one of them, by weight, with its stretches and variation in place of the break's own, and two
  * takeoffs in a row are never the same one (waveCharacter). Without a variant (tests, tools, demo rides) the
  * break's own stretches, as authored. */
 characters?:readonly PacingCharacter[];
}
/** One kind of wave a break throws (BreakPacing.characters): its own stretches and, where set, its own per-wave
 * variation, perfect chance, closeout roll and share of the peel surges, in place of the break's. */
export interface PacingCharacter {
 name:string;
 /** How often it comes up against the break's other characters (no one share above WAVE_CHARACTER_STEP's reach). */
 weight:number;
 stretches?:readonly PacingStretch[];
 jitter?:number;strength?:number;size?:readonly [number,number];perfect?:number;surges?:number;
 /** Its own closeout roll (break-profile.ts CLOSEOUTS): the chance a wave ends in one, and the ride window it starts in. */
 closeout?:{chance:number;window?:readonly [number,number]};
}
const P=(...v:PacingShape)=>v;
/** Section kinds a stretch's pool draws from: shape, length range (m), label and cue. */
export const PACING_EVENTS={
 narrow:{shape:P(1.02,1,.88,.92,.98,.84,.9,.05),width:[12,20],label:'Narrow barrel · quick tuck',cue:'barrel'},
 barrel:{shape:P(1.06,1,.92,.95,1.12,.86,.92,.25),width:[14,26],label:'Small barrel · tuck in',cue:'barrel'},
 wide:{shape:P(1.18,1.15,1,1,1.7,1,1,.5),width:[20,34],label:'Big barrel · get deep',cue:'barrel'},
 long:{shape:P(1.2,1.05,.98,1,1.5,1,1,.4),width:[35,60],label:'Long tube · stay in the pocket',cue:'barrel'},
 ledge:{shape:P(1.05,1.15,1,1,1.3,.95,1,.9),width:[8,14],label:'Ledge · the face steps out, hold your rail',cue:'barrel'},
 doubleUp:{shape:P(.9,1.35,1,1,1.6,.95,1,.6),width:[18,30],label:'Double-up · two swells merge and jack',cue:'barrel'},
 wedge:{shape:P(1,1.28,1,1,1.05,.55,.85,.3),width:[12,22],label:'Wedge · it doubles up, hit the lip'},
 mush:{shape:P(.62,.82,.45,.55,.45,.12,.2,0),width:[25,45],label:'Mushy · it backs off, pump or cut back'},
 race:{shape:P(1.55,.95,.95,.98,.72,.3,.6,0),width:[25,45],label:'Racing wall · it runs off, pump to make it'},
 // A faster hollow section (user, Oct 2026): the peel quickens and the lip throws.
 speed:{shape:P(1.42,1.04,.98,.99,1.32,.95,1,.35),width:[20,36],label:'Speed section · it runs and goes hollow, drive through',cue:'barrel'},
 // Size (user: waves shrink for upcoming sections, or double up to twice the size).
 shrink:{shape:P(.85,.6,.5,.6,.5,.2,.3,0),width:[25,45],label:'Shrinking · the wave backs off small, find the next section'},
 /** Two swells merge into one twice the size: a giant wide barrel, entered
  * through the back door: just before it the lip comes down along the face
  * fast (`door`, m), and only a rider driving under it gets into the barrel
  * from behind the peak (a backdoor barrel: bonus points). */
 double:{shape:P(1.12,1.95,1,1,2.1,1,1,.7),width:[22,34],label:'Double-up · twice the size: backdoor it',cue:'barrel',
  door:{length:22,shape:P(2.3,1.3,1,1,1.15,.95,1,.4),label:'Backdoor · the lip comes down ahead, drive under it'}},
} as const satisfies Record<string,{shape:PacingShape;width:readonly [number,number];label:string;cue?:'barrel'|'air';door?:{length:number;shape:PacingShape;label:string}}>;
export type PacingEventKind=keyof typeof PACING_EVENTS;
/** Snapper's wave runs on down the Superbank past its point to Kirra (the user, Nov 2 2026: "extended so the surfer can if
 * they choose to surf all the way to kirra beach and well past (250m past) kirra big groyne to whats known as kirra bakery
 * where long waves end"). In metres down the crest, the ride's own measure (the wave runs in toward the beach as it peels,
 * so the rider covers ~1.6 times as much water): `point`, where Snapper's point ended (its stretches up to there as they
 * were), past which he may pull off whenever he likes (pull-off.ts); `groyne`, where the line runs past Kirra's Big Groyne,
 * ~65 m off its tip (real-coast.ts swellTurn); `length`, the whole ride, its end abreast of Kirra Beach 250 m on past the
 * groyne, where the long waves run out of bank. */
export const SNAPPER_SUPERBANK={point:546,groyne:784,length:1000} as const;
const snapperAt=(m:number)=>m/SNAPPER_SUPERBANK.length,point=(share:number)=>snapperAt(share*SNAPPER_SUPERBANK.point);
export const BREAK_PACING:Partial<Record<BreakId,BreakPacing>>={
 // Snapper's point: fast huge wide barrel behind the rock (10%), slows for
 // turns (10%), hollows out very shallow (10%), turns and small barrels (35%),
 // very slow (10%), then jacks up 20% bigger, barrelling wider and faster to
 // the end of the point. Then on down the Superbank to Kirra (SNAPPER_SUPERBANK).
 snapper:{stretches:[
  {from:0,label:'Behind the rock · fast, huge, wide barrel',shape:P(1.42,1.16,1,1,1.9,1,1,.5),cue:'barrel'},
  {from:point(.1),label:'Sand point · slows down for turns',shape:P(.8,1,.6,.72,.6,.24,.3,.04),events:{count:[0,1],pool:{wedge:1,mush:1}}},
  {from:point(.2),label:'Shallow sandbank · hollow and sucky, thick lip',shape:P(1.18,.95,1,1,1.3,1,1,.82),cue:'barrel'},
  {from:point(.3),label:'Sand point · turns and small barrels',shape:P(.95,1,.66,.76,.7,.32,.46,.06),cue:'air',crumbles:{count:[1,2],width:[15,30],reform:.55},
   events:{count:[1,3],pool:{wedge:2,mush:1.5,race:1.5,narrow:1,long:.7,shrink:1.5,double:.8}},
   pulses:{count:[1,2],width:[16,28],shape:P(1.06,1,.92,.95,1.12,.86,.92,.25),label:'Small sandbank barrel · tuck in',cue:'barrel'}},
  {from:point(.65),label:'Slow and fat · cut back to the power',shape:P(.56,.9,.5,.64,.5,.16,.24,0)},
  {from:point(.75),label:'Jacks up · bigger, wider, faster barrels',shape:P(1.38,1.2,1,1,1.88,1,1,.55),cue:'barrel',crumbles:{count:[0,1],width:[12,22],reform:.9},events:{count:[0,2],pool:{long:2,wide:1.5,race:1,double:1}}},
  // Past the point the bank runs on down Coolangatta Beach: long, fast walls for turns and airs, the odd sandbank barrel,
  // a little bigger than the point's turns as it comes off its jacked-up finish (and never shrinking straight off it).
  // (Quicker than the point's turns: the line the waves break along keeps out past the Big Groyne's tip.)
  {from:snapperAt(SNAPPER_SUPERBANK.point),label:'Coolangatta · the bank runs on: long, fast walls',shape:P(1.25,1.1,.7,.8,.75,.36,.5,.06),cue:'air',crumbles:{count:[0,2],width:[15,30],reform:.6},
   events:{count:[1,3],pool:{wedge:2,race:1.5,mush:1,long:1,double:.6}},
   pulses:{count:[1,2],width:[16,28],shape:P(1.12,1.1,.92,.95,1.15,.88,.94,.25),label:'Sandbank barrel · tuck in',cue:'barrel'}},
  // Kirra: the bank off the Big Groyne stands it up heavy and square beside the groyne, then the long tube runs down
  // Kirra Beach to the bakery. (Slower down the beach, so the line follows the sand as it curves in.)
  {from:snapperAt(SNAPPER_SUPERBANK.groyne-44),label:'Kirra · the Big Groyne: it jacks up heavy and square',shape:P(1.3,1.22,1,1,1.95,1,1,.65),cue:'barrel',heavy:1.3},
  {from:snapperAt(SNAPPER_SUPERBANK.groyne+16),label:'Kirra · the long tube down the beach',shape:P(.72,1.12,1,1,1.7,1,1,.5),cue:'barrel',events:{count:[0,1],pool:{doubleUp:1,ledge:1}}},
 ]},
 // J-Bay: turns, airs and very narrow barrels (40%); the wave grows with
 // sectiony medium barrels, wide for ~10 m then narrow for ~10 m (40%); a
 // very, very fast finish with narrow barrels, turns or airs (20%).
 jbay:{stretches:[
  {from:0,label:'Open wall · turns, airs, narrow barrels',shape:P(.85,1,.62,.74,.62,.26,.46,0),cue:'air',airs:[.38,.82],crumbles:{count:[0,1],width:[15,28],reform:.5},
   events:{count:[1,3],pool:{wedge:2,race:1.5,mush:1,narrow:1,shrink:1.5}},
   pulses:{count:[1,3],width:[12,20],shape:P(1.02,1,.88,.92,.98,.8,.9,.05),label:'Narrow barrel · quick tuck',cue:'barrel',call:'narrow'}},
  {from:.4,label:'Growing walls · sectiony barrels',shape:P(1.12,1.02,.94,.97,1.42,.95,1,.2),grow:P(1.18,1.22,.97,1,1.5,.97,1,.25),cue:'barrel',crumbles:{count:[0,2],width:[15,30],reform:.8},
   events:{count:[1,2],pool:{long:2,mush:1,ledge:1,wide:1,double:1,shrink:1.2}},
   alternate:{period:[18,24],shape:P(1.12,1.02,.9,.94,.92,.78,.9,.1),label:'Narrowing section · stay tight in the pocket'}},
  {from:.8,label:'Impossibles · very fast: narrow barrels, turns or airs',shape:P(1.62,1.08,.88,.94,.86,.6,.74,0),cue:'air',airs:[.875],
   events:{count:[0,2],pool:{race:2,narrow:1.5,wedge:1}},
   pulses:{count:[1,3],width:[14,26],shape:P(1.6,1.08,.96,.98,1,.85,.95,.05),label:'Fast narrow barrel · keep pace',cue:'barrel',chance:.6,call:'speed'}},
 ]},
 // Sunset: a huge barrel from the takeoff (10%); slows right down, big wonky
 // turn sections with random barrels (40%); then it jacks up 30% and throws
 // mega-wide barrels to the end.
 // Real speed (user, Nov 2026: "match reality"): the 5 m wave comes in at ~36 km/h (10 m/s, √(2.3 g H)) and peels
 // ~9 m/s down the line, a ride ~27 s; it was the riding default 24 km/h and ~5 m/s (~100 s): the wave came in ~650 m
 // as it peeled, and the takeoff had to be ~880 m out. (Its pocket runs ~48 deg off the crest. Just under Waimea's
 // pace, which stays second only to Beran's: the user's.)
 sunset:{pace:1.85,travel:36,stretches:[
  {from:0,label:'West peak · huge barrel from the takeoff',shape:P(1.28,1.3,1,1,1.9,1,1,.6),cue:'barrel'},
  {from:.1,label:'Outside wall · very slow, big wonky turns',shape:P(.6,1.18,.6,.72,.62,.22,.46,.05),cue:'air',wonky:.14,crumbles:{count:[1,2],width:[20,40],reform:.6},
   events:{count:[1,3],pool:{doubleUp:2,wedge:1.5,mush:1.5,wide:1,shrink:1.5,double:1}},
   pulses:{count:[1,2],width:[18,32],shape:P(.82,1.22,.95,.97,1.42,.92,.96,.3),label:'Random barrel · find the pocket',cue:'barrel'}},
  {from:.5,label:'Inside bowl · jacks up, mega-wide barrels',shape:P(1.3,1.5,1,1,2.15,1,1,.7),cue:'barrel',crumbles:{count:[0,1],width:[15,30],reform:.85},events:{count:[1,2],pool:{ledge:1.5,long:1.5,doubleUp:1,double:.8}}},
 ]},
 // Pipeline: one huge deep barrel off a drop most don't make; slows; another huge wide barrel that splits, its
 // inside half doubling up toward the beach, to the end (wave-fork.ts: every rider goes onto the double-up). Halfway
 // to real Pipe (user, Oct 2026: "Go halfway: Pipe ~180 m in ~25 s, keep both barrels and the double-up"; a real ride
 // is ~46-91 m in 5-10 s): ~180 m from the takeoff in ~25 s, its peel 1.2x, the double-up its last ~50 m.
 pipeline:{surges:.3,pace:1.2,stretches:[
  {from:0,label:'Pipeline · huge, deep barrel off a drop you may not make',shape:P(1.2,1.28,1,1,1.98,1,1,.9),cue:'barrel'},
  {from:.37,label:'Pipe shoulder · it slows',shape:P(.74,1.08,.7,.8,.85,.42,.55,.1)},
  {from:.45,label:'Second barrel · wide, then it splits and doubles up toward the beach',shape:P(1.25,1.18,1,1,1.9,1,1,.8),cue:'barrel',fork:true},
 ]},
 // Waimea (user, Oct 2026): "a huge takeoff to bottom just before the lip take you out into a mega barrel...
 // then relax and wait for the fat middle section before one last hurrah on the shorebreak albeit a closeout tube
 // or a mega trick"; "user battles the blowout and speed of the huge barrel for the whole first 40% of the wave
 // before the wave dissipates into foam and then reforms into a huge shorebreak wedge". The curl is right behind
 // the rider as he stands (surf-takeoff.ts ENTRY_PEEL_DELAY): he drops and pulls in under its lip into a mega barrel
 // for the first 40% (blowouts: surf-blowout.ts); it dissipates into foam; over the deep middle of
 // the bay the foam fades and it reforms; then the shorebreak stands up into a big wedge that
 // dumps on dry sand: pull into its closeout tube or launch off it. Fast, as a huge big-wave spot is ("too slow
 // ... peel speed needs to be 40% faster"): every stretch 1.4x. Its sets travel at 34 km/h (user's pick; ~42
 // would be its size's real speed): the curved bay's beach then meets the wave at ~330 m of the 436 m ride (~.74),
 // in the shorebreak; at 42 the beach cut it at 252 m, before the shorebreak. The mega barrel peels at 2.3 (user,
 // Nov 5 2026: "a huge fast peeling barrel that is fast peeling but makeable"): x1.4, ~16 m/s (was ~10.4, with a
 // ledge's barrel racing ahead at 16-18), just under a rider's trim off the drop (~19 m/s): a tube to hold high and
 // pump through, the curl over him a second or two after he stands if he pulls in. The drop's a little slower, 1.9
 // (~13 m/s): the pop-up launches him along at the curl's pace, and at 2.3 it planted him past the takeoff.
 waimea:{pace:1.4,travel:34,surges:.2,stretches:[
  {from:0,label:'Waimea · the HUGE drop: pull in under the lip',shape:P(1.9,1.6,1,1,2.1,1,1,.75),cue:'barrel',heavy:1.7},
  {from:.08,label:'Mega barrel · battle the blowouts and the speed, stay deep',shape:P(2.3,1.55,1,1,2.05,1,1,.8),cue:'barrel',heavy:1.6},
  // (Past its mega barrel, 40% of the ride. Full height: the bay's wall stands
  // all the way across (wave.ts BAY_WALL), so its whitewater is huge.)
  {from:.4,label:'Blowout · the barrel explodes and dissipates into foam',shape:P(1.05,1.25,.4,.5,.4,0,.2,0),whitewater:true},
  // The shorebreak (user, Oct 10 2026: "the last 40% of the wave be a draining barrel with sand turbulence in the
  // water. But it needs to closeout before the sand and if the surfer makes it out in time they get a huge waimea
  // shorey bonus"; the Super Wedge's speed pad is switched off, super-wedge.ts). From the foam, over the last 40%
  // of the ridden wave (the sand meets it at ~.76), it stands up and drains off the sand bottom into a thick,
  // throwing barrel, its face churning with sand (water.ts shoreSand), and closes out before the sand
  // (break-profile.ts closeoutSections): out of the tube when it shuts, the shorey bonus (waimea-shorey.ts).
  {from:.46,label:'THE SHOREBREAK · a draining barrel over the sand: get out before it closes out',shape:P(1.25,1.4,1,1,2.2,1,1,.95),grow:P(1.35,1.55,1,1,2.45,1,1,1),cue:'barrel',shorebreak:true,heavy:1.5},
 ]},
 // Macaronis (user, Oct 2026: it felt like "the same long boring section over and over"; give it
 // "wedges, double up sections, slow sections, faster hollow sections, some waves are perfect, some
 // waves aren't"). The surf guides' super mechanical left: a ledgy takeoff into a 4-6 s tube, a long
 // wally outside with the odd barrel, then an inside shoulder for re-entries, floaters and airs. A
 // third of the waves are perfect; the rest roll the reef's flaws as they're surfed.
 macaronis:{perfect:.33,stretches:[
  {from:0,label:'Macas peak · ledgy drop, set up the tube',shape:P(.96,1.04,.9,.95,1.28,.86,.94,.4)},
  {from:.12,label:'Opening tube · 4-6 seconds in the pocket',shape:P(1.1,1.04,.97,.98,1.46,.96,1,.55),cue:'barrel',
   events:{count:[0,2],pool:{long:1.5,narrow:1,wide:.8,ledge:1,speed:1,mush:.6}}},
  {from:.36,label:'Macas wall · rail, re-entries and the odd barrel',shape:P(.84,1,.62,.74,.64,.26,.36,.04),cue:'air',airs:[.82],
   crumbles:{count:[0,1],width:[12,22],reform:.6},
   events:{count:[1,3],pool:{wedge:1.5,doubleUp:1.4,mush:1.5,speed:1.5,race:.6,shrink:.8,double:.7,barrel:1}},
   pulses:{count:[0,2],width:[14,24],shape:P(1.06,1,.92,.95,1.12,.86,.92,.25),label:'Wall barrel · it stands up and throws, tuck in',cue:'barrel',chance:.7}},
  {from:.7,label:'Inside shoulder · re-entries, floaters, airs',shape:P(.88,.97,.7,.8,.78,.34,.46,.08),cue:'air',airs:[.8],
   events:{count:[1,2],pool:{wedge:1.5,speed:1.3,mush:1.2,doubleUp:1,narrow:.8,ledge:.5}},
   pulses:{count:[0,1],width:[12,20],shape:P(1.12,.98,.95,.97,1.22,.92,.96,.3),label:'Inside dredger · a quick shallow tube',cue:'barrel',chance:.45,call:'narrow'}},
 ]},
 // Duranbah (user, Oct 2026: "can we add much more wave section variety to dbah atm its one long boring wave face, we
 // want wedges galore and closeouts and double up barrels"; then "dbah needs more exxagerated wave variety its too
 // boring"): a beach break between Point Danger and the Tweed River wall, its sandbanks never the same twice. Every
 // wave is one of six characters, and two in a row are never the same one (waveCharacter): the classic banks (its
 // own stretches, below: wedges jacking off the backwash, double-ups throwing thick heavy barrels, a dumping
 // shorebreak bank); a double-up bomb; a racing wave of wedge ramps; a fat, slow wave that backs off and re-forms on
 // the inside bank; a closeout set; and now and then a lined-up runner. Each still moves its banks and rescales its
 // sections every wave (jitter, strength, size), and its sections hit harder than the pools' own (punch). The
 // closeouts are rolled per character (break-profile.ts CLOSEOUTS, the classic banks' own there).
 // (Every character's peak peels at the same .91, no wobble: the A-frame's fold is set to it, reef-topography.ts
 // A_FRAME_AXIS. The banks carry no cue of their own: a cue keeps its stretch's opening or an air's launch and landing
 // clear of sections, and those clear runs were the "one long boring wave face". Each air has a ramp stretch of its
 // own, ~70 m, the air ~40% in: its launch and landing (~51 m) stay inside it whichever way the banks move, so the
 // sections packed into the banks either side never reach them.)
 duranbah:{jitter:12,strength:.18,size:[.85,1.25],stretches:[
  // (The peak stands up and throws, peeling slowly off it: the pace the A-frame's fold is set to, reef-topography.ts.)
  {from:0,label:'Dbah peak · the A-frame wedges up off the bank: pick your side and commit',shape:P(.91,1.18,.95,.98,1.35,.82,.95,.4),cue:'barrel',heavy:1.3},
  {from:.1,label:'Wedge bank · it jacks off the backwash, again and again: hit the lip',shape:P(.98,1.08,.86,.92,1.1,.62,.8,.2),wonky:.14,
   events:{count:[3,4],pool:{wedge:3.4,ledge:1.2,doubleUp:1,narrow:.8,mush:.4},punch:1.4},
   pulses:{count:[0,1],width:[12,18],shape:P(1.08,1.02,.94,.96,1.2,.88,.95,.28),label:'Sandbank tube · quick and shallow: tuck in',cue:'barrel',chance:.45,call:'narrow'}},
  {from:.3,label:'The ramp · a wedge stands up off the bank: launch',shape:P(1,1.15,.88,.93,1.12,.6,.8,.2),cue:'air',airs:[.4],wonky:.1},
  {from:.5,label:'The double-ups · two swells merge on the middle bank: thick, heavy barrels',shape:P(1.05,1.15,.92,.96,1.35,.82,.94,.38),heavy:1.6,
   events:{count:[2,3],pool:{doubleUp:3,double:1.3,wedge:1.8,narrow:.5},punch:1.35}},
  {from:.68,label:'Inside wedge · it jacks off the backwash: hit it',shape:P(.98,1.15,.86,.92,1.08,.58,.78,.16),cue:'air',airs:[.36],wonky:.12},
  {from:.87,label:'Shorebreak bank · it dumps hard: get out before it shuts',shape:P(1.15,1.05,.98,1,1.55,.95,1,.55),heavy:1.6,
   events:{count:[1,2],pool:{wedge:2.4,narrow:1.2,doubleUp:1},punch:1.3}},
 ],characters:[
  // (Their order is their place round waveCharacterHash's circle, and neighbours there seldom follow one another:
  // so like sits by like, the two wedgy waves, the two big ones and the two calm ones, and a wave is mostly
  // followed by one unlike it.)
  {name:'banks',weight:.2},
  // Racing wedge ramps: the banks line up fast, sections run off between three launch ramps, the peel slowing to
  // let the wedge stand up at each (its own pace) and racing off again after.
  // (Its banks move only 6 m: then each ramp's launch and landing stay inside a 64 m stretch, the air 36% in.)
  {name:'racer',weight:.2,jitter:6,strength:.2,size:[.85,1.12],closeout:{chance:.75,window:[.45,.7]},stretches:[
   {from:0,label:'Dbah peak · it pitches and runs: pick your side and go',shape:P(.91,1.12,.95,.98,1.3,.8,.95,.38),cue:'barrel',heavy:1.2},
   {from:.1,label:'Racing bank · it runs off down the sand: pump, draw a high line',shape:P(1.4,1,.95,.97,.85,.45,.7,.05),wonky:.1,
    events:{count:[2,3],pool:{race:2,speed:1.4,wedge:1.4},punch:1.3}},
   {from:.27,label:'Ramp one · a wedge stands up off the racing wall: launch',shape:P(1.08,1.25,.9,.94,1.1,.55,.82,.15),cue:'air',airs:[.36]},
   {from:.434,label:'Speed wall · it races and throws: drive through the tube',shape:P(1.45,1.05,.98,.99,1.4,.93,1,.3),wonky:.08,
    events:{count:[2,3],pool:{speed:2,wedge:1.4,race:1,narrow:.8},punch:1.3}},
   {from:.62,label:'Ramp two · it wedges up again: boost',shape:P(1.1,1.3,.9,.94,1.12,.55,.82,.15),cue:'air',airs:[.36]},
   {from:.784,label:'Inside runner · racing to the sand: a wedge, a quick tube, the last ramp',shape:P(1.38,1.05,.95,.98,1.2,.85,.95,.2),cue:'air',airs:[.72],
    events:{count:[1,2],pool:{wedge:2,narrow:1,race:.8},punch:1.3}},
  ]},
  // The double-up bomb: a set wave; the next swell merges into it and it stands up twice the size, a giant heavy
  // barrel, the thickest lip at the break; it backs off after, catches the next swell inside for a launch, and
  // dumps on the shorebreak bank.
  {name:'bomb',weight:.18,jitter:10,strength:.12,size:[1.12,1.38],closeout:{chance:.7,window:[.6,.78]},stretches:[
   {from:0,label:'Dbah peak · a set wave rears up heavy off the bank: pick your side and commit',shape:P(.91,1.32,1,1,1.65,.92,1,.55),cue:'barrel',heavy:1.6},
   {from:.1,label:'Outside bank · it jacks ahead of the merge: set your line',shape:P(1.02,1.18,.92,.96,1.25,.75,.9,.3),heavy:1.35,wonky:.12,
    events:{count:[2,3],pool:{doubleUp:2,ledge:1.2,wedge:1.5},punch:1.35}},
   {from:.26,label:'THE BOMB · two swells merge, twice the size: a giant, heavy barrel',shape:P(1.1,1.7,1,1,2.1,1,1,.75),cue:'barrel',heavy:2,
    events:{count:[1,1],pool:{double:2,wide:1.2}}},
   {from:.52,label:'After the bomb · it backs off into the channel: pump to stay with it',shape:P(.62,.9,.55,.65,.55,.18,.32,0),
    events:{count:[1,1],pool:{mush:1},punch:1.2}},
   {from:.63,label:'Inside double-up · the next swell catches it and jacks: launch',shape:P(1.04,1.38,.94,.97,1.3,.7,.9,.3),cue:'air',airs:[.4],heavy:1.5},
   {from:.82,label:'Shorebreak bank · thick and dumping: get out before it shuts',shape:P(1.2,1.25,1,1,1.85,1,1,.65),heavy:1.85,
    events:{count:[1,2],pool:{doubleUp:1.5,narrow:1,wedge:1},punch:1.2}},
  ]},
  // A closeout set: bigger, the whole bank lining up long, fast and heavy, a wedge to boost off, and then (nine
  // waves in ten) it shuts down: kick out or straighten.
  {name:'closeout',weight:.15,jitter:10,strength:.14,size:[1.1,1.35],closeout:{chance:.95,window:[.3,.52]},stretches:[
   {from:0,label:'Dbah peak · a set wave, the whole bank feathering: pick your side and commit',shape:P(.91,1.28,1,1,1.5,.88,1,.5),cue:'barrel',heavy:1.45},
   {from:.1,label:'Set wall · it lines up long and fast: draw a high line',shape:P(1.28,1.22,1,1,1.15,.65,.9,.25),grow:P(1.38,1.35,1,1,1.3,.75,.95,.3),heavy:1.25,wonky:.1,
    events:{count:[2,3],pool:{ledge:2,doubleUp:1.5,race:1},punch:1.3}},
   {from:.28,label:'Set ramp · a wedge off the wall: boost it before the bank shuts',shape:P(1.1,1.32,.92,.95,1.15,.6,.85,.2),cue:'air',airs:[.4]},
   {from:.46,label:'It walls up · the whole bank is shutting down ahead: kick out or straighten',shape:P(1.35,1.42,1,1,1.4,.85,1,.45),heavy:1.45,
    events:{count:[1,2],pool:{doubleUp:1,ledge:1,wedge:1},punch:1.25}},
  ]},
  // Fat and slow: it stands up, goes soft and slow, backs right off in the deep gap (nearly gone), then hits the
  // inside bank, re-forms into a barrel and jacks into a wedge to launch off: the smallest wave and the biggest
  // change in one.
  {name:'mushy',weight:.17,jitter:10,strength:.15,size:[.8,1.05],surges:.3,closeout:{chance:.6,window:[.76,.9]},stretches:[
   {from:0,label:'Dbah peak · it stands up, then softens: pick your side',shape:P(.91,1.05,.88,.92,1.1,.75,.88,.25),cue:'barrel',heavy:1.1},
   {from:.1,label:'Fat shoulder · it goes soft and slow: pump, cut back to the power',shape:P(.6,.88,.45,.55,.45,.12,.22,0),wonky:.12,
    events:{count:[2,2],pool:{mush:2,shrink:1.2},punch:1.15}},
   {from:.38,label:'Backs off · it nearly dies in the deep gap: keep it alive',shape:P(.58,.6,.4,.5,.35,.05,.15,0)},
   {from:.52,label:'Re-forms · it hits the inside bank and stands up again: tuck in',shape:P(1.05,1.08,.95,.97,1.3,.88,.96,.35),grow:P(1.12,1.32,1,1,1.6,.96,1,.5),cue:'barrel',
    events:{count:[1,1],pool:{doubleUp:1,narrow:1},punch:1.2}},
   {from:.7,label:'Inside wedge · it jacks off the bank: launch',shape:P(1,1.42,.9,.94,1.15,.6,.86,.2),cue:'air',airs:[.3],heavy:1.3,
    events:{count:[0,1],pool:{wedge:1,narrow:.6},chance:.7,punch:1.3}},
  ]},
  // The runner: now and then the banks line up into one long wall, with its tubes and a clean ramp, and it never
  // closes out. (Not a perfect wave: the park's banks break on it too, beach-park.ts; user, Nov 2026: "nothing boring".)
  {name:'runner',weight:.1,jitter:10,strength:.1,size:[.95,1.18],closeout:{chance:0},stretches:[
   {from:0,label:'Dbah peak · the banks are lined up: pick your side, it is a runner',shape:P(.91,1.15,.96,.98,1.4,.86,.97,.45),cue:'barrel',heavy:1.2},
   {from:.1,label:'The runner · one long, clean wall: link the tubes',shape:P(1.1,1.08,.96,.98,1.45,.92,1,.35),
    events:{count:[2,3],pool:{long:2,barrel:1,wide:1}}},
   {from:.42,label:'Runner ramp · a clean lip to launch off',shape:P(1.02,1.12,.9,.94,1.1,.6,.84,.15),cue:'air',airs:[.38]},
   {from:.62,label:'Runner tube · it keeps on peeling: get deep',shape:P(1.15,1.12,1,1,1.6,1,1,.45),cue:'barrel',
    events:{count:[0,1],pool:{long:1,wide:1}}},
   {from:.86,label:'Shorebreak bank · it dumps: get out before it shuts',shape:P(1.15,1.05,.98,1,1.5,.95,1,.55),heavy:1.4},
  ]},
 ]},
// (Nias was first a regular-size paddle-in, a x1.75 double-up wedge 20 m in and a x1.9 barrel to 140 m.)
 // Nias, a right-hand Teahupoʻo (user, Oct 2026: "Make nias more like teahupoo but a right hander ... fast heavy
 // takeoff, fast peeling, freight train right", peeling "2x as fast its a very fast wave irl"): a heavy ledge takeoff
 // straight into a long, fast, thick-lipped freight-train barrel, its weight in the boxy slab and the lip, not in a
 // giant face (a x1.9 barrel stood 11 m walls on a 5 m swell); then random wedges, slow-downs and craziness. The reef
 // draws hard (reef-draw.ts), so the ledge comes at the paddler fast. Its shoulder fills out ahead of the curl
 // (wave.ts SHOULDER_BREAKS). Then 25% faster again: 2.5x (the user, Oct 27 2026: "increase nias and HTs and
 // Cloudbreak peel speed"), past Beran's.
 // (It was a heavy ledge takeoff, the barrel to ~140 m of its 364, then an almond wall and an inside bowl of random
 // wedges, slow-downs and craziness.) Then (the user, Oct 27 2026): "it just need to be big fat paddle in and then
 // suddenly its triple sucks and barrels like teahupoo and peels off really fast for 250m and then it fizzles out into
 // deep water and back to nothing again"; the suck "gloriously difficult", then, of its dry reef and wipeouts, "make
 // it very shallow but not out fo the water". A big soft wall out of deep water to paddle into; ~35 m on it reaches the
 // ledge and drains off it below sea level, `suck` drawing the trough down deep (reef-draw.ts), with a very shallow reef
 // and its coral heads just in front of it, under thin water (suck-shelf.ts), at the foot of a thick, square barrel. The
 // tube runs on fast and heavy to 250 m from the ledge, over the reef drawn well below sea level, nothing breaking ahead
 // of it (a running point: line-sections.ts); past it the reef drops away into the bay's deep channel and the wave backs
 // off to a swell. Its own rhythm carries it: few generic surges, no fat or racing sections.
 nias:{pace:2.5,jitter:6,surges:.25,moods:0,stretches:[
  {from:0,label:'Fat paddle-in · a big soft wall out of deep water: get in early, set a high line',shape:P(.65,1.3,.55,.62,.5,.2,.35,0),suck:.15},
  {from:.1,label:'THE SUCK · it drains off the shallow reef and throws square: pull in',shape:P(1.08,1.45,1,1,2.4,1,1,1),cue:'barrel',heavy:2.6,suck:2.2},
  {from:.17,label:'Freight train · it peels off fast and heavy: stay deep',shape:P(1.2,1.4,1,1,2.1,1,1,.9),cue:'barrel',heavy:2.2,suck:1.3,
   events:{count:[0,2],pool:{speed:2,long:1.5,wide:1,narrow:.6}}},
  {from:.79,label:'Deep water · the reef drops away and it backs off: kick out',shape:P(.7,.75,.4,.5,.45,.15,.3,0),suck:0},
  {from:.88,label:'Back to nothing · a swell rolling on into the bay',shape:P(.6,.3,.1,.25,.1,0,.05,0),suck:0},
 ]},
 // G-Land (user, Oct 2026): "a freight train fast heavy barrel then slows super slow then repeats the both
 // cycles over and over and throw in some double up wedges also". Six cycles down Plengkung's 780 m reef: a
 // freight-train barrel, fast and heavy, for ~75 m, then the wave stalls super slow (as slow as a break peels)
 // for ~55 m. Now and then a train doubles up bigger, or a stall stands up a wedge to hit (~3 a wave). Named
 // for the reef's sections as they come.
 // Beran Island (initial-breaks.ts; Natural Selection Surf's first stop, 2025): "drawing like Teahupoo and running
 // like Kirra" (Soli Bailey). Out of the deep pass it stands up thick and square; then a long, fast tube runs down
 // the rim in front of the islet; on many waves the next one stacks on, a double-section; then it keeps running
 // over shallow coral, sectioning, racing and throwing again. Wind-ridden and erratic: each wave varies more.
 // Really really fast, every stretch and section alike: 1.75x (user, Oct 2026: +40% on the peel, then "beran still
 // feels too slow" +25% more, after a game whose tube "feels like its forever peeling off nice and fast"). (A lip
 // throwing 40 m ahead of the curl was tried with it and taken out: it didn't help, and would cramp airs and turns.)
 // Its sets come in at a 5 m wave's speed, not the 2 m default: travel 36 km/h (10 m/s).
 beran:{pace:1.75,travel:36,strength:.16,size:[.85,1.18],stretches:[
  {from:0,label:'The pass · out of deep water it stands up thick and square: commit',shape:P(1.12,1.22,1,1,2.3,1,1,.85),cue:'barrel',heavy:2.3},
  {from:.12,label:'Running like Kirra · a long, fast tube in front of the island',shape:P(1.42,1.1,1,1,2.1,1,1,.6),cue:'barrel',heavy:2,
   events:{count:[0,2],pool:{long:2,speed:1.5,narrow:1,ledge:1}}},
  {from:.42,label:'The trench · the tube keeps running: watch for the next wave stacking on',shape:P(1.32,1.12,1,1,2.15,1,1,.6),cue:'barrel',heavy:2.1,
   events:{count:[1,1],pool:{doubleUp:2,double:1},chance:.6}},
  {from:.62,label:'Down the reef · it keeps running over shallow coral',shape:P(1.3,1.02,.95,.97,1.8,.9,.95,.35),cue:'barrel',heavy:1.7,
   crumbles:{count:[0,1],width:[12,24],reform:.7},
   events:{count:[1,3],pool:{speed:2,race:1.5,wedge:1.5,narrow:1.2,ledge:1,mush:.6,long:.8}},
   pulses:{count:[0,2],width:[14,24],shape:P(1.25,1.02,.97,.98,1.9,.95,1,.45),label:'Reef tube · it throws again, tuck in',cue:'barrel',chance:.7}},
 ]},
 // Angourie Point (initial-breaks.ts; the user's home break, Oct 2026). East-to-south-east swell stands up on the
 // Ledge at the very tip of the rock (the user: "'the ledge' section at the very tip"): a steep, ledgy drop with a
 // thick lip; it wraps the corner and runs fast and hollow along the boulder shelf off the outcrop's north side; it bends into the bay and backs off into a wall for turns
 // (the bigger south swells' "more sloping, fatter wall"); over the inside shelf it stands up and throws again,
 // and it backs off into Angourie Point Beach. Mechanical on its day: a fifth of the waves peel perfect. It runs a
 // touch faster than a sand point (1.15x), its sets at a 3 m wave's speed (28 km/h).
 angourie:{pace:1.15,travel:28,perfect:.2,stretches:[
  // (Out of 5-6 m onto the first reef at ~0.3 m (user): it jacks to nearly half again its size and throws a thick,
  // square lip, the huge takeoff barrel.)
  {from:0,label:'The Ledge · out of deep water it jacks into a huge takeoff barrel',shape:P(1.08,1.45,1,1,2.15,1,1,.85),cue:'barrel',heavy:1.9},
  // (The layout by the metre, the user, Oct 24: "leave the takeoff location and barrelling first section and then
  // fatten it out after 80m for about 60m and then jack it up and suck it out again for the second barrel section of
  // the wave for the next 80m and then make it peel fast but just big wedge trick and turn sections not just a long
  // boring wall make it interesting. right before the wave hits the beach (last 40m) make it close out and let the
  // surfer try a closeout trick". Shares of its 430 m: 80 m .186, 140 m .326, 220 m .512, the closeout FINAL_CLOSEOUT.)
  {from:.12,label:'The corner · it wraps and runs fast and hollow along the boulders',shape:P(1.32,1.06,1,1,1.65,1,1,.5),cue:'barrel',heavy:1.2,
   events:{count:[0,1],pool:{long:2,speed:1.6,narrow:1}}},
  {from:.186,label:'The fat · it backs off and fattens, pump and carve',shape:P(.66,.86,.5,.6,.48,.12,.22,0)},
  {from:.326,label:'The second bowl · it jacks up and sucks dry, get barrelled again',shape:P(1.28,1.38,1,1,1.95,1,1,.75),cue:'barrel',heavy:1.6},
  // (The run's wedges get it to themselves: an air ramp keeps ~50 m clear round it, and two ramps here left the wedges
  // no room in its 80 m. Then a bowl to turn on and a ramp to launch from before the closeout.)
  {from:.512,label:'The run · it peels fast and wedges up, hit the lip',shape:P(1.45,1,.96,.98,1.05,.55,.8,.15),
   events:{count:[2,3],pool:{wedge:3,doubleUp:.9,speed:.8},punch:1.7}},
  {from:.7,label:'The bowl · it slows and bowls up, hit your turns',shape:P(.9,1.06,.8,.85,.72,.28,.5,0),
   events:{count:[0,1],pool:{wedge:1},punch:1.2}},
  {from:.786,label:'The ramp · it runs and wedges, launch an air',shape:P(1.32,1.14,.92,.95,.95,.5,.75,.1),cue:'air',airs:[.4]},
  {from:.907,label:'Point Beach closeout · it shuts down: hit it for a closeout trick',shape:P(1,1.15,1,1,1.2,.7,.9,.3),cue:'air',airs:[.3]},
 ]},
 // (Its own rhythm carries the speed: the generic peel surges, slowing a train or racing a stall, mostly kept out.)
 // Expert only (user, Oct 2026: "lets increase gland peel speed as its an expert only location - make it similar to skeleton
 // bay just a tad slower"): the whole cycle 1.5x, ~7 m/s on average against Skeleton Bay's ~7.8, its trains at Beran's pace.
 'g-land':{pace:1.5,jitter:12,surges:.15,stretches:(['Kongs','Kongs','Money Trees','Money Trees','Launching Pad','Speedies'] as const).flatMap((reef,i):PacingStretch[]=>[
  {from:i*130/780,label:`${reef} · freight train: a fast, heavy barrel, hold your line`,shape:P(1.5,1.15,1,1,1.75,1,1,.6),cue:'barrel',heavy:1.7,events:{count:[1,1],pool:{doubleUp:1},chance:.25}},
  {from:(i*130+75)/780,label:`${reef} · it stalls super slow: cut back to the power`,shape:P(.55,.95,.5,.62,.45,.14,.22,0),events:{count:[1,1],pool:{wedge:1},chance:.25}},
 ])},
};
export const PACING_DEFAULTS={
 /** Boundaries move up to this far (m) per wave, never more than this share of a neighbouring stretch. */
 jitter:14,jitterShare:.3,
 /** Strength of each stretch +-share per wave, and the wave's size range. */
 strength:.12,size:[.9,1.12] as const,
 /** Metres each stretch eases into the next, and the least a barrel or foam patch eases in and out over. */
 ease:12,edge:8,
 /** A barrel stretch's opening barrel (m) where its cue sits and no foam comes. */
 barrelOpening:40,
 /** How far into a forking stretch (m) the wave splits (wave-fork.ts). */
 forkLead:25,
 /** Each air wedge is a short ramp section: a lip to launch from and, down
  * the line, a face steep enough to land a big air on (on the open wall the
  * landing hit too hard). Its shape, how far it reaches before the lip and
  * past it (m: a 4 s super air lands ~30 m on, so the whole landing is covered), and how fully. */
 air:{shape:[1,1,.85,.9,1,.75,.6,.08] as PacingShape,before:14,after:55,weight:.9},
 /** Rolling whitewater: the crest spilling foam (wave.ts WHITEWATER_FOAM), no
  * lip to pitch or tube to form, the break moving on at a pace a rider keeps
  * (racing ahead, it left them behind the barrel that stands up next); and
  * the wave sucking up after it into a barrel again (m long). */
 crumble:{shape:[1.2,.86,.45,.55,.4,0,.2,0] as PacingShape,label:'Rolling whitewater · no barrel here, ride the foam'},
 reform:{shape:[1.15,1.08,1,1,1.5,1,1,.4] as PacingShape,label:'Sucking up · barrelling again',width:[14,24] as const},
 /** Shares of the generic peel surges and random fat/racing sections kept:
  * the script carries the speed changes, and a random racing section could
  * land on a stretch the user wants very slow. */
 surges:.45,moods:0,
 /** A perfect wave (BreakPacing.perfect): the pool sections it may still roll (its tubes), and the share of
  * the break's peel surges it keeps (a perfect wave peels evenly; none of them races). */
 perfect:{kinds:['narrow','barrel','wide','long'] as readonly PacingEventKind[],surges:.4},
 /** Bounds on a punched section (PacingStretch events.punch): its pace, height and lip throw. */
 punch:{pace:[.52,1.85] as const,height:[.5,2.2] as const,projection:2.2},
};
/** Where a wave falls among its break's characters (0-1): its number times the golden ratio, so wave N and N+1 of a
 * shared heat land .38 apart round the circle, and rideWaveVariant keeps random takeoffs as far from the one before. */
export const waveCharacterHash=(variant:number)=>{const f=variant*.6180339887498949;return f-Math.floor(f);};
/** How far apart (round the 0-1 circle of waveCharacterHash) two takeoffs in a row must fall: the largest share any
 * one character has of its break. Closer than that they could be the same character; this far apart they never are. */
export const WAVE_CHARACTER_STEP=Math.max(0,...Object.values(BREAK_PACING).map(b=>{
 const list=b?.characters;if(!list?.length)return 0;const total=list.reduce((t,c)=>t+c.weight,0);return Math.max(...list.map(c=>c.weight/total));
}));
/** This wave's character (BreakPacing.characters), if its break has them: by weight, from waveCharacterHash. */
export function waveCharacter(id:BreakId,variant:number):PacingCharacter|undefined{
 const list=BREAK_PACING[id]?.characters;if(!variant||!list?.length)return undefined;
 let at=waveCharacterHash(variant)*list.reduce((t,c)=>t+c.weight,0);
 for(const c of list){if(at<c.weight)return c;at-=c.weight;}
 return list[list.length-1];
}
/** The shorebreak (Waimea's last third, from the user's photos): a giant,
 * round barrel with a very thick lip over shallow water, ending dumping onto
 * the sand. Its lip's thickness against the usual, and the metres before the
 * end of the ride where it dumps (a closeout: still in the tube you are
 * swallowed, out of it you ride the whitewater in). */
export const SHOREBREAK={thickness:1.9,dump:26,
 /** Metres it shuts down over (fast, but the peel doesn't jump). */ease:20};
export const hasBreakPacing=(id:BreakId)=>!!BREAK_PACING[id];
/** The break's own wave travel speed (km/h), where it has one (BreakPacing.travel). */
export const breakTravel=(id:BreakId|undefined)=>id?BREAK_PACING[id]?.travel:undefined;
function random(seed:number){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const KEYS=['pace','height','wall','steepness','projection','hollow','pitch','box'] as const;
const shapeOf=(v:PacingShape,label:string):BreakSection=>({pace:v[0],height:v[1],wall:v[2],steepness:v[3],projection:v[4],hollow:v[5],pitch:v[6],box:v[7],label});
function blend(a:BreakSection,b:BreakSection,t:number){if(t<=0)return a;const s={...a};for(const k of KEYS)s[k]=a[k]+(b[k]-a[k])*t;if(t>.5)s.label=b.label;return s;}
/** Water has no corners (user, Oct 2026: "waves arent mountains ... we can have big double up sections and big
 * closeouts but they must be naturally blended - of course no corners in water, just bulges and lumps and mounds and
 * shoulders apart from heaving lips"). A section's size and face (`keys`) change over `run` m per unit of change
 * (a double-up's x1.95 over ~65 m, a crest rising at most ~13% on a 6 m swell), never the 8-24 m the lip and peel
 * pace take: a crest rising 5 m in 24 m stood up as a mountain ridge with a corner at its foot. Sections keep their
 * place: each change is centred where it was, so a bump becomes a rounded mound and a step a long shoulder. */
export const NATURAL={run:70,blur:6,slope:.026,keys:['height','wall','steepness'] as const};
/** The biggest change in the face's size or shape from a to b. */
const naturalDelta=(a:NaturalFace,b:NaturalFace)=>Math.max(...NATURAL.keys.map(k=>Math.abs(b[k]-a[k])));
/** Blend b into a: the lip and pace by t, the face's size and shape by n. */
function blendNatural(a:BreakSection,b:BreakSection,t:number,n:number){
 const s=t>0?blend(a,b,t):{...a};for(const k of NATURAL.keys)s[k]=a[k]+(b[k]-a[k])*n;return s;
}
/** A bump's weights `d` (progress) from its centre: [t] flat to `inner` and gone by `outer`, as authored; [n] the
 * face's, about the same midpoint over at least `delta` x NATURAL.run m (rounded over the top when that is wider). */
function bump(d:number,inner:number,outer:number,delta:number,length:number):[number,number]{
 const t=1-smooth(inner,outer,d),run=Math.max(outer-inner,delta*NATURAL.run/length),mid=(inner+outer)/2;
 const lo=Math.max(0,mid-run/2),hi=Math.max(mid+run/2,lo+run);return [t,1-smooth(lo,hi,d)];
}
type NaturalFace=Pick<BreakSection,typeof NATURAL.keys[number]>;
const naturalUnders=new WeakMap<PacingLayout,Map<object,NaturalFace>>();
/** The stretch's size and face under a section's centre, once per wave. */
function naturalUnder(layout:PacingLayout,o:object,face:()=>NaturalFace){
 let m=naturalUnders.get(layout);if(!m)naturalUnders.set(layout,m=new Map());
 let f=m.get(o);if(!f)m.set(o,f=face());return f;
}
const naturalCache=new WeakMap<PacingLayout,number[]>();
/** Each stretch boundary's natural run (progress): the face's change across it, x NATURAL.run. */
function naturalRuns(layout:PacingLayout,length:number,at:(k:number,q:number)=>BreakSection){
 let runs=naturalCache.get(layout);if(runs)return runs;
 runs=layout.stretches.map((o,k)=>k?naturalDelta(at(k-1,o.from),at(k,o.from))*NATURAL.run/length:0);
 naturalCache.set(layout,runs);return runs;
}
/** A section punched up (PacingStretch events.punch): each value departs from a neutral wave (pace and height 1,
 * the rest .75, as a stretch's strength scales them) this many times as far, within PACING_DEFAULTS.punch. */
function punched(v:PacingShape,label:string,punch:number|undefined):BreakSection{
 const s=shapeOf(v,label);if(!punch||punch===1)return s;const b=PACING_DEFAULTS.punch;
 s.pace=clamp(1+(v[0]-1)*punch,b.pace[0],b.pace[1]);s.height=clamp(1+(v[1]-1)*punch,b.height[0],b.height[1]);
 s.projection=clamp(.75+(v[4]-.75)*punch,0,b.projection);
 for(const k of ['wall','steepness','hollow','pitch'] as const)s[k]=clamp(.75+(s[k]-.75)*punch,0,1);
 return s;
}
/** One wave's layout: where each stretch runs, how strong it is, its barrels
 * and phases. `length` throughout is the break's standard ride length (m),
 * turning the metres here into shares of the ride. */
export interface PacingLayout {
 stretches:{from:number;to:number;stretch:PacingStretch;strength:number;phase:number;period:number}[];
 pulses:{centre:number;half:number;stretch:PacingStretch;shape?:PacingShape;label?:string}[];
 crumbles:{centre:number;half:number}[];
 events:{centre:number;half:number;kind:PacingEventKind;
  /** How hard it hits (its stretch's events.punch). */punch?:number}[];
 size:number;
 /** A perfect wave (BreakPacing.perfect). */
 perfect:boolean;
 /** The wave's character (BreakPacing.characters), where its break has them, and the closeout roll and share of
  * the peel surges it sets (break-profile.ts reads them in place of the break's). */
 character?:string;closeout?:PacingCharacter['closeout'];surges?:number;
}
const layouts=new Map<string,PacingLayout>();
export function pacingLayout(id:BreakId,length:number,seed:number,variant:number):PacingLayout{
 const pacing=BREAK_PACING[id]!,key=`${id}|${length}|${seed}|${variant}`,hit=layouts.get(key);if(hit)return hit;
 // A break with characters: this wave's, its stretches and variation in place of the break's (none without a variant).
 const character=waveCharacter(id,variant),own=character??pacing;
 const rng=random((seed*2654435761+variant*40503+id.length*977)>>>0),D=PACING_DEFAULTS,list=character?.stretches??pacing.stretches;
 const live=variant!==0,jitter=(own.jitter??pacing.jitter??D.jitter)/length,strengthRange=own.strength??pacing.strength??D.strength,[s0,s1]=own.size??pacing.size??D.size;
 // (Rolled only where the break (or the wave's character) has perfect waves: the others' waves stay as they were.)
 const perfectChance=character?character.perfect:pacing.perfect;
 // (Never a wave that isn't a good one: wave-quality.ts. Rolled after the perfect roll, which every other wave keeps.)
 const perfect=live&&perfectChance!==undefined&&rng()<perfectChance&&waveQuality(variant)==='clean';
 // Boundaries move, each no further than a share of the stretches either side.
 const bounds=list.map(s=>s.from);bounds.push(1);
 if(live)for(let i=1;i<list.length;i++){
  const room=Math.min(bounds[i]-bounds[i-1],bounds[i+1]-bounds[i])*D.jitterShare;
  bounds[i]+=(rng()*2-1)*Math.min(jitter,room);
 }
 const stretches=list.map((stretch,i)=>({from:bounds[i],to:bounds[i+1],stretch,
  strength:live?1+(perfect?Math.abs(rng()*2-1):rng()*2-1)*strengthRange:1,phase:live?rng()*Math.PI*2:0,
  period:stretch.alternate?(stretch.alternate.period[0]+(live?rng():.5)*(stretch.alternate.period[1]-stretch.alternate.period[0]))/length:0}));
 // Each stretch's barrels, scattered apart from one another and clear of
 // its air sections' launch and landing (a barrel there took the air away).
 const pulses:PacingLayout['pulses']=[],air=PACING_DEFAULTS.air;
 for(const s of stretches){
  const p=s.stretch.pulses;if(!p)continue;
  if(live&&p.chance!==undefined&&rng()>=p.chance)continue;
  const count=live?p.count[0]+Math.floor(rng()*(p.count[1]-p.count[0]+1)):Math.round((p.count[0]+p.count[1])/2);
  const airs=s.stretch.cue==='air'?(s.stretch.airs??[.5]).map(at=>s.from+(s.to-s.from)*at):[];
  for(let n=0,tries=0;n<count&&tries<40;tries++){
   const half=(p.width[0]+(live?rng():.5)*(p.width[1]-p.width[0]))/2/length;
   // Where a barrel may sit: the stretch less each air section, laid end to end.
   let open:[number,number][]=[[s.from+half,s.to-half]];
   for(const a of airs){const cut:[number,number]=[a-(air.before+4)/length-half,a+(air.after*.6)/length+half];open=open.flatMap(([u,v])=>[[u,Math.min(v,cut[0])],[Math.max(u,cut[1]),v]] as [number,number][]).filter(([u,v])=>v>u);}
   const total=open.reduce((t,[u,v])=>t+v-u,0);if(total<=0)break;
   let at=(live?rng():(n+.5)/count)*total,centre=open[0][0];
   for(const [u,v] of open){if(at<=v-u){centre=u+at;break;}at-=v-u;}
   if(pulses.some(o=>Math.abs(o.centre-centre)<o.half+half+4/length)){if(!live)n++;continue;}
   pulses.push({centre,half,stretch:s.stretch});n++;
  }
 }
 // Rolling whitewater, each perhaps sucking up into a barrel straight after.
 const crumbles:PacingLayout['crumbles']=[];
 for(const s of stretches){
  const c=s.stretch.crumbles;if(!c||perfect)continue;
  const count=live?c.count[0]+Math.floor(rng()*(c.count[1]-c.count[0]+1)):Math.round((c.count[0]+c.count[1])/2);
  const airs=s.stretch.cue==='air'?(s.stretch.airs??[.5]).map(at=>s.from+(s.to-s.from)*at):[];
  for(let n=0,tries=0;n<count&&tries<40;tries++){
   // A barrel stretch opens with its barrel: foam only comes later in it.
   const lead=s.stretch.cue==='barrel'?PACING_DEFAULTS.barrelOpening/length:0;
   const half=(c.width[0]+(live?rng():.5)*(c.width[1]-c.width[0]))/2/length,span=s.to-s.from-lead-half*2-PACING_DEFAULTS.reform.width[1]/length;
   if(span<=0)break;
   const centre=s.from+lead+half+(live?rng():(n+.5)/count)*span,reach=PACING_DEFAULTS.reform.width[1]/length;
   const clash=pulses.some(o=>Math.abs(o.centre-centre)<o.half+half+reach)||crumbles.some(o=>Math.abs(o.centre-centre)<o.half+half+reach)||airs.some(a=>centre+half>a-(PACING_DEFAULTS.air.before+4)/length&&centre-half<a+PACING_DEFAULTS.air.after*.6/length);
   if(clash){if(!live)n++;continue;}
   crumbles.push({centre,half});n++;
   if(live?rng()<c.reform:c.reform>=.5){
    const r=PACING_DEFAULTS.reform,rh=(r.width[0]+(live?rng():.5)*(r.width[1]-r.width[0]))/2/length;
    pulses.push({centre:centre+half+rh,half:rh,stretch:s.stretch,shape:r.shape,label:r.label});
   }
  }
 }
 // The stretch's pool of further sections, each clear of the rest.
 const events:PacingLayout['events']=[];
 for(const s of stretches){
  const e=s.stretch.events;if(!e)continue;
  if(live&&e.chance!==undefined&&rng()>=e.chance)continue;
  const kinds=(Object.entries(e.pool) as [PacingEventKind,number][]).filter(([k])=>!perfect||D.perfect.kinds.includes(k)),total=kinds.reduce((t,[,w])=>t+w,0);
  if(!kinds.length)continue;
  const count=live?e.count[0]+Math.floor(rng()*(e.count[1]-e.count[0]+1)):Math.round((e.count[0]+e.count[1])/2);
  const lead=s.stretch.cue==='barrel'?PACING_DEFAULTS.barrelOpening/length:0;
  const airs=s.stretch.cue==='air'?(s.stretch.airs??[.5]).map(at=>s.from+(s.to-s.from)*at):[];
  for(let n=0,tries=0;n<count&&tries<12;tries++){
   let pick=(live?rng():(n+.5)/count)*total,kind=kinds[0][0];
   for(const [k,w] of kinds){if(pick<=w){kind=k;break;}pick-=w;}
   const ev=PACING_EVENTS[kind] as {width:readonly [number,number];door?:{length:number}},door=(ev.door?.length??0)/length;
   // Several spots for the kind drawn before drawing another (re-drawing on
   // every miss favoured the short sections over the long ones).
   let placed=false;
   for(let spot=0;spot<(live?8:1)&&!placed;spot++){
    const half=(ev.width[0]+(live?rng():.5)*(ev.width[1]-ev.width[0]))/2/length,span=s.to-s.from-lead-half*2-door;
    if(span<=0)break;
    // A double-up's back door runs ahead of it: the pair takes up both.
    const centre=s.from+lead+door+half+(live?rng():(n+.5)/count)*span,gap=6/length,reachBack=half+door;
    const clash=[...pulses,...crumbles].some(o=>centre-reachBack<o.centre+o.half+gap&&centre+half>o.centre-o.half-gap)
     ||events.some(o=>{const back=o.half+((PACING_EVENTS[o.kind] as {door?:{length:number}}).door?.length??0)/length;return centre-reachBack<o.centre+o.half+gap&&centre+half>o.centre-back-gap;})
     ||airs.some(a=>centre+half>a-(PACING_DEFAULTS.air.before+4)/length&&centre-reachBack<a+PACING_DEFAULTS.air.after*.6/length);
    if(!clash){events.push(e.punch?{centre,half,kind,punch:e.punch}:{centre,half,kind});placed=true;}
   }
   if(placed||!live)n++;
  }
 }
 pulses.sort((a,b)=>a.centre-b.centre);crumbles.sort((a,b)=>a.centre-b.centre);events.sort((a,b)=>a.centre-b.centre);
 const layout:PacingLayout={stretches,pulses,crumbles,events,size:live?s0+rng()*(s1-s0):1,perfect};
 if(character){layout.character=character.name;if(character.closeout)layout.closeout=character.closeout;if(character.surges!==undefined)layout.surges=character.surges;}
 if(layouts.size>256)layouts.clear();layouts.set(key,layout);return layout;
}
/** Where this wave splits (share of the ride), if its break forks (wave-fork.ts). */
export function pacingForkProgress(layout:PacingLayout,length:number){
 const s=layout.stretches.find(o=>o.stretch.fork);return s?s.from+PACING_DEFAULTS.forkLead/length:undefined;
}
/** The break's shape at a share of the ride, for one wave's layout. */
/** One wave's section at progress q: the authored stretches, events and barrels, with the face's size and shape
 * read from that wave's smoothed profile (naturalProfile). */
export function samplePacing(id:BreakId,length:number,layout:PacingLayout,q:number):BreakSection{
 const s=samplePacingRaw(id,length,layout,q),face=naturalProfile(id,length,layout);
 const f=clamp((q-face.q0)/face.step,0,face.height.length-1.001),i=Math.floor(f),t=f-i;
 for(const k of NATURAL.keys){const a=face[k];s[k]=a[i]+(a[i+1]-a[i])*t;}
 return s;
}
const naturalProfiles=new WeakMap<PacingLayout,{q0:number;step:number}&Record<typeof NATURAL.keys[number],Float32Array>>();
/** A wave's size and face along the break, sampled every metre and blurred over NATURAL.blur m, once per wave:
 * where two features' long ramps meet, their slopes added up and left a knee, which reads as a corner. First its
 * height may rise or fall no faster than NATURAL.slope (x the swell, per metre) from any point: the big sections
 * keep their size and a dip coming too soon after one fills in (a x1.9 barrel ran into a x.6 shrink, 12 m down to
 * 4 m in 45 m). */
function naturalProfile(id:BreakId,length:number,layout:PacingLayout){
 let hit=naturalProfiles.get(layout);if(hit)return hit;
 const q0=-.5,step=1/length,n=Math.ceil(1.6*length)+1,sigma=NATURAL.blur,r=Math.ceil(sigma*3);
 const raw=NATURAL.keys.map(()=>new Float32Array(n));
 for(let j=0;j<n;j++){const v=samplePacingRaw(id,length,layout,q0+j*step);NATURAL.keys.forEach((k,m)=>raw[m][j]=v[k]);}
 const h=raw[0],fall=NATURAL.slope;for(let j=1;j<n;j++)h[j]=Math.max(h[j],h[j-1]-fall);for(let j=n-2;j>=0;j--)h[j]=Math.max(h[j],h[j+1]-fall);
 const kernel=Array.from({length:2*r+1},(_,j)=>Math.exp(-(((j-r)/sigma)**2)/2)),sum=kernel.reduce((a,b)=>a+b,0);
 const out=raw.map(a=>{const b=new Float32Array(n);for(let j=0;j<n;j++){let v=0;for(let o=-r;o<=r;o++)v+=a[clamp(j+o,0,n-1)]*kernel[o+r];b[j]=v/sum;}return b;});
 hit={q0,step,height:out[0],wall:out[1],steepness:out[2]};naturalProfiles.set(layout,hit);return hit;
}
function samplePacingRaw(id:BreakId,length:number,layout:PacingLayout,q:number):BreakSection{
 const ease=PACING_DEFAULTS.ease/length,list=layout.stretches;
 let i=0;while(i<list.length-1&&q>=list[i].to)i++;
 const at=(k:number,qq=q)=>{
  const s=list[k],t=clamp((qq-s.from)/Math.max(1e-6,s.to-s.from),0,1),st=s.stretch;
  let shape=shapeOf(st.shape,st.label);if(st.grow)shape=blend(shape,shapeOf(st.grow,st.label),t);
  // Sectiony: its own shape for half a period, the alternate for the other half.
  // (Its height holds: swapping every ~10 m it stood the crest up in a row of corners. The face swings as a plain
  // sine, no steeper than a NATURAL run.)
  if(st.alternate&&s.period>0){
   const alt={...shapeOf(st.alternate.shape,st.alternate.label),height:shape.height},wave=Math.sin((qq-s.from)/s.period*Math.PI*2+s.phase),delta=naturalDelta(shape,alt);
   const swing=delta>0?Math.min(1,1.5*s.period*length/(NATURAL.run*Math.PI*delta)):1;
   shape=blendNatural(shape,alt,smooth(-.35,.35,wave),.5+.5*swing*wave);
  }
  // Strength: how far the stretch departs from a neutral wave, per wave
  // (whitewater has no barrel at any strength).
  if(!st.whitewater)for(const key of ['projection','hollow','pitch','wall','steepness'] as const)shape[key]=Math.max(0,.75+(shape[key]-.75)*s.strength);
  shape.pace=1+(shape.pace-1)*s.strength;
  if(st.wonky){
   const m=qq*length,w=st.wonky;
   const n=Math.sin(m/23+s.phase)*.5+Math.sin(m/41+s.phase*1.7)*.32+Math.sin(m/67+s.phase*2.3)*.18;
   shape.height*=1+w*.6*n;shape.wall=clamp(shape.wall+w*n,0,1);shape.steepness=clamp(shape.steepness+w*.8*n,0,1);shape.pace*=1-w*.5*n;
  }
  return shape;
 };
 let s=at(i);
 // Ease into the next stretch over `ease` metres either side of the boundary.
 if(i>0&&q<list[i].from+ease)s=blend(at(i-1),s,smooth(list[i].from-ease,list[i].from+ease,q));
 if(i<list.length-1&&q>list[i].to-ease)s=blend(s,at(i+1),smooth(list[i].to-ease,list[i].to+ease,q));
 // The face's size and shape (NATURAL) cross each boundary as one smoothed step, over a run as long as the change is
 // big: summed, so a short stretch between two long runs still blends into both.
 const runs=naturalRuns(layout,length,at);
 const stretchFace=(qq:number)=>{
  let prev=at(0,qq);const out={height:prev.height,wall:prev.wall,steepness:prev.steepness};
  for(let k=1;k<list.length;k++){
   const b=list[k].from,e=Math.max(ease,runs[k]/2),w=smooth(b-e,b+e,qq);
   const c=at(k,qq);if(w>0)for(const key of NATURAL.keys)out[key]+=(c[key]-prev[key])*w;prev=c;
  }
  return out;
 };
 s={...s,...stretchFace(q)};
 // Air wedges: short ramp sections, at the stretch's own pace and size.
 const air=PACING_DEFAULTS.air;
 for(const o of list){
  if(o.stretch.cue!=='air')continue;
  for(const at of o.stretch.airs??[.5]){
   // Kept to its own stretch: a landing zone never softens the barrel after it.
   const d=q-(o.from+(o.to-o.from)*at),reach=(d<0?air.before:air.after)/length;
   const w=(1-smooth(reach*.45,reach,Math.abs(d)))*air.weight*smooth(o.from-ease,o.from+ease,q)*(1-smooth(o.to-ease,o.to+ease,q));if(w<=0)continue;
   const ramp=shapeOf(air.shape,s.label);ramp.pace=s.pace;ramp.height=s.height;s=blend(s,ramp,w);s.label=o.stretch.label;
  }
 }
 // Barrels and foam come and go over at least EDGE metres (a lip snapping
 // from spilling to throwing in a stride read as a glitch).
 const edge=PACING_DEFAULTS.edge/length;
 // Their size and face (NATURAL) are mounds and dips on the stretch's own: blended in turn, a small section's long
 // foot flattened a double-up beside it. Where they overlap the biggest rise and the deepest dip count (summed, two
 // dips dug a hole), and naturalProfile's blur rounds the seam. Each is its change from the wave under its own
 // centre (or a shrink after a big barrel dug into the barrel).
 const base={height:s.height,wall:s.wall,steepness:s.steepness},up={height:0,wall:0,steepness:0},down={height:0,wall:0,steepness:0};
 const under=(o:object,centre:number)=>naturalUnder(layout,o,()=>stretchFace(centre));
 const mound=(target:BreakSection,face:NaturalFace,n:number)=>{for(const k of NATURAL.keys){const d=(target[k]-face[k])*n;up[k]=Math.max(up[k],d);down[k]=Math.min(down[k],d);}};
 for(const p of layout.pulses){
  const target=shapeOf(p.shape??p.stretch.pulses!.shape,p.label??p.stretch.pulses!.label);
  const face=under(p,p.centre),[w,n]=bump(Math.abs(q-p.centre),Math.max(0,p.half-Math.max(p.half*.55,edge)),p.half,naturalDelta(face,target),length);if(w<=0&&n<=0)continue;
  s=blend(s,target,w);mound(target,face,n);
 }
 let backdoor=0;
 for(const ev of layout.events){
  const kind=PACING_EVENTS[ev.kind] as {shape:PacingShape;label:string;door?:{length:number;shape:PacingShape;label:string}};
  // The back door: the lip coming down fast along the face into the double-up.
  if(kind.door){
   const start=ev.centre-ev.half,door=kind.door.length/length;
   const w=smooth(start-door,start-door*.4,q)*(1-smooth(start-edge*.5,start+edge*.5,q));
   // (The back door is the lip coming down: it leaves the wave's size and face alone, or it notched the bomb.)
   if(w>0)s=blendNatural(s,shapeOf(kind.door.shape,kind.door.label),w,0);
  }
  const target=punched(kind.shape,kind.label,ev.punch);
  const face=under(ev,ev.centre),[w,n]=bump(Math.abs(q-ev.centre),Math.max(0,ev.half-Math.max(ev.half*.5,edge)),ev.half,naturalDelta(face,target),length);if(w<=0&&n<=0)continue;
  s=blend(s,target,w);mound(target,face,n);
  if(kind.door)backdoor=Math.max(backdoor,w);
 }
 let rolling=0,rollingFace=0;
 for(const c of layout.crumbles){
  const target=shapeOf(PACING_DEFAULTS.crumble.shape,PACING_DEFAULTS.crumble.label);
  const face=under(c,c.centre),[w,n]=bump(Math.abs(q-c.centre),Math.max(0,c.half-Math.max(c.half*.4,edge)),c.half,naturalDelta(face,target),length);if(w<=0&&n<=0)continue;
  if(w>0)rolling=Math.max(rolling,w);rollingFace=Math.max(rollingFace,n);s=blend(s,target,w);mound(target,face,n);
 }
 const [low,high]=PACING_DEFAULTS.punch.height,rise=(k:typeof NATURAL.keys[number])=>base[k]+up[k]+down[k];
 s.height=clamp(rise('height'),Math.min(low,base.height),Math.max(high,base.height));s.wall=clamp(rise('wall'),0,1);s.steepness=clamp(rise('steepness'),0,1);
 s.height*=layout.size;s.pace*=BREAK_PACING[id]!.pace??1;
 const flag=(f:keyof Pick<PacingStretch,'whitewater'|'fork'|'shorebreak'>)=>{
  let w=0;for(const o of list)if(o.stretch[f])w=Math.max(w,smooth(o.from-ease,o.from+ease,q)*(o===list[list.length-1]?1:1-smooth(o.to-ease,o.to+ease,q)));return w;
 };
 const out:BreakSection=s;
 // The choice ahead, just before the split.
 const split=pacingForkProgress(layout,length);
 if(split!==undefined&&q<=split&&q>=split-WAVE_FORK.warn/length)out.label=FORK_WARNING;
 const ww=Math.max(flag('whitewater'),rolling),wwFace=Math.max(flag('whitewater'),rollingFace),fork=flag('fork'),shore=flag('shorebreak');
 if(wwFace>0)out.whitewaterFace=wwFace;
 if(ww>0)out.whitewater=ww;if(fork>0)out.fork=fork;if(shore>0)out.shorebreak=shore;if(backdoor>0)out.backdoor=backdoor;
 // A heavy stretch's thick lip, eased in and out with the stretch.
 let heavy=1;
 for(const o of list){const h=o.stretch.heavy;if(!h)continue;heavy=Math.max(heavy,1+(h-1)*smooth(o.from-ease,o.from+ease,q)*(o===list[list.length-1]?1:1-smooth(o.to-ease,o.to+ease,q)));}
 if(heavy>1)out.heavy=heavy;
 // Its suck, eased the same way (a stretch without one sucks as the break does).
 let suck=1;
 for(const o of list){const k=o.stretch.suck;if(k===undefined)continue;suck+=(k-1)*smooth(o.from-ease,o.from+ease,q)*(o===list[list.length-1]?1:1-smooth(o.to-ease,o.to+ease,q));}
 if(suck!==1)out.suck=Math.max(0,suck);
 return out;
}
/** Barrel and air openings for one wave: each cued stretch near its start
 * (barrels) or middle (airs), and each scattered barrel. */
export function pacingOpportunities(layout:PacingLayout,length:number){
 const out:{kind:'barrel'|'air';progress:number;radius:number;strength:number}[]=[];
 for(const s of layout.stretches){
  const cue=s.stretch.cue;if(!cue)continue;const span=(s.to-s.from)*length;
  if(cue==='barrel')out.push({kind:cue,progress:s.from+Math.min(18,span*.3)/length,radius:Math.min(20,span*.4),strength:1});
  else for(const at of s.stretch.airs??[.5])out.push({kind:cue,progress:s.from+(s.to-s.from)*at,radius:Math.min(9,span*.3),strength:.8});
 }
 for(const p of layout.pulses){const cue=p.shape?'barrel':p.stretch.pulses!.cue;if(cue)out.push({kind:cue,progress:p.centre,radius:Math.max(6,p.half*length*.8),strength:.85});}
 for(const ev of layout.events){const cue=(PACING_EVENTS[ev.kind] as {cue?:'barrel'|'air'}).cue;if(cue)out.push({kind:cue,progress:ev.centre,radius:Math.max(6,ev.half*length*.8),strength:.85});}
 return out.sort((a,b)=>a.progress-b.progress);
}
