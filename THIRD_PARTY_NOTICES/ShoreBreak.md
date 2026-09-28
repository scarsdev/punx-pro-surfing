# ShoreBreak water adaptation

Source: https://github.com/cryptomanavan/ShoreBreak
Pinned commit: `11c8c057db671628ef2dbc308ab9fe0f233f48dc`
Copyright 2026 Christopher Canavan, MIT (adjacent license retained).

- `src/vendor/shorebreak/stage.js`: BK_TABLE, Hermite interpolation and brkStageJS extracted unchanged from src/glsl/breaker.js.
- `src/vendor/shorebreak/foam-noise.js`: src/whitewater/foamNoise.js retained unchanged apart from provenance header. Mulberry32 public-domain notice retained alongside this file.
- `src/shorebreak-reef.ts`: Breakwater adaptation of the asymmetric breaker profile and ballistic Bezier lip construction in src/glsl/breaker.js, with scene-local reef placement and progressive peeling.
- `src/shorebreak-foam.ts`: Breakwater foam shading using the upstream cellular texture channels, shared by the modelled and illustrated judging scenes.

The existing FFT/reflection/refraction renderer remains based on iamtechartist/ocean-simulation. This integration does not include ShoreBreak's full shallow-water solver, underwater volume or its photographic assets. The illustrated scenes remain image-based 2.5D; their masks protect land, boats and people.
