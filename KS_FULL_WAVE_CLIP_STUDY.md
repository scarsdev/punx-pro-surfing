# KS full-wave motion study — second user recording

## Source / evidence boundary

Source: `/Users/spirit/Downloads/2nd wave - full wave cycle..mp4`. Inspected 2026-09-09. FFprobe: 38.324 s container duration, 640 × 480, 50 fps recording cadence. No motion assets extracted or third-party services used. Original video unchanged.

Reviewed sampled frames across the full recording: 1 fps overview; 4 fps for 0–5, 15–20, 21–26 and 34–38.32 s; 2 fps for 5–15 and 26–34 s; 10 fps for 1.5–3.5 and 23.8–25.8 s. This is a sampled visual analysis, not uninterrupted playback, an every-frame audit, input telemetry, or recovery of the original game's skeleton/physics. All times are approximate recording times. Camera motion and foreshortening prevent direct measurement of joint angles, board speed, or centre of mass from these sheets.

## Main finding

The useful pattern is **taller relaxed trim → low loaded turn → extension toward the face → re-compression/redirection → exit**, repeated with variations. Neither a permanently upright rider nor a permanently deep crouch matches it. The transition and coordination matter at least as much as the extreme pose.

The first supplied clip established the fast pop-up and one bottom-turn/carve. This second clip adds repeated entries/exits, a clear opposite-side low body silhouette, aerial landings, loss of contact and return to the board. It begins already standing after takeoff, so it does not provide another complete pop-up.

## Phase map

| Approximate time | Observed sequence | Value for our animation |
| --- | --- | --- |
| 0–1.2 s | Standing takeoff settles; extended arms lower | A taller trim posture is valid, but joints and arms must not stay fixed there. |
| 1.2–2.6 s | First deep bottom turn | Pelvis descends, knees flex asymmetrically, chest folds forward/across the stance; a low hand and opposing arm give a clear non-symmetric silhouette. |
| 2.6–3.0 s | Extension up the face | Torso rises and legs extend between two loaded phases; do not keep the bottom-turn crouch through the entire arc. |
| 3.0–4.8 s | High redirection, then descending exit; HUD shows Top Carve | Board orientation, body lean and shoulder orientation change together but are not identical rotations. Some extreme lean is stylized. |
| 5–9.6 s | Reload, aerial board trick and low landing; HUD shows Heel Flip | Landing/support transition is useful; independent board flip is excluded from the core realism pass. |
| 10–14.8 s | Another load/launch, grab/rotation, landing; HUD shows Indy Grab / 180 Indy Grab | Separate attached riding, airborne/grab and landing contact states. Do not apply foot locking through every aerial. |
| 15–18.8 s | Loaded bottom turn, rising extension, sustained roundhouse-style redirection and exit | Strong continuous core reference with repeated pose phases. HUD labels support naming, not exact action boundaries. |
| 18.8–21.2 s | Reload, another redirection, taller trim | Exit must blend into the next load without resetting to an unrelated default pose. |
| 21.2–23.8 s | Another bottom-to-top arc and exit | Useful repeat to distinguish consistent movement from a one-off camera silhouette. |
| 23.8–25.8 s | Descending exit into a low, differently oriented turn and renewed drive | Best additional view of chest/hip fold and unequal leg flexion. Near-side hand stays low during loading while the other arm counterbalances. |
| 26–28.8 s | Compact turn release, trim and preparation for another launch | Preserve a brief reset of loading, not a frozen idle. |
| 29–31.2 s | Method-grab rotation and compressed landing | Secondary landing/grab reference; stylized trick path is not our realism target. |
| 31.2–34.6 s | Another launch/board trick; rider separates and fails to land | Transition out of board attachment must be explicit; do not drag planted feet after lost contact. |
| 34.6–36 s | Underwater tumble / recovery transition | Different motion family from riding; not a standing rider translated underwater. |
| 36–38.324 s | Back at the surface/board, reorientation | Reacquisition is partly obscured by a transition, so exact swimming-to-mount support timing cannot be recovered here. |

## What specifically makes the body read less rigid

1. **Height changes happen through the legs and hips.** The chest also folds; translating a straight torso downward would not reproduce the silhouette. At the deepest turn the pelvis is visibly closer to the board than during trim.
2. **Front and rear legs are not matching pistons.** Their bend and direction differ through loading and release. Maintain foot contacts while allowing anatomically constrained knees and hip rotation.
3. **The torso changes orientation relative to the pelvis and board.** Do not give every spine joint the same whole-character lean. Exact lead/lag timing still requires 3D pose fitting; it is not quantitatively recovered by this pass.
4. **Arm roles differ.** One hand reaches down or into the turn, while the other opens/backswings. They relax closer to the body between manoeuvres instead of remaining a permanent balancing T-pose.
5. **There is substantial extension between compressions.** In the first dense segment, the low pose around 2.4–2.6 s rises around 2.6–2.9 s before high redirection. This is a short transition, not a slow stand-up animation.
6. **Motion is phase-dependent, not just stick-angle-dependent.** Similar board headings can occur in entry, loading or exit with different body shapes. This is an implementation inference from the visible repeated phases, not a claim about KS's internal animation system.

## Reconstruction priorities supported by both clips

- First reconstruct a connected **trim / load / drive / redirect / exit** sequence. Preferred fit segment: 0–4.8 s here. Validate it against the independent 15–18.8 s sequence, rather than overfitting one camera view.
- Add the opposite-side/changed-orientation low turn from 23.8–25.8 s as a separate pose family. Do not assume swapping the sign of a single lean angle reproduces it.
- Use the earlier clip for the fast contact exchange in the pop-up; this recording does not replace that evidence.
- Use 29–31.2 s later for landing absorption and 34–38.324 s for separation/recovery. Ignore the board flips and extravagant aerial rotation in the first realistic body-motion implementation.
- Keep foot and hand contact correction small and anatomically constrained after clip sampling. A procedurally calculated pose is not automatically wrong; competing animation owners and unobserved exaggerated angles must not erase the fitted motion.
- The user previously identified Square as push harder. No input overlay is present in this recording, so neither the timing nor duration of Square presses is inferred from spray, score text, or pose alone.
- Visible sustained travel up the face is a useful qualitative feel reference. No numerical momentum, drag, fin force or turn-response coefficient can be justified by these images alone.

## Local contact sheets

All sheets are analysis-only under `artifacts/ks-wave-2-reference/`, outside runtime `public/`. Read left-to-right, then next row. `fps` output selects representative frames; labels below are nominal sample times, not exact decoded-frame timestamps. Black final cells are padding, not black frames in the source.

| Sheet | Grid / nominal timeline |
| --- | --- |
| overview-01.jpg | 5 × 4; 0–19 s at 1 s steps |
| overview-02.jpg | 5 × 4; 20–37 s at 1 s steps, remainder padded |
| first-turn.jpg | 5 × 4; 0–4.75 s at 0.25 s steps |
| airs-landings.jpg | 5 × 4; 5–14.5 s at 0.5 s steps |
| linked-carves.jpg | 5 × 4; 15–19.75 s at 0.25 s steps |
| second-carves.jpg | 5 × 4; 21–25.75 s at 0.25 s steps |
| late-ride.jpg | 4 × 4; 26–33.5 s at 0.5 s steps |
| wipeout-recovery.jpg | 5 × 4; 34–38 s at 0.25 s steps, remainder padded |
| compress-drive-dense.jpg | 5 × 4; 1.5–3.4 s at 0.1 s steps |
| cross-rail-dense.jpg | 5 × 4; 23.8–25.7 s at 0.1 s steps |

## Status

Second-source analysis complete. No live gameplay, controls, model or animation code changed. These are reference observations and reconstruction criteria, not a completed 3D animation or a claim that the current rider's stiffness has been fixed.
