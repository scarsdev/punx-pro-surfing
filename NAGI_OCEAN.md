# Water model D: NAGI open ocean (6 October 2026)

D is model C (photographic water: Clearwater optics, real whitewater) with the open-ocean
surface of NAGI ocean study (https://github.com/NoxelWork/nagi-ocean-sim, MIT; see
`THIRD_PARTY_NOTICES/NAGI.md`) on the sea around the waves: behind them, between them and
along the shore. Pick **D · NAGI ocean** in the water model menu (dev panel or pause menu),
or add `waterModel=d` to the URL.

## What it does

- **Sea state from the game's wind** (`nagi-ocean-spectrum.ts`): NAGI's JONSWAP spectrum in
  three 256-square FFT cascades (1024 m, 96 m and 9 m tiles). Light wind leaves a gentle
  background sea running toward shore (about 0.4 m, smooth between longer waves; short chop
  needs a local wind). Windy builds a 1.2 m wind sea and a storm about 3 m, heading
  downwind.
- **GPU simulation** (`nagi-ocean.ts`): NAGI's evolve, FFT and blend passes at 30 Hz with
  frames in between blended, plus its whitecap history (a 400 m window ahead of the camera).
  It allocates when D is chosen and releases on a switch away. A device without float
  render targets keeps C.
- **On the water** (`nagi-ocean-shader.ts`): the flat sea carries the long cascade as real
  geometry in deep water offshore of the surf sheet (the same boundary as the distant-ocean
  trial). All flat water, including each wave sheet's flat water so the seams match, takes the
  three cascades' normals, the whitecaps (scaled by local wind, none on a glassy day) and
  NAGI's light through the crests. Wave faces keep C's ripples. Lighting, sky, seabed,
  caustics and whitewater are C's.
- D replaces the distant-ocean trial while it runs.

## Limits

- Texture units: the water shaders already sample up to 13 of the GPU's 16 (14 with the sun's
  shadow map, `look=r186`). D's code is compiled only while D is chosen (switching recompiles
  the water once). It adds one array texture holding every cascade and, on the sea only, the
  whitecap history, which leaves two units spare with shadows. A first version that used five
  failed with shadows on and drew no water, only Skeleton Bay's bare sand. If D's water ever
  cannot run, the game drops back to C's water and the water model status says so.
  NAGI's moving of its shortest cascade with the middle one is left out for budget.
- The whitecap history restarts at its average after a camera cut.
- Not included: NAGI's sky and radiance data, atmosphere, refraction pass, radial grid,
  controls and the whale of the yugo-ibuki/ocean fork.
- Cost: 4 small passes a frame, 27 at 30 Hz and one 512² foam pass, about 18 MiB of
  textures. Headless timings were too noisy to measure the frame-time difference.
