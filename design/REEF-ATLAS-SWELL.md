# Reef Atlas swell preview — 12 September 2026

Added optional **Swell lines** and **Pause swell / Resume swell** controls to the Reef Atlas. Enable with `?break=snapper&view=plan&swell=1`; location changes preserve the toggle and pause state. Dive and Seabed relief hide the surface preview.

The preview sends three-wave sets across the authored seabed. Depth controls travel speed and bending; shallow water brightens crests and produces trailing foam, with energy dissipating across the platform. Dry land blocks propagation. Snapper uses the same map orientation as the atlas terrain.

This is an illustrative preview over approximate game geography. It is not a measured swell model, forecast, or the playable wave. Direction, period, strength and breaking thresholds remain provisional visual tuning. The module can support a future location-selection scene; that screen has not been redesigned in this change.

## Implementation

- `src/atlas-swell.ts`: bounded first-arrival propagation on a 256 × 192 grid, computed once per enabled location. Float64 arrival times and settled cells prevent duplicate work from precision rounding (caught on Cloudbreak during browser testing).
- One two-triangle shader overlay; animation changes a time uniform without rebuilding geometry or the travel field.
- `src/reef-review.ts`: controls, URL state, location lifecycle, pause and view visibility.
- `src/atlas-swell.test.ts`: full-resolution coverage of all six breaks, land blocking, attenuation, deep-pass transmission and GPU resource disposal.

## Verification

- `node --import tsx --test src/atlas-swell.test.ts src/new-break-geography.test.ts src/reef-topography.test.ts`: 20 passed, 0 failed.
- Full-resolution field generation for all six breaks: approximately 0.5 seconds total in the local automated run (not a frame-rate benchmark).
- `npm run build`: passed; existing chunk-size advisory remains.
- `git diff --check`: passed.
- In-app browser: all six locations selected with swell enabled. Visual checks on Snapper, Teahupoʻo, Cloudbreak, Desert Point and HT’s. Toggle updates URL, disables pause when off; pause/resume changes state. Dive and Seabed relief retain clear terrain inspection. No console errors in the final test tab.
- Cloudbreak browser freeze reproduced, traced to duplicate propagation work, fixed, and reload/location switching verified after the fix.
