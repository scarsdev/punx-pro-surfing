# Dane reference refinement — 2026-09-11

## Late-exit arm handoff — 11 September

- User requested the rear arm lower toward the end of the backside bottom turn while the front arm starts lifting slightly. The loaded silhouette below stays unchanged; the existing hip-extension signal now eases the handoff in the shared game/review overlay.
- Rear hand drops about 32 cm relative to its shoulder and retains a perpendicular-to-travel reach. Front hand lifts about 7 cm relative to its shoulder and moves slightly forward/outward. Constant-length direction interpolation keeps both elbows softly extended throughout the change; wrists follow the lowering/lifting gesture.
- Red/green actual-V4 sequence regression: **9/9 backside tests passed** after adding exit-height, elbow and shoulder-roll assertions. Production TypeScript/Vite build passed (`main-DPmfza8b.js`); existing large-chunk warning remains. Browser compared the loaded 1.45 s and exit 2.20 s poses and checked quarter-speed playback through release. This is local rig review, not physical-controller or exact-reference acceptance.

## Still-frame corrections — 11 September, noon

This supersedes the arm direction and visual-acceptance claims in the earlier pass below. The user's final direction is **rear arm out across the toe rail, perpendicular to board travel**, not noseward; front arm hangs relaxed by the thigh, with loose downward fingers.

- Reproduced the rejected V4 review at 0.93 s. Its front humerus had 122 degrees of bind-relative axial twist; the rear elbow was folded 140 degrees. An earlier forearm-only test missed this. Both arms now share an anatomical hinge plane, with a continuous source-to-relaxed shoulder-roll target. The solver adjusts that plane while retaining the wrist target, segment lengths and a positive elbow bend. Rejected a nearest-limit clamp because it snapped 126 degrees across the angle seam. Retained pass: maximum shoulder step 3.35 degrees and hand step 1.77 cm at 120 Hz over the review sequence.
- Loaded rear wrist is 46.5 cm out across the rail and effectively zero noseward offset; front wrist is 46.3 cm below its shoulder. Both elbows retain about 32.5 degrees of flex rather than locking straight or folding into a shrug. The reference arm pose takes over earlier in the bottom-turn envelope.
- Backside pelvis remains supported above the ankles (46–49 cm in loaded V4 samples), with distinct knees; board bank and feet are unchanged. The supplied stills guide the silhouette and sequence, not measured motion capture.
- Backflip no longer projects the pelvis downward to satisfy the grip. The torso folds toward the rear-hand toe-rail midpoint while the hips remain 39 cm above ankle support and knee flexion stays about 106/114 degrees. Visual grab/body pose releases over 230–300 degrees, before the catch. Physical rotation, Square/left-stick controls, recovery and scoring gates are unchanged.
- Added neck/head-only lip spotting for frontside and backside bottom turns, driven by an upcoming sampled crest in the game. Tests cover natural/goofy and mirrored/banked reference frames. Entry, grabs, aerials and wipeouts are excluded.
- Verification: **47/47 affected tests passed**, TypeScript/Vite production build passed (`main-2HWHSHsj.js`), and tracked diff whitespace check passed. Existing large-chunk warning remains. Browser inspected loaded backside (0.93/1.45 s), rail-side view, and backflip held/released body poses (0.70/1.10 s). The isolated no-HMR preview at port 5175 avoids development reloads during comparison; it is a local QA process, not deployment.
- Remaining acceptance: exact surfing style and physical controller feel still need user review. No new mocap asset or full-repository test certification. Other concurrent work in the checkout was preserved.

## User corrections after the first review — 11 September

These replace the first pass's arm interpretation below:

- Backside bottom turn: the front arm is lowered beside the body; the rear arm sweeps noseward/toe-side, reversing its previous tailward/heel-side reach. Retained soft elbows, staggered arm timing, the body/leg work and board-bank compensation. Anatomical front/rear roles are preserved through stance/wave mirrors.
- Backflip: rear hand grips the toe-side rail at the **whole board's 50% station**, not the midpoint of the two feet. Palm position uses actual board geometry and root transforms. The chest folds toward that grip; fingers wrap the rail and the thumb opposes them. Front hand remains free, not a second rail grab. Feet, arm lengths, rotation, input and release/catch timing remain unchanged.
- Iteration: the first contact fit dragged the hips too low and reduced the rear-knee tuck. Rejected that fit and changed the torso fold; retained version passes both deep-knee and planted-sole checks as well as the rail-contact checks.
- Verification: 41/41 affected tests passed across trick pose, backside turn, aerial grab, foot contact, trick transform, controls/landing and authored-frame suites. Includes 100 backflip flight samples across both stance and wave mirrors and a complete parent inversion; maximum rear-palm target error below 0.000001 m. No bone stretching, accumulated edits or foot drift beyond test tolerances. TypeScript/Vite build passed (`main-7GEEQiiW.js`); existing large-chunk warning remains.
- Browser: inspected the user's 2.23 s backside release pose from front and orbited rear views, played through load/release, and checked backflip acquisition/inversion plus mirrored playback. Numerical palm contact is not a guarantee against every skinned self-intersection. Physical DualSense feel and exact reference parity still require user acceptance. No newly sourced mocap or new animation asset.

## Source and evidence boundary

User reference: [How To Rodeo Flip with DANE REYNOLDS from CAMPAIGN II, The Momentum Files](https://www.youtube.com/watch?v=F2ax8h9Qq3Y).

Inspected sampled browser video frames around 10–14 s (approach and loaded backside turn), 18–29 s (takeoff and inversion), 34–36 s and approximately 68 s (rodeo/landing sequence). The opening instructional sequence includes held/repeated frames; some browser seeks initially returned an older decoded image. These are qualitative pose/sequence observations, not a recovered 3D skeleton, continuous frame-perfect analysis or measured real-world angular timings. No video/assets were downloaded or extracted.

Visible cues used: pelvis loads toward heels while knees have distinct roles; upper body opens toward the exit; leading hand points forward with fingers down, trailing arm drops; rodeo uses both rails with the board drawn overhead before opening toward landing. The video's description calls its move a combined 720-degree inverted air. Our simulation's 0–360 scalar denotes **one complete corked cycle**, not a claim of 360 total physical rotation.

## Iterations and corrections

1. The old motion viewer reset the mixer on every sample, showing mostly Trim. Its paused refresh also restored the overlay without reapplying it. Fixed replay/seek history and dt=0 reapplication; aerial inspection now samples the actual aerial clips. The viewer's scripted flight/landing timing remains illustrative, while the live game uses physical contact timing.
2. Rodeo now calls the existing bone-length-preserving grip solver with a second opposing rail target and both hands' finger/thumb grips. A shallower initial pose experiment missed a rail by about 7.7 cm and was rejected. The retained tuck meets both actual palm targets, supports the real soles and restores exactly when released. This is an original procedural adaptation using the existing rig, not a new mocap or Blender clip.
3. A constant-rate two-axis tumble was replaced by a continuous cork profile: inversion leads before yaw unwinds. One completed cycle remains neutral; excess hold keeps rotating. No new lift, automatic success or wider catch window.
4. Backside targets now use heel-side pelvis displacement, trunk inclination, downward leading fingers and distinct arm reaches. Board-bank compensation prevents stacking the entire body inclination on top of the authored board bank. Chest release has a longer decay so it continues leading through extension. Arms are gravity-referenced relative to the authored bank.
5. The live V4 path and viewer fit the real board/sole positions **before** solving backside pelvis and legs, then retain final contact repair. The earlier test only checked source-rig targets; regression now uses the actual board and stance stations through 180 blended frames.
6. Live visual QA found `.surf-scoring #aerial-hud {display:none}` was hiding all existing release help. The catch panel explicitly overrides that rule only for an active special. It shows a cycle marker, upcoming catch band, get-ready/release/catching/caught states, while scoring stays provisional until the existing ride-out gate.

## Player cycle

Launch normally with Cross. Once airborne, left stick right + a fresh Square press selects rodeo. A Square power hold carried through takeoff must first be released. Keep holding through the cork; at full stick the valid release band begins about 0.97 s after trick execution starts and ends around 1.11 s. This is simulation time; shallow stick deflection or slow playback changes real-time duration. Follow the meter, not a stopwatch.

Release Square in the green band and centre the left stick. Leave 0.24 s for recovery before touchdown; land aligned and ride out for 0.75 s to bank. Under/over-rotation is still a failed attempt; the cue does not guarantee enough remaining flight time, a valid surface landing, or a controlled ride-out. Low/small airs need not have room for this move.

## Verification

- Final combined regression run after finger/thumb, trailing-arm and pause polish: **124/124 tests passed** across 15 affected suites. Final TypeScript/Vite build passed (`main-BCrAcuG_.js`); `git diff --check` passed. The full repository suite was not run in this pass.
- Targeted motion/trick/cue/gamepad plus the two agents' prototype suites: 73/73 passed before final wrist/wording polish.
- Additional aerial, authored frame, grip, board contact and scoring suites: 56/56 passed (five backside tests overlap the first run).
- Both actual rodeo palms within 0.000001 m of their target in mirrored/rotated fixture runs; supported soles within the existing 1 cm tolerance. Backside final planted-ankle error below 0.000001 m. These numerical checks do not certify all skin self-intersections.
- Browser: sampled load/inversion/recovery and backside load/release from side and three-quarter views; actual on-wave backside inspection; a labelled Cloudbreak scripted rodeo caught, landed and banked 3,120 points after 0.75 s ride-out. This is a replay result, not a manual achievement. The new catch meter was visually confirmed on the live page after fixing the CSS suppression.
- Production TypeScript/Vite build passed; existing >500 kB chunk warning remains.

Remaining: physical DualSense feel and exact reference parity are unverified. The turn envelope still uses the existing low-face/input commitment gate, not a fully manoeuvre-aware heel-contact state machine. Ordinary trailing-hand water contact is not guaranteed for every wave shape. Do not label the animation finished motion capture or an exact Dane/KS reproduction.

## Agent next-job handoff

- `ANDY-PUMP-CONTROLS.md`, `surf-pump-rhythm.ts` and its 21 tests: isolated R2 load/climb/release rhythm recognizer. No main-loop wiring, new acceleration, scoring or tutorial yet. Must integrate with existing stored-work drive without double-counting speed.
- `WAVE-SETS-AND-LINEUP.md`, `surf-lineup.ts` and its 17 tests: isolated seeded set/priority/directional paddle-catch-return prototype. No multi-crest graphics, live pop-up handoff or contest judging yet. Basic lineup visibility is available in the design; earned drone glasses remain an optional future layer.
