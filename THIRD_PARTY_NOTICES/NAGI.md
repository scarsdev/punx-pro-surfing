# NAGI ocean study adaptation (water model D)

Source: https://github.com/NoxelWork/nagi-ocean-sim (formerly noxellab/nagi-ocean-sim)
Source snapshot: commit 16c552b1eda48249b23d633617d67127fe7755c1 (2026-10-03), src/spectral-ocean.js and src/ocean.js

Adapted into nagi-ocean-spectrum.ts, nagi-ocean.ts and nagi-ocean-shader.ts:
the Phillips-JONSWAP directional spectrum with its standing share and quantised
dispersion; the three 256-square cascades (1024 m, 96 m, 9 m); the evolve, paired
radix FFT and blend passes with Jacobian (folding) foam; the 30 Hz snapshot
blending; the bicubic, footprint-filtered field lookups; the whitecap history
window, lace foam and light through the crests. Breakwater sets the sea from its
own wind, carries the long cascade on its existing sea mesh, and keeps its own
lighting, sky, seabed optics, whitewater and camera. NAGI's sky images and
radiance data (CC0), foam image, atmosphere, refraction pass, capillary
fallbacks, radial grid, controls and the whale model of the yugo-ibuki/ocean
fork are not included.

The MIT License

Copyright (c) 2026 NAGI contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
