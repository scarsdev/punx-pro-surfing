# KS normal / Square / Circle motion comparison

## Source and evidence

- User recording: `/Users/spirit/Library/Application Support/PCSX2/videos/Kelly Slater's Pro Surfer_SLES-51201_20260909130004.mp4`.
- Container duration 43.158 seconds; 640 x 480; recording cadence 50 fps. This does not prove 50 distinct animation poses per second or original gameplay speed.
- User-declared sequence: takeoff, three turns without power, three with Square, three with Circle. User separately confirmed Square initiates power face carves.
- Reviewed sampled frames across the entire recording, quarter-second samples across the riding groups, and tenth-second samples through selected transitions. Not a continuous-playback or complete frame-by-frame skeleton reconstruction.
- No controller overlay: mode labels come from the user. Window boundaries below are approximate visual groupings, not measured press/release frames. Nine user-labelled turns need not equal nine HUD score events.
- Camera motion, wave position, board bank and another surfer complicate comparison. Do not turn screen-space angles into exact joint angles, speed, turn radius or input latency.

## Approximate timeline

| Recording time | Visible phase / working grouping |
| --- | --- |
| 0-9 s | Menus and restart; exclude from animation reference. |
| 9-14.4 s | Waiting/paddling and swell pickup. |
| 14.4-15 s | Fast prone-to-standing transition, then settling. |
| 15-23 s | No-power group: repeated bottom loading, climb and face redirection. |
| 23-31 s | Square group: three clearly repeated roundhouse-carve sequences. |
| 31-39.5 s | Circle group, including transition into it, rail-reaching turns and exit. |
| About 40 s onward | Paused menu; exclude. |

The first Circle-window redirection around 31.3-32 s still carries the previous roundhouse label; unmistakable grab-labelled movement appears around 34 s and again around 37.5 s. Do not infer the first Circle press from the delayed score text.

## What actually differs

### Normal steering is already fully articulated

The 16.75-18.25 s dense sequence moves from a taller climbing stance to a strongly banked face turn, with asymmetric knees, hips displaced into the turn and one arm hanging low while the other arcs above it. The torso then folds into the descending stance and rises during release. The lower turns around 16.25, 18.75 and 20.75 s already have substantial compression without Square.

Therefore normal steering cannot be an upright idle pose with a small whole-body tilt. Deep leg articulation and torso inclination belong in the baseline riding motion, not exclusively in a power modifier.

### Square changes the gesture, not merely its amplitude

The 23.5-25 s sequence shows a conspicuous open-chest / raised-arm sweep through face redirection, followed by the arms coming down and the chest folding over the legs on descent. Related sequences recur around 26-27 s and 28.5-30 s. Normal and power turns share loading and release mechanics, but their upper-body paths are visibly different.

Do not claim all Square frames are lower than all normal frames: normal turns are already deep, and portions of the power gesture open and extend. Nor does this clip establish a numeric speed or turning-force multiplier.

Implementation interpretation: Square initiates a distinct powered-carve phase progression using the current steering direction and available wave contact. Keep R1 boost separate. Blend into/out of the current stance rather than snapping to a generic starting pose.

### Circle needs a contact-oriented motion family

Around 34-34.75 s and 37.2-38.2 s, the chest folds toward the board and a hand reaches to / stays close to the rail during the compact rotation. The other arm provides an asymmetric counterbalance. The exit around 38.3-39.5 s unfolds back into riding rather than retaining the compressed grab shape.

The low-resolution views do not establish exact finger contact or the full hidden hand path. For our rig, author explicit reach, rail-contact, release and recovery phases. During intended contact the hand target should follow a board-local rail point, not drift with a shoulder-relative idle gesture. Preserve foot contact and natural elbow direction.

### Shared rhythm

All groups alternate compression and extension. The head, shoulders and hips do not read as one rigid upright block fixed to the board. Reconstruct pelvis height/offset, spine inclination/twist, asymmetric knees and both hand paths together. Increasing a single lean or flexibility multiplier will not reproduce these differences.

## Contact sheets

All sheets are in `artifacts/ks-controls-reference/`, outside runtime assets. Read left-to-right, then top-to-bottom. Times are nominal sampling positions, not exact decoded frame timestamps. Black trailing tiles are padding.

| Sheet | Grid and nominal samples |
| --- | --- |
| overview-01/02/03.jpg | 5 x 4; 1-second steps starting at 0, 20 and 40 s respectively. |
| normal-01/02.jpg | 4 x 4; 0.25-second steps starting at 15 and 19 s. |
| power-01/02.jpg | 4 x 4; 0.25-second steps starting at 23 and 27 s. |
| grab-01/02/03.jpg | 4 x 4; 0.25-second steps starting at 31, 35 and 39 s; last sheet mostly padding. |
| takeoff-dense.jpg | 4 x 4; 0.1-second steps starting at 13.75 s. |
| normal-dense.jpg | 4 x 4; 0.1-second steps starting at 16.75 s. |
| power-dense.jpg | 4 x 4; 0.1-second steps starting at 23.5 s. |
| grab-dense.jpg | 4 x 4; 0.1-second steps starting at 37 s. |

## Next bounded animation pass

Create isolated normal, powered and rail-grab turn previews on our existing rig. Fit the visible silhouettes and phase timing independently, with shared entry/exit stances and board-local contact constraints. Compare normal-dense, power-dense and grab-dense before live integration; validate additional repetitions to avoid fitting a single attractive pose. These are reference-informed authored animations, not recovered mocap or extracted KS assets.

This pass produced analysis and contact sheets only. No live animation, physics, controller mapping or graphics changed; no reconstructed animation is claimed complete.
