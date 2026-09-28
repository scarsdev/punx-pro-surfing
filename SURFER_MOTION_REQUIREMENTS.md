# Surfer motion requirements

Updated 2026-09-09 following the user's clarification: realistic animation applies specifically to the human surfer's body. Arcade speed, boost and responsive board handling are separate design choices.

## Acceptance rule

- Use realistic human surfing motion. Prefer human motion capture with verified CC0 or CC-BY provenance; another licence must be identified explicitly, not described as Creative Commons.
- Keep Kelly Slater Pro Surfer as a visual movement reference. Do not extract its animation assets. The animal character in the speed/water reference is not a human-animation source.
- Do not respond to stiffness by repeatedly multiplying body pose angles, arm swing or lean. A larger procedural pose is not evidence of more natural movement.
- Motion must show coordinated weight transfer: pelvis lowering, independently flexing knees, hip hinge, distributed spine rotation, head leading the intended line and relaxed asymmetric arms.
- Feet stay on the deck while riding. Root motion must not move the character away from the board; retargeting must preserve limb lengths, knee/elbow bend direction and smooth transitions.
- Mocap provenance alone does not qualify a clip. Walking, boxing, animal imitation and generic squat loops must not be passed off as surfing.

## Promotion gate

1. Record the original creator, exact clip identifier, source link, licence/version and attribution; identify whether it is captured, authored or generated.
2. Preview the source motion and retarget it in the animation lab, not directly into the live rider.
3. Review trim, compression, both turn directions, release and direction reversal from side/front/rear views. Check ankle contact, limb lengths, joint continuity and pose transitions numerically as well as visually.
4. Test on the moving/banked board with DualSense input; preserve responsive controls without snapping the body or slowing input to match a clip.
5. Only promote motion that visibly improves realism. Retain a known working fallback and state any unverified manoeuvres.

## Current truth

`src/humanoid-ride.ts` is still a procedural riding layer: every update restores joint rests, calculates pelvis/spine targets and solves limbs against board-local foot targets. It is not playback of human surfing mocap. This requirements change does not itself replace that layer or fix the visible stiffness. No newly researched clip has been imported or approved yet.

## Additional first-party leads

- [CMU Graphics Lab](https://mocap.cs.cmu.edu/) offers human capture with custom terms permitting inclusion in commercial products but prohibiting direct resale of the data, including converted data. Do not label this CC0. Its published notes warn of noisy toe/hand joints and uncaptured finger/thumb motion. No surfing clip was verified in this review.
- [WondAR Studios Surfing on Fab](https://www.fab.com/listings/e5b8adb7-4557-4423-8a48-771a523f7cab) describes a seven-second surfing capture recorded with Xsens and Manus. The accessible listing did not expose an exact licence selection or price, so Creative Commons status and acquisition terms remain unverified. Description alone does not establish surfing quality or board-contact suitability. No purchase or download was made.

See `MOCAP_SOURCE_REVIEW.md` for the separate Creative Commons source search.
