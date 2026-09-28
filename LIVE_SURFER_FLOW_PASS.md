# Live flow, stance and mirrored steering — 2026-09-09

## Changes

- Default is now **Natural / right-hander**. The imported surfer has Natural (left foot forward) and Goofy (right foot forward) options, with a frontside/backside explanation below the selector. Natural/right and Goofy/left face the wave. Opposite combinations face away. Switching stance does not restart a ride. This selector does not remodel the procedural comparison rider.
- Separated body chirality from the wave's X reflection. Body-local support, lean and rear-hand rail targets are transformed with the stance; board, fins and wave forces are not re-mirrored.
- Corrected the right-hander's mirrored human rail-input sign after keyboard/gamepad arbitration. Authored demo rails are unchanged. Existing PS5 button meanings and calibrated pad inversion are retained.
- Circle/E now selects the outside rail (opposite the turn's inward lean) with the rear hand. Selection happens after wave input mapping and remains latched until contact has fully released; stance reflection cannot select the opposite physical rail. Updated the grab motion study to use the outside rail too.
- Replaced the live 1.6-second pose override with a continuous pressure/speed/yaw response. Held carves retain loading, release extends the legs, and front/rear hands have independent response times. The reference preview sequences remain available.
- Removed cancellation between anatomical torso hinge and lateral lean. The pelvis and torso now share a support-relative turn lean, while foot IK preserves deck contact.
- Review caught two regressions and corrected them: compression above .65 now adds a smooth, bounded 4 cm target travel; stance-specific arm targets are selected before filtering, so the rear arm cannot inherit the leading hand's response time.
- Existing appearance, lowered-crotch black boardshorts, paddle-elbow constraints, rear-hand grab, boost, graphics and board force tuning are preserved.

## Verification

- Production TypeScript/Vite build passes. Existing large-chunk warning remains.
- Full suite: **287/288 pass**. The sole failure remains the existing `surf-motion.test.ts` assisted-controller comparison (`low < .18 && low > .14`). That controller was not altered.
- All 21 added regression tests pass, including actual glTF foot/rail contact under all four stance/wave combinations, continuous load/reversal, separate arm timing, extra crouch, outside-rail selection and mirrored controls.
- Actual stance tests: planted-ankle error below .001 mm; rear-palm proxy within 5.57 mm of the requested physical rail. These are skeletal contact measurements, not mesh/finger collision guarantees.
- Extra compression test: actual pelvis/head descend about 3.39 cm; maximum knee flexion 133 degrees; smooth-ramp joint step .16 degrees; planted ankles retained.
- Browser script: `artifacts/check-live-flow.mjs`. Pass 1 visibly confirms all four stance/wave combinations and unpaused live input. Pass 2 captured changed arm/crouch poses but timed out on a screenshot; it is not a completed verification pass. Follow-up `artifacts/check-stance-grab.mjs` exercises the actual standard-gamepad polling path with a synthetic Circle button. The current capture set is declared in `artifacts/live-flow-evidence.json`; inspect its browser report for completion, not older evidence. Its first attempt timed out during navigation.
- **Final outside-rail visual acceptance is blocked:** follow-up runs 2 and 3 remained at `Loading imported humanoid…` for 60 seconds, with no completed captures. `artifacts/stance-grab-3/failure-state.json` records the page state. Vite responded HTTP 200 on port 5173. Existing-app inspection also timed out. No successful synthetic-Circle browser pass or final evidence-manifest completion is claimed; source/unit/rig tests and build passed separately.

## Limits and next slice

This is not KS animation parity or mocap. Some frontside poses still look seated behind the knees and some backside elbows remain flared. Prolonged full steering can carry the rider into the lip, where the wave obscures the body; the existing path/recovery problem is not solved by these animation changes. The next focused animation slice is frontside hip/chest alignment and elbow silhouette at matched bottom-turn and face-carve checkpoints.

Browser runs use software rendering and keyboard equivalents; physical DualSense feel and hardware frame rate are not verified. Paddle/pop-up still belong to the motion study rather than live wave-catching gameplay. No new assets, dependencies, audio or extracted animation tracks were introduced.
