# Wave sets, lineup selection and paddle-in

2026-09-11 · **Isolated deterministic prototype; not live playable.** This slice owns only this document, `src/surf-lineup.ts` and `src/surf-lineup.test.ts`. It adds no imports to the running game, camera, controls, animation or shared solver. The parent task owns animation. No services or purchased assets are required.

## Player promise and encounter

Read a shared ocean, choose a wave with purpose, paddle into its moving takeoff area and earn the ride. The first decision is whether to take an approaching runner or hold priority for a later pulse. Better players recognise position, size, direction and the time available to turn and accelerate. Bigger waves offer different opportunities and narrower takeoffs; size never guarantees a better result.

Loop contract: the player waits, scans, repositions and commits while approaching crests, other competitors' priority and the heat clock create pressure. A useful approach yields a catch and a continuous handoff to surfing. A miss spends that attempt and its priority; a wipeout adds recovery time. Returning requires reaching the lineup in the water. Failure feedback names position, direction, effort or speed so the next attempt has a clear correction.

First prototype encounter: two competitors at the standard peak, first set arriving in 12–18 seconds. Identify the first runner, watch the following crest, and decide whether to pass. Sets contain 2–4 waves spaced about 8–16 seconds apart. A 24–46 second gap after the last wave gives time to look outside and reposition. Within a minute or two, conditions may offer a bigger pulse; it is not guaranteed on a fixed countdown. These are compressed, authored game ranges, not measured sea statistics. Playtesting must determine whether waiting feels purposeful over a whole heat.

## Existing evidence and fit

- `break-profile.ts` gives Cloudbreak/J-Bay a seeded spatial section order and a profile length/start. `BREAK-PROFILES.md` records the user's break descriptions. Cloudbreak negative starts require approximately 4.5 m on this game's scale; J-Bay permits a −20% start. This prototype preserves those limits per generated wave.
- `wave.ts` currently evaluates one travelling folded crest, with +X along the crest and +Z shoreward. `waveSpeed` there is converted from km/h; this module's `travelSpeed` is explicitly metres/second. Existing along-crest peel speed is a different quantity.
- In the inspected `main.ts`, `stepSurf` advances `m.age` while `v4Entry && m.age < 3.25`. That staged paddle/pop-up is a timed entry presentation, not evidence that paddling or wave selection has been simulated. Its evolving animation implementation remains the parent's responsibility.
- `GAMEPLAY-DIRECTION.md`, `GAMEPLAY-LOOP-CONTRACT.md` and `GAMEPLAY-ENCOUNTER-PLAN.md` require readable shared conditions and completed, well-executed rides for excellent judging. `LINKED-LINES-AND-HIDDEN-ROUTES.md` retains optional vision/route ideas. This slice does not implement those other mechanics.

## Deterministic condition model

One heat gets one finite schedule from `generateWaveSets({profile, seed, duration, baseHeight})`. Everyone observes and competes for the same wave IDs. Player input, camera mode, priority and results cannot alter the generated field. The explicit heat seed controls set timing, shared energy/period/direction, per-wave variation and each wave's section seed. The supplied profile's ID, length and eligible start preserve break identity. Its old section seed is superseded by the heat's generated per-wave seeds.

| Field | Prototype choice |
| --- | --- |
| Heat window | Default 300 s; accepted duration 30–1200 s; at most 8 entrants. Final set may be truncated at the heat boundary. |
| Ordinary set energy | 0.78–1.08 × baseline, with modest correlated within-set variation. |
| Bigger pulse | 22% chance when the preceding set was ordinary; 1.25–1.40 × baseline. No adjacent bigger pulses. This is tuning, not guaranteed frequency. |
| Direction and peak | Broad shared direction plus small per-wave spread; peak drifts within ±4 m. |
| Wave identity | Persistent ID, arrival, period, height, direction, open/hollow/fast character and a generated break profile. |
| Takeoff area | Half-width 8 m normally, 6 m in a bigger set. Rotated crest coordinates make both direction and lateral position relevant. |
| Boundedness | Finite schedule, claim/pass records indexed only by scheduled waves, bounded frame work; no growing event log in state. |

The height cap is 6.5 m; baseline input is clamped to 1–5 m. The model deliberately does not claim tide, wind, bathymetry, current, closeout probability or fluid accuracy. Open/hollow/fast is a condition hint only: it is not yet applied to the live surface. Per-wave profile seeds already vary existing section recipes; future geometry adaptation must reconcile the hint with actual sections before displaying it in a contest. A bigger pulse must not fabricate an automatic air wedge, finished barrel or high mark.

Cloudbreak's deeper takeoff can be much farther along the profile's canonical X axis than the standard takeoff. A small wave disables that negative start. There is no relocation when a bigger wave becomes eligible: reaching its peak is a physical repositioning decision. The provisional return area follows the selected profile start; a later layout pass must place a shared channel/lineup polygon that makes both starts readable and reachable.

## Priority policy in this prototype

These are explicit game rules for evaluation, not an asserted official contest rulebook.

1. Initial entrant order is the priority draw supplied by the host. Creation represents competitors already admitted to the initial lineup; it is not a join validator.
2. The highest eligible queued competitor has the first right to commit. Higher competitors must explicitly pass that particular wave before a lower competitor may commit. Waiting keeps priority. Out-of-position priority holders are not automatically skipped in this bounded prototype.
3. Passing reserves that decision for that wave only and retains queue position for subsequent waves. A passed wave cannot be reclaimed. Passing alone neither moves the board nor makes the wave catchable.
4. A valid commitment reserves that wave and removes the competitor from priority immediately. The attempt spends priority even if it misses or is aborted. An invalid request consumes nothing. A wave remains reserved after a failed attempt; late opportunistic reclaims are deferred.
5. Simultaneous commands must be submitted at the same recorded simulation boundary: passes first, then commitments in queue order. The current API is sequential, so the host owns this batching. A denied low-priority request is a training-safe block, not a simulated interference penalty.
6. After recovery or an ended ride, the competitor paddles to the return zone and joins the tail once. No priority-based position snap, instant return, or opponent placement occurs. Initial order and same-tick return ties use roster order as a stable prototype tie-break.

Open policy decisions: automatic release when a priority holder is clearly out of contention, real interference and penalties, whether an aborted paddle loses priority immediately or at a defined commitment threshold, wave reuse after misses, legal heat-end catches and in-progress rides, entry draw and tie-break rules. The module closes new commitments at the heat duration; previously committed attempts and rides may finish afterward. This must be settled before a contest release.

## Paddle and catch state contract

```text
waiting ↔ paddling → committed → caught → riding
                        │          │        │
                        ├─ missed  └─ wipeout│
                        └─ wipeout          ├─ completed / kick-out → returning
                             │              └─ wipeout
                  recovery → returning → physically reach lineup → waiting
```

Steering requests a heading, turning at up to 1.8 rad/s. Effort is a bounded 0–1 input. Directional acceleration is 2.8 m/s² with velocity-proportional drag; full effort approaches about 3.1 m/s. Holding effort represents sustained strokes, not repeated free button boosts. There is no stamina resource in this first proof.

A commitment must be visible, unclaimed, legally available and within 20 m laterally and 70 m ahead of the crest. Commit does not change position, speed or heading. Catch then requires all of:

- The surfer lies inside the rotated takeoff width and between 2.5 m ahead / 1.2 m behind the moving crest.
- Board heading is within about 31° of the propagation direction (`dot >= 0.86`).
- Forward velocity reaches `1.4 + 0.1 × wave height` m/s.
- At least 0.9 effort-seconds have accumulated while aligned during this committed attempt.

A successful catch spends 0.65 s in a settle state before emitting `ride-ready`; turning more than about 49° away during settling causes a wipeout. This is a provisional control check, not a claim of successful foot planting. Animation playback must follow the physical event and cannot create the catch. The prototype emits the board's actual position/heading/velocity at catch and handoff; it does not snap to a takeoff coordinate or manufacture riding speed.

When the crest passes a failed attempt, the reason is missed peak, wrong direction, insufficient effort or insufficient speed. Moving into a severe cross-direction failure can wipe out; turning away after catch also wipes out. Miss recovery lasts 1 s; wipeout recovery lasts 3 s. Afterward the player controls the paddle back. The return zone is a radius of 8 m around the supplied profile's start X and Z = −10 m. Reaching it requeues the rider without snapping position. A miss already near the zone can therefore rejoin quickly, at the tail.

The solver is a two-dimensional kinematic proof. It does not implement duck-diving, board/body collision, shallow reef contact, whitewater impacts on waiting surfers, tides, currents, fatigue or opponent collisions. `riding` suspends this module's rider movement; an external ride solver eventually supplies an actual end pose through `end-ride`. It must not be treated as an autonomous ride simulation.

## Default lineup view and optional secrets

Everyone has a basic readable elevated lineup view from the start. A held/toggled scan control should smoothly raise and widen the camera to include the rider, the takeoff area and approaching sets. It does not pause a contest clock. Offer a reduced-motion fixed overview and equivalent accessible text. The initial controls mapping is still open; avoid claiming a button already used for grabs, drags or airs.

`lineupView(state)` provides the camera availability flag, rider positions/states, priority order, return zone and crests up to 45 seconds ahead with rough size, direction and claim/pass information. Render these as visible water lines with restrained priority badges and a clear takeoff landmark. Do not show a predicted judge score or the entire future heat. Explain denied commitment and missed catch with the same reasons emitted by the module. Opponent AI must use this same visibility horizon rather than the hidden full schedule.

**This slice includes view data and design only; no actual camera or lineup HUD has been added.** The global wave list remains internal simulation data. Future multiplayer hosts must send each player the same bounded view and validate commands; a client-side view filter is not a security boundary.

Earned drone/VR glasses remain an optional future secret. They could add a cinematic view, replay tools or cosmetic overlays in practice. Essential set visibility, priority information and takeoff readability are available without them. No implemented inventory, unlock, hidden grip/speed bonus or exclusive ranked wave forecast is implied. Equipment fairness and any extra reef-route hints require a separate decision.

## Public APIs and integration map

| API | Contract / owner |
| --- | --- |
| `generateWaveSets(options)` | Pure finite seeded schedule for conditions/rendering adapters. Uses a local seeded generator, never `Math.random`. |
| `createLineup(options, entrants)` | Initial field, explicit draw, roster and return area. Host supplies initial positions. |
| `canCommit(state, riderId, waveId)` | Read-only legal/position decision and readable denial reason. |
| `commandLineup(state, command)` | Pure `commit`, `pass`, `cancel`, `end-ride` transitions; returns state plus one-shot events. |
| `stepLineup(state, dt, intents)` | Pure 60 Hz stepping from seconds and continuous heading/effort inputs; returns only this call's events. |
| `pauseLineup(state, paused)` | Freeze all state advancement/commands and discard fractional time on explicit pause edges. |
| `waveRelative(wave, time, rider)` | Shared rotated crest distance/lateral coordinates for collision/view adapters. |
| `lineupView(state)` | Fresh default view data; requires no vision gear. |

Integration remains future work, in this order:

1. **Wave owner (`wave.ts` / profile adapter):** map each wave ID to one physical moving crest, height and its per-wave `BreakProfile`. Preserve the existing percentage-based spatial section identity. Resolve canonical lineup +X versus displayed handedness once; mirror +X/heading consistently for Cloudbreak/J-Bay. Convert m/s versus km/h explicitly. Existing single-crest rendering cannot simply be replaced by this schedule without new shared surface/contact work.
2. **Clock/input owner (`main.ts`, `surf-frame-clock.ts`, gamepad adapter):** maintain one heat clock across all phases and competitors. Call on explicit pause/hidden edges and reset the outer frame clock on resume, including transitions between rendered frames. Pass only active elapsed seconds. This module ignores nonpositive/nonfinite dt, accumulates small steps and discards anything beyond 250 ms per call. Do not replay a background-tab delta after resume. Record seed, options, roster and boundary-timed commands/intents for replay.
3. **Lineup renderer/camera owner:** draw the shared crests, positions, physical return route and default view. Persist the heat clock during scanning and while the live surfing camera follows a rider. Do not advance the conditions separately per competitor.
4. **Ride/animation owner:** `committed` requests paddle presentation; `caught` requests catch/pop-up presentation. `ride-ready` is a prototype motion handoff request containing the existing velocity and position. Validate support and map that state into the dynamic solver; do not call a start helper that silently resets pose/speed. Replace the old staged timer gate only in a later approved integration. The 0.65 s settle is a tuning constant and must be reconciled with actual pop-up contacts.
5. **Return owner:** observe the real ride termination and send `end-ride` with outcome and measured end position/velocity. A completed outcome is trusted external evidence; this module cannot independently validate a ride. Use existing wipeout/return presentation while the actual return movement remains continuous.
6. **Judge owner:** consume validated completed manoeuvres, route/completion and failure evidence independently. This module emits no score. Per the user's game rule, unfinished waves remain below 8; completed waves are merely eligible for 8+, with quality, flow, variety, risk and controlled finish still required. Size, priority, catch or `ride-ready` never award an excellent mark. Existing arcade trick points are not contest marks.

## Verification and remaining gates

Run from the wave-lab workspace:

```sh
node --import tsx --test src/surf-lineup.test.ts
./node_modules/.bin/tsc --noEmit --strict --skipLibCheck --target ES2022 --module ESNext --moduleResolution Bundler src/surf-lineup.ts
```

The 17 targeted tests cover reproducible schedules, correlated sets and lulls, bigger-pulse frequency/nonadjacency, break/deeper-start limits, priority/pass/claim invariants, no commitment teleport, catch versus misses, effort and speed gates, catch wipeout, actual paddle return, frame rates from 4 to 144 Hz, pause/stall/invalid-input handling, immutable transitions, default view data, bounded rosters/schedules, mirrored approaches and catching unmodified generated waves across seeds. All 17 pass. The standalone module passes strict TypeScript checking. The test file runs through the repository's existing `tsx` test runner; static checking of its `node:test`/`node:assert` imports is unavailable because this checkout has no Node type declarations. No dependencies or shared configuration were changed.

Tests establish deterministic module behaviour only. This branch has no browser/UI, controller feel, multi-crest contact, actual pop-up handoff, contest judging or multiplayer evidence. Next bounded integration should show one set, two competitors and one player-controlled paddle/catch/return loop using real surface contact before adding a full contest, vision gear or secret route catalogue.
