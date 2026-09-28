# Four new breaks — verification

> Historical wave-profile pass. The subsequent [geographical backgrounds pass](GEOGRAPHICAL-BACKGROUNDS.md) adds all four coastlines and reefs; scenery-pending notes below describe the earlier state. Gameplay limitations still apply.

12 September 2026. Tested against the existing modified wave-lab checkout; existing user changes were preserved. Final source changes cover profile/cue data, selection/loading, start/length controls, supported scenery/finale guards and heat venue/ID handling.

## Automated checks

- `npm run build`: TypeScript and Vite production build passed. Existing large-chunk warning remains (shared Three.js chunk exceeds 500 kB).
- `node --import tsx --test src/new-break-profile.test.ts src/break-profile.test.ts src/ride-finish.test.ts src/surf-heat.test.ts src/surf-lineup.test.ts`: **60 passed, 0 failed**, including nine new profile tests.
- `node --import tsx --test src/wave.test.ts src/surf-contact.test.ts src/surf-barrel.test.ts src/surf-camera.test.ts src/surf-super-air.test.ts src/reef-topography.test.ts`: **75 passed, 0 failed**.
- `git diff --check`: passed. Many game files were already untracked/modified; this is not a clean-checkout or whole-game regression claim.

Coverage includes directions/default relative lengths, unsupported negative starts, seeded variability, continuity at section boundaries, monotonically increasing/invertible peel travel, finite wave geometry, shared surface/contact agreement, existing finish and heat behavior, camera/barrel/cue regressions and existing reef sampling. No tests were weakened.

An independent bounded code review found an unsupported `?finish=1` invitation on new breaks. Creation is now gated by finale support and switching to an unsupported break removes the invitation.

## Browser evidence

Used the running game at `http://127.0.0.1:5173` in a separate Codex browser tab with authored surfer, graphics 5, r186 lighting and water 5. Inspected the rendered canvas and UI in this session. Screenshots were emitted in the task, not saved to files; no full release screenshot harness was run.

- Snapper URL loaded with right-hand direction, length 420 and standard start. At 5%, the readout showed the opening barrel (13.4 m/s, 4.7 m for seed 1); at 20%, the open wall (9.1 m/s, 4.2 m). Rendered rider and wave were visible.
- HT’s selected as a right, length 240. At 28%, the double-up section showed 13.7 m/s and 5.5 m for seed 1. Profile identity survived selection.
- Desert Point selected as a left, length 540. Seed 1 rose from 4.4 m at 85% to 8.8 m at 100%, with pace increasing from 14.3 to 17.0 m/s. Rendered growing face inspected.
- Teahupoʻo selected as a left, length 120, minimum editable length 80. At 45%, the sustained slab readout showed 12.5 m/s and 4.7 m for seed 1.
- Live start and pause exercised for all four profiles. Rider readouts showed finite speed and face contact. Teahupoʻo reached the grounded 100% boundary at roughly 8.4 seconds without steering; restart and pause then returned to an early ride state. **This exposes the pending challenge gap:** reaching the boundary does not require the planned paddle/drop/barrel skills.
- Browser error logs were empty when checked. No rendering error overlay appeared in inspected frames.

## Limits

No full suite, physical-controller acceptance, sustained turn/tube combinations, measured frame-rate profile or release certification. The tests do not establish that all four/five Desert Point turn windows are reachable at human input pace. New scenery, below-sea-level drawdown, rock/reef collision, reef penalties, a physically merged HT’s double-up, Teahupoʻo’s skill-based paddling and dedicated turbulence forces remain pending. Existing body/board animation is reused.

Text research used local/official sources and explicitly separated user requirements from provisional tuning. Linked reference footage is queued, not watched. New locations must receive an aerial/video study before visual-likeness claims.
