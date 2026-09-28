# Surfer movement and fabric reference review

Reference: [Riders Republic — Free Roam Snowboard Gameplay](https://www.youtube.com/watch?v=Xi7pnQfp40s), supplied by the user.

## Evidence and scope

Reviewed selected sections in the browser player, including the opening carve, air at approximately 0:56, compressed pose at 1:01, rail sequence at 1:06, riding posture at 1:35, and air/extension at 2:06–2:11. This is a qualitative visual study, not extracted animation data, recovered joint angles or a claim about the reference game's animation implementation. No game animations or clothing code were changed during this review.

The reference shows a broad range of silhouettes: deep compression, open extension, asymmetric arms, the upper body oriented differently from the board, and loose garment edges. Those visible shape changes are more valuable to our surfer than copying snowboard stance or jacket weight. Motion sequencing and inertia below are proposed ways to achieve that feel in our own system.

## What is making our implementation stiff

- `src/surf-v4-animation.ts`: the air-load state samples `AirLaunch` at time zero. Sustained face-turn pressure approaches a target clip time and holds it. These are valid contact-safe starting poses, but prolonged constant input can leave little secondary movement.
- `src/surf-v4-drive-pose.ts`: additional anticipation mainly turns/reclines the spine and neck. Arms and wrists explicitly receive no independent follow-through from this layer.
- `src/surf-v4-contact.ts`: the leg solve preserves planted deck targets. Keep that constraint; move the hips and solve knees around it, rather than sliding the feet to manufacture flexibility.
- `src/surfer-clothing.ts`: the fabric uses immediate procedural displacements rather than a stateful response to airflow. Its phase includes `time * (18 + strength * 6)`, so changing speed also changes the phase accumulated over the entire elapsed time. That can produce a discontinuous fold pattern.
- The clothing's current stage multipliers are intentional existing tuning (ordinary riding 0.2, power carve 0.35, air 1.0). Preserve them as relative weights while correcting the motion model; do not silently replace all earlier garment decisions with maximum flutter.

## Proposed first implementation pass

### 1. Give the body weight through the whole stroke

Use a load → drive → release → settle sequence. Hips move a little over the loaded rail, knees absorb changing pressure independently, and the chest leads the change of line. Hands, elbows and wrists follow with different response times. Begin with ordinary trim, pumping, bottom turn and release; validate the accepted power carve alongside them before changing its silhouette.

Drive the secondary layer from actual changes in compression, bank, turn rate and acceleration. Hold input should retain small balance corrections; it should not cause arbitrary full-body oscillation. Keep the original clips as the intentional action, with a bounded dynamic layer for weight and follow-through.

### 2. Make clothes describe airflow

- Integrate ripple phase over time so speed changes cannot reset the fabric pattern.
- Introduce lag when airflow changes, followed by a short damped settling response.
- Use slow, larger folds for the trailing shirt hem and faster, smaller flicks at sleeve and shorts openings. Different regions should not flap together.
- Preserve collar, shoulder support and waistband anchors.
- Bias displacement downwind, with more trailing material on the leeward side; let the trailing edge swing across briefly after a direction change.
- Keep wet surf clothing heavier and more damped than the reference's dry snow clothing.
- Use a small number of regional motion states before considering expensive full-cloth simulation. Check cost on the actual game camera and current character.

### 3. Connect air and landing shapes

Keep the new directional pre-launch wind-up. Progress through push-off, compact rotation/grab, opening for the catch, impact absorption and a short recovery. Carry motion between those phases instead of resetting limbs at each boundary. Let clothing settle later than the skeleton. Exclude planted/grabbing hands from free arm lag.

## Review and acceptance

Create before/after views using the same body, camera, lighting and input sequence. Review both a close camera and the normal gameplay camera; exaggeration must still look like cloth and balance, not body wobble.

Required checks:

- Body: both stances; feet and hands maintain required contacts; sensible knee planes; no torso/leg distortion; no discontinuity when input reverses, is released, or a new clip starts.
- Cloth: collar/waist remain pinned; fast/slow and direction reversals are continuous; paused time freezes movement; reset/rewind is deterministic; airborne sleeve/hem motion is visible without penetrating skin.
- Integration: preserve the power-carve path, timing, spin preparation and landing ownership. Compare gameplay performance before and after at the same graphics settings.

This pass should be approved by how it moves in that comparison, not by a successful build or an attractive still frame alone.

## First implementation — 22 September 2026

Implemented in the live legacy surfer renderer:

- `surf-secondary-motion.ts`: damped response to compression/extension, lean, yaw rate and speed. Hips absorb up to 2.8 cm vertically; feet are solved back onto the deck afterward. Shoulders, arms and wrists respond at different strengths. Constant input settles rather than generating idle wobble.
- Secondary motion yields to grabs, paddle/pop-up, tail flair and special-air choreography. The existing power-carve core is protected with an 85% reduction in additional torso/pelvis motion. Pre-spin wind-up remains in control of the upper body on launch.
- `surfer-cloth-motion.ts`: continuous integrated flutter phase plus separate wet-hem and cuff airflow springs. Existing stage strengths remain intact. No per-vertex spring simulation or new rendering passes.
- `surfer-clothing.ts`: stronger trailing folds, independently reacting sleeves/short hems, slimmer shoulder/sleeve envelope and less glossy fabric. User outfit preference is preserved.
- A developer review at `/artifacts/surfer-motion-review.html` uses the actual game renderer with repeatable load and release snapshots, original/new body toggle, both stances, outfits, airflow reversal and gameplay camera distance. The comparison toggle affects body follow-through; both use the revised fabric.

Validation: production build passes; 36 focused tests pass (state continuity, pause/rewind, 30/60/120 fps agreement, actual rig contacts, clothing anchors/deformation, stance, prior wind-up and V4 contacts). Actual-rig stress sequence measured maximum foot drift 0.000000126 m, hip movement 0.0285 m and hand response 0.144 m. These are test measurements, not capture-derived targets. Browser review confirmed actual rendered body/cloth samples in both stances; the isolated review reported about 1–1.6 ms for pose, cloth and effects at 8.3 ms frame intervals on this machine. This is not a full-game before/after FPS benchmark. Main game loads, but its background check stayed paused; no full controller-playthrough claim.

Remaining art work: the base mesh and skin still limit fidelity; this pass does not replace the character or re-author all air/landing clips. More ambitious air sequencing, contact-aware cloth collision, garment topology and final controller feel need a subsequent pass. The user's Walker MetaHuman is being evaluated as an alternate source; see `WALKER-METAHUMAN-INTAKE.md`.
