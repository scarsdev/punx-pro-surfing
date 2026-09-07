# Flowing froth experiment

Baseline: `main`, commit `d11e0eb` (source checkpoint before this experiment).
Experimental branch: `experiment/flowing-froth`.

The Water art direction selector switches between the new treatment and the
original shader response without changing time, geometry, wind or particle count.

This borrows visual ideas from the Louis Vuitton wave-set video reviewed in the
conversation: quieter blue masses, sparse flowing glints and broken attached
froth. It is not a reproduction of their implementation or a new wave solver.

The flow coordinates are attached to the folded mesh, and mirror with it.
Froth is restricted to the existing aeration mask; untouched water gets highlights,
not new foam. The treatment fades into the original at the sheet boundaries.
No new render passes, textures or particle emitters are added. There is extra
fragment-shader arithmetic and one static vertex attribute, not a measured speedup.

Browser A/B checked at the same paused along-barrel viewpoint. No shader errors.
Existing geometric lip seams and reflective banding remain; this is a first
surface-style trial, not final visual acceptance. 50 tests and production build
pass (existing bundle-size warning remains).

To return to the full baseline after committing or saving future edits:
`git switch main` from this wave-lab directory. Do not discard unsaved work.
Existing research artifacts remain local and untracked on both branches.
