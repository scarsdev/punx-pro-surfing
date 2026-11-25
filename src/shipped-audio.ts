/**
 * What the SOLD build has in place of dev-audio.ts (swapped in by vite.release.config.ts): silence wherever the
 * dev build plays music or clips the game does not own, until the game's own music is made. Same exports as
 * dev-audio.ts; nothing here names anyone else's work. To ship real music, point these at the game's own files.
 */
import type {ArcadeAudioKey,ExtraAudioKey,MusicTrack} from './dev-audio';
export type {ArcadeAudioKey,ExtraAudioKey,MusicTrack} from './dev-audio';

const SILENCE='/audio/silence.mp3';
// The game's own soundtrack (user, 24 Nov 2026: "here are new songs for the game"), in public/audio/soundtrack.
// Any of them can play anywhere (user: "allow any of the new songs to play anywhere in the game"): the surf and the
// menus each draw on the whole set, in a fresh order every time the game loads.
// (Each song's licence and credit line still has to be confirmed by the user before sale: game-credits.ts.)
const song=(file:string,title:string):MusicTrack=>({url:`/audio/soundtrack/${file}.mp3`,title});
const ALL_SONGS:readonly MusicTrack[]=[
 song('taking-shape','Taking Shape'),song('where-the-lanterns-rise','Where the Lanterns Rise'),
 song('hear-it','Hear It'),song('creation','Creation'),song('pushing','Pushing'),song('falling','Falling'),song('stutterbreaks','Stutterbreaks'),
 song('lift-me-up','Lift Me Up'),song('frozen','Frozen'),song('desert','Desert'),song('im-done',"I'm Done"),song('the-past','The Past'),
 // The Deep Ark: one long mix the user supplied, cut into 21 pieces at its quiet dips (user, 24 Nov 2026: "Add all 21").
 ...Array.from({length:21},(_,i)=>song(`deep-ark-${String(i+1).padStart(2,'0')}`,`The Deep Ark · ${i+1}`)),
];
const shuffled=(songs:readonly MusicTrack[])=>{const out=[...songs];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};
const MENU_SONGS:readonly MusicTrack[]=shuffled(ALL_SONGS),FIRST_SONG=MENU_SONGS[0],SECOND_SONG=MENU_SONGS[1];

export const SOUNDTRACK:readonly MusicTrack[]=shuffled(ALL_SONGS);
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
 mainMenuThemeA:FIRST_SONG.url,
 mainMenuThemeB:SECOND_SONG.url,
 mainMenuThemeC:FIRST_SONG.url,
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
export const KANZUKI_BEACH_TRACKS:readonly MusicTrack[]=MENU_SONGS;
export const MAIN_MENU_TRACKS:readonly MusicTrack[]=MENU_SONGS;
export const VERSUS_ALTERNATE_SOUNDS:readonly string[]=[];
export const ARCADE_AUDIO_URLS:Readonly<Record<ArcadeAudioKey,string>>={
 menuConfirm:'/audio/arcade/menu/credit-confirm.mp3',
 mainMenuTheme:FIRST_SONG.url,
 supermanAir:'/audio/arcade/action/superman-air.mp3',
 freeSurfTheme:SECOND_SONG.url,
 freeSurfConfirm:'/audio/arcade/ui/game-over-confirm.mp3',
 playerSelectTheme:SECOND_SONG.url,
};
export const FREE_SURF_TRACKS:readonly MusicTrack[]=MENU_SONGS;
export const ARCADE_AUDIO_SOURCES:Readonly<Record<ArcadeAudioKey,string>>={
 menuConfirm:"",
 mainMenuTheme:"",
 supermanAir:"",
 freeSurfTheme:"",
 freeSurfConfirm:"",
 playerSelectTheme:"",
};
export const BORROWED_SOUND_NAMES:Readonly<Record<string,string>>={};
