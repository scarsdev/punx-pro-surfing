# ABYSSAL adaptation (lightning, cloud shadows, CAS sharpening, adaptive quality)

Source: https://github.com/Token-Gremlin/natural-disasters ("ABYSSAL")
Source snapshot: commit d2bae38 (2026-08-31): src/weather/Lightning.js, cloudShadow() in
src/ocean/OceanMesh.js, CAS_FRAG in src/post/PostFX.js, and src/core/Quality.js

Adapted in Breakwater:
- src/lightning.ts: the strike's channel (recursive midpoint displacement with forks), its return
  strokes and their flicker, drawn as camera-facing additive ribbons. Breakwater places strikes out
  where the camera looks and draws them inside its far plane, fades them into its cloud base, lights
  its own sky panorama and fill light with one smoothed flash, and sends thunder to an audio slot.
- src/cloud-shadow.ts: the idea of shading the sun by the cloud cover where its beam crosses the
  deck. Breakwater bakes the shadow from its own cloud field (src/weather-clouds.ts), not
  ABYSSAL's weather map.
- src/cas-sharpen.ts: the contrast-adaptive sharpening filter (after AMD FidelityFX CAS), run on
  Breakwater's HDR composite and scaled by how much the browser upscales the frame.
- src/graphics-quality.ts: the adaptive loop's ideas (frames judged on the median, a closed window
  on wall time, a jump straight to the floor when far behind, a whole tier down once the resolution
  is at its lowest), in Breakwater's own AUTO controller.

ABYSSAL's ocean, sky, clouds, post effects other than CAS, and its disasters are not included.

MIT License

Copyright (c) 2026 Davi (Token-Gremlin)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
