# Four new geographical backgrounds

12 September 2026. Built into the running wave-lab game. These are reference-informed, authored 3D environments in the game's ride coordinates. Land contours, distances, building placements and reef depths are approximate; no surveyed terrain or photogrammetry is claimed.

## Explore

[Open the coastline atlas](http://127.0.0.1:5173/debug/reefs/?break=snapper&view=coast). Select any of the six locations. **Coast / islands** gives a view from the water, **Aerial** shows coastal layout, and **Dive** / **Seabed relief** inspect the reef. **Surf this break** opens the game with the optional coastal camera.

The game also has **Reef & coastline → Face the coast from the lineup** and **Camera → Coastal surf · scenery view**. The latter shows the coast during open-face riding and blends back to the existing close camera in barrels and aerials. The regular surf camera remains available.

## Built identity

| Location | Coast and background | Water and seabed |
| --- | --- | --- |
| Snapper Rocks | Curving Rainbow Bay sand, low Point Danger headland and memorial, a small angular basalt takeoff-rock cluster, Norfolk pines, promenade and varied apartment balconies/rooflines. | Sandy seabed, localized rock shelf, softer water clarity. |
| HT’s | Low coconut-fringed Sipora cove, white beach, dense coastal greenery, small village roofs and anchored channel boats. | Mottled coral platform, deeper outside water and exit channel; shallower terminal reef. |
| Desert Point | Tawny Bangko-Bangko hills with drainage folds, sparse scrub and palms, low coastal huts. | Long shallow reef, coral/sand variation, clear tropical water and shallower grower end. |
| Teahupoʻo | Connected steep Tahiti Iti ridges with incised gullies, forest mottling, low palm village and channel boats across a wider lagoon. | Steep fore-reef drop, shallow breaking shelf, deeper lagoon and channel. |

Coasts continue upstream and downstream beyond the near reef map so diagonal riding views retain land in the distance. The extension seam matches all 129 near-map edge samples per side.

Scenery is fixed in world space and independent of wave seed/time. Boats have a small idle bob. Repeated buildings, vegetation and rock parts use instancing; maps, geometry and materials are released when changing locations. The new locations have their own scenery support while their location-specific finales remain disabled.

## Reference evidence

The following still images were opened and visually inspected in the browser. They informed silhouettes, land cover, settlement scale and coast/reef relationships. No full reference ride was watched in this geography pass. Source images are reference only; none were downloaded or shipped as game textures.

- **Snapper:** [City of Gold Coast aerial](https://gchaveyoursay.com.au/snapper-rainbow/widgets/446146/photos/119370). Observed the concave golden beach, low headland, dense foreshore pines and varied apartments. Buildings and memorial are simplified authored landmarks, not replicas of each property.
- **HT’s:** [Jala Villas listing aerial](https://www.booking.com/hotel/id/jala-villas-hts-mentawai.html) showed a low, densely palm-covered coast, narrow pale beach, roofs in greenery and mottled turquoise reef. [HT’s Resort local description](https://www.htsresort.com/service/hts-lances-right/) provides location context around Katiet, South Sipora, West Sumatra.
- **Desert Point:** [Ryan “Chachi” Craig aerial in SURFER](https://www.surfer.com/culture/drained-at-desert-point). Observed dry tawny hills, sparse shrubs, scattered palms and huts above the reef. This is the chosen dry-season appearance, not a claim that the landscape is always brown.
- **Tahiti:** [France tourism imagery credited to Ben Thouard](https://www.france.fr/zh-Hans/article/liang-xian-ci-ji-de-da-xi-di-feng-lang-ti-yan/) showed steep forested ridges with dark gullies and a narrow low coastal fringe. [NASA Earth Observatory](https://science.nasa.gov/earth/earth-observatory/tahitis-heavy-waves-150079/) provides the offshore reef/lagoon context.

The user's wave brief remains the authority for game pacing and the desired challenges. Research informs place identity. Exact mountain heights, shore offsets, tree/building counts and reef depth values are provisional visual tuning.

## Visual review and limits

The four locations were inspected from coast cameras; Snapper, Desert and Teahupoʻo received additional revisions after those screenshots. Initial Tahiti peaks were too isolated/smooth and were replaced with connected ridges and gullies. Initial Snapper rock terrain was oversized/coarse and was replaced by lower authored rocks over a submerged shelf. A regression check caught and corrected an offshore-depth clamp caused by the initial rock formula.

The environment is a stylized first scenery pass: shore forms and silhouettes establish distinct locations, but close vegetation, building facades and terrain surfaces remain relatively simple. No AAA/photorealistic quality claim, surveyed geographic accuracy, mobile performance acceptance or physical-controller playtest is implied. Screenshots were inspected and emitted in the task; they are not saved image artifacts.

Terrain and rocks currently provide visual geography and water optics. They do not add rigid-body collisions, injury/currency penalties, realistic low-tide safety, a physically merged HT’s double-up or Teahupoʻo's dedicated paddle/drop/turbulence gameplay. Those remain separate work.

## Implementation

Actual source: `/Users/spirit/Documents/Codex/2026-09-06/can/outputs/wave-lab/src/`.

- `reef-topography.ts`: individual sand/reef/shore fields and lagoon/channel placement.
- `new-break-scenery.ts`: authored coastline landmarks, vegetation, settlements, rock cluster and inland terrain.
- `break-environment.ts`: geography integration, reef optics and resource lifecycle.
- `break-geography.ts`: shared descriptions, visual settings and primary reference pointers.
- `break-profile.ts`: independent scenery and finale support guards.
- `main.ts`, `reef-review.ts`: game/atlas selectors and coastal inspection cameras.
- `new-break-geography.test.ts`: finite fields, depth/land relationships, unique geography, support guards and resource disposal/reuse.

`geography/staged` and `geography/original` in this project are integration records. Future edits should begin in the actual game checkout.

## Final verification

- Production TypeScript/Vite build and **58 affected checks passed**: new geography/profile tests, existing reef/profile tests, camera, ride-finish and finish-actor placement. `git diff --check` passed. The existing large shared-chunk warning remains.
- Browser at 1422×800: inspected coast views of all four, Desert aerial layout, final riding camera frames for all four, live start/pause at Tahiti, original Cloudbreak island/J-Bay coast, and final Snapper graded headland/rock cluster. No error-level browser logs at the final check; an existing Three.js PCFSoftShadowMap deprecation warning remains.
- Final atlas coastal renderer counts: Snapper **12 draws / 97,606 triangles**, HT’s **17 / 189,686**, Desert **17 / 141,270**, Tahiti **49 / 208,834**. These are view-dependent complete atlas frame counts, not the whole active game budget.
- Final paused Snapper game diagnostic: **187 draw calls, 904,816 triangles, 53 geometries, 17 textures**, DPR 1.5. Its scenery inventory reports 103,924 triangles / 13 batches. The full game exceeds the graphics skill's advisory 750k desktop triangle target because it includes the existing detailed ocean/wave/particle workload; no 60fps or mobile claim is made. CPU/update numbers in a paused inspector are not a sustained active-play benchmark. A water/particle performance pass is still appropriate.
- No full game suite or release certification. The focused lifecycle tests observe actual geometry/material/map disposal and reuse across all four locations, not merely selector labels.

Visual scope assessment: background identity improved from no dedicated new-location scenery to four recognizable authored coast families. World layering and silhouettes are substantially better; close surface materials and repeated vegetation remain basic stylized work. Existing rider, wave VFX and HUD were reused. This pass does not establish premium/showcase status for the complete game.
