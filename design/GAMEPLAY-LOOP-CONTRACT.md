# Future gameplay loop contract

Status: proposal, 2026-09-10. Not implemented or approved for implementation. Parent: [gameplay direction](GAMEPLAY-DIRECTION.md).

2026-09-11 linking direction: user accepted continuous rail-line holding as the manual equivalent. Wobble/redraw during a committed turn, stall during a turn, and landing more than 15 degrees toward the foam beyond straight down the face reset the active line, not automatically the ride. Exactly 15 degrees passes the angle gate, but does not waive control/ride-out. This supersedes recovery merely reducing connection quality. Other recognition/sampling thresholds remain pending; see [linked-line rules](LINKED-LINES-AND-HIDDEN-ROUTES.md). No gameplay code is changed by this design update.

2026-09-11 follow-up: the narrower [super-air pass](SUPER-AIR-PASS.md) now validates apex launches and sustained recovery for that air's reward. This does not implement this full contract, a line observer or contest judging. [Linked moves and hidden routes](LINKED-LINES-AND-HIDDEN-ROUTES.md) remain proposals.

## Contract

Active slice, 2026-09-11: [four special airs](SPECIAL-AIRS-AND-BACKSIDE.md) add intent → execution → release/catch → physical landing → 0.75 s controlled ride-out. Selection alone does not validate a move. This narrowly extends the existing super-air observer, not the future line/contest judge.

The player reads and selects a wave, generates and manages speed to connect sections, and commits to manoeuvres while changing water geometry, finite airtime and recoverable/lost control create risk. Success validates a made manoeuvre and leaves a useful next approach; a finished quality ride earns a judged result. Failure invalidates the failed action, breaks continuity and affects the ride result; practice provides a fast explainable retry, whereas a heat retains its time and wave-selection consequences.

## Ownership and evidence required before scoring

| Responsibility | Evidence it owns | Must not infer from |
| --- | --- | --- |
| Wave/conditions | Seed, geometry, section availability, moving support surface, wave identity | The trick the player wishes to perform |
| Input | Calibrated steering, pressure, release and trick intent, assist profile | A prerecorded outcome |
| Board/rider motion | Position, velocity, angular state, support/contact, recovery | A score multiplier or trick animation ending |
| Animation | Actual pose, separation and return of hands/feet | An unearned automatic landing |
| Manoeuvre observer | Attempt, executed movement, controlled recovery, failure | Button press or first water touch alone |
| Line observer | Made moves, continuous rail paths, turn-stall actions and forward-flow landing evidence | Number of trigger taps, a universal countdown, or later recovery restoring a broken chain |
| Judge | Validated evidence, context, variety, continuity, finishing status | A raw sum of arcade points |
| Feedback | Readable control/flow/failure cues and supported optional rumble | Hidden RNG or misleading success praise |

## Intended event sequence

1. Generate the incoming wave using the break/conditions seed, shared by all competitors.
2. Read input and update motion at the existing fixed timestep; presentation cannot choose outcomes.
3. Resolve swept contact against the same moving water surfaces used for the visible wave.
4. Update the manoeuvre state from execution and support/recovery evidence.
5. Add only validated manoeuvres to the ride evidence; failed attempts are recorded as failures.
6. Update connection quality and the next available section from actual state.
7. At the appropriate finish or failure, finalise the ride and apply the declared completion rule.
8. Present a concise explanation; a saved practice replay must retain conditions and inputs.

One authoritative validation event should eventually drive trick credit, success audio, challenges and replay labels. Existing landing/audio observers are not automatically proof of expert manoeuvre completion and must be audited before reuse.

## Consistency requirements

- Inputs do not stop working while animation finishes. Commitment can have physical consequences without an artificial input lock.
- No aerial success RNG; equal initial state, seed and input produce the same result.
- Pump gain is state-dependent and bounded. No arbitrary repeated-tap acceleration.
- Pause freezes gameplay progression. Restart clears active attempts/line state, without erasing saved progress.
- Recognise natural/goofy stance and both wave directions. Preserve physical left/right wall controls.
- Existing Cross launch, Square power, Circle grabs, L1/R1 walls, Triangle restart and Options pause stay unchanged until a remapping is explicitly agreed and tested.
- R2 pumping is a candidate use of current compression, not a second independent force layered on top by accident.
- Assistance and any legacy boost eligibility are explicit competition/practice settings. Do not compare unlike settings silently.
- A late failed air cannot receive completion praise or unlock rewards from an early contact event.
- Completion is a declared game rule. It does not turn safe, low-quality survival into an excellent score.

## Judging regression scenarios for future tests

1. Same good turns/barrel, clean finishing air versus failed finishing air: failed air scores zero; unfinished ride stays below 8 and below the otherwise equivalent clean ride.
2. Huge rotation with belly landing then remount: air remains unmade even if the ride later continues.
3. Controlled but imperfect aerial recovery: count only if genuine recovery is established; rate below an equivalent clean landing.
4. Valid intentional layback with continued control: do not classify as the failed aerial in scenario 2.
5. Repeated easy manoeuvres cannot become excellent solely through count.
6. A varied, committed completed line should outrank low-risk spam under the same conditions.
7. Safe completion of an undemanding line does not automatically earn 8.
8. A short high-quality barrel ride can satisfy completion without a compulsory air or fixed move quota.
9. Early kickout before an available finishing section does not manufacture completion eligibility.
10. Useful pump/trim transitions and barrel stalling outside a committed turn can preserve a continuous line; looping them cannot farm unlimited credit. A wobble/redraw or stall during a committed turn resets the line even when the surfer subsequently recovers. This does not by itself declare the recovered manoeuvre unmade.

Weights, thresholds, completion boundaries and expected numeric scores require a reviewed replay corpus. Passing unit tests alone does not establish credible judging.
# Active slice: read the break

Player chooses a seeded Cloudbreak left or J-Bay right, reads changing wall/curl/feather cues, and uses the existing rail, power, stall and launch inputs to connect its sections. Local peel pace and geometry create the pressure; a completed profile pauses at its end and can be restarted on the same seed or replaced with a new variation. Existing scoring is retained. This slice establishes the environment for mastery, not the future contest/combination/reward system. Details and limitations: [BREAK-PROFILES.md](BREAK-PROFILES.md).
