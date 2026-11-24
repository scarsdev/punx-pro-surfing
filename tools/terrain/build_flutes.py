"""Erosion flutes for a coast's mountains, baked into a detail map (after napali by Leon Lin, MIT:
https://github.com/Leonxlnx/napali, eroFlutes in tools/v2_template_backup.html; THIRD_PARTY_NOTICES/napali.md).

The elevation data's cells (20 m at Teahupo'o, 60 m mesh cells inland) smooth away the fluting that
makes tropical volcanic ridges read: knife-edge ribs and V gullies some 15-60 m apart running straight
down the steep walls. Here they come back as phasor noise (Gabor kernels on a jittered grid, summed as
complex numbers) whose stripes run down the fall line: three octaves, each steered by the slope of the
terrain plus the coarser flutes, so the finer gullies run diagonally into the coarser ones (branching).
A triangle profile in the phase gives knife-edge crests and V gullies; where the kernels cancel the
flute fades, so flutes start, end and fork. Only on steep ground well inland and above the coast.

Writes public/assets/terrain/<id>/flutes.png (RGB, row 0 = z0: R, G the flutes' slope along x and z,
B the flute height, each 128 + 127 x value / its range, clamped) and flutes.json (the rectangle and ranges).
The terrain shader bends its normal by the slope and shades gullies from the height.
Usage:
  python tools/terrain/build_flutes.py <id> [x0 x1 z0 z1 cell]
"""
import sys, json, math, os
import numpy as np
from PIL import Image

# Defaults per coast: the rectangle (break frame, m) the map covers and its cell (m).
# (Teahupo'o's frame refitted Oct 28 2026: the same mountains, x -4400..5800 z 900..8900 in it.)
REGIONS = {'teahupoo': (-4400, 5800, 900, 8900, 4)}
# napali's tuned values (URL knobs erA erS erB erO, ers0 ers1 erP erC, erhK erh0 erh1 erG, erc0 erc1 erkP erkN), but
# for flutes seen from the sea 2-5 km off rather than a drone over the cliffs: the coarsest octave 96 m apart (napali
# 56 m), 28 m deep (10 m), the finer octaves at half the depth each (napali .7: from far off the finest ruled the
# shading and the walls read crumpled). AMP / SPACING / GAIN in the environment override them.
AMP, SPACING, BRANCH, OCTAVES = float(os.environ.get('AMP', 28)), float(os.environ.get('SPACING', 96)), 1., 3
# (Fluted from slope .2, full by .6: napali .35 / 1, but the elevation data's cells understate how steep these walls are.)
SLOPE0, SLOPE1, CREST_EXP, CARVE = float(os.environ.get('SLOPE0', .2)), float(os.environ.get('SLOPE1', .6)), 1., .5
WALL_K, WALL0, WALL1, GAIN = .4, 1.6, 3., float(os.environ.get('GAIN', .5))
# Kernels stretched 2.5 times along the fall line (napali: 1, round), so each rib runs further down the wall
# before it fades or forks; a wider ring of kernels (RING cells each way) to hold them.
ELONG, RING = float(os.environ.get('ELONG', 2.5)), int(os.environ.get('RING', 2))
CONV0, CONV1, CREST_POS, CREST_NEG = 0., 10., 1., .7


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def box(a, r):
    """Box blur of radius r cells along both axes (edges clamped)."""
    if r < 1:
        return a
    for ax in (0, 1):
        p = np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in (0, 1)], mode='edge')
        c = np.cumsum(p, axis=ax, dtype=np.float64)
        hi = np.take(c, np.arange(2 * r + 1, c.shape[ax]), axis=ax)
        lo = np.take(c, np.arange(0, c.shape[ax] - 2 * r - 1), axis=ax)
        a = ((hi - lo) / (2 * r + 1)).astype(np.float32)
    return a


def blur(a, radius_m, cell):
    """Near-Gaussian blur: three box passes."""
    r = max(1, int(round(radius_m / cell / 1.7)))
    for _ in range(3):
        a = box(a, r)
    return a


def hash22(cx, cz):
    """Two uniform values per integer cell (an integer hash: no sin() precision trouble)."""
    h = (cx.astype(np.int64) * 374761393 + cz.astype(np.int64) * 668265263) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    a = (h & 0xffff) / 65535.
    b = (h >> 16) / 65535.
    return a.astype(np.float32), b.astype(np.float32)


def flutes(px, pz, gx, gz):
    """napali eroFlutes: phasor-noise flutes steered by the fall line (gx, gz: the terrain's slope)."""
    D = np.zeros_like(px)
    S, A = SPACING, AMP
    Gx, Gz = gx.copy(), gz.copy()
    for k in range(OCTAVES):
        gl = np.hypot(Gx, Gz)
        ok = gl > 1e-4
        dx = np.where(ok, Gz / np.maximum(gl, 1e-4), 0).astype(np.float32)  # along the contour
        dz = np.where(ok, -Gx / np.maximum(gl, 1e-4), 0).astype(np.float32)
        qx = px / S + k * 17.31
        qz = pz / S + k * 9.17
        ix = np.floor(qx - .5)
        iz = np.floor(qz - .5)
        re = np.zeros_like(px); im = np.zeros_like(px); wt = np.zeros_like(px)
        for j in range(-RING, RING + 2):
            for i in range(-RING, RING + 2):
                cx, cz = ix + i, iz + j
                hx, hz = hash22(cx, cz)
                ppx = qx - (cx + .5 + (hx - .5) * .5)
                ppz = qz - (cz + .5 + (hz - .5) * .5)
                across = ppx * dx + ppz * dz
                along = (ppx * dz - ppz * dx) / ELONG
                w = np.exp(-2. * (across * across + along * along))
                ph = 2 * math.pi * across
                re += w * np.cos(ph); im += w * np.sin(ph); wt += w
        re /= wt; im /= wt
        tri = 1. - np.abs(np.arctan2(im, re)) / math.pi
        D += np.where(ok, A * (2. * tri ** CREST_EXP - 1. - CARVE) * smoothstep(.1, .35, np.hypot(re, im)), 0)
        # steer the next octave by the slope this one added across the contour (branching gullies)
        s = -A * im * 2 * math.pi / S * BRANCH
        Gx = Gx + s * dx; Gz = Gz + s * dz
        S *= .5; A *= GAIN
    return D


def main():
    bid = sys.argv[1]
    x0, x1, z0, z1, cell = [float(v) for v in sys.argv[2:7]] if len(sys.argv) >= 7 else REGIONS[bid]
    root = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'terrain', bid)
    meta = json.load(open(f'{root}/meta.json'))
    im = np.asarray(Image.open(f'{root}/height.png').convert('RGB')).astype(np.float64)
    H = (meta['min'] + (im[..., 0] * 256 + im[..., 1]) / 65535 * (meta['max'] - meta['min'])).astype(np.float32)
    st = meta['step']

    # distance from the sea (m), to 160 m: the sea grown a cell at a time on the data's own grid
    sea = H <= 0
    coast = np.full(H.shape, 160., np.float32)
    grown = sea.copy()
    for k in range(int(160 / st) + 1):
        coast[grown & (coast > k * st)] = k * st
        g = grown.copy()
        g[1:] |= grown[:-1]; g[:-1] |= grown[1:]; g[:, 1:] |= grown[:, :-1]; g[:, :-1] |= grown[:, 1:]
        grown = g

    nx, nz = int(round((x1 - x0) / cell)) + 1, int(round((z1 - z0) / cell)) + 1
    xs = (x0 + np.arange(nx) * cell).astype(np.float32)
    zs = (z0 + np.arange(nz) * cell).astype(np.float32)
    px, pz = np.meshgrid(xs, zs)

    def bilinear(a):
        fx = np.clip((px - meta['x0']) / st, 0, meta['nx'] - 1.001)
        fz = np.clip((pz - meta['z0']) / st, 0, meta['nz'] - 1.001)
        i, j = np.floor(fx).astype(np.int32), np.floor(fz).astype(np.int32)
        u, v = fx - i, fz - j
        return (a[j, i] * (1 - u) * (1 - v) + a[j, i + 1] * u * (1 - v) + a[j + 1, i] * (1 - u) * v + a[j + 1, i + 1] * u * v).astype(np.float32)

    b = bilinear(H)
    cd = bilinear(coast)
    # the fall line from the terrain smoothed past its cells' facets (else the stripes kink at every cell edge)
    bs = blur(b, 30, cell)
    gz, gx = np.gradient(bs, cell)
    slope = np.hypot(gx, gz)
    eg = smoothstep(SLOPE0, SLOPE1, slope) * (1 - WALL_K * smoothstep(WALL0, WALL1, slope)) \
        * smoothstep(30, 110, cd) * smoothstep(20, 70, b)
    D = eg * flutes(px, pz, gx, gz)
    # crest fade: on convex crests the ribs crossing them would stand up as needles; the gullies keep 30 %
    cF = smoothstep(CONV0, CONV1, b - blur(b, 75, cell))
    D = np.where(D > 0, D * (1 - CREST_POS * cF), D * (1 - CREST_NEG * cF)).astype(np.float32)
    # fade to nothing at the map's edge (the shader fades too)
    ex = np.minimum(np.minimum(px - x0, x1 - px), np.minimum(pz - z0, z1 - pz))
    D *= smoothstep(0, 300, ex)

    dz, dx = np.gradient(D, cell)
    gmax = float(np.ceil(np.percentile(np.hypot(dx, dz), 99.9) * 10) / 10)
    dmax = .6 * AMP  # (a fixed scale keeps the gully shade; the deepest, past most of the coarsest octave's depth, saturate)
    enc = lambda a, r: np.clip(np.round(128 + 127 * np.clip(a / r, -1, 1)), 0, 255).astype(np.uint8)
    out = np.stack([enc(dx, gmax), enc(dz, gmax), enc(D, dmax)], -1)
    Image.fromarray(out).save(f'{root}/flutes.png', optimize=True)
    json.dump({'id': bid, 'x0': x0, 'x1': x1, 'z0': z0, 'z1': z1, 'cell': cell, 'nx': nx, 'nz': nz,
               'slope': gmax, 'height': dmax,
               'source': 'napali (Leon Lin, MIT) eroFlutes over the coast heights, tools/terrain/build_flutes.py'},
              open(f'{root}/flutes.json', 'w'), indent=1)
    cover = float((np.abs(D) > .5).mean())
    print(f'{bid}: flutes {nx}x{nz} at {cell} m, slope range {gmax}, height range {dmax} m, {cover:.0%} of the map fluted')
    if os.environ.get('PREVIEW'):
        # hillshade of the smooth terrain beside the fluted one, sun from the north-west
        def shade(h):
            hz, hx = np.gradient(h, cell)
            n = np.stack([-hx, np.ones_like(hx), -hz], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
            l = np.array([-.5, .7, .5]); l /= np.linalg.norm(l)
            return np.clip(n @ l, 0, 1)
        a, c = shade(b), shade(b + D)
        img = (np.concatenate([a, c], 1)[::-1] * 255).astype(np.uint8)
        Image.fromarray(img).save(os.environ['PREVIEW'])


if __name__ == '__main__':
    main()
