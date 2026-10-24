# Open Water adaptation (rain on the water)

Source: https://github.com/Leonxlnx/open-water
Source snapshot: commit 79468cc (2026-10-23), src/fx/ripples.js and the rain impact stipple in
src/ocean/water.js

Ported to the Clearwater water shading (models B-E) in src/rain-surface.ts:
- the raindrop ring waves (capillary packets on five jittered cell grids);
- the impact craters (two rotated grids);
- the Poisson impact stipple where an impact is about a pixel, and the unresolved rings'
  roughness.

Breakwater applies them in its own surface coordinate (the wave's sheet unwrapped up the face),
on its own clock, with the weather's rain amount. Open Water's ocean, sky, rain streaks,
lightning and audio are not included.

MIT License

Copyright (c) 2026 Leonxlnx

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

The audio recordings in assets/audio are not covered by this license; see
assets/audio/CREDITS.md for their authors and Creative Commons licenses.
