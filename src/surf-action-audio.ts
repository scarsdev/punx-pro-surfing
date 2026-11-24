import {TUBE_SOUNDS,renderTubeSound,type TubeSound} from './tube-rhythm-sounds';
import {startAllocatedSource,connectAllocatedSource,allocatedBuffer,allocatedBuffers,createAssignedCues,audioSlug,assignedVariations,nextVariationIndex} from './audio-allocations';
import {SCORE_BANDS,scoreBandClips,scoreBandEvent,scoreBandFor,type ScoreBandKind} from './score-bands';
import {HIGH_SCORE_URL,NEW_HIGH_SCORE_TAKES} from './sound-takes';
import {superAirRotationDegrees,createAirRotationMilestones,rotationVoiceEvent} from './surf-air-rotation-milestones';
import type {AerialState} from './surf-aerial';
import type {TrickScore} from './surf-scoring';
import {createPraiseShuffle} from './surf-feedback-audio';
import {ARCADE_AUDIO} from './arcade-audio';
import {HOLD_BULLSEYE_EVENT} from './surf-hold-gauge';
import {flowHitSound} from './surf-flowmeter-timing';
import {sectionCallEvent,type SectionCall,SUPER_WEDGE_CALL,SUPER_WEDGE_LANDED_CALL,WAIMEA_SHOREY_CALL} from './section-call-events';
import type {TailFlairState} from './surf-tail-flair';
import {CUTBACK_HELD_TOO_LONG} from './surf-cutback';
import {isGaugedReentry,snapReleaseSinceHit} from './surf-frontside-snap';
import {CLOSEOUT_TURN} from './surf-closeout-turn';
import {gameAudioOut} from './game-audio-tape';

export const PERFECT_CHEER_URLS=[1,2,3].map(n=>`/audio/actions/perfect-cheer-0${n}.mp3`);

/** The trick score's sound by points band (score-bands.ts): each band's built-in takes, through its own audio event. */
const SCORE_BAND_SOUNDS=Object.fromEntries(SCORE_BANDS.map(band=>[band.kind,{url:scoreBandClips(band)[0],gain:.65,takes:scoreBandClips(band),event:scoreBandEvent(band)}])) as unknown as Record<ScoreBandKind,{url:string;gain:number;takes:readonly string[];event:string}>;
export const SURF_ACTION_SOUNDS={
 ...SCORE_BAND_SOUNDS,
 fire:{url:'/audio/actions/sky-high-fire.mp3',gain:.55},
 landing:{url:'/audio/actions/air-landing.mp3',gain:.6},
 shoveit:{url:'/audio/actions/shove-it.mp3',gain:.65},
 rodeo:{url:'/audio/actions/rodeo-clown.mp3',gain:.65},
 // The supplied Superman cue is an edge-triggered trick effect. It is not a
 // held-frame loop; aerialSoundEvents emits it once when execution begins.
 superman:{url:ARCADE_AUDIO.supermanAir,gain:.45},
 // One discovery edge from the playable split-wave encounter.
 hiddenReturn:{url:'/audio/actions/hidden-return.mp3',gain:.65},
 hiddenPath:{url:'/audio/actions/hidden-wave-path.mp3',gain:.6},
 superAirApproach:{url:'/audio/actions/super-air-approach.mp3',gain:.65},
 perfect:{url:PERFECT_CHEER_URLS[0],gain:.65},
 /** A new high score (sfx:new-high-score): the High Score jingle's four takes until the player assigns their own. */
 newHighScore:{url:HIGH_SCORE_URL,gain:.6,takes:NEW_HIGH_SCORE_TAKES,event:'sfx:new-high-score'},
} as const;
export type SurfActionSound=keyof typeof SURF_ACTION_SOUNDS;
const BUILT_IN_TRICKS:readonly string[]=['shoveit','rodeo','superman'];
/** The wildlife and hazard sound slots (audio-allocations.ts). */
export type WildlifeSound='sfx:dolphins'|'sfx:turtle'|'sfx:whale'|'sfx:orca'|'sfx:wildlife-bonus'|'sfx:shark-warning'|'sfx:shark-bail'|'sfx:bluebottles'|'sfx:jellyfish-sting'|'sfx:drop-in'|'sfx:jetski'|'sfx:kayaker-angry'|'sfx:dinghy'|'sfx:kook'|'sfx:obstacle-hit'|'sfx:hurdle'|'sfx:kayak-air'|'sfx:kayak-spray'|'sfx:kayak-hit';
export type SurfActionReplayGroup='assigned'|'score'|'superAirCue'|'superAirSfx'|'orb'|'flowFull'|'flowSpend'|'flowDemerit'|'run'|'wildlife'|'yell'|'lifeguard'|'crewCall'|'whaleSong'|'whale'|'rotation'|'section'|'gauge'|'moveSfx'|'moveFollow'|'hazardAlert'|'hazardBeep'|'tubeBeat'|'tubeNote'|'tubeCall';
export type SurfActionReplayEvent=
 |{time:number;target:'cue';id:SurfActionSound}
 |{time:number;target:'assigned';group:SurfActionReplayGroup;id:string;fallback?:string;timingHandled?:boolean;gain?:number;rate?:number}
 |{time:number;target:'fire-stop'}
 |{time:number;target:'rotation-stop'};
type SurfActionReplayInput=SurfActionReplayEvent extends infer Event?Event extends {time:number}?Omit<Event,'time'>:never:never;
export const FIRE_AUDIO_FADE={in:.32,out:.65} as const;
/** Called when a score stamp appears, not on provisional point increments: a banked score's points band (score-bands.ts);
 * a move not banked yet only the first band's. */
export function scoreSoundEvents(score:Pick<TrickScore,'points'|'status'>):SurfActionSound[]{
 return [score.status==='banked'?scoreBandFor(score.points).kind:'score'];
}
export function aerialSoundSnapshot(a:AerialState){
 return {flightTime:a.flightTime,rotationDegrees:superAirRotationDegrees(a),specialId:a.trick.phase==='executing'?a.trick.id:null,grabId:a.grab?.weight>.9?a.grab.id:null,phase:a.phase,fire:!!a.superAir,landings:a.landings,
  perfect:a.trick.timing==='perfect'&&(a.trick.phase==='recovering'||a.trick.phase==='caught'),
  shoveit:a.trick.id==='shoveit'&&a.trick.phase==='executing',rodeo:a.trick.id==='rodeo'&&a.trick.phase==='executing',
  superman:a.trick.id==='superman'&&a.trick.phase==='executing'};
}
/** Observe every physics step, including transitions between rendered frames. */
export function aerialSoundEvents(before:ReturnType<typeof aerialSoundSnapshot>,after:ReturnType<typeof aerialSoundSnapshot>):SurfActionSound[]{
 const events:SurfActionSound[]=[],flying=after.phase==='launch'||after.phase==='flight';
 if(flying&&before.phase!=='launch'&&before.phase!=='flight'&&after.fire)events.push('fire');
 if(after.phase==='landing'&&after.landings>before.landings)events.push('landing');
 if(flying&&after.shoveit&&!before.shoveit)events.push('shoveit');
 if(flying&&after.rodeo&&!before.rodeo)events.push('rodeo');
 if(flying&&after.superman&&!before.superman)events.push('superman');
 if(flying&&after.perfect&&!before.perfect)events.push('perfect');
 return events;
}

/** The basic moves' SFX slots (audio-allocations.ts): the cutback (Circle on the face), its speed carve (a double tap),
 * its tail spinning out (held on past the power end) and its wipeout (held through the slide-out); the re-entry's hit
 * (Square at the lip); the snap's hit (Triangle frontside, or the vertical snap) and the fin blast's (Triangle
 * backside), on into its tailslide; the floater onto the lip and its landing; the closeout turn's hit and its landing. */
export type MoveSound='sfx:cutback'|'sfx:speed-carve'|'sfx:cutback-spin-out'|'sfx:cutback-wipeout'|'sfx:reentry'|'sfx:snap'|'sfx:fin-blast'|'sfx:tailslide'
 |'sfx:floater'|'sfx:floater-landing'|'sfx:closeout-hit'|'sfx:closeout-landing';
export function moveSoundSnapshot(m:{tailFlair:TailFlairState;reason?:string}){
 const f=m.tailFlair,on=f.phase!=='idle'&&f.phase!=='failed',cutback=f.mode==='cutback',closeout=f.mode==='closeout';
 return {id:f.id,cutback:cutback&&(f.phase==='pivot'||f.phase==='slide'),speedCarve:cutback&&!!f.speedCarve,spun:cutback&&(f.timing==='spun'||f.timing==='lame'),
  heldTooLong:cutback&&f.phase==='failed'&&m.reason===CUTBACK_HELD_TOO_LONG,reentryHit:isGaugedReentry(f)&&snapReleaseSinceHit(f)>=0,
  snapHit:f.mode==='release'&&f.release!==false&&snapReleaseSinceHit(f)>=0||f.mode==='snap'&&on,
  // (Named "to tailslide" past this, surf-scoring.ts.)
  finBlast:f.mode==='reo'&&on,tailslide:f.mode==='reo'&&(f.extra??0)>.3,
  floater:f.mode==='floater'&&on,floaterLanding:f.mode==='floater'&&(f.phase==='reentry'&&(f.sweep??0)>=1||f.phase==='landed'),
  // (Its climb up to the lip holds the hit's clock at 0.)
  closeoutHit:closeout&&(f.phase==='pivot'?!((f.climb??0)>0)&&f.time>=CLOSEOUT_TURN.hit*CLOSEOUT_TURN.apexAt:on),closeoutLanding:closeout&&(f.phase==='reentry'||f.phase==='landed')};
}
/** Each moment's flag in the snapshot, its slot, and whether it follows on from the move's first sound (played on a
 * voice of its own so it never cuts that one short). */
const MOVE_MOMENTS=[['spun','sfx:cutback-spin-out',true],['heldTooLong','sfx:cutback-wipeout',true],['reentryHit','sfx:reentry',false],['snapHit','sfx:snap',false],
 ['finBlast','sfx:fin-blast',false],['tailslide','sfx:tailslide',true],['floater','sfx:floater',false],['floaterLanding','sfx:floater-landing',true],
 ['closeoutHit','sfx:closeout-hit',false],['closeoutLanding','sfx:closeout-landing',true]] as const;
export const followsOnMoveSound=(id:MoveSound)=>MOVE_MOMENTS.some(([,sound,follows])=>sound===id&&follows);
/** Each move's moment, once (every physics step, as aerialSoundEvents): a new move has a new id. */
export function moveSoundEvents(before:ReturnType<typeof moveSoundSnapshot>,after:ReturnType<typeof moveSoundSnapshot>):MoveSound[]{
 const events:MoveSound[]=[],was=(key:keyof typeof after)=>before.id===after.id&&!!before[key];
 // (A double tap made before the cutback could start is a speed carve from its first step.)
 if(after.cutback&&!was('cutback'))events.push(after.speedCarve?'sfx:speed-carve':'sfx:cutback');
 else if(after.speedCarve&&!was('speedCarve'))events.push('sfx:speed-carve');
 for(const [key,id] of MOVE_MOMENTS)if(after[key]&&!was(key))events.push(id);
 return events;
}

/** Short event effects and a flight-bound fire cue. Each kind has at most
 * one voice; a new occurrence replaces its old tail. Never replay stale events
 * after loading, mute, or a blocked gesture. Only fire sustains until flight ends. */
export function createSurfActionAudio(seed=0xc4ee12){
 const rotationCue=createAssignedCues(),rotationMilestones=createAirRotationMilestones();rotationCue.setVolume(.8);
 let lastRotation=0;
 const assigned=createAssignedCues(),scoreReplacement=createAssignedCues(),superAirCue=createAssignedCues(),superAirSfx=createAssignedCues(),orbFilling=createAssignedCues(),flowFull=createAssignedCues(),flowSpend=createAssignedCues(),flowDemerit=createAssignedCues(),runCue=createAssignedCues(),wildlifeCues=createAssignedCues(),kayakerYells=createAssignedCues(),lifeguardVoice=createAssignedCues(),girlVoice=createAssignedCues(),whaleSongs=createAssignedCues(),whaleCues=createAssignedCues(),sectionCalls=createAssignedCues(),gaugeCue=createAssignedCues(),moveSfx=createAssignedCues(),moveFollow=createAssignedCues(),hazardAlerts=createAssignedCues(),hazardBeeps=createAssignedCues(),tubeBeat=createAssignedCues(),tubeNote=createAssignedCues(),tubeCall=createAssignedCues();hazardAlerts.setVolume(.8);hazardBeeps.setVolume(.8);assigned.setVolume(.8);moveSfx.setVolume(.8);moveFollow.setVolume(.8);sectionCalls.setVolume(.8);gaugeCue.setVolume(.8);scoreReplacement.setVolume(.8);superAirCue.setVolume(.8);superAirSfx.setVolume(.8);orbFilling.setVolume(.8);flowFull.setVolume(.8);flowSpend.setVolume(.8);flowDemerit.setVolume(.8);runCue.setVolume(.8);wildlifeCues.setVolume(.8);kayakerYells.setVolume(.8);lifeguardVoice.setVolume(.8);girlVoice.setVolume(.8);whaleSongs.setVolume(.8);whaleCues.setVolume(.8);
 let ctx:AudioContext|undefined,master:GainNode|undefined,loading:Promise<void>|undefined,resuming:Promise<void>|undefined;
 const buffers=new Map<SurfActionSound,AudioBuffer[]>();
 const chooseCheer=createPraiseShuffle(PERFECT_CHEER_URLS.length,seed);
 let lastPerfectClip='';
 const voices=new Map<SurfActionSound,{source:AudioBufferSourceNode;gain:GainNode;started:number;stopAt?:number}>();
 // Looping gameplay beds share this action master without becoming one-shot
 // events. That keeps gesture gating, mute, effects volume and tab suspension
 // consistent with the existing trick and score sounds.
 const loopVoices=new Map<string,{source:AudioBufferSourceNode;gain:GainNode;started:number;stopping?:boolean}>();
 const loopBuffers=new Map<string,AudioBuffer>();
 const loopLoading=new Map<string,Promise<void>>();
 const loopRequests=new Map<string,{url:string;gain:number;rate:number;eventId?:string}>();
 const starts=Object.fromEntries(Object.keys(SURF_ACTION_SOUNDS).map(kind=>[kind,0])) as Record<SurfActionSound,number>;
 let muted=false,hidden=false,disposed=false,blocked=false,error='',volume=.8;
 let replayRecording=false,replayClock=0;
 const replayEvents:SurfActionReplayEvent[]=[];
 const recordReplayEvent=(event:SurfActionReplayInput)=>{if(replayRecording)replayEvents.push({...event,time:replayClock} as SurfActionReplayEvent);};
 const replayGroups:Record<SurfActionReplayGroup,ReturnType<typeof createAssignedCues>>={assigned,score:scoreReplacement,superAirCue,superAirSfx,orb:orbFilling,flowFull,flowSpend,flowDemerit,run:runCue,wildlife:wildlifeCues,yell:kayakerYells,lifeguard:lifeguardVoice,crewCall:girlVoice,whaleSong:whaleSongs,whale:whaleCues,rotation:rotationCue,section:sectionCalls,gauge:gaugeCue,moveSfx,moveFollow,hazardAlert:hazardAlerts,hazardBeep:hazardBeeps,tubeBeat,tubeNote,tubeCall};
 /** The tube rhythm's built-in sounds, until a slot has one (tube-rhythm-sounds.ts): drawn once per kind, then each
  * press plays the frame it lands, on the effects master. */
 const tubeBuffers=new Map<TubeSound,AudioBuffer>();
 function synthTube(kind:TubeSound){
  if(!ctx||!master||muted||hidden||blocked||disposed||!volume||ctx.state!=='running')return;
  let buffer=tubeBuffers.get(kind);
  if(!buffer){const data=renderTubeSound(kind,ctx.sampleRate);buffer=ctx.createBuffer(1,data.length,ctx.sampleRate);buffer.getChannelData(0).set(data);tubeBuffers.set(kind,buffer);}
  const source=ctx.createBufferSource(),g=ctx.createGain();source.buffer=buffer;g.gain.value=TUBE_SOUNDS[kind].gain;
  source.connect(g);g.connect(master);source.onended=()=>{source.disconnect();g.disconnect();};source.start();
 }
 function playAssigned(group:SurfActionReplayGroup,id:string,fallback?:string,timingHandled=false,expression?:{gain:number;rate:number}){
  if(group==='rotation'&&(disposed||muted||hidden||!volume))return false;
  const mixer=replayGroups[group],played=mixer.play(id,fallback,timingHandled||expression?{...(timingHandled?{timingHandled:true}:{}),...expression}:undefined);
  if(played)recordReplayEvent({target:'assigned',group,id,...(fallback?{fallback}:{}),...(timingHandled?{timingHandled:true}:{}),...expression});
  return played;
 }
 const kinds=Object.keys(SURF_ACTION_SOUNDS) as SurfActionSound[];
 function stop(kind:SurfActionSound){
  const voice=voices.get(kind);if(!voice)return;
  voice.source.onended=null;voice.source.stop();voice.source.disconnect();voice.gain.disconnect();voices.delete(kind);
 }
 function stopLoopVoice(key:string,fade=0){
  const voice=loopVoices.get(key);if(!voice)return;
  if(voice.stopping&&fade>0)return;
  voice.source.onended=null;
  if(!ctx||fade<=0||ctx.state!=='running'){loopVoices.delete(key);voice.source.stop();voice.source.disconnect();voice.gain.disconnect();return;}
  const now=ctx.currentTime,param=voice.gain.gain;
  param.cancelScheduledValues(now);param.setValueAtTime(param.value,now);param.linearRampToValueAtTime(0,now+fade);
  voice.stopping=true;voice.source.onended=()=>{voice.source.disconnect();voice.gain.disconnect();if(loopVoices.get(key)===voice){loopVoices.delete(key);if(loopRequests.has(key))startRequestedLoops();}};
  voice.source.stop(now+fade+.02);
 }
 /** Everything stops; `keepVoices`: the lifeguard's and the bikini girl's lines play on to their end (a new wave starting
  * mid-line: the user, Nov 14 2026, "sometimes we hear a second or two of him talking but never the complete audio"). */
 function reset(keepVoices=false){if(!keepVoices){lifeguardVoice.stop();girlVoice.stop();}rotationMilestones.reset();rotationCue.stop();lastRotation=0;replayRecording=false;replayEvents.length=0;assigned.stop();scoreReplacement.stop();superAirCue.stop();superAirSfx.stop();orbFilling.stop();flowFull.stop();flowSpend.stop();flowDemerit.stop();runCue.stop();wildlifeCues.stop();kayakerYells.stop();whaleSongs.stop();whaleCues.stop();sectionCalls.stop();gaugeCue.stop();moveSfx.stop();moveFollow.stop();hazardAlerts.stop();hazardBeeps.stop();tubeBeat.stop();tubeNote.stop();tubeCall.stop();kinds.forEach(stop);for(const key of [...loopVoices.keys()])stopLoopVoice(key);loopRequests.clear();}
 function resume(){
  if(!ctx||hidden||disposed||blocked||ctx.state==='running')return Promise.resolve();
  if(resuming)return resuming;
  resuming=ctx.resume().catch(e=>{if(!disposed){blocked=true;error=String(e);}}).finally(()=>{
   resuming=undefined;if(!disposed&&hidden&&ctx?.state==='running')void ctx.suspend();
  }).then(()=>{if(!disposed&&!hidden&&ctx?.state==='running')startRequestedLoops();});return resuming;
 }
 function loadLoop(key:string,url:string,eventId?:string){
  const cached=loopBuffers.get(key);if(cached)return Promise.resolve();
  const active=loopLoading.get(key);if(active)return active;
  const task=(async()=>{const decoded=await allocatedBuffer(ctx!,url,eventId);if(!disposed)loopBuffers.set(key,decoded);})().finally(()=>loopLoading.delete(key));
  loopLoading.set(key,task);return task;
 }
 function startRequestedLoops(){for(const [key,request] of loopRequests)startLoop(key,request.url,request.gain,request.eventId,request.rate);}
 function unlock(){
  if(disposed)return Promise.resolve();
  if(loading)return loading;
  loading=(async()=>{
   try{
    ctx??=new AudioContext();if(!master){master=ctx.createGain();master.gain.value=muted?0:volume;master.connect(gameAudioOut(ctx));}
    blocked=false;error='';await resume();if(disposed||blocked)return;
    const loaded=await Promise.all(kinds.filter(kind=>!buffers.has(kind)).map(async kind=>{
     const sound:{url:string;takes?:readonly string[];event?:string}=SURF_ACTION_SOUNDS[kind];
     // A score band: its assigned variations, else its assigned clip, else its built-in takes.
     const variants=sound.takes&&sound.event?await allocatedBuffers(ctx!,sound.url,sound.event,sound.takes)
      :await Promise.all((kind==='perfect'?PERFECT_CHEER_URLS:[sound.url]).map(async url=>allocatedBuffer(ctx!,url)));
     return [kind,variants] as const;
    }));
    if(!disposed)for(const [kind,buffer] of loaded)buffers.set(kind,buffer);
    if(!disposed)startRequestedLoops();
   }catch(e){if(!disposed)error=e instanceof Error?e.message:String(e);}
  })().finally(()=>{loading=undefined;});return loading;
 }
 /** A looping bed (`eventId`: the audio library slot whose assigned clip replaces `url`), at `rate` playback speed. */
 function startLoop(key:string,url:string,gainLevel=.18,eventId?:string,rate=1){
  loopRequests.set(key,{url,gain:Math.max(0,gainLevel),rate,eventId});
  if(!ctx||!master||muted||hidden||disposed||blocked||ctx.state!=='running')return false;
  if(loopVoices.has(key))return true;
  const buffer=loopBuffers.get(key);
  if(!buffer){void loadLoop(key,url,eventId).then(()=>{const r=loopRequests.get(key);if(r)startLoop(key,url,r.gain,eventId,r.rate);}).catch(e=>{if(!disposed)error=e instanceof Error?e.message:String(e);});return false;}
  const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;source.loop=true;if(source.playbackRate)source.playbackRate.value=rate;gain.gain.value=Math.max(0,gainLevel);
  // (A loop that can be heard from far off starts somewhere in its bed, so two of them never start in step.)
  const offset=eventId?Math.random()*buffer.duration:0;connectAllocatedSource(ctx!,source,gain);gain.connect(master);
  const voice={source,gain,started:ctx.currentTime};loopVoices.set(key,voice);
  source.onended=()=>{source.disconnect();gain.disconnect();if(loopVoices.get(key)===voice)loopVoices.delete(key);};
  startAllocatedSource(ctx!,source,0,offset);return true;
 }
 /** A running loop's level and playback speed, eased toward them (the props in the water fading with distance). */
 function setLoop(key:string,gainLevel:number,rate=1){
  const request=loopRequests.get(key);if(request){request.gain=Math.max(0,gainLevel);request.rate=rate;}
  const voice=loopVoices.get(key);if(!ctx||!voice||voice.stopping)return;
  const now=ctx.currentTime;voice.gain.gain.setTargetAtTime?.(Math.max(0,gainLevel),now,.12);voice.source.playbackRate?.setTargetAtTime(rate,now,.25);
 }
 function stopLoop(key:string,fade=.5){loopRequests.delete(key);stopLoopVoice(key,fade);}
 function cue(kind:SurfActionSound){
   const variants=buffers.get(kind);
   if(!ctx||!master||!variants?.length||muted||volume===0||hidden||disposed||blocked||ctx.state!=='running')return false;
   const event=(SURF_ACTION_SOUNDS[kind] as {event?:string}).event;
   // The cheers' own shuffle; a score band's takes through its event's shuffled bag (never the same twice running).
   const index=kind==='perfect'?chooseCheer():event&&variants.length>1?nextVariationIndex(event,`${kind}:${variants.length}`,variants.length):0,buffer=variants[index];
   recordReplayEvent({target:'cue',id:kind});
   if(kind==='perfect')lastPerfectClip=PERFECT_CHEER_URLS[index];
   stop(kind);const source=ctx.createBufferSource(),gain=ctx.createGain();
   source.buffer=buffer;source.loop=kind==='fire';
   const now=ctx.currentTime;
   gain.gain.value=kind==='fire'?0:SURF_ACTION_SOUNDS[kind].gain;
   if(kind==='fire'){
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(SURF_ACTION_SOUNDS.fire.gain,now+FIRE_AUDIO_FADE.in);
   }
   connectAllocatedSource(ctx!,source,gain);gain.connect(master);const voice={source,gain,started:now};voices.set(kind,voice);
   source.onended=()=>{source.disconnect();gain.disconnect();if(voices.get(kind)===voice)voices.delete(kind);};
   startAllocatedSource(ctx!,source);starts[kind]++;return true;
 }
 function finishFire(){
  const voice=voices.get('fire');if(!ctx||!voice||voice.stopAt!==undefined)return;
  recordReplayEvent({target:'fire-stop'});
  const now=ctx.currentTime,param=voice.gain.gain;
  // Preserve a partly completed attack, including very short/broken launches.
  const level=SURF_ACTION_SOUNDS.fire.gain*Math.min(1,Math.max(0,(now-voice.started)/FIRE_AUDIO_FADE.in));
  param.cancelScheduledValues(now);param.setValueAtTime(level,now);
  voice.stopAt=now+FIRE_AUDIO_FADE.out;
  param.linearRampToValueAtTime(0,voice.stopAt);voice.source.stop(voice.stopAt+.02);
 }
 return {
  unlock,cue,startLoop,setLoop,stopLoop,
  beginReplayRecording(at:number){replayEvents.length=0;replayClock=at;replayRecording=true;},
  setReplayTime(at:number){if(Number.isFinite(at))replayClock=at;},
  endReplayRecording(){replayRecording=false;},
  takeReplayEvents(){return replayEvents.splice(0);},
  replayEvent(event:SurfActionReplayEvent){
   if(disposed)return false;
   if(event.target==='cue')return cue(event.id);
   if(event.target==='fire-stop'){finishFire();return true;}
   if(event.target==='rotation-stop'){rotationCue.stop();return true;}
   const mixer=replayGroups[event.group];
   return mixer.play(event.id,event.fallback,{...(event.timingHandled?{timingHandled:true}:{}),...(event.gain!==undefined?{gain:event.gain}:{}),...(event.rate!==undefined?{rate:event.rate}:{})});
  },
  useSuperAir(){if(!disposed)playAssigned('flowSpend','sfx:use-super-air');},
  /** The flow meter took a demerit (surf-flowmeter.ts): a stall, wasted pump, repeat, sloppy landing, Lame or wipeout. */
  flowDemerit(){if(!disposed)playAssigned('flowDemerit','sfx:flow-demerit');},
  /** The 2-minute run (timed-run.ts): a C-O-M-B-O letter, all five, the letters lost, a score target beaten, the horn;
   * and a stat point found (stat-points.ts). */
  /** Wildlife and hazards on the wave (wildlife.ts), and a drop-in in a heat. */
  /** A wildlife or hurdle cue: its own slot, else `fallback`'s (the kayakers aired: the hurdle cue). */
  wildlifeCue(id:WildlifeSound,fallback?:WildlifeSound){if(!disposed)playAssigned('wildlife',id,fallback);},
  /** A strike's thunder arriving (sfx:thunder, lightning.ts): quieter and deeper the further off it struck. */
  thunder(gain:number,rate:number){if(!disposed)playAssigned('wildlife','sfx:thunder',undefined,false,{gain,rate});},
  /** The kayakers yelling abuse (sfx:kayaker-abuse, its next variation): their own voice, over the hurdle cues. */
  kayakerAbuse(){if(!disposed)playAssigned('yell','sfx:kayaker-abuse');},
  /** Popped up before the wave could lift him (sfx:too-early, its next variation: "Too early!", "Not yet!"), on the voices. */
  tooEarly(){if(!disposed)playAssigned('yell','sfx:too-early');},
  /** The bikini girl on a loose jet ski or in a dinghy calling out as he comes past her (sfx:bikini-girl-call, its next
   * variation): a voice of her own, so no one else's line (his yells, the kayakers', the lifeguard's) cuts hers short;
   * `gain` as near as he is (prop-audio.ts voiceLevel), followed as she rides along (crewVoiceLevel). */
  bikiniGirlCall(gain=1){if(!disposed&&gain>0)playAssigned('crewCall','sfx:bikini-girl-call',undefined,false,{gain:Math.max(0,Math.min(1,gain)),rate:1});},
  /** The lifeguard on the safety ski yelling out to him (sfx:lifeguard-yell, its next variation): a voice of his own,
   * never cut short by anyone else's line; `gain` as near as he is, followed as the ski comes in (crewVoiceLevel). */
  lifeguardYell(gain=1){if(!disposed&&gain>0)playAssigned('lifeguard','sfx:lifeguard-yell',undefined,false,{gain:Math.max(0,Math.min(1,gain)),rate:1});},
  /** The lifeguard's or the girl's line still playing. */
  crewTalking(who:'lifeguard'|'girl'){return (who==='lifeguard'?lifeguardVoice:girlVoice).playing;},
  /** One of these events' lines is playing now (or about to start, its offset still to run): the surfer's own after a
   * wipeout, which the wave's end waits for (wipe-voice-hold.ts). */
  talking(ids:readonly string[]){return Object.values(replayGroups).some(cue=>!!cue.event&&ids.includes(cue.event));},
  /** Their line's level as it plays (0-1): as near as the speaker is now. */
  crewVoiceLevel(who:'lifeguard'|'girl',gain:number){(who==='lifeguard'?lifeguardVoice:girlVoice).setGain(gain);},
  /** Ridden in to the beach, the fins dig into the sand and stop the board (beach-faceplant.ts): his shocked yelp
   * (sfx:faceplant-shock, its next variation), on the voices; then his face-plant in the sand (sfx:faceplant), apart
   * from them so the yelp plays on through it. */
  faceplantShock(){if(!disposed)playAssigned('yell','sfx:faceplant-shock');},
  /** Back on his board after a hold-down, shaking his head (wipeout-upset.ts). */
  wipeoutUpset(){if(!disposed)playAssigned('yell','sfx:wipeout-upset');},
  faceplant(){if(!disposed)playAssigned('wildlife','sfx:faceplant');},
  /** A whale singing before it launches, launching, or crashing back down (sfx:whale-sing, -launch, -splash, their
   * next variation): voices of their own (the song never cut off by its launch), `gain` 0-1 for how far off it is. */
  whaleCue(id:'sfx:whale-sing'|'sfx:whale-launch'|'sfx:whale-splash',gain=1){if(!disposed&&gain>0)playAssigned(id==='sfx:whale-sing'?'whaleSong':'whale',id,undefined,false,{gain:Math.min(1,gain),rate:1});},
  runCue(id:'sfx:combo-letter'|'sfx:combo-complete'|'sfx:combo-lost'|'sfx:run-target'|'sfx:run-horn'|'sfx:stat-point'|'sfx:cheat'|'sfx:ig-boost'|'sfx:secret-tape'|'sfx:park-gap'|'sfx:park-new-gap'|'sfx:stack-bonus'|'sfx:stack-gnarly'|'sfx:stack-crazy'){if(!disposed)playAssigned('run',id);},
  flowFull(){if(!disposed)playAssigned('flowFull','sfx:flowmeter-full');},
  /** The commentator names a section forming ahead (section-callouts.ts): on its own voice, so it never
   * cuts off a trick or score sound, nor they it; a new call replaces the last. */
  sectionCall(kind:SectionCall){if(!disposed)playAssigned('section',sectionCallEvent(kind));},
  /** A barrel blowout is winding up: warn the surfer before the blast. */
  blowoutWarning(){if(!disposed)playAssigned('assigned','sfx:barrel-blowout');},
  /** The shorebreak threw the surfer up onto the dry sand. */
  sandSlam(){if(!disposed)playAssigned('assigned','sfx:sand-slam');},
  /** A closeout is coming (section-cue.ts): warn the surfer as the camera turns to show it. */
  closeoutIncoming(){if(!disposed)playAssigned('assigned','sfx:closeout-incoming');},
  /** A section is breaking down the line ahead (section-cue.ts: a backdoor or fast section): warn the surfer as the camera turns to show it. */
  sectionIncoming(){if(!disposed)playAssigned('assigned','sfx:section-incoming');},
  /** The hazard warning popping up on the wave face (hazard-face-mark.ts), on a voice of its own (the beeps never cut
   * it off, nor it a hazard's own call). */
  hazardAlert(){if(!disposed)playAssigned('hazardAlert','sfx:hazard-alert');},
  /** A beat of the hazard warning on the face, as loud and as high as hazard-face-mark.ts faceBeep has it for how near
   * the hazard is, on its own voice too. */
  hazardBeep(expression:{gain:number;rate:number}){if(!disposed)playAssigned('hazardBeep','sfx:hazard-beep',undefined,false,expression);},
  /** The tube rhythm's beat (tube-rhythm.ts; `accent`: the first of a phrase), on a voice of its own: its slot's sound,
   * else a built-in woodblock tick (tube-rhythm-sounds.ts) so the prompts can be hit in time. */
  tubeBeat(accent:boolean){if(!disposed&&!playAssigned('tubeBeat','sfx:tube-beat',undefined,false,{gain:accent?1:.7,rate:accent?1.12:1}))synthTube(accent?'accent':'beat');},
  /** A prompt's answer on its own voice, two slots (the user, Nov 22 2026: "custom sound event for a positive/hit and
   * sfx event for a miss"): hit in time (DIALLED; SOLID a touch quieter) plays the hit slot; missed (WOBBLE, WRONG RAIL,
   * LET GO) or well off the beat (SLOPPY, quieter) the miss slot. Unassigned, each grade's built-in (tube-rhythm-sounds.ts). */
  tubeNote(grade:'perfect'|'good'|'sloppy'|'miss'){if(!disposed&&!playAssigned('tubeNote',grade==='perfect'||grade==='good'?'sfx:tube-hit':'sfx:tube-miss',undefined,false,{gain:grade==='good'?.85:grade==='sloppy'?.7:1,rate:1}))synthTube(grade);},
  /** A phrase all dialled (IN THE POCKET): its slot only. */
  tubeCall(id:'sfx:tube-pocket'){if(!disposed)playAssigned('tubeCall',id);},
  /** A held move let go dead on the centre bar of its gauge's PERFECT zone (surf-hold-gauge.ts): the gauge's celebration
   * sound, on its own voice so it never cuts off the move's call. */
  holdBullseye(){if(!disposed)playAssigned('gauge',HOLD_BULLSEYE_EVENT);},
  /** A basic move's moment (moveSoundEvents): its SFX on voices of their own, so it never cuts off a trick's or a banked
   * move's call: the move's first sound on one, what follows on from it (a spin-out, a tailslide, a landing) on another
   * so the first plays on; the cutback's wipeout with the other wipeout sounds, so the spin-out's SFX plays on through it. */
  moveStep(before:ReturnType<typeof moveSoundSnapshot>,after:ReturnType<typeof moveSoundSnapshot>){
   if(!disposed)for(const id of moveSoundEvents(before,after))playAssigned(id==='sfx:cutback-wipeout'?'assigned':followsOnMoveSound(id)?'moveFollow':'moveSfx',id);
  },
  /** A closeout shut down with the surfer still in the tube. */
  closeoutSwallowed(){if(!disposed)playAssigned('assigned','sfx:closeout-swallowed');},
  /** Waimea's Super Wedge speed pad, ridden over: the commentator's "Super Wedge!" (super-wedge.ts), on the section voice. */
  superWedge(){if(!disposed)playAssigned('section',SUPER_WEDGE_CALL.id);},
  /** The Super Wedge flight splashed down clean past the Rock. */
  superWedgeLanded(){if(!disposed)playAssigned('section',SUPER_WEDGE_LANDED_CALL.id);},
  /** Waimea's shorey made (waimea-shorey.ts). */
  waimeaShorey(){if(!disposed)playAssigned('section',WAIMEA_SHOREY_CALL.id);},
  /** A fill hit the flow meter: `points` (HUD units) set how loud and how deep (flowHitSound). */
  orbFill(points?:number){if(!disposed)playAssigned('orb','sfx:orb-filling',undefined,true,points===undefined?undefined:flowHitSound(points));},
  scoreSmash(){if(!disposed)playAssigned('score','score:smash');},
  /** A new high score: a ride's points passing the best ride, or a new best 2-minute run (surf-session-records.ts). */
  newHighScore(){if(!disposed)cue('newHighScore');},
  scorePopup(score:Pick<TrickScore,'points'|'status'>&Partial<Pick<TrickScore,'name'|'rotation'|'kind'|'superAir'>>){
   if(score.status==='banked'){if(score.kind==='air'&&score.rotation){if(!score.superAir)playAssigned('assigned','spin:'+score.rotation);}else if(score.name)playAssigned('assigned','move:'+audioSlug(score.name));}
   // A new stamp replaces the previous score cue, including across bands.
   for(const band of SCORE_BANDS)stop(band.kind);
   for(const sound of scoreSoundEvents(score))cue(sound);
  },
  aerialStep(before:ReturnType<typeof aerialSoundSnapshot>,after:ReturnType<typeof aerialSoundSnapshot>){
   if(disposed)return;
   const flying=after.phase==='launch'||after.phase==='flight';
   if(flying&&after.fire&&(!(before.phase==='launch'||before.phase==='flight')||after.flightTime<before.flightTime)){rotationCue.stop();lastRotation=0;}
   for(const degrees of rotationMilestones.step(before,after)){lastRotation=degrees;playAssigned('rotation',rotationVoiceEvent(degrees));}
   if((before.phase==='launch'||before.phase==='flight')&&before.fire&&(!flying||!after.fire)){rotationCue.stop();recordReplayEvent({target:'rotation-stop'});}
   if(after.specialId&&after.specialId!==before.specialId&&!['shoveit','rodeo','superman'].includes(after.specialId))playAssigned('assigned','trick:'+after.specialId);
   if(after.grabId&&after.grabId!==before.grabId)playAssigned('assigned','grab:'+after.grabId);
   for(const sound of aerialSoundEvents(before,after)){if(sound==='fire'&&!disposed){playAssigned('superAirCue','trick:super-air');playAssigned('superAirSfx','sfx:super-air');}
    // The built-in trick sounds play preloaded; once their event has recorded variations, those take turns instead.
    if(BUILT_IN_TRICKS.includes(sound)&&assignedVariations('trick:'+sound)>1){playAssigned('assigned','trick:'+sound);continue;}
    cue(sound);}
   if(!after.fire||(after.phase!=='launch'&&after.phase!=='flight'))finishFire();
   if(after.phase==='wipeout')stop('perfect');
  },
  // Existing UI score stamps can appear when a replay auto-pauses. Let an
  // already-triggered one-shot finish then; hidden tabs suspend all tails.
  update(nextHidden:boolean){
   if(disposed)return;const wasHidden=hidden;hidden=nextHidden;assigned.setHidden(hidden);scoreReplacement.setHidden(hidden);superAirCue.setHidden(hidden);superAirSfx.setHidden(hidden);orbFilling.setHidden(hidden);flowFull.setHidden(hidden);flowSpend.setHidden(hidden);flowDemerit.setHidden(hidden);runCue.setHidden(hidden);wildlifeCues.setHidden(hidden);kayakerYells.setHidden(hidden);lifeguardVoice.setHidden(hidden);girlVoice.setHidden(hidden);whaleSongs.setHidden(hidden);whaleCues.setHidden(hidden);sectionCalls.setHidden(hidden);gaugeCue.setHidden(hidden);moveSfx.setHidden(hidden);moveFollow.setHidden(hidden);hazardAlerts.setHidden(hidden);hazardBeeps.setHidden(hidden);tubeBeat.setHidden(hidden);tubeNote.setHidden(hidden);tubeCall.setHidden(hidden);rotationCue.setHidden(hidden);
   if(hidden&&ctx?.state==='running')void ctx.suspend();else if(wasHidden&&!hidden)void resume();
  },
  reset,
  setMuted(value:boolean){muted=value;assigned.setMuted(value);scoreReplacement.setMuted(value);superAirCue.setMuted(value);superAirSfx.setMuted(value);orbFilling.setMuted(value);flowFull.setMuted(value);flowSpend.setMuted(value);flowDemerit.setMuted(value);runCue.setMuted(value);wildlifeCues.setMuted(value);kayakerYells.setMuted(value);lifeguardVoice.setMuted(value);girlVoice.setMuted(value);whaleSongs.setMuted(value);whaleCues.setMuted(value);sectionCalls.setMuted(value);gaugeCue.setMuted(value);moveSfx.setMuted(value);moveFollow.setMuted(value);hazardAlerts.setMuted(value);hazardBeeps.setMuted(value);tubeBeat.setMuted(value);tubeNote.setMuted(value);tubeCall.setMuted(value);rotationCue.setMuted(value);if(master)master.gain.value=value?0:volume;if(value)reset();},
  setVolume(value:number){volume=Number.isFinite(value)?Math.max(0,Math.min(1,value)):.8;assigned.setVolume(volume);scoreReplacement.setVolume(volume);superAirCue.setVolume(volume);superAirSfx.setVolume(volume);orbFilling.setVolume(volume);flowFull.setVolume(volume);flowSpend.setVolume(volume);flowDemerit.setVolume(volume);runCue.setVolume(volume);wildlifeCues.setVolume(volume);kayakerYells.setVolume(volume);lifeguardVoice.setVolume(volume);girlVoice.setVolume(volume);whaleSongs.setVolume(volume);whaleCues.setVolume(volume);sectionCalls.setVolume(volume);gaugeCue.setVolume(volume);moveSfx.setVolume(volume);moveFollow.setVolume(volume);hazardAlerts.setVolume(volume);hazardBeeps.setVolume(volume);tubeBeat.setVolume(volume);tubeNote.setVolume(volume);tubeCall.setVolume(volume);rotationCue.setVolume(volume);if(master)master.gain.value=muted?0:volume;if(!volume)reset();},
  get muted(){return muted;},get volume(){return volume;},
  get status(){return {ready:buffers.size===kinds.length,unlocked:ctx?.state==='running',error,lastRotation,starts:{...starts},
   fireState:!voices.has('fire')?'off':voices.get('fire')!.stopAt!==undefined?'release':(ctx?.currentTime??0)-voices.get('fire')!.started<FIRE_AUDIO_FADE.in?'attack':'sustain',
   // A fading loop remains tracked until its source ends so a retry cannot
   // layer another motor. It is no longer reported as actively audible while
   // its gain is ramping down.
   playing:!muted&&!hidden&&ctx?.state==='running'?[...voices.keys(),...[...loopVoices.entries()].filter(([,voice])=>!voice.stopping).map(([key])=>key)]:[],looping:[...loopVoices.keys()],lastPerfectClip,
   perfectDurations:buffers.get('perfect')?.map(b=>b.duration)??[],durations:Object.fromEntries([...buffers].map(([kind,b])=>[kind,b[0].duration]))};},
  dispose(){if(disposed)return;disposed=true;reset();buffers.clear();master?.disconnect();if(ctx)void ctx.close();},
 };
}
export type SurfActionAudio=ReturnType<typeof createSurfActionAudio>;
