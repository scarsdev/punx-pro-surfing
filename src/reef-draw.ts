/** Reef draw-down: the heavy-reef behaviour seen at Teahupoʻo, Cloudbreak,
 * Pipeline and friends. Deep-water swell arrives quickly, slows as it runs
 * onto the shallow ledge, and its rising face pulls the water off the reef in
 * front of it. The trough sinks below sea level, a waiting paddler sinks with
 * it and is drained out toward the wave, and that water ends up in a thicker,
 * heavier lip. Art-directed values, not a fluid solver.
 */
import {BREAK_ORIGIN,breakVariant,type BreakId,type BreakProfile} from './break-profile';
import {reefInside,reefSlope,sampleReef} from './reef-topography';
import {suckShelf,suckShelfAlong,suckShelfHeight} from './suck-shelf';
const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};

/** 0-1 per break: how hard the reef sucks. The order follows the user's
 * reference list (heaviest first); Pipeline and Cloudbreak sit just under
 * Teahupoʻo (user call); sand and cobble breaks barely draw. */
export const REEF_DRAW:Readonly<Record<BreakId,number>>={
 teahupoo:1,cloudbreak:.92,nias:.9,pipeline:.95,'skeleton-bay':.62,hts:.62,temae:.66,
 'desert-point':0,'g-land':.36,macaronis:.32,beran:.7,snapper:.34,
 // Angourie: the set comes out of deep water onto the Ledge and sucks it dry (the user: "the wave jacks up into a huge
 // takeoff barrel at the ledge"), near Pipeline's draw.
 angourie:.8,sunset:0,waimea:0,jbay:0,duranbah:0,lowers:0,
};

/** 0-1 per break: how far the back of the wave carries the lip's height.
 * Heavy reef waves have no peaked crest on the back — the water behind the lip
 * stays up near its height and falls away slowly (user note and Surfline's
 * Teahupoʻo diagram: the face is 2-3 times the back). */
// (Beran: a heavy wave's mass behind its thick crest, not a thin ridge: the user, Oct 2026, "theirs looks fierce".)
export const REEF_BACK:Readonly<Partial<Record<BreakId,number>>>={teahupoo:1,'skeleton-bay':1,nias:1,temae:.85,cloudbreak:.45,beran:.85,angourie:.8};
/** A full back leaves the crown level for PLATEAU metres, then falls away
 * steadily to meet the sea at the wave sheet's edge REACH metres behind (an
 * ordinary wave reaches sea level within 15 m). No level apron and no step
 * behind it (that read as a fake hollow), and no long flat top held at full
 * height (that read as a fake mound behind the pocket). */
export const REEF_BACK_PLATEAU=5,REEF_BACK_REACH=65;
/** Along the crest the thick back tapers off toward the shoulder: full at the
 * pocket and behind it, gone this many metres ahead of the peel, where the
 * unbroken shoulder keeps an ordinary back (user: a slab the whole length of
 * the wave, then a lump behind the pocket, looked fake). */
export const REEF_BACK_SHOULDER_TAPER=50;
export const reefBackFullness=(profile:BreakProfile|undefined)=>profile?REEF_BACK[profile.id]??0:0;

/** Metres ahead of the peel over which the lip builds (an ordinary wave: 16).
 * Teahupoʻo and Skeleton Bay pitch a thick lip progressively down a long
 * section, so a really thick lip tapers off toward the shoulder over ~50 m
 * instead of ending within a couple of metres of the curl (user note). */
export const REEF_LIP_LEAD:Readonly<Partial<Record<BreakId,number>>>={teahupoo:50,'skeleton-bay':50};
export const reefLipLead=(profile:BreakProfile|undefined)=>profile?REEF_LIP_LEAD[profile.id]??16:16;
/** Where the throw itself (the lip reaching out and pitching) builds over a shorter lead than REEF_LIP_LEAD: the face
 * still stands up steep down the long lead, but the lip only pitches near the curl, thick from the start (wave.ts
 * HEAVY_LIP). Teahupoʻo (the user, Oct 29 2026, of its lip over 50 m: "It shouldnt throw from so far on the shoulder";
 * their clips and the CFD of a plunging lip: it pitches out within a few metres of the curl). */
export const REEF_THROW_LEAD:Readonly<Partial<Record<BreakId,number>>>={teahupoo:16};
export const reefThrowLead=(profile:BreakProfile|undefined)=>profile?REEF_THROW_LEAD[profile.id]??reefLipLead(profile):16;

/** Trough depth below sea level at full draw, as a share of the local wave height. */
export const REEF_DRAW_DEPTH=.42;
/** Forewater shape, in metres ahead of the trough (cross-section units): a
 * level basin in front of the face (within BASIN) — the flat dark trough at
 * the base in the references — and one smooth slope up to the open sea. The
 * slope's outer edge runs at the reef's angle, not along the swell (user
 * note): narrow up the reef where the wave is already over it, wider down the
 * line where the reef edge lies further in. REEF_DRAW_SLOPE is its reach at
 * the lineup; it eases between MIN and MAX. (Or one long, even taper: REEF_DRAW_TAPER.) */
export const REEF_DRAW_BASIN=5;
export const REEF_DRAW_SLOPE=17,REEF_DRAW_SLOPE_MIN=9,REEF_DRAW_SLOPE_MAX=30;
/** Breaks whose drained water tapers back up to the open sea toward the beach in one long, even gradient: level for
 * `basin` m in front of the trough, then rising to sea level `reach` m out at least (cross-section units; further where
 * its reef's own slope is longer, down the line). As drawn only (wave.ts): its reef's own slope still judges the water
 * over the reef and pulls the paddler in, its takeoff tuned to it (drawn so, Teahupoʻo's tube no longer covered the
 * hands-off takeoff, surf-teahupoo-takeoff-tube.test.ts). Teahupoʻo's rose
 * from 2.7 m down to sea level within ~10 m of its 5 m basin at the takeoff, a block of lowered water walled in by a
 * steep rise in front of the paddler (the user, Oct 31 2026: "its a little extreme can we smooth out the draw down ...
 * so its less severe and steep"; "there should be no block of lower water level ... it should be a tapered gradient
 * 60-80m from the trough of the wave out towards the beach"; then, drawing the curve over a side-on plot of it, level a
 * few metres from the trough and climbing evenly to the sea, "old shape was great it was just too condensed it needed
 * stretching"; out to ~40 m, "i cant see the effect make it 25m"; then "try 20m its barely visible even at 25"; then
 * "lets try 15m im not loving 20": back at sea level 15 m out from the trough). */
export const REEF_DRAW_TAPER:Readonly<Partial<Record<BreakId,{basin:number;reach:number}>>>={teahupoo:{basin:3,reach:19}};
/** The level basin in front of the trough (m): a taper's own (REEF_DRAW_TAPER). */
export const reefDrawBasin=(profile:BreakProfile|undefined)=>(profile?REEF_DRAW_TAPER[profile.id]?.basin:undefined)??REEF_DRAW_BASIN;
/** The lineup along the crest (peak drop-off less the paddle run-up). */
const LINEUP_X=BREAK_ORIGIN-32;
/** (`drawn`: as the water's drawn, a taper's, REEF_DRAW_TAPER; without it, its reef's own.) */
export function reefDrawSlope(profile:BreakProfile|undefined,x:number,drawn=true){
 if(!profile)return REEF_DRAW_SLOPE;
 const taper=drawn?REEF_DRAW_TAPER[profile.id]:undefined;
 const raw=REEF_DRAW_SLOPE+reefSlope(profile.id)*(x-LINEUP_X);
 const slope=Math.max(taper?.reach??0,REEF_DRAW_SLOPE_MIN+(REEF_DRAW_SLOPE_MAX-REEF_DRAW_SLOPE_MIN)*smooth(REEF_DRAW_SLOPE_MIN-6,REEF_DRAW_SLOPE_MAX+6,raw));
 // (In front of a suck's shallow shelf the drained water climbs back up short of it: suck-shelf.ts.)
 const k=suckShelfAlong(profile,x);return k>0?slope+(suckShelf(profile)!.slope-slope)*k:slope;
}
/** Extra flat forewater (cross-section metres) the wave sheet carries while a
 * reef draws, so the drained slope sits well inside the sheet and the coarse
 * surrounding sea can be lowered under it without denting the open sea. */
export const REEF_FOREWATER_REACH=24;
/** The draw-down is a moment in time, not a place on the reef (user notes):
 * the whole wave line draws off evenly as the set reaches the ledge, holds
 * through the takeoff and is gone a few seconds later — by the time the rider
 * is ~40 m down the line. In packet travel (constant-speed clock, waveLifecycle). */
export const REEF_DRAW_ONSET={from:-36,to:-16},REEF_DRAW_RELEASE={from:2,to:22};
/** Where the lineup meets the set (packet travel, metres). Teahupoʻo's paddler
 * sits deep in the slab and meets the face as the lip pitches; elsewhere the
 * face reaches the lineup ~10 m of travel earlier, while the set is still
 * standing up. The envelope and the hesitation shift with it. */
export function reefDrawTiming(profile:BreakProfile|undefined){return profile?.id==='teahupoo'?0:-10;}
/** Draws that set in sooner than the set's hesitation (packet travel, metres). Pipeline's lineup sits 40 m deeper up
 * the peak (TAKEOFF_SPOT_SHIFT, the user Oct 26), where the face meets the paddler ~8-10 m of travel sooner: the reef
 * is drawn out by then, while the set still hesitates on the ledge and the draw lets go where they always did.
 * Teahupoʻo's likewise since its takeoff went 10 m diagonally up the reef (takeoffSpotShift, Oct 30): the face meets
 * the paddler ~12 m of travel sooner. */
const REEF_DRAW_LEAD:Readonly<Partial<Record<BreakId,number>>>={pipeline:-14,teahupoo:-12};
export const reefDrawLead=(profile:BreakProfile|undefined)=>profile?REEF_DRAW_LEAD[profile.id]??0:0;
/** The packet's travel as the set appears (waveLifecycle at time 0): an early draw still starts from a level sea. */
const PACKET_START=-48;
/** Breaks whose drained trough stays for the whole ride instead of releasing
 * after the takeoff (user call: Skeleton Bay and Nias look right drawn all
 * the way down the line). */
export const REEF_DRAW_SUSTAINED:ReadonlySet<BreakId>=new Set<BreakId>(['skeleton-bay','nias']);
export const reefDrawSustained=(profile:BreakProfile|undefined)=>!!profile&&REEF_DRAW_SUSTAINED.has(profile.id);
export function reefDrawEnvelope(travel:number,timing=0,sustained=false,lead=0){
 const onset=smooth(Math.max(PACKET_START,REEF_DRAW_ONSET.from+timing+lead),REEF_DRAW_ONSET.to+timing+lead,travel);
 return sustained?onset:onset*(1-smooth(REEF_DRAW_RELEASE.from+timing,REEF_DRAW_RELEASE.to+timing,travel));
}
/** Seaward drain under a fully drawn trough, m/s at the heaviest reef. */
export const REEF_DRAIN_SPEED=1.8;
/** Extra lip thickness carried by the drained water at the heaviest reef. */
export const REEF_DRAW_LIP=.6;

/** Draw strength of a break: the same all along its wave line. */
export function reefDrawStrength(profile:BreakProfile|undefined){
 return profile?REEF_DRAW[profile.id]??0:0;
}

/** Travel warp for the shoreward packet, keyed to the linear travel clock
 * (metres the packet would have covered at constant speed). The bump is zero
 * at the start and once the lip has thrown, so every timing that follows the
 * break is unchanged: the swell simply runs in faster, then hesitates on the
 * ledge while it stands up. Speed peaks at ~1 + .43·strength on the way in
 * and drops to 1 − .5·strength as the lip begins to feather. */
export const REEF_SURGE={start:-48,peak:-25,end:-5,amplitude:6.67};
export function reefSurge(travel:number,strength:number,timing=0){
 if(strength<=0)return 0;
 const {start,peak,end,amplitude}=REEF_SURGE;
 const bump=travel<=peak+timing?smooth(start+timing,peak+timing,travel):1-smooth(peak+timing,end+timing,travel);
 return amplitude*strength*bump;
}

/** How developed the draw-down is in one crest column: the packet-wide
 * envelope (reefDrawEnvelope), even along the unbroken wave, and gone where
 * the section has collapsed into whitewater. */
export function reefDrawFormation(envelope:number,collapse:number){
 return envelope*(1-collapse);
}

/** Forewater share of the draw (u < 1/7) at `ahead` metres in front of the
 * trough, for a slope reaching `slope` metres (reefDrawSlope): level sea
 * beyond it, one smooth slope down, then a level basin `basin` m wide
 * (reefDrawBasin). */
export function reefForewaterDraw(ahead:number,slope=REEF_DRAW_SLOPE,basin=REEF_DRAW_BASIN){
 return 1-smooth(basin,Math.max(basin+1,slope),ahead);
}

/** Water always left over the reef at the deepest draw (m): the reef draws
 * thin, but there is always water — it never shows dry reef (user note). */
export const REEF_DRAW_FILM=.8;
/** Over a very shallow inside (reef-topography.ts reefInside, Temae's) the trough drains to a thinner sheet
 * over the coral: the reef right under it (user, Oct 2026: make the last section feel shallow). */
export const REEF_DRAW_FILM_INSIDE=.3;
const drawFilm=(profile:BreakProfile,x:number)=>{const k=reefInside(profile.id,x,profile.length);return k>0?REEF_DRAW_FILM+(REEF_DRAW_FILM_INSIDE-REEF_DRAW_FILM)*k:REEF_DRAW_FILM;};
/** Over a very shallow shelf in front of a suck (suck-shelf.ts, Nias's), its own film: thin water over the reef, never
 * dry (the user, Oct 27 2026: "very shallow but not out of the water"). */
const shelfFilm=(profile:BreakProfile,x:number,film:number)=>{const k=suckShelfAlong(profile,x);return k>0?film+(suckShelf(profile)!.film-film)*k:film;};
let bedProfile:BreakProfile|undefined,bedWave=0;
const bedCache=new Map<number,number>();
function seabedAt(profile:BreakProfile,x:number,z:number){
 // (A shelf a suck bares lies along each wave's own pocket line: a new wave, a new bed there.)
 const wave=suckShelf(profile)?breakVariant(profile):0;
 if(profile!==bedProfile||wave!==bedWave){bedProfile=profile;bedWave=wave;bedCache.clear();}
 const key=(x+8192)*16384+(z+8192);let v=bedCache.get(key);
 // (The reef's flat, not the coral heads standing up off it: the trough stays one even drop.)
 // (And a shelf the suck bares, suck-shelf.ts, in the wave's own coordinates.)
 if(v===undefined){if(bedCache.size>=1<<17)bedCache.clear();const s=sampleReef(profile.id,x,z,profile.length);v=Math.max(s.floor??s.height,suckShelfHeight(profile,x,z));bedCache.set(key,v);}
 return v;
}
/** Bilinear seabed height on a 1 m lattice: smooth as the packet moves, cheap on repeat queries. */
function seabed(profile:BreakProfile,x:number,z:number){
 const x0=Math.floor(x),z0=Math.floor(z),fx=x-x0,fz=z-z0;
 const a=seabedAt(profile,x0,z0),b=seabedAt(profile,x0+1,z0),c=seabedAt(profile,x0,z0+1),d=seabedAt(profile,x0+1,z0+1);
 return (a*(1-fx)+b*fx)*(1-fz)+(c*(1-fx)+d*fx)*fz;
}
/** Seabed height (m, negative below sea level) at wave-space x,z. */
export const reefSeabedHeight=(profile:BreakProfile,x:number,z:number)=>seabed(profile,x,z);
/** Largest world-space draw depth the reef allows in one crest column, from
 * the water over the drained basin and slope (troughZ + ahead·zScale is the
 * world Z of a forewater point `ahead` metres in front of the trough). Taken
 * over a window along the crest, so the reef's bumps never print into
 * the drained trough, which stays one even drop along the wave. */
const CAP_AHEAD=[0,3,6,12,18,24],CAP_DX=[-16,-8,0,8,16];
// Contact queries sample many u at one crest x and time: a small ring of
// preallocated slots reuses those without allocating in the frame loop.
const capMemo=Array.from({length:16},()=>({profile:undefined as BreakProfile|undefined,x:NaN,z:NaN,scale:NaN,cap:0}));
let capNext=0;
export function reefDrawSeabedCap(profile:BreakProfile,x:number,troughZ:number,zScale:number,slope=REEF_DRAW_SLOPE){
 for(const m of capMemo)if(m.x===x&&m.z===troughZ&&m.scale===zScale&&m.profile===profile)return m.cap;
 let cap=Infinity;const film=drawFilm(profile,x);
 for(const ahead of CAP_AHEAD){
  const share=reefForewaterDraw(ahead,slope);if(share<=.05)continue;
  for(const dx of CAP_DX)cap=Math.min(cap,Math.max(0,-seabed(profile,x+dx,troughZ+ahead*zScale)-shelfFilm(profile,x+dx,film))/share);
 }
 const slot=capMemo[capNext];capNext=(capNext+1)%capMemo.length;
 slot.profile=profile;slot.x=x;slot.z=troughZ;slot.scale=zScale;slot.cap=cap;
 return cap;
}
