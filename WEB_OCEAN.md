# Water model E: web-ocean (18 October 2026)

E is model C (photographic water: Clearwater optics, real whitewater) with everything
web-ocean (https://github.com/Noniv/web-ocean, MIT; see `THIRD_PARTY_NOTICES/web-ocean.md`)
draws: its ocean on the sea around the waves, its sky and clouds, and its picture. It is a
separate model so it can be compared with C and D without changing them. Pick **E · web-ocean**
in the water model menu (dev panel or pause menu), or add `waterModel=e` to the URL.

web-ocean is a WebGPU renderer with its own engine. E ports its shaders to WebGL2 inside the
game's renderer. The look was checked against web-ocean itself, rendered headless at the same
sun elevation, camera height and heading.

## What it does

- **Sea** (`web-ocean-spectrum.ts`, `web-ocean.ts`): web-ocean's Tessendorf FFT, six
  256-square cascades from 1103 m down to 0.26 m. The spectrum is a fetch-limited JONSWAP wind
  sea with Donelan-Banner spreading plus a narrow 1.8 m swell, with capillary dispersion and
  choppy displacement. The cascades evolve and are transformed every frame (25 raw WebGL2
  passes, all six cascades in one field), into one mip-mapped array per cascade: displacement,
  Jacobian, slopes and second moments of the slopes.
  - On a light day this is web-ocean's own sea: a 7 m/s wind sea over 90 km plus a 1.8 m swell,
    running toward the shore (Hs about 2.1 m offshore). A stronger local wind, or a break's
    trades (`trade-winds.ts`), raises the wind sea and turns it to its heading. Lefts mirror it.
- **Whitecaps**: foam raised where the summed Jacobian folds, decaying (0.22/s), drifting
  downwind and breaking into streaks as it ages. It lives in two world-space clipmaps
  (128 m and 1 km) ahead of the camera, with web-ocean's procedural bubble and streak texture.
- **On the water** (`web-ocean-shader.ts`): the flat sea mesh carries the cascades it can
  resolve as geometry in deep water offshore of the surf sheet (the same water as D's). All
  flat water takes the six cascades' slopes with LEAN roughness, including each wave sheet's
  flat water so the seams match. On the deep open sea it also takes web-ocean's light:
  - the anisotropic sun glitter with Smith masking;
  - the sky reflection tilted toward the facets a low eye sees;
  - the turbid blue-green water body;
  - light through backlit crests;
  - its foam.

  Wave faces, the surf zone's seabed optics and whitewater stay C's.
- **Sky** (`web-ocean-sky.ts`): Hillaire-style atmosphere lookup tables with marine haze, two
  cloud layers (broken low cumulus at 1.5 km, a fibrous altostratus deck at 4.5 km) and the
  sun's disc. It is drawn on the game's sky dome by day, so the reflection probe and the
  scene's environment see it too. The sun stands where the game puts it (`sun-position.ts`).
  - Cloud cover is web-ocean's 40% (with its thin deck) on a clear day, and the weather's
    cover beyond that.
  - The sunlight on E's sea comes through the same air (computed on the CPU) and is dimmed
    when a cloud crosses the sun.
  - By night (Moonlight) the game's sky returns, since web-ocean has none.
- **Picture** (`web-ocean-picture.ts`, in `clearwater-glare.ts`): web-ocean's 8-level bloom,
  exposure 1.35 (times the time of day's exposure), a slight vignette, its cool white balance,
  desaturated glints and AgX tone mapping. These replace the game's glare and tone curve.
  Golden hour keeps the game's warm grade in place of the cool balance (the user's call; both at
  once cancelled most of the gold).
- E replaces the distant-ocean trial while it runs. Choosing it compiles its code into the
  water and the sky dome; switching away releases everything.

## Limits

- **Texture units:** E's water programs sample exactly 16 textures, the fragment limit. C's
  water sits at 14 on a wave sheet with the sun's shadow map and the see-through copy, and E
  adds its two arrays. Any new sampler in the water shaders stops E compiling (and D on the
  sheets near it). If that happens the game drops back to C and the water model status says so.
- **Geometry:** the sea's geometry is the game's 10 m sea mesh, which also carries the
  game's own swell lines and reef draw-down. web-ocean's 17-level CDLOD mesh (6 cm near the
  camera) is not ported, so the swell and wind sea read through shading more than silhouette
  up close. All six cascades are in the shading.
- **Cost:** in headless Chrome at Temae (golden hour), about 16 fps against C's 20–24. The GPU
  memory is about 110 MiB: 32-bit FFT fields, the cascade array and two 1024² foam arrays.
- **Not included:** web-ocean's free camera, height probe, settings panel, and its GPU timing
  and screenshot hooks.

## Review hooks

- `__breakwaterDev.webOcean()` returns the sun, E's sunlight, the sea state, each cascade's rms
  height, slope and folding, the significant wave height and the foam cover. It reads the GPU
  back, so it stalls a frame.
- `__breakwaterDev.webOcean({eoFoamShade:[...], eoUnresolved:...})` sets E's uniforms live.
