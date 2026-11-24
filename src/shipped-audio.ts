/**
 * What the SOLD build has in place of dev-audio.ts (swapped in by vite.release.config.ts): silence wherever the
 * dev build plays music or clips the game does not own, until the game's own music is made. Same exports as
 * dev-audio.ts; nothing here names anyone else's work. To ship real music, point these at the game's own files.
 */
import type {ArcadeAudioKey,ExtraAudioKey,MusicTrack} from './dev-audio';
export type {ArcadeAudioKey,ExtraAudioKey,MusicTrack} from './dev-audio';

const SILENCE='/audio/silence.mp3';
const NO_MUSIC:readonly MusicTrack[]=[{url:SILENCE,title:'Soundtrack coming soon'}];

export const SOUNDTRACK:readonly MusicTrack[]=NO_MUSIC;
export const EXTRA_AUDIO_URLS:Readonly<Record<ExtraAudioKey,string>>={
 characterSelect:SILENCE,
 versusII:SILENCE,
 resultsWorldTour:SILENCE,
 dropoff:SILENCE,
 highSpin:SILENCE,
 versusIV:SILENCE,
 versusFinal:SILENCE,
 continue:SILENCE,
 gameOverIV:SILENCE,
 gameOverAlt:SILENCE,
 mainMenuThemeA:SILENCE,
 mainMenuThemeB:SILENCE,
 mainMenuThemeC:SILENCE,
};
export const EXTRA_AUDIO_SOURCES:Readonly<Record<ExtraAudioKey,string>>={
 characterSelect:"",
 versusII:"",
 resultsWorldTour:"",
 dropoff:"",
 highSpin:"",
 versusIV:"",
 versusFinal:"",
 continue:"",
 gameOverIV:"",
 gameOverAlt:"",
 mainMenuThemeA:"",
 mainMenuThemeB:"",
 mainMenuThemeC:"",
};
export const KANZUKI_BEACH_TRACKS:readonly MusicTrack[]=NO_MUSIC;
export const MAIN_MENU_TRACKS:readonly MusicTrack[]=NO_MUSIC;
export const VERSUS_ALTERNATE_SOUNDS:readonly string[]=[];
export const ARCADE_AUDIO_URLS:Readonly<Record<ArcadeAudioKey,string>>={
 menuConfirm:'/audio/arcade/menu/credit-confirm.mp3',
 mainMenuTheme:SILENCE,
 supermanAir:'/audio/arcade/action/superman-air.mp3',
 freeSurfTheme:SILENCE,
 freeSurfConfirm:'/audio/arcade/ui/game-over-confirm.mp3',
 playerSelectTheme:SILENCE,
};
export const FREE_SURF_TRACKS:readonly MusicTrack[]=NO_MUSIC;
export const ARCADE_AUDIO_SOURCES:Readonly<Record<ArcadeAudioKey,string>>={
 menuConfirm:"",
 mainMenuTheme:"",
 supermanAir:"",
 freeSurfTheme:"",
 freeSurfConfirm:"",
 playerSelectTheme:"",
};
export const BORROWED_SOUND_NAMES:Readonly<Record<string,string>>={};
