import {createConfiguredScreenMusic} from './screen-music';
import {createBarrelAudio,createBarrelVariantAudio} from './barrel-audio';

/**
 * The supplied clips stay in their original filenames so the runtime URL,
 * provenance record and reviewable asset tree all point at the same file.
 */
export const EXTRA_AUDIO={
 characterSelect:'/audio/extra/484-character-select-from-street-fighter-ii.mp3',
 versusII:'/audio/extra/485-versus-from-street-fighter-ii.mp3',
 resultsWorldTour:'/audio/extra/486-results-from-street-fighter-ii.mp3',
 dropoff:'/audio/extra/494-game-over-from-street-fighter-zero-alpha.mp3',
 highSpin:'/audio/extra/500-game-over-from-street-fighter-iii.mp3',
 versusIV:'/audio/extra/503-versus-from-street-fighter-iv.mp3',
 versusFinal:'/audio/extra/504-versus-boss-from-street-fighter-iv.mp3',
 continue:'/audio/extra/506-continue-from-street-fighter-iv.mp3',
 gameOverIV:'/audio/extra/507-game-over-from-street-fighter-iv.mp3',
 qsound:'/audio/extra/1-qsound-logo.mp3',
 mainMenuRyu:'/audio/music/extra/4-ryu-s-theme.mp3',
 mainMenuKanzukiRound1:'/audio/music/extra/25-kanzuki-beach-stage-malaysia-round-1.mp3',
 mainMenuKanzukiRound2:'/audio/music/extra/26-kanzuki-beach-stage-malaysia-round-2.mp3',
} as const;

export type ExtraAudioLoop='one-shot'|'loop'|'playlist';
export type ExtraAudioSlot=typeof EXTRA_AUDIO[keyof typeof EXTRA_AUDIO];
export const EXTRA_AUDIO_MANIFEST=[
 {order:1,slot:'alternate-character-select',url:EXTRA_AUDIO.characterSelect,source:'/Users/spirit/Downloads/484-character-select-from-street-fighter-ii.mp3',durationSeconds:49.212,loop:'playlist' as ExtraAudioLoop},
 {order:2,slot:'alternate-versus',url:EXTRA_AUDIO.versusII,source:'/Users/spirit/Downloads/485-versus-from-street-fighter-ii.mp3',durationSeconds:6.396,loop:'one-shot' as ExtraAudioLoop},
 {order:3,slot:'world-tour-results',url:EXTRA_AUDIO.resultsWorldTour,source:'/Users/spirit/Downloads/486-results-from-street-fighter-ii.mp3',durationSeconds:49.524,loop:'loop' as ExtraAudioLoop},
 {order:4,slot:'dropoff-confirmed',url:EXTRA_AUDIO.dropoff,source:'/Users/spirit/Downloads/494-game-over-from-street-fighter-zero-alpha.mp3',durationSeconds:5.460,loop:'one-shot' as ExtraAudioLoop},
 {order:5,slot:'high-spin-landed',url:EXTRA_AUDIO.highSpin,source:'/Users/spirit/Downloads/500-game-over-from-street-fighter-iii.mp3',durationSeconds:6.444,loop:'one-shot' as ExtraAudioLoop},
 {order:6,slot:'alternate-versus',url:EXTRA_AUDIO.versusIV,source:'/Users/spirit/Downloads/503-versus-from-street-fighter-iv.mp3',durationSeconds:7.308,loop:'one-shot' as ExtraAudioLoop},
 {order:7,slot:'alternate-versus-finals',url:EXTRA_AUDIO.versusFinal,source:'/Users/spirit/Downloads/504-versus-boss-from-street-fighter-iv.mp3',durationSeconds:6.852,loop:'one-shot' as ExtraAudioLoop},
 {order:8,slot:'continue-reserved',url:EXTRA_AUDIO.continue,source:'/Users/spirit/Downloads/506-continue-from-street-fighter-iv.mp3',durationSeconds:42.036,loop:'loop' as ExtraAudioLoop},
 {order:9,slot:'game-over',url:EXTRA_AUDIO.gameOverIV,source:'/Users/spirit/Downloads/507-game-over-from-street-fighter-iv.mp3',durationSeconds:3.660,loop:'one-shot' as ExtraAudioLoop},
 {order:10,slot:'game-over-alternate',url:EXTRA_AUDIO.qsound,source:'/Users/spirit/Downloads/1-qsound-logo.mp3',durationSeconds:5.498776,loop:'one-shot' as ExtraAudioLoop},
 {order:11,slot:'main-menu',url:EXTRA_AUDIO.mainMenuRyu,source:'/Users/spirit/Downloads/4-ryu-s-theme.mp3',durationSeconds:156.167506,loop:'playlist' as ExtraAudioLoop},
 {order:12,slot:'main-menu',url:EXTRA_AUDIO.mainMenuKanzukiRound1,source:'/Users/spirit/Downloads/25-kanzuki-beach-stage-malaysia-round-1.mp3',durationSeconds:250.068,loop:'playlist' as ExtraAudioLoop},
 {order:13,slot:'main-menu',url:EXTRA_AUDIO.mainMenuKanzukiRound2,source:'/Users/spirit/Downloads/26-kanzuki-beach-stage-malaysia-round-2.mp3',durationSeconds:213.972,loop:'playlist' as ExtraAudioLoop},
] as const;

/** Existing clips stay in each pool; the supplied files add rotation options. */
export const VERSUS_STANDARD_SOUNDS=[
 '/audio/results/versus-screen.mp3',
 EXTRA_AUDIO.versusII,
 EXTRA_AUDIO.versusIV,
] as const;
export const VERSUS_FINAL_SOUND=EXTRA_AUDIO.versusFinal;

export const KANZUKI_BEACH_MUSIC=[
 {url:EXTRA_AUDIO.mainMenuKanzukiRound1,title:'Kanzuki Beach — Round 1'},
 {url:EXTRA_AUDIO.mainMenuKanzukiRound2,title:'Kanzuki Beach — Round 2'},
] as const;
export const MAIN_MENU_MUSIC=[
 {url:EXTRA_AUDIO.mainMenuRyu,title:"Street Fighter · Ryu's Theme"},
 ...KANZUKI_BEACH_MUSIC,
] as const;

export type ContinueGameOverReason='out-of-continues'|'declined-continue';

/**
 * Registered lifecycle hooks for the continue screen and game-over result.
 * The current game has no continue UI, so callers must invoke these hooks
 * from the real lifecycle when that screen is added. Each transition resets
 * both sources first, which prevents stale continue music under game-over.
 */
export function createContinueGameOverAudio(){
 const continueAudio=createConfiguredScreenMusic('screen:continue',.48)??createBarrelAudio(EXTRA_AUDIO.continue,{loop:true,volume:.48});
 const gameOverAudio=createConfiguredScreenMusic('screen:game-over',.72)??createBarrelVariantAudio([EXTRA_AUDIO.gameOverIV,EXTRA_AUDIO.qsound],{volume:.72});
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
