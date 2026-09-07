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
The material is still opaque: true visibility through the sheet and a more dispersed
mist-volume treatment remain follow-up work. Do not mistake highlights for transmission.
Validation: 50 tests pass, production build passes with the existing size warning;
live material compiled without console errors. Full reference parity is not claimed.
