import {EXTRA_AUDIO_SOURCES,EXTRA_AUDIO_URLS,KANZUKI_BEACH_TRACKS,MAIN_MENU_TRACKS,VERSUS_ALTERNATE_SOUNDS} from './dev-audio';
import {createConfiguredScreenMusic} from './screen-music';
import {createBarrelAudio,createBarrelVariantAudio} from './barrel-audio';

/**
 * The supplied clips stay in their original filenames so the runtime URL,
 * provenance record and reviewable asset tree all point at the same file.
 */
/** (The files themselves, and where they came from: dev-audio.ts. The sold build has silence in their place.) */
export const EXTRA_AUDIO=EXTRA_AUDIO_URLS;

export type ExtraAudioLoop='one-shot'|'loop'|'playlist';
export type ExtraAudioSlot=typeof EXTRA_AUDIO[keyof typeof EXTRA_AUDIO];
export const EXTRA_AUDIO_MANIFEST=[
 {order:1,slot:'alternate-character-select',url:EXTRA_AUDIO.characterSelect,source:EXTRA_AUDIO_SOURCES.characterSelect,durationSeconds:49.212,loop:'playlist' as ExtraAudioLoop},
 {order:2,slot:'alternate-versus',url:EXTRA_AUDIO.versusII,source:EXTRA_AUDIO_SOURCES.versusII,durationSeconds:6.396,loop:'one-shot' as ExtraAudioLoop},
 {order:3,slot:'world-tour-results',url:EXTRA_AUDIO.resultsWorldTour,source:EXTRA_AUDIO_SOURCES.resultsWorldTour,durationSeconds:49.524,loop:'loop' as ExtraAudioLoop},
 {order:4,slot:'dropoff-confirmed',url:EXTRA_AUDIO.dropoff,source:EXTRA_AUDIO_SOURCES.dropoff,durationSeconds:5.460,loop:'one-shot' as ExtraAudioLoop},
 {order:5,slot:'high-spin-landed',url:EXTRA_AUDIO.highSpin,source:EXTRA_AUDIO_SOURCES.highSpin,durationSeconds:6.444,loop:'one-shot' as ExtraAudioLoop},
 {order:6,slot:'alternate-versus',url:EXTRA_AUDIO.versusIV,source:EXTRA_AUDIO_SOURCES.versusIV,durationSeconds:7.308,loop:'one-shot' as ExtraAudioLoop},
 {order:7,slot:'alternate-versus-finals',url:EXTRA_AUDIO.versusFinal,source:EXTRA_AUDIO_SOURCES.versusFinal,durationSeconds:6.852,loop:'one-shot' as ExtraAudioLoop},
 {order:8,slot:'continue-reserved',url:EXTRA_AUDIO.continue,source:EXTRA_AUDIO_SOURCES.continue,durationSeconds:42.036,loop:'loop' as ExtraAudioLoop},
 {order:9,slot:'game-over',url:EXTRA_AUDIO.gameOverIV,source:EXTRA_AUDIO_SOURCES.gameOverIV,durationSeconds:3.660,loop:'one-shot' as ExtraAudioLoop},
 {order:10,slot:'game-over-alternate',url:EXTRA_AUDIO.gameOverAlt,source:EXTRA_AUDIO_SOURCES.gameOverAlt,durationSeconds:5.498776,loop:'one-shot' as ExtraAudioLoop},
 {order:11,slot:'main-menu',url:EXTRA_AUDIO.mainMenuThemeA,source:EXTRA_AUDIO_SOURCES.mainMenuThemeA,durationSeconds:156.167506,loop:'playlist' as ExtraAudioLoop},
 {order:12,slot:'main-menu',url:EXTRA_AUDIO.mainMenuThemeB,source:EXTRA_AUDIO_SOURCES.mainMenuThemeB,durationSeconds:250.068,loop:'playlist' as ExtraAudioLoop},
 {order:13,slot:'main-menu',url:EXTRA_AUDIO.mainMenuThemeC,source:EXTRA_AUDIO_SOURCES.mainMenuThemeC,durationSeconds:213.972,loop:'playlist' as ExtraAudioLoop},
] as const;

/** Existing clips stay in each pool; the supplied files add rotation options. */
export const VERSUS_STANDARD_SOUNDS:readonly string[]=['/audio/results/versus-screen.mp3',...VERSUS_ALTERNATE_SOUNDS];
export const VERSUS_FINAL_SOUND=EXTRA_AUDIO.versusFinal;

export const KANZUKI_BEACH_MUSIC=KANZUKI_BEACH_TRACKS;
export const MAIN_MENU_MUSIC=MAIN_MENU_TRACKS;

export type ContinueGameOverReason='out-of-continues'|'declined-continue';

/**
 * Registered lifecycle hooks for the continue screen and game-over result.
 * The current game has no continue UI, so callers must invoke these hooks
 * from the real lifecycle when that screen is added. Each transition resets
 * both sources first, which prevents stale continue music under game-over.
 */
export function createContinueGameOverAudio(){
 const continueAudio=createConfiguredScreenMusic('screen:continue',.48)??createBarrelAudio(EXTRA_AUDIO.continue,{loop:true,volume:.48});
 const gameOverAudio=createConfiguredScreenMusic('screen:game-over',.72)??createBarrelVariantAudio([EXTRA_AUDIO.gameOverIV,EXTRA_AUDIO.gameOverAlt],{volume:.72});
 let active:'idle'|'continue'|'game-over'='idle',disposed=false;
 function play(audio:typeof continueAudio|typeof gameOverAudio,kind:'continue'|'game-over'){
  if(disposed)return Promise.resolve();
  continueAudio.reset();gameOverAudio.reset();active=kind;
  audio.update(true,false);
  return audio.unlock();
 }
 return {
  unlock(){return Promise.all([continueAudio.unlock(),gameOverAudio.unlock()]).then(()=>undefined);},
  playContinue(){return play(continueAudio,'continue');},
  playGameOver(_reason:ContinueGameOverReason){return play(gameOverAudio,'game-over');},
  stop(){continueAudio.reset();gameOverAudio.reset();active='idle';},
  setMuted(value:boolean){continueAudio.setMuted(value);gameOverAudio.setMuted(value);},
  get active(){return active;},
  get status(){return {active,continue:continueAudio.status,gameOver:gameOverAudio.status};},
  dispose(){if(disposed)return;disposed=true;continueAudio.dispose();gameOverAudio.dispose();active='idle';},
 };
}
