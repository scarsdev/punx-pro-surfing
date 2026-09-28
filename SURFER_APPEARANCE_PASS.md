# Athletic surfer and boardshorts · 2026-09-09

## Result

Runtime remodel of the existing imported model, used by live surfing and both animation previews. Original GLTF, textures and skeleton assets remain unchanged. No external generation, replacement skeleton, new mocap or extracted KS animation.

- Restored athletic bulk after the user rejected the initial overly slim pass: upper-arm radial size is now 85% of the original bodybuilder, forearm 93%, thigh 94%, calf 96%. Torso narrowing is moderate; muscle normal/detail attenuation was reduced. These are surface edits, not bone scaling.
- Plain near-black boardshorts with fitted waist, roomy seat, nearly straight legs and a rest hem 5.5 cm below the knee. The clipped skinned garment shares the existing skeleton and inverse binds. A partial thigh-driven hem avoids the original ballooned knee shape; covered skin is omitted while skin around the knees is retained.
- Rear `hand_r` now reaches either rail. Front `hand_l` stays free for balance. Grab point is 25 cm ahead of the rear ankle, mirrored across the board.
- Paddle recovery is lower and lateral. Actual elbow joints stay at least 9.65 cm below the chest reference through the tested cycle, including transformed/banked playback.

The 3D-asset workflow kept the calibrated rig intact and required deformation checks before accepting the remodel. Reference screenshots informed clothing proportions; this is not an exact KS model reproduction.

## Iterations

1. Initial surface slimming was visibly excessive; the user rejected it. Restored intermediate athletic bulk and muscle definition.
2. Inflating the original sculpted thighs created ballooned shorts. Replaced this with a nearly constant-width leg profile.
3. Fully thigh-driven hems exposed knee clipping. Added partial lower-leg influence, more cuff clearance and retained the knee surface. Current cuff openings show the knees during deep flexion. This remains skinned geometry, not collision-aware cloth simulation.

4. User correctly identified the remaining tight groin. Dropped the central crotch by up to 8 cm and added 1.8 cm front/back seat allowance, fading out before the fitted waist and hems. Athletic physique unchanged. Appearance tests and build rerun successfully after this correction.

Historical `surfer-remodel-1` through `surfer-remodel-6` captures are iteration evidence. Final current-code capture is `surfer-remodel-7`.

## Verification

- TypeScript/Vite build passes; existing shared-chunk warning remains (about 656 kB uncompressed).
- Full suite: **266/267 pass**. Sole failure independently rechecked: existing `surf-motion.test.ts:60` assisted comparison assertion `low < .18 && low > .14`. Physics/controller code was not changed in this appearance pass.
- Three new actual-GLTF appearance tests pass: unchanged bones/inverse binds and 2,751 protected head/hand/foot vertices; normalized garment skin weights; idempotent application; below-knee hem and near-black rough material; 789,289 finite skinned-vertex checks across 97 paddle/takeoff/grab frames.
- Rear-hand contact/continuity suite: 92/92 focused tests pass. Palm error at most 9.86 mm in the tested sweep; ankle error below 1 micrometre. These are skeletal contact proxies, not finger wrapping or full skin collision proof.
- Browser preview sampled normal, power, grab, paddle and entry; unpaused samples cover entry and heel-side grab/release. Live keyboard equivalents exercised steering and Circle grab. Physical DualSense was not operated.
- Software-rendered desktop inspection covers an uncontrolled current view (`state: null`), not GPU/FPS performance or a complete gameplay run.

## Current evidence

- [Reproducible capture](artifacts/check-surfer-remodel.mjs)
- [Capture manifest](artifacts/surfer-remodel-evidence.json)
- [Timeline and browser errors](artifacts/surfer-remodel-7/browser-check.json)
- [Canvas inspection](artifacts/surfer-remodel-7/desktop.json)
- [Athletic build and shorts](artifacts/surfer-remodel-7/normal-0.jpg)
- [Rear-hand grab](artifacts/surfer-remodel-7/grab-0.94.jpg)
- [Low paddle recovery](artifacts/surfer-remodel-7/paddle-0.3.jpg)
- [Takeoff](artifacts/surfer-remodel-7/entry-2.7.jpg)
- [Live model](artifacts/surfer-remodel-7/live-athletic.jpg)

## Limits

Physique and clothing need user aesthetic review. The low-poly shoulder silhouette, extreme crouches, fingers and garment/skin contact can still improve; finite geometry tests do not establish realism. Entry remains preview-only: no swimming recovery, catching-wave or takeoff gameplay integration. No claim of KS parity, corrected overall surfing feel or new dynamics/wave effects in this slice.
