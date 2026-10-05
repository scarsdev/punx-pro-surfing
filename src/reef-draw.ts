/** Reef draw-down: the heavy-reef behaviour seen at Teahupoʻo, Cloudbreak,
 * Pipeline and friends. Deep-water swell arrives quickly, slows as it runs
 * onto the shallow ledge, and its rising face pulls the water off the reef in
 * front of it. The trough sinks below sea level, a waiting paddler sinks with
 * it and is drained out toward the wave, and that water ends up in a thicker,
 * heavier lip. Art-directed values, not a fluid solver.
 */
import type {BreakId,BreakProfile} from './break-profile';
import {sampleReef} from './reef-topography';
const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};

/** 0-1 per break: how hard the reef sucks. The order follows the user's
 * reference list (heaviest first); Pipeline and Cloudbreak sit just under
 * Teahupoʻo (user call); sand and cobble breaks barely draw. */
export const REEF_DRAW:Readonly<Record<BreakId,number>>={
 teahupoo:1,cloudbreak:.92,nias:.72,pipeline:.95,'skeleton-bay':.62,hts:.62,temae:.66,
 'desert-point':0,'g-land':.36,macaronis:.32,snapper:.34,sunset:0,waimea:0,jbay:0,duranbah:0,lowers:0,
};

/** Trough depth below sea level at full draw, as a share of the local wave height. */
export const REEF_DRAW_DEPTH=.42;
/** Share of the face height (from the trough up) that stretches down with the
 * trough. The extra depth is a steep scoop at the base of the wave — the
 * "step" in the Teahupoʻo references — while the riding line and the lip above
 * it keep their authored shape. */
export const REEF_DRAW_SCOOP=.3;
/** Forewater shape, in metres ahead of the trough (cross-section units): one
 * clean, nearly linear slope from the open sea (beyond SLOPE) down to a level
 * basin in front of the face (within BASIN) — the flat dark trough at the base
 * in the references, where bottom turns keep their usual flat water. The slope
 * leaves the open sea at full grade, so the sheet never rises before it drops. */
export const REEF_DRAW_SLOPE=34;
export const REEF_DRAW_BASIN=6;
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
export function reefDrawEnvelope(travel:number,timing=0){
 return smooth(REEF_DRAW_ONSET.from+timing,REEF_DRAW_ONSET.to+timing,travel)*(1-smooth(REEF_DRAW_RELEASE.from+timing,REEF_DRAW_RELEASE.to+timing,travel));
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
 * trough: level sea beyond the slope, a clean slope down (at full grade where
 * it leaves the open sea, easing into the basin), then a level basin. */
export function reefForewaterDraw(ahead:number){
 const t=Math.max(0,Math.min(1,(ahead-REEF_DRAW_BASIN)/(REEF_DRAW_SLOPE-REEF_DRAW_BASIN)));
 return 1-t*t;
}

/** Water always left over the reef at the deepest draw (m): the reef draws
 * thin, but there is always water — it never shows dry reef (user note). */
export const REEF_DRAW_FILM=.8;
let bedProfile:BreakProfile|undefined;
const bedCache=new Map<number,number>();
function seabedAt(profile:BreakProfile,x:number,z:number){
 if(profile!==bedProfile){bedProfile=profile;bedCache.clear();}
 const key=(x+8192)*16384+(z+8192);let v=bedCache.get(key);
 if(v===undefined){if(bedCache.size>=1<<17)bedCache.clear();v=sampleReef(profile.id,x,z,profile.length).height;bedCache.set(key,v);}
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
export function reefDrawSeabedCap(profile:BreakProfile,x:number,troughZ:number,zScale:number){
 for(const m of capMemo)if(m.x===x&&m.z===troughZ&&m.scale===zScale&&m.profile===profile)return m.cap;
 let cap=Infinity;
 for(const ahead of CAP_AHEAD){
  const share=reefForewaterDraw(ahead);if(share<=.05)continue;
  for(const dx of CAP_DX)cap=Math.min(cap,Math.max(0,-seabed(profile,x+dx,troughZ+ahead*zScale)-REEF_DRAW_FILM)/share);
 }
 const slot=capMemo[capNext];capNext=(capNext+1)%capMemo.length;
 slot.profile=profile;slot.x=x;slot.z=troughZ;slot.scale=zScale;slot.cap=cap;
 return cap;
}
