import type {BreakId,BreakSection} from './break-profile';
import {FORK_WARNING,WAVE_FORK} from './wave-fork';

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
  /** Chance a wave gets any here (rolled only where set). */chance?:number};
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
 // Pipeline: one huge deep barrel off a drop most don't make (50%); slows
 // (10%); another huge wide barrel that forks into two paths to the end.
 pipeline:{surges:.3,stretches:[
  {from:0,label:'Pipeline · huge, deep barrel off a drop you may not make',shape:P(1.2,1.28,1,1,1.98,1,1,.9),cue:'barrel'},
  {from:.5,label:'Pipe shoulder · it slows',shape:P(.74,1.08,.7,.8,.85,.42,.55,.1)},
  {from:.6,label:'Second barrel · wide, then the fork: pick your path',shape:P(1.25,1.18,1,1,1.9,1,1,.8),cue:'barrel',fork:true},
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
 // Nias (user, Oct 2026): "regular size paddle in to huge upcoming double up wedge after the first 20m
 // turning it into a huge barrel, heavy as they get, for 100m and then you can add your random wedges and
 // slow downs and craziness after that for the remainder". A regular-size takeoff; 20 m in, the next swell
 // merges and the wedge jacks to nearly twice the size, pitching into the heaviest barrel in the game (its
 // lip twice as thick) to 140 m; then the almond wall and the inside bowl roll their own sections every wave.
 nias:{jitter:8,stretches:[
  {from:0,label:'Nias takeoff · regular-size paddle-in, set your line',shape:P(.98,1,.88,.94,1.15,.75,.88,.3)},
  // (20 m, 40 m and 140 m of its 364.)
  {from:.055,label:'Double-up wedge · the next swell merges and jacks: get under it',shape:P(1.06,1.75,1,1,1.45,.85,1,.6),heavy:1.6},
  {from:.11,label:'The Nias barrel · huge and heavy as they get: stay deep',shape:P(1.18,1.9,1,1,2.1,1,1,.9),cue:'barrel',heavy:2},
  {from:.385,label:'Almond wall · whatever the reef throws at you',shape:P(1.05,1.02,.82,.88,.95,.55,.7,.12),
   crumbles:{count:[0,1],width:[12,24],reform:.6},
   events:{count:[2,4],pool:{wedge:2.5,mush:2.2,doubleUp:1.5,speed:1.4,shrink:1.2,race:1,double:.8,narrow:.8,ledge:.6,long:.4}},
   pulses:{count:[0,1],width:[14,24],shape:P(1.1,1.05,.95,.97,1.3,.92,.98,.3),label:'Reef barrel · it throws again, tuck in',cue:'barrel',chance:.6}},
  {from:.72,label:'Inside bowl · last sections, anything goes',shape:P(.95,.98,.75,.84,.85,.45,.6,.1),cue:'air',airs:[.82],
   events:{count:[1,3],pool:{wedge:2,mush:1.8,speed:1.2,doubleUp:1,narrow:.8,ledge:.6,shrink:.8}},
   pulses:{count:[0,1],width:[12,20],shape:P(1.12,.98,.95,.97,1.22,.92,.96,.3),label:'Inside bowl barrel · a quick, shallow tube',cue:'barrel',chance:.5,call:'narrow'}},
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
 // (Its own rhythm carries the speed: the generic peel surges, slowing a train or racing a stall, mostly kept out.)
 'g-land':{jitter:12,surges:.15,stretches:(['Kongs','Kongs','Money Trees','Money Trees','Launching Pad','Speedies'] as const).flatMap((reef,i):PacingStretch[]=>[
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
};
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
/** One wave's layout: where each stretch runs, how strong it is, its barrels
 * and phases. `length` throughout is the break's standard ride length (m),
 * turning the metres here into shares of the ride. */
export interface PacingLayout {
 stretches:{from:number;to:number;stretch:PacingStretch;strength:number;phase:number;period:number}[];
 pulses:{centre:number;half:number;stretch:PacingStretch;shape?:PacingShape;label?:string}[];
 crumbles:{centre:number;half:number}[];
 events:{centre:number;half:number;kind:PacingEventKind}[];
 size:number;
 /** A perfect wave (BreakPacing.perfect). */
 perfect:boolean;
}
const layouts=new Map<string,PacingLayout>();
export function pacingLayout(id:BreakId,length:number,seed:number,variant:number):PacingLayout{
 const pacing=BREAK_PACING[id]!,key=`${id}|${length}|${seed}|${variant}`,hit=layouts.get(key);if(hit)return hit;
 const rng=random((seed*2654435761+variant*40503+id.length*977)>>>0),D=PACING_DEFAULTS,list=pacing.stretches;
 const live=variant!==0,jitter=(pacing.jitter??D.jitter)/length,strengthRange=pacing.strength??D.strength,[s0,s1]=pacing.size??D.size;
 // (Rolled only where the break has perfect waves: the others' waves stay as they were.)
 const perfect=live&&pacing.perfect!==undefined&&rng()<pacing.perfect;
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
    if(!clash){events.push({centre,half,kind});placed=true;}
   }
   if(placed||!live)n++;
  }
 }
 pulses.sort((a,b)=>a.centre-b.centre);crumbles.sort((a,b)=>a.centre-b.centre);events.sort((a,b)=>a.centre-b.centre);
 const layout={stretches,pulses,crumbles,events,size:live?s0+rng()*(s1-s0):1,perfect};
 if(layouts.size>256)layouts.clear();layouts.set(key,layout);return layout;
}
/** Where this wave splits (share of the ride), if its break forks (wave-fork.ts). */
export function pacingForkProgress(layout:PacingLayout,length:number){
 const s=layout.stretches.find(o=>o.stretch.fork);return s?s.from+PACING_DEFAULTS.forkLead/length:undefined;
}
/** The break's shape at a share of the ride, for one wave's layout. */
export function samplePacing(id:BreakId,length:number,layout:PacingLayout,q:number):BreakSection{
 const ease=PACING_DEFAULTS.ease/length,list=layout.stretches;
 let i=0;while(i<list.length-1&&q>=list[i].to)i++;
 const at=(k:number)=>{
  const s=list[k],t=clamp((q-s.from)/Math.max(1e-6,s.to-s.from),0,1),st=s.stretch;
  let shape=shapeOf(st.shape,st.label);if(st.grow)shape=blend(shape,shapeOf(st.grow,st.label),t);
  // Sectiony: its own shape for half a period, the alternate for the other half.
  if(st.alternate&&s.period>0){const w=smooth(-.35,.35,Math.sin((q-s.from)/s.period*Math.PI*2+s.phase));shape=blend(shape,shapeOf(st.alternate.shape,st.alternate.label),w);}
  // Strength: how far the stretch departs from a neutral wave, per wave
  // (whitewater has no barrel at any strength).
  if(!st.whitewater)for(const key of ['projection','hollow','pitch','wall','steepness'] as const)shape[key]=Math.max(0,.75+(shape[key]-.75)*s.strength);
  shape.pace=1+(shape.pace-1)*s.strength;
  if(st.wonky){
   const m=q*length,w=st.wonky;
   const n=Math.sin(m/23+s.phase)*.5+Math.sin(m/41+s.phase*1.7)*.32+Math.sin(m/67+s.phase*2.3)*.18;
   shape.height*=1+w*.6*n;shape.wall=clamp(shape.wall+w*n,0,1);shape.steepness=clamp(shape.steepness+w*.8*n,0,1);shape.pace*=1-w*.5*n;
  }
  return shape;
 };
 let s=at(i);
 // Ease into the next stretch over `ease` metres either side of the boundary.
 if(i>0&&q<list[i].from+ease)s=blend(at(i-1),s,smooth(list[i].from-ease,list[i].from+ease,q));
 if(i<list.length-1&&q>list[i].to-ease)s=blend(s,at(i+1),smooth(list[i].to-ease,list[i].to+ease,q));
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
 for(const p of layout.pulses){
  const w=1-smooth(Math.max(0,p.half-Math.max(p.half*.55,edge)),p.half,Math.abs(q-p.centre));if(w<=0)continue;
  s=blend(s,shapeOf(p.shape??p.stretch.pulses!.shape,p.label??p.stretch.pulses!.label),w);
 }
 let backdoor=0;
 for(const ev of layout.events){
  const kind=PACING_EVENTS[ev.kind] as {shape:PacingShape;label:string;door?:{length:number;shape:PacingShape;label:string}};
  // The back door: the lip coming down fast along the face into the double-up.
  if(kind.door){
   const start=ev.centre-ev.half,door=kind.door.length/length;
   const w=smooth(start-door,start-door*.4,q)*(1-smooth(start-edge*.5,start+edge*.5,q));
   if(w>0)s=blend(s,shapeOf(kind.door.shape,kind.door.label),w);
  }
  const w=1-smooth(Math.max(0,ev.half-Math.max(ev.half*.5,edge)),ev.half,Math.abs(q-ev.centre));if(w<=0)continue;
  s=blend(s,shapeOf(kind.shape,kind.label),w);
  if(kind.door)backdoor=Math.max(backdoor,w);
 }
 let rolling=0;
 for(const c of layout.crumbles){
  const w=1-smooth(Math.max(0,c.half-Math.max(c.half*.4,edge)),c.half,Math.abs(q-c.centre));if(w<=0)continue;
  rolling=Math.max(rolling,w);s=blend(s,shapeOf(PACING_DEFAULTS.crumble.shape,PACING_DEFAULTS.crumble.label),w);
 }
 s.height*=layout.size;s.pace*=BREAK_PACING[id]!.pace??1;
 const flag=(f:keyof Pick<PacingStretch,'whitewater'|'fork'|'shorebreak'>)=>{
  let w=0;for(const o of list)if(o.stretch[f])w=Math.max(w,smooth(o.from-ease,o.from+ease,q)*(o===list[list.length-1]?1:1-smooth(o.to-ease,o.to+ease,q)));return w;
 };
 const out:BreakSection=s;
 // The choice ahead, just before the split.
 const split=pacingForkProgress(layout,length);
 if(split!==undefined&&q<=split&&q>=split-WAVE_FORK.warn/length)out.label=FORK_WARNING;
 const ww=Math.max(flag('whitewater'),rolling),fork=flag('fork'),shore=flag('shorebreak');
 if(ww>0)out.whitewater=ww;if(fork>0)out.fork=fork;if(shore>0)out.shorebreak=shore;if(backdoor>0)out.backdoor=backdoor;
 // A heavy stretch's thick lip, eased in and out with the stretch.
 let heavy=1;
 for(const o of list){const h=o.stretch.heavy;if(!h)continue;heavy=Math.max(heavy,1+(h-1)*smooth(o.from-ease,o.from+ease,q)*(o===list[list.length-1]?1:1-smooth(o.to-ease,o.to+ease,q)));}
 if(heavy>1)out.heavy=heavy;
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
