# Screen audio

For every new player-facing game screen, add its music playlist event to the Screen playlists category in `src/audio-allocations.ts` as part of implementing the screen. Expose multiple tracks and shuffle through the shared audio settings editor. If the screen is not built yet, label its event reserved.

Follow `AUDIO_SETTINGS.md` for screen-owned playback, mute/visibility/exit handling, legacy assignment compatibility, and verification. Keep button/trick SFX separate from music. Preserve user audio assignments and uploads during testing.
