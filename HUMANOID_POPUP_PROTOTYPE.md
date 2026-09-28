# Imported humanoid pop-up study

Date: 2026-09-08. Branch: `experiment/flowing-froth`.

Open `/animation.html?study=popup`. A is the untouched procedural rider; B is the imported humanoid with an independently authored pop-up. The pop-up remains an animation-only study. The same imported rig now also has an independent live riding layer in the wave lab, described below; neither is a claim of KS animation parity.

## What is implemented

- A real hierarchical humanoid with authored skin weights, connected shoulders/hips, hands and fingers.
- A 2.4-second clip baked at 120 Hz to ordinary Three.js local quaternion tracks plus one pelvis-position track. No limb translations or scale-track stretching.
- Simultaneous foot travel, front-foot draw and pivot, rear-foot placement near the tail, palm support followed by release, and a lower finishing stance with gaze toward the board nose.
- Board-relative hand/ankle targets, analytic two-bone hinges with explicit bend directions and bounded extension/flexion.
- Side-by-side phase comparison, quarter/half speed, scrubbing, six stage buttons, four camera angles, skeleton overlay and moving-board contact check. Play can restart from the end without reversing the pop-up.
- The prototype model loads only when comparison is enabled. The wave, gameplay physics and existing four procedural sequences were not modified by this work.

The two previews share a timeline but the old pop-up is phase-mapped, not a frame-accurate matching capture. The new clip begins with hands ready for the press; it does not yet include an imported-rig paddle cycle, turns or airs.

## Asset provenance and intake

Model: **Quaternius Universal Base Characters, Standard**, `Superhero_Male_FullBody`.

- Official pack: https://quaternius.com/packs/universalbasecharacters.html
- Official download: https://quaternius.itch.io/universal-base-characters
- Included licence: `public/assets/surfer-prototype/License_Standard.txt`, CC0 1.0 Universal.
- No KS or Avatar.lab model, animation or code was copied. Avatar.lab informed the hierarchical-rig/clip workflow. No paid generation service was used.
- 65 bones, 14,318 triangles across the skinned model, 66 authored tracks. Normalized standing rest height: 1.78 metres. Existing board remains 6 ft 2 in.
- Asset data totals approximately 15.5 MB. Body/hair textures are 2048 square; eye textures 256 square. These are original textures, not a mobile-optimized delivery set.
- Two exported texture URIs were corrected to the filenames supplied in the archive: `T_Eye_Normal_png.png` and `T_Hair_1_Normal_png.png` lost the extra `_png` suffix. No other source mesh/skin modification.
- The muscular superhero body is placeholder art. A surfing-specific physique, shorts and material polish remain future work.

## Verification

- `npm run build`: passed; existing shared Three.js chunk warning above 500 kB remains.
- `node --import tsx --test src/animation-sequences.test.ts src/humanoid-popup.test.ts src/surf-skin.test.ts src/surf-board.test.ts`: **20/20 passed**.
- New imported-rig tests validate hierarchy, fixed local bone offsets, finite unit quaternions, repeatable seeking, synchronized foot travel, planted targets and moving-parent transforms.
- At 289 baked samples: supporting wrist-target residual below 0.001 mm; planted ankle-target residual below 0.001 mm. These are skeletal target errors, **not** proof of mesh-level sole/palm collision or biomechanical accuracy. Maximum reach clamp across all moving limbs is approximately 2.47 mm.
- Browser inspected: press/draw/pivot/release/stance from side, nose and three-quarter views; quarter-speed unpaused playback; board-bank and skeleton overlays; switching back to the procedural rider. No browser errors observed. One multiple-Three-instances warning appeared during hot reload; `npm ls three` reports one installed version, 0.184.0.
- Full `npm test`: **123/124 passed**. The existing `src/surf-motion.test.ts` test "comparison inputs complete a drawn out bottom turn and face carve" fails its `low < .18 && low > .14` assertion. Its imports are the existing wave/motion/contact systems, not the imported rig. Those physics files were not changed in this pass.
- `git diff --check`: passed for tracked changes.

## Next acceptance work

Keep the imported rig as the animation prototype foundation. Refine tuck/torso timing and hand release against the KS reference before promoting it to the game. Validate actual sole/palm clearance and body self-intersections, not just bone targets. Then author turning, compression/air/landing and paddling clips on this same skeleton, with contact correction layered over clip blending.

## Live on-wave body layer — 2026-09-08

Open `/?surfer=imported`, then **Start / restart ride**. The imported model is selectable alongside the procedural baseline. The initial fixed standing sample has been replaced by `humanoid-ride.ts`:

- Live rail lean, compression, rear-foot load, power and turn rate drive independent pelvis, spine, head, clavicle, knee and arm poses. Existing keyboard and DualShock mappings remain unchanged.
- Board-local two-bone leg solves keep both ankles and foot rotations planted. Only pelvis position and bone rotations change; bone offsets/scales are preserved.
- Partial gravity-referenced body balance prevents the entire torso inheriting a steep board roll. This is an animation balance approximation, not a new force or balance simulation.
- The body updates at render cadence, independently of the slower wave-mesh rebuild. Unchanged poses are skipped.
- Body pose inspection exposes lean, compression and rear-load sliders on a paused, fixed board. Existing bottom-turn/carve inspection buttons use actual riding states.
- The current rail-grab input produces a bounded reach gesture; actual hand-to-rail attachment is not implemented. Unreachable hand targets are clamped rather than stretching the arm. Paddling, pop-up transitions during gameplay, airs and landings remain unconnected.
- Wave shape, board geometry, force integration and ride trajectory were not changed in this body pass. The imported follow camera is closer for inspection.

### KS comparison gate

A dedicated reference agent reviewed fresh paused samples in the supplied gameplay: [2:42](https://www.youtube.com/watch?v=fPKM9J1TNxU&t=162s), [9:14](https://www.youtube.com/watch?v=fPKM9J1TNxU&t=554s), and [9:34](https://www.youtube.com/watch?v=fPKM9J1TNxU&t=574s). These support low/laterally shifted hips, asymmetric knees and arms, and independently oriented chest/head. They do not establish measured joint angles or exact transition timing.

Acceptance remains: distinct soft-knee trim and loaded poses; hips move across rails without moving planted feet; compression loads and releases continuously; head/chest lead the exit while the arms counterbalance. KS is the movement target; Virtual Surfing is not the mechanics reference. This pass implements the input-driven foundation, not full visual parity.

### Verification for the live layer

- Independent agent authored the actual-glTF tests in `humanoid-ride.test.ts`; parent inspected and reran them: **24/24 passed**. Sweeps include 2,880 parameter/parent-transform cases, 480 reach extremes and 108 gravity-balance cases.
- After user feedback that the initial motion was too restrained, the actual gameplay compression range was remapped: trim `.25` to rail-loaded `.65` now lowers the pelvis **25.6 cm**; `.65` to button compression `.95` adds **7.2 cm**. Full zero-to-one compression lowers the pelvis 36 cm and head approximately 37 cm in the neutral board-local test. Moderate lean has stronger response, with distinct opposing arm heights and chest/pelvis rotation.
- Strong pose shifts are projected into both legs' reach envelopes before IK, rather than moving the ankles or extending bones. Arm reach leaves a small elbow bend. Bottom-turn/carve inspection checkpoints now sample the loaded apex at 1.25 / 3.0 seconds rather than the later release.
- Planted ankle residual stays below 0.001 mm in the sweeps. This is numerical skeletal contact, not proof of mesh-level sole collision or biomechanical fidelity.
- The tests exposed and helped fix a grab-side discontinuity and wrist-frame singularity. Bone-length tolerance is derived from the asset's existing nonuniform float32 scales, not loosened to match an observed pose error; fixed local offset and scale checks remain enforced.
- Existing pop-up, board, contact and gamepad regression checks: **14/14 passed**. Build and tracked diff whitespace checks passed. Existing large shared-chunk warning remains.
- Browser checked neutral/full crouch, both lean directions, lower-face bottom turn and upper-face carve. Initial rigid board-following upper-face inversion prompted the independent body-balance layer. No browser errors/warnings observed in the checked preview.
- Full suite rerun after the stronger movement pass: **147/148 passed**, with the same existing `comparison inputs complete a drawn out bottom turn and face carve` trajectory failure documented above. It is outside this animation-only change; passing rig tests do not establish surfing-physics correctness.
