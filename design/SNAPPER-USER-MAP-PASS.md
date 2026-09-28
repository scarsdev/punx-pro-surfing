# Snapper–Coolangatta–Kirra: supplied-map reconstruction

Implemented 2026-09-12 in `/Users/spirit/Documents/Codex/2026-09-06/can/outputs/wave-lab`.

## Reference and method

The user's supplied `Screenshot 2026-09-12 at 11.19.55 am.png` is the controlling reference for this pass. The displayed aerial was normalized to **2048 × 829** and manually traced. No satellite image was baked into a game texture. `src/snapper-map.ts` retains the source pixel coordinates, a reversible uniform-scale/rotation transform and the named landmark anchors.

The transform fits the existing game ride length. Equal map distances along either image axis remain equal game distances: bays and landmarks are no longer independently shifted or stretched. This preserves the supplied image's proportions while keeping the existing 420-unit prototype ride. This is a trace of the supplied image, not a surveyed metre-scale coastline.

## Corrected features

- Snapper's northern rock fingers now occupy the tip of the Point Danger peninsula. Its east-facing coastline wraps around the headland instead of continuing as a straight strip.
- Rainbow Bay is compact. Greenmount lies about one-third of the way from Snapper to Kirra, substantially earlier than the previous halfway placement.
- Coolangatta is the larger concave bay, with a broad sand beach, back-beach park and coastal road. Rainbow Bay has a narrower beach.
- Kirra's Big Groyne uses the aerial's root-to-tip vector, angling offshore and back toward Snapper. A short landward rubble toe joins the shoreline.
- Greenmount, Kirra Point and Point Danger retain open green headlands. Marine Parade and the Rainbow Bay residential street pattern follow the map's arrangement. The Captain Cook memorial moved onto Point Danger.
- The atlas Snapper plan faces the same way as the image: Snapper right, Kirra left. Terrain mirroring and water-map handedness stay aligned. Added a panel toggle for an unobstructed comparison.
- The optional Snapper coastal camera is elevated above the relocated rock fingers. Other locations and the normal surf camera keep their existing behavior.

Individual buildings, road widths, tree placements, rock microgeometry, elevations and underwater contours remain simplified scene authoring. The image does not provide surveyed heights/depths. This pass changes geographic rendering; it does not add rock collision or change wave-section behavior.

## Verification

- Production build: `npm run build` passed. Existing large bundle warning remains.
- **57 tests passed, zero failed:** new-break geography, reef topography, both break-profile suites and surf-camera tests.
- New map checks cover equal scale in both image directions, coordinate round trips at three ride lengths, Greenmount's relative placement, the groyne's angle, known land/water samples, broad sandy beach versus headland vegetation, and underwater surf-lane continuity.
- Existing checks continue to cover Teahupoʻo/Desert geometry, HT’s boats, environment resource disposal, profile behavior and camera framing.
- `git diff --check` passed.
- Live browser inspection: north-oriented Snapper plan against the supplied map; takeoff rocks/Point Danger close-up; main V4/V5 game at seed 1, paused coastal view. The main view revealed rock occlusion, prompting the final camera elevation adjustment. No errors in inspected atlas/game logs.
- Final atlas plan: **31 draws / 225,284 triangles / 2,025 scenery pieces** at the inspected viewport. Scene counts depend on camera frustum.
- Full-game inspection before the final camera framing adjustment reported 217 draws / 1,253,206 submitted triangles, including the existing wave/water/render passes. This is not a running-frame-rate certification; the scene remains above the graphics skill's advisory 750k triangle target.

[Review the traced plan](http://127.0.0.1:5173/debug/reefs/?break=snapper&view=plan). Select **Hide panel** for the full coast.
