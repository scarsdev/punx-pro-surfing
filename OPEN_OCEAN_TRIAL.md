# Distant ocean preview — 27 September 2026

Source reference: user-supplied self-contained HTML for https://agnt.gg/creation?id=GI0teSgy. This trial adapts its JONSWAP/independent-swell spectrum and Stockham inverse FFT approach into Breakwater's renderer. It does not load the external page at runtime.

## Try it

Select **Dev tools → Look → Water rendering → Distant ocean → Spectral ocean · preview**. This selects water model B. **Inspect open ocean** provides a comparison camera. Choose **Current water** to revert. Ordinary URLs remain on the original distant water; `ocean=spectral` opts in.

**Ocean tuning** provides custom wind speed (0–25 m/s), wind direction, swell size and direction, fetch (10–300 km), surface detail, and wind-patch variation. Follow game wind is on by default; disable it to use the custom wind dials. Changing a dial enables the spectral preview. Reset restores the preview defaults. Tuning is encoded in the URL and is not saved as a global gameplay preference.

## Integration boundary

- Three 128-square bands: 607 m, 97 m, and 17 m; rotated short-scale sampling and drifting patches break up the small repeated pattern.
- Long waves displace the existing ocean mesh; medium/fine waves contribute filtered surface normals. Displacement fades before the coarse horizon geometry. Unresolved far-field slope energy becomes roughness.
- The effect blends in 25–125 m offshore of the sampled main-wave boundary and at 12–28 m seabed depth. Visible secret-wave geometry gets an additional exclusion margin. Pools are excluded.
- Main/secret breaking-wave materials, foam, reef optics, surfer contact, scoring, controls and physics stay on their existing paths. Existing game lighting, weather, sky, camera tools and playback remain authoritative.
- This is not a full port of the reference renderer: it does not include its separate atmosphere, bloom, horizontal choppy displacement, Jacobian whitecaps or independent camera/time system. Surface detail changes normal strength; it is not presented as the source's geometric choppiness dial.
- Render state is restored after simulation; textures allocate lazily and release when reverted. Context restoration clears resources and permits recovery. Shader/device failure falls back to current water.

## Verification and limits

- 13 focused tests pass: query isolation and bounds, deterministic conjugate spectra, band limits, wind/swell/fetch response, unchanged wave shader, paused-frame reuse, custom-wind propagation, render-state restoration, failure fallback and disposal.
- TypeScript and Vite production build pass; existing large-bundle warning remains.
- Live browser comparison at J-Bay: current and spectral water at matching time/camera, custom wind and swell changes while paused, live frame progression (444 computed frames observed), revert to zero allocated targets, reset removing tuning URL parameters, plus reef and surf camera inspections. Runtime shader reserved-keyword issues were fixed; no new shader errors observed afterwards. Existing Three.js PCFSoftShadowMap deprecation warning remains.
- New simulation: 48 small offscreen passes per evolving frame, five targets, approximately 1.5 MiB texture storage. This is a pass/storage estimate, not a GPU frame-time benchmark. Paused frames are reused unless spectrum settings change. No frame-rate target or all-device performance claim is made.
- React Doctor was attempted as required by the improvement skill but could not reach the package registry (DNS ENOTFOUND). This is a plain Three.js project; local tests/build and live shader checks supplied validation.
- Visual review is still an opt-in trial. All six locations and maximum wind values have not undergone full live gameplay acceptance testing.

Screenshots in the companion implementation folder: `before.png`, `after.png`, `controls.png`, `moving.png`, `reef-check.png`, `surf-check.png`.
