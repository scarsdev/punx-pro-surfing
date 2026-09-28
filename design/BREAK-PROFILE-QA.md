# Break profiles: verification and limits

2026-09-10. First Cloudbreak/J-Bay behaviour and animated-opportunity pass.

## Automated results

- Production build: `npm run build` passed. Vite still warns about a bundle exceeding 500 kB.
- Targeted profile, wave, contact, barrel, crest, movement, camera and stance checks: **95 passed, 0 failed**. The new profile file contributes 18 tests.
- Full suite: `node --import tsx --test --test-reporter=spec src/*.test.ts`: **537 tests, 534 passed, 3 failed**.
- `git diff --check`: passed.

The full-suite failures are:

1. `surf-carve-return.test.ts`: committed Square carves reach the power pose and link into repeated bottom turns at the live peel pace. The tested 6 m / 60 Hz / pressure 0.5 sequence reaches a foamball wipeout after seven turns.
2. `surf-motion.test.ts`: comparison inputs complete a drawn out bottom turn and face carve. The minimum position misses the expected interval.
3. `surfer-load-placement.test.ts`: asynchronous V4 loading applies the tail placement before the first paused preview. The Node fixture reports an animation-load failure; V4 did load in the browser inspection.

These also reproduced in isolated follow-up tests. They have not been baseline-isolated against a prior checkout, so they are **not claimed to be pre-existing or unrelated**. No test expectations were weakened to hide them. The whole game is not regression-clean.

Transient command logs: `/tmp/break-profile-targeted-qa.log`, `/tmp/break-profile-final-suite.log`, `/tmp/break-profile-final-build.log`.

## What the targeted checks establish

- Negative and standard percentage starts, including the provisional 4.5 m Cloudbreak threshold.
- Seed repeatability, single/split tubes and J-Bay openings.
- Continuous section transitions; monotonic, invertible peel travel without section-boundary jumps.
- Finite surface geometry and agreement between rendered geometry and contact sampling, including raised wedge cues.
- Smooth cue formation/fading and deterministic pause/scrub behaviour.
- No automatic aerial or boost from the cue system.
- Camera framing of both rider and upcoming apex in both directions; barrel camera retains precedence.
- The custom 120 Hz constrained-face solver remains in use. No extra physics engine was introduced.

## Live browser checks

Inspected the running Vite application at port 5173, using the imported-surfer / graphics 5 / r186 / water 5 route in a separate browser tab.

- Cloudbreak's slower turning section and main barrel display different local pace/shape and correct percentage labels.
- J-Bay selection switches to a right-hand wave; natural stance reads frontside. Its 100% inspector position reads final closeout.
- J-Bay deep start reads −20%; changing the seed preserves that start.
- Cloudbreak deep start reads −40%. Reducing base height to 2 m disables it and returns to 0%; at 4.5 m it becomes available.
- New wave variation advances the seed; standard start returns to 0%.
- Final inspector adjustment puts the preview at the actual local pitching pocket, rather than consistently ahead of it. Cloudbreak at 55% shows the broad main curl in the along-barrel camera.
- Browser error logs were empty when checked; no visible error overlay in inspected frames.

The connected physical controller could also affect the background test tab, so these checks are **UI/geometry inspection, not a controlled PS5 feel test or a completed full-wave playthrough**. No screenshot files were exported. This bounded existing-game pass used the existing test infrastructure plus live UI inspection; it did not run a new full release harness.

## Outstanding acceptance

- Human playtest of approach time, cue readability, pace, barrel clearance and full-wave ride-out on PS5 controls.
- Resolve or baseline-isolate the three suite failures above.
- Dedicated split-tube exit/scoring treatment: the existing soft-opening barrel-cover path is not contest-quality two-tube judging.
- The 100% pause is a prototype boundary, not proof of sustained landing recovery or a contest-completion rule.
- Geographic scenery, measured reef/coastline and environmental reconstruction remain unimplemented. Default lengths and wave odds are provisional tuning values.
- Apex-earned super airs, flame trails and a provisional score multiplier are recorded in `BREAK-PROFILES.md` as the **next proposed layer**, not shipped functionality.

The gameplay and QA skills kept the visual opportunity cues tied to the same surface used for contact, and the handoff scoped to the evidence above.
