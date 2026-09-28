# Surf dynamic camera — second pass

Barrel entry now temporarily overrides this follow view with a close behind-surfer shot looking toward the exit, restoring the previous selection on exit/wipeout. See `BARREL_GAMEPLAY_PASS.md` for the tube camera, controls, audio and current verification.

The first planning-camera pass below is superseded as the default. User feedback correctly identified that its fixed wide angle did not reproduce the changing composition of the supplied KS footage.

## Dynamic follow

- Default **Surf · dynamic follow** now changes orbit angle, elevation and distance with course, wave-face position and turn load. Bottom turns bring the camera lower/closer; climbing opens the view; loaded face carves swing the camera inward; drops raise the viewing angle.
- Continuous exponential reframing (4/s), immediate wave translation and bounded shore-side orbit avoid hard shot cuts, camera lag behind the moving wave, and full-circle spins at heading wrap.
- The rider is fully included in framing. The amount of wave context expands on climbs and contracts during close carves. It no longer forces the whole crest and a fixed eight-metre point into every shot.
- **Wide planning · previous camera** / `camera=planning` retains the first pass for comparison. Manual orbit and restore remain available. Physics, controller mappings, surfer animation and water are unchanged.
- A camera readout shows the current shot intention; its data attributes expose actual rendered angle/distance/elevation for replay verification.

The gameplay skill guided turn-state feedback and stable, readable transitions. The supplied `normal-01.jpg` contact sheet guided qualitative variation, not exact lens or camera reconstruction.

## Second-pass verification

- Production build passes (existing bundle-size warning).
- GPU-backed moving replay measured 51.9 degrees of actual orbit variation, 1.81 metres of camera-distance variation and 8.60 degrees of elevation variation. No captured console/shader errors.
- Reviewed close trim, climbing/reversal and carve screenshots. Rider framing is materially closer than the previous planning view, with changing relative board/camera angles.
- Browser checks include previous-camera comparison, both wave directions, manual override/restore and compact layout. Evidence: `artifacts/dynamic-camera/`; repeat with `node artifacts/check-dynamic-camera.mjs` using headed GPU Chromium.
- All eight camera tests pass, including turn-dependent orbit/dolly/elevation, rider framing, mirrored views, angle wrapping, translation, smoothing, panel projection and moving reversal transitions at 30/120 Hz.
- The full suite still reports the existing `comparison inputs complete a drawn out bottom turn and face carve` motion failure; no motion or physics files were changed in this camera pass.
- Physical DualSense feel and arbitrary closed-barrel occlusion still need playtesting. This is not an exact reproduction of KS's camera algorithm.

## First pass (historical)

## Intent and reference

Keep the rider, face/lip and approaching section visible together through bottom turns and face carves. The previous camera translated a close-up view by rider displacement; it did not plan a view ahead. Its positive wave-local X offset looked back along the line, while the sidebar covered usable screen space.

Reference: the supplied KS captures, the normal-turn contact sheet `artifacts/ks-controls-reference/normal-01.jpg`, and the camera evidence in `KS_STILL_FRAME_MOVEMENT_STUDY.md`. These show useful low-in-frame rider compositions with surrounding face and crest context. They do not establish exact KS FOV, camera offsets or smoothing constants. This implementation is an original approximation of that composition, not recovered game-camera code.

## Changes

- Default `Surf · look ahead (KS reference)` camera, independent of graphics/model version.
- Stable world-up horizon and shore-side camera; board yaw/bank cannot spin the camera to the other side of the wave.
- Speed-dependent 2.4–4.3 m aiming lead, with framing checks for a face point 8 m ahead, the lip, rider base and rider head.
- Wider 48-degree base FOV, preserving the existing boost FOV increment.
- Immediate wave/rider translation tracking; exponential smoothing of reframing at rate 5/s. Air height partly shifts the target and expands framing to retain landing context.
- Horizontal mirroring follows wave direction, independent of rider stance.
- Off-axis projection places play in the unobscured area beside/before the lab panel, based on its actual rectangle rather than a width breakpoint.
- Dragging or zooming with OrbitControls hands control to the manual view. `Restore surf camera` resumes automatic framing. Existing camera presets and Follow rider checkbox remain available.
- Query `camera=legacy` starts the previous close-up/orbit view for comparison. No changes to steering, physics, boost strength, animation or water art.

The gameplay skill guided the stable horizon, allocation-light camera owner, explicit post-rider update order, and readability-first framing checks.

## Verification

- Production build and `git diff --check` pass; existing bundle-size warning remains.
- Five camera tests pass: projection across 2/4.2/6 m waves, low/high face lines, both directions and 0/3/6 m air heights; exact mirrored transforms; translation versus damped reframing; 30/120 Hz smoothing equivalence; panel-aware desktop and compact projection.
- Full suite: 362/363 pass. Existing `surf-motion.test.ts` drawn-out bottom-turn/face-carve assertion still fails; not modified here.
- GPU-backed Chromium browser pass: legacy/new trim, bottom turn, face carve, left/right, moving replay, aerial approach, manual override/restore, 1440/900/600 px viewports. No captured shader/console errors. Screenshots and playback video saved under `artifacts/surf-camera/`.
- Visual review caught an initially wrong mobile panel assumption; corrected and rechecked with the rider visible beside the tall panel.

## Limits

Frustum fitting is not general geometry occlusion detection. It does not guarantee visibility inside every closed barrel or extreme custom-wave configuration. Air framing has projection tests and an approach browser check, not a complete aerial/landing acceptance run. Compact windows still make the surfer small because the large lab panel consumes screen space. Physical DualSense camera feel still needs user playtesting.
