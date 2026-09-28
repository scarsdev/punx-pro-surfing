# Pop-up reference pass — 2026-09-08

Reference: https://www.youtube.com/watch?v=fPKM9J1TNxU&t=136s

Inspected paused gameplay at 2:17, 2:18, 2:19, 2:20, 2:21 and 2:22, then five-frame increments through the visible stand-up around 2:20. The distant moving camera limits joint-angle precision; these are visual observations, not extracted game animation data.

Observed: prone paddling precedes a short palm-supported push. The feet arrive in a low stance before the arms come away from the deck, followed by a crouched riding recovery. No long hovering kneel-to-stand phase.

Animation-lab implementation: 4.60–4.82 press; 4.82–5.04 foot transfer; 5.04–5.28 hand release and low stance; subsequent recovery. These timings are authored approximations, not a measured exact match.

Recursive checks:

1. Replaced whole-skeleton position blending with a rotating torso frame and separately timed support contacts.
2. Visual review exposed knee/deck penetration during transfer. Revised knee bend direction and the foot path.
3. Dense 1 ms sampling exposed a near-collinear knee pole. Added a deck-clearance bend bias and a curved foot path; checked visual phases again.

110 tests pass and production build passes (existing large-chunk warning). New regression checks cover feet planted before palm release, no subsequent foot sliding, fixed limb reach, knee clearance and frame-to-frame continuity.

Not KS parity: the skin still pinches at deep hip/shoulder flexion, and the transfer silhouette remains too splayed. Passing contact and continuity checks does not establish anatomical or visual equivalence. Riding physics were not changed.
