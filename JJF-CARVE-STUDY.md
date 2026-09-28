# JJF face carve reference pass — 21 September 2026

**Status: rejected visual experiment.** The user found this worse than the prior
power carve and unlike JJF. The prior live animation, contact correction and
gaze behaviour have been restored exactly from the pre-experiment files. The
experimental layer remains only in the optional comparison study. Numerical rig
checks did not establish stylistic quality; the implementation notes below are
a record of the rejected candidate, not current gameplay behaviour.

Reference: https://www.youtube.com/watch?v=5TPYBmhvXZg
Ryan Hakawati, “I Studied John John’s Carve Frame by Frame, Here’s The Secret”.
The browser video frames and transcript were reviewed. This is original authored
movement informed by visible poses, not captured 3D motion or an exact reconstruction.

## Reference cues

- 0:52–1:44: rear-arm wind-up and gaze leading the next section during the bottom turn.
- 1:47–3:23: open the chest as the board redirects along the lip/pocket.
- 3:27–4:21: preserve extension while driving through the engaged rail.
- 4:22–4:59: bend the front knee and draw the board back under the body for recovery.
- 5:14–6:08: front leg longer, rear knee compressed, separate arm roles and hand near the face.

## Implemented

`surf-power-carve-pose.ts` layers a phased Square-only gesture onto the existing
65-bone rider: load, extend the front leg over a loaded rear leg, then recoil.
The neutral rider frame is solved before stance mirroring. Both feet retain
their existing deck targets. Shared anatomical elbow planes prevent forearm twist.
The existing surface-hand contact remains active, but its hip correction no
longer collapses the extended posture. Gaze leads through the carve exit.

Physics, turn force (3.3), arc scoring, bullet time, aerial carry/catch and the
surfer model are unchanged. Existing replay checkpoints now locate the powered
pose rather than stopping during the bottom turn.

Before/after view: `/power-clip.html?gesture=jjf` (the original clip-duration study
without that query remains available). Scrub through load, extension and release.

## Evidence and limits

- Five new real-rig tests pass, including live Square loading/release and both stances.
- At the settled drive: front knee flex ~36 degrees; rear ~90 degrees.
- Maximum final ankle drift in the live-input test: below 0.000001 m.
- The production TypeScript/Vite build passed.
- Live browser replay showed the new gesture entering, reaching the loaded rail
  drive and finishing the bottom-turn / cutback / bottom-turn sequence in trim.
- Broader run: 47/48 passed before adding the fifth new test. The existing
  `Square commits the power pose without requiring extra crouch or full stick`
  test fails its >0.2s loaded-time threshold at full stick (0.1833s). That test
  exercises unchanged physics/clip-controller modules, not this new pose layer.
- This is a first reference-informed movement pass, not proof of an exact JJF
  match at all speeds, slopes or camera angles.

## Character pipeline decision

Do not purchase a body to solve this motion problem. MetaHuman can improve
character anatomy/skin but does not supply surfing motion. Epic lists free use
below its stated revenue threshold and use outside Unreal:
https://www.metahuman.com/license

Tripo documents FBX/GLB/OBJ mesh import and automatic rig creation, not retention
of MetaHuman’s specialised rig: https://www.tripo3d.ai/features/ai-auto-rigging
No MetaHuman import, conversion or purchase was attempted.
