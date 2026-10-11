# Clearwater optical-detail adaptation

Source: https://github.com/Aureliengmz/clearwater
Source snapshot: main/index.html retrieved 2026-09-24
SHA-256: 3d410a0cddd9344e95935e238e956cc14a5ff53d147e94fb8a196399025543ec

Adapted the deterministic small-wave spectrum, inverse FFT, filtered slope moments,
Fresnel and Beckmann highlights, RGB refractive caustics, seabed anti-tiling and
underwater light transport into Three.js in clearwater-*.ts. (Its embedded 1024px
seabed image was distributed as public/assets/water/clearwater-pebbles.jpg until
2026-10-11; the cobble bed is now Poly Haven's CC0 ganges_river_pebbles.)
The B candidate uses Breakwater's geometry, variable reef depth, lighting, foam,
and transmission, with an original two-pass HDR glare compositor. The upstream
screen raytracer, FFT diffraction glare and touch ripple solver are not included.

MIT License

Copyright (c) 2026 Lumaris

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
