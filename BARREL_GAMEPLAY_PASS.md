# Barrel gameplay, entry audio and follow camera

## Design brief

Make the pocket catchable by deliberate slowing, then reward balancing speed and line long enough to escape. Keep steering available, give recoverable warnings, and avoid an automatic tube-success sequence. The gameplay-systems skill guided the explicit risk/reward loop and readable cues; the audio skill guided gesture unlock, one-shot playback and lifecycle cleanup.

## Core loop and encounter plan

1. In **Momentum** mode, use **Barrel practice · approach the pocket** to start just ahead of the breaking section. This changes the starting position, not the wave settings, and does not steer for the player.
2. Hold **Down on the left stick / S / Down arrow** for an analog tail stall, allowing the lip to catch up. Release to recover planing speed.
3. Inside the tube, feather **L1 / F for the left wall**, **R1 / G for the right wall**, or hold both to open both arms. Left/right is viewed forward along the wave; wave direction mirrors the wall mapping independently of stance. Only reachable wet fingertips brake. Deliberate rail input overrides most line stabilization. **Circle remains rail grab; Square remains power turn; boost is now L3 / B.**
4. Watch the danger meter and specific high/low/sideways/foamball cues. Brief errors can recover. Excessive stalling or a bad line eventually wipes out.
5. Release the brakes and steer toward the exit. A clean exit after at least 1.2 seconds earns time/quality-based points. Restart with Triangle or the practice button.

### Foamball assist

The first deep foamball encounter in each barrel has a **35% chance** of a short forward shove. One roll per attempt prevents per-frame lottery farming. A successful push lasts 0.8 seconds, briefly eases danger and displays **Foamball push!** It tapers near 17 m/s; continued full stalling can still lose. Ride seeds advance on restart for reproducible testing; this is arcade randomness, not a fluid simulation.

### Physics and motion boundaries

Uses the existing fixed-step 120 Hz custom surface-constrained dynamics, not a new physics engine. Tail stall removes propulsion and dissipates velocity; arm drag does not accelerate an already slow board. A brief release assist lets the board re-plane after a hard stall. Wall reach is separate from the Circle rail grab and bounded by limb reach. This is authored/procedural motion, not new mocap. The latest correction below supersedes the earlier squat/palm implementation.

## Entry camera

Actual barrel entry automatically enables **Surf · dynamic follow**, resets its smoothing and switches to a close **behind-surfer** view looking down the exit. The offset mirrors with wave direction. Exit or wipeout restores the previous camera selection and Follow rider setting. Outside tube time, the prior dynamic shot logic remains in use. The camera fits rider head/board, but does not promise visibility for every extreme custom wave shape.

## Audio matrix

| Cue | Trigger | Playback | Level and controls |
| --- | --- | --- | --- |
| Barrel entry | Transition into barrel time | Once per attempt, no loop or overlapping sources; stop on exit/wipeout; pause/resume with the simulation and page visibility | Gain 0.65; enable/mute/unmute button |

User-supplied source: `/Users/spirit/Downloads/177-bank-0000-01-000d0003.mp3`.
Copied unchanged to `public/audio/barrel-entry.mp3`: MP3, mono, 22050 Hz, approximately 20.304 seconds. No generation, remastering or rights verification was performed. Public distribution rights remain unverified.

Browsers require a trusted page click/key press to enable Web Audio. A gamepad-only user should click **Enable barrel audio** once. If audio decoding completes after entry, the cue starts once when ready. Natural completion never loops; leaving and re-entering permits the next cue. Sources/context/listeners are disposed on hot reload.

## Verification

- 18 targeted audio/barrel/camera tests pass: dissipative braking, release recovery, independent controls, clean scoring, foamball failure, seeded assist probability and cap, full entry/hold/exit at two peel rates, mirrored behind camera, and audio unlock/pause/mute/natural-end/exit/re-entry.
- GPU-backed Chromium replay uses a virtual standard DualSense through the actual gamepad input path. Down reduced speed from about 4.51 to 0.19 m/s; L1 held cover; release plus steering produced a scored clean exit. Prolonged keyboard stall caused foamball failure; restart and blur neutralization passed.
- Browser Web Audio state confirmed exactly one entry start, pause/resume without restarting, and stop on exit. The behind-surfer screenshot was inspected with the rider and tube opening visible. Evidence and repeatable script: `artifacts/barrel-pass/`, `artifacts/check-barrel.mjs`.
- Production build passes with the existing large-chunk warning. Full-suite run before the additional audio lifecycle test: 375/376 pass, with the existing `comparison inputs complete a drawn out bottom turn and face carve` failure in `surf-motion.test.ts`.
- Actual speaker output/mix and physical PS5 controller feel still need user playtesting. Browser source state is not proof of audible playback. No claim of exact KS camera/motion reconstruction.

## September 10: clearance, live height and wet-hand corrections

- Removed damage from the arbitrary normalized high/low lane and sideways heading alone. Lip danger uses metre clearance between a crouched head/chest proxy and the rendered roof/curtain cross-section; foamball danger starts at the drawn closure. Clear-space regression at a 9m face passes.
- Face-height and other shape-slider changes no longer silently stop the ride. The rendered lip and water-contact targets use the current wave geometry. Intentional timeline jumps still stop the old ride.
- L1/F first requests a reach. The imported humanoid crouches/leans and solves its rear palm toward the sampled inner wall; braking and line damping require measured palm proximity. Resistance is full within 3cm and fades to zero at 7.5cm. A dry hand has no braking effect. Feet remain constrained to the board and the target mirrors with stance.
- GPU browser check retained the same paused ride through 2m, 4.2m and 6m face edits. Palm gaps were approximately 0.04cm, 3.06cm and 4.61cm respectively. Force/clearance HUD values remain the last physics step while paused; they refresh on resume. Evidence: `artifacts/check-barrel-shape.mjs`, `artifacts/barrel-contact/`.
- Actual-rig tests cover both stance signs and all three heights, palm distance below 7.5cm and foot error below 1cm. Full suite before concurrent wipeout work: 384/385 pass; the existing drawn-out comparison-turn assertion remains failing. Production build and whitespace checks passed.
- Boundaries: clearance is a conservative pose proxy and unsigned cross-section proximity, not full rig-to-volume collision; hand resistance has an arcade magnitude, not hydrodynamic integration. The procedural fallback does not report a fake wet hand. Physical controller feel and speaker output are still unverified.
- Final browser replay exercised Down/L1, entry audio/camera, a scored exit and foamball failure, but did not finish the final restart/F/blur assertions: the HUD lost its active ride during concurrent live source changes. Do not treat that replay as a complete end-to-end pass; the standalone height/contact browser check passed.

## September 10: wide wall reaches and immediate head contact

- L1/F reaches left; R1/G reaches right; both opens both arms. On a natural right-hander R1 is the inner wall and L1 the curtain. Boost moves to L3/B and is suppressed while either arm-drag control is held.
- Removed drag-triggered compression and the whole-body crouch override. A reversible upper-body overlay opens the chest, leans from the ribs as needed, and reaches at approximately shoulder height. Pelvis, knees and planted feet retain the riding animation. The opposite arm cannot stretch across a large barrel or reach overhead to a distant curtain.
- Each hand measures its own fingertip proximity against its assigned live water surface; dry hands contribute no brake. Both wet hands add drag up to 1.5 times the single-hand maximum. Existing 3–7.5cm wet tolerance remains an arcade approximation.
- **Wall reach inspection**, below Barrel practice, provides paused L1, R1 and both-arm poses at the selected wave size. Resume returns to ordinary held-button control; inspection does not inject a persistent input.
- Head overlap with the formed falling lip now wipes out in the first physics step. Close misses and chest proximity still use the recoverable danger meter. This uses the existing conservative head proxy, not animated skull-mesh collision, and scales with live wave geometry.
- Default 4.2m/hollow-reef rear foamball pressure begins around 17m behind the pocket and reaches maximum near 20m. These are pressure thresholds, not a fixed instant-failure depth; height, hollow shape, speed and accumulated danger matter. Head impact is immediate independently of foam luck.
- Verification: 33 targeted control/contact/rig/barrel tests pass, including both stances, mirrored waves, dry-hand braking, full-sized V4 board lift, and unchanged hips/feet. Build passes with the existing chunk-size warning. Latest full-suite check: 432/433 pass; the older drawn-out comparison-turn assertion remains failing. Wide-arm poses were visually inspected in-browser; physical DualSense feel still requires playtesting.
- Final built-browser check: R1 on the right-hander reported an inner fingertip gap of 3.88cm; L1 on the left-hander reported 5.67cm. R1 on the left-hander correctly targeted the curtain, remained 1.39m short, and reported zero contact. Both-arm pose inspected with wireframe water showed wide reaches without a drag squat. No browser errors observed; the existing removed-PCFSoftShadowMap fallback warning remains.

## September 10: sustained lip contact (supersedes immediate head wipeout)

- Lip failure now requires more than 1cm overlap for 0.75 continuous simulation seconds. This applies to the existing head/torso proxies against the live roof/curtain cross-section, not a detailed animated-mesh collider. No physics engine or animation changes.
- A clear step resets the contact clock completely; separate grazes cannot accumulate. Pause preserves it without advancing. Leaving cover, taking off, raising the lip clear of the rider, and restarting clear it.
- Proximity provides a capped warning only. Foamball danger is accumulated separately, preserving closure pressure and seeded speed assists without allowing lip near-misses to produce phantom failures.
- Contact begins with “Brushing the lip” feedback. The HUD exposes `lipContactTime` and `foamDanger` for inspection; the fixed 120Hz simulation owns failure timing.
- 38 focused collision, barrel, aerial and audio tests pass, including 15-second near misses, sub-centimetre grazes, repeated separated contacts, sustained head/body overlap, 60/120/240Hz timing, live height changes, scoring and foamball failure.

## September 10: sideways Christ-air barrel reaches

- L1/F and R1/G now resolve walls from wave reflection and the current board heading, including a turn back toward the foam. Stance still does not invert the buttons.
- The arm overlay reselects the shoulder on the inside-wall side each pose instead of keeping a stale arm selection throughout a held reach. Both-arm reaches open laterally with hands within 15cm of shoulder height in the tested poses, slight elbow softness, and no drag-triggered squat. Feet and hips are unchanged.
- Raising the hands uses a bounded upper-body lean for inside contact; fingers still need measured water proximity to brake. A far curtain stays dry, with no stretched limbs or phantom braking. The 0.75-second lip collision rule is unchanged.
- Regression checks cover single/both arms, natural/goofy reflections, reversed heading while holding the reach, small/normal/large barrels, restoration, and contact-gated drag. The V4 both-arm silhouette was inspected in-browser from side and nose-on angles using wireframe water. Physical DualSense feel remains for user playtesting.

## September 10: cross-chest and folded-elbow correction

- The earlier barrel-only preview missed a higher, open-face case: the sampled water target could sit inward of the shoulder and pull the hand across the chest. Targets now stay in the outward half-space of the actual shoulder frame, with at most 12cm fore/aft adjustment and shoulder-level height.
- Dry/open-face reaches include the open hand length when setting their span. L1 + R1 uses that full span on both sides, with soft, nearly straight elbows and no added one-sided torso lean. Neither arm stretches its bones; pelvis and foot placement retain the ride pose.
- A two-arm hold no longer folds the arms to force both hands onto an arbitrary narrow cross-section. Braking still follows measured fingertip proximity with the unchanged 3–7.5cm tolerance. A sweep of narrow tubes and riding lines verifies that both hands can still make real contact when the wave fits the arm span.
- Added a **Reach location → Higher open face** option to Wall reach inspection, shared by L1, R1 and both-arm previews. Regression coverage now includes 144 authored single/both-arm poses across face lines, headings, wave reflections and heights, checking shoulder-side reach and elbow extension. The 0.75-second sustained lip-contact threshold is unchanged.
- Verification: 68 focused tests, production build and whitespace checks pass. V3 two-arm and V4 single/two-arm poses were visually checked from front/oblique angles with wireframe water to remove occlusion. The built preview showed the left arm staying outside its shoulder and both arms extended with soft elbows. Existing shadow-map fallback and large-chunk warnings remain; physical DualSense feel is not claimed as tested.
