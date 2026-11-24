# Screen music contract

Every new player-facing screen must get a unique `screen:` event in `src/audio-allocations.ts` under Screen playlists, even before its UI is built. Mark unbuilt screens as reserved and state the intended trigger. Add this as part of building the screen, not a later audio task.

Use `createConfiguredScreenMusic` for optional music that replaces a screen's existing music, or pass the event ID to `createSurfSoundtrack` for a default playlist. Register once, start on entry, advance on ended, pause on hidden, inherit the owning screen's mute/volume, and stop/dispose on exit. Never layer two music beds. Keep short UI/SFX events separate. Main menu, map, tour hub, player selection, gameplay, pause / Relax & Watch PVM, versus/finals, judges/results/winner/loser, standings and event draw are integrated. Continue/game-over lifecycle hooks are registered; their screens are pending.

Assignments and imported assets are authored into `public/audio/user-library/manifest.json` and content-hashed media files beside it. The local Vite editor API writes these atomically and snapshots previous manifests under `.audio-project/backups`. The normal build includes the manifest and media, so other browsers/ports and shipped builds use the same authored choices. Serving a static build supports playback but cannot author files; edits require the local development server.

Audio Settings recovers each origin's legacy localStorage assignments and IndexedDB uploads without deleting browser copies. Missing events are merged; existing project choices win conflicts, and the entire incoming assignment snapshot is retained under `.audio-project/backups/recovered-*.json`. Open settings once on each old browser/origin to recover it. Missing original blobs cannot be recreated; their references stay in the recovery snapshot. Settings saves compare each changed event with the editor's original value, merge unrelated concurrent edits, and reject conflicting edits. Failed writes leave the previous manifest and editor draft intact. Uploads are saved immediately; allocation edits are applied with Save to game.

Keep the project manifest and all referenced media together when moving or backing up the game. Old audio JSON backups still import through the editor and now save media into the project.
Validation: exercise add/remove/reorder/shuffle/save/reload, cover every track before repeats and bag-boundary repeats, ensure screen transition/hidden/dispose stops audio, and preserve existing user assignments while testing.

## PVM movie channels

Audio Settings includes three PVM video slots. Movies are saved as project media and channel choices are stored in the shared manifest. Existing browser movies are recovered with the same preserve-and-snapshot policy. Numbered PVM buttons switch a single video element using project asset URLs, without reading gigabytes into browser memory. Each tune rereads the manifest. Failed replacements leave the old channel intact. Preview a clip is still explicitly session-only. Save a copy downloads an original movie. The usual local server uses port 5173 with strictPort; any additional local server on the same checkout reads and writes the same project library.

## Live SFX mixer

Pause → SFX Mixer, Dev tools → Audio, and Audio Settings → SFX mixer open the same searchable per-event mixer. Preview a clip and drag 0–100% levels; 100% retains the original controller mix. Save levels persists only changed volumes through the project editor, preserving clip assignments and uploads. Undo restores saved levels. Unsaved levels are session previews, with an unload warning.

Buffer players must connect sources using `connectAllocatedSource` after loading with `allocatedBuffer`: decoded samples remain unmodified and the separate live gain follows the event level. This preserves wind/board envelopes and allows recovery from 0% without re-decoding. Short assigned HTML cues subscribe to the same levels. The overlay inherits its owning screen's music; it never starts another music bed.

## Spoken wave scores
The **Score announcer** category contains `score-voice:0` through `score-voice:10`, `score-voice:point`, `score-voice:precursor`, and optional `score-voice:out-of-ten`.

Assign a recording to each number and to “point”. The confirmed wave score uses the same two decimal places as the display (6.73 → six, point, seven, three; 8.03 includes zero). A perfect 10 uses the ten recording. Precursors accept several recordings: exactly one is selected per announcement, with shuffle avoiding adjacent repeats. The optional ending is a single recording saying “out of ten”.

Use **Preview a full wave score** to audition the current draft before saving. Missing or silent required digits prevent the whole announcement, so an incomplete recording never reads an incorrect score. Save to game persists these slots and precursor variations with the rest of the library. Reload existing game pages after saving.

During the next paddle-in, speech starts once as the previous-wave score begins counting up (1.5 seconds after arrival), using the recorded final score. It remains silent during runout and the transition. The end-of-heat finish HUD announces once at confirmation. Playback trims quiet file edges with padding for consonants and uses a 15 ms gap between clips; original recordings and playback speed are unchanged. Historical reports and scene previews do not announce a new score. Speech is scheduled only after the entire sentence has decoded; navigation, mute, zero result volume and document hiding cancel it, including pending loads. Outcome stingers wait until speech finishes. Tests use mocked audio and temporary project stores; never replace user allocations with test clips.

## SFX start offsets

Audio Settings has per-effect `offsetSeconds` (-3 to +3 seconds, 0.1-second steps), a numeric field, Reset timing and an offset-aware preview. It persists with the assignment in the project manifest and exports, and volume-only saves preserve it. Screen playlists and composed score-announcer tokens do not expose this control.

Positive offsets delay playback. For immediate events, negative offsets skip clip lead-in. The Orb filling event instead anticipates its known absorption time: the HUD schedules the complete sound at `FLOW_ABSORB_AT + offsetSeconds`, clamped to combo bank. With -1.0s it starts 0.2s after bank, one second before impact. Pausing stops this clock; clearing the transfer cancels any pending cue. Positive offsets never delay energy absorption.

Buffer SFX use `startAllocatedSource` after `connectAllocatedSource`, preserving original sample data and owner lifecycle controls. Assigned HTML cues and settings previews use `playTimedMedia`, whose cancellation clears delayed starts and metadata listeners. The orb calls assigned playback with `timingHandled` because its HUD clock already applied the offset.

## Music balance
Audio Settings provides a Music boost options (Off, +10%, +20%, +30%, +50%, capped at full volume) and Air trick music level (0–100%, default 10%). These affect the shared soundtrack player used by screen playlists, including gameplay. Per-playlist trims and screen mute remain in effect. Air level is the proportion retained during launch/flight; wipeout ducking still applies. Save to game stores both controls in the project manifest alongside assignments in one atomic transaction, with per-field conflict checks. Backups include the mix; older backups preserve the current mix. Reload existing game tabs after saving. Individual clip previews remain dry auditions without the screen mix.

## Player music sources (Pause → AUDIO → Music Source)

Players choose the ride's music themselves (`src/player-music.ts`), separately from the authored library above:

- **Game**: the gameplay playlist above.
- **My Music**: the player's own songs. Use Add A Folder, Add Songs, or drop a folder onto the pause menu. The songs are copied into that browser's IndexedDB (`src/my-music-library.ts`, database `stab-my-music`) and never uploaded, so this works on static builds such as the friends site. They play through the same soundtrack player, so volume, Nature Mode and the air and wipeout dips apply. Until a song is added, the game playlist plays.
- **Apple Music**: the player's Apple Music library playlists through MusicKit on the Web v3 (`src/apple-music.ts`). It needs an Apple Music subscription. Apple's terms (Developer Program License 3.3.6 D) set these rules:
  - MusicKit JS loads from Apple's CDN as its own script, and only after the player picks Apple Music.
  - The player gets play, pause and skip.
  - The audio is never modified, mixed or synced with other content. It plays in MusicKit's player, outside the game's audio graph, so there are no dips and it never reaches replay exports.
  - Until Apple Music is signed in with a playlist, the game playlist plays.
- **Off**: every game music bed stays quiet, so players can run Spotify or anything else in its own app. Spotify can't be built in, because its developer policy rules out games.

Browsers only open file pickers and Apple's sign-in window from a click or a key press, not from a controller button. The rows' help text says so.

**Apple Music setup.** `GET /api/musickit-token` signs a 12-hour ES256 developer token (`src/musickit-token.ts`), limited to the page's origin. On the friends site, `functions/api/musickit-token.ts` serves it as a Cloudflare Pages Function behind Access. On the dev server, `scripts/musickit-token-plugin.ts` serves it.

1. In the Apple Developer account, create a Media ID with MusicKit.
2. Create a key with Media Services and download its `.p8` file.
3. Give the server these values:
   - `APPLE_MUSIC_TEAM_ID`
   - `APPLE_MUSIC_KEY_ID`
   - `APPLE_MUSIC_PRIVATE_KEY`, which is the `.p8` file's text.

   On Pages, set them as project secrets. Locally, put them in the environment or in a gitignored `.local/apple-music.json` (`{"teamId","keyId","privateKeyFile"}`).

Without them the endpoint answers 404, and the menu says Apple Music isn't set up.
