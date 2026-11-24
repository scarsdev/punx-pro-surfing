import {ARCADE_AUDIO_SOURCES,ARCADE_AUDIO_URLS} from './dev-audio';
/**
 * The small arcade-specific audio set is kept in one manifest so screen
 * transitions, action events, and the review artifact all use the same URLs.
 * These paths intentionally describe the role of each supplied clip rather
 * than exposing the download filenames in the UI.
 */
/** (The files themselves, and where they came from: dev-audio.ts. The sold build has silence for the borrowed ones.) */
export const ARCADE_AUDIO=ARCADE_AUDIO_URLS;

export const ARCADE_AUDIO_MANIFEST=[
 {slot:'main-menu-confirm',url:ARCADE_AUDIO.menuConfirm,source:ARCADE_AUDIO_SOURCES.menuConfirm,durationSeconds:1.084082,loop:false,volume:.42},
 {slot:'main-menu-theme',url:ARCADE_AUDIO.mainMenuTheme,source:ARCADE_AUDIO_SOURCES.mainMenuTheme,durationSeconds:156.167506,loop:true,volume:.26},
 {slot:'superman-air-start',url:ARCADE_AUDIO.supermanAir,source:ARCADE_AUDIO_SOURCES.supermanAir,durationSeconds:2.126757,loop:false,volume:.45},
 {slot:'free-surf-theme',url:ARCADE_AUDIO.freeSurfTheme,source:ARCADE_AUDIO_SOURCES.freeSurfTheme,durationSeconds:151.591202,loop:true,volume:.26},
 {slot:'free-surf-confirm',url:ARCADE_AUDIO.freeSurfConfirm,source:ARCADE_AUDIO_SOURCES.freeSurfConfirm,durationSeconds:7.04,loop:false,volume:.38},
 {slot:'player-select-theme',url:ARCADE_AUDIO.playerSelectTheme,source:ARCADE_AUDIO_SOURCES.playerSelectTheme,durationSeconds:49.212,loop:true,volume:.48},
] as const;

/** Session handoff used when a Free Surf confirmation is followed immediately
 * by a route navigation. Gameplay consumes and removes this payload once. */
export const ARCADE_CONFIRM_HANDOFF_KEY='breakwater-arcade-confirm-tail';

export type ArcadeAudioSlot=typeof ARCADE_AUDIO_MANIFEST[number]['slot'];
