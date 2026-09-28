# V5 water: wind and light

Preview: `http://127.0.0.1:5173/?surfer=imported&graphics=5&look=r186`

V5 is an opt-in water treatment, not an engine, physics or animation replacement. The water selector preserves `graphics=4` when using V4 animation; `water=5` overrides only water art. V1–V3 remain selectable. V5 retains V3 boost and its mesh-detail budget.

## Implemented

- Wind-oriented, derivative-filtered surface-normal ripples on both ocean and wave. Wind is transformed back into world space for the shader when the wave is mirrored.
- Clear blue-green depth with irregular patches and sky reflections instead of long painted face streaks.
- Three pooled spray populations: fast-falling droplets, intermediate fine spray and longer-lived wind-coupled mist. Gust modulation affects visual effects only.
- Sun-direction-dependent backlighting and lighting-preset tint for crest spray and barrel spit.
- Existing feathered-crest ribbons retained; their wind displacement follows the V5 gust envelope.
- Existing soft intersections and translucent lip retained. No new render passes, textures or particle pools.

The Three.js graphics skill guided reuse of pooled effects and rendered A/B checks. This is an art-directed WebGL shader/particle pass, not volumetric fog, fluid simulation, or a claim that r186 automatically supplies ocean effects.

## Verification

- Production build passes (existing large-bundle warning remains).
- 12 targeted water/spray/wind/detail tests pass, including deterministic scrubbing, pooled-buffer reuse, and exact legacy spray-array restoration after V5 toggling.
- Full suite: 354/355 pass. Remaining failure: `surf-motion.test.ts`, comparison inputs completing a drawn-out bottom turn and face carve. This pre-existing motion assertion was not changed by this pass.
- GPU-backed headed Chromium: V1/V2/V3/V5 switching, reload, mirrored wave direction, wind presets, afternoon lighting, timeline playback, active riding and boost pass with no captured console or shader errors.
- Captures, video and diagnostic samples: `artifacts/water-v5/`. Reproduce with `node artifacts/check-water-v5.mjs` using the installed local Playwright runtime.
- Same paused scene: V3 and V5 each reported 52 calls, 466,060 triangles, 18 geometries, 16 textures at DPR 1. These are sampled renderer counters, not GPU timings or proof of a speedup. Running frame intervals vary; the CPU wave/particle rebuild remains substantial.

## Still approximate

Mist is soft point sprites, not a volume. Close-up crest ribbons and some foam remain visibly procedural. Ocean reflections and ripples remain stylized; no refraction/lighting migration to WebGPU was attempted. This pass does not address rider pose, clothing, steering, board drive or animation defects.

## September 10: actual lip edge and stronger leading wisps

- Removed the separate roof/crown mist source. Ribbons and breaking spray now originate at the live outer lip tip (surface parameter 4/7), including after face-height changes.
- The first 30 metres ahead of the pocket emit only wind-swept ribbons, fading to zero at 30 metres. Round droplets and mist require a breaking section; they do not seed the unbroken lead-in.
- V5 now draws 720 pooled ribbons, with 480 stratified across that leading 30 metres. Relative to the first lip-only pass, maximum ribbon lift is about 3.45x, width 2.57x and opacity multiplier 2.7x. Roots remain on the edge and tips taper sharply. V3 retains 360 drawn ribbons and its earlier dimensions.
- No extra draw call, material, texture or render pass was added for the denser ribbons. Pool capacity increased to 10,080 vertices. Graphics-skill guidance kept the effect in the existing pooled geometry.
- Ten focused feather/spray/V5 tests pass. GPU-backed Chromium captures inspected: `artifacts/barrel-contact/lip-only-30m.png` and `lip-wide-30m.png`. The wisps are clearly readable in the wide view, though close-up strands remain visibly procedural rather than simulated mist.
- Sampled scene: 54 calls, 465,900 triangles, 21 geometries, 16 textures, DPR 1. Paused-view diagnostics retain recent update samples (37.4 ms mean update, 17.7 ms particles); these are CPU samples, not GPU timings or proof of sustained frame rate.

### Follow-up: renewing wisps and moist air

- Retained 720 V5 ribbon slots and their strong silhouette, replacing permanent moving ribbons with independently staggered 0.8–1.7 second lifetimes. Birth uses the actual lip at that instant; each strand inherits launch velocity, lifts/drifts, fades to zero and respawns with a new seeded variation. More than 400 slot births per second in the deterministic one-second test; no synchronized population pulse.
- Added 240 pooled, wide translucent mist veils lasting 1.6–2.8 seconds. These expand and dissipate around the same lip edge, with wind drift and ragged soft edges instead of circular bubbles. A mirrored-wave culling issue found during screenshot review was corrected with a double-sided billboard material.
- Both effects remain deterministic when scrubbing and freeze when paused. Existing V3 ribbons are unchanged. Leading emission retains its 30m taper; breaking droplets still cannot originate ahead of the pocket. Old airborne wisps can drift after birth rather than being clamped back to the moving edge.
- Graphics-skill guidance: reuse buffers and the existing soft-depth pass. One additional geometry/material/draw call, 480 mist triangles, no textures or extra render passes. Sample wave geometry once per ribbon instead of once per vertex to offset update cost.
- Verified 19 focused tests plus production build (existing bundle-size warning). Browser replay covered stepped timestamps, running offshore wind, V3/V5 switching and mirrored direction with no captured console/shader errors. Screenshots and recording: `artifacts/lip-life/`; runner: `artifacts/check-lip-life.mjs`.
- Final running sample: 49 draw calls, 466,168 triangles, 19 geometries, 16 textures, DPR 1; frame interval mean 34.7ms / p95 42.1ms, CPU update mean 37.2ms / p95 38.8ms. Counts fit desktop starting budgets; this is not a 60fps claim. CPU wave/effect updates remain the bottleneck. No renderer/post/shadow settings changed. Mist remains layered flat veils, not volumetric fluid simulation.

### Follow-up: translucent feathering and sustained steep-shoulder coverage

- Reduced V5 strand alpha cap from 0.95 to 0.34 and narrowed the ribbons slightly. The initial distance-only taper was then revised following the user's report that the shoulder still looked empty.
- V5 no longer uses the 30m cutoff. Birth points cover the rendered leading crest with higher density near the pocket. Upper-face inclination is measured from the actual wave surface: after the first 4m, a steep wall retains 20–50% source activity, fading as the wall rounds off. Default-shape checks cover 4–100m; a steeper incoming wall still emits at 200m. This is source activity, not a guarantee of identical pixel opacity or particle density at every distance.
- Wisp height decreases continuously per metre toward a 30% height floor, instead of vanishing: about 43% at 30m and 30% at 100m. Lifetimes and random variations are retained, so individual strand heights still vary.
- Increased the mist pool to 720 broad, ragged veils and added 360 small elongated spray flecks. Both share one existing billboard material/draw, soften against scene depth, and originate at the real lip. The leading face still has no round foam-bead emitters. Broad mist remains deliberately subtle against bright sky/ocean reflections.
- Following the graphics skill, all effects retain pooled buffers and existing render passes. Birth geometry/inclination is cached until a new life or wave-setting change. No new draw, texture, material or render pass in this follow-up; the existing mist geometry gains 1,680 triangles over the previous 240-veil pool. Legacy V3 remains unchanged.
- Verification: 23 targeted tests pass, including per-metre height taper, long steep-wall activity, rounded-wall suppression, real-edge spawning, settings/cache invalidation, deterministic replay, wind and resource disposal. Production build passes with the existing large-chunk warning. Full unrelated gameplay suite was not rerun for this effect-only change.
- GPU-backed Chromium review: calm timeline snapshots, wide leading-shoulder framing, offshore playback, V3/V5 switching and mirrored wave all completed without captured console/shader errors. Captures/video/result: `artifacts/lip-final-review/`. Reproduce: `LIP_OUTPUT=./lip-final-review/ LIP_REVIEW=1 node artifacts/check-lip-life.mjs`. Camera instrumentation exists only in the test browser response, not production source.
- Final running sample: 44 calls, 472,432 triangles, 19 geometries, 16 textures at DPR 1. Frame interval mean 17.0ms / p95 25.1ms; CPU update mean 25.5ms / p95 28.0ms. These separately sampled diagnostics vary with camera, other active work and browser load; they do not establish a sustained 60fps target or a controlled speedup. No rider, camera, physics or water-surface shape changes were made by this pass.

### Follow-up: clear throwing curtain, dense directional impact foam

- Added V5-only spatial optical masks using metres behind the pocket and the actual height-dependent barrel dimensions. Refraction now belongs to the throwing sheet and fades after contact; the deeper broken fold builds opaque aeration instead of retaining the old unlimited transparency mask. Normal face/ocean shading and V1–V3 comparison paths remain unchanged.
- Raised V5's optional transmission from 0.65 to 0.93, reduced roughness locally, and replaced the very dark diffuse multiplier on the refracted scene with a lighter water tint. The imported rider is visibly readable through the throwing sheet in the `curtain-on` screenshot; the same pose is hidden in `curtain-off`. This is screen-space refraction of opaque objects, not volumetric water or guaranteed visibility from every camera.
- Kept the 24,000-slot whitewater pool. More near-impact slots now carry dense billows instead of tiny spray, with a concentrated first 32m band and retained far roller coverage. Ballistic fans travel roughly 3–7m shoreward at normal face height, with smaller droplets following the same direction. Projected velocity aligns elongated foam/spray sprites correctly when the wave mirrors. A separate share coats the broken fold to avoid exposing a smooth transparent wall behind the impacts.
- Thinned wisps/mist locally over the viewing curtain, while preserving the established leading steep-shoulder emissions. Old aerosol that crosses the viewing window stays thinned until it dies instead of becoming bright again as the pocket overtakes it. New impact aerosol retains full density.
- Graphics-skill guidance kept this pass in pooled geometry and existing transmission/soft-depth passes: no extra particle slots, textures, materials, draw calls or render passes; one three-float direction attribute was added to the existing whitewater geometry. No gameplay, camera, wave-shape or surfer-motion changes.
- Verification: 37 targeted tests pass, including optical zoning across 2–12m shapes, forward foam density, deterministic scrubbing, legacy restoration, aerosol lifetime/coverage and shader assembly. Production build and `git diff --check` pass; the existing large-bundle warning remains. Full unrelated gameplay suite was not rerun.
- GPU-backed Chromium review covered wide/oblique impact views at 26.0/26.2/26.4s, real-rider transmission on/off, deeper placement, mirrored direction, the UI's 6m maximum face, V3/V5 switching and running playback. No captured browser/shader errors in the final run. Reproduce with `node artifacts/check-impact-curtain.mjs`; screenshots, recording and results are in `artifacts/impact-curtain/`. The runner's camera/scene hook exists only in the test response, not production source.
- Final sampled renderer: 49 calls, 467,848 triangles, 19 geometries, 16 textures, DPR 1. Frame interval mean 17.1ms / p95 32.8ms; separately sampled CPU update mean 28.7ms / p95 39.7ms. Not a sustained-60fps claim or a controlled speed comparison. Foam is still procedural point-sprite billows; close views expose that approximation and the smooth underlying fold.
