# KS gameplay: movement, timing and flow

Study date: 2026-09-08. Analysis only; no gameplay or animation code changed.

## Source and evidence limits

Primary source: the user's [KSpro.mp4](/Users/spirit/Downloads/KSpro.mp4), duration **165.967 seconds**, 640 × 480, nominal 50 fps, with an audio stream. Timestamps below refer to this local recording, not the earlier YouTube reference.

The review uses full-frame overview samples and dense timestamped sequences: ordinary turns at 2 fps, selected turn/landing details at 5 fps, and an independent aerial/grab review at 4–8 fps. These are frame-sequence observations, not recovered animation curves or controller telemetry. Phase boundaries are approximate (typically within one sampling interval). Perspective, camera yaw, spray, shadows and HUD overlap limit anatomical measurement. No exact joint angles, foot forces, real-world speeds or internal KS algorithms are claimed.

Audio playback was unavailable in this review. The user has deferred audio samples; breeze, board hiss, lip impact and barrel power remain **user-specified sound goals**, not sounds verified here. The original recording remains untouched and local. No KS models, animation data or game audio were extracted for use in our game.

## The most important correction

The target is **high travel speed with time to draw out a loaded bottom-turn arc**. It is not simply maximum turn rate, an instant pivot, or slowing the game to make a pose readable. The rider should hold pressure while moving through the arc, orient toward the next section, then extend and carry the line up the face. The duration of the bottom turn must be evaluated separately from the subsequent climb, carve or air.

Our next validation unit should be one complete, controllable **drop → loaded bottom arc → drive up the face → carve → recovery**. The recording shows why isolated maximum-lean screenshots are not sufficient.

## 1. Drawn-out bottom turn: 2:26.4–2:29.4

Source: [dense full-frame sequence](artifacts/ks-gameplay-study-2026-09-08/drawn-bottom-01.jpg), sampled every 0.2 seconds.

| Recording time | Visible movement | What to reproduce |
| --- | --- | --- |
| 2:26.4 | Relatively extended trim after the preceding maneuver. | A genuinely different unloaded state. |
| 2:26.6–2:26.8 | Torso drops forward/inward and the board begins its lower-face arc. | Deliberate entry into loading, not a new static crouch pasted onto trim. |
| 2:26.8–2:27.4 | Low, committed posture persists as the wake sweeps around a broad curve. | A **held loaded phase** with continued travel and progressive heading change. |
| 2:27.6–2:27.8 | Body opens and the board climbs toward the next section. | Release and extension out of the loaded arc. |
| 2:28.0–2:28.6 | Strong upper-face redirection, substantial bank, independently opened arms. | A new maneuver phase, not prolonged bottom-turn loading. |
| 2:28.8–2:29.4 | Nose returns down the face and the torso reorganizes for descent. | Carry into the next line rather than reset to a neutral pose. |

**Timing interpretation:** about **1.0 second** from visible loading onset at 2:26.6 to release around 2:27.6; the especially low portion persists for roughly **0.6 second** within that. These are observations of this particular turn, not a mandatory fixed duration for every turn. The climb and upper-face redirection happen afterward and must not be included in the held-bottom-turn duration.

The change in head/chest orientation is readable at the body-silhouette level; eye direction and an exact head-before-board lead time are not measurable from these frames. The user's requirement to look toward the intended face carve or launch point should therefore become an explicit look-target behavior, not a falsely precise measurement from pixels.

## 2. Faster linked bottom turn and face carve: 0:12.5–0:15.5

Source: [5 fps detail](artifacts/ks-gameplay-study-2026-09-08/carve-detail-01.jpg) and [six keyframes](artifacts/ks-gameplay-study-2026-09-08/turn-keyframes-01.jpg).

- **0:12.9–0:13.3:** pronounced compression and lateral commitment into the lower arc; a low hand accompanies the bank and spreading wake.
- **0:13.5–0:13.7:** hips/chest rise as the board projects up the face. The body does not stay in its deepest crouch throughout the climb.
- **0:13.9–0:14.5:** the bank and body silhouette change dramatically during the upper-face carve. One arm opens high while the other reaches across/out; the torso, hips and board are coordinated but not rigidly parallel.
- **0:14.7–0:15.5:** the board redirects downhill; arms and trunk recover into the new line without a visible pause at the top.

The **whole linked passage** is roughly 2.6 seconds from 0:12.9 to 0:15.5. That is NOT the duration of its bottom turn. It provides a faster comparison against the more sustained lower arc above. Additional repeated chains at **0:22–0:30** confirm substantial variation between trim, loaded turn, rise, redirection and descent. [Turn sequence 3](artifacts/ks-gameplay-study-2026-09-08/turns-03.jpg).

### Body, arms and board

The useful reference is coordinated *change*: asymmetric leg flexion, hip translation toward the engaged side, a changing chest orientation, and arms that exchange support/counterbalance roles through the maneuver. The arms are neither permanently parallel nor permanently opposed. A blanket forearm alignment rule would lose these phase-specific differences. [0:13.1, 0:13.9, 0:14.3 and 0:15.1 keyframes](artifacts/ks-gameplay-study-2026-09-08/turn-keyframes-01.jpg).

KS exaggerates some positions. The very large upper-face lean in this recording is a game reference, not proof that every pose is biomechanically correct. Reproduce the readable load/drive/release relationship first, keeping anatomical limits in our independently authored rig.

### Grounded grab turn: 1:44.375–1:45.875

The independent grab review identified a particularly useful comparison: at **1:44.875–1:45.250**, the hand visibly meets the rail, the torso folds/displaces toward it, the legs flex asymmetrically and the free arm extends away. The board remains on a curving, water-connected line. This is a coordinated whole-body grab, not a reaching arm attached to a tall torso. The contact-like pose spans at least 0.375 seconds between those sampled endpoints; exact finger wrapping and engine contact state cannot be resolved. [Native-size grab detail](artifacts/ks-gameplay-study-2026-09-08/air-reference-roundhouse-detail-01.jpg).

By **1:45.625**, the hand is off and the rider is recovering. The HUD still says “GRAB ROUNDHOUSE” afterward, so a single labeled frame cannot prove a held grab. This matters for comparing our screenshot: inspect actual hand/rail contact through entry, hold and release, not just the action name. [Independent aerial/grab notes](artifacts/ks-gameplay-study-2026-09-08/aerial-notes.md).

## 3. A clear grabbed air and landing: 2:31.0–2:34.0

Source: [5 fps full sequence](artifacts/ks-gameplay-study-2026-09-08/contact-air-01.jpg).

- **2:31.0–2:31.4:** compressed approach and upward board projection.
- **2:31.6:** board is visibly clear of the lip, legs more extended than in the following tuck.
- **2:31.8–2:32.6:** compact airborne silhouette; knees bring the deck closer to the body and one hand reaches the rail region, while the other arm counterbalances. Exact finger contact cannot be resolved at this resolution.
- **2:32.8–2:33.4:** hand releases, arms open and the board pitches down toward re-entry. This is a distinct preparation phase.
- **2:33.6–2:33.8:** after apparent contact, knees/trunk compress; the landing is not the same pose as the in-air grab.
- **2:34.0:** body starts recovering into the next riding line.

The visible flight spans roughly 2:31.6 to 2:33.4, with apparent recontact by 2:33.6. This is a stylized KS airtime example, not a physical gravity calibration. The robust target is the ordered sequence **launch extension → tuck/grab → release/alignment → impact compression → recovery**.

The independent 8 fps check found the same ordering in the Indy examples: **1:50.625–1:50.750** release before contact around **1:51.000–1:51.250**, and **1:54.750–1:54.875** release before contact around **1:55.125–1:55.375**. In the second example, a low landing posture persists before visible rising recovery by **1:55.875–1:56.000**. The parent inspected the latter landing sheet as an independent integration check. [Repeated landing](artifacts/ks-gameplay-study-2026-09-08/air-reference-indy2-02.jpg), [full specialist notes](artifacts/ks-gameplay-study-2026-09-08/aerial-notes.md).

Judo leg kicks and the independent heel-flip/inverted-grab sequence around **1:21–1:23** are deliberate arcade tricks. They are not reference poses for ordinary grounded surfing. Their mechanics should remain a separate design choice. [Trick sequence](artifacts/ks-gameplay-study-2026-09-08/air-reference-flip-01.jpg).

## 4. Barrel posture without copying KS barrel controls

At **0:36.5–0:37.5**, the silhouette progressively compacts approaching the pitching section. At **0:39.0–0:40.0**, it opens after emerging. The camera is occluded by water around 0:38–0:38.5; these frames do not justify detailed claims about inside-barrel posture. [Barrel approach/exit](artifacts/ks-gameplay-study-2026-09-08/barrel-01.jpg).

Borrow the anticipation and clearance-driven body response. Retain the user's decision to design a new accessible barrel-control system, not copy KS's finicky control scheme.

## 5. Why the current rider still reads incorrectly

Primary visual evidence: the user's [current turn screenshot](artifacts/ks-gameplay-study-2026-09-08/current-rider.png) and [current grab screenshot](artifacts/ks-gameplay-study-2026-09-08/current-grab.png). The first reads as sitting back with conspicuous open palms; the second is upright and no hand is on the rail. These screenshots do not reveal exact controller values or the complete motion sequence.

The code review confirms structural gaps rather than simply too-small angle limits:

1. **Compression already exists, but an authored time sequence does not.** The imported pose accepts current lean/compression/rear load/power/grab/yaw/balance only. No maneuver phase, elapsed phase time, speed or impact event enters it. With unchanged inputs, its pose cannot continue a deliberate load/drive/recovery sequence. Head/chest reactions are derived from current turn values rather than a target on the next section. [Pose inputs](src/humanoid-ride.ts:5), [pose generation](src/humanoid-ride.ts:66), [caller](src/surfer-lab.ts:40).
2. **The grab is a reach gesture, not rail contact.** The target is a fixed formula, not a point on the hull. Overlong reach is clamped, with no torso correction to bring the shoulder within reach. Fingers are not posed around the rail and the contact is not latched. This can produce a valid, non-stretched arm while still failing to grab anything. [Grab/arm solve](src/humanoid-ride.ts:111), [board surface](src/surf-board.ts:5).
3. **The body and board are coupled, but incompletely.** Planted feet, scalar pressure and board bank already exist; it would be incorrect to say there is no coupling. The missing animation layer is a coordinated body trajectory through the maneuver, with independent torso/gaze timing and contact-aware grab solving. [Body/board placement](src/surfer-lab.ts:78), [pressure and bank](src/surf-dynamics.ts:58).
4. **Gameplay has no actual air/landing state yet.** It remains constrained to the face with lip/flats recovery. A posed air in the animation lab is not a playable takeoff or landing; the current model needs genuine launch/flight/recontact events before it can behave like the recording. [Dynamic state](src/surf-dynamics.ts:7), [edge recovery](src/surf-dynamics.ts:108).
5. **The update/camera path can mask flow.** Physics runs fixed steps; board placement and follow translation sit inside the roughly 30 Hz geometry update, while the body updates every render. The follow camera translates by rider delta without a dedicated course/velocity look-ahead. This is a source-level timing mismatch, not a measured stutter diagnosis. [Frame loop](src/main.ts:406), [follow camera](src/main.ts:280).

Independent supporting detail: [source gap notes](artifacts/ks-gameplay-study-2026-09-08/code-gap-notes.md). The parent review checked the cited grab, compression, bank, face-recovery and rendering paths against current source. No build or tests were needed/run for this report-only change; earlier test results are not evidence of visual KS parity.

## 6. Speed and flow: acceptance rather than guessed multipliers

The continuous curved wake and successive face traversals at **0:22–0:30** and **2:26.4–2:31.6** provide evidence of sustained travel through linked maneuvers. The camera rotates and follows strongly, so screen distance alone cannot recover m/s. KS's numeric HUD labels in this recording are not being treated as a verified speedometer.

Our dynamic start speed is currently **8.5 m/s in the face-relative tangent frame**, displayed as 30.6 km/h, not a measured world velocity. That number cannot by itself establish that our surfing feels as fast as KS. [Initial state](src/surf-dynamics.ts:13), [readout](src/main.ts:290).

Before choosing a speed multiplier, compare normal-speed clips with matched wave scale and framing. Measure loaded-arc duration separately from climb time, normalized face height reached, speed at entry/exit, sustained bank, heading-versus-travel direction, and recovery delay. The user specifically wants **time to hold a long bottom turn while retaining speed**, not just a faster complete action.

## Recommended next bounded implementation

**Build one reference-matched bottom-turn-to-carve sequence on the imported rig first.** Use the 2:26.4–2:29.4 example for the held load and 0:12.5–0:15.5 for the quicker release/carve contrast.

1. Add explicit load / hold / drive / redirect / recover phases. The hold duration remains player-controlled and responsive to the available line; it must not automatically become a tight snap after a fixed timer. Square can request tighter radius without turning every bottom turn into a snap.
2. Give the head and shoulders a bounded look target toward the planned face/lip exit. Separate chest, pelvis, arm and knee timing. Preserve leg lengths, planted-foot contact and joint limits.
3. Author and verify a low grab-turn variant with actual palm-to-selected-rail contact. Solve the whole upper body into reach; latch contact during the hold and release smoothly. Do not hide a large hand gap behind reach clamping.
4. Render board, body and follow camera from one coherent motion sample. Keep a fixed diagnostic angle alongside the chase view so camera motion cannot conceal a wrong pose or contact.

Acceptance: at normal playback, the rider visibly loads, **stays loaded while drawing an arc**, looks toward the next section, extends to drive up the face and recovers without stopping. Compare both rails and short/long holds. A grab must visibly touch and follow the rail. Keep source-backed numeric contact tests, but require side-by-side video approval as a separate gate.

Then connect the independently authored air/landing sequence to real gameplay contact transitions. Sound is deferred until the user supplies samples. No wave geometry changes or unrelated art work are part of this proposed slice.
