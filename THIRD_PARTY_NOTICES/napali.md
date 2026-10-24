# napali adaptation (erosion flutes)

Source: https://github.com/Leonxlnx/napali
Source snapshot: commit 4afb7c3 (as fetched 2026-10-24), eroFlutes and landH in tools/v2_template_backup.html

Ported to Python/numpy in tools/terrain/build_flutes.py: the phasor-noise erosion flutes (Gabor
kernels on a jittered grid steered down the fall line, octaves branching into the coarser ones,
the triangle profile, the carve bias and the crest fade), baked into a detail map over a
coast's elevation data. Breakwater's kernels are stretched along the fall line and its octaves
retuned for walls seen from kilometres off. napali's renderer, terrain, ocean and sky are not
included.

MIT License

Copyright (c) 2026 Leon Lin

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
