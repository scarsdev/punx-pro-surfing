# KS continuous-motion reference: recovery to face carve

## Source and inspection

User-supplied local recording: `/Users/spirit/Downloads/paddle into takeoff into bottom turn.mp4`.

Inspected 2026-09-09. FFprobe reports 640 × 480, 50 frames/second and 11.879 seconds container duration. The frame rate is the recording cadence, not proof of 50 unique game animation poses per second; adjacent repeated poses are visible. All times below are approximate **recording times**, not reconstructed game-engine timestamps. Playback speed of the original recording has not been independently established.

Inspection: whole-clip overview at 2 samples/second, recovery/paddle at 5 samples/second, takeoff at 10 samples/second, turn/carve at 5 samples/second, plus every decoded frame from 6.84–7.24 seconds. This is not a claim to have inspected every frame of the full clip or recovered its original skeleton.

User describes the sequence as swimming after falling off, paddling into an incoming swell, standing, bottom turn, then a face carve with Square to push harder. There is no controller overlay: button timing comes from the user's account, not from observable input telemetry.

## Approximate phase map

| Recording time | Visible phase | Motion to reconstruct / uncertainty |
| --- | --- | --- |
| 0–1.6 s | Underwater recovery/ascent | Swimming body movement is distinct from prone paddling. Board reacquisition is not clearly exposed. |
| 1.6–3.5 s | Surface recovery and orientation | Water occludes lower body and contact. Do not invent a precise remount/contact sequence from this angle. |
| 3.5–4.6 s | Raised torso on board / orientation | Torso sits relatively high before settling prone; not yet a standing ride stance. |
| 4.6–6.8 s | Prone paddle and swell pickup | Chest stays lifted, body long over deck, arm stroke/recovery and flexed lower legs. Board pitch changes as the swell arrives. |
| 6.84–7.24 s | Fast pop-up | Prone support, chest press, feet draw beneath pelvis, low foot-supported stance, then arms open as torso rises. Critical contact details remain partly occluded. |
| 7.24–8.6 s | Takeoff and settling | Brief taller but unlocked riding stance; arms settle rather than remaining fully outstretched. Camera changes make screen-space heading unsuitable as direct board yaw. |
| 8.6–9.4 s | Initial loading / adjustment | Knees bend, pelvis lowers, chest hinges forward; a partial release follows. Do not flatten this into one monotonic crouch. |
| 9.4–10.2 s | Deep bottom-turn loading | Low pelvis, asymmetric bent legs, chest forward/across the deck, one arm reaching low and the other counterbalancing. Body and board bank must be evaluated separately. |
| 10.2–10.8 s | Drive up the face / extension | Legs and torso extend out of the compressed turn while maintaining balance; direction and arm roles change through the transition. |
| 10.8–11.6 s | Face carve / redirection | Renewed compression, shoulder/hip rotation and asymmetric arms. The full pose is not merely the prior crouch rotated as a rigid block. |
| 11.6–11.879 s | Exit begins | Surfer comes back over the board; the recording ends before a complete settled exit can be established. Do not loop directly to underwater recovery. |

## Native-frame pop-up notes

The contact sheet starts at 6.84 s and advances approximately 0.02 s per tile, left to right, five tiles per row. At roughly 6.94–7.00 s the chest/support changes and legs draw beneath the body. Around 7.00–7.12 s the body is low over the newly placed feet. By roughly 7.18–7.22 s the torso has risen and the arms have opened. A working window is about 0.3–0.4 s; this is not a claim that every hand/foot contact frame is visible or that the timing is universally correct for surfing.

Our existing `POPUP_DURATION` is 2.4 s, with a standing-stage marker at 1.85 s. This is a major **reference timing mismatch**, not a reason to blindly speed up the existing clip: its foot trajectories, support exchange and shoulder mechanics also need fitting to the recording. Time scaling alone is not a reconstructed animation.

## Body-motion reconstruction contract

1. Begin with a side-by-side lab reconstruction of the visible pop-up and bottom-turn segment. Keep the existing live rider unchanged until the new motion passes inspection.
2. Author original board-relative pelvis, hip, spine, head and limb key poses from visible landmarks. Distinguish estimates for hidden joints from observed landmarks; camera yaw/pitch and board bank are separate transforms.
3. Use contact-constrained limb solving to preserve feet on the deck once planted, and hands during support. Do not stretch bones to hit an inferred pose.
4. Bake the accepted reconstruction to a skeletal clip. During playback one animation owner must drive the bones; the existing procedural riding layer must not overwrite it. Rest-pose resetting itself is not inherently a bug—it is normal when solving poses—but competing animation writers would erase clip motion.
5. Blend measured/observed phases by input and manoeuvre progress for gameplay, rather than imposing a fixed 11.879-second movie on the controls. Interruption/reversal must remain responsive.
6. Square means a more committed load/drive body action per the user. It is separate from R1 boost and cannot be reduced to larger arm angles. Current `surf-gamepad.ts` already maps standard button 2 (Square) to `power`, button 5 (R1) to `boost`.
7. Inspect normal-speed motion, quarter-speed motion and native key poses from side/front/rear views. Reject foot drift, elbow/knee flips, a vertical chest during loaded turns, disconnected shoulder/hip timing, or a reset snap. Numerical constraints alone do not establish natural animation.

## Local reference sheets

These analysis images are outside `public/` and are not shipped as game assets. The original recording is unchanged.

- `artifacts/ks-takeoff-reference/overview.jpg`: 4 columns × 6 rows; nominal 0, 0.5, … 11.5 s.
- `artifacts/ks-takeoff-reference/recovery-paddle.jpg`: 4 × 6; nominal 1.2, 1.4, … 5.8 s.
- `artifacts/ks-takeoff-reference/takeoff.jpg`: 5 × 3; nominal 6.2, 6.3, … 7.6 s.
- `artifacts/ks-takeoff-reference/popup-native-frames.jpg`: 5 × 4; native frames starting at 6.84 s.
- `artifacts/ks-takeoff-reference/turn-carve.jpg`: 4 × 4; nominal 8.6, 8.8, … 11.6 s.

The FFmpeg `fps` filter selects representative frames for sampled sheets, so nominal sample labels are not frame-exact source timestamps. The native-frame sheet does not use that filter. The available FFmpeg build has no `drawtext` filter, so these sheets have no burned-in labels; their ordering is documented here instead.

## Status

Source intake and motion/timing analysis complete. No motion capture, original KS skeletal data, reconstructed 3D clip or new live animation was produced by this inspection. Swimming/remount contact and final carve recovery remain partially hidden or incomplete. The next implementation slice is the contact-aware pop-up and bottom-turn reconstruction, not another global stiffness multiplier.
