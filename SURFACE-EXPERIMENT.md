# Flowing froth experiment

Baseline: `main`, commit `d11e0eb` (source checkpoint before this experiment).
Experimental branch: `experiment/flowing-froth`.

The Water art direction selector switches between the new treatment and the
original shader response without changing time, geometry, wind or particle count.

This borrows visual ideas from the Louis Vuitton wave-set video reviewed in the
conversation: quieter blue masses, sparse flowing glints and broken attached
froth. It is not a reproduction of their implementation or a new wave solver.

The flow coordinates are attached to the folded mesh, and mirror with it.
Froth uses the existing aeration mask plus a narrow leading-lip treatment gated
by peel position and breaking activation; untouched water gets highlights, not
new foam. The treatment fades into the original at the sheet boundaries.
No new render passes, textures or particle emitters are added. There is extra
fragment-shader arithmetic and one static vertex attribute, not a measured speedup.

Browser A/B checked at the same paused along-barrel viewpoint. No shader errors.
Existing geometric lip seams and reflective banding remain; this is a first
surface-style trial, not final visual acceptance. 50 tests and production build
pass (existing bundle-size warning remains).

To return to the full baseline after committing or saving future edits:
`git switch main` from this wave-lab directory. Do not discard unsaved work.
Existing research artifacts remain local and untracked on both branches.

## LV close-up direction

The supplied lip close-up guides a pale cap and irregular froth fingers trailing
onto the sheet, distinct from airborne spray. The full wave image guides deeper
blue quiet areas and fine streaming highlights, with reduced cloud-reflection
banding. These additions remain behind the experimental surface selector.

This pass adds one shared vec2 uniform and fragment arithmetic; no extra geometry,
particles, textures or render passes. Geometry and the baseline branch are unchanged.
At this checkpoint the material was still opaque; the next pass below adds transmission.
Validation: 50 tests pass, production build passes with the existing size warning;
live material compiled without console errors. Full reference parity is not claimed.

## Dispersed mist and transmission pass

The experimental style now entrains a minority of pooled billows into expanding,
lower-opacity mist with a soft radial falloff. Dense impact foam is retained.
No particles are added. Original comparison restores the old particle treatment.

Translucent lip enables Three.js volume refraction on the folded roof/lip, masked
by breaking state, foam coverage and view angle. The ocean has its own opaque
material so it remains available in the refraction buffer. Lip thickness controls
optical thickness. Original comparison disables transmission.

Move scale figure inside barrel is an optional reference pose near the mouth,
not a surfer simulation. Across lip camera plus an upward orbit allows checking
the roof: at 24 s, the blue-tinted figure/board silhouette is visible with
transmission on and hidden with it off at the identical viewpoint. Fresh browser
check has no shader errors after resolving a GLSL variable-name collision.

Limitations: screen-space refraction includes opaque objects, not transparent
spray or full multi-layer self-refraction through the same wave. It is not a fluid
optics solver. Dense foam can still hide the figure. Further art refinement remains.

Measured paused test: 12 calls, 868,320 triangles, 12 geometries, 5 textures,
DPR 1.5 with soft depth + transmission. This exceeds the skill's 750k desktop
starting budget; accepted for the switchable experiment, not a performance claim.
CPU geometry update remains the main measured cost (~78 ms); GPU time unmeasured.
51 tests pass, including deterministic mist expansion/opacity and retained dense
foam; production build passes with the existing bundle-size warning.

## Continuous face-to-roof arc

The experimental branch now also changes geometry: a quintic upper-face segment
matches the roof's first and second derivatives as the lip forms. The roof begins
with an upward tangent instead of a horizontal shelf. Lower-face slope controls,
lip endpoints, landing timing and the seven segment parameter anchors remain.
The Original selector compares materials only; main retains the original geometry.
52 tests pass, including slope/bend continuity over height, steepness and projection
extremes. Along-barrel browser inspection confirms a rounder continuation; no new
geometry, draw calls or rendering passes are added by this shape change.
