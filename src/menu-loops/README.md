# Menu background loops

Pre-rendered, seamless video loops for the front-end screens (home, tour hub,
rankings, standings, event draw…). Each scene is a three.js scene rendered
offline from a periodic clock, then encoded to a small H.264 MP4 with
`tools/menu-loops/capture.mjs`. The look: dreamy late-90s CG paradise —
saturated cobalt skies, clear turquoise water with caustics and star
sparkles, deep lush greens, warm sunlight and halation — but crisp: soft focus
and chromatic aberration are off (the user saw them as a blur filter, Oct 2026).
Film grain is NOT baked (it would bloat the video); the menu adds it live.

## Authoring

- Live preview: `/debug/menu-loops/?scene=<id>` (space pauses).
- Look-dev stills: `node tools/menu-loops/still.mjs <id> <outdir> 0,60,120`
  (`POST=softFocus:0,bloom:.1` overrides numeric post settings, also for capture.mjs)
  (env `PORT`, `W`, `H`, `SS`; `VIEW=refr|mirror|caustics|raw` dumps a buffer).
- Seam proof: `node tools/menu-loops/seam.mjs <id>` renders t=0 and
  t=duration; the mean difference must be < 0.5 (it is ~0.005 when correct).
- Publish: `node tools/menu-loops/capture.mjs <id>` renders a near-lossless
  master to `artifacts/menu-loops/<id>.mkv` (git-ignored), then encodes
  `public/assets/menu-loops/<id>.mp4` (1920x1080 H.264, CRF 32; busy scenes get
  a higher CRF in `SCENE_CRF`) + `<id>.jpg` poster. Re-encode without
  re-rendering: `ENCODE_ONLY=1`. Budget: ≤ 8 MB per loop, ~5 MB typical (enforced by
  `src/menu-loop-backdrop.test.ts`).
- The dev server for capture should run with `tools/menu-loops/vite.capture.config.ts`
  (HMR off), so edits elsewhere never reload a page mid-render.
- Gallery of every published loop: `/debug/menu-loops/gallery.html`.

## In the game

`src/menu-loop-backdrop.ts` plays the videos behind the front end: home,
tour hub and live rankings (`game-front-end.ts`), season standings and event
draw (`tour-results.ts`). Each screen draws from its set in
`MENU_LOOP_SETS`; `?menuLoop=<id>` forces one, `?backdrop=beach` brings back
the live beach stage. Film grain is a live CSS layer; reduced-motion users get
the poster until they press ANIMATE BACKGROUND on home.

## Scene contract (`kit.ts` → `LoopScene`)

A builder `(ctx) => Promise<LoopScene>` registered in `scenes/index.ts`.
`update(t)` must be a pure function of `t ∈ [0, duration)`; anything that
moves must be periodic in `duration` (`loopSin`/`loopCos`). Camera motion is
expected (slow float, orbit, truck or glide). A glide is seamless only when
everything the camera sees repeats every `PERIOD` metres along the travel
axis and the camera travels exactly `PERIOD` per loop:

- ripple tile (`waveSpectrum({tile})`) must divide `PERIOD`; pass
  `glitterWrap:true` to the water look;
- texture coordinates must repeat (use `sweep(...,{vAlongZ:true})`, texture
  repeats whose period divides `PERIOD`, triplanar `scale*PERIOD` integer);
- noise that varies along the axis must be sampled periodically (see
  `pn()` in `lazy-river.ts`);
- copy one period of props and clone it every `PERIOD` (`repeat()` there);
- the sky dome follows the camera (`sky.mesh.position.copy(camera.position)`),
  clouds are camera-relative already;
- the shadow light/target move exactly with the camera (no texel snapping).

## Kit

| file | what |
|---|---|
| `waves.ts` | `waveSpectrum()` periodic ripple field (space+time); `period:{x,z}` (null = continuous axis: no boxy lattice interference when big waves sit on a small tile); `rng(seed)`; `WAVE_GLSL` |
| `caustics.ts` | `createCaustics()` physically refracted caustic texture (tiled, or `window` over just what the camera sees for thin filaments and continuous spectra); `withCaustics(mat, causticUniforms(...))` lights a MeshStandardMaterial with the caustic net under water (and optional bounced shimmer above: `reflect`) |
| `water.ts` | `waterMaterial(spectrum,time,look,sun)` mirror + refraction + Fresnel + HDR glints + `glitter` sparkles; `reflectivity<1` keeps the floor visible at grazing angles; `env` (from `skyCube()`) reflects the sky along the true reflected ray, for open water |
| `sky.ts` | `createSky()` cobalt gradient, HDR sun (or striped `retroSun`), raymarched cumulus (`clouds`) |
| `post.ts` | bloom, star sparkles (`stars`, `starThreshold`, `starLength`), halation, soft focus and aberration (both off by default), ACES, saturation, split tone, vertical tint, vignette |
| `palm.ts` | `createPalm()` hero coconut palms (leaflet geometry, sway, translucency); `swayUniforms()`, `swayPatch()`, `translucentPatch()` |
| `plants.ts` | `shrubGeometry()` (optional hibiscus flowers), `grassGeometry()`, `fernGeometry()`, `scatter()`, `plantMaterials()`, `plantMesh()` |
| `rocks.ts` | `rockGeometry()` displaced boulders/cliffs (`strata` for layered cliffs), `rockMaterial()` triplanar (`/assets/terrain/textures/rock_face_03.webp` is warm tan; `seaside_rock` is near-black) |
| `shapes.ts` | `samplePath()`, `sweep()` profile-along-path meshes, `roundProfile()` |
| `kit.ts` | `texture()`, `canvasTexture()`, `sunLight()`, `skyEnvironment()` (ambient without the sun), `skyCube()`, `loopSin/loopCos` |
| `scenes/teahupoo-reef.ts` | Teahupo'o: the game's living-reef bed (coral-reef-bed.jpg) and real Tahiti Iti heightfield, beach + palms, rainbow (beach) or the reef edge from above (top) |
| `motes.ts` | drifting, twinkling motes of light (fade with distance; they take no fog) |
| `waterfall.ts` | looping waterfall: streaky curtain, droplet glitter, splash, foam, mist |
| `marble-columns.ts`, `stepping-stones.ts`, `scenes/forms.ts`, `scenes/falls-kit.ts` | Corinthian columns, stone slabs, rounded/plaster/mosaic forms, cliffs/arches/terrain |

The stage renders, per frame: caustics → mirror (water hidden) → refraction
colour+depth (water hidden) → main HDR (2× supersampled) → post. Water
meshes all sit at `water.level`.

Typical numbers that read right: sun intensity ~3 with an HDR sky sun of
~40–60; `environmentIntensity` .5–.8; water `absorb` ~(.3,.07,.04) for clear
pools, `reflectivity` ~.45 for low cameras; post `saturation` 1.3–1.45,
`stars` .5–.8 with `starThreshold` ~3, `halation` .3–.5, `softFocus` ~.3.
