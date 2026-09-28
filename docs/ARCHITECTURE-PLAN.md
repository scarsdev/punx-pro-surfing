# Architecture plan (28 Sep 2026)

This follows the 28 Sep code review. Items marked **Decision** need the owner's call.
Every step should land as its own commit and pass `npm run check && npm run smoke`.

## 1. Frame budget and the path to heavier water

The game rebuilds the breaking-wave mesh on the CPU every frame. The same analytic function
drives the rendering and the board contact, which is the right design: what you see is what
you ride. The per-frame work was cut on 28 Sep with output that is bit-for-bit identical
(`bench/wave-frame.bench.ts`, `bench/effects-equivalence.ts`):

| Per frame (default V5 water, J-Bay) | Before | After |
| --- | --- | --- |
| Wave shape (bundled Node benchmark) | 31 ms | 11 ms |
| Wave normals | 4.4 ms | 0.6 ms |
| Whitewater particles | 24 ms | 15 ms |
| Full-detail wave (V1/V2 water) | 129 ms | 36 ms |

In the headless-browser profiler the wave shape went from 90 ms to 29 ms. Remaining CPU cost
is mostly the per-point cross-section evaluation and the 24,000-particle whitewater loop.

**Next step: move wave displacement to the GPU.**
1. Port `sampleWaveAt`, the per-point half of the wave, to GLSL. The per-column half
   (`waveColumn`, one per crest sample) is already separated. Upload the column values each
   frame as a small data texture (401 columns × ~40 floats) and have the vertex shader
   evaluate the fold.
2. Keep the CPU `sampleTravellingWave` as the single source of truth for physics. Add a test
   that compares GPU readback against the CPU at sample points, so rendering and contact
   cannot drift apart.
3. Then the full-detail grid and a denser near-field mesh become affordable. Spend that
   budget on the "thunderous" look: lip thickness, spray and foam density.
4. Whitewater and spray particles can follow the same pattern: simulate their state from
   seeds in the vertex shader instead of rewriting 24,000 positions per frame.

## 2. Splitting `main.ts` (2,600 dense lines, ~350 top-level bindings)

Do this incrementally, one system per commit, keeping behaviour identical and running the
smoke test each time:
1. **Route and mode parsing** (`game-route.ts`): the URL, mode and inspection flags at the top
   of the file. Pure and unit-testable.
2. **Session and career state** (`game-session.ts`): heat save/restore, career evidence,
   community outbox, `recordFinishedWave`.
3. **Dev and test harness** (`dev-harness.ts`): `carvingTest`, `lineDemo`, the `*Inspection`
   flags and scripted demos. Remove them from `frame()` through a single hook.
4. **Wave rendering** (`wave-renderer.ts`): geometry and ocean setup, and `updateWave`. This
   is also where the GPU port lands.
5. **HUD and readouts** (`ride-hud.ts`): everything writing `ride-readout`, status and
   profiler. It already uses `dom-writes.ts`.
6. **Camera** (`updateSurfCamera`, `setCamera`) and **ride control** (`startRide`,
   `startFreeSurfRide`, `stepSurf`).

At the end `main.ts` should only wire the systems together and own the frame loop.

**Why not auto-format everything:** Codex writes dense code, and reformatting would roughly
triple line counts. That makes every future agent session read more tokens for the same code,
and it would bury real changes in one enormous diff. Splitting files gives the readability
benefit without that cost.

## 3. Experiments still live — **Decision: keep or remove**

| Area | Variants in the code | Default in game modes | Suggestion |
| --- | --- | --- | --- |
| Surfer model | V4 authored GLB rig (`surfer-v4`, 25 MB); V3 "imported" live body; procedural rider (`humanoid-popup`/`humanoid-ride`, `surfer-prototype` rig, 15 MB) | V4 authored | Keep V4. The procedural rig is heavily used by pose tests and dev pages, so keep it as the test and dev rig only. |
| Retarget pilots | `surfer-tripo`, `surfer-tripo-lean` bodies (6 MB), only used by `surf-native-retarget.test.ts` | — | Remove if the Tripo pipeline is abandoned. |
| Near water | Surface styles V1 / V3–4 / V5 (`water=` URL); water model A (current) vs B (Clearwater optics) | V5, model A | Pick one surface style and one model. Each extra path multiplies shader and test work. |
| Distant water | Current vs spectral FFT ocean preview (`ocean=spectral`); `vendor/coastal-ocean.js` for finale venues | Current | Promote spectral if it looks right; then remove the old path. |
| Beach stage | `beach-stage-environment` (v1), `-v2`, `beach-stage-illustrated-v3` | per page | Keep one. |

Test-only modules that the game no longer uses: `surf-achievements`, `surf-board-contact`,
`surf-pump-rhythm`, `surf-rider`. Delete them with their tests if they won't come back.

## 4. Before any public build
See `PLACEHOLDER_ASSETS.md`.
