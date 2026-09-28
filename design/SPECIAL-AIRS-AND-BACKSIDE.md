# Special airs, rail fire and backside turns

Playable first pass, 2026-09-11. Scope: the user's four requested tricks, better super-air fire, and a specifically heelside bottom-turn pose. No changes to wave art, contest progression, secret routes or saved procedural settings.

## Execution loop

Use the V4 authored surfer and Momentum mode. V4 is independent of water graphics; `?surfer=authored&graphics=3&look=r186&break=cloudbreak` selects that combination.

Launch with Cross as before. Once airborne, point the left stick, then press and hold Square. Release Square near the catch window. While Square is held in air, the left stick selects the special without adding ordinary yaw spin; releasing Square restores normal left-stick steering. Centre the stick for landing alignment. Directions are physical stick directions, independent of rail inversion and wave handedness. Square remains power turn on the wave face, with no aerial power-turn/slow-motion activation. A Square hold carried through takeoff must be released and pressed again to start a special. Neither L2 nor the right stick selects these tricks.

| Right-stick direction | Trick | Keyboard |
| --- | --- | --- |
| Down | Backflip | Hold/release 1 |
| Right | Rodeo clown | Hold/release 2 |
| Up | Christ air | Hold/release 3 |
| Left | 360 shove-it | Hold/release 4 |

- One attempt per flight; fresh input and adequate clearance required. No extra lift is granted for choosing a trick.
- Hold controls rotation/extension. Rotating tricks release within 25 degrees of a full revolution; Christ air requires extension before release.
- The 0.24 s recovery must finish before water contact. Early release, unfinished rotation, or holding through contact fails the trick and cannot receive automatic landing rescue.
- Existing swept water contact, orientation, impact and support checks still apply.
- A caught special must then ride away under control for 0.75 consecutive seconds before banking points or earning its success voice. Losing the ride invalidates that air; earlier banked moves remain intact. Ordinary non-special air scoring is unchanged.
- Difficulty is an initial timing model, not yet evidence of expert physical-gamepad feel or full angular-momentum simulation. Existing ordinary flight assistance remains, gated so it cannot rescue an uncaught special.

## Animation and VFX

These are original rig poses and procedural overlays; no claim of mocap or extracted KS animation.

- Backflip: compact knee tuck and board/rider rotation about the tucked centre, not an upright pivot at the ankles.
- Rodeo clown: asymmetric grab and an original arcade off-axis cork plus yaw interpretation.
- Christ air: rider separates from the deck, extends arms and legs, holds the board beside the body at the front palm, then returns to riding contact.
- Shove-it: board-only 360-degree spin below lifted feet; the rider does not spin with it. This pass deliberately specifies 360 to avoid claiming an unimplemented 180/fakie landing system.
- Layers restore before the next base animation sample; board transforms reset on landing, restart and model changes.
- Fire: a folded, board-attached rail mesh with short/long eroded tongues, thin hot roots, moving air gaps and transparent fades. No candle sprites or full-screen bloom. Pool: one draw, 1,062 vertices, 1,840 triangles, no textures. The second visual iteration reduced the first pass's overly solid ribbon silhouette.
- Backside bottom turn: asymmetric leg compression, hips lowered toward the heelside rail, torso hinge/counter-rotation and differentiated lead/trailing arms. It only acts while grounded, backside and committed to a lower-face turn. Feet are re-solved to the deck. Existing V4 clip names do not reliably describe the bank direction, so this is gated by ride state rather than swapping clip labels.
- Inspection pre-roll now advances the body as well as physics so checkpoint poses include their load/blend history.

## Practice and review

The main game has **Four special airs · Square + left stick** under the Super-air controls. **Watch selected trick** scripts actual controller intent on the existing practice approach; the score is labelled replay-only. Any live controller or keyboard input takes control back.

`/debug/air-review.html` is a local development viewer with normal/quarter speed, scrub, side/three-quarter view, stance and fire controls. It scripts the same pose/state functions but does not award points or claim physics validation. It is not currently a production build entry.

## Verification

- Focused gameplay, scoring, mapping and existing aerial/super-air suite: 49 passed.
- Final changed-module pose, fire, trick and scoring suite after visual refinements: 38 passed. Build/typecheck passed; the existing >500 kB bundle warning remains.
- Final full Node suite: 572 tests, 569 passed, 3 failed. The same three named failures were recorded in the earlier super-air pass: the 60 Hz Square carve return, comparison motion minimum-face range, and asynchronous V4 Node asset-loading fixture. No clean baseline was used, so their provenance is not asserted.
- Browser: each of the four Cloudbreak examples reached caught → landing → banked after controlled ride-out. Backflip banked 2,520; rodeo 3,120; Christ 2,620; shove-it 2,320 in these labelled super-air replays. Separate scripted physics tests cover both breaks. These are not manual player accomplishments.
- Browser visual samples: distinct inverted tuck/cork, Christ palm-to-board contact and separation, board-only shove rotation, return to riding pose, final rail fire, and backside posture on both V3 and V4. The trailing arm was revised again after viewing it tucked behind the torso. Normal/quarter-speed examples advance execution and recovery; this is sampled visual QA, not motion-capture matching or exhaustive self-intersection proof.
- Physical DualSense play, subjective difficulty, every procedural setting and production deployment remain unverified. Ordinary aerial camera framing is unchanged.

Primary files: `surf-air-tricks.ts`, `surf-air-trick-pose.ts`, `surf-air-trick-transform.ts`, `surf-backside-turn.ts`, `surf-super-air-effects.ts`, `surf-aerial.ts`, `surf-scoring.ts`, `surfer-lab.ts`, `surf-gamepad.ts`, `main.ts`.
