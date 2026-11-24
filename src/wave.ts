/** Original, art-directed plunging-wave surface. Metres; X along crest, +Z shoreward.
 * A folded cross-section, not a heightfield or a fluid simulation.
 * The same evaluator drives geometry and any future surface queries.
 */
import {SHOREBREAK,hasBreakPacing} from './break-pacing';
import {WAVE_FORK,forkBranchWeight,forkOffset,type WaveFork} from './wave-fork';
import {CREST_BEND,crestBendArcExcess,crestBendFor,crestBendOffset,crestBendSlope} from './crest-bend';
import {CLOSEOUTS,SECTION_HEIGHT_CAP,TEAHUPOO_PASS,teahupooPass,teahupooRunOut,crestAt,hardShoreClip,wrapSwellDistance,breakPeelPosition,breakPeelTime,breakPosition,breakProgress,breakVariant,sampleBreak,type BreakId,type BreakProfile,type BreakSection,breakShapeVersion,breakShoreZ,breakWaveQuality,wavePerformance} from './break-profile';
import {WAVE_QUALITY} from './wave-quality';
import {breakCueAt,cueFormation,type BreakCue} from './break-cues';
import {LINE_SECTIONS,lineBreakFront,lineLeadAt,lineSectionShapeAt,lineSections,sectionBreaker,sectionLeadAt,shoalExtent,lineSectionKind,wedgeStackAt,type BreakFront,type LineSection} from './line-sections';
import {conditionBaseShape,conditionLocalShape,isNeutralSession,normalizeSessionConditions,breakArchetype,sessionSurfaceOffset,type SessionConditions} from './surf-session-conditions';
import type {BoardId} from './surf-quiver';
import {REEF_BACK_PLATEAU,REEF_BACK_REACH,REEF_BACK_SHOULDER_TAPER,reefLipLead,reefThrowLead,REEF_DRAW_DEPTH,REEF_DRAW_LIP,REEF_FOREWATER_REACH,reefBackFullness,reefDrawSlope,reefDrawFormation,reefDrawBasin,reefDrawSeabedCap,reefDrawEnvelope,reefDrawLead,reefDrawStrength,reefDrawSustained,reefDrawTiming,reefForewaterDraw,reefSurge} from './reef-draw';
import type {SurfPlaystyle} from './surf-playstyle';
import {poolCrossDisplaceAll,poolCrossFrames} from './wave-pool-wedge';
const poolCross={y:0,lx:0,lz:0};
import {ROUND_TUBE,roundTubeLook,roundTubeShape} from './round-tube';
export interface WaveShapeSettings { height: number; steepness: number; incomingSteepness:number; throw: number; thickness: number; speed: number; hollow:number; waveSpeed:number; barrelRoundness?:number; wallVariance?:number;
 /** Where a slowing peel narrows the throw (PEEL_THROW): the tube's floor comes in with it, so the lip still lands in front of the face (1 = authored). */
 tubeWidth?:number }
export interface SecretWave {origin:number;epoch:number;offset:number;seed:number;sectionScale?:number;boardSpeedScale?:number}
export interface WaveSettings extends WaveShapeSettings {
 /** ROUND TUBE (round-tube.ts, ?barrel=round): the round O tube and thick lip prototype. */
 roundTube?:boolean;
 /** NATURAL CREST (?crest=natural): the lip breaking up as it nears the curl, untouched out on the shoulder. */
 naturalCrest?:boolean;
 profile?:BreakProfile;secret?:SecretWave;conditions?:Readonly<SessionConditions>;equipment?:BoardId;playstyle?:SurfPlaystyle;conditionRecipe?:WaveShapeSettings;conditionKey?:string;
 /** This ride's wave (break-profile.ts setBreakVariant), kept so a replay rebuilds it. */waveVariant?:number;
 /** The inside branch of a forking wave (wave-fork.ts): its crest bends off from the split. */fork?:WaveFork
 /** The wave pool's wave (main.ts ?venue=wave-pool, no break profile): its wedge comes in on every wave
  * (wave-pool-wedge.ts). */pool?:boolean}
export const defaults: WaveSettings = { height: 4.2, steepness: 0.75, incomingSteepness:.75, throw: 2.8, thickness: 0.35, speed: 1.6, hollow:.75, waveSpeed:18 };
// Shared riding pace: give linked turns time to reconnect with the pocket,
// while the full wave travels faster toward shore. Shape-study defaults stay available.
export const ridingDefaults: WaveSettings = {...defaults, speed:5, waveSpeed:24};
const shapeKeys=['height','steepness','incomingSteepness','throw','thickness','speed','hollow','waveSpeed','barrelRoundness','wallVariance'] as const;
/** Omitted shape values use the location preset; explicit zero selects almond. */
export function waveBarrelRoundness(s:WaveSettings,sectionBox=1){
 if(s.secret)return 1;
 if(Number.isFinite(s.barrelRoundness))return Math.max(0,Math.min(1,s.barrelRoundness!));
 // (Beran "draws like Teahupoo": its boxy sections round into the same oval tube, the lip thrown wide. Pipeline's
 // barrels too (user, Oct 2026, of its 15 m throw on an 8 m face: "yes make more rounded"): one oval about as wide as
 // it is tall, with no corner where the face turns over into the lip.)
 const id=s.profile?.id;
 return id==='skeleton-bay'?1:id==='teahupoo'||id==='pipeline'?smooth(.6,.85,sectionBox):id==='beran'?smooth(.3,.75,sectionBox):0;
}
/** 25% retains the original small surface variations; higher values add broad lumps. */
export function waveWallVariance(s:WaveShapeSettings){
 return Number.isFinite(s.wallVariance)?Math.max(0,Math.min(1,s.wallVariance!)):.25;
}
const resolvedSessionWaves=new WeakMap<WaveSettings,{conditions:Readonly<SessionConditions>;profile:BreakProfile|undefined;recipe:WaveShapeSettings|undefined;key:string|undefined}>();
function markResolvedSessionWave(s:WaveSettings,c:Readonly<SessionConditions>){resolvedSessionWaves.set(s,{conditions:c,profile:s.profile,recipe:s.conditionRecipe,key:s.conditionKey});}
const conditionKey=(c:Readonly<SessionConditions>)=>`${c.seed}|${c.waveIndex}|${c.swellSize}|${c.swellPeriod}|${c.swellDirection}|${c.tide}|${c.wind}|${c.windStrength}|${c.variability}|${c.currentStrength}`;
const sessionCache=new WeakMap<WaveSettings,{conditions:Readonly<SessionConditions>;profile:BreakProfile|undefined;base:WaveSettings;resolved:WaveSettings}>();
/** Resolve once at session setup for consumers that read height/speed directly.
 * Surface/contact entry points also resolve defensively. The returned snapshot
 * is idempotent and retains conditions for deterministic rip/chop sampling. */
export function resolveSessionWaveSettings(s:WaveSettings):WaveSettings{
 if(!s.conditions)return s;
 const cached=resolvedSessionWaves.get(s);
 // main.ts intentionally reuses its settings object. Restoring a raw recipe or
 // changing the break invalidates the resolved marker even if the immutable
 // conditions snapshot itself is unchanged.
 if(cached&&cached.conditions===s.conditions&&cached.profile===s.profile&&cached.recipe===s.conditionRecipe&&cached.key===s.conditionKey)return s;
 const hit=sessionCache.get(s);
 if(hit&&hit.conditions===s.conditions&&hit.profile===s.profile&&hit.base.equipment===s.equipment&&hit.base.playstyle===s.playstyle&&hit.base.secret===s.secret&&shapeKeys.every(k=>hit.base[k]===s[k]))return hit.resolved;
 const c=normalizeSessionConditions(s.conditions),key=conditionKey(c)+'|'+breakArchetype(s.profile?.id);
 // Provenance travels with JSON/structuredClone recordings. A copied resolved
 // wave must not multiply swell size or tide for a second time on replay.
 if(s.conditionRecipe&&s.conditionKey===key){markResolvedSessionWave(s,s.conditions);return s;}
 const base=s.conditionRecipe?{...s,...s.conditionRecipe,conditionRecipe:undefined,conditionKey:undefined}:s;
 if(isNeutralSession(c)&&!s.conditionRecipe){markResolvedSessionWave(s,s.conditions);return s;}
 const recipe=Object.fromEntries(shapeKeys.map(k=>[k,base[k]])) as unknown as WaveShapeSettings;
 const resolved={...conditionBaseShape(base,c,breakArchetype(s.profile?.id)),conditions:c,conditionRecipe:recipe,conditionKey:key};
 markResolvedSessionWave(resolved,c);sessionCache.set(s,{conditions:s.conditions,profile:s.profile,base:{...s},resolved});return resolved;
}
/** How far a fat section softens the wave (share removed at full weight). */
export const FAT_SECTION={hollow:.55,steepness:.3,throw:.45};
/** How far an authored section of a break with its own pacing
 * (break-pacing.ts) may soften the session's wave below its own shape:
 * steepness and hollow (absolute), the lowest hollow, and the least share of
 * its throw. Sections used to only strengthen it, so every turn wall stayed a
 * barrel and each wave read as the same near-perfect wall (user, 6 Oct 2026).
 * The other breaks still only strengthen it. */
export const SECTION_SOFTEN={steepness:.28,hollow:.5,hollowFloor:.15,projection:.5};
/** A performance wave's crumbling crest (initial-breaks.ts: Lowers; the user's Trestles clips): where it is under
 * the tube (local hollow from `hollow[0]`, fully by `hollow[1]` down), the crest tips over and lands on the face
 * `fall` of the usual way down and `reach` of the usual way out (onto the face, not out over it), the face keeping
 * its slope (its base `troughOut` wave heights out past the lip, its
 * lower handle `faceMid` of the way out at that share of the height) instead of standing up into a barrel wall. */
export const CRUMBLE={hollow:[.3,.15] as const,fall:.5,reach:.45,troughOut:.55,faceMid:[.45,.35] as const};
/** The slowest a secret giant wave peels over a break with authored pacing
 * (its very slow stretches left the bonus rider stranded on the shoulder). */
export const SECRET_PACE_FLOOR=.85;
/** Whitewater (break-pacing.ts): the wave's broken, no face to speak of, no barrel. */
export const WHITEWATER_SHAPE={steepness:.3,throw:.2};
/** Its foam: how far ahead of the break (m) the section is already spilling,
 * and the face band (u) the spill covers below the crest. */
export const WHITEWATER_FOAM={ahead:60,face:[.16,.24] as const};
/** The lip's throw follows the peel speed (user): where this wave peels faster
 * than authored (break-profile.ts peelChange: racing sections, peel surges)
 * the lip pitches out longer and thinner; where it slows the throw narrows and
 * the lip hangs a little heavier. Share of the speed change, then bounds. */
export const PEEL_THROW={throw:.5,throwSlow:1.2,thickness:.5,throwRange:[.72,1.28] as const,thicknessRange:[.75,1.15] as const};
export const peelThrowScale=(change:number)=>Math.max(PEEL_THROW.throwRange[0],Math.min(PEEL_THROW.throwRange[1],1+(change>1?PEEL_THROW.throw:PEEL_THROW.throwSlow)*(change-1)));
export const peelThicknessScale=(change:number)=>Math.max(PEEL_THROW.thicknessRange[0],Math.min(PEEL_THROW.thicknessRange[1],1-PEEL_THROW.thickness*(change-1)));
const localCache=new WeakMap<WaveSettings,{profile:BreakProfile;variant:number;version:number;base:WaveShapeSettings;values:Map<number,{shape:WaveShapeSettings;section:BreakSection;cue:BreakCue|undefined;stack?:{share:number;lumps:number}}>}>();
/** A section's height under its break's cap (SECTION_HEIGHT_CAP): a smooth minimum over the last metre, never below
 * the session's own swell. */
function cappedSectionHeight(height:number,session:number,id:BreakId){
 const limit=SECTION_HEIGHT_CAP[id];if(limit===undefined)return height;
 const cap=Math.max(limit,session),k=1,gap=Math.max(k-Math.abs(height-cap),0);
 return Math.min(height,cap)-gap*gap/(4*k);
}
function localSection(s:WaveSettings,x:number){
 const profile=s.profile!;let c=localCache.get(s);
 const variant=breakVariant(profile),version=breakShapeVersion(profile);
 if(!c||c.profile!==profile||c.variant!==variant||c.version!==version||shapeKeys.some(k=>c!.base[k]!==s[k])){
  c={profile,variant,version,base:{...s},values:new Map()};localCache.set(s,c);
 }
 const hit=c.values.get(x);if(hit)return hit;
 // The bonus wave stretches the selected break's real authored sections,
 // leaving enough runout for the faster board without reaching its shore finish.
 const sectionX=s.secret?s.secret.origin+(x-s.secret.origin)*(s.secret.sectionScale??1):x;
 const section=sampleBreak(profile,breakProgress(profile,sectionX));
 // Skeleton Bay carries a heavier outer sheet; the inner riding corridor stays unchanged.
 // Sections strengthen the authored tube; with authored pacing they also
 // soften it (within SECTION_SOFTEN) into open walls for turns and airs, and a
 // performance wave's (initial-breaks.ts: Lowers) further, under the tube. The
 // secret giant wave keeps only the strengthening, and never peels slower
 // than SECRET_PACE_FLOOR: it is a bonus barrel ride.
 // (A wave that isn't a good one, wave-quality.ts, softens as a paced break's does; one that won't barrel surfs as a
 // performance wave.)
 const quality=s.secret?'clean':breakWaveQuality(profile),paced=hasBreakPacing(profile.id),perf=wavePerformance(profile),soft=(paced||perf||quality!=='clean')&&!s.secret?1:0,pace=paced&&s.secret?Math.max(SECRET_PACE_FLOOR,section.pace):section.pace;
 const hollowFloor=perf?perf.hollow:Math.max(SECTION_SOFTEN.hollowFloor,s.hollow-SECTION_SOFTEN.hollow);
 const value:{section:BreakSection;cue:BreakCue|undefined;shape:WaveShapeSettings;stack?:{share:number;lumps:number}}={section,cue:s.secret?undefined:breakCueAt(profile,x),shape:{height:cappedSectionHeight(s.height*section.height,s.height,profile.id),
  steepness:Math.min(1,Math.max(s.steepness-SECTION_SOFTEN.steepness*soft,s.steepness+section.steepness-.75)),
  incomingSteepness:Math.min(1,Math.max(s.incomingSteepness-SECTION_SOFTEN.steepness*soft,s.incomingSteepness+section.wall-.75)),
  throw:s.throw*Math.max(soft?perf?.throw??SECTION_SOFTEN.projection:1,section.projection),thickness:s.thickness*Math.max(1,.8+.4*section.pitch)*(profile.id==='skeleton-bay'&&!s.secret?2.2:1),
  speed:s.speed*pace,hollow:Math.min(1,Math.max(soft?hollowFloor:s.hollow,s.hollow+section.hollow-.75)),waveSpeed:s.waveSpeed,barrelRoundness:s.barrelRoundness,wallVariance:s.wallVariance}};
 // The shorebreak's thick lip (break-pacing.ts SHOREBREAK).
 const shore=s.secret?0:section.shorebreak??0;if(shore>0)value.shape.thickness*=1+(SHOREBREAK.thickness-1)*shore;
 // A heavy wave's lip (break-pacing.ts): the secret wave keeps it too, as it keeps every strengthening.
 const heavy=section.heavy??1;if(heavy!==1)value.shape.thickness*=heavy;
 // A fork's inside branch: hollower, thicker and a little smaller past the split.
 const branch=s.fork?forkBranchWeight(s.fork,x):0;
 if(branch>0){const v=value.shape,b=WAVE_FORK.branch;v.height*=1+(b.height-1)*branch;v.hollow=Math.min(1,v.hollow+b.hollow*branch);v.throw*=1+(b.throw-1)*branch;v.thickness*=1+(b.thickness-1)*branch;}
 const white=s.secret?0:section.whitewater??0;
 // (The face broadens and stands up again over the crumble's long natural edge, whitewaterFace, not the foam's.)
 const whiteFace=s.secret?0:section.whitewaterFace??white;
 if(white>0){const v=value.shape;v.hollow*=1-white;v.throw*=1-(1-WHITEWATER_SHAPE.throw)*white;}
 if(whiteFace>0){const v=value.shape;v.steepness+=(Math.min(v.steepness,WHITEWATER_SHAPE.steepness)-v.steepness)*whiteFace;v.incomingSteepness+=(Math.min(v.incomingSteepness,WHITEWATER_SHAPE.steepness)-v.incomingSteepness)*whiteFace;}
 // A fat section (per-wave, break-profile.ts waveMoods) is the one place the
 // wave may soften below its authored shape: less hollow, a less vertical
 // face, and a thinner, tighter throw.
 const fat=section.fat??0;
 if(fat>0){const v=value.shape;v.hollow*=1-FAT_SECTION.hollow*fat;v.steepness*=1-FAT_SECTION.steepness*fat;v.incomingSteepness*=1-FAT_SECTION.steepness*.6*fat;v.throw*=1-FAT_SECTION.throw*fat;}
 const change=section.peelChange??1;
 if(change!==1){const v=value.shape,k=peelThrowScale(change);v.throw*=k;v.thickness*=peelThicknessScale(change);if(k<1)v.tubeWidth=k;}
 // A closeout section (break-profile.ts CLOSEOUTS) dumps a thick, short lip.
 const close=section.closeout??0;
 if(close>0){const v=value.shape;v.throw*=1+(CLOSEOUTS.throw-1)*close;v.thickness*=1+(CLOSEOUTS.thickness-1)*close;}
 // A section down the line (line-sections.ts): its shoal's breaker. A peak plunges round and hollow (its
 // barrel entered from behind the peak is a backdoor barrel); a bank throws thick and fast.
 const line=s.secret?undefined:lineSectionShapeAt(waveLineSections(s),x);
 if(line){
  // (A joined fast section's racing tube keeps a tube: line-sections.ts sectionBreaker.)
  const k=LINE_SECTIONS.kinds[line.section.kind],b=sectionBreaker(line.section),w=line.weight,v=value.shape;
  v.throw*=1+(b.throw-1)*w;v.thickness*=1+(b.thickness-1)*w;v.hollow=Math.min(1,Math.max(0,v.hollow+b.hollow*w));
  if(line.section.kind==='backdoor')v.steepness=Math.min(1,v.steepness+.15*w);
  const steep=lineSectionKind(line.section.kind).steep;
  if(steep){v.steepness=Math.min(1,v.steepness+steep*w);v.incomingSteepness=Math.min(1,v.incomingSteepness+steep*w);}
  const marked:BreakSection={...section,backdoor:Math.max(section.backdoor??0,line.section.kind==='backdoor'?w:0)};
  if(w>.5)marked.label=k.label;
  value.section=marked;
 }
 // A wedge stacks the wave taller, lumpy, in a mound round its peak (as it stands once it pops up: waveColumn), its
 // metres the swell's share, whatever the section under it (a wedge on a double-up stacks no higher than on a wall).
 const stack=s.secret?undefined:wedgeStackAt(waveLineSections(s),x,s.height);
 if(stack&&stack.metres>0){value.shape.height+=stack.metres;value.stack={share:stack.metres/value.shape.height,lumps:stack.lumps};}
 // A wave that won't barrel (wave-quality.ts) stays under the tube whatever is laid on it.
 if(quality==='noBarrel')value.shape.hollow=Math.min(value.shape.hollow,WAVE_QUALITY.noBarrel.hollow);
 if(c.values.size>=4096)c.values.clear();c.values.set(x,value);return value;
}
/** Shared local settings for rendering, water contact and gameplay queries. */
export function localWaveSettings(s:WaveSettings,x:number):WaveShapeSettings{s=resolveSessionWaveSettings(s);const shape=s.profile?localSection(s,x).shape:s;if(!s.conditions)return shape;const local=conditionLocalShape(shape,x,s.conditions);return {height:local.height,steepness:local.steepness,incomingSteepness:local.incomingSteepness,throw:local.throw,thickness:local.thickness,speed:local.speed,hollow:local.hollow,waveSpeed:local.waveSpeed,barrelRoundness:local.barrelRoundness,wallVariance:local.wallVariance,tubeWidth:local.tubeWidth};}
export function localWavePitch(s:WaveSettings,x:number){return 1;}
export function waveOpportunity(x:number,time:number,s:WaveSettings){
 if(!s.profile)return {kind:undefined,strength:0};
 const state=waveLifecycle(time,s),cue=localSection(s,x).cue;
 return {kind:cue?.kind,strength:cueFormation(cue,breakDistance(x,state.peelTime,s),state.breaking)};
}
export function barrelDimensions(s:WaveSettings,x?:number){
 s=resolveSessionWaveSettings(s);if(x!==undefined)s=localWaveSettings(s,x);
 const hollow=Math.max(0,Math.min(1,s.hollow));
 const depth=Math.max(3,s.height*(1.25+2.25*hollow));
 // Gameplay clearance: low steepness is a broad round tube; high steepness
 // stands the wall upright without returning to the old pinched cavity.
 const roundness=1-Math.max(0,Math.min(1,(s.steepness-.25)/.75));
 const room=1.08+.18*roundness;
 return {depth,projection:s.throw*(s.height/4.2)*(.8+.4*hollow)*room,contact:4,closure:4+depth,closureLength:Math.max(4,depth*.9)};
}
// Smooth, bounded agitation envelope; independent from filling the cavity.
export function barrelTurbulence(distance:number,s:WaveSettings){
 const b=barrelDimensions(s);
 return smooth(b.contact,b.closure+b.closureLength,distance);
}
/** Authored visual intensity: impact maximum, descending over the first 20 m. */
export function whitewaterEnergy(metresBehindImpact:number){
 const impact=smooth(0,20,metresBehindImpact),settling=smooth(20,80,metresBehindImpact);
 return {spray:1.65-.65*impact-.8*settling,roller:1.3-.3*impact-.3*settling};
}
/** The giant shoulder begins pitching well before the fully enclosed tube. */
export const GIANT_LIP_LEAD=55;
export function giantLipAngle(distance:number){return Math.acos(-.68)*Math.pow(smooth(-GIANT_LIP_LEAD,4,distance),1.25);}
/** Height rolls away over a whole big-set shoulder. This is deliberately much
 * longer than the 55 m lip pitch: a standing wall can be tall without folding. */
export function giantShoulderScale(distance:number){
 const t=Math.max(0,Math.min(1,(-distance-20)/400));
 return 1-.7*t*t*t*(t*(t*6-15)+10);
}
/** Big-wave bays whose set walls up across the whole bay (Waimea, user Oct 2026: it read as a 4 ft wave,
 * "Waimea bay walls stretch full height across the whole bay"). Ahead of the curl the unbroken shoulder
 * tapers to `floor` of its height by `reach` m (elsewhere it eases to 30% within 130 m), and its face stands
 * steep for `steep` m ahead of the curl, then leans back into a sloping swell face over the next 60 m
 * (elsewhere it rounds into a swell 12-70 m out): `lean` is that face's incoming scale at least (2 lays a 5 m
 * Waimea's shoulder back to ~44° mid-face, 1 to ~63°; its curl stands ~65-68°). Not a cliff: 88% of the height held 420 m out, standing
 * steep 110 m ahead, made "a vertical wall ... crazyville" (user, Oct 2026); a big Waimea set's face slopes,
 * steep only near the curl and its top. 55% held 300 m out still stood "too tall" (user, Oct 2026): it now falls
 * to ~60% 100 m ahead and a quarter by 180 m, like the other breaks' shoulders but over a longer wall. The curl
 * and the lip's throw are untouched. */
export const BAY_WALL:Readonly<Partial<Record<string,{reach:number;floor:number;steep:number;lean:number}>>>={waimea:{reach:180,floor:.25,steep:40,lean:1.8}};
export const bayWall=(s:WaveSettings)=>s.profile&&!s.secret?BAY_WALL[s.profile.id]:undefined;
/** The shoulder fattens away from the barrel (user, Oct 2026: "the wave shoulder height can stay high but the fullness
 * of the shoulder should get fatter and less hollow the further away from the barrel the wave face is, that's how
 * waves behave"). The face kept the barrel's hollow profile all the way down the line (flat off the trough, rising to
 * a steep, almost vertical top), so a big swell's shoulder stood as a hollow wall. From `from` m ahead of the curl to
 * `to` m it blends into a full one at the same height (wholly in a 5 m+ swell, less in smaller ones: shoulderFullSize): the trough out to `run` wave heights in front of the crest (at
 * most `maxRun` m), the lower handle low and out in front (`lower`: share of that run, share of the height), the upper
 * handle in front of the crest at full height (`upper`: share of the run), so the face rises gently off the trough and
 * rounds over at the top like an unbroken swell. */
export const SHOULDER_FULL={from:45,to:100,run:2.2,maxRun:20,lower:[.62,.04] as const,upper:.28,
 /** A 5 m+ swell (user, Oct 2026: "start the fattening closer to the barrel in 5m+ waves ... we can't just have
  * vertical walls near the barrel and then 50m out totally fat nothingness - we need that medium"): it starts filling
  * out `big.from` m from the curl and keeps going to `big.to`, quickest at first and easing in (so the steep pocket
  * gives way to a medium face within a few tens of metres), and stops at `big.most` of the full shape, so the far
  * shoulder is a sloping wall, never a featureless hump. Blends in from `big.blend[0]` to `big.blend[1]` m of swell. */
 big:{from:10,to:110,most:.72,blend:[4.5,5] as const,
 /** Near the barrel only the face's curve softens; the trough (the takeoff and stall line's footing) widens out from
  * `run[0]` to `run[1]` m ahead of the curl, so a rider stalling for the tube still has the lip land in front of them. */
 run:[20,55] as const},
 /** The unbroken shoulder keeps its height down the line (user, Oct 2026: "the wave swell line doesnt need to taper to
  * tiny size it simply needs to taper to a more full shoulder - not a size reduction per se ... the outer swell line
  * carries itself strong but its just a softened version of the area the surfers surfing"): it eases only to `floor`
  * of its height from `from` to `to` m ahead of the curl, at every break and size. It used to drop to 30% by 130 m
  * (35% by 180 m in a 5 m+ swell), so the line ahead shrank to a ripple; 90% held looked better with "some reduction"
  * (user, comparing the two; then "60% might be still too much"), so it eases to 50% over the old 20-130 m. */
 hold:{floor:.5,from:20,to:130} as const,
 /** Far down the line every swell softens, whatever its size: the fullness rises to at least `most` from `from` to
  * `to` m ahead of the curl (smaller swells' near shoulders stay hollow, shoulderFullSize), so the held height
  * reads as a full, rolling swell, not a standing wall. */
 far:{from:70,to:190,most:.68} as const} as const;
/** A break's own big-swell shoulder in place of SHOULDER_FULL.big, and the longest full run (m) for its taller faces.
 * Nias (user, Oct 2026, at 5 m: "we cant have 60-100m of near vertical walls. It must graduate from barrel curling to
 * steep near the pocket to gradually fattening out on the shoulder"): it fills out from a 3-4 m swell (its sections
 * stand the face up to 1.5x), from 6 m off the curl, nearly all the way by 85 m. */
export const SHOULDER_BREAKS:Partial<Record<string,{from:number;to:number;most:number;blend:readonly [number,number];run:readonly [number,number];maxRun:number;gentle?:boolean}>>={
 nias:{from:6,to:85,most:.95,blend:[3,4],run:[10,40],maxRun:26},
 // Teahupoʻo (the user, Oct 29 2026, with drone stills: "the wall doesnt really extend like a point even 50m out its
 // fuller"; "the only grinding hollow round barrel section and steepness is within that 20-30m of the lip region"): in
 // every swell, from 8 m off the curl, nearly all the way by 40 m. `gentle`: it starts and ends gently, so the face has
 // no crease by the throw where it begins to fill.
 teahupoo:{from:8,to:40,most:.95,blend:[-2,-1],run:[10,30],maxRun:22,gentle:true},
};
const shoulderBig=(id?:string)=>({...SHOULDER_FULL.big,maxRun:SHOULDER_FULL.maxRun,...(id?SHOULDER_BREAKS[id]:undefined)});
/** How much of the fullness reaches the trough's run at `distance` in a swell of `height` (1 under the big profile). */
export const shoulderRunShare=(distance:number,height:number,id?:string)=>{
 const big=shoulderBig(id),b=smooth(big.blend[0],big.blend[1],height);
 return 1-b+b*smooth(-big.run[0],-big.run[1],distance);
};
/** How much of its height the unbroken shoulder keeps `distance` ahead of the curl (SHOULDER_FULL.hold). */
export const shoulderTaper=(distance:number)=>{const hold=SHOULDER_FULL.hold;return hold.floor+(1-hold.floor)*smooth(-hold.to,-hold.from,distance);};
/** The trough's longest run (m) under the full shoulder. */
export const shoulderMaxRun=(height:number,id?:string)=>{const big=shoulderBig(id);return mix(SHOULDER_FULL.maxRun,big.maxRun,smooth(big.blend[0],big.blend[1],height));};
/** How fully a swell of `height` m (the session's, not a section's) fills its shoulder out (user, Oct 2026: "it should
 * only occur in 5+ meter waves ... wouldnt hurt to do it to a lesser degree in 2-3-4m waves"): a fifth at 2 m, half at
 * 4 m, all of it from 5 m. */
export const shoulderFullSize=(height:number)=>height>=5?1:height<=4?.2+.3*Math.max(0,Math.min(1,(height-2)/2)):.5+.5*(height-4);
export const shoulderFullness=(distance:number,height:number,id?:string)=>{
 const big=shoulderBig(id),b=smooth(big.blend[0],big.blend[1],height),size=Math.max(shoulderFullSize(height),b);
 const small=smooth(-SHOULDER_FULL.from,-SHOULDER_FULL.to,distance),far=SHOULDER_FULL.far.most*smooth(-SHOULDER_FULL.far.from,-SHOULDER_FULL.far.to,distance);
 if(b<=0)return Math.max(small*size,far);
 const t=Math.max(0,Math.min(1,(-distance-big.from)/(big.to-big.from))),medium=(big.gentle?1-(1-t)**4*(1+4*t):1-(1-t)**3)*big.most;
 return Math.max(mix(small,medium,b)*size,far);
};
/** Wind-blasted reefs whose lip tears as it throws (Beran Island, user Oct 2026: chandeliers "on almost all
 * sections ... broken/messy parts of the lip separating and falling away from the lip independently, opposite to
 * a nice smooth clean singular lip"). `teeth`: how far (wave heights) the torn lip's fingers hang below its edge.
 * `crumble`: how white the crest crumbles into lace ahead of the throw (water.ts reefCrumble: the user's clips, "our
 * wave is too clean"). `lipThick`: the throwing lip is heavy (this many times the lip's thickness) from the moment it
 * throws, so it doesn't thin as it starts to pitch; ahead of the throw the crest stays part of the face (the user, Oct
 * 2026: a thick shoulder leaning over ahead of the curl overhung the face, "launching airs and doing re-entries not
 * look right at all"; keep "that great looking thick demanding powerful lip curl" at the barrel).
 * The pieces that fall away from it are chandeliers.ts. */
export const RAGGED_LIP:Readonly<Partial<Record<string,{teeth:number;crumble:number;lipThick:number}>>>={beran:{teeth:.07,crumble:1,lipThick:1.1}};
export const raggedLip=(s:WaveSettings)=>s.profile&&!s.secret?RAGGED_LIP[s.profile.id]:undefined;
/** Heavy lips without the tearing: thick (`hood`: this many times the lip's thickness, as RAGGED_LIP's lipThick) from
 * the moment they throw, the throw only near the curl (reef-draw.ts REEF_THROW_LEAD). Teahupoʻo (the user, Oct 29 2026:
 * "Teahupoos lip isnt looking like the old thick scary lip we designed weeks ago"; it "shouldnt throw from so far on
 * the shoulder"; then Nov 1 2026, with six photos of Teahupoʻo's barrels: "now we need to thicken the teahupoo lip as
 * its quite thin unlike real teahupoo": 3.4 → 4.8, a lip ~40% of the tube's height as in the photos, from 30%; then
 * "think its too thivk now can we make it half way between": 4.1, ~35%). Its water is the crest's (HEAVY_HOOD), so the
 * crest stands that much fuller ahead of the throw too, up to ~.25 m 5-25 m
 * ahead of the curl; the tube inside is as it was. A wide throw's lip keeps `edge` of its thickness to its edge
 * (LIP_ARCH thins an ordinary one to its `edge`): in the photos it lands near as thick as it threw (.9, then .7
 * with the halfway lip). */
export const HEAVY_LIP:Readonly<Partial<Record<string,{hood:number;edge:number}>>>={teahupoo:{hood:4.1,edge:.7}};
export const heavyLip=(s:WaveSettings)=>s.profile&&!s.secret?HEAVY_LIP[s.profile.id]:undefined;
/** A heavy lip's hood (HEAVY_LIP): the user, Oct 29 2026, of the lip starting dead at its full thickness, a 1.3 m step
 * in the crest within 4 m: "this has to be blended so it passes as reasonably real from thick lip to wave shoulder".
 * The lip is the top of the wave pitching, so its thickness grows into the crest down the shoulder, from `reach` m
 * ahead of the curl to all of it `full` m ahead, standing the face up (the wave jacking on the reef as the curl
 * nears) and handed over to the thrown lip as it starts to pitch (`pitch`: the throw's progress, 0-1, over which it
 * does). The crest's back runs on in one curve from the barrel's hood down the shoulder, as in the user's stills.
 * Handed over at once (the user, Nov 1 2026, with a slow-motion clip of Teahupoʻo standing up and pitching, "below sea
 * level": "the lip is starting out way too thin the lip at the impact is mega thick ... but it all starts at the lip";
 * handed over through the throw's first 70% the lip set out as a few centimetres' sheet off the top, full only ~7 m
 * ahead of the curl): in the clip the whole top third of the face turns translucent as the wave stands up, the lip's
 * underside already that far down, and that block leans over and pitches as one thick slab. */
export const HEAVY_HOOD={reach:45,full:6,pitch:[0,.12] as const} as const;
// (CREST_BEND, crestBendOffset, crestBendSlope: crest-bend.ts.)
export {CREST_BEND,crestBendFor,crestBendOffset,crestBendSlope} from './crest-bend';
export const crestBend=(s:WaveSettings)=>s.profile&&!s.secret&&!s.fork?crestBendFor(s.profile.id,s.profile.length):undefined;
/** How far the wave's cross-sections are stretched across z at column x, where its crest bends round (1/cos of the
 * turn, CREST_BEND; 1 elsewhere): wave-local metres across the crest × this = metres in z. */
export function crestStretchAt(x:number,s:WaveSettings){
 s=resolveSessionWaveSettings(s);const curve=crestBend(s);
 return curve?Math.hypot(1,crestBendSlope(curve,x-breakPosition(s.profile!,1))):1;
}
/** The bending crest's turn at x as the wave draws it at `time` (CREST_BEND, as it breaks): metres toward land per metre
 * along; 0 but where it bends round. */
export function crestTurnAt(x:number,time:number,s:WaveSettings){
 s=resolveSessionWaveSettings(s);const curve=crestBend(s);
 return curve?crestBendSlope(curve,x-breakPosition(s.profile!,1))*waveLifecycle(time,s).breaking:0;
}
/** NATURAL CREST (?crest=natural; the user, Nov 15 2026, of a ruler-straight crest: the lip should vary in how
 * broken it is, "moving out into no crumbling at all on the shoulder as on the shoulder the lip is not about to break
 * there"). The crest's shape is the plain one (lumps along it were tried and taken out: "the lumps are too much"); what
 * changes is how the lip breaks up as it nears the curl: crest-spray.ts NATURAL_FEATHER. Not on the wave pool's
 * machine-made wave nor the giant secret wave. */
export const naturalCrest=(s:WaveSettings)=>!!s.naturalCrest&&!s.secret&&!s.pool;
/** 0-1: the torn lip's finger at x, fingers 1-3 m wide, reshaping slowly as the lip throws. */
export function lipTooth(x:number,time:number){
 const v=.45*Math.sin(x*1.13+time*.7)+.35*Math.sin(x*2.71-time*1.1+1.7)+.2*Math.sin(x*.47+time*.3+4.1);
 const t=smooth(-.15,.75,v);return t*Math.sqrt(t);
}
/** Breaks whose barrel face is near glassy: this much of the water's fine ripple detail calms on the face, roof and
 * lip (clearwater-shader.ts cwFaceCalm). Teahupoʻo (the user, Oct 29 2026, in its bending barrel: "instead of it being a
 * smooth normal wave face that gradually bends around before your eyes, there are rigid ridges in the wave face (highly
 * unnatural if not impossible in nature) and those need to be blended out of existence"): laid up the steep wall, the
 * ripples lined up in ribs running up it. */
export const FACE_GLASS:Readonly<Partial<Record<string,number>>>={teahupoo:.8};
export const faceGlass=(s:WaveSettings)=>s.profile&&!s.secret?FACE_GLASS[s.profile.id]??0:0;
/** Lines down the face (clearwater-shader.ts cwFaceLines): a bay's wall, and the wind-blasted reefs. */
export const faceLines=(s:WaveSettings)=>!!bayWall(s)||!!raggedLip(s);
/** Broad, slow shoulder undulations; no short repeating ribs on the tube.
 * Shared by drawing and contact, so the board still follows the visible face. */
export function giantShoulderDrift(x:number,distance:number,time:number,seed:number){
 const weight=smooth(18,75,-distance),phase=seed*1.731;
 return {height:weight*(.028*Math.sin(x*.033-time*.12+phase)+.012*Math.sin(x*.073+time*.09+phase*2.3)),
  shore:weight*(.085*Math.sin(x*.025-time*.1+phase*.7)+.022*Math.sin(x*.061+time*.08+phase*1.9))};
}
type P = [number, number];
const mix = (a:number,b:number,t:number) => a+(b-a)*t;
export function smooth(a:number,b:number,v:number) { const t=Math.max(0,Math.min(1,(v-a)/(b-a))); return t*t*(3-2*t); }
export function peelPosition(time:number, settings:WaveSettings) { settings=resolveSessionWaveSettings(settings);return settings.secret?settings.secret.origin+time*settings.speed:settings.profile?breakPeelPosition(settings.profile,time,settings.speed):4 + time * settings.speed; }
const NO_SECTIONS:readonly LineSection[]=[];
/** This wave's sections down the line, off the seabed's shoals (line-sections.ts): none on the secret wave. */
export function waveLineSections(s:WaveSettings):readonly LineSection[]{
 s=resolveSessionWaveSettings(s);return s.profile&&!s.secret?lineSections(s.profile,s.speed,s.waveSpeed/3.6):NO_SECTIONS;
}
/** Metres column x is past the breaking front at peel time `time`: the curl's `peel - x`, plus the lead a
 * shoal down the line gives it (it breaks before the curl gets there). Every "distance behind the curl"
 * at a column should come from here. */
export function breakDistance(x:number,time:number,s:WaveSettings){
 s=resolveSessionWaveSettings(s);const d=peelPosition(time,s)-x;
 return s.profile&&!s.secret?wrapSwellDistance(s.profile,x,d+lineLeadAt(waveLineSections(s),x)):d;
}
/** A section down the line breaking ahead of the curl now (game time), and where its two arms' whitewater
 * lands from: its down-line arm's landing edge with the broken water back to the peak behind it, and its
 * arm thrown back toward the curl, with the broken water forward to the peak, until the two meet: from then its
 * landing is the curl's own (reach 0, its edge the curl's landing edge), the curl's barrel running on into the
 * section's (line-sections.ts LINE_SECTIONS.join) and its own impact whitewater landing there. (Its pool, laid on
 * from the curl's landing edge forward, burst inside the rider's tube: a white-out the barrel never left.)
 * Undefined until the peak's lip lands, and once the curl has run past it. */
export function activeSectionWhitewater(time:number,s:WaveSettings){
 s=resolveSessionWaveSettings(s);const list=waveLineSections(s);if(!list.length)return undefined;
 const state=waveLifecycle(time,s),t=state.peelTime,peel=peelPosition(t,s),contact=barrelDimensions(s).contact;
 for(const sec of list){
  const [,end]=shoalExtent(sec.shoal);
  if(t<sec.onset||peel>end+30)continue;
  const d=(x:number)=>peel-x+sectionLeadAt(sec,x);
  if(d(sec.peak)<contact)return undefined;
  let down=sec.peak;for(let x=sec.peak;x<=end+20;x+=.5){if(d(x)<contact)break;down=x;}
  const curlEdge=peel-contact;let up=sec.peak;
  for(let x=sec.peak;x>curlEdge;x-=.5){if(d(x)<contact)break;up=x;}
  const met=up<=curlEdge+.5;if(met)up=curlEdge;
  // Seconds since the peak's lip landed: the curl's lead there, past the contact, at its own speed.
  const since=Math.max(0,(d(sec.peak)-contact)/Math.max(1,s.speed));
  return {section:sec,down:{edge:down,dir:1 as const,since,reach:Math.max(0,down-sec.peak)},up:{edge:up,dir:-1 as const,since,reach:met?0:Math.max(0,sec.peak-up)}};
 }
 return undefined;
}
/** The section down the line a rider at x is riding into (line-sections.ts): its shoal reaches back to within
 * `ahead` m of them, and it is pitching or about to (within `soon` s). */
export function sectionAhead(x:number,peelTime:number,s:WaveSettings,ahead=15,soon=2):LineSection|undefined{
 for(const o of waveLineSections(s)){const [a,b]=shoalExtent(o.shoal);if(x>a-ahead&&x<b&&peelTime>o.onset-soon)return o;}
 return undefined;
}
/** Where a section's arm running down the line has got to (its front: wave-local x), at peel time t. Its peak
 * until it pitches; past its shoal, the open face beyond. */
export function sectionFrontX(o:LineSection,peelTime:number,s:WaveSettings){
 const [,end]=shoalExtent(o.shoal);let front=o.peak;
 for(let x=o.peak;x<=end+20;x+=.5){if(breakDistance(x,peelTime,s)<0)break;front=x;}
 return front;
}
/** The front breaking column x: the curl or a section's arm, its distance and its speed along the line. */
export function breakFrontAt(x:number,time:number,s:WaveSettings):BreakFront{
 s=resolveSessionWaveSettings(s);const peel=peelPosition(time,s),rate=(peelPosition(time+.05,s)-peel)/.05;
 return lineBreakFront(waveLineSections(s),peel,rate,x);
}
function bezier(a:P,b:P,c:P,d:P,t:number):P { const q=1-t; return [q*q*q*a[0]+3*q*q*t*b[0]+3*q*t*t*c[0]+t*t*t*d[0],q*q*q*a[1]+3*q*q*t*b[1]+3*q*t*t*c[1]+t*t*t*d[1]]; }
function quintic(a:P,b:P,c:P,d:P,e:P,f:P,t:number):P {
 const q=1-t,weights=[q**5,5*q**4*t,10*q**3*t*t,10*q*q*t**3,5*q*t**4,t**5];
 const points=[a,b,c,d,e,f];
 return [points.reduce((v,p,i)=>v+p[0]*weights[i],0),points.reduce((v,p,i)=>v+p[1]*weights[i],0)];
}
/** Accelerating free fall, with a short smooth landing blend at the end. */
export function lipFall(progress:number){
 const t=Math.max(0,Math.min(1,progress));
 if(t<=.92)return t*t;
 const q=(t-.92)/.08;
 // Hermite joins accelerating descent with matching slope, then settles at contact.
 return (2*q*q*q-3*q*q+1)*.8464+(q*q*q-2*q*q+q)*.1472+(-2*q*q*q+3*q*q);
}
/** The lip thrown as one curve (user, Oct 2026, at Pipeline: "we need to fix square lip projection its too unrealistic
 * even for arcade game it just looks fake and right angled unlike the curves of nature"; their reference is a heavy
 * barrel whose face sweeps up and over into a thin-edged lip pitching forward and down). Where the throw is long for
 * the wave's height, the roof left the crown level as a wide, flat ellipse (15 m out for a 2-4 m drop on a 6 m
 * Pipeline), the face hooked 5 m back under the crown to meet it over a short, tight bend, and the lip ended in a
 * full-thickness square cap: from down the line, a table top.
 * There the roof is now one circular arc from the crown to the lip's tip (lipArch). It rises out of the crown, by at
 * most `rise` (rad), so that the tip pitches down at `pitch` (rad: a fresh lip, then one fully thrown at the curl)
 * rather than reaching out level, and the face's top carries its slope and bend (sampleWaveAt, u 2/7), so the face
 * sweeps on over into the lip. The lip starts to fall `fallLead` m ahead of the curl (5.5 m otherwise), so it pitches
 * down as it reaches out and still lands where it did. It thins from its root to `edge` of its thickness at the tip,
 * round a round nose. All of it takes over as the throw grows from `wide[0]` to `wide[1]` times the wave's height
 * (barrelDimensions' projection): Pipeline, Waimea, Beran, Teahupoʻo, Sunset, Nias and the like; ordinary walls keep
 * their own lip, and with it every air launched off it. The crown (u 2/7) stays where it was, so the tube's room
 * where riders ride doesn't change. */
export const LIP_ARCH={wide:[1.15,1.5] as const,pitch:[.45,1.1] as const,rise:.3,edge:.4,fallLead:16};
/** The roof's arc (centre cz,cy; radius rho; from angle a0, sweeping clockwise by `sweep`), the rise out of the crown
 * (alpha) and the lip's thickness at its root and at its edge. */
export interface LipArch {alpha:number;rho:number;cz:number;cy:number;a0:number;sweep:number;th:number;edge:number}
/** The arc from the crown (0,h) to the tip; `lift` (0-1) scales how far it may rise out of the crown; the lip keeps
 * `edge` of its thickness to its edge. */
export function lipArch(h:number,reach:number,tipY:number,th:number,curl:number,lift:number,edge=LIP_ARCH.edge):LipArch{
 const drop=Math.max(0,h-tipY),gamma=Math.atan2(drop,Math.max(1e-3,reach));
 const alpha=Math.max(0,Math.min(LIP_ARCH.rise,mix(LIP_ARCH.pitch[0],LIP_ARCH.pitch[1],curl)-2*gamma))*lift;
 const half=Math.max(1e-4,alpha+gamma),rho=Math.hypot(reach,drop)/(2*Math.sin(half));
 return {alpha,rho,cz:rho*Math.sin(alpha),cy:h-rho*Math.cos(alpha),a0:Math.PI/2+alpha,sweep:2*half,th,edge:th*edge};
}
/** The point s (0 the crown, 1 the tip) along the arch's roof, or `out` metres outside it. */
export function lipArchPoint(a:LipArch,s:number,out=0):P{const q=a.a0-a.sweep*s,r=a.rho+out;return [a.cz+r*Math.cos(q),a.cy+r*Math.sin(q)];}
/** The lip's thickness at s: full at its root, easing to its edge's at the tip. */
export const lipArchThickness=(a:LipArch,s:number)=>a.th-(a.th-a.edge)*s*s*(3-2*s);
/** A lip's round nose, t 0 (the inner tip) to 1 (the outer side): half a turn round the edge's thickness, out in front
 * along the lip (the outward normal turned clockwise). */
function lipNose(tip:P,normal:P,thick:number,t:number):P{
 const r=thick/2,c=r*(1-Math.cos(Math.PI*t)),f=r*Math.sin(Math.PI*t);
 return [tip[0]+normal[0]*c+normal[1]*f,tip[1]+normal[1]*c-normal[0]*f];
}
const mixP=(a:P,b:P,t:number):P=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
export function oceanSwell(x:number,z:number,time:number){
 return .09*Math.sin(x*.18+z*.29-time*.8)+.045*Math.sin(x*.43-z*.22-time*.63);
}
/** Everything in the folded cross-section that depends only on the position
 * along the crest (x), time and settings. Rendering evaluates one column per
 * crest sample and then many points across it with sampleWaveAt, instead of
 * recomputing section lookups, barrel dimensions and lip timing per vertex.
 * sampleWave(x,u,...) === sampleWaveAt(waveColumn(x,...),u), bit for bit.
 * `reef` is the packet's reef draw-down envelope (waveLifecycle().reef). The
 * draw is a moment of the takeoff, so shape studies without a lifecycle show
 * the wave undrawn. */
export function waveColumn(x:number,time:number,s:WaveSettings,breaking=1,reef=0){
  s=resolveSessionWaveSettings(s);const conditions=s.conditions,swell=s.height,breakId=s.secret?undefined:s.profile?.id;
  const distance=breakDistance(x,time,s);
  const giant=!!s.secret,giantSeed=s.secret?.seed??0,foldSpan=giant?GIANT_LIP_LEAD/16:1;
  const section=s.profile?localSection(s,x):undefined;
  // A wedge (line-sections.ts) pops up out of nowhere: its stack and lumps rise as its breaking front nears the column.
  const stack=section?.stack,pop=stack?smooth(-LINE_SECTIONS.kinds.wedge.pop[0],-LINE_SECTIONS.kinds.wedge.pop[1],distance):0;
  const ovalWeight=waveBarrelRoundness(s,section?.section.box);
  const variance=waveWallVariance(s),fineVariance=Math.min(1,variance*4),lumps=Math.max(smooth(.25,1,variance),stack?stack.lumps*pop:0);
  const varianceSeed=s.secret?.seed??s.profile?.seed??1;
  // Air opportunities guide the rider; they must not reshape the barrel.
  const cue=section?.cue?.kind==='barrel'?cueFormation(section.cue,distance,breaking):0;
  const basePitch=localWavePitch(s,x);
  const reefDraw=giant?0:reefDrawStrength(s.profile),reefProfile=s.profile,reefBack=giant?0:reefBackFullness(s.profile);
  // How far ahead of the peel the face stands up and the lip throws, as multiples of the ordinary 16 m.
  const lipLead=giant?1:reefLipLead(s.profile)/16,throwLead=giant?1:reefThrowLead(s.profile)/16;
  const heavy=giant?undefined:heavyLip(s);
  const bay=bayWall(s),ragged=raggedLip(s),performance=giant?undefined:wavePerformance(s.profile);
  // ROUND TUBE (round-tube.ts): read before the local section's shape replaces the settings.
  const round=giant?0:roundTubeShape(s.roundTube,breakId,!!performance||!!bay,distance),roundLip=!giant&&roundTubeLook(s.roundTube,!!performance||!!bay);
  s=localWaveSettings(s,x);
  if(stack&&pop<1)s={...s,height:s.height*(1-stack.share*(1-pop))};
  const barrel=barrelDimensions(s);
  // A performance wave's crumbling crest (CRUMBLE): none in its cover-up, where it is hollow.
  const crumble=performance?smooth(CRUMBLE.hollow[0],CRUMBLE.hollow[1],s.hollow):0;
  // Stand up and project first; descend only after the lip has reached out.
  // One progress value for both motions produced a drooping inward hook.
  const pitch=Math.min(1,basePitch+cue*.12);
  const curl=smooth(-16*foldSpan*throwLead,0,distance)*breaking*pitch;
  // A wide throw (LIP_ARCH) starts falling further ahead of the curl, so it pitches down as it reaches out.
  const archWeight=giant?0:smooth(LIP_ARCH.wide[0],LIP_ARCH.wide[1],barrel.projection/Math.max(.5,s.height));
  const fallLead=mix(5.5,LIP_ARCH.fallLead,archWeight)*foldSpan;
  const flight=lipFall(Math.max(0,Math.min(1,(distance+fallLead)/(4+fallLead)))*breaking)*pitch;
  // First lip contact begins a sustained hollow corridor. The foam ball closes
  // it several metres farther behind, not immediately across the entrance.
  const collapse=smooth(barrel.closure,barrel.closure+barrel.closureLength,distance)*smooth(.96,1,breaking);
  // No two-ended mound: the broken side continues at full height. Only the
  // unbroken shoulder eases into a lower, still continuous offshore swell.
  const endFade=mix(1,giant?giantShoulderScale(distance):bay?1-(1-bay.floor)*smooth(-20,-bay.reach,distance):shoulderTaper(distance),breaking)
   // (Teahupoʻo's wrap running out into the channel: TEAHUPOO_PASS.runOut.)
   *(reefProfile&&!giant?teahupooRunOut(reefProfile,x):1);
  // Breaking folds the lip down; it must not erase the height of the bore
  // behind it. Retain the crown throughout closure, with only gentle taper.
  // Heavy reefs drain the water in front of the rising face: the trough sinks
  // below sea level and that water thickens the lip (reef-draw.ts).
  // (A stretch's suck, break-pacing.ts: under 1 the draw and its lip ease off, over 1 only the trough drains deeper.)
  const suck=giant?1:section?.section.suck??1;
  const draw=reefDraw>0?reefDraw*reefDrawFormation(reef,collapse)*Math.min(1,suck):0;
  // An unbroken crest has no exposed sheet edge. Applying full thickness here
  // created a vertical fascia all the way along the offshore swell.
  const thOwn=s.thickness*endFade*smooth(0,.8,curl)*(1+.65*curl*Math.sqrt(s.height/4.2))*(1+REEF_DRAW_LIP*draw);
  // A heavy lip's hood (HEAVY_HOOD): down the shoulder its thickness stands the face up; as the lip pitches it becomes
  // the thrown sheet's (lipFloor), the crest's back staying where it was. (Its thickness on an unthrown crest would be
  // the vertical fascia above.)
  const hood=heavy?heavy.hood*s.thickness*endFade*Math.sqrt(s.height/4.2)*(1+REEF_DRAW_LIP*draw)*smooth(-HEAVY_HOOD.reach,-HEAVY_HOOD.full,distance)*breaking:0;
  const hoodLip=hood*smooth(HEAVY_HOOD.pitch[0],HEAVY_HOOD.pitch[1],curl),rise=Math.max(0,hood-Math.max(thOwn,hoodLip));
  // (Teahupoʻo's pass backs off behind the curl: TEAHUPOO_PASS.)
  const passBack=reefProfile&&!giant?teahupooPass(reefProfile,x)*smooth(0,TEAHUPOO_PASS.fade,distance)*breaking:0;
  const swellH=s.height*(1+cue*.1)*endFade*(1-0.025*collapse)*(1-(1-TEAHUPOO_PASS.floor)*passBack),h=swellH+rise;
  // (The drain is the swell's: the hood is the lip's water, the drained water it already holds.)
  const drawDepth=REEF_DRAW_DEPTH*swellH*draw*Math.max(1,suck),drawFloor=.08*swellH*collapse,foreReach=REEF_FOREWATER_REACH*smooth(0,.05,draw);
  // (The slope as drawn: a break drawn out longer, its taper (REEF_DRAW_TAPER), shows it so. Its reef's own, drawSlope,
  // still judges the water over the reef and pulls in the paddler, its takeoff tuned to it.)
  const drawSlope=reefDraw>0?reefDrawSlope(reefProfile,x,false):0,drawnSlope=reefDraw>0?reefDrawSlope(reefProfile,x):0,drawBasin=reefDrawBasin(reefProfile);
  // Compress the incoming face horizontally for a steeper wall, without
  // moving its crest or changing height. Fade out as barrel controls take over.
  // A broad incoming face must narrow gradually, before the lip folds. Using
  // the short curl interval for both made a lateral bulge beside the barrel.
  const softness=1-smooth(.25,.75,Math.min(s.incomingSteepness,s.steepness));
  const faceBlend=smooth(-Math.max((16+30*softness)*foldSpan*lipLead,bay?.steep??0),0,distance)*breaking;
  // (A bay's shoulder leans back as a big set's face does, however steep the wave stands at its curl: BAY_WALL.)
  const incomingScale=mix(Math.max(Math.exp((.75-s.incomingSteepness)*1.8),bay?.lean??0),1,faceBlend)*(1-cue*.18);
  const barrelWall=-mix(5,.4,Math.max(0,Math.min(1,(s.steepness-.25)/.75)))*(s.height/4.2);
  const wall=mix(.5*incomingScale,barrelWall,faceBlend);
  // Away from the pocket, widen the crest's front radius into a rounded
  // swell shoulder. Keep the throwing pocket and barrel face untouched.
  const shoulderRound=bay?1-smooth(-bay.steep-60,-bay.steep,distance):1-smooth(-70*foldSpan,-12*foldSpan,distance);
  const incomingUpper=Math.min(-.25*incomingScale,mix(wall,3*incomingScale,shoulderRound*(1-faceBlend*softness)));
  const upperWall=mix(incomingUpper,-.25*incomingScale,softness*(1-smooth(0,.35,curl)));
  const deep=smooth(barrel.contact,barrel.closure,distance);
  // Bow the curtain in plan instead of extruding a ruler-straight contact edge.
  // Zero end slopes keep its junctions continuous with the throwing pocket.
  const bow=Math.sin(Math.PI*deep);
  const reach=barrel.projection*curl*(1+.28*bow)*(1+cue*.18)*(1-(1-CRUMBLE.reach)*crumble);
  // The thrown sheet falls nearly to the trough before the bore replaces it.
  // Previously it stopped at 44% height, leaving a hanging swollen lip.
  // Give the projecting sheet a curved underside immediately. The previous
  // independent launch held the tip at crown height: a flat shelf ending in
  // a vertical hook. Keep the same final contact height, but distribute the
  // bend through the throw rather than saving almost all drop for its end.
  // Sweep angle progresses over the tapered 55 m lead-in. Deriving height
  // from that angle avoids a flat outer shelf followed by one abrupt hook.
  const descent=giant?(1-Math.cos(giantLipAngle(distance)*breaking*pitch))/1.68:.4*curl+.6*flight;
  const tipY=h*(1-0.84*descent*(1-(1-CRUMBLE.fall)*crumble))*(1-0.5*collapse)-h*.025*bow;
  const th=roundLip?Math.max(thOwn,Math.min(thOwn*ROUND_TUBE.lip,ROUND_TUBE.lipMax*h)):thOwn;
  // Inner face -> roof -> rounded free lip -> outer roof -> offshore shoulder.
  const crownY=h;
  // A slowing peel's shorter throw brings the floor in with it (tubeWidth), so
  // the lip still lands just in front of the face: the authored tube lands only
  // ~.5 m clear of this floor (small throws land on the face's base by design),
  // and a narrowed lip came down on the face as a loose flap. Eased in over the
  // first 10% of narrowing, so a stretch's edge leaves no seam.
  const narrow=s.tubeWidth??1,narrowing=Math.min(1,(1-narrow)/.1);
  const trough:P=[mix(7*incomingScale,mix(Math.min(7*narrow,reach+h*.2-narrowing*(h*.2+.3)),reach+h*CRUMBLE.troughOut,crumble),curl),0], crown:P=[0,crownY], tip:P=[reach,tipY];
  // Down the line the face fills out (SHOULDER_FULL): wider at its base, its handles moving to a full, rounded profile.
  const full=giant||bay?0:shoulderFullness(distance,swell,breakId)*(1-curl);
  if(full>0)trough[0]=mix(trough[0],Math.max(trough[0],Math.min(shoulderMaxRun(swell,breakId),SHOULDER_FULL.run*h)),full*shoulderRunShare(distance,swell,breakId));
  const faceLow=mix(wall,trough[0]*SHOULDER_FULL.lower[0],full),faceLowY=full*h*SHOULDER_FULL.lower[1],faceUp=mix(upperWall,trough[0]*SHOULDER_FULL.upper,full);
  const outerTip:P=[reach+th*.45*curl,tipY+th*(1-curl)], outerCrown:P=[0,crownY+th];
  // Matched inner/outer control polygons form a thinning sheet, rather than
  // giving the outside an independent inflated dome. Carry the rising face
  // tangent into the roof before turning down toward the falling lip.
  // Keep the face's radius as the lip opens: vary the swept angle rather
  // than squashing the entire upper face into a shallow horizontal shelf.
  const arcDepth=Math.max(h*.84,h-tipY);
  const arcEnd=Math.acos(Math.max(0,Math.min(1,1-(h-tipY)/arcDepth)));
  const arcRadius=reach/Math.max(.001,Math.sin(arcEnd));
  const arcRate=Math.min(Math.PI/2,arcEnd*1.4);
  // The crest above the face (u > 2/7): a torn lip (RAGGED_LIP lipThick) is thick from the moment it throws, ramping
  // in as it pitches; ahead of the throw the crest is the face's own. Only the lip and the back: the face below, where
  // riders ride, keeps its own shape. A heavy lip's is its hood's (HEAVY_HOOD).
  const lipFloor=ragged?ragged.lipThick*s.thickness*endFade*Math.sqrt(s.height/4.2)*(1+REEF_DRAW_LIP*draw)*smooth(.15,.55,curl):hoodLip;
  let crest={curl,reach,tipY,th,tip,outerTip,outerCrown:[0,crownY+th] as P,arcDepth,arcEnd,arcRadius,arcRate};
  if(lipFloor>th+1e-9)crest={...crest,th:lipFloor,outerTip:[reach+lipFloor*.45*curl,tipY+lipFloor*(1-curl)],outerCrown:[0,crownY+lipFloor]};
  // The lip as one throw (LIP_ARCH), as the throw grows wide for the wave. It rises out of the crown only as the lip
  // pitches, and not where a heavy reef's back holds level behind the crown (the back would crease against a rising
  // roof); that lip still rounds and thins.
  const lipEdge=heavy?.edge??LIP_ARCH.edge,arch=archWeight>0?lipArch(h,reach,tipY,crest.th,curl,(1-crumble)*smooth(0,.35,curl)*(1-reefBack),lipEdge):undefined;
  if(arch)crest.outerCrown=mixP(crest.outerCrown,lipArchPoint(arch,0,arch.th),archWeight);
  const ovalBarrel=giant||ovalWeight>0||round>0;
  // Oval cross-section terms are constant along u for this column.
  const open=ovalBarrel?giant?smooth(-100,-30,distance):curl*Math.max(ovalWeight,round):0;
  // Keep the normal break's crest on its existing line. Centring the oval
  // on the shoreward trough moved its crown up to seven metres in only
  // sixteen metres along the break, making a dogleg beside the shoulder.
  // (ROUND TUBE: an O a touch wider than it is tall, where it has taken over from the oval or the almond.)
  const rz=mix(Math.min(barrel.projection*.7+h*.1,h*.72),h*.5*ROUND_TUBE.width,round),ry=h*.5,centre=giant?trough[0]:crown[0];
  const end=Math.acos(Math.max(-.98,Math.min(1,(tipY-h*.5)/ry)));
  const edge:P=[centre+rz*Math.sin(end),h*.5+ry*Math.cos(end)];
  // (Its outer lip as thick as the crest's own: a heavy lip's, HEAVY_LIP, the oval's too; it thins to its edge as
  // LIP_ARCH's does, a heavy lip's hardly at all.)
  const edgeTh=crest.th*mix(1,roundLip?ROUND_TUBE.edge:lipEdge,archWeight),edgeOut:P=[edge[0]+edgeTh*Math.sin(end),edge[1]+edgeTh*Math.cos(end)];
  const turbulence=barrelTurbulence(distance,s)*breaking;
  const roller=whitewaterEnergy(distance-barrel.contact).roller*collapse;
  const drift=giant?giantShoulderDrift(x,distance,time,giantSeed):undefined;
  // A torn lip (RAGGED_LIP): fingers hang from its edge through the throw, gone by the time it lands.
  const tear=ragged?ragged.teeth*h*lipTooth(x,time)*curl*curl*(1-smooth(barrel.contact-1.5,barrel.contact+.5,distance)):0;
  return {x,time,s,breaking,conditions,distance,giant,crumble,giantSeed,ovalWeight,fineVariance,lumps,varianceSeed,barrel,curl,collapse,endFade,h,softness,faceBlend,incomingScale,wall,upperWall,full,faceLow,faceLowY,faceUp,hood,rise,bow,reach,tipY,th,crownY,trough,crown,tip,outerTip,outerCrown,arcDepth,arcEnd,arcRadius,arcRate,arch,archWeight,ovalBarrel,open,rz,ry,centre,end,edge,edgeTh,edgeOut,turbulence,roller,drift,drawDepth,drawFloor,foreReach,drawSlope,drawnSlope,drawBasin,tear,
   // drawShare: how hard the reef is sucking here (0-1), before any seabed cap on depth.
   drawShare:draw,
   // Where u=1/7 lands after the oval and bore blends: the drained basin is measured from here.
   drawTrough:mix(mix(trough[0],centre,open),7,collapse),
   // Heavy-reef back (reef-draw.ts REEF_BACK): where u=5/7 lands after the blends, how full
   // the back is (the same broken or not, so no step behind the bore; tapering off over 80 m
   // toward the unbroken shoulder) and how far behind it reaches sea level.
   backStart:[mix(mix(crest.outerCrown[0],centre,open),-3,collapse),mix(mix(crest.outerCrown[1],h+crest.th,open),.99*h,collapse)] as P,crest,
   backFull:reefBack*smooth(-REEF_BACK_SHOULDER_TAPER,0,distance),backReach:mix(15,REEF_BACK_REACH,reefBack),backPlateau:REEF_BACK_PLATEAU*reefBack};
}
export type WaveColumn=ReturnType<typeof waveColumn>;
/** Optional out-parameter: the reef draw-down applied at this sample
 * (cross-section metres for sampleWaveAt, world metres for the travelling wave). */
export interface ReefDrawSample {draw:number}
export function sampleWaveAt(c:WaveColumn,u:number,drawOut?:ReefDrawSample):[number,number,number]{
  const {x,time,breaking,crumble,conditions,distance,giant,giantSeed,ovalWeight,fineVariance,lumps,varianceSeed,barrel,curl,collapse,endFade,h,softness,faceBlend,incomingScale,wall,upperWall,bow,reach,tipY,th,crownY,trough,crown,tip,outerTip,outerCrown,arcDepth,arcEnd,arcRadius,arcRate,arch,archWeight,ovalBarrel,open,rz,ry,centre,end,edge,edgeTh,edgeOut,turbulence,roller,drift,drawDepth,drawFloor,foreReach,drawnSlope,drawBasin,drawTrough,backStart,backFull,backReach,backPlateau}=c;
  let s=c.s;
  // (The crest above the face: its own lip, a heavy shoulder's, where it leans over ahead of the throw.)
  const cr=c.crest;
  const v=Math.max(0,Math.min(1,u))*7;
  const i=Math.min(6,Math.floor(v)),t=v-i;
  // Sample only the requested segment. Constructing all seven control nets
  // for every vertex/contact query generated thousands of unused arrays.
  let p:P;
  // (The water in front moves out with a full shoulder's wider trough, SHOULDER_FULL, so its run stays one slope: left
  // where it was, a trough 20 m out folded it back on itself and a landing found a second surface in it.)
  if(i===0){const out=Math.max(0,trough[0]-14);p=bezier([26+foreReach+out,0],[18+.6*foreReach+out,0],[trough[0]+4,-.18*endFade],trough,t);}
  else if(i===1)p=bezier(trough,[c.faceLow,c.faceLowY],[c.faceUp,h],crown,t);
  else if(i===3){
   p=bezier(cr.tip,[cr.reach,cr.tipY-cr.th*.225*cr.curl],[cr.outerTip[0],cr.outerTip[1]-cr.th*.225*cr.curl],cr.outerTip,t);
   if(arch){const q=arch.a0-arch.sweep;p=mixP(p,lipNose(lipArchPoint(arch,1),[Math.cos(q),Math.sin(q)],arch.edge,t),c.archWeight);}
  }
  else if(i===5){
   // (The back leaves the lip's outer crown along its slope: level, or falling away behind a lip that rises.)
   const run=Math.max(5,cr.reach*1.3),a=(arch?.alpha??0)*c.archWeight;
   p=bezier(cr.outerCrown,[cr.outerCrown[0]-run*Math.cos(a),cr.outerCrown[1]-run*Math.sin(a)],[-Math.max(6,cr.reach*1.6),0],[-15,0],t);
  }
  else if(i===6)p=bezier([-15,0],[-20,0],[-24,0],[-30,0],t);
  else p=[0,0]; // Inner/outer roof is evaluated analytically below.
  if(i===1){
   // Continue one curved roof into the upper face, then smoothly connect
   // its position, tangent and curvature to the lower face.
   // One full-height face. The removed half-face ellipse lifted the midpoint
   // almost to the crown, creating the almond cavity and a lateral wall.
   const k=arcRate;
   // The face's last two handles carry the roof's speed and bend into it (C2 at the crown): the elliptical roof's,
   // blended into the arch's (LIP_ARCH) as the throw grows wide.
   let speed:P=[arcRadius*k,0],bend:P=[0,-arcDepth*k*k];
   if(arch){
    const w=c.archWeight,sp=arch.rho*arch.sweep,ca=Math.cos(arch.alpha),sa=Math.sin(arch.alpha);
    speed=mixP(speed,[sp*ca,sp*sa],w);bend=mixP(bend,[sp*arch.sweep*sa,-sp*arch.sweep*ca],w);
   }
   const endHandle:P=[-speed[0]/5,h-speed[1]/5],lastBend:P=[2*endHandle[0]+bend[0]/20,2*endHandle[1]-h+bend[1]/20];
   // Degree-elevate the incoming cubic so both faces share one control net.
   // Blend the lower curvature over the full shoulder; match the last two
   // controls to the roof as it curls, preserving its tangent and curvature.
   // In particular, never pull the incoming crest handle back by barrelWall:
   // that made the shoulder deeper than either endpoint, then bulge back out.
   const lower=.3*trough[0]+.6*wall+.1*upperWall;
   const roofOpening=smooth(0,.35,curl);
   if(roofOpening>0){
    // (A crumbling crest's face keeps its slope: its lower handle stays out in front, not under the crown.)
    const baseline=quintic(trough,[mix(trough[0],wall,.6),0],
      [mix(Math.min(0,lower),trough[0]*CRUMBLE.faceMid[0],crumble),mix(.1,CRUMBLE.faceMid[1],crumble)*h],lastBend,endHandle,crown,v-i);
    p[0]=mix(p[0],baseline[0],roofOpening);p[1]=mix(p[1],baseline[1],roofOpening);
   }
   // A soft, partly pitching section may reach faceBlend=1 without a full
   // roof fold. Keep its blend active at that boundary to avoid a small step.
   if(softness>0&&faceBlend>0&&(faceBlend<1||roofOpening<1)){
    const face=quintic(trough,[mix(trough[0],wall,.6),0],
     [mix(.1*trough[0]+.6*wall+.3*upperWall,Math.min(0,lower),faceBlend),mix(.3*h,.1*h,faceBlend)],
     [mix(.3*wall+.6*upperWall,lastBend[0],roofOpening),mix(.7*h,lastBend[1],roofOpening)],
     [mix(.6*upperWall,endHandle[0],roofOpening),mix(h,endHandle[1],roofOpening)],crown,v-i);
    p[0]=mix(p[0],face[0],softness);p[1]=mix(p[1],face[1],softness);
   }
  }
  if(i===2){
   const t=v-i,angle=t*cr.arcRate+(cr.arcEnd-cr.arcRate)*t*t*t;
   p[0]=cr.arcRadius*Math.sin(angle);p[1]=h-cr.arcDepth*(1-Math.cos(angle));
   if(arch)p=mixP(p,lipArchPoint(arch,t),c.archWeight);
  }
  if(i===4){
   const t=1-(v-i),angle=t*cr.arcRate+(cr.arcEnd-cr.arcRate)*t*t*t;
   const fraction=Math.sin(angle)/Math.max(.001,Math.sin(cr.arcEnd));
   p[0]=cr.arcRadius*Math.sin(angle)+cr.th*.45*cr.curl*fraction;
   p[1]=h+cr.th-cr.arcDepth*(1-Math.cos(angle))-cr.th*cr.curl*t;
   if(arch)p=mixP(p,lipArchPoint(arch,t,lipArchThickness(arch,t)),c.archWeight);
  }
  // The shape control blends the entire almond cross-section into the
  // secret-wave oval. Face, apron, roof, curtain and back move together;
  // the normal wave's crown stays on its existing crest line.
  if(ovalBarrel){
   let oval:P;
   // The apron must move with the oval's floor, with the same horizontal
   // tangent. Blend the whole join, rather than leaving a gap at u=1/7.
   if(i===0&&!giant)oval=bezier([26+foreReach,0],[18+.6*foreReach,0],[centre+Math.PI*rz/3,0],[centre,0],t);
   else if(i===1){const a=Math.PI*t;oval=[centre-rz*Math.sin(a),h*.5-ry*Math.cos(a)];}
   else if(i===2){const a=end*t;oval=[centre+rz*Math.sin(a),h*.5+ry*Math.cos(a)];}
   else if(i===3){
    const length=Math.hypot(rz*Math.cos(end),ry*Math.sin(end));
    const dz=rz*Math.cos(end)/length*edgeTh*.55,dy=-ry*Math.sin(end)/length*edgeTh*.55;
    oval=bezier(edge,[edge[0]+dz,edge[1]+dy],[edgeOut[0]+dz,edgeOut[1]+dy],edgeOut,t);
    // (A wide throw's edge is a round nose, LIP_ARCH.)
    if(c.archWeight>0)oval=mixP(oval,lipNose(edge,[Math.sin(end),Math.cos(end)],edgeTh,t),c.archWeight);
   }
   else if(i===4){const a=end*(1-t),f=1-t,out=cr.th-(cr.th-edgeTh)*f*f*(3-2*f);oval=[centre+(rz+out)*Math.sin(a),h*.5+(ry+out)*Math.cos(a)];}
   // The outer shoulder must remain outside the oval inner wall at the
   // same height. A short crown handle crossed through the upper face and
   // exposed a sharply different reflection as a fake material join.
   else if(i===5)oval=bezier([centre,h+cr.th],[centre-Math.max(5,rz*1.5),h+cr.th],[-12,0],[-15,0],t);
   else oval=p;
   p=[mix(p[0],oval[0],open),mix(p[1],oval[1],open)];
   if(giant){
    // Small irregular teeth only on the free sheet. Face and crown stay clean.
    const fringe=smooth(.37,3/7,u)*(1-smooth(4/7,.63,u))*open*curl;
    const tooth=.55+.30*Math.sin(x*3.1-time*2.4)+.15*Math.sin(x*7.7+time*3.8);
    p[1]-=fringe*h*.009*tooth;
    p[0]+=fringe*h*.003*Math.sin(x*5.2-time*2.1);
   }
  }
  // A torn lip's fingers: the free edge hangs lower where it tears, the face and roof untouched.
  if(c.tear>0&&u>.37&&u<.63)p[1]-=smooth(.37,3/7,u)*(1-smooth(4/7,.63,u))*c.tear;
  // The same surface opens out from its crest; do not interpolate a second
  // offshore shoulder through the thrown sheet (that created self-intersections).
  // Once the curtain lands, replace the hollow fold with a broad, full-height
  // bore. The broken region must not remain a continuous artificial tunnel.
  if(collapse>0){
   let b:P;
   if(i===0)b=bezier([26+foreReach,0],[19+.6*foreReach,0],[12,0],[7,.08*h],t);
   else if(i===1)b=bezier([7,.08*h],[5,.2*h],[4,.96*h],[3,.99*h],t);
   else if(i===2)b=bezier([3,.99*h],[2.5,1.005*h],[1.7,1.01*h],[1,1.01*h],t);
   else if(i===3)b=bezier([1,1.01*h],[.3,1.01*h],[-.3,1.01*h],[-1,1.005*h],t);
   else if(i===4)b=bezier([-1,1.005*h],[-1.7,h],[-2.5,1.005*h],[-3,.99*h],t);
   else if(i===5)b=bezier([-3,.99*h],[-6,.9*h],[-10,0],[-15,0],t);
   else b=bezier([-15,0],[-20,0],[-25,0],[-30,0],t);
   p[0]=mix(p[0],b[0],collapse);p[1]=mix(p[1],b[1],collapse);
  }
  // Heavy reef waves carry the lip's height over the back: from the crown the
  // back holds level, then tapers off slowly to meet the sea at the sheet's
  // edge, instead of a peaked crest dropping to sea level in 15 m. Monotone in
  // u, level where it leaves the crown, and no apron or step behind it.
  if(backFull>0&&u>5/7){
   const behind=backReach*(u-5/7)/(2/7);
   p[0]=mix(p[0],backStart[0]-behind,backFull);p[1]=mix(p[1],backStart[1]*(1-smooth(backPlateau,backReach,behind)),backFull);
  }
  // Raise the former cavity into the roller without pulling either roof
  // attachment downward. Matched high anchors prevent a saddle in the crown.
  const roofProtection=1-.9*smooth(.22,2/7,u)*(1-smooth(5/7,.8,u));
  const floorBand=Math.exp(-(((u-.19)/.12)**2))*roofProtection;
  const agitation=endFade*Math.sin(Math.PI*u)**2*(collapse*.4+turbulence*floorBand*2);
  p[1]+=roofProtection*agitation*s.height*(.035*Math.sin(x*1.3+u*24-time*2)+.018*Math.sin(x*2.7-u*39+time*2.2));
  // Rolling front continues to churn after airborne spray starts settling.
  const frontBand=Math.exp(-(((u-.22)/.12)**2));
  p[0]+=roller*frontBand*s.height*.15*Math.sin(x*1.1+u*24-time*2.6);
  p[1]+=roofProtection*roller*frontBand*s.height*.045*Math.sin(x*.8-u*30+time*2.6);
  const bodyBand=smooth(.15,.3,u)*(1-smooth(.72,.85,u));
  p[1]+=collapse*bodyBand*s.height*.008*Math.sin(x*1.7+u*45-time*3.4);
  // Keep a clean oval around the rider; let the unbroken shoulder breathe in
  // long, unequal swells instead of one perfectly extruded crest line.
  if(giant){
   const raised=smooth(.03,.8,Math.max(0,p[1])/s.height);
   p[1]*=1+drift!.height*fineVariance;p[0]+=s.height*drift!.shore*raised*fineVariance;
  }
  // Broad, continuous face deformation is shared by rendering and contact.
  // Use spatial coordinates (not segment-local u) so the lip and back follow
  // the same displacement without seams. Keep the trough and flat ocean anchored.
  if(lumps>0){
   const raised=smooth(0,.45,Math.max(0,p[1])/h),phase=varianceSeed*1.731;
   const noise=.6*Math.sin(x*.21+p[0]*.37+phase-time*.16)+.4*Math.sin(x*.47-p[0]*.61-phase+time*.23);
   p[0]+=h*.12*lumps*raised*noise;
   p[1]*=1+.12*lumps*noise;
  }
  // Reef draw-down. The forewater rolls over a brow and down into a drained
  // basin below sea level; the base of the face scoops down with it while the
  // upper face, lip, back and outer shoulder stay put. Monotone in height at
  // each Z, so the folded profile cannot cross itself, and continuous at the
  // trough (u=1/7). Applied after the broad wall lumps so the drained trough
  // stays an even, clean drop rather than picking up their noise.
  let draw=0;
  // The face stretches evenly from the lowered trough to the fixed crown (an
  // affine stretch in height), so it stays one clean wall with no crease.
  if(drawDepth>0){draw=drawDepth*(i===0?reefForewaterDraw(p[0]-drawTrough,drawnSlope,drawBasin):Math.max(0,Math.min(1,(h-p[1])/Math.max(.5,h-drawFloor)))*(1-smooth(5/7,.775,u)));p[1]-=draw;}
  if(drawOut)drawOut.draw=draw;
  const wallBand=smooth(.08,.14,u)*(1-smooth(.78,.90,u));
  const fine=mix(1,fineVariance,wallBand);
  const ripple=fine*(giant?.004:0.025)*Math.sin(x*0.9+p[0]*1.8-time*1.1)*Math.sin(Math.PI*u);
  const z=p[0]+fine*(giant?.1:1)*(0.65*Math.sin(x*0.09)+0.16*Math.sin(x*.31-time*.35));
  const weather=conditions?sessionSurfaceOffset(x,u,time,conditions):{height:0,shore:0};
  return [x,p[1]+ripple+oceanSwell(x,z,time)*.5*fine+weather.height*fine,z+weather.shore*fine];
}

export function sampleWave(x:number,u:number,time:number,s:WaveSettings,breaking=1):[number,number,number] {
 return sampleWaveAt(waveColumn(x,time,s,breaking),u);
}

// Smooth seeded variation: repeatable when scrubbing, irregular in playback.
export function barrelFoamPulse(distance:number,time:number){
 const noise=(v:number,seed:number)=>{
  const i=Math.floor(v),f=smooth(0,1,v-i);
  const hash=(n:number)=>{const h=Math.sin(n*127.1+seed)*43758.5453;return h-Math.floor(h);};
  return mix(hash(i),hash(i+1),f);
 };
 const flow=time*.9-distance*.08;
 return {
  strength:smooth(.28,.72,noise(flow,19.7)),
  width:mix(.018,.057,noise(flow*.79+7,43.1)),
  centre:.19+.014*(noise(flow*1.27,71.3)-.5),
 };
}

/** How far the foam on the barrel's face reaches out of the back of the tube,
 * 0 (drawn back to the foamball) to 1 (reaching toward the mouth). A slow,
 * irregular breath — a few seconds to extend or draw back — shared along the
 * barrel so the foam is one continuous tongue, never a detached island. */
export function barrelFoamReach(time:number,seed=0){
 const noise=(v:number,k:number)=>{
  const i=Math.floor(v),f=smooth(0,1,v-i);
  const hash=(n:number)=>{const h=Math.sin(n*127.1+k)*43758.5453;return h-Math.floor(h);};
  return mix(hash(i),hash(i+1),f);
 };
 return smooth(.25,.85,.65*noise(time*.34+seed*1.7,23.3)+.35*noise(time*.77+seed*3.1+5,61.9));
}
/** Column-constant part of surfaceFoam (see waveColumn). */
export function foamColumn(x:number,time:number,s:WaveSettings){
 const d=breakDistance(x,time,s),giant=!!s.secret,seed=s.secret?.seed??s.profile?.seed??0;
 const white=giant?undefined:wavePerformance(s.profile)?.white;
 // Rolling whitewater (break-pacing.ts): the crest spills foam down the face
 // through the whole section, from the break on ahead of it.
 const rolling=s.profile&&!s.secret?(localSection(resolveSessionWaveSettings(s),x).section.whitewater??0)*smooth(-WHITEWATER_FOAM.ahead,-6,d):0;
 const pitch=localWavePitch(s,x);s=localWaveSettings(s,x);
 const barrel=barrelDimensions(s);
 const broken=smooth(barrel.closure,barrel.closure+barrel.closureLength,d);
 // The lip's tip whitens once it has landed, not while it throws: there the sea's foam tore it into white patches on
 // the lip (Pipeline's; the user, Oct 2026: "all lips need that removed").
 const crestAlong=pitch*smooth(-4,4,d)*(giant?1:smooth(barrel.contact-2,barrel.contact,d));
 // Face foam inside the tube: anchored deep, by the foamball, its front
 // breathing out toward the mouth and back (barrelFoamReach). It widens up the
 // face the deeper it is, with soft streaks along the flow rather than blobs.
 const front=Math.max(barrel.contact+1,mix(barrel.closure-4,barrel.contact+1,barrelFoamReach(time,seed)));
 const deep=smooth(front,barrel.closure+barrel.closureLength,d);
 const streak=.9+.1*Math.sin(d*.85-time*2.3+2*Math.sin(d*.21+time*.37));
 const tongue=smooth(front-1,front+2.5,d),floorStrength=tongue*streak*.95;
 const floorWidth=mix(.022,.06,deep),floorCentre=.19+.008*Math.sin(d*.19-time*.45)+.01*deep;
 const landing=smooth(barrel.contact-2,barrel.contact,d);
 // A performance wave's breaking (initial-breaks.ts: Lowers, the user's Trestles clips): the whitewater pours down the
 // face as soon as the lip lands. (Its lip stays green: white patches on it were noise to the user, Oct 2026.)
 // (Where it pours: metres past the lip's landing, ragged along the line; it spills from the crest down the face.)
 const pour=white?white.pour:0,pourFront=white?d-barrel.contact+3+1.2*Math.sin(x*.53-time*1.3)+.8*Math.sin(x*1.41+time*2.1):-Infinity,pourPhase=x*.21+time*.9;
 return {giant,broken,crestAlong,tongue,floorStrength,floorWidth,floorCentre,landing,rolling,pour,pourFront,pourPhase};
}
export type FoamColumn=ReturnType<typeof foamColumn>;
export function surfaceFoamAt(c:FoamColumn,u:number){
 const {giant,broken,crestAlong,tongue,floorStrength,floorWidth,floorCentre,landing,rolling,pour,pourFront,pourPhase}=c;
 const crest=crestAlong*Math.exp(-(((u-3/7)/(giant?.017:.035))**2));
 const bore=smooth(.10,.23,u)*(1-smooth(.70,.88,u))*broken;
 // On the face only: the flats in front of the barrel stay clear.
 const floorFoam=floorStrength*smooth(.10,.15,u)*Math.exp(-(((u-floorCentre)/floorWidth)**2));
 // Coat both sides of the rounded landing edge. The old crest Gaussian
 // covered only the inner tip (3/7), leaving the outer tip (4/7) dark under spray.
 const lipSkirt=smooth(giant?.405:.35,3/7,u)*(1-smooth(4/7,giant?.595:.65,u))*landing;
 // A continuous aerated footprint under the billows, feathering shoreward
 // instead of ending in a hard dark water/particle intersection.
 // It follows the same breathing tongue as the face foam (no separate islands).
 const wash=smooth(.165,.185,u)*(1-smooth(.21,.245,u))*landing*mix(tongue,1,broken);
 // A spilling crest: foam from the crest most of the way down the face.
 const spill=rolling*smooth(WHITEWATER_FOAM.face[0],WHITEWATER_FOAM.face[1],u)*(1-smooth(.5,.62,u))*(.85+.15*Math.sin(u*90+c.floorCentre*40));
 // (A performance wave: its whitewater pouring down the face behind the curl; the face in front of it stays clear.)
 // (Ragged up and down the wave too, not one straight front: white fingers reach on ahead at some heights and lag
 // at others, shifting as it rolls.)
 const rag=pour>0?.9*Math.sin(u*23+pourPhase)+.6*Math.sin(u*61-pourPhase*1.6)+.35*Math.sin(u*131+pourPhase*2.3):0;
 const pourStart=6*Math.max(0,.3-u)/.15+rag;
 const poured=pour>0?pour*smooth(pourStart,pourStart+4,pourFront)*smooth(.13,.18,u)*(1-smooth(.70,.88,u)):0;
 return Math.max(crest,bore,floorFoam,lipSkirt,wash,spill,poured);
}
export function surfaceFoam(x:number,u:number,time:number,s:WaveSettings){
 return surfaceFoamAt(foamColumn(x,time,s),u);
}

// A travelling packet, independent of the peel along X. The seabed/build zone
// stays in world space. These are art-direction values, not a fluid solver.
export function waveLifecycle(time:number,s:WaveSettings){
 s=resolveSessionWaveSettings(s);
 const metresPerSecond=s.waveSpeed/3.6;
 // `travel` is the constant-speed clock that build, breaking and the peel are
 // timed on. Heavy reefs warp only where the packet actually is: it runs in
 // faster from deep water, then hesitates on the ledge while it stands up and
 // drains the reef, rejoining the clock once the lip has thrown.
 const travel=-48+time*metresPerSecond;
 const timing=reefDrawTiming(s.profile);
 const z=travel+(s.secret?0:reefSurge(travel,reefDrawStrength(s.profile),timing));
 // Teahupoo's set stands up to full size early over the deep ledge, so the
 // lineup outside the break already sees a 3-4 m wall (small far out to sea).
 const build=s.profile?.id==='teahupoo'&&!s.secret?smooth(-80,-30,travel):smooth(-42,-8,travel);
 // A sustained initial heave, not a 7 m snap from peak to impact. Preserve
 // the existing landing position and travel speed, beginning the fold earlier.
 const breaking=smooth(-22,-5,travel);
 // The ledge drains as the swell runs onto it (see reef-draw.ts).
 const reef=reefDrawEnvelope(travel,timing,reefDrawSustained(s.profile),reefDrawLead(s.profile));
 // Start peeling at the same build-zone position; its lateral rate remains
 // independent of the shoreward travel velocity.
 const peelTime=s.secret?time-s.secret.epoch:time-40/metresPerSecond-29/s.speed;
 return {z,travel,build,breaking,reef,peelTime,stage:travel<-30?'Offshore swell':travel<-8?'Building face':peelPosition(peelTime,s)<32?'Peeling':'Whitewater'};
}
/** Where the lip first forms (the peel position when breaking is half
 * developed, z = -13.5 in waveLifecycle). A-frame breaks mirror the wave here. */
export function aFramePeak(s:WaveSettings){
 s=resolveSessionWaveSettings(s);
 return peelPosition(waveLifecycle((48-13.5)/(s.waveSpeed/3.6),s).peelTime,s);
}
/** Age of this section's landing, including the initial bay-wide impact. */
export function impactAge(x:number,time:number,s:WaveSettings){
 s=resolveSessionWaveSettings(s);
 const initial=43/(s.waveSpeed/3.6);
 const d=peelPosition(waveLifecycle(time,s).peelTime,s)-x;
 // (A section down the line lands as early as its shoal's lead brings it: x lands when the curl is lead behind it.)
 if(s.profile&&!s.secret)return Math.min(time-initial,waveLifecycle(time,s).peelTime-breakPeelTime(s.profile,x+barrelDimensions(s,x).contact-lineLeadAt(waveLineSections(s),x),s.speed));
 return Math.min(time-initial,(d-barrelDimensions(s).contact)/s.speed);
}
// Rebound trails the active landing edge: six metres into the broken section
// and a short delay after the initial crash, never beneath the barrel mouth.
export function reverberationAge(x:number,time:number,s:WaveSettings){
 return impactAge(x+6,time,s)-.45;
}
/** Low rebound ridges: spread shoreward, broaden, then disappear by 4 s. */
export function impactRidges(x:number,shoreDistance:number,age:number,height:number){
 if(age<=0||age>=4||shoreDistance<=0||shoreDistance>=22)return 0;
 const life=smooth(0,.2,age)*(1-smooth(2.3,4,age));
 const width=.65+age*.28;
 const curvedDistance=shoreDistance+.35*Math.sin(x*.55)+.16*Math.sin(x*1.1);
 let ridges=0;
 for(let i=0;i<4;i++){
  const centre=.8+i*3.2+age*1.4;
  const reached=smooth(centre-1.5,centre+.5,age*4.5+1);
  const q=(curvedDistance-centre)/width;
  // A rounded crest with shallow flanking troughs, not a raised carpet.
  ridges+=reached*(1-q*q)*Math.exp(-.5*q*q)*Math.exp(-i*.22);
 }
 return height*.075*life*ridges*smooth(0,1,shoreDistance)*(1-smooth(17,22,shoreDistance));
}
/** The wave dying on the beach (the player, Oct 2026: it loses all its power
 * once it hits the sand). Where the shown coast's dry sand begins
 * (break-profile.ts setBreakShoreline), the wave's height goes from this far
 * (m) before its front reaches the sand to this far after; `lead` is its front
 * ahead of the travelling packet; what is left is a few centimetres (a wave
 * flattened to nothing samples to NaN), under the sand. */
export const LANDFALL={before:12,after:6,lead:6,floor:.02};
/** 0-1 how far the wave at x has died on the sand at this time. */
export function waveLandfall(x:number,time:number,s:WaveSettings,state?:ReturnType<typeof waveLifecycle>){
 s=resolveSessionWaveSettings(s);
 if(!s.profile||s.secret)return 0;
 if(breakShoreZ(s.profile,x)===Infinity)return 0;
 state??=waveLifecycle(time,s);
 // (A fork's inside branch dies where its own crest, bent shoreward, reaches the sand.)
 return landfallAt(s.profile,x,crestAt(s.profile,x,state.z,state.travel)+(s.fork?forkOffset(s.fork,x):0));
}
/** How much of the wave is left in a column (travellingWaveColumn), 1 out at sea to 0 where it has died on the sand: for
 * its broken water's billows, which otherwise rolled on up the beach (Pipeline's, into the houses, Oct 2026). */
export const waveLeft=(column:{alive:number})=>Math.max(0,(column.alive-LANDFALL.floor)/(1-LANDFALL.floor));
/** 0-1 how far a crest line at z (wave-local) has died on the sand at x (waveLandfall). */
export function landfallAt(p:BreakProfile,x:number,z:number){
 const shore=breakShoreZ(p,x);return shore===Infinity?0:smooth(shore-LANDFALL.before,shore+LANDFALL.after,z+LANDFALL.lead);
}
/** One crest column of the travelling wave. Pass a frame's waveLifecycle
 * state to share it across columns; results match sampleTravellingWave exactly. */
export function travellingWaveColumn(x:number,time:number,s:WaveSettings,state?:ReturnType<typeof waveLifecycle>){
 s=resolveSessionWaveSettings(s);state??=waveLifecycle(time,s);
 const column=waveColumn(x,state.peelTime,s,state.breaking,state.reef);
 const alive=1-(1-LANDFALL.floor)*waveLandfall(x,time,s,state);
 // (Past the reef's end a bending crest (CREST_BEND) wraps in toward land, metres in z.)
 // (Only as it breaks on the reef: the set's lines out the back come in straight, or their bent ends swung in across the
 // ridden wave.)
 const curve=crestBend(s),along=curve?x-breakPosition(s.profile!,1):0,bend=curve?crestBendOffset(curve,along)*state.breaking:0;
 // (Each cross-section stretched by 1/cos of the crest's turn, so across the crest it keeps its own shape.)
 const stretch=curve?1+(crestStretchAt(x,s)-1)*state.breaking:1;
 // (And its frame for the water's surface pattern, wave-surface-distance.ts: the sine of the crest's turn there, and how
 // much further the crest has run along its bend than along x.)
 const turn=curve?crestBendSlope(curve,along)*state.breaking:0,crestSin=turn/Math.hypot(1,turn),crestArc=curve?crestBendArcExcess(curve,along)*state.breaking:0;
 // The column's crest line, bent round the point and over the seabed (break-profile.ts crestAt), once for all its points.
 const crest=(s.secret?state.z:crestAt(s.profile,x,state.z,state.travel))+bend;
 // The drained basin may nearly dry the reef but never cuts through it.
 if(column.drawDepth>0&&s.profile){
  const zScale=mix(1.65,1,state.build),yScale=mix(.24,1,state.build);
  column.drawDepth=Math.min(column.drawDepth,reefDrawSeabedCap(s.profile,x,crest+column.drawTrough*zScale*stretch,zScale*stretch,column.drawSlope)/yScale);
 }
 // (The wave pool's wedges, wave-pool-wedge.ts: each cross wave sent in at 45° adds to this wave's water where it goes.)
 const cross=s.pool&&!s.profile&&!s.secret?poolCrossFrames(s,state.peelTime,crest):undefined;
 return {x,time,s,state,column,alive,crest,bend,stretch,crestSin,crestArc,cross};
}
export type TravellingWaveColumn=ReturnType<typeof travellingWaveColumn>;
export function sampleTravellingWaveAt(c:TravellingWaveColumn,u:number,drawOut?:ReefDrawSample):[number,number,number]{
 const {x,time,s,state}=c;
 const p=sampleWaveAt(c.column,u,drawOut);
 if(drawOut)drawOut.draw*=mix(.24,1,state.build);
 const localRipple=oceanSwell(x,p[2],state.peelTime)*.5;
 const z=c.crest+p[2]*mix(1.65,1,state.build)*c.stretch+(s.secret?s.secret.offset-.025*(x-s.secret.origin):0)+(s.fork?forkOffset(s.fork,x):0);
 // Rebound-ridge helpers remain available for a future rocky point break.
 // Do not apply them to the current open-water wave.
 // (At a hard shore, a point's rock edge, every part of it, the lip too, flattens into the rock: HARD_SHORE.)
 const ashore=s.secret?1:1-(1-LANDFALL.floor)*hardShoreClip(s.profile,x,z);
 const y=(p[1]-localRipple)*mix(.24,1,state.build)*c.alive*ashore+oceanSwell(x,z,time)*.5;
 // (The wave pool's cross wave on it: its height, and its pitching top leaning forward the way it runs.)
 if(c.cross){const d=poolCrossDisplaceAll(c.cross,x,z,poolCross);return [x+d.lx,y+d.y,z+d.lz];}
 return [x,y,z];
}
/** World-space height (<=0) that the reef draw-down removes from the
 * forewater (u < 1/7) of a travelling column. The renderer feathers the sheet
 * edge into the sea; it keeps this part out of that feather so the drawn-down
 * slope a waiting paddler rests on is drawn where gameplay feels it. */
export function travellingForewaterDraw(c:TravellingWaveColumn,u:number){
 if(!(c.column.drawDepth>0)||u>=1/7)return 0;
 const out={draw:0};sampleTravellingWaveAt(c,u,out);return -out.draw;
}
export function sampleTravellingWave(x:number,u:number,time:number,s:WaveSettings):[number,number,number]{
 return sampleTravellingWaveAt(travellingWaveColumn(x,time,s),u);
}
/** sampleTravellingWave at one time, for a query taking many points across a few crest columns (a contact search):
 * each column is built once, for its last few x, instead of for every point. The same bits (sampleTravellingWave builds
 * the same column every time). Keep one for a single query: the settings and break may change between frames. */
export function travellingWaveSampler(time:number,s:WaveSettings){
 const xs=[NaN,NaN,NaN,NaN],columns:(TravellingWaveColumn|undefined)[]=[undefined,undefined,undefined,undefined];let next=0;
 return (x:number,u:number):[number,number,number]=>{
  let c:TravellingWaveColumn|undefined;
  for(let k=0;k<4;k++)if(xs[k]===x){c=columns[k];break;}
  if(!c){c=travellingWaveColumn(x,time,s);xs[next]=x;columns[next]=c;next=(next+1)%4;}
  return sampleTravellingWaveAt(c,u);
 };
}
export function travellingFoamColumn(x:number,time:number,s:WaveSettings,state?:ReturnType<typeof waveLifecycle>){
 state??=waveLifecycle(time,s);
 // (Its foam goes with it as it dies on the sand, waveLandfall: left white on the flattened wave it lay across the beach.)
 return {scale:smooth(.96,1,state.breaking)*(1-waveLandfall(x,time,s,state)),column:foamColumn(x,state.peelTime,s)};
}
export type TravellingFoamColumn=ReturnType<typeof travellingFoamColumn>;
export function travellingFoamAt(c:TravellingFoamColumn,u:number){return c.scale*surfaceFoamAt(c.column,u);}
export function travellingFoam(x:number,u:number,time:number,s:WaveSettings){
 return travellingFoamAt(travellingFoamColumn(x,time,s),u);
}
