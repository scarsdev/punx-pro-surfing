/**
 * Music and clips the game is DEVELOPED with but does not own: commercial songs and another game's soundtrack.
 * They play on the dev server only. The sold build swaps this whole file for shipped-audio.ts
 * (vite.release.config.ts), so none of these names, paths or files reach a buyer. Keep both files' exports the
 * same (shipped-audio.test.ts checks), and put any new borrowed sound HERE, never straight into the game's code.
 */
import * as shipped from './shipped-audio';
import {paidPreview} from './paid-preview';
export interface MusicTrack {url:string;title:string}
export type ExtraAudioKey='characterSelect'|'versusII'|'resultsWorldTour'|'dropoff'|'highSpin'|'versusIV'|'versusFinal'|'continue'|'gameOverIV'|'gameOverAlt'|'mainMenuThemeA'|'mainMenuThemeB'|'mainMenuThemeC';
export type ArcadeAudioKey='menuConfirm'|'mainMenuTheme'|'supermanAir'|'freeSurfTheme'|'freeSurfConfirm'|'playerSelectTheme';

/** The ride's playlist. */
const DEV_SOUNDTRACK:readonly MusicTrack[]=[
 {url:'/audio/music/foto-viva-nicola-conte-remix.mp3',title:'Foto Viva (Nicola Conte Remix)'},
 {url:'/audio/music/escravos-do-jo-da-lata.mp3',title:'Friends from Rio — Escravos do Jo (Da Lata)'},
 {url:'/audio/music/pearl-jam-wma.mp3',title:'Pearl Jam — W.M.A.'},
 {url:'/audio/music/sirocco.mp3',title:'Sirocco'},
 {url:'/audio/music/alone-in-kyoto.mp3',title:'Alone in Kyoto'},
 {url:'/audio/music/boards-of-canada-dayvan-cowboy.mp3',title:'Boards of Canada — Dayvan Cowboy'},
 {url:'/audio/music/cardinal-sin.mp3',title:'Cardinal Sin'},
 {url:'/audio/music/good-times-mono.mp3',title:'Good Times (Mono Version)'},
 {url:'/audio/music/lou-reed-street-hassle.mp3',title:'Lou Reed — Street Hassle'},
 {url:"/audio/music/in-the-jaws-of-life.mp3",title:"In the Jaws of Life"},
 {url:"/audio/music/take-me-back-slowed-reverbed.mp3",title:"Take Me Back — Slowed / Reverbed"},
 {url:"/audio/music/armand-hammer-alchemist-calypso-gene.mp3",title:"Armand Hammer & The Alchemist — Calypso Gene (feat. Silka & Cleo Reed)"},
 {url:"/audio/music/armand-hammer-dont-lose-your-job.mp3",title:"Armand Hammer — Don't Lose Your Job"},
];

/** Stings and screen music by role (extra-audio.ts). */
const DEV_EXTRA_AUDIO_URLS:Readonly<Record<ExtraAudioKey,string>>={
 characterSelect:"/audio/extra/484-character-select-from-street-fighter-ii.mp3",
 versusII:"/audio/extra/485-versus-from-street-fighter-ii.mp3",
 resultsWorldTour:"/audio/extra/486-results-from-street-fighter-ii.mp3",
 dropoff:"/audio/extra/494-game-over-from-street-fighter-zero-alpha.mp3",
 highSpin:"/audio/extra/500-game-over-from-street-fighter-iii.mp3",
 versusIV:"/audio/extra/503-versus-from-street-fighter-iv.mp3",
 versusFinal:"/audio/extra/504-versus-boss-from-street-fighter-iv.mp3",
 continue:"/audio/extra/506-continue-from-street-fighter-iv.mp3",
 gameOverIV:"/audio/extra/507-game-over-from-street-fighter-iv.mp3",
 gameOverAlt:"/audio/extra/1-qsound-logo.mp3",
 mainMenuThemeA:"/audio/music/extra/4-ryu-s-theme.mp3",
 mainMenuThemeB:"/audio/music/extra/25-kanzuki-beach-stage-malaysia-round-1.mp3",
 mainMenuThemeC:"/audio/music/extra/26-kanzuki-beach-stage-malaysia-round-2.mp3",
};
/** Where each of those files came from (the provenance record). */
const DEV_EXTRA_AUDIO_SOURCES:Readonly<Record<ExtraAudioKey,string>>={
 characterSelect:"/Users/spirit/Downloads/484-character-select-from-street-fighter-ii.mp3",
 versusII:"/Users/spirit/Downloads/485-versus-from-street-fighter-ii.mp3",
 resultsWorldTour:"/Users/spirit/Downloads/486-results-from-street-fighter-ii.mp3",
 dropoff:"/Users/spirit/Downloads/494-game-over-from-street-fighter-zero-alpha.mp3",
 highSpin:"/Users/spirit/Downloads/500-game-over-from-street-fighter-iii.mp3",
 versusIV:"/Users/spirit/Downloads/503-versus-from-street-fighter-iv.mp3",
 versusFinal:"/Users/spirit/Downloads/504-versus-boss-from-street-fighter-iv.mp3",
 continue:"/Users/spirit/Downloads/506-continue-from-street-fighter-iv.mp3",
 gameOverIV:"/Users/spirit/Downloads/507-game-over-from-street-fighter-iv.mp3",
 gameOverAlt:"/Users/spirit/Downloads/1-qsound-logo.mp3",
 mainMenuThemeA:"/Users/spirit/Downloads/4-ryu-s-theme.mp3",
 mainMenuThemeB:"/Users/spirit/Downloads/25-kanzuki-beach-stage-malaysia-round-1.mp3",
 mainMenuThemeC:"/Users/spirit/Downloads/26-kanzuki-beach-stage-malaysia-round-2.mp3",
};
const DEV_KANZUKI_BEACH_TRACKS:readonly MusicTrack[]=[
 {url:DEV_EXTRA_AUDIO_URLS.mainMenuThemeB,title:'Kanzuki Beach — Round 1'},
 {url:DEV_EXTRA_AUDIO_URLS.mainMenuThemeC,title:'Kanzuki Beach — Round 2'},
];
const DEV_MAIN_MENU_TRACKS:readonly MusicTrack[]=[
 {url:DEV_EXTRA_AUDIO_URLS.mainMenuThemeA,title:"Street Fighter · Ryu's Theme"},
 ...DEV_KANZUKI_BEACH_TRACKS,
];
/** The versus screen's rotation, after the game's own sting. */
const DEV_VERSUS_ALTERNATE_SOUNDS:readonly string[]=[DEV_EXTRA_AUDIO_URLS.versusII,DEV_EXTRA_AUDIO_URLS.versusIV];

/** The arcade menu set (arcade-audio.ts). */
const DEV_ARCADE_AUDIO_URLS:Readonly<Record<ArcadeAudioKey,string>>={
 menuConfirm:"/audio/arcade/menu/credit-confirm.mp3",
 mainMenuTheme:"/audio/arcade/menu/ryu-theme.mp3",
 supermanAir:"/audio/arcade/action/superman-air.mp3",
 freeSurfTheme:"/audio/arcade/menu/guile-theme.mp3",
 freeSurfConfirm:"/audio/arcade/ui/game-over-confirm.mp3",
 playerSelectTheme:"/audio/arcade/menu/player-select-theme.mp3",
};
const DEV_ARCADE_AUDIO_SOURCES:Readonly<Record<ArcadeAudioKey,string>>={
 menuConfirm:"/Users/spirit/Downloads/4-credit.mp3",
 mainMenuTheme:"/Users/spirit/Downloads/4-ryu-s-theme.mp3",
 supermanAir:"/Users/spirit/Downloads/419-003-bank-0002-01-00250003.mp3",
 freeSurfTheme:"/Users/spirit/Downloads/7-guile-s-theme.mp3",
 freeSurfConfirm:"/Users/spirit/Downloads/4-game-over.mp3",
 playerSelectTheme:"/Users/spirit/Downloads/484-character-select-from-street-fighter-ii.mp3",
};
/** The Free Surf menu's playlist (game-front-end.ts). */
const DEV_FREE_SURF_TRACKS:readonly MusicTrack[]=[
 {url:DEV_ARCADE_AUDIO_URLS.freeSurfTheme,title:"Street Fighter · Guile's Theme"},
 ...DEV_KANZUKI_BEACH_TRACKS,
];

/** The audio editor's labels for these files (audio-allocations.ts). */
const DEV_BORROWED_SOUND_NAMES:Readonly<Record<string,string>>={
 "494-game-over-from-street-fighter-zero-alpha":"Drop-off selected",
 "500-game-over-from-street-fighter-iii":"540° or greater landed",
 "485-versus-from-street-fighter-ii":"Versus intro · alternate II",
 "503-versus-from-street-fighter-iv":"Versus intro · alternate IV",
 "504-versus-boss-from-street-fighter-iv":"Finals versus intro",
 "486-results-from-street-fighter-ii":"World tour results",
 "506-continue-from-street-fighter-iv":"Continue screen · reserved",
 "507-game-over-from-street-fighter-iv":"Game over · reserved",
 "1-qsound-logo":"Alternate game over · reserved",
 "484-character-select-from-street-fighter-ii":"Character select · spare alternate",
 "4-ryu-s-theme":"Main menu music · Ryu",
 "25-kanzuki-beach-stage-malaysia-round-1":"Main menu music · Kanzuki round 1",
 "26-kanzuki-beach-stage-malaysia-round-2":"Main menu music · Kanzuki round 2",
 "guile-theme":"Free surf menu music · Guile",
 "player-select-theme":"Character select music",
};

// Playing as a paid user on the dev server (paid-preview.ts): what the sold build has, in every slot.
const paid=paidPreview();
export const SOUNDTRACK=paid?shipped.SOUNDTRACK:DEV_SOUNDTRACK;
export const EXTRA_AUDIO_URLS=paid?shipped.EXTRA_AUDIO_URLS:DEV_EXTRA_AUDIO_URLS;
export const EXTRA_AUDIO_SOURCES=paid?shipped.EXTRA_AUDIO_SOURCES:DEV_EXTRA_AUDIO_SOURCES;
export const KANZUKI_BEACH_TRACKS=paid?shipped.KANZUKI_BEACH_TRACKS:DEV_KANZUKI_BEACH_TRACKS;
export const MAIN_MENU_TRACKS=paid?shipped.MAIN_MENU_TRACKS:DEV_MAIN_MENU_TRACKS;
export const VERSUS_ALTERNATE_SOUNDS=paid?shipped.VERSUS_ALTERNATE_SOUNDS:DEV_VERSUS_ALTERNATE_SOUNDS;
export const ARCADE_AUDIO_URLS=paid?shipped.ARCADE_AUDIO_URLS:DEV_ARCADE_AUDIO_URLS;
export const ARCADE_AUDIO_SOURCES=paid?shipped.ARCADE_AUDIO_SOURCES:DEV_ARCADE_AUDIO_SOURCES;
export const FREE_SURF_TRACKS=paid?shipped.FREE_SURF_TRACKS:DEV_FREE_SURF_TRACKS;
export const BORROWED_SOUND_NAMES=paid?shipped.BORROWED_SOUND_NAMES:DEV_BORROWED_SOUND_NAMES;
