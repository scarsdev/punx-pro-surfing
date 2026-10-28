"""A reef's bathymetry from Sentinel-2 imagery (Copernicus Sentinel data, free and open; the L2A COGs on
AWS, Element84 earth-search), for the real coast's sea bed and the seabed the water's optics read.

Depth from the blue/green log ratio (Stumpf et al. 2003): over a bright and a dark bottom alike the ratio
rises with depth, as blue outlasts green down the water column. Fitted to Teahupo'o's known zones: its
reef flat ~1 m (ratio .985), the outer slope and the lagoon's basins ~20 m (1.18-1.23), the open ocean
past ~40 m (1.39). Breaking whitewater on the reef's rim reads as the rim (~1 m); land is left out (NIR).
The bottom's albedo comes back from the green it shows at that depth: dark coral, pale coral sand.
The median of a few clear scenes takes out the surf's foam and glints of any one day.

Writes public/assets/terrain/<id>/reef.png (RGB, row 0 = z0: R, G the height v = R*256 + G, metres =
v/65535 * (max - min) + min; B the bottom's coral share, 0 sand .. 255 coral) and reef.json (the
rectangle in the coast's frame, the cell, the height range, the source scenes), on the frame of
meta.json (build_coast.py). Usage:
  python tools/terrain/build_reef.py <id> <cache_dir>
"""
import sys, os, json, math
import numpy as np

# Per reef: Sentinel-2 L2A scenes (clear over the reef), the lat/lon box to read, the frame rectangle (x0 x1 z0 z1)
# and cell (m) to write.
REEFS = {'teahupoo': dict(scenes=['S2B_5KRA_20250720_0_L2A', 'S2C_5KRA_20250814_0_L2A', 'S2B_5KRA_20250531_0_L2A'],
                          box=(-17.905, -17.825, -149.305, -149.220), rect=(-2600, 3400, -1000, 1800), cell=4)}
# The log-ratio's fit: depth = D0 + SLOPE (ratio - R0), clamped; and the two-way attenuation of green (1/m) that
# brings the bottom's brightness back from what shows at the surface.
R0, D0, SLOPE, DMAX, K_GREEN = .985, 1., 98., 42., .14


def read_scene(item, cache, box):
    path = f'{cache}/{item}.npz'
    if not os.path.exists(path):
        import urllib.request, rasterio
        from rasterio.windows import from_bounds
        from rasterio.warp import transform
        d = json.load(urllib.request.urlopen(f'https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/{item}', timeout=60))
        la0, la1, lo0, lo1 = box;bands = {}
        for band in ['blue', 'green', 'red', 'nir']:
            with rasterio.open(d['assets'][band]['href']) as r:
                xs, ys = transform('EPSG:4326', r.crs, [lo0, lo1], [la0, la1])
                w = from_bounds(min(xs), min(ys), max(xs), max(ys), r.transform)
                bands[band] = r.read(1, window=w);tr = r.window_transform(w);crs = str(r.crs)
        os.makedirs(cache, exist_ok=True)
        np.savez_compressed(path, **bands, transform=np.array(tr)[:6], crs=crs)
    return np.load(path)


def blur(a, k):
    for _ in range(k): a = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5
    return a


def main(bid, cache):
    from rasterio.warp import transform
    from affine import Affine
    from PIL import Image
    R = REEFS[bid];out = f'public/assets/terrain/{bid}'
    meta = json.load(open(f'{out}/meta.json'));F = meta['frame']
    scenes = [read_scene(s, cache, R['box']) for s in R['scenes']]
    tr = Affine(*scenes[0]['transform']);crs = str(scenes[0]['crs'])
    band = {k: np.median(np.stack([s[k].astype(np.float32) for s in scenes]), 0) for k in ['blue', 'green', 'red', 'nir']}
    B, G, Rd, N = (np.maximum(band[k], 2.) for k in ['blue', 'green', 'red', 'nir'])
    foam = (B > 1800) & (G > 1600)
    land = (N > 900) & (N > 1.4 * G) & ~foam
    ratio = np.log(B) / np.log(G)
    depth = np.clip(D0 + SLOPE * (ratio - R0), .3, DMAX)
    depth = np.where(foam, 1., depth)
    # (Glints and swell on the deep water: smoothed hard where it's deep, the shallows kept sharp.)
    deep = blur(depth, 6);depth = np.where(depth > 12, deep, depth)
    depth = blur(depth, 1)
    # The bottom's brightness at the surface, brought back up through the water: dark coral, pale coral sand.
    bottom = G * np.exp(K_GREEN * np.minimum(depth, 10))
    coral = np.clip((1700 - bottom) / 1100, 0, 1)
    # (Under the whitewater the rim itself: dark coral and coralline rock, as behind the wave in photographs.)
    coral = np.where(foam, .85, coral)
    # The frame's grid (x down the line, z shoreward), each cell's lat/lon, then the scene's pixel.
    x0, x1, z0, z1 = R['rect'];cell = R['cell']
    xs = np.arange(x0, x1 + 1, cell, dtype=np.float64);zs = np.arange(z0, z1 + 1, cell, dtype=np.float64);X, Z = np.meshgrid(xs, zs)
    dx, dz = X - F['xp'], Z - F['zp'];u = dx * math.cos(F['th']) + dz * math.sin(F['th']);w = -dx * math.sin(F['th']) + dz * math.cos(F['th']) + F['wc']
    e = u * F['c'][0] + w * F['s'][0];n = u * F['c'][1] + w * F['s'][1]
    lat = F['lat0'] + n / 111320;lon = F['lon0'] + e / (111320 * math.cos(math.radians(F['lat0'])))
    ex, ny = transform('EPSG:4326', crs, lon.ravel(), lat.ravel());ex = np.array(ex).reshape(X.shape);ny = np.array(ny).reshape(X.shape)
    inv = ~tr;col = inv.a * ex + inv.b * ny + inv.c;row = inv.d * ex + inv.e * ny + inv.f

    def sample(a):
        c = np.clip(col - .5, 0, a.shape[1] - 1.001);r = np.clip(row - .5, 0, a.shape[0] - 1.001)
        i = np.floor(r).astype(int);j = np.floor(c).astype(int);fy = r - i;fx = c - j
        return a[i, j] * (1 - fx) * (1 - fy) + a[i, j + 1] * fx * (1 - fy) + a[i + 1, j] * (1 - fx) * fy + a[i + 1, j + 1] * fx * fy
    h = -sample(depth);k = sample(coral);dry = sample(land.astype(np.float32)) > .5
    # (Land: left at 1 m for the coast's builder to replace with the elevation data.)
    h = np.where(dry, 1., h)
    lo, hi = float(h.min()), float(h.max());q = np.round((h - lo) / (hi - lo) * 65535).astype(np.uint16)
    Image.fromarray(np.stack([q >> 8, q & 255, np.round(k * 255).astype(np.uint16)], -1).astype(np.uint8)).save(f'{out}/reef.png')
    json.dump({'x0': x0, 'x1': x1, 'z0': z0, 'z1': z1, 'step': cell, 'nx': len(xs), 'nz': len(zs), 'min': lo, 'max': hi,
               'source': 'Sentinel-2 L2A (Copernicus Sentinel data, ESA), blue/green log-ratio depth', 'scenes': R['scenes']},
              open(f'{out}/reef.json', 'w'), indent=1)
    print(f'{bid}: reef {len(xs)}x{len(zs)} cells of {cell} m, heights {lo:.1f}..{hi:.1f} m')


if __name__ == '__main__': main(*sys.argv[1:3])
