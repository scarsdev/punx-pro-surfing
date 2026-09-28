# r186 surfer lighting comparison

Implemented 2026-09-09. Runtime pinned to three 0.186.0; latest published
DefinitelyTyped package was 0.185.4. A narrow local declaration covers the
installed `three/addons/lights/SunLight.js` API (not a core namespace export).

## Preview

- `/lighting.html`: actual imported/remodeled surfer, orbitable, trim/carve poses,
  reversible lighting toggle. Simplified background; not a physics simulation.
- `/?surfer=imported&graphics=3&look=r186`: same look in the full wave.
- Surfer lighting comparison selector restores baseline materials and lighting.
  Both modes run r186: this is NOT an r184/r186 engine A/B.
- Existing graphics V4 animation selection was left intact.

## Changes

Selective rest-space skin roughness, conservative cloth roughness variation,
SunLight self/board shadows, reduced ambient fill. No mesh, skeleton, pose or
controller edits. Material hooks/textures are retained and restored on toggle.
Shadow rendering is skipped in the soft-particle depth prepass to avoid repeating
the cascade work. Water's deprecated normal-transform helper was updated.

## Verification

- Production build and five material/appearance tests passed.
- Full suite at the time of the check: 328 passed, 2 failed. The bottom-turn
  comparison and aerial-grab knee tests also failed in a temporary r184 copy.
  Other motion work is ongoing; these are not claimed fixed by this lighting pass.
- GPU-backed Chromium: model load, baseline/enhanced toggles, afternoon lighting,
  mirrored stance, close-up trim/carve, repeated toggles passed without shader or
  JavaScript errors. `artifacts/r186-comparison/result.json` and screenshots.
- Headless rendering stalled; headed Chromium completed. No physical PS5 controller
  test or GPU performance benchmark was performed in this graphics-only pass.
- Audit skill scan completed; changed-scope result had two existing frame-delta
  warnings. Full and changed-scope scores are not directly comparable.

The shadows/highlights are visible improvements, not a replacement for resolving
the existing model silhouette, shorts deformation and animation quality issues.
