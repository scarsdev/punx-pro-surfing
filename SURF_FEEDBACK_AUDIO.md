# Waiting ambience and achievement voices

Uses the user's supplied MP3s unchanged. No generated or downloaded replacement audio.

| Event | Clips | Playback / group |
| --- | --- | --- |
| Wipeout water impact | Existing wipeout, wipeout song, splash | All three together; unchanged |
| Wipeout recovery finished, waiting for restart | `2-amb-birds2.mp3` and `14-amb-lightwind.mp3` | Quiet looping ambience; wipeout mute button |
| Clean air landing | Random tutorial-pass clip | Achievement voices button |
| Good carve | Random tutorial-pass clip | At least 45 degrees of travel redirection, 0.35 seconds loaded, 5 m/s, engaged rail on the face |
| Held barrel | Random tutorial-pass clip | 1.2 seconds of cover below 0.9 danger; once per tube |
| Approaching a super-air wedge | `74-icon-tetris.mp3` | One shot about 3 seconds ahead at current down-line speed; Trick & score sounds / effects volume |

The super-air warning is `public/audio/actions/super-air-approach.mp3`, copied
unchanged from the supplied clip (about 2.51 seconds). It triggers only on a live
V4 grounded approach to an upcoming air wedge predicted to be formed at arrival.
It does not require the player to have charged Cross already or award the air.
Every wedge warns once per ride, including practice/demo approaches. Pause does
not advance the detector; entering practice inside the three-second zone warns
on resume. No warnings during flight, wipeout, contact inspection, reverse
travel or secret-wave transfers. Restart re-arms the warnings. Existing effects
gesture unlock, mute, volume, hidden-tab suspension and stale-event discard apply.

Warning verification: 62 focused audio, super-air and break-profile tests passed;
production build passed. In a separate J-Bay browser demo the MP3 decoded to
2.445 seconds, the approach counter incremented once, then fire and landing
each fired once, with no browser errors. Playback state verified; audible mix
balance remains a player check. Launch mechanics and wave shape are unchanged.

Waiting birds are `public/audio/wipeout-birds.mp3`. Waiting wind reuses
`public/audio/aerial-wind.mp3`, verified byte-identical to the supplied lightwind file.
The 16 voices are `public/audio/tutorial-pass-{01..08,10..17}.mp3`; pass 09 was
not supplied and is not requested by the app. Voice durations are roughly 0.6–1.6 seconds.

The voice player uses a separately seeded shuffled bag, preserves it across
ride restarts, visits all clips before reshuffling, and avoids immediate repeats.
Only one voice plays at a time, with a 0.45-second gap. At most one recent event
waits in the queue; queued praise expires after 2.5 seconds. Wipeout, restart,
contact mode and mute stop praise and clear the queue. Pause / hidden tabs
suspend audio. The automatic pause at the finished wipeout does not silence
waiting ambience; restart does. Demo / inspection playback does not earn praise.

Verification: fixed-step landing, bottom-turn, power-carve and barrel event tests;
shuffle, overlap, pause, mute, retry, stale-load, disposal and restart tests;
real browser decoded the clips, reported air and turn cues, and reported
waiting ambience playing on the finished/paused wipeout and stopped after restart.
Browser playback state was inspected; listening balance remains a player check.
