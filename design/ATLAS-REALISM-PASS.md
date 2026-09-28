# Atlas natural-material pass — 12 September 2026

## Scope and outcome

The user asked to reduce the Atlas's computer-game appearance. This is an Atlas-only naturalistic presentation pass. The six authored swell routes, power sections, bathymetry, reference coastline and landmarks remain unchanged. Shared scenery factories retain their original default appearance for gameplay; the Atlas opts into denser vegetation and varied Snapper architecture.

Changes:

- Shared asymmetric, multi-lobed broadleaf crowns replace single pebble-shaped shrubs. Coastal vegetation is denser, while existing park, land and creek reservations remain in force.
- Snapper has street-aligned building assemblies, mixed low-rise roofs and setbacks, quieter wall colours, courtyards and small garden trees.
- Ground, sand, foliage and built surfaces use distinct material treatments. Texture is anchored in world coordinates, with broad colour variation and finer surface relief rather than screen-space grain.
- The existing depth/refraction optics get restrained seabed mottling and less uniform shoreline froth. Wet sand has a darker transition.
- One static 2048-pixel directional shadow map grounds scenery. Shadows refresh on location/view changes, not every animation frame. The sky fill stays broad and neutral. No bloom, vignette or post-processing passes were added.
- The ocean plane extends beyond overview framing. Mainland locations continue the existing terrain field beyond the inland cutoff; Cloudbreak never receives this mainland extension.
- Borrowed materials/geometries are restored before environment replacement. Only presentation-owned materials, canopy geometry and the inland mesh are disposed by the new layer.

## Validation

30 checks passed across atlas-presentation, atlas-swell, reef-topography and new-break-geography. The production build passed with the existing large-bundle warning. Browser inspection covered all six locations with running swell, Snapper plan, tropical aerial views, Teahupoo dive and seabed relief. The final fresh verification tab reported no JavaScript/shader errors. Initial shader errors were found visually and fixed before final validation.

Observed renderer samples (normal frames, not the occasional shadow refresh):

| View | Draws | Triangles | Geometries | Textures |
|---|---:|---:|---:|---:|
| Snapper plan, baseline | 33 | 302,468 | not captured | not captured |
| Snapper plan, final | 36 | 482,236 | 30 | 4 |
| J-Bay aerial, final | 209 | 454,588 | 14 | 4 |
| Cloudbreak aerial | 58 | 402,228 | 40 | 4 |
| HT's aerial, before inland extension | 45 | 481,462 | 19 | 4 |
| Desert Point aerial, before inland extension | 26 | 339,054 | 16 | 4 |
| Teahupoo relief, final | 186 | 708,516 | 24 | 4 |

Inland extension adds one draw and 7,680 triangles when visible. Desktop DPR remains capped at 1.5. Counts are visible renderer.info samples, not an FPS or GPU-time benchmark. Mobile performance and automated canvas pixel metrics were not measured. No downloaded/generated images or external models were used.

## Visual assessment and remaining limits

The skill's three calibration images were inspected. Scores below assess the Atlas, using the reef as the focal subject, channels/rocks as spatial constraints, and view controls as interactions. Snapper is the captured before/after baseline; other locations were inspected after, without an invented numeric baseline.

| Category | Before | After | Evidence |
|---|---:|---:|---|
| Art direction | 1.5 | 2 | More restrained surfaces and consistent aerial lighting |
| Focal reef / coast | 2 | 2 | Established traced geography; primitive landmark rock silhouettes remain |
| Spatial constraints | 2 | 2 | Channels and groyne remain readable and unchanged |
| Interactions | 1 | 1 | Existing functional debug controls retained |
| Environment | 1 | 2 | Clustered canopy, roof variety, courtyards and continuous inland backdrop |
| Materials | 1 | 2 | Distinct ground/foliage/built surfaces and depth-aware reef optics |
| Lighting | 1 | 2 | Directional contact and cast shadows with broad fill |
| Motion | 2 | 2 | Authored peeling sets retained and checked while running |
| UI | 1 | 1 | Still a review panel, not the later location-selection product screen |
| Performance evidence | 1 | 2 | Renderer resource counts, bounded shared geometry, lifecycle checks and build |

This is not a claim of photorealism or a premium-release certification. The remaining visual limits are simplified rock/building assets, regular settlement spacing, some coarse mountain joins, and procedural ground/reef patterns. A photographic level of likeness needs site-specific surface references and more detailed landmark assets; the review UI also remains intentionally unfinished as a location-selection screen.
