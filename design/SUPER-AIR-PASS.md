# Apex-earned super air

2026-09-11. Implemented prototype in the existing wave laboratory. Human controller feel and expert difficulty remain unverified.

## Play it

1. Choose Cloudbreak or J-Bay under Break profile. The original laboratory has no authored apex rewards.
2. Open **Surfer · carving laboratory → Super air · apex practice**.
3. **Watch scripted super-air example** runs a repeatable approach using actual held/released input, flight, moving-face landing and scoring. It selects V4 + Momentum and labels results REPLAY SCORE; it is not evidence of a player achievement.
4. **Practice super-air approach · paused** places the same approach without loaded charge. Hold Cross / Shift, resume with Options / Space, then release at the wedge crest. Practice uses the selected wave shape rather than resetting procedural settings.

In ordinary V4 Momentum riding: carry speed into a forming air wedge, load Cross / Shift for at least 0.30 seconds and release near its apex. Air steering and grabs retain their existing controls. Graphics V3/V5 are independent of surfer animation V4.

## Rules implemented

- Existing physical lip launch must succeed first. Super-air eligibility does not teleport the board, play a canned launch or create a landing surface.
- Approach speed at least 9.5 m/s, across-face speed at least 4 m/s, heading/course separation at most 0.22 radians.
- Release no more than 0.075 seconds before launch, face coordinate 0.238–0.251, centre 24% of an air wedge's radius, at least 75% of its authored formation strength. These are arcade tuning values, not measured surfing physics.
- One reward per wedge per ride. Ordinary turns, held input without a release, barrel cues and missed apexes cannot grant it.
- Earned launch receives 1.22× its normal vertical launch velocity; no added forward boost. Existing moving-face flight/collision remains authoritative.
- Pooled rail flames emit only during earned launch/flight, follow the rendered board and freeze with simulation time. They extinguish on touchdown, wipeout, reset and mode changes. One draw call, no downloaded textures or new dependencies. Styling is a first pass.
- The air displays provisional ×2. Clean contact requires alignment within 35° and impact at most 11.5 in the existing solver's units.
- Banking requires 0.75 seconds of consecutive controlled riding after touchdown. The viable contact band includes the bottom-turn apron: face coordinate 0.075–2/7, speed at least 4.5 m/s, heading/course separation under 0.45 radians and slip time under 0.12 seconds.
- A recoverable imperfect contact removes ×2 but can retain the base air after controlled ride-out. Wipeout, failed recovery within 2.5 seconds, or another launch before recovery loses the pending air. Already banked scores are not reset by this path.
- ×2 applies to this air only; it does not multiply a whole line or contest rating. Quality rating is unchanged by the points multiplier.
- Named-break completion waits for the current aerial and pending recovery instead of pausing prematurely at 100%.

## Scope boundaries

Ordinary airs still use the existing first-touch banking policy. This pass does not claim that all manoeuvres now have sustained recovery validation. Existing magnetic aerial catch remains active; a straight super air is not a completed expert-trick difficulty model.

No rodeo, backflip, Christ air or shove-it animation was added. No line observer, global combo multiplier, contest judgement, pumping mechanic, split-wave geometry or unlockable board was added. Those decisions are in [Linked moves, hidden routes and reef vision](LINKED-LINES-AND-HIDDEN-ROUTES.md).

## Verification

- Targeted Node suite: **80/80 passed**, including 10 new super-air tests plus scoring, aerial, boost, break-profile and stance coverage.
- Pure eligibility checked on both named profiles, seeds 1–8, invalid approaches and spent wedges.
- Real held/released approach, flight, swept contact and controlled recovery tested on both profiles. Each clean scripted straight air banks 820 points only after recovery; no pre-seeded charge or forced landing.
- Pending points, imperfect contact, wipeout before/after touch, interrupted recovery, repeated samples, pause and repeat launch covered.
- Flame buffers finite, simulation pause stable, reset/contact/failure cleanup and disposal covered.
- Browser: V4 loaded; Cloudbreak flight displayed visible rail flames and a pending ×2 with banked total zero. Shortened/softened the first flame trail after visual inspection. Both Cloudbreak and J-Bay scripted examples subsequently showed **SUPER AIR ×2 BANKED**, total 820 and 0.75/0.75 seconds of ride-out. Browser error-log query returned no errors.
- Browser testing found that returning into the bottom-turn apron incorrectly interrupted valid recovery; the support band was corrected and both physics-to-score tests now cover that return.
- `npm run build` passed, including TypeScript. Vite reports a chunk exceeding 500 kB; no performance acceptance claim.
- Full Node suite: **547 tests, 544 passed, 3 failed**. Failures are listed below. They were not isolated against a clean pre-change baseline, so they are not asserted to be pre-existing.

### Unresolved full-suite failures

1. `surf-carve-return.test.ts`: committed Square carve sequence at 60 Hz / 6 m / 0.5 pressure gets caught by the foamball after seven turns.
2. `surf-motion.test.ts`: drawn-out comparison path does not satisfy its expected minimum-face-position range.
3. `surfer-load-placement.test.ts`: asynchronous V4 Node loading fixture reports failed animation loading. V4 did load in the browser checks above; that does not resolve this fixture.

Not verified: physical PS5 play, subjective timing difficulty, every custom procedural setting, mobile performance, production deployment or full-game regression acceptance.

## Main files

2026-09-11 follow-up: [special airs and backside turns](SPECIAL-AIRS-AND-BACKSIDE.md) replace the initial fire presentation and extend the air state with four timed tricks. Earlier scope and test figures above describe the initial super-air slice, not the latest pass.

- `src/surf-super-air.ts`: eligibility and tuning.
- `src/surf-aerial.ts`: earned launch integration and per-ride wedge history.
- `src/surf-scoring.ts`: provisional air, recovery, banking/failure.
- `src/surf-super-air-effects.ts`, `src/surfer-lab.ts`: pooled flames and lifecycle.
- `src/surf-score-hud.ts`, `.css`: pending/recovery/banked feedback.
- `src/surf-super-air-practice.ts`, `src/main.ts`: manual practice and labelled scripted example.
- `src/surf-super-air.test.ts`: new regression coverage.
