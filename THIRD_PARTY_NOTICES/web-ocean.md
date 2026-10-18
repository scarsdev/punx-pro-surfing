# web-ocean adaptation (water model E)

Source: https://github.com/Noniv/web-ocean
Source snapshot: commit a07c7fd (2026-10-17), js/wgsl/sim.js, ocean.js, sky.js, post.js, common.js and js/main.js

Ported from WGSL (WebGPU compute and render passes) to GLSL ES 3.00 for WebGL2 in
web-ocean-spectrum.ts, web-ocean.ts, web-ocean-shader.ts, web-ocean-sky.ts and
web-ocean-picture.ts:
- the six-cascade Tessendorf FFT ocean: its JONSWAP and Donelan-Banner spectrum with swell,
  capillary dispersion, choppy displacement and quantised looping time;
- the slope-moment (LEAN) mips;
- the Jacobian whitecap clipmaps and the procedural foam texture;
- the ocean surface shading: Smith-masked anisotropic glitter, grazing-angle reflection tilt,
  turbid water body, crest subsurface light, foam and wind gusts;
- the Hillaire-style atmosphere lookup tables, the two cloud layers with analytic edge
  anti-aliasing, the sun disc and cloud sun visibility;
- the bloom chain and the AgX composite.

Breakwater feeds them its own wind, sun position, weather, camera, sea mesh, reflection probe
and render pipeline. web-ocean's CDLOD mesh, camera, settings panel, height probe and
development server are not included.

The MIT License

Copyright (c) 2026 Maksymilian Dendura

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
