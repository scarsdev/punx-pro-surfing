/**
 * The small arcade-specific audio set is kept in one manifest so screen
 * transitions, action events, and the review artifact all use the same URLs.
 * These paths intentionally describe the role of each supplied clip rather
 * than exposing the download filenames in the UI.
 */
export const ARCADE_AUDIO={
 menuConfirm:'/audio/arcade/menu/credit-confirm.mp3',
 mainMenuTheme:'/audio/arcade/menu/ryu-theme.mp3',
 supermanAir:'/audio/arcade/action/superman-air.mp3',
 freeSurfTheme:'/audio/arcade/menu/guile-theme.mp3',
 freeSurfConfirm:'/audio/arcade/ui/game-over-confirm.mp3',
 playerSelectTheme:'/audio/arcade/menu/player-select-theme.mp3',
} as const;

export const ARCADE_AUDIO_MANIFEST=[
 {slot:'main-menu-confirm',url:ARCADE_AUDIO.menuConfirm,source:'/Users/spirit/Downloads/4-credit.mp3',durationSeconds:1.084082,loop:false,volume:.42},
 {slot:'main-menu-theme',url:ARCADE_AUDIO.mainMenuTheme,source:'/Users/spirit/Downloads/4-ryu-s-theme.mp3',durationSeconds:156.167506,loop:true,volume:.26},
 {slot:'superman-air-start',url:ARCADE_AUDIO.supermanAir,source:'/Users/spirit/Downloads/419-003-bank-0002-01-00250003.mp3',durationSeconds:2.126757,loop:false,volume:.45},
 {slot:'free-surf-theme',url:ARCADE_AUDIO.freeSurfTheme,source:'/Users/spirit/Downloads/7-guile-s-theme.mp3',durationSeconds:151.591202,loop:true,volume:.26},
 {slot:'free-surf-confirm',url:ARCADE_AUDIO.freeSurfConfirm,source:'/Users/spirit/Downloads/4-game-over.mp3',durationSeconds:7.04,loop:false,volume:.38},
 {slot:'player-select-theme',url:ARCADE_AUDIO.playerSelectTheme,source:'/Users/spirit/Downloads/484-character-select-from-street-fighter-ii.mp3',durationSeconds:49.212,loop:true,volume:.48},
] as const;

/** Session handoff used when a Free Surf confirmation is followed immediately
 * by a route navigation. Gameplay consumes and removes this payload once. */
export const ARCADE_CONFIRM_HANDOFF_KEY='breakwater-arcade-confirm-tail';

export type ArcadeAudioSlot=typeof ARCADE_AUDIO_MANIFEST[number]['slot'];
