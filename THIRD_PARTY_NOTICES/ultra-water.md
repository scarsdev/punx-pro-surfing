# Ultra-Water adaptation (impact ripple rings, GPU fence benchmark)

Source: https://github.com/Humpalumps/Ultra-Water
Source snapshot: commit ce9248f (2026-10-28), src/water/OceanSurface.js (`impactWaves`) and the
fence-timed benchmark in src/main.js (`gpuFence`, `runBenchmark`)

Ported to Breakwater:
- src/impact-rings.ts: the Cauchy-Poisson ripple rings from a point impulse (stationary-phase
  wavenumber g t^2 / 4r^2, the (kL)^2 exp(-(kL)^2) splash spectrum, the pixel band limit), measured
  along the surface's tangent plane and added to the Clearwater water normals (models B-E), fed by
  the game's landings, wipeouts, whale and orca breaches and the kayakers' drenching;
- src/gpu-bench.ts: frames drawn back to back, timed to a GPU fence (a dev tool,
  `__breakwaterDev.bench()`).

Ultra-Water's FFT ocean, breakers, foam, caustics, underwater pass, floaters, sky and post effects
are not included (the depth-checked refraction and underwater work that follows them is
Breakwater's own, written after reading theirs).

MIT License

Copyright (c) 2026 Humpalumps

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
