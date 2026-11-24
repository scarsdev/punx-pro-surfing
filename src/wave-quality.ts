import type {BreakId,BreakSection} from './break-profile';

/** Not every wave is a good one (user, Nov 6 2026: "every wave is near perfect every time. We need to have a % of waves
 * that are lower quality and perhaps even some waves at perfect locations that dont barrel"; then "make 2% mushy, 2%
 * close-outish, 2% no barrel"). A wave's quality is rolled from its variant alone, so a heat's shared wave N, a replay
 * and the wave sheet's workers all build the same one. Without a variant (tests, tools, demo rides) every wave is
 * clean, as authored.
 * - mushy: a soft, slow in-between wave, smaller, its sections weaker, lumpy, backing off into crumbling foam;
 * - closeout: close-outish, lined up long, fast and walling, and it shuts down early (break-profile.ts closeoutSections);
 * - noBarrel: full size but it never throws: a sloping wall with a crumbling lip, as Lowers' (wave.ts CRUMBLE). */
export type WaveQuality='clean'|'mushy'|'closeout'|'noBarrel';
export const WAVE_QUALITY={
 /** Share of all waves each comes up on (the rest are clean). */
 chance:{mushy:.02,closeout:.02,noBarrel:.02},
 /** A soft, slow wave: its size (x the swell), how far its sections depart from a neutral wave (as a paced stretch's
  * strength), its peel (x), its lumps (as PacingStretch.wonky), and its crumbling stretches: how many, how long (m), the
  * ride window (progress) they fall in, the clean gap between them (m), and the crumble's shape (break-pacing.ts
  * PACING_DEFAULTS.crumble). Its face eases in and out over at least `run` m (break-pacing.ts NATURAL). */
 mushy:{size:[.78,.9] as const,strength:.45,pace:.86,wonky:.12,
  /** Then each key x this: a mushy wave is softer all over, never stronger (a section under a neutral wave's stays under it). */
  soften:{projection:.85,hollow:.8,pitch:.85,wall:.92,steepness:.92},
  crumbles:{count:[1,2] as const,width:[20,36] as const,window:[.15,.88] as const,gap:30,edge:8,run:35,
   shape:{pace:1.2,height:.86,wall:.45,steepness:.55,projection:.4,hollow:0,pitch:.2,box:0}},
  label:'Mushy · it backs off and crumbles: pump, cut back to the power'},
 /** Close-outish: it lines up from `from` (progress, over `ease` of it): its peel this much faster, its wall taller and
  * standing up (adds); then it shuts down `at` m into the ride (within `window`, progress): a closeout (CLOSEOUTS). */
 closeout:{pace:1.22,from:[.06,.2] as const,height:1.05,wall:.08,steepness:.06,at:[110,230] as const,window:[.15,.7] as const,
  /** Breaks never close-outish (besides those whose waves all end shutting down, or roll their own closeouts: break-profile.ts
   * breakWaveQuality): Nias runs like a point, no closeouts (the user, Oct 27 2026). */
  never:['nias'] as readonly BreakId[],
  label:'Closeout set · it lines up long and fast: make what you can before it shuts'},
 /** No barrel: its sections capped (smoothly, over `soft`) to an open wall's: no throw, no hollow, a sloping face; its
  * peel (x); its heavy lip's and reef suck's share kept; the final hollow under the tube (surf-barrel.ts forms one
  * over .15); and the performance wave's settings it surfs by (initial-breaks.ts performance: Lowers). */
 noBarrel:{caps:{projection:.55,hollow:.1,pitch:.42,box:.04,wall:.72,steepness:.8},soft:.08,pace:.92,heavy:.3,suck:.35,hollow:.1,
  performance:{hollow:.06,throw:.34,plume:.6,white:{pour:1}},
  label:'it won’t barrel: a fat wall, draw out your turns and hit the lip'},
};
/** A well-mixed 0-1 number from a wave's variant (independent of break-pacing.ts waveCharacterHash). */
function qualityHash(variant:number){
 let h=(variant^0x5bd1e995)>>>0;h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);h^=h>>>16;
 return (h>>>0)/4294967296;
}
/** This wave's quality, from its variant alone (0: clean, as authored). A break may not take it (break-profile.ts
 * breakWaveQuality). */
export function waveQuality(variant:number):WaveQuality{
 if(!variant)return 'clean';
 const u=qualityHash(variant),c=WAVE_QUALITY.chance;
 return u<c.mushy?'mushy':u<c.mushy+c.closeout?'closeout':u<c.mushy+c.closeout+c.noBarrel?'noBarrel':'clean';
}
const NAMES:Record<string,WaveQuality>={clean:'clean',mushy:'mushy',mush:'mushy',closeout:'closeout',closeoutish:'closeout','close-outish':'closeout',nobarrel:'noBarrel','no-barrel':'noBarrel',fat:'noBarrel'};
/** Review: `?wavequality=mushy|closeout|nobarrel|clean` gives every random takeoff that quality (break-profile.ts
 * rideWaveVariant). (`?quality=` is the graphics setting.) */
export function forcedWaveQuality():WaveQuality|undefined{
 const search=(globalThis as {location?:{search?:string}}).location?.search;if(!search)return undefined;
 return NAMES[new URLSearchParams(search).get('wavequality')?.toLowerCase()??''];
}
/** One wave's rolled particulars: its size, lumps' phase, crumbling stretches (progress) and where it shuts (progress). */
export interface QualityRoll {kind:WaveQuality;size:number;phase:number;crumbles:readonly {centre:number;half:number}[];closeout?:number}
function random(seed:number){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
/** `length`: the break's standard ride (m), the measure its sections are laid in. */
export function rollWaveQuality(kind:WaveQuality,id:BreakId,seed:number,variant:number,length:number):QualityRoll{
 let idHash=7;for(let i=0;i<id.length;i++)idHash=Math.imul(idHash,31)+id.charCodeAt(i)|0;
 const rng=random((seed*2654435761+variant*2246822519+idHash)>>>0),roll:QualityRoll={kind,size:1,phase:rng()*Math.PI*2,crumbles:[]};
 if(kind==='mushy'){
  const m=WAVE_QUALITY.mushy,c=m.crumbles,out:{centre:number;half:number}[]=[];
  roll.size=m.size[0]+rng()*(m.size[1]-m.size[0]);
  const count=c.count[0]+Math.floor(rng()*(c.count[1]-c.count[0]+1));
  for(let tries=0;out.length<count&&tries<30;tries++){
   const half=(c.width[0]+rng()*(c.width[1]-c.width[0]))/2/length,centre=c.window[0]+half+rng()*Math.max(0,c.window[1]-c.window[0]-half*2);
   if(out.some(o=>Math.abs(o.centre-centre)<o.half+half+c.gap/length))continue;
   out.push({centre,half});
  }
  roll.crumbles=out.sort((a,b)=>a.centre-b.centre);
 }
 if(kind==='closeout'){const c=WAVE_QUALITY.closeout,metres=c.at[0]+rng()*(c.at[1]-c.at[0]);roll.closeout=clamp(metres/length,c.window[0],c.window[1]);}
 return roll;
}
/** The peel keeps its authored timing through the takeoff (as break-profile.ts PEEL_SURGES do): an A-frame's fold is set
 * to its peak's pace (reef-topography.ts A_FRAME_AXIS), and the curl stands where it always does as the rider gets up.
 * A wave's peel changes ease in over this (progress). */
export const QUALITY_PEEL_FROM=[.04,.14] as const;
/** A smooth minimum of v and cap over ±k (no kink where a section crosses the cap). */
function softCap(v:number,cap:number,k:number){const gap=Math.max(k-Math.abs(v-cap),0);return Math.min(v,cap)-gap*gap/(4*k);}
/** The name before a label's " · ": the stretch's place (Pipeline, Kirra, ...). */
const place=(label:string)=>label.split(' · ')[0];
/** The wave's section at progress q with its quality laid over (in place). Whole-wave changes are uniform along it
 * and the crumbles' faces ease over their natural run, so its size and face keep no corners (break-pacing.ts NATURAL). */
export function shapeWaveQuality(roll:QualityRoll,s:BreakSection,q:number,length:number):BreakSection{
 if(roll.kind==='clean')return s;
 if(roll.kind==='mushy'){
  const m=WAVE_QUALITY.mushy,k=m.strength,peel=smooth(QUALITY_PEEL_FROM[0],QUALITY_PEEL_FROM[1],q);
  for(const key of ['projection','hollow','pitch','wall','steepness'] as const){const v=s[key];s[key]=Math.max(0,(v>.75?.75+(v-.75)*k:v)*m.soften[key]);}
  s.box*=k;s.height*=roll.size;s.pace*=1+(m.pace-1)*peel;
  // Lumpy: the same correlated wobble a wonky stretch has (break-pacing.ts), its own phase.
  const x=q*length,n=Math.sin(x/23+roll.phase)*.5+Math.sin(x/41+roll.phase*1.7)*.32+Math.sin(x/67+roll.phase*2.3)*.18,w=m.wonky;
  s.height*=1+w*.6*n;s.wall=clamp(s.wall+w*n,0,1);s.steepness=clamp(s.steepness+w*.8*n,0,1);s.pace*=1-w*.5*n*peel;
  // Crumbling stretches: the lip spills foam (wave.ts whitewater), the face lying down over its natural run.
  const c=m.crumbles,t=c.shape,edge=c.edge/length;
  for(const o of roll.crumbles){
   const d=Math.abs(q-o.centre),foam=1-smooth(Math.max(0,o.half-Math.max(o.half*.4,edge)),o.half,d);
   const run=Math.max(c.run/length,o.half*.8),face=1-smooth(Math.max(0,o.half-run/2),o.half+run/2,d);
   if(foam<=0&&face<=0)continue;
   for(const key of ['pace','projection','hollow','pitch','box'] as const)s[key]=mix(s[key],t[key],foam);
   s.height*=mix(1,t.height,face);s.wall=mix(s.wall,Math.min(s.wall,t.wall),face);s.steepness=mix(s.steepness,Math.min(s.steepness,t.steepness),face);
   s.whitewater=Math.max(s.whitewater??0,foam);s.whitewaterFace=Math.max(s.whitewaterFace??s.whitewater??0,face);
   if(foam>.5)s.label=m.label;
  }
  return s;
 }
 if(roll.kind==='closeout'){
  const c=WAVE_QUALITY.closeout,up=smooth(c.from[0],c.from[1],q);
  s.pace*=1+(c.pace-1)*up;s.height*=c.height;s.wall=Math.min(1,s.wall+c.wall);s.steepness=Math.min(1,s.steepness+c.steepness);
  if(up>.5&&q<(roll.closeout??1))s.label=`${place(s.label)} · ${c.label.split(' · ')[1]}`;
  return s;
 }
 const b=WAVE_QUALITY.noBarrel;
 for(const [key,cap] of Object.entries(b.caps) as [keyof typeof b.caps,number][])s[key]=softCap(s[key],cap,b.soft);
 s.pace*=1+(b.pace-1)*smooth(QUALITY_PEEL_FROM[0],QUALITY_PEEL_FROM[1],q);
 if(s.heavy!==undefined)s.heavy=1+(s.heavy-1)*b.heavy;
 s.suck=(s.suck??1)*b.suck;
 s.label=`${place(s.label)} · ${b.label}`;
 return s;
}
