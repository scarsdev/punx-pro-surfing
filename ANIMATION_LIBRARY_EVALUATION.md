# Surfer animation library evaluation

Date: 2026-09-08. Branch: `experiment/flowing-froth`.

## Decision

**Avatar.lab is the most useful near-term reference for the character/clip workflow. The subsequently supplied AI4Animation-js is a working browser-local neural-animation reference, but ships a wolf rather than a human. AI4AnimationPy is useful research, with a noncommercial licence constraint. human-three-vrm is not a suitable solution for our current limb and contact problems. None is a ready-made surfing animator.**

This was an evaluation, not an integration. No game source, dependencies, lockfiles, wave parameters or rider physics were changed. Tests used temporary folders, the existing Three.js r184 installation, and public demos. No claim of Kelly Slater animation parity is made.

## Acceptance criteria

The user's current requirements govern this evaluation:

- Paddling with credible shoulders, elbows and wrist orientation.
- A coordinated pop-up: both feet advance together; front foot drags along the deck, then pivots; rear foot plants on the tailpad.
- Planted palms/soles stay attached to a translating and banking board during their contact phases.
- Turns combine rail/body lean, pelvis and chest rotation, arm follow-through and gaze; air preparation and landing show compression.
- No reversed knee bend, abrupt ankle twist, impossible shoulder motion or gross skin collapse.
- Original/licensed assets and motion, with a feasible Three.js game runtime.

Passing a positional IK test is not equivalent to passing these visual/contact criteria. None of the supplied demos contains our requested surf pop-up for a direct motion-fidelity comparison.

## Comparison

| Candidate | Actual tests | Useful contribution | Important gap | Decision |
|---|---|---|---|---|
| Avatar.lab preview | Live idle/crouch rendering and camera inspection; four BVH files parsed and sampled with our Three.js r184 | Conventional articulated avatar; animation import and pose blending reference | Old bundled renderer, SEA3D character assets, no surf choreography or board-contact constraints demonstrated | Best near-term reference; selectively port a clip/rig workflow, not the entire app |
| AI4AnimationPy | Hosted biped style switching; isolated numerical IK, contact-label and NPZ tests, independently rerun | Motion processing, trajectories, training, pole-guided IK; GLB animation export in source | Python/ML tooling, noncommercial public licence, no anatomical joint limits or board-relative contact system in tested modules | Research/offline candidate, not a drop-in commercial runtime |
| human-three-vrm | Public demo startup; synthetic input tests through original body mapper | Human tracking mapped onto VRM; head/face/hand expression ideas | Depth ignored by body angle mapping; lower-leg update disabled; no planted-feet or joint-limit system | Do not adopt for the surfer mechanics fix |
| AI4Animation-js (added during evaluation) | Live browser demo, debug skeleton toggle and brief movement-key probes | Browser-local neural trajectory-to-pose architecture | Wolf model/skeleton; human example unfinished; old dependencies; new human/surf motion data and training required | Useful future runtime reference, not a ready surfer motion system |

## 1. Avatar.lab

Primary sources: [repository](https://github.com/lo-th/Avatar.lab), [exact requested preview](https://lo-th.github.io/Avatar.lab/preview/), [resource manifest](https://github.com/lo-th/Avatar.lab/blob/e96e7f3862c04feb7ce9fb6744561ffb8661fb21/preview/resources.json), [preview bundle](https://github.com/lo-th/Avatar.lab/blob/e96e7f3862c04feb7ce9fb6744561ffb8661fb21/preview/build/avatar.min.js).

### Runtime observations

- The preview loaded a coherent connected human mesh. Idle and a low crouch were visually observed. The crouch has a much more useful silhouette/deformation reference than our current procedurally fused figure; this is visual judgement, not a biomechanical measurement.
- Animation controls expose BVH loading, timescale, LOCK HIP, and pose interpolation. Subsequent jump/boxing UI selections did not yield separately verified poses in this session, so they are not counted as visual passes.
- Initial browser warning/error checks were empty. The final check did capture a legacy preview UI exception: `TypeError: Cannot read properties of null (reading '3')`, through `setTopItem -> addImages -> nextImg` in the bundled GUI. Later UI interactions are therefore a partial test, not a clean all-controls pass. No third-party repair was attempted. The demo displayed about 120/121 GL2 in its HUD; this is an isolated demo reading, not a performance prediction for our water scene.
- `low.bvh`, `jump.bvh`, `walk.bvh` and `boxing.bvh` were loaded through the project's actual r184 `BVHLoader` and sampled with `AnimationMixer`. All clips validated; transforms stayed finite and quaternion norm error stayed below 4e-8 over 61 samples per file.
- Low/jump each contain 26 bones including end sites and 42 tracks, with **zero duration: they are poses, not complete jump/landing sequences**. Walk/boxing each contain 64 bones and 102 tracks, lasting approximately 1.05/0.90 seconds.
- Animated limb lengths were constant across samples. However, the walk/boxing translation channels change the imported hierarchy's bind-offset lengths by up to 46.66 source units. Rest pose, units and translation treatment need explicit normalization/retargeting; a successful parse is not a correct import onto our surfer.
- No imported bone names directly match our current `surf-joint-*` bones. The pose and animated files also differ in finger/toe hierarchy, requiring canonical mapping.

Files tested: [low](https://github.com/lo-th/Avatar.lab/blob/gh-pages/preview/assets/bvh/poses/low.bvh), [jump](https://github.com/lo-th/Avatar.lab/blob/gh-pages/preview/assets/bvh/poses/jump.bvh), [walk](https://github.com/lo-th/Avatar.lab/blob/gh-pages/preview/assets/bvh/walk.bvh), [boxing](https://github.com/lo-th/Avatar.lab/blob/gh-pages/preview/assets/bvh/boxing.bvh).

### Source findings

The preview bundles Three.js **110dev**, while Breakwater installs **184**. Its manifest loads `skeleton.sea`, `man.sea` and `woman.sea`. The inspected bundle implements pose transitions with hip-position interpolation and per-bone quaternion slerp. LOCK HIP zeroes hip X/Z: it is **not** hand/foot locking to a board. Existing pose playback is useful, but it does not establish anatomical constraints or contact-aware surfing.

The inspected default-branch commit is [`e96e7f3`, dated 2019-10-16](https://github.com/lo-th/Avatar.lab/commit/e96e7f3862c04feb7ce9fb6744561ffb8661fb21). The root [licence is MIT](https://github.com/lo-th/Avatar.lab/blob/gh-pages/LICENSE). Separate provenance/rights for the bundled character, textures and motion assets were **not established** in this evaluation. Do not treat the root code licence as completed asset clearance.

Recommendation: borrow the **hierarchical humanoid + imported/authored clips + blending** approach. Use a modern, rights-cleared character and canonical skeleton. Do not downgrade the game or embed the old renderer just to use this preview.

## 2. AI4AnimationPy

Primary sources: [repository](https://github.com/facebookresearch/ai4animationpy), [FABRIK](https://github.com/facebookresearch/ai4animationpy/blob/bfb5866681f7ea6dac9984be05181de5955eb48b/ai4animation/IK/FABRIK.py), [ContactModule](https://github.com/facebookresearch/ai4animationpy/blob/bfb5866681f7ea6dac9984be05181de5955eb48b/ai4animation/Animation/ContactModule.py), [LegIK](https://github.com/facebookresearch/ai4animationpy/blob/bfb5866681f7ea6dac9984be05181de5955eb48b/Demos/Locomotion/Biped/LegIK.py).

### Runtime observations

The official [hosted demo](https://paulstarke-ai4animationpy.hf.space/) loaded Neural Biped Locomotion. The character rendered, detected the connected gamepad, and style controls switched to Neutral and LegsApart with corresponding HUD/pose changes. It reported 60 display FPS, about 29–30 server updates and 5–8 ms inference in observed frames. No warning/error entries were returned during the active session. The hosted session explicitly expired after three minutes. Those numbers are service/demo telemetry, not a local browser-inference or integrated-game benchmark.

The linked Hugging Face Space supplies a **native Three.js 0.170.0 rendering client**, not just streamed video. It loads a skinned GLTF model, interpolates received bone transforms, and uses a WebSocket to a Python/FastAPI motion server. The client sends movement/facing/style controls; the server returns pose/contact/trajectory data at 30 Hz. Therefore a useful Three.js streaming example exists, but this is not proof of browser-local neural inference or compatibility with our custom rig. Sources: [client HTML](https://huggingface.co/spaces/paulstarke/ai4animationpy/blob/9d0e43f42b85b8915d56b1e71ce6819936f8f840/Demos/client/biped.html), [client JS](https://huggingface.co/spaces/paulstarke/ai4animationpy/blob/9d0e43f42b85b8915d56b1e71ce6819936f8f840/Demos/client/biped.js), [server](https://huggingface.co/spaces/paulstarke/ai4animationpy/blob/9d0e43f42b85b8915d56b1e71ce6819936f8f840/Demos/server.py). The GitHub core and hosted Space are distinct source snapshots.

The core source was pinned to `bfb5866681f7ea6dac9984be05181de5955eb48b`. Unmodified numerical modules were tested with engine/GUI scaffolding stubbed and package eager initialization bypassed. The parent agent inspected and reran the harness independently.

| Numerical probe | Observed result |
|---|---|
| Pre-bent two-segment IK chain | Endpoint error 7.40e-6; segment-length error 5.96e-8 |
| 30 caller-transformed board-coordinate cases | Maximum endpoint error 7.63e-6; does not test temporal contact locking |
| Exactly straight chain compressed to reachable target | Residual 0.8 after 100 iterations despite a pole |
| Opposite pole | Accurate endpoint but some non-finite rotations |
| Stationary foot suspended in air | Contact label true |
| Foot moving rigidly with a translating board | Contact label false |
| Synthetic NPZ save/load | Zero transform error |
| PyTorch-backed FABRIK probe | `Tensor` has no attribute `copy` |

**Environment caveat:** these probes used available Python 3.9.6, NumPy 2.0.2 and PyTorch 2.8.0 CPU, not the declared Python >=3.12.12 / NumPy 1.26.4 setup. Failures are observed component-test results, not verified defects under the fully supported environment. Full package startup, local trained-model inference and actual GLB emission were not run. No dependencies were installed.

### Fit and restrictions

The solver has endpoint position/rotation and pole guidance but no joint-specific hinge/swing/twist limits in the inspected implementation. ContactModule labels low joint velocity; it is not a surface collision/contact detector. The demonstration LegIK clamps against world-Y baselines, so moving-board anchors and slide-to-plant transitions remain our responsibility.

The [GLB exporter](https://github.com/facebookresearch/ai4animationpy/blob/bfb5866681f7ea6dac9984be05181de5955eb48b/ai4animation/Export/GLBExporter.py) emits animated nodes with translation/rotation tracks and optional joint boxes. It does not export an original skinned character's weights/inverse binds. This provides an interoperability route, not demonstrated direct animation of our mesh.

The [public licence is CC BY-NC 4.0](https://github.com/facebookresearch/ai4animationpy/blob/bfb5866681f7ea6dac9984be05181de5955eb48b/LICENSE), not an unrestricted commercial software licence. Do not incorporate that licensed implementation into a commercial game without an appropriate separate grant. Rights in external datasets, models and generated outputs need their own assessment; this evaluation does not decide them.

Recommendation: useful research for motion/contact processing and future data-driven experimentation. It will not generate a correct surfing pop-up from a generic locomotion model without suitable motion data, constraints and engineering.

## 3. human-three-vrm

Primary sources: [README](https://github.com/vladmandic/human-three-vrm), [mapper](https://github.com/vladmandic/human-three-vrm/blob/8726bb5b164fdb10452fa8e64d3a9a0b4392fe38/src/vrm-calculate.ts), [startup](https://github.com/vladmandic/human-three-vrm/blob/8726bb5b164fdb10452fa8e64d3a9a0b4392fe38/src/human-vrm.ts), [package](https://github.com/vladmandic/human-three-vrm/blob/8726bb5b164fdb10452fa8e64d3a9a0b4392fe38/package.json).

### Runtime and synthetic tests

The public demo rendered a VRM avatar. It logged a legacy WebGPU initialization warning (`requestAdapterInfo is not a function`) but continued to render. **The demo automatically activated the camera without a new permission prompt; the tab was closed as soon as that activation was observed.** No camera-based motion evaluation was intentionally continued, no permission was granted, and no recording/upload was initiated by this test. A complete privacy/network audit was not performed.

The original body mapper was then transpiled unchanged and exercised locally using recording VRM bone doubles, actual Three.js r184 objects, and synthetic keypoints; face/hand detections were empty.

- Changing all keypoint depth values produced identical body-bone output.
- Moving ankle keypoints substantially produced identical output; lower-leg and foot rotations stayed at their identity values.
- A nearly straight elbow across the atan2 branch boundary wrote about 6.263 radians instead of the equivalent small negative angle. This is an angle-wrapping hazard, **not proof of a visible full revolution** in the rendered avatar.

The source confirms 2D angle mapping and commented-out knee updates. The README itself lists missing detailed arm/leg positioning and validation against unnatural movement. That is directly contrary to our current need, regardless of how attractive a VRM model looks.

The pinned package uses Three.js 0.146.0 and three-vrm ^1.0.5. Latest inspected commit: [`8726bb5`, 2022-11-29](https://github.com/vladmandic/human-three-vrm/commit/8726bb5b164fdb10452fa8e64d3a9a0b4392fe38); repository archived 2024-09-06. Root [code licence is MIT](https://github.com/vladmandic/human-three-vrm/blob/main/LICENSE); model rights are a separate check.

Recommendation: optional tracking/expression reference only. Do not use this body mapper to repair our knee/ankle/pop-up logic. This verdict is about this archived integration, not a blanket judgement of VRM or every Human-library use.

## 4. AI4Animation-js — user-supplied follow-up

This is a distinct JavaScript port of the older AI4Animation SIGGRAPH 2018 example, **not** the same implementation or licence as facebookresearch/ai4animationpy. Sources: [README](https://github.com/sneha-belkhale/AI4Animation-js), [package manifest](https://github.com/sneha-belkhale/AI4Animation-js/blob/7bc83e61c7ff8c6620c2534a6f7cc97ab3331b06/package.json).

### Actual browser test

The README's live-demo URL redirected from `codercat.tk` to [codercat.xyz/ai-animation](https://codercat.xyz/ai-animation/). It loaded a skinned wolf in a rendered scene. Enabling **debug view** changed the scene to a grid with joint axes. Brief W/A/D key probes were exercised and changing poses were observed; sustained locomotion response and motion fidelity were not quantitatively measured. The debug HUD reached 120 FPS in an observed frame, but no CPU/inference benchmark or wave-scene integration was performed. Console warnings reported truncating vertices to four skinning weights and resizing a texture from 1500 to 1024; no fatal startup error was observed.

### Fit

The source advertises NumJS inference using trajectory points and prior joint state to generate the next pose. The supplied training weights and skeleton are from the wolf example. The README explicitly leaves a human-skeleton example on its TODO list and says a different skeleton needs corresponding motion data and training. This does not demonstrate paddling, a human pop-up, feet planted on a board, human joint limits, or surf-specific turn/landing motion.

Source inspection confirms prediction runs in the browser's animation update. The network hard-codes 480 inputs, 363 outputs and eight blended experts; feature packing includes trajectory samples and wolf joint position/orientation/velocity. This is a skeleton-specific learned controller, not a general-purpose human pose solver. Sources: [network definition](https://github.com/sneha-belkhale/AI4Animation-js/blob/7bc83e61c7ff8c6620c2534a6f7cc97ab3331b06/src/MANNNeuralNet.js#L6-L14), [input packing and prediction](https://github.com/sneha-belkhale/AI4Animation-js/blob/7bc83e61c7ff8c6620c2534a6f7cc97ab3331b06/src/MainScene.js#L307-L357).

The pinned manifest uses Three ^0.103.0 and NumJS ^0.16.0 alongside an older Webpack toolchain. Its `pull` script downloads `NN_Wolf_MANN.zip` from an HTTP URL and is also registered as a post-merge hook. **Neither install nor that script/hook was run.** Existing working demo behaviour does not establish source-build compatibility with our r184 project.

Default-branch snapshot: [`7bc83e6`, dated 2019-05-04](https://github.com/sneha-belkhale/AI4Animation-js/commit/7bc83e61c7ff8c6620c2534a6f7cc97ab3331b06). The README declares MIT for this port's code, and separately warns that commercial use of the original dataset needs its own copyright review. The repository tree has no standalone root LICENSE file; obtain/preserve explicit applicable terms before incorporating code, weights or assets. Do not carry the Python project's CC BY-NC licence label over to this separate repository.

The linked upstream [copyright notice](https://github.com/sebastianstarke/AI4Animation#copyright-information) currently restricts commercial use/redistribution and labels mocap CC BY-NC 4.0. The JS README's MIT statement therefore does not establish commercial clearance for inherited code, pretrained weights or assets. This is an incorporation risk to resolve, not a determination of rights in an independently trained implementation.

Recommendation: retain as a concrete **browser-local neural animation architecture reference**. Replacing wolf geometry with a human does not turn the trained quadruped controller into a surfer. A suitable human rig, surf motion corpus, feature definition, training and board-contact handling remain substantial work. This is not the fastest route to correcting our current pop-up.

## What this means for Breakwater

Current source inspection found 23 independently positioned `surf-joint-*` bones attached directly to one root, a procedurally generated/weighted mesh, and poses assembled from explicit joint targets. Imported humanoid local-rotation tracks cannot simply be played on that structure. Evidence: `src/surf-skin.ts`, especially the bone creation/root attachment and skin-weight construction; project `package.json` confirms Three ^0.184.0.

The next bounded implementation should be an **A/B rig-and-pop-up proof**, not another global physics rewrite:

1. Keep today's procedural rider available as the comparison.
2. Add one modern, rights-cleared hierarchical humanoid with stable rest axes and authored skin weights in the animation lab only.
3. Author/retarget one pop-up against the existing KS 2:16–2:22 reference and the user's simultaneous-foot/drag/pivot requirements. Generic crouch and jump poses are not sufficient choreography.
4. Apply board-local palm/sole contacts with explicit plant, slide, pivot and release phases; enforce knee/elbow bend directions and limit corrections so IK does not destroy the base animation.
5. Inspect the full clip from front, side, rear and three-quarter views at slow speed. Measure deck penetration, planted-contact slip, rotation continuity, skin collapse and foot timing. Also replay against a banking/translating board.
6. Only after that passes, extend the same rig to paddling, turn entry/exit and air landing. Preserve the wave and momentum work while doing this.

This is a proposed next step, **not work performed in this evaluation**. The strongest lesson from the four candidates is that we need better authored motion and a compatible anatomical rig, plus contact constraints; swapping a generic IK/tracking library alone will not supply those.

## Reproduce the isolated checks

Temporary test artifacts are outside the game:

```sh
rtk proxy node /tmp/surf-animation-evaluation.nYmkxM/check-three.cjs
rtk proxy env PYTHONDONTWRITEBYTECODE=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 python3 /tmp/breakwater-ai4animationpy-YhNmpZ/check.py
```

The AI4AnimationPy detailed evidence and exact test limitations are also in `/tmp/breakwater-ai4animationpy-YhNmpZ/EVIDENCE.md`. Temporary paths may be cleaned by the OS. The research skill guided the primary-source comparison, isolated tests and this consolidated note; it did not trigger a game integration.
