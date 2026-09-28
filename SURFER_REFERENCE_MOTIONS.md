# Reference-informed surfer motions · 2026-09-09

Follow-up: [athletic remodel, black boardshorts, rear-hand grab and lower paddle elbows](SURFER_APPEARANCE_PASS.md) supersedes the physique/front-grab/paddle status and evidence below. The original motion pass is retained here as history.

## Implemented

Normal-turn, Square power-carve and Circle rail-grab target sequences now run on the imported rig during live riding. Authored from the visible phases in `KS_BUTTON_COMPARISON_STUDY.md`; not extracted KS tracks, recovered mocap or exact frame-by-frame reconstruction.

Normal turns move the pelvis, spine and asymmetric arms through loading, extension, recompression and recovery. Square has a different open-chest / raised-arm sweep, not just larger angles. Circle combines its compact body sequence with latched board-rail contact. Rising button presses, reversals, same-side recommits and upper-face entries start crossfaded sequences. Holding unchanged input does not start an idle repeating timer. Physics never consumes this animation state.

Added local quaternion-track clips for alternating prone paddling (1.2-second cycle) and a quick 0.55-second takeoff: support, foot draw, plant, release and rise. Preview combines two paddle cycles, takeoff and a 0.25-second blend into riding. Legacy pop-up API/preview preserved.

Preview: `http://127.0.0.1:5173/motion.html?motion=entry`. Playback, half/quarter speed, scrubbing, rail selection, optional board bank, skeleton and alternate camera are available. Game links to it. Paddling/takeoff are **preview motions only**: swimming recovery, swell catching, paddle propulsion and automatic takeoff are not connected. Existing PS5 mappings, wave/board forces, boost and graphics versions preserved.

## Iteration fixes

1. Added distinct body/hand paths, event initiation, actual-rig tests and five-mode preview.
2. Visual inspection caught a quaternion alias in the entry crossfade: prone body floated during rising and never reached the riding pose. Preserve the target quaternion before blending. Regression exercises the whole entry sequence, not only isolated clips.
3. Independent review found 9.73 cm ankle drift during powered reversal under live gravity/support input. Pelvis correction had only enforced maximum leg reach. Now enforce both legs' minimum/maximum reach using the actual hinge limits; added both-side live contact regressions.
4. Face-entry/same-side re-engagement events were detected but discarded during active motion. Now crossfade immediately, with tests against repeated idle resets.
5. Smoothly complete rail reach before the existing `grab > .95` diagnostic threshold. Validate actual palm distance and reach/release continuity, rather than weakening the test to fully held frames only.

## Verification

- TypeScript/Vite production build and whitespace check pass. Existing shared-chunk warning remains: 650.29 kB uncompressed.
- Full suite **262/263 pass**. Sole failure: previously documented assisted comparison path in `src/surf-motion.test.ts:60`, `low < .18 && low > .14`. Its controller was not changed.
- All 19 new reference/entry/transition/contact tests pass. Independent reviewer also ran 92 focused legacy/reference/rig checks successfully after contact corrections.
- Actual GLTF: both-side live reversal ankle error below 0.000001 m; near-contact palm error at most 0.01124 m. Skeletal proxies, not skin/finger collision guarantees.
- Combined entry-to-ride blend: maximum planted ankle drift 0.00206 m; riding rotations actually reached. Separate tests preserve finite normalized joints, limb lengths, support/plant contacts, deterministic seeking and transformed-parent playback.
- Final browser run: no page errors. Moving samples cover all five modes and their ends; paused samples supplement turn sweeps and dense takeoff stages. Live keyboard equivalents exercise normal, Square, Circle and release. Physical DualSense was not operated in QA.
- Current-run nonblank canvas/manifest check passes. Inspector state is explicitly uncontrolled (`null`), not a named gameplay-state guarantee. SwiftShader rendered captures; no GPU-performance/FPS claim.

## Visual result and remaining work

Preview shows distinct normal/power arm sweeps, asymmetric bent knees, compact rail reach, alternating strokes and support-to-standing progression. Original entry floating bug is corrected. This is a first motion pass, **not KS visual parity or a complete surfing-feel fix**. Muscular placeholder proportions, shoulder silhouette, some upright torso moments and very compact grab pose remain unlike the reference. IK does not prove convincing skin deformation, finger wrapping or absence of body/board intersections. Timing is authored, not recovered from 3D tracking or continuously driven by physical turn phase.

First live grab capture was hidden by the lip. Final capture restarts on the lower face to expose contact/release; existing upper-face/camera problems remain. No physics, fin-force, wave-graphics, audio or controller-feel acceptance claimed.

Next: user motion-preview review; further chest/hip silhouette fitting; connect entry clips to explicit swimming/paddling/catching/takeoff gameplay states.

## Evidence

- [Reproducible browser check](artifacts/check-reference-motion.mjs)
- [Final browser timeline/errors](artifacts/reference-motion-pass-3/browser-check.json)
- [Manifest](artifacts/reference-motion-evidence.json)
- [Canvas inspection](artifacts/reference-motion-pass-3/desktop.json)
- [Normal sweep](artifacts/reference-motion-pass-3/normal-peak.jpg)
- [Square sweep](artifacts/reference-motion-pass-3/power-peak.jpg)
- [Entry support exchange](artifacts/reference-motion-pass-3/entry-moving-4.jpg)
- [Entry settles into ride](artifacts/reference-motion-pass-3/entry-complete.jpg)
- [Live rail reach](artifacts/reference-motion-pass-3/live-circle.jpg)
- [Live release](artifacts/reference-motion-pass-3/live-release.jpg)

`reference-motion-pass` and `reference-motion-pass-2` are historical iterations, not final acceptance evidence.
