# Andy-style pump controls: recognition prototype

2026-09-11. **Not yet playable/live.** This pass adds only this design note, `src/surf-pump-rhythm.ts` and its test file. No main-loop, controller, dynamics, animation, scoring or shared-file changes. No new external assets or services.

## Recommendation and evidence boundary

Teach **read the wall → squeeze R2 into the lower-face load → ease R2 as the board redirects up and down the line → let the trigger return → choose the next line**. The left stick continues steering and fore/aft control. The rhythm comes from the board's path and available section, not a repeating beat or number of button presses. Aim for forceful, coordinated compression and extension between sections, as requested by the user; calling it Andy-style expresses the intended feel, not verified motion matching.

Observed in current source and local documents:

| Evidence inspected | What it establishes |
| --- | --- |
| `src/surf-gamepad.ts`, `createSurfGamepad().read` | Standard-pad R2 is button 7's analogue value, processed with `stickAxis`. Cross overrides merged `crouch` to 1 and separately sets `aerial`. The reader does not expose R2 separately. |
| `src/surf-drive.ts`, `stepSurfDrive` | Existing compression increases store bounded work (charge cap 12), with at least .18 s loading before release. Contact, forward motion, alignment and speed headroom govern useful work. Constant pressure gives no ongoing thrust. This is already a rider-work model, not a blank slot for another boost. |
| `src/surf-dynamics.ts`, `stepDynamicRide` | Compression blends rail, crouch, grab and aerial posture. `stepSurfDrive` contributes `push` to the same drive sum as wave drive, boost and brake-release assistance. Aerial transitions clear stored water drive. |
| `KS_FULL_WAVE_CLIP_STUDY.md` | The earlier local study describes trim, loaded low turn, extension, redirection and exit, with coordinated hips, unequal knee bend and different arm roles. It explicitly does not recover button timing or numerical forces from the clip. No new footage analysis occurred here. |
| `design/GAMEPLAY-DIRECTION.md`, `GAMEPLAY-LOOP-CONTRACT.md`, `GAMEPLAY-ENCOUNTER-PLAN.md` | The user wants learned pumping to connect sections, context-dependent speed management and no free repeated-tap acceleration. R2 was already the proposed experiment. |
| `design/BREAK-PROFILES.md`, `src/break-profile.ts` | Current sections blend spatial pace and shape. Cloudbreak and J-Bay descriptions are user-authored approximations; the new recognizer does not claim surveyed or real-world section timing. |

**Design hypotheses:** the exact trigger thresholds, face bands, timing tolerances, arrival-speed ceiling and learning challenges below. No Andy Irons footage, motion capture or measured pumping biomechanics was supplied or validated in this task. The KS study is a qualitative game-motion reference, not evidence of Andy's technique. Test results establish deterministic software behavior only.

## Controls and action priority

| Control | Preserved responsibility | Pump experiment |
| --- | --- | --- |
| Left stick | Rails and fore/aft; existing handedness/inversion | Choose a shallow descending-to-climbing line; no stick password. Holding straight down still owns deliberate stall when applicable. |
| R2 | Analogue compression | Standalone recognition from R2-only pressure. Full release rearms the next stroke. |
| Square on face | Power carve | Cancels pump recognition while held; never remapped. |
| Cross | Aerial charge/pop | Cancels pumping immediately, including simultaneous R2. Cross release must not become a pump. |
| Square + **LEFT** stick in air | Special selection and execution | Unchanged; pumping requires grounded contact. The right-stick column heading in the current special-air document conflicts with its prose and current code; current code/explicit user instruction take precedence. |
| Circle | Face/air grabs | Cancels pump recognition; no pump/grab chord. |
| L1 / R1 | Left/right drag | Cancel pump recognition. |
| L3 | Existing boost | Cancels pump recognition while active, so assisted travel cannot earn a simultaneous pump event. Boost behavior itself is untouched. |
| Triangle / Options / focus | Restart / pause / input ownership | New ride recreates state; zero timestep freezes; loss of active control cancels pending recognition and requires neutral again. |

Use the existing calibrated `stickAxis(R2.value)` in a future adapter, independently of Cross. A .55 calibrated threshold is not necessarily 55% physical trigger travel because the current deadzone/response curve is nonlinear. No keyboard key is reassigned here: Shift remains aerial/compression; a separate pump accessibility binding is a later input decision.

The prototype suppresses only its own recognition, never any other action. After a conflicting control ends, release R2 before starting a new stroke. The conservative exclusion of Square prevents classifying the parent task's changing backside power turn as a pump; supporting deliberate turn-to-pump overlap is a later experiment.

## What the player learns

First instruction: **“Squeeze low. Ease off as you climb. Let the board run.”** Show that cue with the actual rider/board path in a future practice view. Do not teach alternating arbitrary left/right commands: physical up/down-face travel is independent of stance and wave handedness.

1. **One stroke, 20–30 seconds of practice.** A broad open wall, moderate incoming speed and one clearly visible shoulder. Keep the same approach for retries. The player loads R2 low on the face, steers through a shallow rising line and releases. Teach the body movement before timing precision. Goal: one accepted stroke, then observe whether the existing drive carried useful speed. No unlock or speed buff for repetition.
2. **Two strokes with a reset, 30–60 seconds.** A linking wall with two useful opportunities. Release fully and make forward progress before loading again. Holding R2, tapping quickly or repeating in the same location should produce no recognized carry. Goal: arrive with a usable line, not maximize a tap counter.
3. **Choose pump or trim, 1–2 minutes.** Repeat an approach with slower open and faster linking sections, then a pocket. Faster travel shortens the load window; sufficiently fast arrival and the pocket cue “trim.” Goal: connect the next section without outrunning the pocket. Use multiple valid lines, not a single recorded route.
4. **Fade assistance.** Remove the timing text first, retaining body/contact feedback and an optional replay explanation. Keep physical rules identical. Compact pumps and wider rail-loading strokes should eventually emerge from path and speed; the present prototype tests only one shallow load/climb family, not both motion families.

Player knowledge is progression. Nothing here unlocks better grip, automatic timing, extra speed, contest credit or hidden catch assistance. Planned success must be judged by reachable next sections and ride-out, not just recognizer events.

## Deterministic experiment

Exports: `PumpRhythmInput`, `PumpReservedControls`, `PumpRhythmState`, `PumpRhythmOutput`, section/phase/feedback unions, `PUMP_RHYTHM`, `createPumpRhythmState`, `stepPumpRhythm`.

The pure transition returns new state and has no imports, clocks, randomness, assets or side effects. State can be serialized mid-stroke. Its public numeric outputs stay finite for invalid numeric input; restore only state created by this module or a valid serialized snapshot. Use a fixed simulation timestep, preferably the existing 120 Hz physics cadence. Tests at other rates check representative gesture tolerance, not bit-identical results across different samplings.

`recovery → ready → loading → releasing → recovery`

| Rule | Prototype tuning / reason |
| --- | --- |
| Arm | R2 ≤ .20 for .12 s; after an attempt also wait .18 s. Starting with a held trigger cannot arm. These durations can overlap. |
| Load | R2 ≥ .55 while face `u` is .145–.205. Forward board speed ≥ 4 m/s, contact ≥ .35 and alignment ≥ .65. |
| Minimum load | `clamp(.30 - (forwardSpeed - 5) * .012 - linkingAdjustment, .18, .32)` seconds; linkingAdjustment = .03. Capture at onset so changes in speed/section do not move the minimum duration mid-stroke. |
| Release window | Rise .008–.045 in solver face `u` above the loaded trough, stay at/below .235, and still travel upward when release starts. Geometry chooses the window; there is no periodic metronome. |
| Deliberate release | Pressure falls at least .18 below its peak, then reaches ≤ .20 within .40 s. Repressing by more than .12 in a sample rejects the attempt; smaller noise is tolerated. |
| Too long | Load expires after `3 * minimumLoad + .20` s. No banking a held stroke for an unrelated later section. |
| Useful new travel | At least .75 m net down-line travel during a stroke. Subsequent loading and completion must be at least 3 m beyond the last credited position. Backtracking and cumulative-distance loops do not reset that mark. |
| Section intent | `open-face` and `linking-face` permit recognition. `pocket` requests trim; `flat`/`closeout` do not permit pumping in this bounded experiment. This is an intentionally coarse adapter contract, not current automatic section classification. |
| Speed headroom | Scale quality by `clamp((targetSpeed - forwardSpeed) / 3)`. At/above the target, cancel and cue trim. `targetSpeed` is a future section-specific useful ceiling, not a command to set velocity. |
| Failure/reset | Air, loss of contact/alignment, conflicting actions, inactive controls or invalid input cancel pending work. Non-finite values and timestep gaps above .10 s fail closed. `dt=0` freezes active state; `active=false` also cancels at zero dt. |

Quality is a bounded product of release placement, peak pressure, contact, alignment and available speed headroom, rechecked at completion. It is nonzero only with a single `accepted` event. It has **no energy or speed units**. A completed recognition is neither a made manoeuvre nor a validated connection. Input telemetry must come from the physical solver; this observer does not detect forged geometry, enforce conservation of energy or simulate rider motion.

Anti-spam mechanisms combine time, full reset, actual rise, new net position and section/speed/contact gates. A textbook trigger sequence on a stationary board, flat water, a sliding board or in air earns no event. No randomness, free acceleration, points or lifetime spam counter is present. Poor timing currently returns a reason and loses the attempt; proposed drag from badly applied pressure must remain a physical effect assessed in the later dynamics pass, not an arbitrary penalty added here.

## Feedback proposal, not implemented UI

| Recognizer feedback | Player-facing intent |
| --- | --- |
| `load-low` / `compress` | “Squeeze low”; hips lower through asymmetric legs, feet stay supported. Respond immediately to R2, not after recognition. |
| `release-now` / `finish-release` | “Ease off” / “Let R2 return”; show the actual changing line and extension. |
| `carry` | A subtle pulse only when contact and actual rider work agree. Optional supported rumble/water accent; no new sound asset required. |
| `early` / `late` | “Give the load time” / “Release sooner,” with a short path replay marker. |
| `no-line` | “Follow the rising face” or “Make new down-line progress,” using telemetry in the future adapter to distinguish them. |
| `trim` / `need-speed` | “Let the board run” / “Find the face and build a line.” |
| `reserved-control` / `settle-trigger` | During teaching only: “Finish the move, then release R2.” Avoid repeated error toasts during ordinary turns or grabs. |

Use text plus motion; color alone is insufficient. Do not cover the next section with meters. An advanced player should read compression, rail purchase and extension without a flashing timing prompt. This pass supplies feedback tokens only; body motion and subjective controller feel remain unverified.

## Next integration hook for the parent

1. Add an R2-only `pumpPressure` value beside the existing merged `crouch` in a future input change. Preserve Cross's aerial hold/release edge and all existing mappings. Supply active/focus/grounded and competing-action flags explicitly. No new shared-file change is included here.
2. Run `stepPumpRhythm(state, sample)` once per physical tick in **shadow observation** first. In `stepDynamicRide`, the existing `vf`/`vs`, face `m.u`, contact information and wave-local position are available around the `stepSurfDrive(...)` call. Derive alignment from board-forward/side velocity (the existing drive uses `vf² / max(1, vf² + 6*vs²)`). Choose a normalized contact signal from actual planing contact. Do not pass the mixed body `m.compression` as R2 pressure, or `m.distance` as net position.
3. A small adapter must map sampled break geometry/pace and intended arrival to section kind and target speed; current `BreakSection.label` strings are not stable identifiers. Account for handedness in down-line position. The recognizer deliberately does not guess which Cloudbreak/J-Bay percentage always warrants a pump. Turning sections, open links and pockets can blend.
4. After telemetry/playtesting proves the gesture, coordinate with the single rider-work owner in `surf-drive.ts`. **Never add accepted quality as another impulse on top of existing `push`.** The present driver already spends work while compression falls, before a full-release recognition arrives. Gating/spending that budget exactly once requires an explicit dynamics change; multiplying all drive by this observer would also incorrectly suppress ordinary carves and Cross compression. Do not use a retrospective success event to apply the same work twice.
5. Only then connect animation/feedback, compare passive trim, correct timing and spam on identical seeded approaches, and validate with a physical controller. Keep unassisted pumping telemetry separate from L3-assisted attempts. Judging/unlocks remain outside this pass.

Future acceptance: one/two pumps reach a useful next section more reliably than holding or tapping; excessive pumping can miss pocket timing; no gain in flat/air/slip conditions; all existing face/aerial/grab/drag/boost controls behave as before; a miss explains the recoverable input/line mistake. This recognizer alone proves none of those live outcomes.

## Verification

Results on 2026-09-11: **21/21** prototype tests passed, **29/29** existing drive/gamepad/mapping tests passed, source-only strict typecheck passed, and a targeted TypeScript build emitted JavaScript plus declarations to a temporary directory. Whitespace checks passed for all three owned files. Search confirmed no import/call from other runtime source files. The wider dirty workspace was preserved.

Run targeted recognition: `node --import tsx --test src/surf-pump-rhythm.test.ts`.

Run preserved-control baseline: `node --import tsx --test src/surf-drive.test.ts src/surf-gamepad.test.ts src/surf-input-mapping.test.ts`.

Source-only strict typecheck: `./node_modules/.bin/tsc --noEmit --strict --target ES2022 --module ESNext --moduleResolution Bundler --skipLibCheck src/surf-pump-rhythm.ts`.

The checkout's normal `tsconfig.json` follows selected app entrypoints and will not include this intentionally unwired module. Including the test file in standalone `tsc` currently reports missing `node:test` / `node:assert/strict` declarations because this checkout lacks Node types; the Node/tsx test runner does execute it. No dependency or config change was made to fix that unrelated setup issue. No browser, controller or full live-production-build claim is made.
