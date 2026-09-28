# Geography second pass — implementation and verification

Completed 2026-09-12 in `/Users/spirit/Documents/Codex/2026-09-06/can/outputs/wave-lab`.

## Changes

- **Teahupoʻo:** replaced the straight reef strip with an outer corner turning toward Havae pass, a broad shallow platform, a deeper shoreward lagoon and the opposite reef across the pass. The pass leads into the river-mouth basin. Added a carved Fauoro/Ti'i Rahi creek, a PK0 carpark with eight vehicles, the coastal approach road, a pedestrian bridge and dark pebbly shoreline. Extended the bathymetry/refraction field inland to cover the creek and widened the mountain drainage valley to remove intersecting-bank artifacts.
- **Snapper:** replaced the isolated takeoff boulders with a connected weathered rock platform and three fractured slab fingers, with submerged clefts and a lowered apron that exposes the rock. Rounded Greenmount separates Rainbow Bay from Coolangatta Bay partway along the ride. Added Kirra Point's Big Groyne farther down the coast, using interlocking armour stone and a narrow crest. Building placement leaves both headlands clear.
- **HT’s:** added four individually placed small canopy boats in deep water outside the surf corridor, with varied headings, scales and gentle bobbing. Retained the existing cove, reef and channel boats.
- **Desert Point:** changed the straight ribbon to a long, asymmetric fringing platform with several convex shoulders and variable width, pinching toward the grower. Removed the false deep inner lagoon/transverse channel treatment. Existing dry Bangko-Bangko hills and coastal village remain.

These are authored, reference-informed geographic approximations. Detailed elevations, coastline compression, reef dimensions and boat placements are scene tuning. This pass does not alter wave physics or add rock collision, new Kirra barrel behavior or Teahupoʻo's future paddling/takeoff challenge. The user’s “huge caves” describes Kirra barrels, not literal caves in the groyne.

Sources and directly inspected aerial references: [reference decisions](GEOGRAPHY-SECOND-PASS-REFERENCES.md).

## Verification

- `npm run build` — passed TypeScript and Vite production build. Existing large-chunk warning remains.
- `node --import tsx --test src/new-break-geography.test.ts src/reef-topography.test.ts src/break-profile.test.ts src/new-break-profile.test.ts src/surf-camera.test.ts` — **54 passed, 0 failed**.
- New regression checks cover the deep connected Teahupoʻo pass, its bounding platforms, wet creek/dry banks and parking separation; Desert's continuous shallow variable-width shelf; ordered Snapper landmarks and exposed rock apron; HT’s boat depth, corridor clearance and bounded bobbing.
- Existing tests cover terrain/map lifecycle, resource disposal when switching all four locations, profile behavior and camera framing.
- `git diff --check` — passed.
- Browser visual inspection in the live Reef Atlas: Teahupoʻo reef plan and creek/carpark; Desert Point reef plan; Snapper takeoff and Kirra groyne; HT’s aerial and water-level lineup view. Screenshots were emitted in the task. Inspection prompted fixes to buried/flat Snapper slabs and overlapping creek-bank terrain.
- Browser smoke/visual inspection in the actual game at `surfer=authored&graphics=5&look=r186&water=5&camera=coastal`, all four locations, seed 1. No errors in the inspected atlas/game browser logs. These were paused visual checks, not a completed ride or a gameplay-performance certification.
- Representative final atlas scene counters: Snapper takeoff **38 draws / 115,900 triangles**; Kirra groyne **15 / 107,186**; Teahupoʻo creek **22 / 259,548**; Desert plan **24 / 178,822**; HT’s lineup **45 / 186,730**. Frustum-dependent counts, excluding the full playable wave pipeline.
- Full-game Teahupoʻo paused coastal view: **187 draw calls / 1,389,046 submitted triangles**, DPR 1.5; reef inventory **569,402 triangles / 197 batches**. This remains above the graphics skill's advisory 750k scene target. It includes the existing wave, water and additional rendering passes. No running-frame-rate claim is made; performance profiling remains separate.

## Review views

- [Teahupoʻo reef plan](http://127.0.0.1:5173/debug/reefs/?break=teahupoo&view=plan)
- [Teahupoʻo creek and carpark](http://127.0.0.1:5173/debug/reefs/?break=teahupoo&view=creek)
- [Snapper takeoff rocks](http://127.0.0.1:5173/debug/reefs/?break=snapper&view=takeoff)
- [Kirra Big Groyne](http://127.0.0.1:5173/debug/reefs/?break=snapper&view=groyne)
- [HT’s lineup boats](http://127.0.0.1:5173/debug/reefs/?break=hts&view=lineup)
- [Desert Point reef plan](http://127.0.0.1:5173/debug/reefs/?break=desert-point&view=plan)

Landmarks use the shared bathymetry coordinates. The atlas uses canonical handedness to make geographic comparison stable; the playable right-handers mirror that coordinate frame. New landmark geometries/materials are owned and disposed with their location.
