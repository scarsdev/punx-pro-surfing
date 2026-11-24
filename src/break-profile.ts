import {crestBendFor,crestBendSlope} from './crest-bend';
import {INITIAL_BREAK_IDS,INITIAL_BREAKS,isInitialBreak,initialBreakRecord,performanceWave,sampleInitialBreak} from './initial-breaks';
import {SWELL_FRONTS,frontZ,frontsBetween,frontsBreakBase,type SwellFronts} from './swell-fronts';
import {BREAK_PACING,PACING_DEFAULTS,SHOREBREAK,SNAPPER_SUPERBANK,WAVE_CHARACTER_STEP,hasBreakPacing,pacingForkProgress,pacingLayout,samplePacing,waveCharacterHash} from './break-pacing';
import {BEACH_PARK,beachPark,isBeachPark} from './beach-park';
import {WAVE_QUALITY,forcedWaveQuality,rollWaveQuality,shapeWaveQuality,waveQuality,type QualityRoll,type WaveQuality} from './wave-quality';
/** User-authored break behaviour, not surveyed bathymetry or a fluid model.
 * Progress is down-line distance: reversing/stalling never advances a section.
 * Shapes and peel travel are deterministic functions of the same spatial profile.
 */
export const TOUR_BREAK_IDS=['cloudbreak','jbay','snapper','hts','desert-point','teahupoo'] as const;
export const BREAK_IDS=[...TOUR_BREAK_IDS,...INITIAL_BREAK_IDS] as const;
export type BreakId=typeof BREAK_IDS[number];
export interface BreakProfile {readonly id:BreakId;readonly seed:number;readonly length:number;readonly start:number}
export interface BreakSection {pace:number;height:number;wall:number;steepness:number;projection:number;hollow:number;pitch:number;box:number;label:string;
 /** 0-1: inside a fat section (less hollow, less vertical, tighter barrel). */fat?:number;
 /** 0-1: inside a racing section (the peel runs away). */race?:number;
 /** 0-1: inside a closeout section (closeoutSections: the wave shuts down). */closeout?:number;
 /** Peel surge applied here (pace multiplier, 1 = none; see peelSurges). */surge?:number;
 /** This wave's peel speed against the authored one here, from racing sections and surges (a fat section's slowdown
  * is left out: it shapes its own softer throw); 1 = as authored. */peelChange?:number;
 /** 0-1: the wave is broken here, whitewater only (break-pacing.ts). */whitewater?:number;
 /** 0-1: how far the face has broadened for that whitewater: over the crumble's long natural edge (break-pacing.ts
  * NATURAL), so the face stands up again over metres where the foam stops, not in one stride. */whitewaterFace?:number;
 /** 0-1: the wave forks here into two paths (break-pacing.ts). */fork?:number;
 /** 0-1: the shorebreak, ending on dry sand (break-pacing.ts). */shorebreak?:number;
 /** 0-1: a double-up's barrel, entered through the back door (break-pacing.ts): a barrel here is a backdoor barrel. */backdoor?:number;
 /** A heavy wave's lip here: its thickness against the usual (break-pacing.ts); 1 = as usual. */heavy?:number;
 /** How hard the reef sucks here against the break's own draw (break-pacing.ts PacingStretch.suck); 1 = as usual. */suck?:number}
export const BREAK_ORIGIN=20;
export const SECOND_REEF_HEIGHT=4.5; // User: approximately 4-5 m on the game's scale.
export const BREAK_NAMES:Record<BreakId,string>={...initialBreakRecord((_,d)=>`${d.name} · ${d.region}`),cloudbreak:'Cloudbreak · Fiji',jbay:'J-Bay · South Africa',snapper:'Snapper Rocks · Australia',hts:"HT’s · Mentawai",'desert-point':'Desert Point · Lombok',teahupoo:'Teahupoʻo · Tahiti'};
/** Metres are game pacing, not surveyed lengths. New breaks start at 0% until
 * their paddling/takeoff mechanics are authored. Standard rides include the 30% distance extension. */
export const BREAK_CONFIG:Record<BreakId,{hand:1|-1;length:number;minLength:number;maxLength:number;start:number;intent:string}>={
 ...initialBreakRecord((_,d)=>({hand:d.hand,length:d.length,minLength:d.minLength,maxLength:d.maxLength,start:0,intent:d.intent})),
 cloudbreak:{hand:1,length:468,minLength:150,maxLength:715,start:-.4,intent:'Speed turns into the main square barrel.'},
 jbay:{hand:-1,length:624,minLength:150,maxLength:715,start:-.2,intent:'Open turns, linking tubes, then fast almond walls.'},
 // (Snapper's ride runs on down the Superbank past the point to Kirra: break-pacing.ts SNAPPER_SUPERBANK.)
 snapper:{hand:-1,length:SNAPPER_SUPERBANK.length,minLength:150,maxLength:1300,start:0,intent:'Behind the rock: hold the opening tube, express yourself on the sand point, then ride the Superbank on to Kirra if you like.'},
 hts:{hand:-1,length:312,minLength:100,maxLength:715,start:0,intent:'Read the double-up, thread the barrel and leave before the inside closeout.'},
 'desert-point':{hand:1,length:702,minLength:180,maxLength:1040,start:0,intent:'Link fast tubes and four or five turn windows; save speed for the Grower at 85%.'},
 // (Teahupoʻo's ride is its real one, short and intense: the takeoff ~220 m up the reef's rim from its corner at the
 // pass (Sentinel-2, real-coast.ts reefRim), the end bowl shutting down on the shallow reef in front of the judges'
 // tower just before it. The user, Oct 29 2026: "short, intense and has a close out end section that is inescapable".)
 teahupoo:{hand:1,length:300,minLength:130,maxLength:600,start:0,intent:'Late takeoff into a heavy slab barrel that bends round through the West Bowl, super hollow. The end bowl shuts on the reef: launch the final super air over it (PERFECT catch, controlled landing), or come out of the tube driving hard to make it round, and ride the wrap on past the tower.'},
};
/** Final 14% offers one optional air exit. Shared by shape, launch cue and finish rules. */
export const TEAHUPOO_FINISH={start:.86,apex:.93,radius:10} as const;
/** Teahupoʻo's end bowl: on every wave it shuts down on the shallow reef in front of the judges' tower (reef-judging-
 * towers.ts), the whole end section racing shut to the reef's corner (`end`, break progress). It catches a rider
 * cruising or deep in it; one driving hard ahead of it makes it round (the user, Oct 29 2026: "the surfer should be able
 * to make it through that last super bendy last 10% of the wave if hes skilled enough"), and rides on past the tower
 * into the wrap (TEAHUPOO_PASS.rideOut). Shut `after` m past the final air's apex, easing in over `ease` m (so the air's
 * ramp keeps its shape), and by `latest` of the ride at most. It races shut at `pace` times the wave's own, its curl
 * running round the West Bowl's bend (crest-bend.ts) at its own speed as the board does (sampleBreak). Up to the bowl
 * the curl keeps the wave's clock through the bend, so the bowl has shut past where the final super air lands, as
 * with no bend (slowed round the bend there too, it crawled through the air's ramp and the air came down on its lip). */
export const TEAHUPOO_END_BOWL={after:12,ease:8,latest:.995,end:1.1,pace:3.4} as const;
/** Where Teahupoʻo's end bowl is shut (break progress) on a ride this long (m). */
/** Teahupoʻo past the reef's corner: Havae pass, 25-35 m deep, is too deep to break in. The swell runs on into it
 * full, wrapping toward land (wave.ts CREST_BEND), but once the curl has gone by, the broken water there backs off to
 * `floor` of the swell's height over `fade` m (as small as the end of the ride used to leave it), from `from` to `to`
 * of the ride. The ride's sections reach `max` of it (the other breaks stop at 1.1, where they fade away); a rider who
 * has made the end bowl rides it to `rideOut` (breakFinishProgress); one carried on through it in its tube is let go
 * once its lip throws under `letGo` of its throw at the ride's end (teahupooPassLetsGo). Its curl slows into it to `slow`
 * of its pace, letting him out ahead of it to pull off over its back (pull-off.ts; the user, Oct 31 2026: "make the
 * barrel slow right down and give the user a pull off option"). */
export const TEAHUPOO_PASS={from:1.08,to:1.14,floor:.35,fade:25,max:1.6,reopen:40,runOut:[110,175] as const,runOutFloor:.04,rideOut:150,letGo:.5,slow:.4} as const;
/** Teahupoʻo's wrap runs out into the channel: from `runOut[0]` to `runOut[1]` m past the ride's end it fades to
 * `runOutFloor` of its size, and a ride that has made the bowl finishes `rideOut` m past the end, the wave about gone
 * under it (breakFinishProgress). It ran on hundreds of metres, and the ride stopped at a mark with a full wave still
 * wrapping on ahead (the user, Oct 29 2026: "the waves over when it looks like theres still another 50m to go"; "lets
 * the wave extend another 50m past the tower its fun": the ride ran to 100 m past the end). */
export const teahupooRunOut=(p:BreakProfile,x:number)=>{
 if(p.id!=='teahupoo')return 1;const end=breakPosition(p,1),r=TEAHUPOO_PASS.runOut;
 return 1-(1-TEAHUPOO_PASS.runOutFloor)*smooth(end+r[0],end+r[1],x);
};
/** Teahupoʻo's end bowl lets the rider in its tube out of its end (the user, Oct 30 2026: "at the end the surfer is still
 * in the barrel and it narrows which is fine but let the poor man exit so he feels special"). Once it shuts at the curl
 * (`lead` m short of the bowl) there is no new tube to get into, but the one he's in carries him on through it, under his
 * own control, never swallowing him (closeoutFinish): he drives out ahead of it and rides round the wrap, or rides it on
 * to the pass, where the wave backs off (waveBackingOff) and the tube, once it can no longer hold him, spits him out
 * clean, his exit judged at least `exit` (surf-barrel.ts). Then the wave is over for him, on in onto the dry reef
 * (teahupoo-dry-reef.ts). It used to spit him out as the bowl started shutting, wherever it found him, deep in a tube
 * still barrelling on, and end his wave there and then (the user, Oct 31 2026: "i was deep in the barrel and the then
 * the game just ended my wave and pushed surfer out into the flats"). */
export const TEAHUPOO_SPIT={exit:.6,lead:2} as const;
/** Teahupoʻo's end bowl is shutting at the curl, peelX: no new tube (TEAHUPOO_SPIT). */
export const teahupooSpat=(p:BreakProfile,peelX:number)=>p.id==='teahupoo'&&peelX>=closeoutStartX(p)-TEAHUPOO_SPIT.lead;
/** Where a ride finishes (break progress) if nothing has ended it first: the ride's end, and at Teahupoʻo out round the
 * wrap past the tower, `rideOut` (the user, Oct 29 2026: "let the surfer keep going past the tower as it looks so cool").
 * Never with him in the tube: the wave ends that (WAVE_END, ride-finish.ts eligibleForFinish). */
export const breakFinishProgress=(p:BreakProfile)=>p.id==='teahupoo'?1+TEAHUPOO_PASS.rideOut/p.length:1;
/** Every break but Teahupoʻo past the ride's end (break progress 1 to `to`): the wave runs out of reef and backs off, as
 * Teahupoʻo's does into its pass, shrinking and its lip no longer throwing (`backedOff`: the pass's shape). A rider in its
 * tube rides on under his own control till it can no longer hold him and lets him out clean (surf-barrel.ts), and only
 * then is his ride over. It used to end at the ride's end with him still in a full tube, carried out of it stood up
 * (the user, Oct 31 2026: "i dont like anytime a surfer is inside a huge barrel and the games forces the user to stand
 * stiff like a robot and exit a still barrelling wave ... Lets make it end when the wave ends which feels more
 * natural"). */
export const WAVE_END={to:1.1,backedOff:{wall:.28,steepness:.36,projection:.22,hollow:0,pitch:.04,box:0},label:'Backing off · the wave runs out of reef'} as const;
/** Whether column x lies past the ride's end, where the wave is backing off (WAVE_END): at Teahupoʻo past its end bowl,
 * in the pass (TEAHUPOO_PASS, TEAHUPOO_SPIT). */
export const waveBackingOff=(p:BreakProfile,x:number)=>breakProgress(p,x)>=(p.id==='teahupoo'?TEAHUPOO_PASS.from:1);
/** Whether Teahupoʻo's tube, carried on through its end bowl into the pass (TEAHUPOO_SPIT), can hold him no longer: the
 * wave keeps its size there, its lip not coming down to him but throwing less and less as it breaks no further, and
 * under `letGo` (TEAHUPOO_PASS) of its throw at the ride's end it lets him go. (Every other break's shrinks onto him as
 * it backs off: WAVE_END.) */
export const teahupooPassLetsGo=(p:BreakProfile,x:number)=>p.id==='teahupoo'&&waveBackingOff(p,x)&&sampleBreak(p,breakProgress(p,x)).hollow<TEAHUPOO_PASS.letGo*sampleBreak(p,1).hollow;
/** Teahupoʻo's crest down its end, one smooth curve (the user, Oct 29 2026: "make it one smooth curve not three
 * consecutive bends"): the end bowl's `bowl` height rises into it from the second barrel's from `rise[0]` to `rise[1]` m
 * short of the ride's end, then falls away into the pass to `far` from `fall[0]` to `fall[1]` of the ride. The final air's
 * ramp, the bowl closing out (CLOSEOUTS.height) and the pass each set their own height before, a dip, a step up and a
 * drop in turn. The bowl builds 40 m up the point from where it shuts, as its bend does (wave.ts CREST_BEND: the user,
 * "the bowl section bending is the fun part of the wave ... shift it all back 40m up the point so that the user gets to
 * enjoy the bending teahupoo barrel"). */
export const TEAHUPOO_END_HEIGHT={second:1.3,bowl:1.456,far:.7,rise:[72,40] as const,fall:[1.02,1.6] as const} as const;
/** Its height at q on a ride `length` m long, from the sections' own (`base`) up the line of the second barrel. */
export function teahupooEndHeight(q:number,length:number,base:number=TEAHUPOO_END_HEIGHT.second){
 const e=TEAHUPOO_END_HEIGHT;
 return (base+(e.bowl-e.second)*smooth(1-e.rise[0]/length,1-e.rise[1]/length,q))*(1-(1-e.far/e.bowl)*smooth(e.fall[0],e.fall[1],q));
}
/** 0-1: how far column x lies in Teahupoʻo's pass (TEAHUPOO_PASS). */
export const teahupooPass=(p:BreakProfile,x:number)=>p.id==='teahupoo'?smooth(TEAHUPOO_PASS.from,TEAHUPOO_PASS.to,breakProgress(p,x)):0;
export const teahupooEndBowlStart=(length:number)=>Math.min(TEAHUPOO_END_BOWL.latest,TEAHUPOO_FINISH.apex+TEAHUPOO_END_BOWL.after/length);
export const isBreakId=(id:unknown):id is BreakId=>typeof id==='string'&&(BREAK_IDS as readonly string[]).includes(id);
export const hasBreakScenery=(id:BreakId|undefined)=>isBreakId(id);
export const hasBreakFinale=(id:BreakId|undefined)=>isBreakId(id);
export const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
function random(seed:number){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
export function createBreakProfile(id:BreakId,seed=1,length=BREAK_CONFIG[id].length,start=0):BreakProfile{
 const c=BREAK_CONFIG[id];
 return Object.freeze({id,seed:(Number.isFinite(seed)?seed:1)>>>0,length:clamp(Number.isFinite(length)?length:c.length,c.minLength,c.maxLength),start:clamp(Number.isFinite(start)?start:0,c.start,0)});
}
/** Breaks that peel both ways from one peak (the surfer picks a shoulder). */
export const isAFrameBreak=(id:BreakId)=>isInitialBreak(id)&&!!INITIAL_BREAKS[id].aFrame;
export const breakProgress=(p:BreakProfile,x:number)=>(x-BREAK_ORIGIN)/p.length;
export const breakPosition=(p:BreakProfile,progress:number)=>BREAK_ORIGIN+progress*p.length;
/** Points whose wave ends up the line behind the takeoff: metres behind BREAK_ORIGIN where it has given
 * way to the sea. Past Snapper's rocks lies Point Danger, and the beaches on its far side. */
export const POINT_END:Partial<Record<BreakId,number>>={snapper:40};
// (Not Angourie: past its tip the set wraps round Backpoint into the Back Beach, CREST_REFRACTION.)
/** 1 along the break, easing to 0 over the 60 m up to the end of its point (POINT_END): the wave there,
 * its foam and whitewater give way to the sea. */
export function upThePoint(id:BreakId|undefined,x:number){
 const end=id===undefined?undefined:POINT_END[id];if(end===undefined)return 1;
 const t=clamp((x-(BREAK_ORIGIN-end-60))/60,0,1);return t*t*(3-2*t);
}
const shape=(pace:number,height:number,wall:number,steepness:number,projection:number,hollow:number,pitch:number,box:number,label:string):BreakSection=>({pace,height,wall,steepness,projection,hollow,pitch,box,label});
interface Recipe {takeoffTube:boolean;singleTube:boolean;barrelEnd:number;pace:number;height:number;phase:number}
const recipes=new WeakMap<BreakProfile,{variant:number;recipe:Recipe}>();
/** The break's recipe. Breaks with authored pacing (break-pacing.ts) roll
 * their own for each wave of a session (its variant): no two waves are the
 * same (user). The others keep the session's. */
export function breakRecipe(p:BreakProfile){
 const variant=hasBreakPacing(p.id)?variants.get(p)??0:0,hit=recipes.get(p);if(hit&&hit.variant===variant)return hit.recipe;
 const rng=random(variant?(p.seed*2246822519+variant*3266489917)>>>0:p.seed);
 const r:Recipe={takeoffTube:rng()<.25,singleTube:rng()<.32,barrelEnd:.75+rng()*.15,pace:.93+rng()*.14,height:variant?.88+rng()*.26:.95+rng()*.1,phase:rng()*Math.PI*2};
 recipes.set(p,{variant,recipe:r});return r;
}
/** This wave's layout for a break with authored pacing (break-pacing.ts). Its
 * metres are the break's standard ones: a longer custom ride stretches every
 * section with it, as all the authored sections do. */
export const breakPacingLayout=(p:BreakProfile)=>hasBreakPacing(p.id)?pacingLayout(p.id,BREAK_CONFIG[p.id].length,p.seed,variants.get(p)??0):undefined;
/** Wave-space x where this wave splits into two paths (wave-fork.ts), if its break forks. */
export function breakForkX(p:BreakProfile){
 const layout=breakPacingLayout(p),q=layout?pacingForkProgress(layout,BREAK_CONFIG[p.id].length):undefined;
 return q===undefined?undefined:breakPosition(p,q);
}
function blend(a:BreakSection,b:BreakSection,t:number){
 const s={...a};for(const k of ['pace','height','wall','steepness','projection','hollow','pitch','box'] as const)s[k]=mix(a[k],b[k],t);return s;
}
const pulse=(q:number,center:number,width:number)=>1-smooth(width*.35,width,Math.abs(q-center));
interface SectionLayout {snapperTubes:number[];htsDoubleUp:number;desertTurns:number[]}
const sectionLayouts=new WeakMap<BreakProfile,{variant:number;layout:SectionLayout}>();

/** Per-wave sections: real waves are not perfect the whole way. Each wave of a
 * session (its variant) rolls its own racing and fat sections on top of the
 * break's authored ones, then returns to the break's normal shape between them.
 * Without a variant (tests, tools) the break is exactly as authored. A beach break's park (beach-park.ts: Duranbah)
 * rolls its own in their place: deep gutters where the wave backs off slow and fat, and fast hollow banks. */
export type WaveMoodKind='race'|'fat'|'gutter'|'hollow';
export interface WaveMood {kind:WaveMoodKind;start:number;end:number}
/** Tuning shared by every break until location-specific tables replace it. */
export const WAVE_MOODS={
 /** Chance a wave has none (perfect the whole way), and the most per wave. */
 perfectChance:.2,maxPerWave:3,
 /** Section length (m) and the clean gap kept between sections (m). */
 length:[40,55] as const,gap:30,
 /** Ride window (break progress) the sections may fall in. */
 window:[.12,.9] as const,
 /** Share of racing sections (the rest are fat). */
 raceShare:.5,
 /** Racing: peel pace x (1+race); fat: shape scales (see wave.ts localSection). */
 race:.5,fatPace:.15,
};
const variants=new WeakMap<BreakProfile,number>(),moodCache=new WeakMap<BreakProfile,{variant:number;moods:WaveMood[]}>();
/** Choose this wave's sections (call when a new wave starts; 0 = authored only). */
export function setBreakVariant(p:BreakProfile,variant:number):void{
 if((variants.get(p)??0)===variant)return;variants.set(p,variant);travel.delete(p);
}
const landEnds=new WeakMap<BreakProfile,number>(),shapeVersions=new WeakMap<BreakProfile,number>();
/** Where the ride's breaking line first runs onto the shown coast's dry sand
 * (break progress; set by the environment once the real coast is in): a
 * shorebreak dumps just before it, rather than breaking on across the sand
 * (the player at Waimea, Oct 2026). Undefined: its own end. */
export function setBreakLandEnd(p:BreakProfile,q:number|undefined){
 const next=q!==undefined&&Number.isFinite(q)&&q<1?q:undefined;
 if(landEnds.get(p)===next)return;
 if(next===undefined)landEnds.delete(p);else landEnds.set(p,next);
 travel.delete(p);shapeVersions.set(p,(shapeVersions.get(p)??0)+1);
}
/** Where the ride's breaking line runs onto the sand (break progress), or its own end. */
export const breakRideEnd=(p:BreakProfile)=>landEnds.get(p)??1;
/** Bumped when the break's shape changes outside its variant (the land end), for caches of its sections. */
export const breakShapeVersion=(p:BreakProfile)=>shapeVersions.get(p)??0;
const shorelines=new WeakMap<BreakProfile,BreakShoreline>();
/** Where the shown coast's dry sand begins along the ride: wave-local z of the
 * sand at x0, x0+step... (Infinity where there is none). Set by the environment
 * once the real coast is in; the wave dies as it reaches it (wave.ts LANDFALL). */
export interface BreakShoreline {x0:number;step:number;z:Float32Array;
 /** The swell's fronts over this coast's seabed, where its break has them (CREST_REFRACTION fronts; swell-fronts.ts). */
 fronts?:SwellFronts;
 /** The ride's wave speed over its peel's base speed, with the fronts: its peel then follows them (PEEL_ON_FRONTS). */
 peelRatio?:number}
export function setBreakShoreline(p:BreakProfile,line:BreakShoreline|undefined){
 if(shorelines.get(p)===line)return;
 if(line)shorelines.set(p,line);else shorelines.delete(p);
 travel.delete(p);shapeVersions.set(p,(shapeVersions.get(p)??0)+1);
}
/** Refraction round a point (user, Oct 2026, Angourie: "the swells need to refract as angourie is known as 'the
 * anga bowl' as the wave refracts so much around the point"; their drone shots: the lines wrap round both sides of
 * the headland and square up to the beach). The wave's crest is otherwise straight: here it bends toward the shore
 * down the line, a fixed shoreward offset (m) growing with the square of the distance from the takeoff, so the set
 * wraps into the bay and the wall ahead of the rider bowls. `bend` (deg): the crest's angle to the line by the end
 * of the ride; past it the crest runs on straight. `wrap`: the crest up the line of the takeoff wraps the other way,
 * round the back of the point, from `from` m up the line (the takeoff stays where it is), eased in over `length` m:
 * reaching `bend` deg, or with `shore`, following a beach the swell wraps into, as refraction lays the lines along it
 * (`line`: its waterline in wave x, z, from its point end up the line; held `peel` deg off it, lagging down the beach,
 * so they reach the point end first). With `swell`, out there it is an unbroken swell line (breakDistance reads it as
 * far ahead of the curl), breaking only on the beach it wraps into. `arc` (deg, + toward the shore): the crest's angle to
 * the line at the takeoff and at the end of the ride instead, turning evenly between (its slope changes at a steady rate,
 * one smooth curve); `bend` then only places the coast (ride-geography.ts fitRideGeography reads the line as bent by it). Physics, the sheet, the sets and the spray all sample the wave through wave.ts (sampleTravellingWaveAt), which
 * adds it; the pocket's path (ride-geography.ts pocketZ) too. */
export const CREST_REFRACTION:Partial<Record<BreakId,{bend:number;hug?:readonly number[];arc?:{from:number;to:number};fronts?:{period:number};wrap?:{bend?:number;length:number;from:number;swell?:boolean;shore?:{line:[number,number][];peel:number}}}>>={
 // Angourie (user, Oct 2026: "refraction pull needs to be stronger and especially much more refracted to the south
 // wrapping around the southern headland called Backpoint"): 45 deg by the end of the ride, and up the line past the
 // Ledge the set wraps round Backpoint into the Back Beach as unbroken swell lines laid along its sand (the user,
 // Oct 23: "it should match up and link the same swell lines that we now see running along back beach"; "refract the
 // swell lines more on the back beach side to match the beach angle like waves do IRL"). The beach curves from 45 deg
 // off the crest at the takeoff by Backpoint to 13 deg 1.3 km down, so no straight line fits it: the lines follow its
 // waterline (measured in the scene, from the corner behind the point), 8 deg off it as its surf zone's rows came in
 // (real-coast.ts surfZone peel, since taken out): a left point, peeling from Backpoint.
 // No drawn bend at all now (the user, Oct 25 2026: "you still have a prebuiltin mega refraction added to the swell line
 // to the north of the takeoff area at angourie which is fake. Swell liens must all come from ONE direction (in our case
 // the SE) and THEN they refract as they bend around the headlands"; "make sure you are using natures curves as per the
 // references i gave you on the maths behind refractionary curves"; they chose the fully physical wrap, in place of the
 // even `arc` and the hand-laid `hug` before it): `fronts`, a `period` s groundswell (16 s, as their diagram) advanced
 // from the SE over the scene's own seabed at linear wave theory's speed (swell-fronts.ts), so its lines run straight out
 // to sea and wrap round the point into Back Beach and Point Beach where the bottom slows them (deep past 80 m from the
 // headland, shoaling in to it, SWELL_FRONTS.floor). The curl's line hugs the rock ~20-25 m off, cuts the corner ~60 m
 // off, and runs 17-28 m off Point Beach's sand to the closeout (FINAL_CLOSEOUT, still the last 40 m). `wrap` stays only for its unbroken swell up the line (wrapSwellDistance); with
 // fronts its offsets are not drawn.
 angourie:{bend:0,fronts:{period:16},
 wrap:{length:90,from:20,swell:true,shore:{peel:8,line:[[5,419],[-40,466],[-85,512],[-132,555],[-182,590],
  [-234,620],[-287,649],[-341,675],[-396,700],[-449,728],[-504,752],[-560,773],[-619,788],[-677,805],[-737,818],[-796,833],
  [-856,847],[-915,862],[-974,875],[-1036,885],[-1098,893],[-1158,906],[-1217,919],[-1276,934],[-1336,948]]}}}};
const bent=(k:number,d:number,L:number)=>d<=0?0:d<L?k*d*d/(2*L):k*(d-L/2);
// (An even turn of the crest from `from` to `to` deg over L m, d m down the line: its slope changing at a steady rate.)
const arcZ=(a:{from:number;to:number},d:number,L:number)=>{const s0=Math.tan(a.from*Math.PI/180),s1=Math.tan(a.to*Math.PI/180);
 return d<=0?0:d<L?s0*d+(s1-s0)*d*d/(2*L):(s0+s1)*L/2+s1*(d-L);};
// (A shore wrap's line resampled every 10 m down from its first point, the peel's lag taken off: it's read per vertex.)
type ShoreWrap={line:[number,number][];peel:number};
const shoreWraps=new WeakMap<ShoreWrap,{x0:number;z:Float64Array}>();
function shoreWrapZ(w:ShoreWrap,x:number){
 let t=shoreWraps.get(w);
 if(!t){const L=w.line,lag=Math.tan(w.peel*Math.PI/180),n=Math.floor((L[0][0]-L[L.length-1][0])/10)+1,z=new Float64Array(n);
  let i=0,a=0;for(let k=0;k<n;k++){const xx=L[0][0]-k*10;
   while(i<L.length-2&&xx<L[i+1][0]){a+=Math.hypot(L[i+1][0]-L[i][0],L[i+1][1]-L[i][1]);i++;}
   const f=(xx-L[i][0])/(L[i+1][0]-L[i][0]),zz=L[i][1]+(L[i+1][1]-L[i][1])*f;
   z[k]=zz-lag*(a+f*Math.hypot(L[i+1][0]-L[i][0],L[i+1][1]-L[i][1]));}
  t={x0:L[0][0],z};shoreWraps.set(w,t);}
 // (Straight on past either end.)
 const f=(t.x0-x)/10,i=clamp(Math.floor(f),0,t.z.length-2);return t.z[i]+(t.z[i+1]-t.z[i])*(f-i);
}
// (A shore hug's offset d m down the line: every 10 m, held past its end.)
const hugZ=(h:readonly number[],d:number)=>{const f=d/10,i=Math.floor(f);return i>=h.length-1?h[h.length-1]:h[i]+(h[i+1]-h[i])*(f-i);};
/** The part of a break's crest offset at x that is its shore hug (CREST_REFRACTION hug, or an arc's difference from
 * `bend`): the ride's geography fit leaves it out, so the coast and the reef stay where the line without it put them and
 * the line bends inside them. */
export function crestHug(p:BreakProfile|undefined,x:number){
 const r=p?CREST_REFRACTION[p.id]:undefined,d=x-BREAK_ORIGIN;if(!r||d<=0)return 0;
 if(r.arc){const L=Math.max(1,p!.length);return arcZ(r.arc,d,L)-bent(Math.tan(r.bend*Math.PI/180),d,L);}
 return r.hug?hugZ(r.hug,d):0;
}
export function crestRefraction(p:BreakProfile|undefined,x:number){
 const r=p?CREST_REFRACTION[p.id]:undefined;if(!r||r.fronts)return 0;
 const d=x-BREAK_ORIGIN,w=r.wrap;
 if(d>=0)return r.arc?arcZ(r.arc,d,Math.max(1,p!.length)):bent(Math.tan(r.bend*Math.PI/180),d,Math.max(1,p!.length))+(r.hug?hugZ(r.hug,d):0);
 if(!w)return 0;
 if(!w.shore)return bent(Math.tan((w.bend??0)*Math.PI/180),-d-w.from,w.length);
 const j=BREAK_ORIGIN-w.from;if(x>=j)return 0;
 const t=clamp((j-x)/w.length,0,1);return t*t*(3-2*t)*(shoreWrapZ(w.shore,x)-shoreWrapZ(w.shore,j));
}
/** The crest bends as it comes in (the user, Oct 25 2026: "we have background swell lines and foreground swells
 * contradicting angles. Swellines refract via natural curves", with a photo of swell lines wrapping two islands: straight
 * offshore, bending more and more as they near the land; then a diagram of swell over an undersea ridge, each line in
 * from the sea a little more bent than the last). A swell `travel` m from the break (waveLifecycle's travel, negative out
 * to sea) carries this share of its break's crest refraction: none `from` m out, all of it by `to`, as it stands up to
 * break, eased evenly in between, so the set's lines out the back bend by steps toward the ridden wave's (a set's
 * spacing apart: ~85%, ~50%, then the straight open sea). The ridden wave is past `to` all ride: its line and its
 * clearance off the rock (`hug`) are as they were. */
export const REFRACTION_GROWTH={from:-400,to:-30};
export function refractionGrowth(travel:number){return smooth(REFRACTION_GROWTH.from,REFRACTION_GROWTH.to,travel);}
/** A crest line that would be at `z` (wave-local) at x, bent by the swell's fronts over the seabed where its break has
 * them (CREST_REFRACTION fronts: setBreakShoreline carries them in); `z` itself where none are known (no coast shown). */
export function frontCrest(p:BreakProfile|undefined,x:number,z:number){
 const f=p?shorelines.get(p)?.fronts:undefined;return f?frontZ(f,x,z):z;
}
/** The crest line at x for a wave whose straight line has come `base` m (wave-local z; `travel`: waveLifecycle's): bent
 * round its point (crestRefraction, grown in as it comes, refractionGrowth), then by the seabed (frontCrest). */
export function crestAt(p:BreakProfile|undefined,x:number,base:number,travel:number){
 return frontCrest(p,x,base+crestRefraction(p,x)*refractionGrowth(travel));
}
/** How far the seabed's fronts move a crest line still at sea seaward (<= 0) and shoreward (>= 0), anywhere or between
 * x0 and x1: for bounding boxes. */
export function frontsRange(p:BreakProfile|undefined,x0?:number,x1?:number):[number,number]{
 const f=p?shorelines.get(p)?.fronts:undefined;if(!f)return [0,0];
 return x0===undefined||x1===undefined?[f.least,f.most]:frontsBetween(f,x0,x1);
}
/** Metres a column is past the breaking front (breakDistance's `d`), where a point's wrap is an unbroken swell line
 * (CREST_REFRACTION wrap.swell): from 30 m past the wrap's start it reads as far ahead of the curl (an unbroken swell),
 * eased in over 50 m. */
export function wrapSwellDistance(p:BreakProfile|undefined,x:number,d:number){
 const w=p?CREST_REFRACTION[p.id]?.wrap:undefined;if(!w?.swell)return d;
 const c=BREAK_ORIGIN-w.from-30;if(x>=c)return d;
 const t=clamp((c-x)/50,0,1),k=t*t*(3-2*t);return d+(-(c-x)-80-d)*k;
}
/** The most a break's crest is bent anywhere along its ride and a little past it either way (m): for bounding boxes. */
export const crestRefractionReach=(p:BreakProfile|undefined)=>p?Math.max(crestRefraction(p,BREAK_ORIGIN+p.length+200),...[500,1000,1500].map(u=>crestRefraction(p,BREAK_ORIGIN-u))):0;
const seawardReach=new WeakMap<BreakProfile,number>();
/** The furthest a break's crest is bent seaward along its ride and 200 m past it (m, >= 0: a shore hug): for bounding boxes. */
export function crestRefractionSeaward(p:BreakProfile|undefined){
 if(!p)return 0;let v=seawardReach.get(p);
 if(v===undefined){v=0;for(let d=0;d<=p.length+200;d+=10)v=Math.max(v,-crestRefraction(p,BREAK_ORIGIN+d));seawardReach.set(p,v);}
 return v;
}
/** Breaks whose shore stops the wave dead, its lip and spray too (a point's rock edge; the user at Angourie, Oct 2026:
 * "waves shouldnt get past the rock edges of the headland ... theyre breaking through the headland which is
 * impossible irl"): any part of the wave within this many metres of the shore at its x (setBreakShoreline) flattens
 * into it. A column's own landfall goes by its crest, and a jacking lip threw on over the rock first. */
export const HARD_SHORE:Partial<Record<BreakId,number>>={angourie:8};
/** 0-1 how far a point of the wave at (x, z) has flattened into a hard shore (HARD_SHORE). */
export function hardShoreClip(p:BreakProfile|undefined,x:number,z:number){
 const m=p?HARD_SHORE[p.id]:undefined;if(m===undefined)return 0;
 const shore=breakShoreZ(p!,x);return shore===Infinity?0:smooth(shore-m,shore-1,z);
}
/** The wave-local z where dry sand begins at x (Infinity where there is none). */
export function breakShoreZ(p:BreakProfile,x:number){
 const l=shorelines.get(p);if(!l)return Infinity;
 const f=(x-l.x0)/l.step,i=Math.floor(f);if(!(i>=0&&i<l.z.length-1))return Infinity;
 const a=l.z[i],b=l.z[i+1];return Number.isFinite(a)&&Number.isFinite(b)?a+(b-a)*(f-i):Infinity;
}
/** The wave a ride gets (user: a fresh wave every takeoff): none for test
 * rides; in an async heat the shared wave N, so every player surfs the same
 * one; otherwise a random one (the random source is swappable for tests),
 * never the same character as the takeoff before it where a break has them
 * (break-pacing.ts characters: Duranbah): its waveCharacterHash at least
 * WAVE_CHARACTER_STEP round from the last one's. (Heat waves N and N+1 are
 * that far apart already.) */
let lastRandomWave=0;
export function rideWaveVariant(o:{test?:boolean;shared?:boolean;waveIndex?:number;seed?:number},random:()=>number=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296){
 if(o.test)return 0;
 if(o.shared)return (o.waveIndex??0)+1+((o.seed??0)%997)*1000;
 const roll=()=>1+Math.floor(random()*0x7ffffffe),apart=(v:number)=>{const d=Math.abs(waveCharacterHash(v)-waveCharacterHash(lastRandomWave));return Math.min(d,1-d)>=WAVE_CHARACTER_STEP;};
 // Its quality (wave-quality.ts): never two poor waves in a row from random takeoffs; `?wavequality=` forces one.
 const forced=forcedWaveQuality(),fits=(v:number)=>forced?waveQuality(v)===forced:waveQuality(v)==='clean'||waveQuality(lastRandomWave)==='clean';
 let v=roll();for(let tries=0;!((!lastRandomWave||apart(v))&&fits(v))&&tries<(forced?4000:24);tries++)v=roll();
 lastRandomWave=v;return v;
}
/** This wave's quality (wave-quality.ts) where the break takes it: a performance wave (Lowers) has no barrel to lose; a
 * break whose every wave already ends shutting down (Teahupoʻo's end bowl, a shorebreak's dump), forks (Pipeline), or
 * rolls its own closeouts (CLOSEOUTS.breaks: Beran's "only on 2-3% of all waves", the user) isn't close-outish, nor one
 * the user wants none at (WAVE_QUALITY.closeout.never). */
export function breakWaveQuality(p:BreakProfile):WaveQuality{
 const q=waveQuality(variants.get(p)??0);
 if(q==='noBarrel'&&performanceWave(p.id))return 'clean';
 const own=BREAK_PACING[p.id]?.stretches;
 if(q==='closeout'&&(p.id==='teahupoo'||own?.at(-1)?.shorebreak||own?.some(o=>o.fork)||CLOSEOUTS.breaks.includes(p.id)||WAVE_QUALITY.closeout.never.includes(p.id)))return 'clean';
 return q;
}
const qualityRolls=new WeakMap<BreakProfile,{variant:number;roll:QualityRoll}>();
/** This wave's quality and its rolled particulars (wave-quality.ts rollWaveQuality). */
export function waveQualityRoll(p:BreakProfile):QualityRoll{
 const variant=variants.get(p)??0,hit=qualityRolls.get(p);if(hit&&hit.variant===variant)return hit.roll;
 const roll=rollWaveQuality(breakWaveQuality(p),p.id,p.seed,variant,BREAK_CONFIG[p.id].length);
 qualityRolls.set(p,{variant,roll});return roll;
}
/** The performance-wave settings this wave surfs by (initial-breaks.ts performance): a performance break's own (Lowers),
 * or, on a wave that won't barrel (wave-quality.ts), the open wall's. */
export const wavePerformance=(p:BreakProfile|undefined)=>p?performanceWave(p.id)??(breakWaveQuality(p)==='noBarrel'?WAVE_QUALITY.noBarrel.performance:undefined):undefined;
export const breakVariant=(p:BreakProfile)=>(variants.get(p)??0)+(moodOverride?1e6*overrideVersion:0);
let moodOverride:WaveMood[]|undefined;
/** Testing / review: force the sections on every wave (e.g. from ?sections=race:.2-.27). */
export function setWaveMoodOverride(moods:WaveMood[]|undefined){moodOverride=moods;overrideVersion++;}
let overrideVersion=0;const travelVersion=new WeakMap<BreakProfile,number>();
/** Everything set on a break from outside that shapes its wave (variant, land end, shoreline, the moods override), to
 * build the same wave in a copy of these modules elsewhere (the wave sheet's worker: wave-sheet-worker.ts). */
export function breakWaveState(p:BreakProfile){return {variant:variants.get(p)??0,landEnd:landEnds.get(p),shoreline:shorelines.get(p),moods:moodOverride,moodVersion:overrideVersion};}
export type BreakWaveState=ReturnType<typeof breakWaveState>;
/** Sets a copy of a break to the state breakWaveState read (a shoreline only when it is a new one). */
export function setBreakWaveState(p:BreakProfile,s:BreakWaveState){
 setBreakVariant(p,s.variant);setBreakLandEnd(p,s.landEnd);if(shorelines.get(p)!==s.shoreline)setBreakShoreline(p,s.shoreline);
 moodOverride=s.moods;overrideVersion=s.moodVersion;
}
export function parseWaveMoods(text:string):WaveMood[]{
 return text.split(',').map(t=>/^(race|fat|gutter|hollow):([\d.]+)-([\d.]+)$/.exec(t.trim())).filter(Boolean).map(m=>({kind:m![1] as WaveMoodKind,start:+m![2],end:+m![3]}));
}
export function waveMoods(p:BreakProfile):readonly WaveMood[]{
 if(moodOverride)return moodOverride;
 const variant=breakVariant(p);if(!variant)return [];
 const hit=moodCache.get(p);if(hit&&hit.variant===variant)return hit.moods;
 // (A beach park's own, its gutters and fast hollow banks, in place of the usual roll.)
 if(isBeachPark(p.id)){const moods=beachPark(p.id,p.seed,variant,p.length).flatMap(o=>o.kind==='gutter'||o.kind==='hollow'?[{kind:o.kind,start:o.start,end:o.end}]:[]);
  moodCache.set(p,{variant,moods});return moods;}
 const rng=random((p.seed*7919+variant*104729)>>>0),moods:WaveMood[]=[];
 // Breaks with their own pacing keep only some waves' extra sections.
 const share=BREAK_PACING[p.id]?(BREAK_PACING[p.id]!.moods??PACING_DEFAULTS.moods):1;
 if(rng()>=WAVE_MOODS.perfectChance&&rng()<share){
  const count=1+Math.floor(rng()*WAVE_MOODS.maxPerWave);
  const [w0,w1]=WAVE_MOODS.window,gap=WAVE_MOODS.gap/p.length;
  for(let tries=0;moods.length<count&&tries<40;tries++){
   const len=(WAVE_MOODS.length[0]+rng()*(WAVE_MOODS.length[1]-WAVE_MOODS.length[0]))/p.length;
   const start=w0+rng()*Math.max(0,w1-w0-len);
   if(moods.some(m=>start<m.end+gap&&start+len>m.start-gap))continue;
   moods.push({kind:rng()<WAVE_MOODS.raceShare?'race':'fat',start,end:start+len});
  }
  moods.sort((a,b)=>a.start-b.start);
 }
 moodCache.set(p,{variant,moods});return moods;
}
/** 0-1 weight of each section kind at a progress, eased over ~8 m at each end (a park's gutters and fast banks over
 * their own: BEACH_PARK). */
export function waveMoodAt(p:BreakProfile,q:number){
 let race=0,fat=0,gutter=0,hollow=0;
 for(const m of waveMoods(p)){
  const edge=(m.kind==='gutter'?BEACH_PARK.gutter.edge:m.kind==='hollow'?BEACH_PARK.hollow.edge:16)*.5/p.length;
  const w=smooth(m.start-edge,m.start+edge,q)*(1-smooth(m.end-edge,m.end+edge,q));
  if(m.kind==='race')race=Math.max(race,w);else if(m.kind==='fat')fat=Math.max(fat,w);
  else if(m.kind==='gutter')gutter=Math.max(gutter,w);else hollow=Math.max(hollow,w);
 }
 return {race,fat,gutter,hollow};
}
/** Peel surges (user brief, 6 Oct 2026; the "lip throwing speed" and "tube
 * momentum" clips): a real wave never throws its lip down the line at one
 * speed. It runs in stretches, fast then slow, e.g. 30 m faster, 20 m slower,
 * 85 m fastest, 45 m slower, 25 m super slow, 75 m fastest. In the clips the
 * tube's exit runs away for 2-4 s, then lets the rider catch it. So each wave
 * (its variant) rolls its own run of peel speeds; a barrel is never a
 * steady corridor to sit in. Strongest in the tube, softer on open walls;
 * the takeoff keeps its authored timing. */
export const PEEL_SURGES={
 /** Pace levels: multiplier, stretch length range (m), how often it comes up. */
 levels:[
  {pace:.55,length:[15,30],weight:.12},
  {pace:.75,length:[20,50],weight:.38},
  {pace:1,length:[25,60],weight:.1},
  {pace:1.25,length:[30,70],weight:.18},
  {pace:1.5,length:[50,90],weight:.22},
 ] as const,
 /** Chance the next stretch turns the other way (fast after slow, slow after fast). */
 turn:.8,
 /** Break progress the surges begin at (past the takeoff), and the metres one stretch eases into the next. */
 from:.12,ease:14,
 /** Share of the surge an open wall gets (a formed tube gets all of it). */
 wall:.35,
 /** Share of a slowdown a section authored to race (pace 1.3 and up) gets:
  * Teahupoʻo's slab still eases, but never turns sluggish. */
 fastSlow:.65,
 /** Bounds on the combined pace change (surges with racing / fat sections). */
 min:.5,max:1.7,
};
export interface PeelSurge {start:number;end:number;pace:number}
const surgeCache=new WeakMap<BreakProfile,{variant:number;surges:PeelSurge[]}>();
/** This wave's stretches (break progress), end to end from PEEL_SURGES.from
 * past the finish. None without a variant (tests, tools, demo rides). */
export function peelSurges(p:BreakProfile):readonly PeelSurge[]{
 const variant=variants.get(p)??0;if(!variant)return [];
 const hit=surgeCache.get(p);if(hit&&hit.variant===variant)return hit.surges;
 let idHash=17;for(let i=0;i<p.id.length;i++)idHash=Math.imul(idHash,31)+p.id.charCodeAt(i)|0;
 const rng=random((p.seed*48271+variant*69621+idHash)>>>0),levels=PEEL_SURGES.levels,surges:PeelSurge[]=[];
 const pick=(allowed:(pace:number)=>boolean)=>{
  const pool=levels.filter(l=>allowed(l.pace)),total=pool.reduce((a,l)=>a+l.weight,0);
  let r=rng()*total;for(const l of pool){r-=l.weight;if(r<=0)return l;}return pool[pool.length-1];
 };
 let q=PEEL_SURGES.from,last=1;
 while(q<1.25){
  const turn=rng()<PEEL_SURGES.turn;
  const level=pick(pace=>pace!==last&&(!turn||last===1||(last>1?pace<1:pace>1)));
  const len=(level.length[0]+rng()*(level.length[1]-level.length[0]))/p.length;
  surges.push({start:q,end:q+len,pace:level.pace});q+=len;last=level.pace;
 }
 surgeCache.set(p,{variant,surges});return surges;
}
/** This wave's peel surge at a progress (1 = none), easing between stretches
 * over PEEL_SURGES.ease metres and in from the takeoff. */
export function peelSurgeAt(p:BreakProfile,q:number){
 const surges=peelSurges(p);if(!surges.length||q<surges[0].start)return 1;
 const ease=PEEL_SURGES.ease/p.length;let i=0;
 while(i<surges.length-1&&q>=surges[i].end)i++;
 // Each join eases over `ease` metres centred on it, from both sides.
 const s=surges[i],previous=i>0?surges[i-1].pace:1,next=i<surges.length-1?surges[i+1].pace:s.pace;
 // Breaks with their own pacing (break-pacing.ts) keep a share of the surge (a wave's character its own).
 const pacing=BREAK_PACING[p.id],share=pacing?((pacing.characters?breakPacingLayout(p)?.surges:undefined)??pacing.surges??PACING_DEFAULTS.surges):1;
 let pace=s.pace;
 // (The first eases in from the takeoff's pace over a whole ease from its start, the takeoff's timing untouched, done
 // before its own end eases on. Centred on its start as the others are, it snapped half way there, and the lip's throw
 // with it, peelThrowScale: a step across the line, Temae Nov 2026.)
 const run=Math.min(ease,s.end-s.start-ease*.5);
 if(i===0&&q<s.start+run)pace=1+(s.pace-1)*smooth(s.start,s.start+run,q);
 else if(i>0&&q<s.start+ease*.5)pace=previous+(s.pace-previous)*smooth(s.start-ease*.5,s.start+ease*.5,q);
 else if(q>s.end-ease*.5)pace=s.pace+(next-s.pace)*smooth(s.end-ease*.5,s.end+ease*.5,q);
 return 1+(pace-1)*share;
}
/** Closeouts (user, 6 Oct 2026: "make Skeleton Bay harder with occasional
 * closeout sections"; "a closeout section means the wave is over and the
 * surfer needs to restart to another wave"). Where the sandbank shuts down,
 * the wave stands up as one tall vertical wall and its lip comes down along
 * it almost at once, the peel running through at several times its pace, and
 * the wave stays shut down from there to its end: nothing reforms. When it
 * reaches the rider the wave is over (closeoutFinish): still in the tube,
 * they are swallowed; straightened out ahead of it, they ride it out clean.
 * Either way the next wave follows. */
export const CLOSEOUTS={
 /** Breaks that roll them, per wave. A rolled closeout only ever comes from this roll:
  * nothing forces one onto a wave (user), not even a review override. (Authored ones, on every wave, are the
  * shorebreak's dump onto the sand and Teahupoʻo's end bowl: closeoutSections.) */
 breaks:['skeleton-bay','beran','duranbah'] as readonly BreakId[],
 /** Chance a wave ends in one (it cuts the ride short, so only occasionally). */
 chance:.35,
 /** A break's own chance and window where they differ: Beran Island's shallow coral closes out now and then, an
  * anomaly on about one wave in forty (user, Oct 2026: "about 10%", then "only on 2-3% of all waves like an
  * anomaly"), only down the reef past the trench. */
 per:{beran:{chance:.025,window:[.62,.9]},
  // Duranbah's sandbanks shut down often, a beach break's way (user, Oct 2026: "we want wedges galore and closeouts"):
  // on most waves, well before the end of its old long wall: short, shifty rides (user, Nov 2026: "feels too much like
  // a point break when its a beachbreak"; beach-park.ts). These are its classic banks' odds; its other wave characters
  // roll their own (break-pacing.ts: the closeout set nearly always, the runner never).
  duranbah:{chance:.75,window:[.28,.6]}} as Partial<Record<BreakId,{chance:number;window:readonly [number,number]}>>,
 /** Length (m) of the shut-down wall at its start, and the ride window it
  * starts in (break progress): every wave gives a good ride first. */
 length:[25,45] as const,window:[.4,.9] as const,
 /** Peel pace through it (x the wave's own) and the metres it takes to shut down; its wall (size and face) builds
  * over `faceRun` m before that, as a swell stands up, not in a stride (break-pacing.ts NATURAL). */
 pace:4,ease:8,faceRun:35,
 /** The shut-down wall: taller, fully vertical, a thick short dumping lip. */
 height:1.12,throw:.8,thickness:1.5,
 /** How far ahead of the peel (m) the rider is warned. */
 warn:45,
};
const coverUpCache=new WeakMap<BreakProfile,{variant:number;cover:{start:number;end:number}|undefined}>();
/** A performance wave's cover-up (initial-breaks.ts performance), if this wave rolled one: one short hollow
 * section, its start and end (break progress). None without a variant. */
export function coverUpSection(p:BreakProfile){
 const perf=performanceWave(p.id),variant=variants.get(p)??0;if(!perf||!variant)return undefined;
 const hit=coverUpCache.get(p);if(hit&&hit.variant===variant)return hit.cover;
 const rng=random((p.seed*7907+variant*31337+17)>>>0),c=perf.coverUp,[w0,w1]=c.window;
 let cover:{start:number;end:number}|undefined;
 if(rng()<c.chance){const len=c.length/BREAK_CONFIG[p.id].length,start=w0+rng()*Math.max(0,w1-w0-len);cover={start,end:start+len};}
 coverUpCache.set(p,{variant,cover});return cover;
}
/** 0-1 weight of this wave's cover-up at a progress, eased over 6 m at each end. */
export function coverUpAt(p:BreakProfile,q:number){
 const c=coverUpSection(p);if(!c)return 0;const edge=6/BREAK_CONFIG[p.id].length;
 return smooth(c.start-edge,c.start+edge,q)*(1-smooth(c.end-edge,c.end+edge,q));
}
const closeoutCache=new WeakMap<BreakProfile,{variant:number;sections:{start:number;end:number}[]}>();
const endBowls=new WeakMap<BreakProfile,readonly {start:number;end:number;ease:number}[]>();
/** This wave's closeout, if it rolled one: its shut-down wall from start to
 * end (break progress); the wave stays closed beyond. None without a variant. */
export function closeoutSections(p:BreakProfile):readonly {start:number;end:number;ease?:number}[]{
 // A shorebreak (break-pacing.ts) always ends dumping onto the sand: on every
 // wave, authored, not rolled.
 const pacing=BREAK_PACING[p.id],shore=pacing?.stretches.at(-1)?.shorebreak;
 // Teahupoʻo's end bowl, as inescapable on every wave (authored, like the shorebreak).
 if(p.id==='teahupoo'){let bowl=endBowls.get(p);
  if(!bowl)endBowls.set(p,bowl=[{start:teahupooEndBowlStart(p.length),end:TEAHUPOO_END_BOWL.end,ease:TEAHUPOO_END_BOWL.ease}]);
  return bowl;}
 // (Before the sand, where the ride runs onto it sooner than its own end.)
 if(shore){const start=breakRideEnd(p)-SHOREBREAK.dump/BREAK_CONFIG[p.id].length;return [{start,end:start+SHOREBREAK.ease/BREAK_CONFIG[p.id].length,ease:SHOREBREAK.ease}];}
 const variant=variants.get(p)??0,hit=closeoutCache.get(p);
 // A close-outish wave (wave-quality.ts) shuts down early, wherever the break would otherwise have its own.
 const early=waveQualityRoll(p).closeout;
 const last=FINAL_CLOSEOUT[p.id];
 // (In the break's standard metres, as the shorebreak's, so a longer or shorter ride keeps the same section sequence.)
 if(last&&!(early!==undefined&&early<Math.max(.6,breakRideEnd(p)-last.before/BREAK_CONFIG[p.id].length))){const L=BREAK_CONFIG[p.id].length,start=Math.max(.6,breakRideEnd(p)-last.before/L);return [{start,end:start+last.length/L,ease:last.ease??CLOSEOUTS.ease}];}
 if(hit&&hit.variant===variant)return hit.sections;
 if(early!==undefined){const len=(CLOSEOUTS.length[0]+CLOSEOUTS.length[1])/2/BREAK_CONFIG[p.id].length,sections=[{start:early,end:early+len}];closeoutCache.set(p,{variant,sections});return sections;}
 if(!variant||!CLOSEOUTS.breaks.includes(p.id))return [];
 const rng=random((p.seed*16807+variant*92821+5)>>>0),sections:{start:number;end:number}[]=[];
 // (A wave's character may roll its own: break-pacing.ts characters, Duranbah's closeout sets.)
 const character=breakPacingLayout(p)?.closeout,own=CLOSEOUTS.per[p.id],[w0,w1]=character?.window??own?.window??CLOSEOUTS.window;
 if(rng()<(character?.chance??own?.chance??CLOSEOUTS.chance)){
  const len=(CLOSEOUTS.length[0]+rng()*(CLOSEOUTS.length[1]-CLOSEOUTS.length[0]))/p.length,start=w0+rng()*(w1-w0);
  sections.push({start,end:start+len});
 }
 closeoutCache.set(p,{variant,sections});return sections;
}
/** 0-1 closeout at a progress: it shuts down over CLOSEOUTS.ease metres at its
 * start and stays shut to the end of the wave. */
export function closeoutAt(p:BreakProfile,q:number,run?:number){
 let w=0;
 // An authored closeout's (a shorebreak's, FINAL_CLOSEOUT's) ease and run are in the break's standard metres, as its
 // pacing is (Teahupoʻo's end bowl in the ride's own). (`run`: at least this many metres.)
 // (Teahupoʻo's opens again past its end, at the reef's corner: the pass beyond is deep.)
 for(const c of closeoutSections(p)){const tahiti=p.id==='teahupoo',metres=c.ease!==undefined&&!tahiti?BREAK_CONFIG[p.id].length:p.length;let ease=(c.ease??CLOSEOUTS.ease)/metres;if(run!==undefined)ease=Math.max(ease,run/metres);
  w=Math.max(w,smooth(c.start-ease,c.start,q)*(tahiti?1-smooth(c.end,c.end+TEAHUPOO_PASS.reopen/p.length,q):1));}
 return w;
}
/** Wave-space x where this wave closes out (Infinity if it does not). */
export function closeoutStartX(p:BreakProfile){const c=closeoutSections(p)[0];return c?breakPosition(p,c.start):Infinity;}
/** Whether the closeout has reached the rider, and how their wave ends: once
 * the peel has run into the closeout and past the rider, the wave is over;
 * a rider still in the tube is swallowed (at Teahupoʻo the tube carries him on
 * through its end bowl: TEAHUPOO_SPIT), one out of it rides it out. Where the
 * break's last closeout must be straightened from (FINAL_CLOSEOUT `straighten`),
 * a grounded rider not straightened toward the beach (`rider`) is caught by it. */
export function closeoutFinish(p:BreakProfile|undefined,peelX:number,riderX:number,inTube:boolean,rider?:{heading:number;u:number;airborne?:boolean}):'riding'|'over'|'swallowed'|'caught'{
 const x=p?closeoutStartX(p):Infinity;
 if(!(peelX>=x)||peelX<riderX)return 'riding';
 if(inTube)return p?.id==='teahupoo'?'riding':'swallowed';
 return p&&FINAL_CLOSEOUT[p.id]?.straighten&&rider&&!rider.airborne&&!straightenedOut(rider.heading,rider.u)?'caught':'over';
}
/** Metres from x down the line to the next closeout section starting ahead (Infinity if none). */
export function closeoutAhead(p:BreakProfile,x:number){
 const q=breakProgress(p,x);let best=Infinity;
 for(const c of closeoutSections(p))if(c.end>q)best=Math.min(best,Math.max(0,(c.start-q)*p.length));
 return best;
}
/** Stretches where the lip runs away (break progress, in order): this wave's
 * racing sections and its fastest peel surges. (Their lip's glisten ahead is gone: it laid white blotches over the
 * lip, water.ts.) */
export function racingStretches(p:BreakProfile):{start:number;end:number}[]{
 // (A perfect wave's surges are evened out: none of them races.)
 const fast=breakPacingLayout(p)?.perfect?[]:peelSurges(p).filter(s=>s.pace>=PEEL_SURGES.levels[PEEL_SURGES.levels.length-1].pace);
 return [...waveMoods(p).filter(m=>m.kind==='race'),...fast].map(s=>({start:s.start,end:s.end})).sort((a,b)=>a.start-b.start);
}
/** Authored section positions shared by the surface and its approach cues. */
export function newBreakSections(p:BreakProfile){
 const variant=variants.get(p)??0,hit=sectionLayouts.get(p);if(hit&&hit.variant===variant)return hit.layout;
 const r=breakRecipe(p),shift=Math.sin(r.phase)*.012;
 const layout={
  snapperTubes:[.34+shift,.69-shift].filter((_,i)=>Math.sin(r.phase+i*2)>(i===0?-.35:.25)),
  htsDoubleUp:.27+shift,
  desertTurns:(r.singleTube?[.18,.37,.57,.76]:[.14,.29,.44,.60,.77]).map(q=>q+shift),
 };
 sectionLayouts.set(p,{variant,layout});return layout;
}
function sampleNewBreak(p:BreakProfile,q:number):BreakSection{
 const layout=newBreakSections(p);
 if(p.id==='snapper'){
  const entry=shape(1.17,1.08,.98,1,1.56,1,1,.45,'Behind the rock · opening barrel');
  const wall=shape(.83,.95,.61,.74,.62,.28,.32,.05,'Sand point · open expression wall');
  let s=blend(entry,wall,smooth(.1,.14,q));
  let tube=0;for(const center of layout.snapperTubes)tube=Math.max(tube,pulse(q,center,.04));
  s=blend(s,shape(1.08,1,.94,.95,1.28,.91,.98,.35,'Sandbank hollow · drive through'),tube);
  s.label=q<=.1?entry.label:q<.14?'Opening barrel exit · set up the wall':tube>.45?'Sandbank hollow · drive through':wall.label;
  return s;
 }
 if(p.id==='hts'){
  let s=shape(1.08,1,.96,.96,1.43,.94,.98,.6,'Reef barrel · high line and drive');
  const doubling=pulse(q,layout.htsDoubleUp,.12);
  s=blend(s,shape(1.22,1.24,1,1,1.72,1,1,.82,'Double-up · set the line'),doubling);
  // Brief shoulders allow turns without turning the whole reef into an open wall.
  const shoulder=Math.max(pulse(q,.51,.035),pulse(q,.72,.035));
  s=blend(s,shape(1.01,1,.85,.88,1.08,.73,.77,.3,'Barrel shoulder · quick turn and re-enter'),shoulder*.8);
  s=blend(s,shape(1.5,1.02,1,1,1.48,1,1,.65,'Surgeon’s Table · shallow inside closeout'),smooth(.9,.98,q));
  s.label=q>=.92?'Surgeon’s Table · shallow inside closeout':doubling>.3?'Double-up · set the line':shoulder>.4?'Barrel shoulder · quick turn and re-enter':'Reef barrel · high line and drive';
  return s;
 }
 if(p.id==='desert-point'){
  const tube=shape(1.29,1,.96,.97,1.47,.97,1,.65,'Fast reef tube · stay ahead of the curtain');
  let turn=0;for(const center of layout.desertTurns)turn=Math.max(turn,pulse(q,center,.043));
  let s=blend(tube,shape(1.07,.98,.64,.75,.65,.3,.35,.12,'Turn window · commit and reconnect'),turn);
  const grow=smooth(.85,1,q);
  s=blend(s,shape(1.5,1,1,1,1.68,1,1,.86,'The Grower · rising barrel / shallow finish'),grow);
  // The whole wave grows as it runs down the reef (DESERT_GROWER).
  s.height*=desertGrower(q);
  s.label=q>=.85?'The Grower · rising barrel / shallow finish':turn>.4?'Turn window · commit and reconnect':tube.label;
  return s;
 }
 // Pacing: the late drop into one super-fast slab barrel, growing into the end bowl, bigger and heavier, then the
 // optional final-air ramp before the bowl closes out (closeoutSections). No wall for turns: the real wave has
 // none (the user, Oct 29 2026, from their clips: "short, intense and has a close out end section").
 const fast=shape(1.36,1.08,1,1,1.82,1,1,.96,'Super-fast slab barrel · hold the line');
 // The West Bowl: the barrel bending round through the last of the ride (crest-bend.ts), bigger, heavier and super
 // hollow, a wider throw (the user, Oct 29 2026: "Gamers will love it if we can give them some super bendy super hollow
 // extracurricula activities on the west bowl at teahupoo").
 const second=shape(1.42,1.3,1,1,2.2,1,1,1,'West Bowl · super hollow, bending round');
 let s=blend(shape(1.03,1.03,.98,1,1.64,1,1,.85,'Late-drop face · entry mechanics study'),fast,smooth(.06,.2,q));
 s=blend(s,second,smooth(.5,.7,q));
 s=blend(s,shape(.92,1.24,.72,.88,.82,.2,.48,.08,'Final launch · optional super air'),smooth(TEAHUPOO_FINISH.start-.03,TEAHUPOO_FINISH.start+.03,q));
 // Past the reef's corner, ~20 m beyond the ride's end (the end bowl shuts down on the reef up to it), the wave runs
 // into Havae pass, 25-35 m deep: it backs off there and breaks no further (the user, Oct 28 2026, from the map of the
 // break: "waves dont break past the tower"). It keeps most of its size as a full swell wrapping into the channel
 // (wave.ts CREST_BEND), only softening slowly as it spreads, until the curl has gone by (TEAHUPOO_PASS): at 30% it shrank to a ripple within 20 m of the bowl
 // (the user, Oct 29 2026: "it doesnt need to reduce to tiny it just needs to fillout on the outer shoulder").
 const pass=shape(.9,.95,.28,.36,.22,0,.04,0,'The wrap · ride it round past the tower into the channel');
 s=blend(s,pass,smooth(1.06,1.3,q));
 // (Its height down the end is one curve: TEAHUPOO_END_HEIGHT. Past the second barrel the final air's ramp and the pass
 // don't set it.)
 s.height=teahupooEndHeight(q,p.length,q>.7?TEAHUPOO_END_HEIGHT.second:s.height);
 s.label=q<.18?'Late-drop face · entry mechanics study':q<.6?fast.label:q<TEAHUPOO_FINISH.start?second.label:q<teahupooEndBowlStart(p.length)?'Final super air · before the bowl shuts':q<=1.06?'End bowl · it shuts on the reef: drive hard to make it round':pass.label;
 return s;
}
/** Desert Point is a grower (user, Oct 2026: "the wave size grows there. Its might start 2m thens its 3m at half way
 * then at 75% its 4m ... its called a grower"): the height down the ride (share of the session's) rises through
 * these [progress, height] knots, held at the last one to the end. Monotone cubic, so it swells without corners. */
export const DESERT_GROWER=[[0,1],[.5,1.5],[.75,2]] as const;
/** A break's tallest section (m; user, Oct 2026, of the Grower: "cap it at 8m"): the wave grows no taller, easing into
 * it over the last metre (wave.ts localSection). A session swell bigger than it is kept as it is, just not grown. */
export const SECTION_HEIGHT_CAP:Partial<Record<BreakId,number>>={'desert-point':8};
/** A break's last section, on every wave, authored (user, Oct 2026: "when the wave reaches the 100% at the end it has
 * one last big closeout section so the surfer should pull straight or be wiped out"): the wave shuts down `before` m
 * (standard: BREAK_CONFIG length) from the end of the ride, a wall `length` m long (CLOSEOUTS' shape and finish: caught in the tube, swallowed;
 * straightened out ahead of it, the wave is over clean). */
export const FINAL_CLOSEOUT:Partial<Record<BreakId,{before:number;length:number;straighten?:boolean;
 /** Metres it shuts down over (CLOSEOUTS.ease unless set). */ease?:number}>>={'desert-point':{before:40,length:40,straighten:true},
 // (Angourie: the last 40 m before Point Beach shuts down on every wave, a closeout to hit for a trick, the user, Oct 24;
 // over 14 m, as it runs fast into it.)
 angourie:{before:40,length:40,ease:14}};
/** `straighten` (user, Oct 2026, Desert Point only: "they must straighten toward the beach"): out of the tube is not
 * enough; as the closeout reaches them the rider must be pointing at the beach, at least `down` (sin of the angle)
 * below along the line, and down off the top of the face (u at most `u`), or it takes them anyway. */
export const STRAIGHTEN={down:.5,u:.2} as const;
export const straightenedOut=(heading:number,u:number)=>Math.sin(heading)<=-STRAIGHTEN.down&&u<=STRAIGHTEN.u;
export function desertGrower(q:number){
 const k=DESERT_GROWER,n=k.length;if(q<=k[0][0])return k[0][1];if(q>=k[n-1][0])return k[n-1][1];
 let i=0;while(q>k[i+1][0])i++;
 // Fritsch-Carlson slopes: a mean of the neighbouring secants (0 at the held end), so it never overshoots.
 const secant=(j:number)=>(k[j+1][1]-k[j][1])/(k[j+1][0]-k[j][0]);
 const slope=(j:number)=>j===0?secant(0):j===n-1?0:secant(j-1)*secant(j)<=0?0:2/(1/secant(j-1)+1/secant(j));
 const h=k[i+1][0]-k[i][0],t=(q-k[i][0])/h,t2=t*t,t3=t2*t;
 return (2*t3-3*t2+1)*k[i][1]+(t3-2*t2+t)*h*slope(i)+(-2*t3+3*t2)*k[i+1][1]+(t3-t2)*h*slope(i+1);
}
/** Breaks without authored pacing that peel this much faster than their sections say (an authored break sets its
 * own, BreakPacing.pace). Cloudbreak and HT's 25% faster (the user, Oct 27 2026: "increase nias and HTs and
 * Cloudbreak peel speed"; Nias's is in break-pacing.ts). */
export const PEEL_PACE:Partial<Record<BreakId,number>>={cloudbreak:1.25,hts:1.25};
/** Tunable gameplay approximations. Probabilities are first-pass tuning, not
 * claims of measured occurrence. Section order/ranges come from the user. */
export function sampleBreak(p:BreakProfile,progress:number):BreakSection{
 const r=breakRecipe(p),q=clamp(progress,-.5,p.id==='teahupoo'?TEAHUPOO_PASS.max:1.1);
 let s:BreakSection;
 const pacing=breakPacingLayout(p);
 if(pacing)s=samplePacing(p.id,BREAK_CONFIG[p.id].length,pacing,q);
 else if(p.id==='cloudbreak'){
  const deep=shape(1.12,1.07,.87,.94,1.12,.9,.95,.6,'Second reef · deeper takeoff');
  const takeoff=shape(1,.98,.82,.86,r.takeoffTube?1.05:.69,r.takeoffTube?.82:.35,r.takeoffTube?.95:.36,.35,r.takeoffTube?'Takeoff tube':'Takeoff · speed turn');
  const turns=shape(.69,.96,.54,.66,.53,.22,.25,.1,'Slower wall · one or two bigger turns');
  const tube=shape(1.12,1.02,.97,.98,1.42,.97,1,.78,r.singleTube?'Main reef · long connected barrel':'Main reef · two barrel sections');
  const finish=shape(.89,.82,.7,.79,.73,.34,.43,.15,'Closing turns · shallow reef ahead');
  s=blend(deep,takeoff,smooth(-.025,.025,q));
  s=blend(s,turns,smooth(.23,.27,q));s=blend(s,tube,smooth(.47,.53,q));
  if(!r.singleTube){
   const gap=.66+(r.barrelEnd-.825)*.2;
   const open=smooth(gap-.035,gap-.01,q)*(1-smooth(gap+.01,gap+.035,q));
   s=blend(s,shape(.98,1,.88,.89,1.0,.64,.65,.45,'Barrel link · drive to the next opening'),open);
  }
  s=blend(s,finish,smooth(r.barrelEnd-.025,r.barrelEnd+.025,q));
  s.label=q<0?deep.label:q<.25?takeoff.label:q<.5?turns.label:q<r.barrelEnd?tube.label:q<.9?'Barrel exit · set up the finish':finish.label;
 }else if(p.id==='jbay'){
  const deep=shape(1.1,1.03,.76,.8,.65,.35,.4,.03,'Deep runner · extra turn or floater');
  const turns=shape(.72,.98,.52,.64,.51,.2,.22,0,'Open wall · turns / roundhouse / floaters');
  const link=shape(1.04,1,.83,.88,.83,.66,.72,0,'Hollowing wall · link turns and tubes');
  const fast=shape(1.36,.98,.94,.96,.68,.8,.96,-.25,'Fast almond section · keep pace');
  s=blend(deep,turns,smooth(-.025,.025,q));s=blend(s,link,smooth(.32,.38,q));s=blend(s,fast,smooth(.67,.73,q));
  // Correlated broad openings within the long walls, not independent noise
  // for each frame or a personalised barrel spawned around the surfer.
  const opening=(.5+.5*Math.sin(q*34+r.phase))**4*smooth(.36,.46,q)*(1-smooth(.94,1,q));
  s.projection+=opening*.3;s.hollow+=opening*.13;s.pitch=mix(s.pitch,1,opening*.65);
  s.pace*=1-opening*.1;
  const close=smooth(.94,1.015,q);s.wall=mix(s.wall,1,close);s.pitch=mix(s.pitch,1,close);s.pace=mix(s.pace,1.5,close);
  s.label=q<0?deep.label:q<.35?turns.label:q<.7?link.label:q<.94?fast.label:'Final closeout opportunity';
 }else s=isInitialBreak(p.id)?sampleInitialBreak(p.id,q):sampleNewBreak(p,q);
 // Not every wave is a good one (wave-quality.ts): a mushy, close-outish or barrel-less wave laid over the break's own.
 const quality=waveQualityRoll(p);if(quality.kind!=='clean')s=shapeWaveQuality(quality,{...s},q,BREAK_CONFIG[p.id].length);
 // A performance wave's rare cover-up: the lip pitches hollow over one short stretch.
 const perf=performanceWave(p.id),cover=coverUpAt(p,q);
 if(perf&&cover>0){s=blend(s,shape(...perf.coverUp.shape,''),cover);if(cover>.5)s.label='Cover-up · the lip pitches over: tuck under it';}
 const flutter=1+.035*Math.sin(q*17+r.phase)+.018*Math.sin(q*39+r.phase*.6);
 // Authored pacing sizes and paces each wave itself (break-pacing.ts).
 // (Its PEEL_PACE scales the whole wave, so a section reads as racing or not, below, against the break's own pace.)
 const peel=pacing?1:r.pace*(PEEL_PACE[p.id]??1);
 s.pace*=peel*flutter;if(!pacing)s.height*=r.height;s.hollow=clamp(s.hollow,0,1);
 const authored=s.pace;
 // (A cover-up stays hollow through a fat section rolled over it.)
 const mood=waveMoodAt(p,q);if(cover>0)mood.fat*=1-cover;
 if(mood.race>0){s.pace*=1+WAVE_MOODS.race*mood.race;s.race=mood.race;s.label=mood.race>.5?'Racing section · the peel runs away, draw a high fast line':s.label;}
 if(mood.fat>0){s.pace*=1-WAVE_MOODS.fatPace*mood.fat;s.fat=mood.fat;s.label=mood.fat>.5?'Fat section · softer face, tighter barrel':s.label;}
 // A beach park's deep gutter: it backs off, slow, smaller and fat; its fast hollow bank races and throws (beach-park.ts).
 if(mood.gutter>0){const g=BEACH_PARK.gutter,w=mood.gutter;s.pace*=1+(g.pace-1)*w;s.height*=1+(g.height-1)*w;s.fat=Math.max(s.fat??0,w);
  if(w>.5)s.label='Deep gutter · it backs off and slows in the hole: pump, cut back, wait for the next bank';}
 if(mood.hollow>0){const h=BEACH_PARK.hollow,w=mood.hollow;s.pace*=1+(h.pace-1)*w;s.hollow=Math.min(1,s.hollow+h.hollow*w);s.steepness=Math.min(1,s.steepness+h.steepness*w);s.wall=Math.min(1,s.wall+h.steepness*w);
  s.projection*=1+(h.projection-1)*w;s.race=Math.max(s.race??0,w);if(w>.5)s.label='Fast hollow bank · it races and throws: pull in and drive';}
 // A perfect wave (break-pacing.ts) peels more evenly.
 const surge=pacing?.perfect?1+(peelSurgeAt(p,q)-1)*PACING_DEFAULTS.perfect.surges:peelSurgeAt(p,q);
 if(surge!==1){
  const tube=clamp((s.hollow-.45)/.35,0,1)*clamp((s.pitch-.5)/.4,0,1);
  const before=s.pace,racing=surge<1?mix(1,PEEL_SURGES.fastSlow,smooth(1.2,1.3,authored/(pacing?r.pace:peel))):1;
  // Soft bounds on the combined change: a racing section running into a fast
  // surge eases up to the top pace instead of slamming into a cap.
  const change=s.pace*(1+(surge-1)*mix(PEEL_SURGES.wall,1,tube)*racing)/authored,{min,max}=PEEL_SURGES;
  s.pace=authored*(change>=1?1+(max-1)*Math.tanh((change-1)/(max-1)):1-(1-min)*Math.tanh((1-change)/(1-min)));
  s.surge=s.pace/before;
  if(tube>.5&&!(mood.race>.5)&&!(mood.fat>.5))s.label=s.surge>1.3?'Racing tube · the lip throws ahead, drive to keep up':s.surge<.7?'Slow section · the lip hangs, stall to stay covered':s.label;
 }
 const change=s.pace/authored/(1-WAVE_MOODS.fatPace*mood.fat);
 if(Math.abs(change-1)>1e-9)s.peelChange=change;
 // A closeout shuts the wave down through its stretch: after the surges'
 // soft bounds and outside peelChange (it shapes its own thick, dumping lip).
 const close=closeoutAt(p,q),face=closeoutAt(p,q,CLOSEOUTS.faceRun);
 if(face>0){s.height*=mix(1,CLOSEOUTS.height,face);s.wall=mix(s.wall,1,face);s.steepness=mix(s.steepness,1,face);}
 if(close>0){
  // (Teahupoʻo's end bowl has its height in its own curve, TEAHUPOO_END_HEIGHT.)
  s.closeout=close;s.pace*=1+((p.id==='teahupoo'?TEAHUPOO_END_BOWL.pace:CLOSEOUTS.pace)-1)*close;
  // (Where the crest bends round, the bowl's curl runs round the bend at its own speed: the board's is along the turned
  // face, so along x the bowl gained on everyone. Not before it shuts: the final air flies over it on the wave's clock.)
  const bend=crestBendFor(p.id,p.length);if(bend)s.pace/=1+(Math.hypot(1,crestBendSlope(bend,(q-1)*p.length))-1)*close;
  // (Teahupoʻo's end bowl stands its face up as it shuts.)
  if(p.id==='teahupoo'){s.wall=mix(s.wall,1,close);s.steepness=mix(s.steepness,1,close);}
  s.pitch=mix(s.pitch,1,close);
  if(close>.5)s.label=p.id==='teahupoo'?'End bowl · it shuts on the reef: drive hard to make it round':FINAL_CLOSEOUT[p.id]?.straighten?'Closeout · straighten toward the beach or it takes you':'Closeout · the wave shuts down here — straighten out, it is over';
 }
 // Finish naturally: fade beyond the user's ride, without an invisible
 // collision plane or a fabricated reef collision in this first pass. (Teahupoʻo's runs on into its pass.)
 // It backs off as it shrinks, its lip no longer throwing (WAVE_END).
 // Teahupoʻo's barrel slows right down into its pass, its tube letting the rider out ahead of it to pull off over its
 // back (TEAHUPOO_PASS `slow`, pull-off.ts).
 if(p.id==='teahupoo')s.pace*=1-(1-TEAHUPOO_PASS.slow)*smooth(TEAHUPOO_PASS.from,TEAHUPOO_PASS.to,q);
 if(p.id!=='teahupoo'){
  const off=smooth(1,WAVE_END.to,q);s.height*=1-.72*off;
  for(const k of ['wall','steepness','projection','hollow','pitch','box'] as const)s[k]=mix(s[k],WAVE_END.backedOff[k],off);
  if(off>.5)s.label=WAVE_END.label;
 }
 return s;
}

/** Where a break's shoreline carries the swell's fronts (swell-fronts.ts), its curl peels along the line where they
 * break, breakOffAt off the land (closer in along the tip's flank): from the start of the peel to the ride's end, at each x it arrives as its
 * line gets there, so it bends round the headland with the coast, slowing as the line wraps in and quickening as it
 * comes in along the shore (the user, Oct 25 2026, of Angourie: "it should stay within 28m of the racks never above
 * 30m"; "adjust peel speed to make it work"; "it can be slow peeling and just slowly bend around the headland"). Kept
 * between `slowest` and `fastest` (shares of the wave's own speed), it falls behind the line where the line comes in
 * broadside, closer in, and onto the sand where a beach closes out ahead of it (the land end then dumps the wave: "irl
 * it never allows you to go further than just infront of that tree on the beach due to the refracting"). */
export const PEEL_ON_FRONTS={slowest:1/20,fastest:2,
 /** And no faster than this many times the break's own pace there: where the line comes in broadside (Angourie's
  * takeoff, along the face of the ball) it peeled at 2.5 times the authored barrel's speed and shut down (the user,
  * Oct 25 2026: "the takeoff section somehow not barrelling at all -please make it open up super hollow"). */
 pace:1.6,
 /** And no slower than the break's own pace divided by this: where the line wraps into a bay's corner it crept along
  * the coast at well under a metre a second, peeling on the spot (the user, Oct 25 2026: "the wave almost peels on the
  * spot through the last 25% ... makes it feel fake"); held to it, the curl cuts the corner. */
 slowPace:2,
 /** Held to that pace along a broadside face, the curl falls behind its line and in onto the rock (Angourie's ball:
  * "most waves i cant get past the rocks"). So the peel starts ahead of its line, further out, and comes in to it over
  * its first `settle` m: by as little as keeps it from falling more than `behind` (in the base's metres) behind it there,
  * up to `ahead`. */
 settle:120,behind:10,ahead:60,
 /** How far up the point (m, behind the takeoff, where the wave gives way to the sea) the peel waits out the time its
  * line takes to reach the breaking line at its start, so the peak breaks as its line gets there, not before. */
 wait:40};
// Integral of dx/pace, then its inverse: changing peel speed must not move
// the pocket backwards, jump at a boundary, or depend on render frame rate.
// Fine enough (about 1 m on the longest breaks) that a peel surge eases smoothly rather than in steps.
const N=2560,MIN=-.6,MAX=1.6,STEP=(MAX-MIN)/N;
const travel=new WeakMap<BreakProfile,{times:Float64Array;authored:Float64Array;zero:number;cache:Map<number,number>}>();
function table(p:BreakProfile){
 if(travelVersion.get(p)!==overrideVersion){travel.delete(p);travelVersion.set(p,overrideVersion);}
 let t=travel.get(p);if(t)return t;const authored=new Float64Array(N+1);
 for(let i=1;i<=N;i++)authored[i]=authored[i-1]+STEP*(1/sampleBreak(p,MIN+(i-1)*STEP).pace+1/sampleBreak(p,MIN+i*STEP).pace)/2;
 const l=shorelines.get(p),f=l?.fronts,fronts=f&&l.peelRatio?peelOnFronts(p,authored,f,l.peelRatio):undefined;
 // Breaking closer in along the tip (SWELL_FRONTS.breakNear) the peel comes later all the way down; past the tip it
 // eases back onto the clock it keeps breaking at breakOff all along, so the end's closeout lands as long after the
 // curl as it did (the user, Oct 25 2026: "give the end section its old grace back so the Point Beach closeout doesn't
 // land right as the curl arrives").
 const n=SWELL_FRONTS.breakNear;
 if(fronts&&f&&n&&f.breakBaseFar!==f.breakBase){const far=peelOnFronts(p,authored,f,l.peelRatio!,true),a=atTable(fronts.times,fronts.zero),b=atTable(far.times,far.zero);
  for(let i=0;i<=N;i++){const u=clamp((breakPosition(p,MIN+i*STEP)-n.until)/n.ease,0,1),w=u*u*(3-2*u);
   if(w>0)fronts.times[i]+=w*((far.times[i]-b)-(fronts.times[i]-a));}}
 t={times:fronts?.times??authored,authored,zero:fronts?.zero??p.start-16/p.length,cache:new Map()};travel.set(p,t);return t;
}
/** A clock table's value at progress q. */
function atTable(times:Float64Array,q:number){const g=clamp((q-MIN)/STEP,0,N),i=Math.min(N-1,Math.floor(g));return mix(times[i],times[i+1],g-i);}
/** PEEL_ON_FRONTS: the peel's clock from its start (p.start - 16 m) to 40 m past the ride's end, from the bases at which
 * the fronts' lines break (a straight line's base when the curl reaches x: -8 + ratio (29 + clock L), as
 * ride-geography.ts pocketZ). Its zero moves `wait` m up the point when the line reaches the start later than the
 * break's own clock has it, and the peel comes down from there in the meantime. */
function peelOnFronts(p:BreakProfile,authored:Float64Array,f:SwellFronts,ratio:number,far=false){
 const L=p.length,qs=p.start-16/L,{slowest,fastest,pace,settle,behind,ahead}=PEEL_ON_FRONTS;
 const at=(q:number)=>{const g=clamp((q-MIN)/STEP,0,N),i=Math.min(N-1,Math.floor(g));return mix(authored[i],authored[i+1],g-i);};
 const t0=at(qs),own=-8+29*ratio,xs=breakPosition(p,qs),first=frontsBreakBase(f,xs,far),ie=clamp(Math.floor((1+40/L-MIN)/STEP),0,N);
 // The peel from qs, `lead` (base metres) ahead of its line at the start, easing to none over `settle` m: its line's base
 // at each grid point, and how far it falls behind its line in those `settle` m.
 const run=(lead:number,times?:Float64Array)=>{
  let base=Number.isFinite(first)?Math.max(own,first-lead):own,x=xs,late=0;
  for(let i=Math.max(0,Math.floor((qs-MIN)/STEP)+1);i<=ie;i++){
   const q=MIN+i*STEP,xi=breakPosition(p,q),dx=xi-x,b=frontsBreakBase(f,xi,far);x=xi;
   const paced=ratio*(authored[i]-authored[i-1])*L,e=lead*clamp(1-(xi-xs)/settle,0,1);
   base=Number.isFinite(b)?clamp(b-e,base+Math.max(dx/fastest,paced/pace),base+Math.min(dx/slowest,paced*PEEL_ON_FRONTS.slowPace)):base+paced;
   if(Number.isFinite(b)&&xi-xs<=settle)late=Math.max(late,base-b);
   if(times)times[i]=t0+((base+8)/ratio-29)/L;
  }
  return late;
 };
 let lead=0;
 if(run(0)>behind){let lo=0,hi=ahead;for(let k=0;k<12;k++){const m=(lo+hi)/2;if(run(m)>behind)lo=m;else hi=m;}lead=hi;}
 const start=Number.isFinite(first)?Math.max(own,first-lead):own;
 const wait=(start-own)/(ratio*L),zero=wait>1e-9?qs-PEEL_ON_FRONTS.wait/L:qs,times=new Float64Array(N+1);
 for(let i=0;i<=N;i++){
  const q=MIN+i*STEP;
  if(q<=zero)times[i]=t0+authored[i]-at(zero);
  else if(q<=qs)times[i]=t0+wait*(q-zero)/(qs-zero);
 }
 run(lead,times);
 for(let i=ie+1;i<=N;i++)times[i]=times[i-1]+authored[i]-authored[i-1];
 return {times,zero};
}
function atProgress(p:BreakProfile,q:number,authored=false){
 const t=table(p),times=authored?t.authored:t.times,f=(q-MIN)/STEP,i=clamp(Math.floor(f),0,N-1);
 if(q<MIN)return times[0]+(q-MIN)/sampleBreak(p,MIN).pace;
 if(q>MAX)return times[N]+(q-MAX)/sampleBreak(p,MAX).pace;
 return mix(times[i],times[i+1],f-i);
}
/** Seconds from the peel's start until it reaches x; `authored`: on the break's own pacing, not PEEL_ON_FRONTS (the
 * coast is laid by that, ride-geography.ts, so it stays put while the peel follows the fronts inside it). */
export function breakPeelTime(p:BreakProfile,x:number,baseSpeed:number,authored=false){
 return (atProgress(p,breakProgress(p,x),authored)-atProgress(p,authored?p.start-16/p.length:table(p).zero,authored))*p.length/Math.max(.1,baseSpeed);
}
export function breakPeelPosition(p:BreakProfile,time:number,baseSpeed:number){
 const t=table(p),clock=time*Math.max(.1,baseSpeed)/p.length;
 const hit=t.cache.get(clock);if(hit!==undefined)return hit;
 const target=atProgress(p,t.zero)+clock;
 let q:number;
 if(target<t.times[0])q=MIN+(target-t.times[0])*sampleBreak(p,MIN).pace;
 else if(target>t.times[N])q=MAX+(target-t.times[N])*sampleBreak(p,MAX).pace;
 else {let lo=0,hi=N;while(hi-lo>1){const mid=(lo+hi)>>1;if(t.times[mid]<=target)lo=mid;else hi=mid;}
  q=MIN+STEP*(lo+(target-t.times[lo])/(t.times[hi]-t.times[lo]));}
 const x=breakPosition(p,q);if(t.cache.size>=128)t.cache.clear();t.cache.set(clock,x);return x;
}
