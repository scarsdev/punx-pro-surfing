# Wave closeout and next-wave entry

Completed, grounded rides now carry through a 9-second local closeout and rolling whitewater run-out, followed by a 0.65-second fade to black. The incoming wave and its existing paddle-entry state are loaded under black, then revealed over 0.85 seconds. There is no return-to-lineup paddle journey. A 2.5-second paddle lead-in supplies real stroke effort during the reveal; retreat input overrides it and the normal pop-up remains player-controlled.

Reaching the end upright never requires a final air. Teahupoʻo offers its final super air as an option; if attempted, the existing PERFECT landing rule still applies. The existing barrel whitewater keeps pushing shoreward through the run-out, with the same pooled billows, spray, shader, lighting and depth blending. The original wave mesh and barrel whitewater emitter continue unchanged throughout the runout. The surfer follows that same travelling surface at its green leading edge while the peel closes out behind them. The gameplay camera retains its original offset and follows the surfer. No replacement foam mound or particle redistribution is used.

At the three-minute horn, a wave already caught (including its pop-up) remains playable until its natural end or a wipeout. Landing an air does not end that final wave. The HUD shows “LAST WAVE · FINISH YOUR RIDE”; uncaught paddle entries cannot start another wave after the horn.

The wave is banked once when the ride ends. The heat clock continues during closeout and fades. If the horn has sounded by the opaque handoff, the existing heat is sealed and the post-heat judging scene opens. Otherwise the same heat starts its next wave. Free surf retains its existing untimed loop.

A broadcast lower-third displays the surfer name and last published wave score out of ten through the run-out and next-wave approach. It has no judge-card input. The existing judges and individual cards remain confined to the post-heat report. Pausing freezes gameplay, fade and score-banner lifetime; manual restart clears the transition.

The whitewater is an arcade presentation in shoreward wave coordinates, not a new shallow-water physics simulation. Cloudbreak remains an offshore reef; no new beach was introduced.

## Verification

- Production TypeScript/Vite build passed (existing bundle size warning).
- 39 focused closeout, heat, finale and takeoff tests passed, including the opaque handoff, unchanged heat accounting and runout contact on the original travelling wave at 2/4/6 m.
- Local production preview: Snapper's three-second runout shows the original wave and whitewater behind the visible surfer on the green leading edge.
- Local next-wave checkpoint: visible paddling surfer at PEAK, incoming wave 22 m away, stroke power 4.3 and advancing stroke time; previous wave score remains visible without judges.
- Public tunnel loaded the new game bundle, but its character animation asset failed twice; local production assets loaded successfully.
- Developer tools > Tests > Animation replays & poses includes replay and inspection buttons. The horn preview is disabled in free surf/career play; it creates a disposable debug heat on the test origin.

## Existing-wave runout correction — 2026-09-21

The custom closeout body and particle redistribution have been removed. Runout no longer flattens the original wave, suppresses its foam, or disables its existing spray. Board contact is sampled from the same original travelling wave used for rendering.

The opaque handoff still releases the old carrying state before initializing the next rider pose, selects peak entry and resets the following camera under black. Optional `inspectCloseout=1` adds replay/checkpoint controls to the actual Free Surf route; normal URLs have no inspection overlay.
