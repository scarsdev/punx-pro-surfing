import {breakPacingLayout,breakPeelPosition,breakPeelTime,breakPosition,breakProgress,breakRideEnd,breakVariant,closeoutSections,coverUpSection,type BreakId,type BreakProfile} from './break-profile';
import {BREAK_PACING,SNAPPER_SUPERBANK} from './break-pacing';
import {beachPark,type ParkKind} from './beach-park';

/** Sections that break down the line, ahead of the running curl, from the seabed (user, 8 Oct 2026).
 * A wave breaks where the water gets too shallow for it. The curl peels along the line the wave's
 * breaking depth follows. A shoal down the line, shallower than the reef around it, pushes that line
 * out to sea over it. The swell, travelling in at `c` (WaveSettings.waveSpeed), reaches the
 * breaking depth there `reach / c` seconds sooner, so the shoal breaks before the curl gets there.
 * Each shoal is a ledge whose up-line edge stands out to sea, then reaches on further out down the line
 * before it ends. Its breaking line angles out faster than the swell at the edge, so the edge pitches
 * first and throws an arm back toward the curl. Along the shoal it angles out more slowly, so its barrel
 * runs on down the line faster than the curl. Where the shoal ends the line falls back, the barrel
 * pinches off and the curl takes over again.
 * - A backdoor section: the barrel runs down the shoal at about a driving rider's speed. Drive flat out
 *   down the line, pull in under the edge's lip from behind the peak (as deep as you dare: its arm thrown
 *   back lands as turbulence behind), and keep driving through.
 * - A fast section: the shoal lies nearly parallel to the incoming swell, so all of it throws almost at
 *   once, thick and hard. Link it with a floater or an air.
 * - A wedge (a beach break's: beach-park.ts): a side wave, or the backwash off a wall, stacks into the wave over a
 *   short bank. A lumpy peak pops up out of nowhere ahead of the curl, taller, steep and thick, and throws both ways.
 * - A backwash ramp (a beach park's kicker): the backwash off the wall kicks a short, sharp lump up the face ahead of
 *   the curl. Hit it and it launches you higher than any lip (`launch`).
 * - An air section (the wave pool's, wave-pool-sections.ts): a second peak stands up ahead of the curl and throws its
 *   arm back at it; where the two lips meet they clap together and the water shoots straight up (sectionClap). Hit it
 *   as they meet: the biggest air in the pool.
 * Each column of the wave breaks when the swell reaches its breaking depth: the curl's distance plus
 * the shoal's lead there (breakDistance). The shoals are the seabed's, fixed for a break (its seed)
 * and drawn into it (break-environment.ts). Each wave breaks on them or not by its size. A wave
 * without a variant (tests, tools, demo rides) breaks on none. */
export type LineSectionKind='backdoor'|'section'|'wedge'|'ramp'|'clap';
export interface Shoal {
 kind:LineSectionKind;
 /** Always there and breaking on every wave (LineSectionBreak.fixed). */
 fixed?:boolean;
 /** Wave-local x (m) of its tip (a peak) or its down-line end (a bank). */
 x:number;
 /** How far seaward (m) it pushes the breaking line at its fullest, at its down-line end. */
 reach:number;
 /** Along-line extent (m): its up-line edge, out to `lip` m seaward; its ramp on out to its reach; its fall
  * back at the down-line end. (`width`: the ramp as rolled.) */
 width:number;edge:number;lip:number;ramp:number;fall:number;
 /** Seaward face beyond its reach: metres of depth per metre out (steep: it plunges; gentle: it spills). */
 face:number;
 /** A spine's second wedge (beach-park.ts): it stacks as high as the first, so the dip between them shows. */
 twin?:boolean;
}
type Range=readonly [number,number];
export interface LineSectionKindConfig {
 /** How far out to sea its up-line edge stands (m), its ramp's length along the line (m), its seaward face
  * slope, and how fast its lead climbs along the ramp (lead per metre: its barrel runs at the curl's speed
  * over 1 - this; 1 would break all of it at once). */
 reach:Range;width:Range;face:Range;ramp:number;
 /** Its edge and its fall at the down-line end (m). */edge:number;fall:number;
 /** Its breaker over the shoal, against the wave's own: lip throw, lip thickness, hollow added. */
 throw:number;thickness:number;hollow:number;
 /** A wedge: how much taller it stacks at its peak (share of the swell's height, rolled per wave), over a mound round
  * where it peaks at least `spread` m in radius and wide enough that its crest climbs no more than `climb` m a metre;
  * its face's lumps there (wave.ts wall variance) and the steepness it adds; and the metres ahead of its breaking front
  * it pops up over (from `pop[0]`, fully up by `pop[1]`): out of nowhere. */
 lift?:Range;spread?:number;climb?:number;lumps?:number;steep?:number;pop?:Range;
 /** An air launched off it: x the launch's lift (surf-aerial.ts SECTION_AIR.lift otherwise). */
 launch?:number;
 /** An air launched off it comes down at least this many metres ahead of the curl (surf-aerial.ts, surf-air-carry.ts):
  * its flight is long enough for the curl to run on under it and be throwing its lip where it would otherwise land. */
 landAhead?:number;
 label:string;
}
export interface LineSectionBreak {
 /** Shoals along the ride, the kinds they are, and the chance each wave is big enough to break on one. */
 shoals:Range;pool:Partial<Record<LineSectionKind,number>>;fire:number;
 /** How far ahead of the curl its sections break (`lead`), and how fast a backdoor's barrel runs down its bank (`run`),
  * against the usual (1). A break whose curl runs about as fast as a rider (Beran) needs its sections close ahead
  * of it, or they have broken and closed before the rider gets there, and their barrels no faster than a rider
  * drives (the usual 2.5 times the curl is for a curl at a third of a rider's speed). */
 lead?:number;run?:number;
 /** Metres kept between its shoals (LINE_SECTIONS.gap otherwise): a break with many sections packs them closer. */
 gap?:number;
 /** Shoals always there, breaking on every wave: `at` m down the line from the break's start (its peak) to where
  * its edge pitches, how far out its edge stands (`out`, m), its ramp's length (`width`, m) and seaward face. */
 fixed?:readonly {kind:LineSectionKind;at:number;out:number;width:number;face:number}[];
 /** A ride that runs on past where it used to end (Snapper's, on down the Superbank to Kirra: break-pacing.ts
  * SNAPPER_SUPERBANK): its shoals laid over the first `share` of it as they always were, as if that were the whole
  * ride, then `shoals` more, of `pool`'s kinds, from there to `to` of it. */
 runOn?:{share:number;to:number;shoals:Range;pool:Partial<Record<LineSectionKind,number>>};
 /** A beach park (beach-park.ts): its banks shift under every wave, so its shoals are each wave's own, its park's
  * wedges, closeout sections and barrels, all of them breaking (none drawn into the seabed: none without a wave). */
 park?:boolean;
 /** Metres kept clear before this wave's closeout (LINE_SECTIONS.gap otherwise). */
 closeGap?:number;
}
export const LINE_SECTIONS={
 kinds:{
  // A ledge with a steep face: its lip plunges round and hollow off the edge, both ways, and its barrel runs
  // down the shoal at about two and a half times the curl's speed (a rider driving flat out keeps pace).
  backdoor:{reach:[20,30],width:[22,34],face:[.18,.3],ramp:.6,edge:4,fall:10,throw:1.35,thickness:1.25,hollow:.3,
   label:'Backdoor section · it peaks ahead: drive under the lip from behind the peak'},
  // A long bank lined up with the swell, a gentler face: it throws thick and hard, too fast to make as a tube.
  section:{reach:[24,32],width:[14,24],face:[.08,.14],ramp:.97,edge:5,fall:8,throw:.85,thickness:1.45,hollow:-.25,
   label:'Fast section · it throws ahead: △ float it or boost an air'},
  // A short bank the side wave stacks onto: its edge stands well out and pitches first, throwing an arm back at the
  // curl; its short ramp throws on down the line at about twice the curl's speed, then falls back into the wave.
  wedge:{reach:[16,24],width:[6,12],face:[.22,.34],ramp:.45,edge:3,fall:8,throw:1.3,thickness:1.55,hollow:.2,
   lift:[.35,.6],spread:16,climb:.1,lumps:.75,steep:.2,pop:[16,3],launch:1.25,
   label:'Wedge · the backwash stacks into it and it pops up: □ hit the peak, ✕ launch off it, △ float it or pull in'},
  // The backwash's kicker: a very short bank, its lump low and sharp (a small mound, still climbing no more than 12 cm a
  // metre), steep, popping up late; the air off it the biggest on the wave (about twice a lip air's height, a wedge's
  // half as high again, a fast section's 1.4 times).
  ramp:{reach:[14,20],width:[4,6],face:[.26,.36],ramp:.4,edge:3,fall:6,throw:1.1,thickness:1.3,hollow:.1,
   lift:[.2,.32],spread:9,climb:.12,lumps:.4,steep:.3,pop:[10,2],launch:1.4,
   label:'Backwash ramp · the backwash off the wall kicks up the face: ✕ hit it at speed and launch'},
  // The wave pool's air section (the user, Nov 7 2026, sending PerfectSwell's Riyue Bay pool: Ryji Masuda's and Rob
  // Kelly's airs there): a clean wall, then a second peak stands up ahead, taller and steep, and throws its arm back at
  // the rider while its other arm runs on down the line. The two lips meet and clap straight up in a burst of spray
  // (sectionClap); hit the clap as it goes and it throws you higher than anything else in the pool. A short, steep edge
  // (its arm comes back fast) standing out far enough that it pitches about two seconds before the lips meet.
  clap:{reach:[14,18],width:[8,10],face:[.26,.34],ramp:.45,edge:3,fall:8,throw:1.3,thickness:1.45,hollow:.1,
   lift:[.45,.55],spread:14,climb:.1,lumps:.55,steep:.25,pop:[14,3],launch:1.4,landAhead:20,
   label:'Air section · a peak stands up ahead and throws back at you: ✕ launch where the lips clap'},
 } satisfies Record<LineSectionKind,LineSectionKindConfig>,
 default:{shoals:[2,3],pool:{backdoor:1,section:1},fire:.45} as LineSectionBreak,
 breaks:{
  // (Snapper's point keeps the shoals it always had; past it, backdoors along Coolangatta's long walls, up to where Kirra
  // jacks up by the Big Groyne. Not fast sections: a floater's slide off one there ran short of the point's, or by the
  // groyne jumped the board handing over to its reentry; nor across the groyne's sudden change of pace.)
  snapper:{shoals:[2,3],pool:{backdoor:1.3,section:.8},fire:.45,
   runOn:{share:SNAPPER_SUPERBANK.point/SNAPPER_SUPERBANK.length,to:(SNAPPER_SUPERBANK.groyne-44)/SNAPPER_SUPERBANK.length,shoals:[1,2],pool:{backdoor:1}}},
  jbay:{shoals:[3,4],pool:{backdoor:.8,section:1.3},fire:.4},
  sunset:{shoals:[2,3],pool:{backdoor:1.2,section:.8},fire:.4},
  pipeline:{shoals:[1,1],pool:{backdoor:1},fire:.35},
  'g-land':{shoals:[3,5],pool:{backdoor:.8,section:1.2},fire:.3},
  'desert-point':{shoals:[3,4],pool:{backdoor:.8,section:1.2},fire:.35},
  'skeleton-bay':{shoals:[3,5],pool:{backdoor:.6,section:1.4},fire:.3},
  // Lowers is a performance wave (initial-breaks.ts): sections to float or boost an air off, no backdoor barrels.
  lowers:{shoals:[1,2],pool:{section:1},fire:.4},
  // Duranbah's banks shift under every wave (beach-park.ts): each wave's wedges, closeout sections and barrels are its
  // own, right up to its closeout. (Its coast recedes with the ride, coast-parallax.ts: its seabed couldn't hold a fixed
  // shoal anyway.)
  duranbah:{shoals:[0,0],pool:{},fire:1,park:true,closeGap:12},
  // Waimea: nothing down the line (user, Nov 5 2026: "after takeoff the surfer is met with impossible task of a huge
  // fast closeout section. Lets change it so that upon takeoff the surfer has 1-2 seconds to pull themselves under the
  // lip of a huge fast peeling barrel"). Its fixed backdoor ledge (Oct 2026: the barrel "already begun 20m ahead of
  // him") threw ~60 m of lip ahead of the curl within ~1.5 s of the pop: a slab standing apart from the curl, then one
  // wall of whitewater over him. The mega barrel is the curl's own now, peeling fast (break-pacing.ts) with the rider
  // popped just ahead of it (surf-takeoff.ts ENTRY_PEEL_DELAY). No random shoals.
  waimea:{shoals:[0,0],pool:{},fire:0},
  // Teahupoʻo's single slab: no shoals down the line.
  teahupoo:{shoals:[0,0],pool:{},fire:0},
  // Temae (user, Oct 13 2026: "more frequent backdoor barrel sections ... 3-4 per full wave"): backdoor ledges only,
  // closer together than usual (gap), and every wave breaks on all of them: four down the reef where they fit,
  // three on a seed that lays them out wider.
  temae:{shoals:[4,4],pool:{backdoor:1},fire:1,gap:34},
  // Beran's curl runs at ~12 m/s, about a rider's speed (break-pacing.ts pace 1.75): its banks stand 0.4 as far out,
  // so a backdoor section pitches just ahead of a rider racing the curl, and its barrel runs about as fast as the
  // curl and a rider, not 2.5x the curl (the user, Oct 2026: "Ive tried to backdoor barell this section and
  // everytime it forces me to wipeout"; "allow most attempts ... floater the section or strap in tight for a
  // backdoor barrel": tucked in low most make the barrel, up high they float over its top, surf-barrel.ts).
  beran:{shoals:[2,3],pool:{backdoor:1.2,section:.8},fire:.45,lead:.4,run:.02},
 } as Partial<Record<BreakId,LineSectionBreak>>,
 /** Where shoals may sit (break progress of their extent), the metres kept between them, and before the ride's end. */
 window:[.14,.88] as Range,gap:55,end:25,
 /** Each wave breaks on a shoal at this share of how far out its edge stands (its size: a bigger wave breaks
  * further out), or not at all. The shoal's angle to the swell, which sets how fast it runs, stays. */
 strength:[.75,1.15] as Range,
};
export const lineSectionConfig=(id:BreakId)=>LINE_SECTIONS.breaks[id]??LINE_SECTIONS.default;
/** A kind's config, with the options only some kinds set (a wedge's stack). */
export const lineSectionKind=(kind:LineSectionKind):LineSectionKindConfig=>LINE_SECTIONS.kinds[kind];
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
function random(seed:number){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}

/** How far seaward (m) a shoal pushes the breaking line at x: a steep up-line edge out to `lip`, a ramp on
 * out to its reach, then a fall back. */
export function shoalReachAt(sh:Shoal,x:number){
 const start=sh.x-sh.ramp;
 if(x<=start-sh.edge||x>=sh.x+sh.fall)return 0;
 if(x<start)return sh.lip*smooth(start-sh.edge,start,x);
 if(x<sh.x)return sh.lip+(sh.reach-sh.lip)*(x-start)/sh.ramp;
 return sh.reach*(1-smooth(sh.x,sh.x+sh.fall,x));
}
/** A shoal's along-line extent (m), up-line and down-line of where it breaks. */
export function shoalExtent(sh:Shoal):[number,number]{
 return [sh.x-sh.ramp-sh.edge,sh.x+sh.fall];
}
/** Whether the break can take a shoal over a stretch: a face to ride, not its authored whitewater, fork or
 * shorebreak (break-pacing.ts; the seabed is the same under every wave, so not one wave's rolled sections). */
function rideable(p:BreakProfile,x0:number,x1:number){
 const list=BREAK_PACING[p.id]?.stretches;if(!list)return true;
 const q0=breakProgress(p,x0),q1=breakProgress(p,x1),margin=30/p.length;
 return !list.some((o,i)=>(o.whitewater||o.fork||o.shorebreak)&&q1>o.from-margin&&q0<(list[i+1]?.from??1.2)+margin);
}
const shoalCache=new WeakMap<BreakProfile,{key:string;list:readonly Shoal[]}>();
/** The shoals each of a park's obstacles is: a spine two wedges, back to back, each over its own half. */
const PARK_SHOALS:Partial<Record<ParkKind,readonly LineSectionKind[]>>={wedge:['wedge'],closeout:['section'],barrel:['backdoor'],ramp:['ramp'],spine:['wedge','wedge']};
/** The break's shoals down the line, in order: its seabed, fixed for the break and its seed. `base`/`swell`: the
 * wave's peel speed (WaveSettings.speed) and its speed toward shore (m/s), which set how long a bank's ramp must
 * be to throw almost at once. A beach park's (LineSectionBreak.park) are the wave's own (`variant`: none without). */
export function breakShoals(p:BreakProfile,base:number,swell:number,variant=0):readonly Shoal[]{
 const park=lineSectionConfig(p.id).park;if(park&&!variant)return [];
 const key=`${base}|${swell}|${park?variant:0}`,hit=shoalCache.get(p);if(hit&&hit.key===key)return hit.list;
 if(park){const list=parkShoals(p,base,swell,variant);shoalCache.set(p,{key,list});return list;}
 // The curl's speed at its authored pace (the seabed is the same whatever pace a wave peels at).
 const curl=base;
 const config=lineSectionConfig(p.id),rng=random((p.seed*2246822519+p.id.length*3266489917+p.id.charCodeAt(0)*7919)>>>0);
 const kinds=(Object.keys(config.pool) as LineSectionKind[]).filter(k=>(config.pool[k]??0)>0),list:Shoal[]=[];
 const total=kinds.reduce((a,k)=>a+config.pool[k]!,0),pick=()=>{let r=rng()*total;for(const k of kinds){r-=config.pool[k]!;if(r<=0)return k;}return kinds[kinds.length-1];};
 const count=kinds.length?config.shoals[0]+Math.floor(rng()*(config.shoals[1]-config.shoals[0]+1)):0;
 // (A ride that runs on: its own shoals over the ride as it was, `runOn.share` of it.)
 const own=config.runOn?{...p,length:p.length*config.runOn.share}:p;
 const [w0,w1]=LINE_SECTIONS.window,lo=breakPosition(own,w0),hi=breakPosition(own,Math.min(w1,breakRideEnd(p)))-LINE_SECTIONS.end;
 for(const f of config.fixed??[]){
  const k=LINE_SECTIONS.kinds[f.kind],lead=config.lead??1,run=f.kind==='backdoor'?config.run??1:lead,ramp=f.width;
  list.push({kind:f.kind,fixed:true,x:breakPosition(p,p.start)+f.at+ramp,reach:f.out*lead+ramp*k.ramp*swell/curl*run,width:f.width,edge:k.edge,lip:f.out*lead,ramp,fall:k.fall,face:f.face});
 }
 for(let tries=0;list.length<count&&tries<80;tries++){
  const kind=pick(),k=LINE_SECTIONS.kinds[kind],r=(range:Range)=>range[0]+rng()*(range[1]-range[0]);
  const width=r(k.width),out=r(k.reach),face=r(k.face);
  // Its edge stands `out` m out to sea; along its ramp it reaches on out so the lead (reach x curl / swell)
  // climbs at the kind's ramp rate.
  // (A break's `lead` brings its edge in closer to the line; its `run` slows a backdoor's barrel.)
  const lead=config.lead??1,run=kind==='backdoor'?config.run??1:lead,ramp=width,reach=out*lead+ramp*k.ramp*swell/curl*run;
  const sh:Shoal={kind,x:lo+rng()*(hi-lo),reach,width,edge:k.edge,lip:out*lead,ramp,fall:k.fall,face};
  const [a,b]=shoalExtent(sh);
  if(a<lo-30||b>hi)continue;
  const gap=config.gap??LINE_SECTIONS.gap;
  if(list.some(o=>{const [c,d]=shoalExtent(o);return a<d+gap&&b>c-gap;}))continue;
  if(!rideable(p,a-40,b))continue;
  list.push(sh);
 }
 // Then the run-on's, from where the ride used to end, apart from them and one another.
 const on=config.runOn;
 if(on){const kinds=(Object.keys(on.pool) as LineSectionKind[]).filter(k=>(on.pool[k]??0)>0),total=kinds.reduce((a,k)=>a+on.pool[k]!,0);
  const pick=()=>{let r=rng()*total;for(const k of kinds){r-=on.pool[k]!;if(r<=0)return k;}return kinds[kinds.length-1];};
  const target=list.length+(kinds.length?on.shoals[0]+Math.floor(rng()*(on.shoals[1]-on.shoals[0]+1)):0);
  const lo=breakPosition(p,on.share),hi=breakPosition(p,Math.min(on.to,breakRideEnd(p)))-LINE_SECTIONS.end,gap=config.gap??LINE_SECTIONS.gap;
  for(let tries=0;list.length<target&&tries<80;tries++){
   const kind=pick(),k=LINE_SECTIONS.kinds[kind],r=(range:Range)=>range[0]+rng()*(range[1]-range[0]);
   const width=r(k.width),out=r(k.reach),face=r(k.face),lead=config.lead??1,run=kind==='backdoor'?config.run??1:lead,ramp=width;
   const sh:Shoal={kind,x:lo+rng()*(hi-lo),reach:out*lead+ramp*k.ramp*swell/curl*run,width,edge:k.edge,lip:out*lead,ramp,fall:k.fall,face};
   const [a,b]=shoalExtent(sh);
   if(a<lo||b>hi||list.some(o=>{const [c,d]=shoalExtent(o);return a<d+gap&&b>c-gap;})||!rideable(p,a-40,b))continue;
   list.push(sh);
  }}
 list.sort((a,b)=>a.x-b.x);
 shoalCache.set(p,{key,list});return list;
}
/** A beach park's banks under this wave (beach-park.ts): each wedge, closeout section and barrel a shoal of its kind
 * filling its stretch, standing out to sea and reaching as the kind does. */
function parkShoals(p:BreakProfile,base:number,swell:number,variant:number):readonly Shoal[]{
 const curl=base,rng=random((p.seed*1103515245+variant*12345+p.id.length*7)>>>0),list:Shoal[]=[];
 for(const f of beachPark(p.id,p.seed,variant,p.length)){
  const kinds=PARK_SHOALS[f.kind];if(!kinds)continue;
  const f0=breakPosition(p,f.start),part=(breakPosition(p,f.end)-f0)/kinds.length;
  kinds.forEach((kind,i)=>{
   const k=LINE_SECTIONS.kinds[kind],r=(range:Range)=>range[0]+rng()*(range[1]-range[0]),a=f0+i*part,b=a+part;
   const out=r(k.reach),face=r(k.face),ramp=Math.max(4,Math.min(k.width[1],b-a-k.edge-k.fall));
   const sh:Shoal={kind,x:a+k.edge+ramp,reach:out+ramp*k.ramp*swell/curl,width:ramp,edge:k.edge,lip:out,ramp,fall:k.fall,face,...(i?{twin:true}:{})};
   const [x0,x1]=shoalExtent(sh);if(rideable(p,x0-40,x1))list.push(sh);
  });
 }
 return list;
}
export interface LineSection {
 shoal:Shoal;kind:LineSectionKind;
 /** This wave's share of the shoal's reach (its size). */
 strength:number;
 /** A wedge's stack: how much taller (share of the swell's height) at its peak (0 for the others). */
 lift:number;
 /** Lead (m) per column: the curl is this far behind a column when it breaks, from x0 every `step` m. */
 x0:number;step:number;lead:Float32Array;
 /** Where it pitches first (m), the curl's lead there, and when (peel time, s). */
 peak:number;peakLead:number;onset:number;
}
const STEP=.5;
const sectionCache=new WeakMap<BreakProfile,{variant:number;base:number;swell:number;list:readonly LineSection[]}>();
/** This wave's sections down the line (the shoals it breaks on), in order. `base`: its peel speed
 * (WaveSettings.speed); `swell`: its speed toward shore (m/s, WaveSettings.waveSpeed / 3.6). */
export function lineSections(p:BreakProfile,base:number,swell:number):readonly LineSection[]{
 const variant=breakVariant(p);if(!variant||!(base>0)||!(swell>0))return [];
 const hit=sectionCache.get(p);if(hit&&hit.variant===variant&&hit.base===base&&hit.swell===swell)return hit.list;
 const list=rollSections(p,base,swell,variant);sectionCache.set(p,{variant,base,swell,list});return list;
}
function rollSections(p:BreakProfile,base:number,swell:number,variant:number):LineSection[]{
 const config=lineSectionConfig(p.id),out:LineSection[]=[];
 // A perfect wave (break-pacing.ts) peels clean down the whole line.
 if(!(config.fire>0||config.fixed?.length)||breakPacingLayout(p)?.perfect)return out;
 const rng=random((p.seed*48271+variant*69621+p.id.length*131)>>>0);
 const closeout=closeoutSections(p)[0],closeX=closeout?breakPosition(p,closeout.start):Infinity;
 // (Nor on a performance wave's cover-up, break-profile.ts: its own lip is the section there.)
 const cover=coverUpSection(p),coverX=cover?[breakPosition(p,cover.start)-LINE_SECTIONS.gap,breakPosition(p,cover.end)+LINE_SECTIONS.gap]:undefined;
 const shoals=breakShoals(p,base,swell,variant),closeGap=config.closeGap??LINE_SECTIONS.gap;
 for(const shoal of shoals){
  const roll=rng()<config.fire,fires=shoal.fixed||roll,strength=shoal.fixed?1:LINE_SECTIONS.strength[0]+rng()*(LINE_SECTIONS.strength[1]-LINE_SECTIONS.strength[0]);
  if(!fires)continue;
  const [a,b]=shoalExtent(shoal);if(b>closeX-closeGap||coverX&&b>coverX[0]&&a<coverX[1])continue;
  // Each column breaks when the swell reaches its breaking depth, reach / swell seconds before the
  // curl would have got there: the curl is then `lead` metres behind it.
  const n=Math.ceil((b-a)/STEP)+1,lead=new Float32Array(n);let peak=a,peakLead=0;
  for(let i=0;i<n;i++){
   const x=a+i*STEP,reach=shoalReachAt(shoal,x),early=(reach-(1-strength)*Math.min(reach,shoal.lip))/swell;
   if(early<=0)continue;
   const t=breakPeelTime(p,x,base)-early;lead[i]=Math.max(0,x-breakPeelPosition(p,t,base));
  }
  // Where it pitches first: the curl is at x - lead when x breaks, so walk up the line from the shoal's
  // fullest lead while that falls; it stops where the breaking line turns back toward the curl. A shoal whose
  // line never angles out faster than the swell (lead climbing under a metre per metre) has no peak of its
  // own: the curl just runs on through it.
  let top=0;for(let i=1;i<n;i++)if(lead[i]>lead[top])top=i;
  let i=top;while(i>0&&a+(i-1)*STEP-lead[i-1]<a+i*STEP-lead[i])i--;
  if(i===0||lead[i]<=1)continue;
  peak=a+i*STEP;peakLead=lead[i];
  // (A wedge's stack, rolled only for wedges: every other kind's roll stays as it was.)
  const lift=lineSectionKind(shoal.kind).lift,stack=lift?(lift[0]+rng()*(lift[1]-lift[0]))*Math.min(1,strength):0;
  // (A spine's second wedge as high as its first.)
  const twin=shoal.twin&&out.at(-1)?.kind===shoal.kind?out.at(-1)!.lift:undefined;
  out.push({shoal,kind:shoal.kind,strength,lift:twin??stack,x0:a,step:STEP,lead,peak,peakLead,onset:breakPeelTime(p,peak-peakLead,base)});
 }
 return out;
}
/** A section on a shoal under a wave that peels at a steady `base` m/s from `origin` (the wave pool's: wave.ts
 * peelPosition without a break, x = origin + base x peel time), breaking on it every wave at full strength, a wedge's
 * stack `lift` (share of the swell's height). Its lead per column is the swell's head start there, reach / swell
 * seconds, at the curl's speed. Undefined when it has no peak of its own (as rollSections). */
export function steadyPeelSection(shoal:Shoal,base:number,swell:number,lift=0,origin=4):LineSection|undefined{
 if(!(base>0)||!(swell>0))return undefined;
 const [a,b]=shoalExtent(shoal),n=Math.ceil((b-a)/STEP)+1,lead=new Float32Array(n);
 for(let i=0;i<n;i++)lead[i]=Math.max(0,shoalReachAt(shoal,a+i*STEP)/swell*base);
 let top=0;for(let i=1;i<n;i++)if(lead[i]>lead[top])top=i;
 let i=top;while(i>0&&a+(i-1)*STEP-lead[i-1]<a+i*STEP-lead[i])i--;
 if(i===0||lead[i]<=1)return undefined;
 const peak=a+i*STEP,peakLead=lead[i];
 return {shoal,kind:shoal.kind,strength:1,lift,x0:a,step:STEP,lead,peak,peakLead,onset:(peak-peakLead-origin)/base};
}
/** Where a section's arm thrown back toward the curl meets the curl (the two lips clap together): the column x where
 * the last of the face between them goes, and where the curl is then (wave x). The gap between them closes when the
 * curl reaches the most `x - lead` over the shoal up-line of its peak. */
export function sectionClap(sec:LineSection){
 let x=sec.x0,curl=sec.x0;
 for(let i=0;i<sec.lead.length;i++){const c=sec.x0+i*sec.step;if(c>sec.peak)break;const at=c-sec.lead[i];if(at>curl){curl=at;x=c;}}
 return {x,curl};
}
/** Lead (m) a section gives column x: how far behind it the curl is when x breaks (0 outside the shoal). */
export function sectionLeadAt(sec:LineSection,x:number){
 const f=(x-sec.x0)/sec.step,i=Math.floor(f);if(i<0||i>=sec.lead.length-1)return 0;
 return sec.lead[i]+(sec.lead[i+1]-sec.lead[i])*(f-i);
}
/** The most lead any of this wave's sections gives column x. */
export function lineLeadAt(list:readonly LineSection[],x:number){
 let lead=0;for(let i=0;i<list.length;i++){const l=sectionLeadAt(list[i],x);if(l>lead)lead=l;}return lead;
}
export interface BreakFront {
 /** Metres past the breaking front at this column (the curl's `peel - x`, plus a section's lead). */
 distance:number;
 /** Which front breaks it: the curl, or a section's arm thrown back toward the curl (`up`) or on down the line (`down`). */
 front:'curl'|'up'|'down';
 /** The front's speed along the line (m/s; negative for an arm thrown back toward the curl). */
 rate:number;
 section?:LineSection;
}
/** The front that breaks column x, for a curl at `curl` moving at `curlRate` m/s. A section's
 * front moves at curlRate / (1 - lead'): faster where the lead climbs along the line, back toward
 * the curl where it climbs faster than one metre per metre, and slower where it falls away. */
export function lineBreakFront(list:readonly LineSection[],curl:number,curlRate:number,x:number):BreakFront{
 let best:LineSection|undefined,lead=0;
 for(const sec of list){const l=sectionLeadAt(sec,x);if(l>lead){lead=l;best=sec;}}
 if(!best)return {distance:curl-x,front:'curl',rate:curlRate};
 const slope=(sectionLeadAt(best,x+.5)-sectionLeadAt(best,x-.5)),k=1-slope;
 const rate=Math.abs(k)<.05?Math.sign(k||1)*curlRate*20:curlRate/k;
 return {distance:curl-x+lead,front:k<0?'up':'down',rate,section:best};
}
/** 0-1 how much a section's breaker shapes column x, and which (over its shoal, as this wave breaks on it). */
export function lineSectionShapeAt(list:readonly LineSection[],x:number):{weight:number;section:LineSection}|undefined{
 let best:{weight:number;section:LineSection}|undefined;
 for(const sec of list){
  const reach=shoalReachAt(sec.shoal,x)/sec.shoal.reach,weight=smooth(.05,.45,reach)*Math.min(1,sec.strength);
  if(weight>0&&(!best||weight>best.weight))best={weight,section:sec};
 }
 return best;
}
/** A wedge's mound (LineSectionKindConfig.lift) round where it peaks, for a swell `height` m: how far out (m) it
 * reaches either side and how many metres taller it stands at its top. */
export function wedgeMound(sec:LineSection,height:number){
 const k=lineSectionKind(sec.kind),metres=sec.lift*height;
 return {metres,radius:Math.max(k.spread??16,metres*Math.PI/(2*(k.climb??.1)))};
}
/** A wedge's stack at column x for a swell `height` m: how many metres taller the wave stands there and its face's
 * lumps (0-1), as mounds round where each wedge peaks: no edge in the water (break-pacing.ts NATURAL). Zeros away
 * from any. */
export function wedgeStackAt(list:readonly LineSection[],x:number,height:number){
 let metres=0,lumps=0;
 for(const sec of list){
  if(!(sec.lift>0))continue;
  const m=wedgeMound(sec,height),d=Math.abs(x-sec.peak)/m.radius;if(d>=1)continue;
  const w=.5+.5*Math.cos(Math.PI*d);metres=Math.max(metres,m.metres*w);lumps=Math.max(lumps,(lineSectionKind(sec.kind).lumps??0)*w);
 }
 return {metres,lumps};
}
/** The water shader's view of up to 3 sections (water.ts lineLead): each as two vec4s, its shoal's reach in
 * metres of lead (the lead it gives per metre out to sea, from its table at the peak). Returns how many. */
export function packLineShoals(list:readonly LineSection[],out:{set(x:number,y:number,z:number,w:number):unknown}[]){
 let n=0;
 for(const sec of list){
  if(n>=3||out.length<2*n+2)break;
  const sh=sec.shoal,per=sec.peakLead/Math.max(1e-3,shoalReachAt(sh,sec.peak));
  out[2*n].set(1,sh.x,sh.reach*per,sh.width);
  out[2*n+1].set(sh.edge,sh.lip*per,Math.max(1e-3,sh.ramp),Math.max(1e-3,sh.fall));
  n++;
 }
 return n;
}
